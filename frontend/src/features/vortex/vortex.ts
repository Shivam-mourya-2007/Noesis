import * as THREE from 'three';
import { VORTEX_CONFIG } from './vortex.config';

export interface VortexController {
  reveal: () => void;
  setMenuOpen: (open: boolean) => void;
  destroy: () => void;
}

const LINE_VERTEX_SHADER = `
  attribute vec4 aParam;
  uniform float uSwirlPhase;
  uniform float uTiltX;
  uniform float uTiltY;
  uniform vec2 uPointerNDC;
  uniform float uPointerActive;
  varying float vAlpha;

  void main() {
    float radius = position.x;
    float y = position.y;
    float baseAngle = position.z;

    float t = aParam.x;
    float speedMul = aParam.y;
    float baseBright = aParam.z;

    // Faster rotation near the tight neck, slower toward outer edges
    float radialSpeed = 1.15 / (0.35 + radius * 0.48);
    float angle = baseAngle + uSwirlPhase * speedMul * radialSpeed;

    vec3 p = vec3(
      cos(angle) * radius,
      y,
      sin(angle) * radius
    );

    // Subtle pointer tilt around X and Z/Y axes
    float cx = cos(uTiltX);
    float sx = sin(uTiltX);
    p.yz = mat2(cx, -sx, sx, cx) * p.yz;

    float cy = cos(uTiltY);
    float sy = sin(uTiltY);
    p.xz = mat2(cy, -sy, sy, cy) * p.xz;

    vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_Position = clipPos;

    vec2 ndc = clipPos.xy / max(0.0001, clipPos.w);
    float ptrDist = distance(ndc, uPointerNDC);
    float ptrGlow = uPointerActive * smoothstep(0.65, 0.0, ptrDist) * 0.55;

    // Brightest around the neck, fading toward top/outer disc edges
    float edgeFade = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.76, 1.0, t));
    float neckFocus = 0.45 + 0.55 * exp(-pow((t - 0.44) * 3.2, 2.0));
    vAlpha = clamp((baseBright * neckFocus * edgeFade) + ptrGlow * edgeFade, 0.0, 1.0);
  }
`;

const LINE_FRAGMENT_SHADER = `
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    float a = vAlpha * uOpacity;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(0.72, 0.74, 0.77), vec3(1.0), clamp(vAlpha * 1.15, 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`;

const DUST_VERTEX_SHADER = `
  attribute vec4 aParam;
  uniform float uSwirlPhase;
  uniform float uTiltX;
  uniform float uTiltY;
  uniform float uPixelRatio;
  varying float vAlpha;

  void main() {
    float radius = position.x;
    float y = position.y;
    float baseAngle = position.z;
    float t = aParam.x;
    float speedMul = aParam.y;
    float size = aParam.z;

    float radialSpeed = 1.15 / (0.35 + radius * 0.48);
    float angle = baseAngle + uSwirlPhase * speedMul * radialSpeed;

    vec3 p = vec3(cos(angle) * radius, y, sin(angle) * radius);

    float cx = cos(uTiltX);
    float sx = sin(uTiltX);
    p.yz = mat2(cx, -sx, sx, cx) * p.yz;

    float cy = cos(uTiltY);
    float sy = sin(uTiltY);
    p.xz = mat2(cy, -sy, sy, cy) * p.xz;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(size * uPixelRatio * (4.2 / max(1.0, -mvPos.z)), 1.0, 4.5);

    float edgeFade = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.8, 1.0, t));
    vAlpha = aParam.w * edgeFade;
  }
`;

const DUST_FRAGMENT_SHADER = `
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float dist = length(d);
    if (dist > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, dist);
    gl_FragColor = vec4(0.92, 0.94, 0.97, soft * vAlpha * uOpacity);
  }
`;

function sampleFunnelPoint(t: number, strandBias: number): { r: number; y: number } {
  // t in [0, 1]: 0 = wide top, ~0.44 = tight bright neck behind headline, 1 = wide flat floor disc
  const neckT = 0.44;
  if (t < neckT) {
    const u = t / neckT;
    const ease = 1.0 - Math.pow(u, 0.72);
    const r = VORTEX_CONFIG.NECK_RADIUS + (VORTEX_CONFIG.TOP_RADIUS - VORTEX_CONFIG.NECK_RADIUS) * ease * strandBias;
    const y = VORTEX_CONFIG.NECK_Y + (1.0 - u) * (VORTEX_CONFIG.FUNNEL_HEIGHT * 0.58);
    return { r, y };
  }
  const u = (t - neckT) / (1.0 - neckT);
  // Flares outward into concentric floor disc
  const flare = Math.pow(u, 1.35);
  const r = VORTEX_CONFIG.NECK_RADIUS + (VORTEX_CONFIG.DISC_RADIUS - VORTEX_CONFIG.NECK_RADIUS) * flare * strandBias;
  const y = VORTEX_CONFIG.NECK_Y - Math.pow(u, 0.52) * (VORTEX_CONFIG.FUNNEL_HEIGHT * 0.46);
  return { r, y };
}

export function initVortex(container: HTMLElement): VortexController {
  const noop: VortexController = {
    reveal: () => {},
    setMenuOpen: () => {},
    destroy: () => {}
  };

  if (typeof window === 'undefined') return noop;

  const isMobile = window.innerWidth < VORTEX_CONFIG.MOBILE_BREAKPOINT;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power'
    });
  } catch {
    container.classList.add('vortex-fallback');
    return noop;
  }

  let currentDpr = Math.min(window.devicePixelRatio || 1, VORTEX_CONFIG.MAX_DPR);
  renderer.setPixelRatio(currentDpr);
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    46,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.1,
    40
  );
  camera.position.set(0, 0.65, 6.4);
  camera.lookAt(0, -0.05, 0);

  const strandCount = isMobile ? VORTEX_CONFIG.STRANDS_MOBILE : VORTEX_CONFIG.STRANDS_DESKTOP;
  const ptsPerStrand = VORTEX_CONFIG.POINTS_PER_STRAND;
  const segsPerStrand = ptsPerStrand - 1;
  const totalVertices = strandCount * segsPerStrand * 2;

  const linePositions = new Float32Array(totalVertices * 3);
  const lineParams = new Float32Array(totalVertices * 4);

  let vOffset = 0;
  for (let s = 0; s < strandCount; s++) {
    const baseAngle = (s / strandCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
    const strandBias = 0.82 + Math.random() * 0.36;
    const twistRate = 2.6 + Math.random() * 1.8;
    const speedMul = 0.75 + Math.random() * 0.55;
    const baseBright = 0.22 + Math.random() * 0.42;

    for (let p = 0; p < segsPerStrand; p++) {
      const t0 = p / (ptsPerStrand - 1);
      const t1 = (p + 1) / (ptsPerStrand - 1);

      const pt0 = sampleFunnelPoint(t0, strandBias);
      const pt1 = sampleFunnelPoint(t1, strandBias);

      const a0 = baseAngle + t0 * Math.PI * twistRate;
      const a1 = baseAngle + t1 * Math.PI * twistRate;

      const idx0 = vOffset * 3;
      linePositions[idx0] = pt0.r;
      linePositions[idx0 + 1] = pt0.y;
      linePositions[idx0 + 2] = a0;

      const pIdx0 = vOffset * 4;
      lineParams[pIdx0] = t0;
      lineParams[pIdx0 + 1] = speedMul;
      lineParams[pIdx0 + 2] = baseBright;
      lineParams[pIdx0 + 3] = s;
      vOffset++;

      const idx1 = vOffset * 3;
      linePositions[idx1] = pt1.r;
      linePositions[idx1 + 1] = pt1.y;
      linePositions[idx1 + 2] = a1;

      const pIdx1 = vOffset * 4;
      lineParams[pIdx1] = t1;
      lineParams[pIdx1 + 1] = speedMul;
      lineParams[pIdx1 + 2] = baseBright;
      lineParams[pIdx1 + 3] = s;
      vOffset++;
    }
  }

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setAttribute('aParam', new THREE.BufferAttribute(lineParams, 4));

  const uniforms = {
    uSwirlPhase: { value: 0 },
    uTiltX: { value: 0 },
    uTiltY: { value: 0 },
    uPointerNDC: { value: new THREE.Vector2(0, 0) },
    uPointerActive: { value: 0 },
    uOpacity: { value: reducedMotion ? 1 : 0 },
    uPixelRatio: { value: currentDpr }
  };

  const lineMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: LINE_VERTEX_SHADER,
    fragmentShader: LINE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);

  // Dust particles drifting along the funnel
  const dustCount = isMobile ? VORTEX_CONFIG.DUST_COUNT_MOBILE : VORTEX_CONFIG.DUST_COUNT_DESKTOP;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustParams = new Float32Array(dustCount * 4);
  for (let i = 0; i < dustCount; i++) {
    const t = Math.random();
    const bias = 0.78 + Math.random() * 0.44;
    const pt = sampleFunnelPoint(t, bias);
    const angle = Math.random() * Math.PI * 2;
    dustPositions[i * 3] = pt.r;
    dustPositions[i * 3 + 1] = pt.y + (Math.random() - 0.5) * 0.14;
    dustPositions[i * 3 + 2] = angle;

    dustParams[i * 4] = t;
    dustParams[i * 4 + 1] = 0.7 + Math.random() * 0.7;
    dustParams[i * 4 + 2] = 1.4 + Math.random() * 2.2;
    dustParams[i * 4 + 3] = 0.35 + Math.random() * 0.55;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aParam', new THREE.BufferAttribute(dustParams, 4));

  const dustMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: DUST_VERTEX_SHADER,
    fragmentShader: DUST_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  function resize(): void {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();

  if (reducedMotion) {
    renderer.render(scene, camera);
    window.addEventListener('resize', () => {
      resize();
      renderer.render(scene, camera);
    });
    return {
      reveal: () => {
        uniforms.uOpacity.value = 1;
        renderer.render(scene, camera);
      },
      setMenuOpen: () => {},
      destroy: () => {
        lineGeo.dispose();
        lineMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }

  let isRevealed = false;
  let revealElapsed = 0;
  let isMenuOpen = false;
  let isTabHidden = document.hidden;
  let isHeroVisible = true;
  let rafId: number | null = null;
  let lastTime = 0;

  // Adaptive quality tracking during first 2s
  let adaptiveDone = false;
  let adaptiveElapsedMs = 0;
  let adaptiveFrames = 0;

  // Pointer interaction state
  let targetTiltX = 0;
  let targetTiltY = 0;
  let targetPtrX = 0;
  let targetPtrY = 0;
  let pointerBoost = 0;
  let pointerSeen = false;

  function onPointerMove(e: PointerEvent): void {
    if (!finePointer) return;
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    targetPtrX = nx;
    targetPtrY = ny;
    targetTiltY = nx * VORTEX_CONFIG.POINTER_TILT_RAD;
    targetTiltX = -ny * VORTEX_CONFIG.POINTER_TILT_RAD * 0.7;
    pointerBoost = Math.min(1, pointerBoost + 0.35);
    pointerSeen = true;
  }

  function shouldRun(): boolean {
    return isRevealed && !isMenuOpen && !isTabHidden && isHeroVisible;
  }

  function tick(now: number): void {
    rafId = null;
    if (!shouldRun()) return;

    const rawDtMs = now - lastTime;
    const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
    lastTime = now;

    // Adaptive quality check during first 2 seconds
    if (!adaptiveDone) {
      adaptiveElapsedMs += rawDtMs;
      adaptiveFrames++;
      if (adaptiveElapsedMs >= VORTEX_CONFIG.ADAPTIVE_SAMPLE_MS) {
        adaptiveDone = true;
        const avgMs = adaptiveElapsedMs / Math.max(1, adaptiveFrames);
        if (avgMs > VORTEX_CONFIG.ADAPTIVE_FRAME_THRESHOLD_MS) {
          const reducedVerts = Math.floor(totalVertices * VORTEX_CONFIG.ADAPTIVE_STRAND_KEEP_RATIO);
          lineGeo.setDrawRange(0, reducedVerts - (reducedVerts % 2));
          currentDpr = 1;
          renderer.setPixelRatio(1);
          uniforms.uPixelRatio.value = 1;
        }
      }
    }

    // Fade in & ease swirl speed up from standstill over 1.5s
    revealElapsed = Math.min(VORTEX_CONFIG.FADE_IN_DURATION, revealElapsed + dt);
    const revealEase = 1 - Math.pow(1 - revealElapsed / VORTEX_CONFIG.FADE_IN_DURATION, 2);
    uniforms.uOpacity.value = revealEase;

    pointerBoost *= Math.pow(0.92, dt * 60);
    const speed =
      (VORTEX_CONFIG.SWIRL_BASE_SPEED + pointerBoost * VORTEX_CONFIG.SWIRL_BOOST_MAX) * revealEase;
    uniforms.uSwirlPhase.value += speed * dt;

    // Smooth laggy pointer tilt and glow position
    const lag = 1 - Math.pow(1 - VORTEX_CONFIG.POINTER_LAG, dt * 60);
    uniforms.uTiltX.value += (targetTiltX - uniforms.uTiltX.value) * lag;
    uniforms.uTiltY.value += (targetTiltY - uniforms.uTiltY.value) * lag;
    uniforms.uPointerNDC.value.x += (targetPtrX - uniforms.uPointerNDC.value.x) * lag;
    uniforms.uPointerNDC.value.y += (targetPtrY - uniforms.uPointerNDC.value.y) * lag;
    if (pointerSeen) {
      uniforms.uPointerActive.value += (1 - uniforms.uPointerActive.value) * lag;
    }

    renderer.render(scene, camera);

    if (shouldRun()) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function startLoop(): void {
    if (rafId === null && shouldRun()) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function onVisibilityChange(): void {
    isTabHidden = document.hidden;
    if (isTabHidden) stopLoop();
    else startLoop();
  }

  const heroEl = container.closest('.home-hero') ?? container;
  let io: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        isHeroVisible = entries[0]?.isIntersecting ?? true;
        if (isHeroVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 }
    );
    io.observe(heroEl);
  }

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    reveal: () => {
      isRevealed = true;
      startLoop();
    },
    setMenuOpen: (open: boolean) => {
      isMenuOpen = open;
      if (open) stopLoop();
      else startLoop();
    },
    destroy: () => {
      stopLoop();
      io?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      lineGeo.dispose();
      lineMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
