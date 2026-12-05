/**
 * Skiper 39 Canvas_Landing_004. Adapted to framework-agnostic TypeScript + Canvas
 * Inspired by and adapted from https://codepen.io/zadvorsky/pen/xxwbBQV
 * Illustration by https://www.openpeeps.com/
 * Free to use and modify in personal and commercial projects.
 * Attribution to Skiper UI is required when using the free version.
 * Author: @gurvinder-singh02 (https://gxuri.me)
 */

import gsap from 'gsap';

export interface CrowdCanvasOptions {
  src: string;
  columns?: number;
  rows?: number;
  count?: number;
  observeTarget?: Element | null;
}

type LayerName = 'back' | 'mid' | 'front';

interface LayerSpec {
  name: LayerName;
  desktopCount: number;
  mobileCount: number;
  alpha: number;
  blurPx: number;
  heightRatio: number;
  liftFraction: number;
  speedMin: number;
  speedMax: number;
  parallaxFactor: number;
}

const LAYERS: readonly LayerSpec[] = [
  {
    name: 'back',
    desktopCount: 14,
    mobileCount: 6,
    alpha: 0.5,
    blurPx: 2.5,
    heightRatio: 0.62,
    liftFraction: 0.24,
    speedMin: 28,
    speedMax: 34,
    parallaxFactor: 0.25
  },
  {
    name: 'mid',
    desktopCount: 16,
    mobileCount: 6,
    alpha: 0.75,
    blurPx: 1.0,
    heightRatio: 0.76,
    liftFraction: 0.12,
    speedMin: 42,
    speedMax: 50,
    parallaxFactor: 0.55
  },
  {
    name: 'front',
    desktopCount: 14,
    mobileCount: 6,
    alpha: 0.95,
    blurPx: 0,
    heightRatio: 0.92,
    liftFraction: 0,
    speedMin: 60,
    speedMax: 70,
    parallaxFactor: 1.0
  }
];

const OUTLINE_PAD = 12;
const OUTLINE_RADIUS = 3;
const OUTLINE_STEPS = 16;
const BAKED_POOL_SIZE = 32;

interface BakedSpriteSet {
  front: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  back: HTMLCanvasElement;
  outWidth: number;
  outHeight: number;
}

interface Walker {
  layer: LayerSpec;
  spriteIdx: number;
  x: number;
  y: number;
  drawWidth: number;
  drawHeight: number;
  dir: 1 | -1;
  speedPx: number;
}

const randomRange = (min: number, max: number): number =>
  min + Math.random() * (max - min);

function bakeOutlinedSprite(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  supportsFilter: boolean
): BakedSpriteSet {
  const outWidth = Math.ceil(sw + OUTLINE_PAD * 2);
  const outHeight = Math.ceil(sh + OUTLINE_PAD * 2);

  // 1. White silhouette canvas
  const silCanvas = document.createElement('canvas');
  silCanvas.width = Math.ceil(sw);
  silCanvas.height = Math.ceil(sh);
  const silCtx = silCanvas.getContext('2d');
  if (silCtx) {
    silCtx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    silCtx.globalCompositeOperation = 'source-in';
    silCtx.fillStyle = '#FFFFFF';
    silCtx.fillRect(0, 0, sw, sh);
  }

  // 2. Sharp front variant (16-step white outline + original sprite)
  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = outWidth;
  frontCanvas.height = outHeight;
  const fCtx = frontCanvas.getContext('2d');
  if (fCtx) {
    for (let i = 0; i < OUTLINE_STEPS; i++) {
      const angle = (i / OUTLINE_STEPS) * Math.PI * 2;
      const ox = OUTLINE_PAD + Math.cos(angle) * OUTLINE_RADIUS;
      const oy = OUTLINE_PAD + Math.sin(angle) * OUTLINE_RADIUS;
      fCtx.drawImage(silCanvas, ox, oy);
    }
    fCtx.drawImage(img, sx, sy, sw, sh, OUTLINE_PAD, OUTLINE_PAD, sw, sh);
  }

  // 3. Blurred mid (1px) and back (2.5px) variants
  const makeBlurredVariant = (blurPx: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = outWidth;
    c.height = outHeight;
    const bCtx = c.getContext('2d');
    if (bCtx) {
      if (supportsFilter && blurPx > 0) {
        bCtx.filter = `blur(${blurPx}px)`;
      }
      bCtx.drawImage(frontCanvas, 0, 0);
      if (supportsFilter && blurPx > 0) {
        bCtx.filter = 'none';
      }
    }
    return c;
  };

  return {
    front: frontCanvas,
    mid: makeBlurredVariant(1.0),
    back: makeBlurredVariant(2.5),
    outWidth,
    outHeight
  };
}

export function createCrowdCanvas(
  canvas: HTMLCanvasElement,
  options: CrowdCanvasOptions
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return () => {};
  }

  const columns = options.columns ?? 15;
  const rows = options.rows ?? 7;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const supportsFilter = typeof ctx.filter === 'string';

  const img = document.createElement('img');
  const bakedPool: BakedSpriteSet[] = [];
  const walkersByLayer: Record<LayerName, Walker[]> = {
    back: [],
    mid: [],
    front: []
  };

  let stageWidth = 0;
  let stageHeight = 0;
  let destroyed = false;
  let isVisible = false;
  let isTabHidden = document.hidden;
  let tickerAdded = false;
  let resizeTimer: number | null = null;

  let tx = 0;
  let mx = 0;

  const bakePoolOnce = (): void => {
    bakedPool.length = 0;
    const { naturalWidth: w, naturalHeight: h } = img;
    if (w === 0 || h === 0) return;

    const total = columns * rows;
    const cellW = w / columns;
    const cellH = h / rows;

    // Shuffle indices and bake up to BAKED_POOL_SIZE sprites once
    const indices: number[] = [];
    for (let i = 0; i < total; i++) indices.push(i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }

    const poolCount = Math.min(BAKED_POOL_SIZE, total);
    for (let k = 0; k < poolCount; k++) {
      const cellIdx = indices[k];
      const col = cellIdx % columns;
      const row = Math.floor(cellIdx / columns);
      bakedPool.push(
        bakeOutlinedSprite(img, col * cellW, row * cellH, cellW, cellH, supportsFilter)
      );
    }
  };

  const snapYToDevicePixel = (rawY: number, dpr: number): number =>
    Math.round(rawY * dpr) / dpr;

  const makeWalker = (
    layer: LayerSpec,
    indexInLayer: number,
    layerCount: number,
    dpr: number
  ): Walker => {
    const spriteIdx = Math.floor(Math.random() * bakedPool.length);
    const baked = bakedPool[spriteIdx];
    const minHeight = stageHeight * 0.92 * 0.6; // >= 60% of front-row height
    const rawHeight = stageHeight * layer.heightRatio * randomRange(0.96, 1.04);
    const drawHeight = Math.max(minHeight, rawHeight);
    const aspect = baked.outHeight > 0 ? baked.outWidth / baked.outHeight : 264 / 348;
    const drawWidth = drawHeight * aspect;

    // Front overlaps bottom; mid ~12% higher; back ~24% higher; snapped to device pixel
    const rawY =
      stageHeight -
      drawHeight * 0.94 -
      stageHeight * layer.liftFraction;
    const y = snapYToDevicePixel(rawY, dpr);

    const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
    const slotWidth = (stageWidth + drawWidth) / Math.max(1, layerCount);
    const jitter = randomRange(-slotWidth * 0.35, slotWidth * 0.35);
    const x = -drawWidth * 0.5 + (indexInLayer + 0.5) * slotWidth + jitter;

    const widthScale = Math.max(0.4, stageWidth / 1920);
    const speedPx =
      randomRange(layer.speedMin, layer.speedMax) *
      randomRange(0.92, 1.08) *
      widthScale;

    return {
      layer,
      spriteIdx,
      x,
      y,
      drawWidth,
      drawHeight,
      dir,
      speedPx
    };
  };

  const rebuildCrowd = (): void => {
    if (destroyed || bakedPool.length === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    stageWidth = Math.max(1, canvas.clientWidth);
    stageHeight = Math.max(1, canvas.clientHeight);
    canvas.width = Math.floor(stageWidth * dpr);
    canvas.height = Math.floor(stageHeight * dpr);

    const isMobile = window.innerWidth < 768;

    for (const layer of LAYERS) {
      const list = walkersByLayer[layer.name];
      list.length = 0;
      const count = isMobile ? layer.mobileCount : layer.desktopCount;
      for (let i = 0; i < count; i++) {
        list.push(makeWalker(layer, i, count, dpr));
      }
    }

    if (reducedMotion) {
      drawFrame();
    }
  };

  const drawFrame = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);

    const threeVwPx = window.innerWidth * 0.03;

    for (const layer of LAYERS) {
      ctx.globalAlpha = layer.alpha;
      const list = walkersByLayer[layer.name];
      const parallaxPx =
        finePointer && !reducedMotion ? -mx * layer.parallaxFactor * threeVwPx : 0;

      for (let i = 0; i < list.length; i++) {
        const w = list[i];
        const baked = bakedPool[w.spriteIdx][layer.name];
        const drawX = w.x + parallaxPx;

        ctx.save();
        if (w.dir === -1) {
          ctx.translate(drawX + w.drawWidth, w.y);
          ctx.scale(-1, 1);
          ctx.drawImage(baked, 0, 0, w.drawWidth, w.drawHeight);
        } else {
          ctx.translate(drawX, w.y);
          ctx.drawImage(baked, 0, 0, w.drawWidth, w.drawHeight);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  };

  const tick = (_time: number, deltaMs: number): void => {
    if (destroyed || reducedMotion || !isVisible || isTabHidden) return;

    const dt = Math.min(0.05, Math.max(0.001, deltaMs / 1000));

    if (finePointer) {
      mx += (tx - mx) * 0.06;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const widthScale = Math.max(0.4, stageWidth / 1920);

    for (const layer of LAYERS) {
      const list = walkersByLayer[layer.name];
      for (let i = 0; i < list.length; i++) {
        const w = list[i];
        w.x += w.dir * w.speedPx * dt;

        if (w.dir === 1 && w.x > stageWidth + w.drawWidth * 0.2) {
          w.x = -w.drawWidth;
          w.spriteIdx = Math.floor(Math.random() * bakedPool.length);
          w.speedPx =
            randomRange(layer.speedMin, layer.speedMax) *
            randomRange(0.92, 1.08) *
            widthScale;
          w.y = snapYToDevicePixel(
            stageHeight - w.drawHeight * 0.94 - stageHeight * layer.liftFraction,
            dpr
          );
        } else if (w.dir === -1 && w.x < -w.drawWidth * 1.2) {
          w.x = stageWidth + w.drawWidth * 0.2;
          w.spriteIdx = Math.floor(Math.random() * bakedPool.length);
          w.speedPx =
            randomRange(layer.speedMin, layer.speedMax) *
            randomRange(0.92, 1.08) *
            widthScale;
          w.y = snapYToDevicePixel(
            stageHeight - w.drawHeight * 0.94 - stageHeight * layer.liftFraction,
            dpr
          );
        }
      }
    }

    drawFrame();
  };

  const startLoop = (): void => {
    if (destroyed || reducedMotion || !isVisible || isTabHidden) return;
    if (!tickerAdded && bakedPool.length > 0) {
      gsap.ticker.add(tick);
      tickerAdded = true;
    }
  };

  const stopLoop = (): void => {
    if (tickerAdded) {
      gsap.ticker.remove(tick);
      tickerAdded = false;
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!finePointer || reducedMotion) return;
    tx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
  };

  const onResize = (): void => {
    if (destroyed) return;
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
    }
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      if (!destroyed && bakedPool.length > 0) {
        rebuildCrowd();
      }
    }, 200);
  };

  const onVisibilityChange = (): void => {
    isTabHidden = document.hidden;
    if (isTabHidden) stopLoop();
    else if (isVisible) startLoop();
  };

  let observer: IntersectionObserver | null = null;
  const targetToObserve = options.observeTarget ?? canvas.parentElement ?? canvas;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? false;
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    observer.observe(targetToObserve);
  } else {
    isVisible = true;
  }

  window.addEventListener('resize', onResize, { passive: true });
  if (finePointer && !reducedMotion) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  img.onload = () => {
    if (destroyed) return;
    bakePoolOnce();
    rebuildCrowd();
    if (!reducedMotion && isVisible && !isTabHidden) {
      startLoop();
    }
  };
  img.src = options.src;

  return () => {
    destroyed = true;
    img.onload = null;
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
      resizeTimer = null;
    }
    stopLoop();
    bakedPool.length = 0;
    walkersByLayer.back.length = 0;
    walkersByLayer.mid.length = 0;
    walkersByLayer.front.length = 0;
    observer?.disconnect();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
