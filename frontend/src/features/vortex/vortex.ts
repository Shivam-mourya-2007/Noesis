import * as THREE from 'three';
import { VORTEX_CONFIG } from './vortex.config';

export interface VortexController {
  reveal: () => void;
  setMenuOpen: (open: boolean) => void;
  destroy: () => void;
}

const DEG_TO_RAD = Math.PI / 180;

const SHARED_LEGIBILITY_GLSL = `
  float computeLegibilityDim(vec2 ndc, float headerNdcY, float headlineDim, float headerDim) {
    // Dim behind centered headline area
    vec2 hDelta = vec2((ndc.x) / 0.58, (ndc.y - 0.04) / 0.28);
    float hDist = dot(hDelta, hDelta);
    float hMask = 1.0 - smoothstep(0.15, 1.15, hDist);
    float dHeadline = mix(1.0, headlineDim, hMask);

    // Dim top ~90px header zone
    float topMask = smoothstep(headerNdcY - 0.08, headerNdcY + 0.04, ndc.y);
    float dHeader = mix(1.0, headerDim, topMask);

    return dHeadline * dHeader;
  }
`;

const STRAND_VERTEX_SHADER = `
  attribute vec4 aParam;
  uniform float uElapsed;
  uniform float uAxisTiltZ;
  uniform float uAxisTiltX;
  uniform float uTiltX;
  uniform float uTiltY;
  uniform vec2 uPointerNDC;
  uniform float uPointerActive;
  uniform float uBackDepthDim;
  uniform float uHeadlineDim;
  uniform float uHeaderDim;
  uniform float uHeaderNdcY;
  uniform float uPointerBrightenMax;
  uniform float uRimSpeed;
  uniform float uNeckSpeed;
  varying float vAlpha;

  ${SHARED_LEGIBILITY_GLSL}

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    // position: (radius, y, baseAngle), aParam: (t, speedMul, baseOpacity, flareFactor)
    float radius = position.x;
    float y = position.y;
    float baseAngle = position.z;

    float t = aParam.x;
    float speedMul = aParam.y;
    float baseOpacity = aParam.z;
    float flareFactor = aParam.w;

    // Smooth angular speed interpolation between rim (slow) and neck (faster)
    float neckProximity = exp(-pow((t - 0.78) * 3.4, 2.0));
    float angSpeed = mix(uRimSpeed, uNeckSpeed, neckProximity) * speedMul;
    float angle = baseAngle + uElapsed * angSpeed;

    vec3 p = vec3(cos(angle) * radius, y, sin(angle) * radius);

    // Asymmetric upper-right swoop flare toward top rim
    p.x += flareFactor * ${VORTEX_CONFIG.RIM_FLARE_X.toFixed(3)};
    p.y += flareFactor * ${VORTEX_CONFIG.RIM_FLARE_Y.toFixed(3)};

    // Permanent tornado axis tilt + damped pointer tilt
    p.xy = rot2(uAxisTiltZ) * p.xy;
    p.yz = rot2(uAxisTiltX + uTiltX) * p.yz;
    p.xz = rot2(uTiltY) * p.xz;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Depth fade: back of funnel (~40% brightness of front) + distance attenuation
    float depthFactor = smoothstep(-2.4, 2.0, p.z);
    float backDim = mix(uBackDepthDim, 1.0, depthFactor);

    // Rim & base fade
    float endFade = smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.86, 1.0, t));

    vec2 ndc = gl_Position.xy / max(0.0001, gl_Position.w);
    float ptrDist = distance(ndc, uPointerNDC);
    float ptrBoost = 1.0 + uPointerActive * uPointerBrightenMax * smoothstep(0.55, 0.0, ptrDist);

    float legibility = computeLegibilityDim(ndc, uHeaderNdcY, uHeadlineDim, uHeaderDim);
    vAlpha = clamp(baseOpacity * backDim * endFade * ptrBoost * legibility, 0.0, 0.42);
  }
`;

const STRAND_FRAGMENT_SHADER = `
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    float a = vAlpha * uOpacity;
    if (a < 0.003) discard;
    vec3 col = mix(vec3(0.72, 0.74, 0.77), vec3(0.95, 0.96, 0.98), clamp(vAlpha * 2.2, 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`;

const RING_VERTEX_SHADER = `
  attribute vec4 aParam;
  uniform float uElapsed;
  uniform float uAxisTiltZ;
  uniform float uAxisTiltX;
  uniform float uTiltX;
  uniform float uTiltY;
  uniform vec2 uPointerNDC;
  uniform float uPointerActive;
  uniform float uBackDepthDim;
  uniform float uPointerBrightenMax;
  varying float vAlpha;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    // position: (radius, floorY, baseAngle), aParam: (ringNorm, speedMul, baseOpacity, 0)
    float radius = position.x;
    float y = position.y;
    float angle = position.z + uElapsed * aParam.y;
    float ringNorm = aParam.x;
    float baseOpacity = aParam.z;

    vec3 p = vec3(cos(angle) * radius, y, sin(angle) * radius);

    p.xy = rot2(uAxisTiltZ * 0.45) * p.xy;
    p.yz = rot2(uAxisTiltX + uTiltX * 0.65) * p.yz;
    p.xz = rot2(uTiltY * 0.65) * p.xz;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Brightness curve: dim near neck, brightest mid-way out, fading to 0 at edges/bottom
    float midCurve = smoothstep(0.0, 0.28, ringNorm) * (1.0 - smoothstep(0.58, 1.0, ringNorm));
    float depthFactor = smoothstep(-4.2, 3.2, p.z);
    float backDim = mix(uBackDepthDim, 1.0, depthFactor);

    vec2 ndc = gl_Position.xy / max(0.0001, gl_Position.w);
    float ptrDist = distance(ndc, uPointerNDC);
    float ptrBoost = 1.0 + uPointerActive * uPointerBrightenMax * smoothstep(0.55, 0.0, ptrDist);

    // Fade at bottom edge of screen
    float bottomFade = smoothstep(-0.98, -0.78, ndc.y);

    vAlpha = clamp(baseOpacity * midCurve * backDim * ptrBoost * bottomFade, 0.0, 0.36);
  }
`;

const DUST_VERTEX_SHADER = `
  attribute vec4 aParam;
  uniform float uElapsed;
  uniform float uAxisTiltZ;
  uniform float uAxisTiltX;
  uniform float uTiltX;
  uniform float uTiltY;
  uniform float uPixelRatio;
  uniform float uBackDepthDim;
  uniform float uHeadlineDim;
  uniform float uHeaderDim;
  uniform float uHeaderNdcY;
  uniform float uRimSpeed;
  uniform float uNeckSpeed;
  varying float vAlpha;

  ${SHARED_LEGIBILITY_GLSL}

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    float radius = position.x;
    float y = position.y;
    float t = aParam.x;
    float speedMul = aParam.y;
    float sizePx = aParam.z;
    float baseOpacity = aParam.w;

    float neckProximity = exp(-pow((t - 0.78) * 3.4, 2.0));
    float angSpeed = mix(uRimSpeed, uNeckSpeed, neckProximity) * speedMul;
    float angle = position.z + uElapsed * angSpeed;
    float flareFactor = pow(max(0.0, 1.0 - t), 2.0);

    vec3 p = vec3(cos(angle) * radius, y, sin(angle) * radius);
    p.x += flareFactor * ${VORTEX_CONFIG.RIM_FLARE_X.toFixed(3)};
    p.y += flareFactor * ${VORTEX_CONFIG.RIM_FLARE_Y.toFixed(3)};

    p.xy = rot2(uAxisTiltZ) * p.xy;
    p.yz = rot2(uAxisTiltX + uTiltX) * p.yz;
    p.xz = rot2(uTiltY) * p.xz;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(sizePx * uPixelRatio, 1.0, 2.4);

    float depthFactor = smoothstep(-2.4, 2.0, p.z);
    float backDim = mix(uBackDepthDim, 1.0, depthFactor);
    float endFade = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.84, 1.0, t));
    float neckBoost = 0.7 + 0.45 * neckProximity;

    vec2 ndc = gl_Position.xy / max(0.0001, gl_Position.w);
    float legibility = computeLegibilityDim(ndc, uHeaderNdcY, uHeadlineDim, uHeaderDim);

    vAlpha = clamp(baseOpacity * backDim * endFade * neckBoost * legibility, 0.0, 0.35);
  }
`;

const DUST_FRAGMENT_SHADER = `
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float dist = length(d);
    if (dist > 0.5) discard;
    float soft = smoothstep(0.5, 0.1, dist);
    gl_FragColor = vec4(0.92, 0.94, 0.97, soft * vAlpha * uOpacity);
  }
`;

function sampleTrumpetPoint(t: number, radiusScale: number): { r: number; y: number; flare: number } {
  // Concave trumpet profile: t=0 wide top rim, t=0.78 tight neck behind headline, t=1.0 gently flares toward floor
  const neckT = 0.78;
  if (t <= neckT) {
    const u = t / neckT; // 0 at top rim, 1 at neck
    const trumpet = Math.pow(1.0 - u, VORTEX_CONFIG.FUNNEL_STEEPNESS);
    const r =
      VORTEX_CONFIG.NECK_RADIUS +
      (VORTEX_CONFIG.TOP_RIM_RADIUS - VORTEX_CONFIG.NECK_RADIUS) * trumpet * radiusScale;
    const y =
      VORTEX_CONFIG.NECK_Y +
      (VORTEX_CONFIG.FUNNEL_TOP_Y - VORTEX_CONFIG.NECK_Y) * Math.pow(1.0 - u, 1.15);
    return { r, y, flare: Math.pow(1.0 - u, 2.0) };
  }

  const u = (t - neckT) / (1.0 - neckT); // 0 at neck, 1 at floor base
  const r = VORTEX_CONFIG.NECK_RADIUS + (VORTEX_CONFIG.FLOOR_INNER_RADIUS - VORTEX_CONFIG.NECK_RADIUS) * Math.pow(u, 1.5);
  const y = VORTEX_CONFIG.NECK_Y + (VORTEX_CONFIG.FLOOR_Y - VORTEX_CONFIG.NECK_Y) * Math.pow(u, 0.85);
  return { r, y, flare: 0.0 };
}

export function initVortex(container: HTMLElement): VortexController {
  const noop: VortexController = {
    reveal: () => { },
    setMenuOpen: () => { },
    destroy: () => { }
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
    44,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.1,
    40
  );
  camera.position.set(0, 0.85, 6.8);
  camera.lookAt(0, -0.1, 0);

  // 1. Build smooth trumpet spiral strands (>= 220 points per strand, zero per-point noise)
  const strandCount = isMobile ? VORTEX_CONFIG.STRANDS_MOBILE : VORTEX_CONFIG.STRANDS_DESKTOP;
  const ptsPerStrand = VORTEX_CONFIG.POINTS_PER_STRAND;
  const segsPerStrand = ptsPerStrand - 1;
  const totalStrandVerts = strandCount * segsPerStrand * 2;

  const strandPos = new Float32Array(totalStrandVerts * 3);
  const strandParam = new Float32Array(totalStrandVerts * 4);

  let sOff = 0;
  for (let s = 0; s < strandCount; s++) {
    const baseAngle = (s / strandCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const radiusScale = 0.86 + Math.random() * 0.28;
    const turns =
      VORTEX_CONFIG.TURNS_MIN +
      Math.random() * (VORTEX_CONFIG.TURNS_MAX - VORTEX_CONFIG.TURNS_MIN);
    const speedMul = 0.78 + Math.random() * 0.44;
    const baseOpacity =
      VORTEX_CONFIG.STRAND_OPACITY_MIN +
      Math.random() * (VORTEX_CONFIG.STRAND_OPACITY_MAX - VORTEX_CONFIG.STRAND_OPACITY_MIN);

    for (let p = 0; p < segsPerStrand; p++) {
      const t0 = p / (ptsPerStrand - 1);
      const t1 = (p + 1) / (ptsPerStrand - 1);
      const pt0 = sampleTrumpetPoint(t0, radiusScale);
      const pt1 = sampleTrumpetPoint(t1, radiusScale);

      const a0 = baseAngle + t0 * Math.PI * 2 * turns;
      const a1 = baseAngle + t1 * Math.PI * 2 * turns;

      const i0 = sOff * 3;
      strandPos[i0] = pt0.r;
      strandPos[i0 + 1] = pt0.y;
      strandPos[i0 + 2] = a0;

      const p0 = sOff * 4;
      strandParam[p0] = t0;
      strandParam[p0 + 1] = speedMul;
      strandParam[p0 + 2] = baseOpacity;
      strandParam[p0 + 3] = pt0.flare;
      sOff++;

      const i1 = sOff * 3;
      strandPos[i1] = pt1.r;
      strandPos[i1 + 1] = pt1.y;
      strandPos[i1 + 2] = a1;

      const p1 = sOff * 4;
      strandParam[p1] = t1;
      strandParam[p1 + 1] = speedMul;
      strandParam[p1 + 2] = baseOpacity;
      strandParam[p1 + 3] = pt1.flare;
      sOff++;
    }
  }

  const strandGeo = new THREE.BufferGeometry();
  strandGeo.setAttribute('position', new THREE.BufferAttribute(strandPos, 3));
  strandGeo.setAttribute('aParam', new THREE.BufferAttribute(strandParam, 4));

  // 2. Build clean concentric elliptical floor rings
  const ringCount = isMobile
    ? VORTEX_CONFIG.FLOOR_RINGS_MOBILE
    : VORTEX_CONFIG.FLOOR_RINGS_DESKTOP;
  const ringPts = VORTEX_CONFIG.FLOOR_RING_POINTS;
  const totalRingVerts = ringCount * ringPts * 2;

  const ringPos = new Float32Array(totalRingVerts * 3);
  const ringParam = new Float32Array(totalRingVerts * 4);

  let rOff = 0;
  for (let rIdx = 0; rIdx < ringCount; rIdx++) {
    const ringNorm = rIdx / Math.max(1, ringCount - 1);
    // Spacing grows outward smoothly, leaving dark empty center around neck base
    const radius =
      VORTEX_CONFIG.FLOOR_INNER_RADIUS +
      (VORTEX_CONFIG.FLOOR_OUTER_RADIUS - VORTEX_CONFIG.FLOOR_INNER_RADIUS) *
      Math.pow(ringNorm, 1.38);
    const speedMul = (0.04 + 0.06 * (1.0 - ringNorm)) * (rIdx % 2 === 0 ? 1.0 : 0.82);
    const ringOpacity = VORTEX_CONFIG.FLOOR_RING_OPACITY * (0.75 + 0.35 * Math.sin(rIdx * 1.7));

    for (let p = 0; p < ringPts; p++) {
      const a0 = (p / ringPts) * Math.PI * 2;
      const a1 = ((p + 1) / ringPts) * Math.PI * 2;

      const i0 = rOff * 3;
      ringPos[i0] = radius;
      ringPos[i0 + 1] = VORTEX_CONFIG.FLOOR_Y;
      ringPos[i0 + 2] = a0;

      const p0 = rOff * 4;
      ringParam[p0] = ringNorm;
      ringParam[p0 + 1] = speedMul;
      ringParam[p0 + 2] = ringOpacity;
      ringParam[p0 + 3] = 0;
      rOff++;

      const i1 = rOff * 3;
      ringPos[i1] = radius;
      ringPos[i1 + 1] = VORTEX_CONFIG.FLOOR_Y;
      ringPos[i1 + 2] = a1;

      const p1 = rOff * 4;
      ringParam[p1] = ringNorm;
      ringParam[p1 + 1] = speedMul;
      ringParam[p1 + 2] = ringOpacity;
      ringParam[p1 + 3] = 0;
      rOff++;
    }
  }

  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
  ringGeo.setAttribute('aParam', new THREE.BufferAttribute(ringParam, 4));

  // 3. Build dust particles along strand paths
  const dustCount = isMobile ? VORTEX_CONFIG.DUST_COUNT_MOBILE : VORTEX_CONFIG.DUST_COUNT_DESKTOP;
  const dustPos = new Float32Array(dustCount * 3);
  const dustParam = new Float32Array(dustCount * 4);
  for (let i = 0; i < dustCount; i++) {
    const t = Math.random();
    const radiusScale = 0.84 + Math.random() * 0.32;
    const pt = sampleTrumpetPoint(t, radiusScale);
    const angle = Math.random() * Math.PI * 2;

    dustPos[i * 3] = pt.r;
    dustPos[i * 3 + 1] = pt.y + (Math.random() - 0.5) * 0.08;
    dustPos[i * 3 + 2] = angle;

    dustParam[i * 4] = t;
    dustParam[i * 4 + 1] = 0.72 + Math.random() * 0.56;
    dustParam[i * 4 + 2] =
      VORTEX_CONFIG.DUST_SIZE_MIN +
      Math.random() * (VORTEX_CONFIG.DUST_SIZE_MAX - VORTEX_CONFIG.DUST_SIZE_MIN);
    dustParam[i * 4 + 3] = 0.12 + Math.random() * (VORTEX_CONFIG.DUST_OPACITY_MAX - 0.12);
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aParam', new THREE.BufferAttribute(dustParam, 4));

  const uniforms = {
    uElapsed: { value: 0 },
    uAxisTiltZ: { value: VORTEX_CONFIG.AXIS_TILT_Z_DEG * DEG_TO_RAD },
    uAxisTiltX: { value: VORTEX_CONFIG.AXIS_TILT_X_DEG * DEG_TO_RAD },
    uTiltX: { value: 0 },
    uTiltY: { value: 0 },
    uPointerNDC: { value: new THREE.Vector2(0, 0) },
    uPointerActive: { value: 0 },
    uOpacity: { value: reducedMotion ? 1 : 0 },
    uPixelRatio: { value: currentDpr },
    uBackDepthDim: { value: VORTEX_CONFIG.BACK_DEPTH_DIM },
    uHeadlineDim: { value: VORTEX_CONFIG.HEADLINE_DIM },
    uHeaderDim: { value: VORTEX_CONFIG.HEADER_DIM },
    uHeaderNdcY: { value: 1.0 - (180 / Math.max(400, window.innerHeight)) },
    uPointerBrightenMax: { value: VORTEX_CONFIG.POINTER_BRIGHTEN_MAX },
    uRimSpeed: { value: (Math.PI * 2) / VORTEX_CONFIG.ROTATION_PERIOD_RIM_S },
    uNeckSpeed: { value: (Math.PI * 2) / VORTEX_CONFIG.ROTATION_PERIOD_NECK_S }
  };

  const strandMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: STRAND_VERTEX_SHADER,
    fragmentShader: STRAND_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const ringMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: STRAND_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const dustMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: DUST_VERTEX_SHADER,
    fragmentShader: DUST_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  scene.add(new THREE.LineSegments(strandGeo, strandMat));
  scene.add(new THREE.LineSegments(ringGeo, ringMat));
  scene.add(new THREE.Points(dustGeo, dustMat));

  function resize(): void {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.uHeaderNdcY.value = 1.0 - (180 / Math.max(400, h));
    renderer.setSize(w, h, false);
  }
  resize();

  if (reducedMotion) {
    renderer.render(scene, camera);
    const onResizeReduced = () => {
      resize();
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResizeReduced, { passive: true });
    return {
      reveal: () => {
        uniforms.uOpacity.value = 1;
        renderer.render(scene, camera);
      },
      setMenuOpen: () => { },
      destroy: () => {
        window.removeEventListener('resize', onResizeReduced);
        strandGeo.dispose();
        strandMat.dispose();
        ringGeo.dispose();
        ringMat.dispose();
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

  let adaptiveDone = false;
  let adaptiveElapsedMs = 0;
  let adaptiveFrames = 0;

  let targetTiltX = 0;
  let targetTiltY = 0;
  let targetPtrX = 0;
  let targetPtrY = 0;
  let pointerSeen = false;
  const maxTiltRad = VORTEX_CONFIG.POINTER_TILT_MAX_DEG * DEG_TO_RAD;

  function onPointerMove(e: PointerEvent): void {
    if (!finePointer) return;
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    targetPtrX = nx;
    targetPtrY = ny;
    targetTiltY = nx * maxTiltRad;
    targetTiltX = -ny * maxTiltRad * 0.7;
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

    if (!adaptiveDone) {
      adaptiveElapsedMs += rawDtMs;
      adaptiveFrames++;
      if (adaptiveElapsedMs >= VORTEX_CONFIG.ADAPTIVE_SAMPLE_MS) {
        adaptiveDone = true;
        const avgMs = adaptiveElapsedMs / Math.max(1, adaptiveFrames);
        if (avgMs > VORTEX_CONFIG.ADAPTIVE_FRAME_THRESHOLD_MS) {
          const reducedVerts = Math.floor(
            totalStrandVerts * VORTEX_CONFIG.ADAPTIVE_STRAND_KEEP_RATIO
          );
          strandGeo.setDrawRange(0, reducedVerts - (reducedVerts % 2));
          currentDpr = 1;
          renderer.setPixelRatio(1);
          uniforms.uPixelRatio.value = 1;
        }
      }
    }

    revealElapsed = Math.min(VORTEX_CONFIG.FADE_IN_DURATION, revealElapsed + dt);
    const revealEase = 1 - Math.pow(1 - revealElapsed / VORTEX_CONFIG.FADE_IN_DURATION, 2);
    uniforms.uOpacity.value = revealEase;
    uniforms.uElapsed.value += dt * revealEase;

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
      strandGeo.dispose();
      strandMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
