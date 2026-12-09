import * as THREE from 'three';

export interface BackgroundSceneController {
  setIntensity: (target: number) => void;
  setHeroProgress: (progress: number) => void;
  getFpsStats: () => { tier: string; renderScale: number; avgFrameMs: number };
  destroy: () => void;
}

const SILK_VERTEX_SHADER = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const SILK_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform float uIntensity;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // 4-octave fbm, no nested loops
  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.02 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    // Subtle cursor bend on desktop (uMouse is 0,0 on touch/reduced motion)
    vec2 mouseDelta = p - uMouse * vec2(aspect, 1.0) * 0.5;
    float mouseDist = length(mouseDelta);
    p += normalize(mouseDelta + 0.001) * exp(-mouseDist * 2.6) * length(uMouse) * 0.18;

    // Diagonal silk flow
    float t = uTime * 0.065;
    vec2 diag = vec2(p.x * 1.15 + p.y * 0.85, p.y * 1.15 - p.x * 0.65);

    // Single-pass domain warp
    vec2 q = vec2(
      fbm(diag * 1.35 + vec2(t, t * 0.6)),
      fbm(diag * 1.35 + vec2(-t * 0.5, t * 0.8) + vec2(4.2, 1.3))
    );
    float f = fbm(diag * 1.45 + 1.65 * q + vec2(t * 0.35, -t * 0.25));

    // Fold ridge mask
    float ridge = smoothstep(0.56, 0.88, f);
    float fineHighlight = pow(clamp(f, 0.0, 1.0), 4.0) * ridge;

    // Vignette: darker behind horizontal center headline and at screen edges
    float edgeVignette = smoothstep(1.18, 0.18, length((uv - 0.5) * vec2(1.15, 1.0)));
    float centerReadability = mix(0.68, 1.0, smoothstep(0.05, 0.55, abs(uv.x - 0.5)));
    float mask = edgeVignette * centerReadability * uIntensity;

    vec3 cBg = vec3(0.0392, 0.0196, 0.0235);         // #0A0506
    vec3 cMaroonDeep = vec3(0.2275, 0.0392, 0.0706); // #3A0A12
    vec3 cMaroon = vec3(0.4196, 0.0588, 0.1020);     // #6B0F1A
    vec3 cRed = vec3(0.7569, 0.1529, 0.1765);        // #C1272D

    vec3 foldColor = mix(cMaroonDeep, cMaroon, smoothstep(0.32, 0.72, f));
    foldColor += cRed * fineHighlight * 0.42;

    vec3 col = mix(cBg, foldColor, clamp(f * 0.88 * mask, 0.0, 0.92));

    // Cap peak brightness <= 55% so hero typography stays high contrast
    float lum = max(col.r, max(col.g, col.b));
    if (lum > 0.55) {
      col *= 0.55 / lum;
    }

    // Tiny dither to eliminate 8-bit banding
    float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    col = clamp(col + dither, 0.0, 1.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function initBackgroundScene(container: HTMLElement): BackgroundSceneController {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isMobile = window.innerWidth < 768;

  const applyCssFallback = (): void => {
    container.classList.add('home-bg-css-fallback');
  };

  let canvas: HTMLCanvasElement | null = document.createElement('canvas');
  canvas.className = 'home-bg-shader-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '0'
  });

  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance'
    });
  } catch {
    canvas = null;
    applyCssFallback();
    return {
      setIntensity: () => {},
      setHeroProgress: () => {},
      getFpsStats: () => ({ tier: 'css-fallback', renderScale: 0, avgFrameMs: 0 }),
      destroy: () => {}
    };
  }

  container.prepend(canvas);
  renderer.setClearColor(0x0a0506, 1);

  const scene = new THREE.Scene();
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const particleCam = new THREE.PerspectiveCamera(45, 1, 0.1, 20);
  particleCam.position.set(0, 0, 5);

  const uniforms = {
    uTime: { value: 12.0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uIntensity: { value: 1.0 }
  };

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMat = new THREE.ShaderMaterial({
    vertexShader: SILK_VERTEX_SHADER,
    fragmentShader: SILK_FRAGMENT_SHADER,
    uniforms,
    depthTest: false,
    depthWrite: false
  });
  const quadMesh = new THREE.Mesh(quadGeo, quadMat);
  quadMesh.frustumCulled = false;

  // Background shader scene + particle overlay scene
  const bgScene = new THREE.Scene();
  bgScene.add(quadMesh);

  // Rose #E8B4B0 particles (hero only: fade 0%->60% hero scroll, halved on mobile/low-tier)
  const nav = navigator as Navigator & { deviceMemory?: number };
  const isLowTier =
    isMobile ||
    (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4) ||
    (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4);

  const maxParticles = reducedMotion ? 0 : isLowTier ? 70 : 140;
  let activeParticles = maxParticles;

  const pGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(Math.max(1, maxParticles) * 3);
  const speeds = new Float32Array(Math.max(1, maxParticles));
  for (let i = 0; i < maxParticles; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 9.0;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 5.4;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 2.5;
    speeds[i] = 0.08 + Math.random() * 0.16;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setDrawRange(0, activeParticles);

  const pMat = new THREE.PointsMaterial({
    color: 0xe8b4b0,
    size: 0.032,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  let renderScale = isMobile ? 0.4 : 0.5;
  let targetMouseX = 0;
  let targetMouseY = 0;
  let intensity = 1.0;
  let heroParticleAlpha = 1.0;
  let destroyed = false;
  let contextLost = false;
  let isTabHidden = document.hidden;
  let stoppedStatic = reducedMotion;
  let rafId: number | null = null;
  let resizeTimer: number | null = null;
  let lastRenderTime = performance.now();

  // Auto-quality measurement (two 90-frame windows)
  let qualityStage: 0 | 1 | 2 = reducedMotion ? 2 : 0;
  let frameCount = 0;
  let frameTimeSum = 0;

  const updateSize = (): void => {
    if (!renderer || destroyed) return;
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const scaledDpr = dpr * renderScale;
    renderer.setPixelRatio(scaledDpr);
    renderer.setSize(vw, vh, false);
    uniforms.uResolution.value.set(
      Math.max(1, Math.floor(vw * scaledDpr)),
      Math.max(1, Math.floor(vh * scaledDpr))
    );
    particleCam.aspect = vw / vh;
    particleCam.updateProjectionMatrix();
  };

  updateSize();

  const renderOnce = (dtSec: number): void => {
    if (!renderer || destroyed || contextLost) return;

    if (!reducedMotion) {
      uniforms.uTime.value += dtSec;
      if (finePointer) {
        uniforms.uMouse.value.x += (targetMouseX - uniforms.uMouse.value.x) * 0.06;
        uniforms.uMouse.value.y += (targetMouseY - uniforms.uMouse.value.y) * 0.06;
      }
    }
    uniforms.uIntensity.value = intensity;

    renderer.autoClear = true;
    renderer.render(bgScene, orthoCam);

    if (activeParticles > 0 && heroParticleAlpha > 0.001 && !reducedMotion) {
      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < activeParticles; i++) {
        arr[i * 3 + 1] += speeds[i] * dtSec;
        if (arr[i * 3 + 1] > 2.8) {
          arr[i * 3 + 1] = -2.8;
        }
      }
      posAttr.needsUpdate = true;
      pMat.opacity = 0.22 * heroParticleAlpha;
      renderer.autoClear = false;
      renderer.render(scene, particleCam);
      renderer.autoClear = true;
    }
  };

  const loop = (now: number): void => {
    rafId = null;
    if (destroyed || isTabHidden || stoppedStatic || contextLost) return;

    const elapsedMs = now - lastRenderTime;
    // Outside hero (intensity < 0.5), cap at 30 fps
    const minIntervalMs = intensity < 0.5 ? 33.33 : 0;
    if (elapsedMs < minIntervalMs) {
      rafId = requestAnimationFrame(loop);
      return;
    }

    const dtSec = Math.min(0.05, Math.max(0.001, elapsedMs / 1000));
    lastRenderTime = now;

    const t0 = performance.now();
    renderOnce(dtSec);
    const frameMs = performance.now() - t0;

    if (qualityStage < 2) {
      frameCount += 1;
      frameTimeSum += frameMs;
      if (frameCount >= 90) {
        const avg = frameTimeSum / frameCount;
        frameCount = 0;
        frameTimeSum = 0;
        if (avg > 24) {
          if (qualityStage === 0) {
            qualityStage = 1;
            renderScale = 0.35;
            activeParticles = Math.floor(activeParticles * 0.5);
            pGeo.setDrawRange(0, activeParticles);
            updateSize();
          } else {
            qualityStage = 2;
            stoppedStatic = true;
            return;
          }
        } else {
          // Passed quality check
          qualityStage = 2;
        }
      }
    }

    rafId = requestAnimationFrame(loop);
  };

  const startLoop = (): void => {
    if (destroyed || isTabHidden || stoppedStatic || contextLost) return;
    if (rafId === null) {
      lastRenderTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  };

  // Render initial frame immediately (and stay static for prefers-reduced-motion)
  renderOnce(0);
  if (!reducedMotion) {
    startLoop();
  }

  const onPointerMove = (e: PointerEvent): void => {
    if (!finePointer || reducedMotion) return;
    targetMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2.0;
    targetMouseY = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2.0;
  };

  const onVisibilityChange = (): void => {
    isTabHidden = document.hidden;
    if (isTabHidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      startLoop();
    }
  };

  const onResize = (): void => {
    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      updateSize();
      if (stoppedStatic) renderOnce(0);
    }, 150);
  };

  const onContextLost = (e: Event): void => {
    e.preventDefault();
    contextLost = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const onContextRestored = (): void => {
    contextLost = false;
    updateSize();
    renderOnce(0);
    startLoop();
  };

  if (finePointer && !reducedMotion) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
  }
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize, { passive: true });
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  return {
    setIntensity: (target: number) => {
      intensity = Math.max(0, Math.min(1, target));
      if (stoppedStatic) renderOnce(0);
    },
    setHeroProgress: (progress: number) => {
      heroParticleAlpha = Math.max(0, Math.min(1, 1 - progress / 0.6));
    },
    getFpsStats: () => ({
      tier: qualityStage === 1 ? 'downgraded' : stoppedStatic ? 'static' : 'normal',
      renderScale,
      avgFrameMs: frameCount > 0 ? +(frameTimeSum / frameCount).toFixed(2) : 0
    }),
    destroy: () => {
      destroyed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
        resizeTimer = null;
      }
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      canvas?.removeEventListener('webglcontextlost', onContextLost);
      canvas?.removeEventListener('webglcontextrestored', onContextRestored);
      quadGeo.dispose();
      quadMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer?.dispose();
      canvas?.remove();
    }
  };
}
