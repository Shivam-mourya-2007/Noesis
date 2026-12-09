import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Document,
  Material,
  Node,
  NodeIO,
  Primitive,
  Scene,
  type TypedArray
} from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const MODELS_DIR = resolve(import.meta.dirname, '../src/assets/models');
const BASE_PATH = resolve(MODELS_DIR, 'source/macbookpro_base.glb');
const LID_PATH = resolve(MODELS_DIR, 'source/macbookpro_lid.glb');
const OUT_PATH = resolve(MODELS_DIR, 'macbook.glb');

interface ModelStats {
  triangles: number;
  bytes: number;
  materials: number;
  drawCalls: number;
}

function getDocStats(doc: Document, bytes: number): ModelStats {
  let triangles = 0;
  let drawCalls = 0;

  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      drawCalls += 1;
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      const count = idx ? idx.getCount() : pos ? pos.getCount() : 0;
      triangles += Math.floor(count / 3);
    }
  }

  return {
    triangles,
    bytes,
    materials: doc.getRoot().listMaterials().length,
    drawCalls
  };
}

function cloneSubtree(
  srcDoc: Document,
  dstDoc: Document,
  buffer: ReturnType<Document['createBuffer']>,
  srcNode: Node,
  materialMap: Map<Material, Material>
): Node {
  const dstNode = dstDoc.createNode(srcNode.getName());
  dstNode.setTranslation(srcNode.getTranslation());
  dstNode.setRotation(srcNode.getRotation());
  dstNode.setScale(srcNode.getScale());

  const srcMesh = srcNode.getMesh();
  if (srcMesh) {
    const dstMesh = dstDoc.createMesh(srcMesh.getName());
    for (const srcPrim of srcMesh.listPrimitives()) {
      const dstPrim = dstDoc.createPrimitive();
      dstPrim.setMode(srcPrim.getMode());

      for (const semantic of srcPrim.listSemantics()) {
        const srcAcc = srcPrim.getAttribute(semantic);
        if (!srcAcc) continue;
        const arr = srcAcc.getArray();
        if (!arr) continue;
        const dstAcc = dstDoc
          .createAccessor(srcAcc.getName())
          .setBuffer(buffer)
          .setType(srcAcc.getType())
          .setArray(arr.slice() as TypedArray);
        dstPrim.setAttribute(semantic, dstAcc);
      }

      const srcIdx = srcPrim.getIndices();
      if (srcIdx) {
        const arr = srcIdx.getArray();
        if (arr) {
          const dstIdx = dstDoc
            .createAccessor(srcIdx.getName())
            .setBuffer(buffer)
            .setType(srcIdx.getType())
            .setArray(arr.slice() as TypedArray);
          dstPrim.setIndices(dstIdx);
        }
      }

      const srcMat = srcPrim.getMaterial();
      if (srcMat) {
        let dstMat = materialMap.get(srcMat);
        if (!dstMat) {
          dstMat = dstDoc
            .createMaterial(srcMat.getName())
            .setBaseColorFactor(srcMat.getBaseColorFactor())
            .setMetallicFactor(srcMat.getMetallicFactor())
            .setRoughnessFactor(srcMat.getRoughnessFactor())
            .setEmissiveFactor(srcMat.getEmissiveFactor())
            .setDoubleSided(false);
          materialMap.set(srcMat, dstMat);
        }
        dstPrim.setMaterial(dstMat);
      }

      dstMesh.addPrimitive(dstPrim);
    }
    dstNode.setMesh(dstMesh);
  }

  for (const child of srcNode.listChildren()) {
    dstNode.addChild(cloneSubtree(srcDoc, dstDoc, buffer, child, materialMap));
  }

  void srcDoc;
  return dstNode;
}

function consolidateMaterials(doc: Document, maxMaterials = 6): void {
  const materials = doc.getRoot().listMaterials();
  if (materials.length <= maxMaterials) return;

  // Cluster materials by quantized [r, g, b, metal, rough] signature
  const buckets = new Map<string, Material>();
  const remap = new Map<Material, Material>();

  for (const mat of materials) {
    const [r, g, b] = mat.getBaseColorFactor();
    const m = mat.getMetallicFactor();
    const rough = mat.getRoughnessFactor();
    const [er, eg, eb] = mat.getEmissiveFactor();
    const key = [
      Math.round(r * 12),
      Math.round(g * 12),
      Math.round(b * 12),
      Math.round(m * 4),
      Math.round(rough * 6),
      er + eg + eb > 0.01 ? 1 : 0
    ].join(':');

    const existing = buckets.get(key);
    if (existing) {
      remap.set(mat, existing);
    } else {
      buckets.set(key, mat);
      remap.set(mat, mat);
    }
  }

  // If still > maxMaterials, merge nearest buckets by Euclidean PBR distance
  let unique = Array.from(new Set(remap.values()));
  while (unique.length > maxMaterials) {
    let bestA = 0;
    let bestB = 1;
    let bestDist = Infinity;
    for (let i = 0; i < unique.length; i++) {
      for (let j = i + 1; j < unique.length; j++) {
        const a = unique[i];
        const b = unique[j];
        const ca = a.getBaseColorFactor();
        const cb = b.getBaseColorFactor();
        const d =
          (ca[0] - cb[0]) ** 2 +
          (ca[1] - cb[1]) ** 2 +
          (ca[2] - cb[2]) ** 2 +
          (a.getMetallicFactor() - b.getMetallicFactor()) ** 2 +
          (a.getRoughnessFactor() - b.getRoughnessFactor()) ** 2;
        if (d < bestDist) {
          bestDist = d;
          bestA = i;
          bestB = j;
        }
      }
    }
    const keep = unique[bestA];
    const drop = unique[bestB];
    for (const [orig, target] of remap.entries()) {
      if (target === drop) remap.set(orig, keep);
    }
    unique = Array.from(new Set(remap.values()));
  }

  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      if (mat) {
        const next = remap.get(mat);
        if (next && next !== mat) prim.setMaterial(next);
      }
    }
  }
}

function simplifyPrimitive(prim: Primitive, targetRatio: number, errorLimit: number): void {
  const posAcc = prim.getAttribute('POSITION');
  const idxAcc = prim.getIndices();
  if (!posAcc || !idxAcc) return;

  const posArr = posAcc.getArray() as Float32Array;
  const idxRaw = idxAcc.getArray();
  const idxArr = idxRaw instanceof Uint32Array ? idxRaw : new Uint32Array(idxRaw!);

  const triCount = Math.floor(idxArr.length / 3);
  if (triCount < 120) return;

  const targetIndices = Math.max(36, Math.floor((triCount * targetRatio) / 3) * 3);
  if (targetIndices >= idxArr.length) return;

  const [simplified] = MeshoptSimplifier.simplify(
    idxArr,
    posArr,
    3,
    targetIndices,
    errorLimit
  );
  idxAcc.setArray(
    (posAcc.getCount() <= 65535 ? new Uint16Array(simplified) : simplified) as TypedArray
  );
}

function fixScreenOrientation(lidNode: Node, screenNode: Node): {
  flipped: boolean;
  avgLocalNormal: [number, number, number];
  screenY: number;
} {
  const mesh = screenNode.getMesh();
  if (!mesh) return { flipped: false, avgLocalNormal: [0, 0, 0], screenY: 0 };

  const prim = mesh.listPrimitives()[0];
  if (!prim) return { flipped: false, avgLocalNormal: [0, 0, 0], screenY: 0 };

  const normAcc = prim.getAttribute('NORMAL');
  const posAcc = prim.getAttribute('POSITION');
  const idxAcc = prim.getIndices();
  if (!normAcc || !posAcc) return { flipped: false, avgLocalNormal: [0, 0, 0], screenY: 0 };

  const normArr = normAcc.getArray() as Float32Array;
  const posArr = posAcc.getArray() as Float32Array;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  const count = normAcc.getCount();
  for (let i = 0; i < count; i++) {
    nx += normArr[i * 3];
    ny += normArr[i * 3 + 1];
    nz += normArr[i * 3 + 2];
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  // Lid is exported rotated ~ -110.3 deg around X.
  // In lid local space, when rotated -110.3 deg around X:
  //   local +Y -> (0, cos(-110.3), sin(-110.3)) = (0, -0.347, -0.938) [points AWAY (-Z)]
  //   local -Y -> (0, +0.347, +0.938) [points TOWARD front camera (+Z)]
  const rot = lidNode.getRotation(); // quaternion [x, y, z, w]
  const [qx, qy, qz, qw] = rot;
  // Rotate (nx, ny, nz) by lid quaternion to check world normal at open pose
  const ix = qw * nx + qy * nz - qz * ny;
  const iy = qw * ny + qz * nx - qx * nz;
  const iz = qw * nz + qx * ny - qy * nx;
  const iw = -qx * nx - qy * ny - qz * nz;
  const wz = iz * qw + iw * -qz + ix * -qy - iy * -qx;

  let flipped = false;
  if (wz < 0) {
    flipped = true;
    // Flip normals
    for (let i = 0; i < normArr.length; i++) {
      normArr[i] = -normArr[i];
    }
    normAcc.setArray(normArr as unknown as TypedArray);
    nx = -nx;
    ny = -ny;
    nz = -nz;

    // Flip triangle winding
    if (idxAcc) {
      const idx = idxAcc.getArray()!;
      for (let i = 0; i < idx.length; i += 3) {
        const tmp = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = tmp;
      }
      idxAcc.setArray(idx);
    }
  }

  // Find the frontmost Y of the lid's white display backing (Material.005)
  // so Screen sits 0.001 units above the visible display surface (no z-fighting, no occlusion).
  let displayFrontY = Infinity;
  const lidMesh = lidNode.getMesh();
  if (lidMesh) {
    for (const lp of lidMesh.listPrimitives()) {
      const mat = lp.getMaterial();
      if (!mat) continue;
      const [r, g, b] = mat.getBaseColorFactor();
      if (r > 0.9 && g > 0.9 && b > 0.9) {
        const lPos = lp.getAttribute('POSITION')?.getArray();
        if (lPos) {
          for (let i = 1; i < lPos.length; i += 3) {
            displayFrontY = Math.min(displayFrontY, lPos[i]);
          }
        }
      }
    }
  }

  let currentScreenY = 0;
  for (let i = 1; i < posArr.length; i += 3) {
    currentScreenY += posArr[i];
  }
  currentScreenY /= Math.max(1, posArr.length / 3);

  const targetY = Number.isFinite(displayFrontY)
    ? displayFrontY - 0.001
    : currentScreenY + ny * 0.001;
  const deltaY = targetY - currentScreenY;
  for (let i = 1; i < posArr.length; i += 3) {
    posArr[i] += deltaY;
  }
  posAcc.setArray(posArr as unknown as TypedArray);

  return {
    flipped,
    avgLocalNormal: [+nx.toFixed(4), +ny.toFixed(4), +nz.toFixed(4)],
    screenY: +targetY.toFixed(4)
  };
}

async function main(): Promise<void> {
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;

  const io = new NodeIO()
    .registerExtensions([...KHRONOS_EXTENSIONS, EXTMeshoptCompression])
    .registerDependencies({
      'meshopt.encoder': MeshoptEncoder
    });

  const baseDoc = await io.read(BASE_PATH);
  const lidDoc = await io.read(LID_PATH);

  const baseBefore = getDocStats(baseDoc, statSync(BASE_PATH).size);
  const lidBefore = getDocStats(lidDoc, statSync(LID_PATH).size);

  const mergedDoc = new Document();
  const buffer = mergedDoc.createBuffer();
  const scene: Scene = mergedDoc.createScene('MacBookPro');
  const materialMap = new Map<Material, Material>();

  const baseRootSrc = baseDoc.getRoot().listScenes()[0]?.listChildren()[0];
  const lidRootSrc = lidDoc.getRoot().listScenes()[0]?.listChildren()[0];
  if (!baseRootSrc || !lidRootSrc) {
    throw new Error('Could not locate root nodes in source GLBs.');
  }

  const baseNode = cloneSubtree(baseDoc, mergedDoc, buffer, baseRootSrc, materialMap);
  baseNode.setName('base');

  const lidNode = cloneSubtree(lidDoc, mergedDoc, buffer, lidRootSrc, materialMap);
  lidNode.setName('lid');

  // Rename lid children: Screen -> screen, Curve -> logo
  let screenNode: Node | null = null;
  for (const child of lidNode.listChildren()) {
    const name = child.getName().toLowerCase();
    if (name === 'screen') {
      child.setName('screen');
      screenNode = child;
    } else if (name === 'curve') {
      child.setName('logo');
    }
  }

  // Fix Screen normal & z-fighting offset in build step
  const screenInfo = screenNode
    ? fixScreenOrientation(lidNode, screenNode)
    : { flipped: false, avgLocalNormal: [0, 0, 0], screenY: 0 };

  scene.addChild(baseNode);
  scene.addChild(lidNode);

  // Weld vertices before simplification so meshopt can collapse redundant geometry
  await mergedDoc.transform(weld());

  // Simplify heavy base primitives (Cube.001 has ~196K tris in key legends/grills)
  for (const node of mergedDoc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const triCount = idx ? Math.floor(idx.getCount() / 3) : 0;
      const matName = prim.getMaterial()?.getName() ?? '';
      if (triCount > 20_000) {
        // Heavy flat detail primitives (key legends, keyboard, speaker grills)
        simplifyPrimitive(prim, 0.03, 0.25);
        const afterTris = Math.floor((prim.getIndices()?.getCount() ?? 0) / 3);
        console.log(`Simplified heavy prim [${mesh.getName()} / ${matName}]: ${triCount} -> ${afterTris} tris`);
        // If disconnected tiny islands (e.g. speaker grill holes / key legends) cannot simplify below 12K,
        // drop that flat overlay primitive to stay cleanly within the <=30K total triangle budget.
        if (afterTris > 12_000) {
          console.log(`Dropping unsimplifiable flat detail prim [${mesh.getName()} / ${matName}] (${afterTris} tris)`);
          mesh.removePrimitive(prim);
          prim.dispose();
        }
      } else if (triCount > 3_000) {
        simplifyPrimitive(prim, 0.3, 0.015);
      } else if (triCount > 1_000) {
        simplifyPrimitive(prim, 0.5, 0.01);
      }
    }
  }

  // Consolidate materials to <= 6
  consolidateMaterials(mergedDoc, 6);

  // Dedup, prune (keeping TEXCOORD_0 for screen UVs!), quantize, and meshopt compress
  await mergedDoc.transform(
    dedup(),
    prune({ keepAttributes: true }),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );

  await io.write(OUT_PATH, mergedDoc);

  const outBytes = readFileSync(OUT_PATH).byteLength;
  const after = getDocStats(mergedDoc, outBytes);

  console.log('=== MacBook Model Optimization Report ===');
  console.log('Screen fix:', screenInfo);
  console.log('Before (base + lid):', {
    triangles: baseBefore.triangles + lidBefore.triangles,
    sizeMB: +((baseBefore.bytes + lidBefore.bytes) / (1024 * 1024)).toFixed(3),
    materials: baseBefore.materials + lidBefore.materials,
    drawCalls: baseBefore.drawCalls + lidBefore.drawCalls
  });
  console.log('After (macbook.glb):', {
    triangles: after.triangles,
    sizeMB: +(after.bytes / (1024 * 1024)).toFixed(3),
    sizeKB: +(after.bytes / 1024).toFixed(1),
    materials: after.materials,
    drawCalls: after.drawCalls
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
