import * as THREE from 'three';
import ribbonUrl from '../../assets/ribbon-silver.webp';
import {
  analyzeImage,
  buildFiberTextures,
  type FiberDataTextures,
  type ImageAnalysis,
} from './analysis';
import {
  DEFAULT_CONFIG,
  detectInitialTier,
  type QualityTier,
  type RibbonConfig,
} from './config';
import { computePlacement, FiberRenderer } from './render';
import { FiberSimulation, type CursorSimState } from './sim';

export interface RibbonOptions {
  startPaused?: boolean;
}

export interface RibbonController {
  ready: Promise<void>;
  destroy: () => void;
  setPaused: (paused: boolean) => void;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function showFallbackImage(container: HTMLElement, src: string, imageAspect: number): () => void {
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.style.position = 'fixed';
  img.style.pointerEvents = 'none';
  img.style.objectFit = 'fill';
  img.style.mixBlendMode = 'lighten';
  container.appendChild(img);

  const layout = () => {
    const p = computePlacement(window.innerWidth, window.innerHeight, imageAspect, 28);
    img.style.left = `${p.planeLeftPx}px`;
    img.style.top = `${p.planeTopPx}px`;
    img.style.width = `${p.planeWidthPx}px`;
    img.style.height = `${p.planeHeightPx}px`;
  };
  layout();
  window.addEventListener('resize', layout);
  return () => {
    window.removeEventListener('resize', layout);
    img.remove();
  };
}

function detectRenderableFloatType(gl: WebGL2RenderingContext): THREE.TextureDataType | null {
  if (gl.getExtension('EXT_color_buffer_float')) {
    return THREE.FloatType;
  }
  if (gl.getExtension('EXT_color_buffer_half_float')) {
    return THREE.HalfFloatType;
  }
  return null;
}

export function initRibbon(container: HTMLElement, options?: RibbonOptions): RibbonController {
  let disposed = false;
  let externalPaused = Boolean(options?.startPaused);
  let pauseController: ((paused: boolean) => void) | null = null;
  let cleanupFn: (() => void) | null = null;

  const start = async () => {
    const img = await loadImage(ribbonUrl);
    if (disposed) return;

    const imageAspect = img.naturalWidth / img.naturalHeight;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      cleanupFn = showFallbackImage(container, ribbonUrl, imageAspect);
      return;
    }

    const simType = detectRenderableFloatType(gl);
    if (simType === null) {
      cleanupFn = showFallbackImage(container, ribbonUrl, imageAspect);
      return;
    }

    container.appendChild(canvas);

    const config: RibbonConfig = { ...DEFAULT_CONFIG };
    let tier: QualityTier = detectInitialTier();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const analysis: ImageAnalysis = analyzeImage(img);
    let dataTex: FiberDataTextures = buildFiberTextures(analysis, tier, config);

    const getContainerSize = () => ({
      w: Math.max(1, container.clientWidth || window.innerWidth),
      h: Math.max(1, container.clientHeight || window.innerHeight),
    });
    const initialSize = getContainerSize();

    const renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initialSize.w, initialSize.h, false);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 0);

    let sim = new FiberSimulation(renderer, dataTex, analysis.aspect, config, simType);
    const fiberRenderer = new FiberRenderer(
      dataTex,
      analysis.aspect,
      config,
      initialSize.w,
      initialSize.h
    );

    fiberRenderer.setLayerVisibility(
      {
        fill: true,
        silk: true,
        hair: true,
        bead: true,
        dust: true,
      },
      'all'
    );

    if (typeof renderer.compileAsync === 'function') {
      await renderer.compileAsync(fiberRenderer.scene, fiberRenderer.camera);
      if (disposed) return;
    }

    // Cursor state in image space
    const cursor: CursorSimState = {
      prevX: 99,
      prevY: 99,
      currX: 99,
      currY: 99,
      velX: 0,
      velY: 0,
      speed: 0,
    };
    let pointerTargetX = 99;
    let pointerTargetY = 99;
    let pointerActive = false;

    const startTime = performance.now();
    let lastInfluenceAt = startTime;
    let lastFrameAt = startTime;
    let rafId: number | null = null;
    let contextLost = false;

    let frameCounter = 0;
    let probeInFlight = false;
    let consecutiveSettledProbes = 0;
    let simGeneration = 0;

    // Rolling frame times for auto-quality downgrade (> 22 ms)
    const allFrameTimes: number[] = [];
    const interactionFrameTimes: number[] = [];

    const rebuildFibers = (newTier?: QualityTier) => {
      if (newTier) tier = newTier;
      const nextData = buildFiberTextures(analysis, tier, config);
      const prevData = dataTex;
      dataTex = nextData;

      simGeneration++;
      probeInFlight = false;
      consecutiveSettledProbes = 0;
      sim.dispose();
      sim = new FiberSimulation(renderer, dataTex, analysis.aspect, config, simType);
      fiberRenderer.updateDataTextures(dataTex);
      prevData.dispose();

      wake(true);
    };

    const renderStaticFrame = () => {
      if (contextLost || disposed) return;
      fiberRenderer.render(renderer, sim.getDispTexture(), sim.getVelTexture(), config);
    };

    const tick = (now: number) => {
      rafId = null;
      if (disposed || contextLost || document.hidden || externalPaused) return;

      const rawDeltaMs = now - lastFrameAt;
      lastFrameAt = now;
      const frameDeltaSec = Math.min(Math.max(rawDeltaMs / 1000, 0.001), 1 / 30);

      // Smooth cursor toward target
      if (pointerActive) {
        cursor.prevX = cursor.currX;
        cursor.prevY = cursor.currY;
        cursor.currX += (pointerTargetX - cursor.currX) * 0.35;
        cursor.currY += (pointerTargetY - cursor.currY) * 0.35;
        const instVx = (cursor.currX - cursor.prevX) / frameDeltaSec;
        const instVy = (cursor.currY - cursor.prevY) / frameDeltaSec;
        cursor.velX += (instVx - cursor.velX) * 0.35;
        cursor.velY += (instVy - cursor.velY) * 0.35;
        cursor.speed = Math.hypot(cursor.velX, cursor.velY);
      } else {
        cursor.prevX = 99;
        cursor.prevY = 99;
        cursor.currX = 99;
        cursor.currY = 99;
        cursor.velX = 0;
        cursor.velY = 0;
        cursor.speed = 0;
      }

      sim.step(frameDeltaSec, cursor, config);
      fiberRenderer.render(renderer, sim.getDispTexture(), sim.getVelTexture(), config);

      frameCounter++;
      if (frameCounter % 12 === 0 && !probeInFlight) {
        probeInFlight = true;
        const gen = simGeneration;
        void sim.sampleProbeMax().then((maxVal) => {
          probeInFlight = false;
          if (disposed || gen !== simGeneration) return;
          if (maxVal < config.PROBE_EPS) {
            consecutiveSettledProbes++;
          } else {
            consecutiveSettledProbes = 0;
          }
        });
      }

      // Track frame time (ignore large resume gaps > 100ms)
      if (rawDeltaMs > 0 && rawDeltaMs < 100 && tier !== 'low') {
        allFrameTimes.push(rawDeltaMs);
        if (allFrameTimes.length > 90) allFrameTimes.shift();

        if (pointerActive) {
          interactionFrameTimes.push(rawDeltaMs);
          if (interactionFrameTimes.length > 60) interactionFrameTimes.shift();
        }

        const avg90 =
          allFrameTimes.length === 90
            ? allFrameTimes.reduce((a, b) => a + b, 0) / 90
            : 0;
        const avg60 =
          interactionFrameTimes.length === 60
            ? interactionFrameTimes.reduce((a, b) => a + b, 0) / 60
            : 0;

        if (avg90 > 22 || avg60 > 22) {
          allFrameTimes.length = 0;
          interactionFrameTimes.length = 0;
          const nextTier: QualityTier = tier === 'high' ? 'mid' : 'low';
          rebuildFibers(nextTier);
        }
      }

      const sinceInfluenceSec = Math.max(0, (now - lastInfluenceAt) / 1000);
      const settledByProbe = consecutiveSettledProbes >= 20;
      const shouldStop =
        !config.ALWAYS_RENDER &&
        !pointerActive &&
        ((sinceInfluenceSec >= config.SETTLE_MIN && settledByProbe) ||
          sinceInfluenceSec >= config.SETTLE_MAX);

      if (!reducedMotion && !shouldStop) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const wake = (resetSettle = false) => {
      if (disposed || contextLost || document.hidden || externalPaused) return;
      if (reducedMotion) {
        renderStaticFrame();
        return;
      }
      if (rafId === null || resetSettle) {
        consecutiveSettledProbes = 0;
        if (rafId === null) {
          lastInfluenceAt = performance.now();
          lastFrameAt = lastInfluenceAt;
          rafId = requestAnimationFrame(tick);
        }
      }
    };

    const resetPointerFar = () => {
      pointerActive = false;
      pointerTargetX = 99;
      pointerTargetY = 99;
      cursor.prevX = 99;
      cursor.prevY = 99;
      cursor.currX = 99;
      cursor.currY = 99;
      cursor.velX = 0;
      cursor.velY = 0;
      cursor.speed = 0;
      fiberRenderer.setPointerNdc(0, 0, config);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const placement = fiberRenderer.getPlacement();
      const rect = container.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / placement.viewportWidth) * 2 - 1;
      const ndcY = 1 - ((e.clientY - rect.top) / placement.viewportHeight) * 2;

      pointerTargetX = ndcX * (placement.visW * 0.5);
      pointerTargetY = ndcY * (placement.visH * 0.5);

      if (!pointerActive) {
        pointerActive = true;
        cursor.prevX = pointerTargetX;
        cursor.prevY = pointerTargetY;
        cursor.currX = pointerTargetX;
        cursor.currY = pointerTargetY;
        cursor.velX = 0;
        cursor.velY = 0;
        cursor.speed = 0;
      }

      fiberRenderer.setPointerNdc(ndcX, ndcY, config);
      lastInfluenceAt = performance.now();
      consecutiveSettledProbes = 0;
      wake();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        resetPointerFar();
      }
    };

    let resizeTimer: number | null = null;
    const onResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        if (disposed || contextLost) return;
        const size = getContainerSize();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(size.w, size.h, false);
        fiberRenderer.resize(size.w, size.h, analysis.aspect);
        wake(true);
      }, 150);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        lastFrameAt = performance.now();
        wake(true);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onContextRestored = () => {
      contextLost = false;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      rebuildFibers();
    };

    const destroyInstance = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);

      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', resetPointerFar);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('blur', resetPointerFar);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      fiberRenderer.dispose();
      sim.dispose();
      dataTex.dispose();
      renderer.dispose();
      canvas.remove();
    };

    cleanupFn = destroyInstance;
    pauseController = (paused: boolean) => {
      if (paused) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        lastFrameAt = performance.now();
        wake(true);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerleave', resetPointerFar);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('blur', resetPointerFar);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    if (reducedMotion) {
      renderStaticFrame();
    } else if (!externalPaused) {
      wake();
    } else {
      renderStaticFrame();
    }
  };

  const ready = start().catch(() => {
    // Fail quietly without breaking the rest of the page
  });

  return {
    ready,
    setPaused: (paused: boolean) => {
      if (disposed || externalPaused === paused) return;
      externalPaused = paused;
      pauseController?.(paused);
    },
    destroy: () => {
      if (disposed) return;
      disposed = true;
      pauseController = null;
      cleanupFn?.();
      cleanupFn = null;
    },
  };
}
