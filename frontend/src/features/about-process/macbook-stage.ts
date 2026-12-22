import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import macbookUrl from '../../assets/models/macbook.glb?url';
import { drawEditorScreen } from './screen-ui';
import type { PerformanceTier } from './tier';

let cachedGltfPromise: Promise<GLTF> | null = null;

export function preloadMacbookAsset(): Promise<GLTF> {
  if (!cachedGltfPromise) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    cachedGltfPromise = loader.loadAsync(macbookUrl);
  }
  return cachedGltfPromise;
}

export interface MacbookStageOptions {
  canvas: HTMLCanvasElement;
  initialTier: Exclude<PerformanceTier, 'static'>;
  onReady?: () => void;
  onFallbackToStatic?: () => void;
}

export interface MacbookStageController {
  setTargetProgress: (p: number) => void;
  snapToProgress: (p: number) => void;
  setActive: (active: boolean) => void;
  resize: () => void;
  destroy: () => void;
  getDrawCalls: () => number;
}

const OPEN_ANGLE_RAD = THREE.MathUtils.degToRad(-110.3);

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMacbookStage(
  options: MacbookStageOptions
): MacbookStageController {
  const { canvas, initialTier, onReady, onFallbackToStatic } = options;
  let tier: Exclude<PerformanceTier, 'static'> = initialTier;
  let destroyed = false;
  let isActive = true;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: tier === 'high',
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 50);

  let pmrem: THREE.PMREMGenerator | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;

  const applyTierSettings = (nextTier: Exclude<PerformanceTier, 'static'>): void => {
    tier = nextTier;
    const dpr = tier === 'high' ? Math.min(window.devicePixelRatio || 1, 1.75) : 1;
    renderer.setPixelRatio(dpr);

    if (tier === 'high') {
      if (!pmrem) {
        pmrem = new THREE.PMREMGenerator(renderer);
        envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      }
      scene.environment = envRT?.texture ?? null;
      (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.45;
    } else {
      scene.environment = null;
    }
  };

  applyTierSettings(tier);

  // Tuned lights (always present; low tier relies on these without env map)
  const ambient = new THREE.AmbientLight(0xffffff, tier === 'low' ? 0.55 : 0.3);
  const hemi = new THREE.HemisphereLight(0xf5f5ff, 0x16161e, tier === 'low' ? 0.9 : 0.6);
  const keyLight = new THREE.DirectionalLight(0xffffff, tier === 'low' ? 1.85 : 1.45);
  keyLight.position.set(3.2, 5.2, 4.4);
  const fillLight = new THREE.DirectionalLight(0x9a6ceb, tier === 'low' ? 0.85 : 0.65);
  fillLight.position.set(-4.2, 2.8, 2.2);
  scene.add(ambient, hemi, keyLight, fillLight);

  // Fake contact shadow plane under the laptop
  const shadowGeo = new THREE.PlaneGeometry(3.7, 2.75);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.4,
    depthWrite: false
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(0, -0.002, -0.08);
  scene.add(shadowMesh);

  // Procedural screen 2D canvas + CanvasTexture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = tier === 'high' ? 1600 : 1024;
  screenCanvas.height = tier === 'high' ? 1000 : 640;
  const screenCtx = screenCanvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.flipY = false;
  screenTex.minFilter = THREE.LinearFilter;
  screenTex.magFilter = THREE.LinearFilter;

  const screenMat = new THREE.MeshBasicMaterial({
    map: screenTex,
    toneMapped: false
  });

  let modelRoot: THREE.Object3D | null = null;
  let lidNode: THREE.Object3D | null = null;
  let unionCorners: THREE.Vector3[] = [];
  let boxCenter = new THREE.Vector3(0, 0.42, 0);
  let targetP = 0;
  let currentP = 0;
  let lastScreenP = -1;
  let lastScreenTime = 0;
  let rafId: number | null = null;

  // Live frame-time monitor for first 40 rendered frames
  let measuredFrames = 0;
  let totalFrameMs = 0;

  const computeUnionCorners = (): void => {
    if (!modelRoot) return;
    const unionBox = new THREE.Box3();
    for (const openT of [0, 1]) {
      if (lidNode) {
        lidNode.rotation.set(OPEN_ANGLE_RAD * openT, 0, 0);
      }
      modelRoot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(modelRoot);
      unionBox.union(b);
    }
    if (lidNode) {
      lidNode.rotation.set(0, 0, 0);
      modelRoot.updateMatrixWorld(true);
    }
    if (unionBox.isEmpty()) return;

    boxCenter = unionBox.getCenter(new THREE.Vector3());
    const min = unionBox.min;
    const max = unionBox.max;
    unionCorners = [
      new THREE.Vector3(min.x, min.y, min.z),
      new THREE.Vector3(min.x, min.y, max.z),
      new THREE.Vector3(min.x, max.y, min.z),
      new THREE.Vector3(min.x, max.y, max.z),
      new THREE.Vector3(max.x, min.y, min.z),
      new THREE.Vector3(max.x, min.y, max.z),
      new THREE.Vector3(max.x, max.y, min.z),
      new THREE.Vector3(max.x, max.y, max.z)
    ];
  };

  const computeFittedDistance = (
    yaw: number,
    pitch: number,
    lookTarget: THREE.Vector3,
    fillFraction: number
  ): number => {
    const vfovRad = THREE.MathUtils.degToRad(camera.fov);
    const tanHalfV = Math.tan(vfovRad * 0.5) * fillFraction;
    const tanHalfH = tanHalfV * Math.max(0.2, camera.aspect);

    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const sinP = Math.sin(pitch);
    const cosP = Math.cos(pitch);

    let minDist = 3.5;
    for (const c of unionCorners) {
      const dx = c.x - lookTarget.x;
      const dy = c.y - lookTarget.y;
      const dz = c.z - lookTarget.z;

      const xCam = dx * cosY - dz * sinY;
      const zYaw = dx * sinY + dz * cosY;
      const yCam = dy * cosP - zYaw * sinP;
      const zCamOffset = zYaw * cosP + dy * sinP;

      const reqH = Math.abs(xCam) / tanHalfH;
      const reqV = Math.abs(yCam) / tanHalfV;
      const req = zCamOffset + Math.max(reqH, reqV);
      if (req > minDist) minDist = req;
    }
    return minDist;
  };

  const updatePoseAndRender = (p: number): void => {
    // 1. Lid angle: 0.00-0.20 opens from 0 to -110.3 deg (ease-in-out)
    const openT = easeInOutCubic(clamp01(p / 0.2));
    if (lidNode) {
      lidNode.rotation.set(OPEN_ANGLE_RAD * openT, 0, 0);
    }

    // Contact shadow opacity tracks lid angle
    shadowMat.opacity = 0.36 + openT * 0.22;

    // 2. Camera framing:
    // Fit from model bounding box + canvas aspect ratio with >= 5% padding on every side
    // and ~12% smaller overall scale, centred in the right column.
    let yawDeg = THREE.MathUtils.lerp(24, 0, openT);
    if (p >= 0.2) {
      const stepT = clamp01((p - 0.2) / 0.8);
      if (stepT < 0.375) {
        // 01 -> 02: 0 -> -6 deg
        yawDeg = THREE.MathUtils.lerp(0, -6, easeInOutCubic(stepT / 0.375));
      } else if (stepT < 0.7) {
        // 02 -> 03: -6 -> +6 deg
        yawDeg = THREE.MathUtils.lerp(-6, 6, easeInOutCubic((stepT - 0.375) / 0.325));
      } else {
        // 03 -> 04: +6 -> 0 deg
        yawDeg = THREE.MathUtils.lerp(6, 0, easeInOutCubic((stepT - 0.7) / 0.3));
      }
    }

    const pitchDeg = THREE.MathUtils.lerp(22, 8, openT);
    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const pitch = THREE.MathUtils.degToRad(pitchDeg);
    const lookTarget = new THREE.Vector3(
      boxCenter.x,
      THREE.MathUtils.lerp(0.28, boxCenter.y, openT),
      THREE.MathUtils.lerp(0, boxCenter.z * 0.35, openT)
    );

    // 0.00-0.20: 70% -> 80% fill (~12% smaller than before, always <= 88% so >= 6% padding on every side)
    // 0.20-1.00: gentle ~4% push-in while staying within 0.84 fill (>= 8% padding)
    const openFill = THREE.MathUtils.lerp(0.7, 0.8, openT);
    const pushFill = p > 0.2 ? clamp01((p - 0.2) / 0.8) * 0.035 : 0;
    const dist = computeFittedDistance(yaw, pitch, lookTarget, openFill + pushFill);

    camera.position.set(
      lookTarget.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      lookTarget.y + Math.sin(pitch) * dist,
      lookTarget.z + Math.cos(yaw) * Math.cos(pitch) * dist
    );
    camera.lookAt(lookTarget);

    // 3. Redraw screen canvas ONLY when p changes (throttled to <=30fps on low tier)
    const now = performance.now();
    const minInterval = tier === 'low' ? 33 : 0;
    if (screenCtx && Math.abs(p - lastScreenP) > 0.0004 && now - lastScreenTime >= minInterval) {
      drawEditorScreen(screenCtx, screenCanvas.width, screenCanvas.height, p);
      screenTex.needsUpdate = true;
      lastScreenP = p;
      lastScreenTime = now;
    }

    renderer.render(scene, camera);
  };

  const resize = (): void => {
    if (destroyed) return;
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (modelRoot) {
      updatePoseAndRender(currentP);
    }
  };

  const stepLoop = (): void => {
    rafId = null;
    if (destroyed || !isActive || !modelRoot) return;

    const diff = targetP - currentP;
    if (Math.abs(diff) < 0.0005) {
      currentP = targetP;
      updatePoseAndRender(currentP);
      return;
    }

    const t0 = performance.now();
    currentP += diff * 0.14;
    updatePoseAndRender(currentP);
    const frameMs = performance.now() - t0;

    if (tier === 'high' && measuredFrames < 40) {
      measuredFrames += 1;
      totalFrameMs += frameMs;
      if (measuredFrames === 40 && totalFrameMs / 40 > 28) {
        applyTierSettings('low');
        screenCanvas.width = 1024;
        screenCanvas.height = 640;
        lastScreenP = -1;
        resize();
      }
    }

    rafId = requestAnimationFrame(stepLoop);
  };

  const scheduleRender = (): void => {
    if (destroyed || !isActive || !modelRoot) return;
    if (rafId === null) {
      rafId = requestAnimationFrame(stepLoop);
    }
  };

  const onContextLost = (e: Event): void => {
    e.preventDefault();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    onFallbackToStatic?.();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  void preloadMacbookAsset().then((gltf) => {
    if (destroyed) return;
    modelRoot = gltf.scene.clone(true);
    lidNode = modelRoot.getObjectByName('lid') ?? null;
    const screenNode = modelRoot.getObjectByName('screen');
    if (screenNode && screenNode instanceof THREE.Mesh) {
      if (Array.isArray(screenNode.material)) {
        screenNode.material.forEach((m) => m.dispose());
      } else {
        screenNode.material?.dispose();
      }
      screenNode.material = screenMat;
    }
    scene.add(modelRoot);
    computeUnionCorners();
    resize();
    updatePoseAndRender(currentP);
    onReady?.();
    scheduleRender();
  });

  return {
    setTargetProgress: (p: number) => {
      targetP = clamp01(p);
      scheduleRender();
    },
    snapToProgress: (p: number) => {
      const clamped = clamp01(p);
      targetP = clamped;
      currentP = clamped;
      if (modelRoot) {
        updatePoseAndRender(currentP);
      }
    },
    setActive: (active: boolean) => {
      isActive = active;
      if (active) scheduleRender();
      else if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    resize,
    getDrawCalls: () => renderer.info.render.calls,
    destroy: () => {
      destroyed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (modelRoot) {
        modelRoot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material?.dispose();
            }
          }
        });
      }
      shadowGeo.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      screenTex.dispose();
      screenMat.dispose();
      envRT?.dispose();
      pmrem?.dispose();
      renderer.dispose();
    }
  };
}
