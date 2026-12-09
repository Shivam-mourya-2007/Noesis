import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import macbookUrl from '../../assets/models/macbook.glb?url';
import { createMacbookStage } from '../../features/about-process/macbook-stage';

// Poster capture mode: /dev/macbook/?p=0.3 renders the exact live About stage at progress p
const params = new URLSearchParams(window.location.search);
const capturePParam = params.get('p');
if (capturePParam !== null) {
  const hud = document.querySelector<HTMLElement>('.hud');
  if (hud) hud.style.display = 'none';
  const canvas = document.getElementById('viewerCanvas') as HTMLCanvasElement;
  const pVal = Math.max(0, Math.min(1, parseFloat(capturePParam) || 0));
  const stage = createMacbookStage({
    canvas,
    initialTier: 'high',
    onReady: () => {
      stage.snapToProgress(pVal);
      window.setTimeout(() => {
        document.body.dataset.posterReady = '1';
      }, 150);
    }
  });
  // Snap immediately by setting target multiple times if needed
  stage.setTargetProgress(pVal);
} else {
  initDebugViewer();
}

function initDebugViewer(): void {

function createScreenTestTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640; // 16:10
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#140c28');
    grad.addColorStop(0.5, '#1e1638');
    grad.addColorStop(1, '#09090d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    for (let x = 64; x < canvas.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 64; y < canvas.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Border & corner labels to verify UV orientation (not mirrored/flipped)
    ctx.strokeStyle = '#9a6ceb';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NOESIS STUDIO', canvas.width / 2, canvas.height / 2 - 28);

    ctx.fillStyle = '#c4b5fd';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText('16:10 UV ORIENTATION TEST', canvas.width / 2, canvas.height / 2 + 28);

    ctx.fillStyle = '#f4f4f6';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('TL (0,0)', 28, 24);
    ctx.textAlign = 'right';
    ctx.fillText('TR (1,0)', canvas.width - 28, 24);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('BL (0,1)', 28, canvas.height - 24);
    ctx.textAlign = 'right';
    ctx.fillText('BR (1,1)', canvas.width - 28, canvas.height - 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

const canvas = document.getElementById('viewerCanvas') as HTMLCanvasElement;
const slider = document.getElementById('lidAngle') as HTMLInputElement;
const angleLabel = document.getElementById('lidAngleValue') as HTMLElement;
const btnClosed = document.getElementById('poseClosed') as HTMLButtonElement;
const btnOpen = document.getElementById('poseOpen') as HTMLButtonElement;
const statsEl = document.getElementById('modelStats') as HTMLElement;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0b0e');

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.05,
  50
);
camera.position.set(0, 1.55, 4.35);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.target.set(0, 0.55, -0.15);
controls.update();

// Studio lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const hemi = new THREE.HemisphereLight(0xf5f5ff, 0x1c1c24, 0.7);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
keyLight.position.set(3, 5, 4);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x9a6ceb, 0.9);
rimLight.position.set(-4, 3, -3);
scene.add(rimLight);

let lidNode: THREE.Object3D | null = null;

function setLidAngle(deg: number): void {
  const clamped = Math.max(-110.3, Math.min(0, deg));
  slider.value = String(clamped);
  angleLabel.textContent = `${clamped.toFixed(1)}°`;
  if (lidNode) {
    lidNode.rotation.set(THREE.MathUtils.degToRad(clamped), 0, 0);
  }
}

slider.addEventListener('input', () => {
  setLidAngle(parseFloat(slider.value));
});
btnClosed.addEventListener('click', () => setLidAngle(0));
btnOpen.addEventListener('click', () => setLidAngle(-110.3));

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

loader.load(
  macbookUrl,
  (gltf) => {
    const root = gltf.scene;
    scene.add(root);

    const base = root.getObjectByName('base');
    const lid = root.getObjectByName('lid') ?? null;
    const screen = root.getObjectByName('screen');
    const logo = root.getObjectByName('logo');
    lidNode = lid;

    let screenDebug = 'no-screen';
    if (screen && screen instanceof THREE.Mesh) {
      const testTex = createScreenTestTexture();
      screen.material = new THREE.MeshBasicMaterial({
        map: testTex,
        toneMapped: false
      });
      const n = screen.geometry.attributes.normal;
      const uv = screen.geometry.attributes.uv;
      screenDebug = `mesh uv:${uv?.count ?? 0} norm:(${n?.getX(0).toFixed(2)},${n?.getY(0).toFixed(2)},${n?.getZ(0).toFixed(2)})`;
    } else if (screen) {
      screenDebug = `type:${screen.type}`;
    }

    setLidAngle(-110.3);

    const nodesStatus = [
      `base:${Boolean(base)}`,
      `lid:${Boolean(lid)}`,
      `screen:${Boolean(screen)}`,
      `logo:${Boolean(logo)}`
    ].join(' · ');

    statsEl.innerHTML = `
      <div>Nodes: <code>${nodesStatus}</code></div>
      <div>Screen: <code>${screenDebug}</code></div>
      <div>Triangles: <code id="triCount">${renderer.info.render.triangles}</code></div>
      <div>Draw calls: <code id="callCount">${renderer.info.render.calls}</code></div>
    `;
  },
  undefined,
  (err) => {
    statsEl.textContent = `Load error: ${String(err)}`;
  }
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate(): void {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
  if (lidNode && statsEl.dataset.updated !== '1') {
    statsEl.dataset.updated = '1';
    const triEl = document.getElementById('triCount');
    const callEl = document.getElementById('callCount');
    if (triEl) triEl.textContent = String(renderer.info.render.triangles);
    if (callEl) callEl.textContent = String(renderer.info.render.calls);
  }
}

animate();
}
