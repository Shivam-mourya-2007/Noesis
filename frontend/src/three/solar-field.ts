import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface SolarFieldOptions {
  count?: number;
  opacity?: number;
  autoRotateSpeed?: number;
}

export interface SolarFieldInstance {
  pause: () => void;
  resume: () => void;
  destroy: () => void;
}

export function initSolarField(
  container: HTMLElement,
  options: SolarFieldOptions = {}
): SolarFieldInstance {
  const COUNT = options.count ?? 20000;
  const SPEED_MULT = 1;
  const AUTO_SPIN = true;

  // Scene setup: white theme with light fog matching --color-surface-light (#f5f5f5)
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xf5f5f5, 0.0025);

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 2000);
  camera.position.set(0, 0, 140);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0xf5f5f5, 0); // Transparent background to blend onto white surface
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = AUTO_SPIN;
  controls.autoRotateSpeed = options.autoRotateSpeed ?? 1.5;
  controls.enableZoom = false; // Prevent hijacking page scroll
  controls.enablePan = false;

  // Swarm Objects
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const target = new THREE.Vector3();

  // Instanced Mesh
  const geometry = new THREE.TetrahedronGeometry(0.28);
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9
  });

  const instancedMesh = new THREE.InstancedMesh(geometry, material, COUNT);
  instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(instancedMesh);

  // Initial particle positions
  const positions: THREE.Vector3[] = [];
  for (let i = 0; i < COUNT; i++) {
    positions.push(
      new THREE.Vector3(
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100
      )
    );
    // Initial neutral ink tone
    instancedMesh.setColorAt(i, color.setRGB(0.2, 0.2, 0.2));
  }
  instancedMesh.instanceColor!.needsUpdate = true;

  // Simulation Parameters from solar_magnetic_field.html
  const PARAMS = {
    scale: 104.6,
    field: 5,
    speed: 1.619,
    flare: 30
  };

  const scale = PARAMS.scale;
  const fieldStrength = PARAMS.field;
  const flowSpeed = PARAMS.speed;
  const flareIntensity = PARAMS.flare;

  const clock = new THREE.Clock();
  let animationFrameId: number | null = null;
  let isDestroyed = false;
  let isPaused = false;

  function pause() {
    if (isPaused || isDestroyed) return;
    isPaused = true;
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
  }

  function resume() {
    if (!isPaused || isDestroyed) return;
    isPaused = false;
    animate();
  }

  function animate() {
    if (isDestroyed || isPaused) return;
    animationFrameId = requestAnimationFrame(animate);

    const time = clock.getElapsedTime() * SPEED_MULT;
    controls.update();

    const t = time * flowSpeed;
    const safeCount = COUNT > 0 ? COUNT : 1;

    for (let i = 0; i < COUNT; i++) {
      const n = i / safeCount;
      let px: number, py: number, pz: number;
      let lit: number;

      const group = n * 3.0;

      if (group < 1.0) {
        // Group 1: Sun surface boiling
        const idx = i;
        const maxIdx = safeCount / 3;
        const normIdx = idx / maxIdx;

        const phi = Math.acos(1 - 2 * normIdx);
        const theta = Math.PI * (1 + Math.sqrt(5)) * idx;

        const surfaceBoil =
          Math.sin(phi * 10 + t * 2) * Math.cos(theta * 10 + t * 2.5) * (scale * 0.05);
        const r = scale + surfaceBoil;

        px = r * Math.sin(phi) * Math.cos(theta);
        py = r * Math.sin(phi) * Math.sin(theta);
        pz = r * Math.cos(phi);

        lit = 0.6 + (surfaceBoil > 0 ? 0.3 : 0.0);
      } else if (group < 2.0) {
        // Group 2: Dipole Magnetic Field Lines
        const localN = group - 1.0;
        const numLines = 50;
        const lineId = Math.floor(localN * numLines);
        const posOnLine = localN * numLines - lineId;

        const flowPos = (posOnLine + t * 0.2) % 1.0;
        const lineAngle = (lineId / numLines) * Math.PI * 2.0;

        const minTheta = 0.1;
        const maxTheta = Math.PI - 0.1;
        const polarAngle = minTheta + flowPos * (maxTheta - minTheta);

        const shellLevel = (lineId % 5) / 5;
        const L = scale * 1.2 + shellLevel * scale * fieldStrength;
        const r = L * Math.pow(Math.sin(polarAngle), 2);
        const finalR = Math.max(r, scale * 1.01);

        px = finalR * Math.sin(polarAngle) * Math.cos(lineAngle);
        pz = finalR * Math.sin(polarAngle) * Math.sin(lineAngle);
        py = finalR * Math.cos(polarAngle);

        lit = 0.8 * (1.0 - finalR / (scale * fieldStrength * 1.5));
      } else {
        // Group 3: Solar Flares
        const localN = group - 2.0;
        const numFlares = 30;
        const flareId = Math.floor(localN * numFlares);
        const posOnFlare = localN * numFlares - flareId;

        const flowPos = (posOnFlare + t * 0.5) % 1.0;
        const angleOffset = (flareId / numFlares) * Math.PI * 2.0;

        const basePhi = flareId % 3 === 0 ? 0.1 : flareId % 3 === 1 ? Math.PI - 0.1 : Math.PI / 2;
        const spread = ((flareId % 5) / 5) * 0.5;
        const polarAngle = basePhi + spread * Math.sin(flareId * 13.37);

        const r = scale + flowPos * scale * flareIntensity;
        const wiggleAmount = flowPos * scale * 0.2;
        const wiggleX = Math.sin(flowPos * 10 + t * 5 + flareId) * wiggleAmount;
        const wiggleZ = Math.cos(flowPos * 10 + t * 5 + flareId) * wiggleAmount;

        px = r * Math.sin(polarAngle) * Math.cos(angleOffset) + wiggleX;
        pz = r * Math.sin(polarAngle) * Math.sin(angleOffset) + wiggleZ;
        py = r * Math.cos(polarAngle);

        lit = (1.0 - flowPos) * (1.0 - flowPos);
      }

      // Orbital Rotation around Y
      const rotY = time * 0.1;
      const cy = Math.cos(rotY);
      const sy = Math.sin(rotY);

      const finalX = px * cy + pz * sy;
      const finalZ = -px * sy + pz * cy;

      target.set(finalX, py, finalZ);

      // White Theme Color Palette:
      // In white theme on #f5f5f5 surface, invert lightness to charcoal/ink tones.
      // High-intensity fields are crisp dark ink (#1a1a1a - #2a2a2a), outer edges fade to soft graphite (#7a7a7a).
      const clampedLit = Math.min(1.0, Math.max(0.01, lit));
      const inkVal = 0.15 + (1.0 - clampedLit) * 0.45;
      color.setRGB(inkVal, inkVal, inkVal);

      // Lerp particle positions for organic flow
      positions[i].lerp(target, 0.1);
      dummy.position.copy(positions[i]);
      dummy.updateMatrix();

      instancedMesh.setMatrixAt(i, dummy.matrix);
      instancedMesh.setColorAt(i, color);
    }

    instancedMesh.instanceMatrix.needsUpdate = true;
    instancedMesh.instanceColor!.needsUpdate = true;

    renderer.render(scene, camera);
  }

  animate();

  const handleResize = () => {
    if (isDestroyed) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  window.addEventListener('resize', handleResize);

  return {
    pause,
    resume,
    destroy: () => {
      isDestroyed = true;
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      geometry.dispose();
      material.dispose();
      instancedMesh.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    }
  };
}
