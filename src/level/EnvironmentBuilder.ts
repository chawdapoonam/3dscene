import * as THREE from 'three';
import { WORLD, COLORS } from '../core/Constants';
import type { GameAssets } from './AssetLoader';

export interface ObstacleData { x: number; z: number; }

// ─── Pre-compute bounding info (called ONCE per model) ─────────────────────
interface ModelInfo { h0: number; minY0: number; }

function precompute(obj: THREE.Object3D): ModelInfo {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const sz  = new THREE.Vector3();
  box.getSize(sz);
  return { h0: sz.y || 1, minY0: box.min.y };
}

// ─── InstancedMesh builder ─────────────────────────────────────────────────
// Extracts every sub-mesh from a GLB model and creates one InstancedMesh per
// (geometry, material) pair — all instances share the same draw call.

interface SubMesh {
  geo:      THREE.BufferGeometry;
  mat:      THREE.Material;
  localMat: THREE.Matrix4; // sub-mesh transform relative to model root
}

function extractSubMeshes(model: THREE.Object3D): SubMesh[] {
  // Reset root to identity so matrixWorld of children = their local offsets
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);

  const result: SubMesh[] = [];
  model.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      result.push({ geo: mesh.geometry, mat, localMat: mesh.matrixWorld.clone() });
    }
  });
  return result;
}

function spawnInstances(
  subMeshes:   SubMesh[],
  matrices:    THREE.Matrix4[],
  scene:       THREE.Scene,
  castShadow = false,
): void {
  if (matrices.length === 0 || subMeshes.length === 0) return;
  const tmp = new THREE.Matrix4();
  for (const sm of subMeshes) {
    const im = new THREE.InstancedMesh(sm.geo, sm.mat, matrices.length);
    im.castShadow   = castShadow;
    im.receiveShadow = false;
    im.frustumCulled = true;
    for (let i = 0; i < matrices.length; i++) {
      tmp.multiplyMatrices(matrices[i], sm.localMat);
      im.setMatrixAt(i, tmp);
    }
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
  }
}

// Build a compose matrix given position, uniform scale, and Y-rotation
const _pos   = new THREE.Vector3();
const _quat  = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
function makeMatrix(x: number, y: number, z: number, s: number, rotY: number): THREE.Matrix4 {
  _pos.set(x, y, z);
  _euler.set(0, rotY, 0);
  _quat.setFromEuler(_euler);
  _scale.setScalar(s);
  const m = new THREE.Matrix4();
  m.compose(_pos, _quat, _scale);
  return m;
}

// ─── Main class ────────────────────────────────────────────────────────────

export class EnvironmentBuilder {
  private obstacles: ObstacleData[]   = [];
  private particleMat!: THREE.PointsMaterial;
  private pulseT = 0;

  constructor(private scene: THREE.Scene, private assets: GameAssets) {}

  build(): void {
    const treeInfo   = precompute(this.assets.tree);
    const shrubInfo  = precompute(this.assets.shrub);
    const flowerInfo = precompute(this.assets.flower);
    const grassInfo  = precompute(this.assets.grass);
    const stopInfo   = precompute(this.assets.stop);

    this.createGround();
    this.createSky();
    this.buildDecorativeJungle(treeInfo, shrubInfo, flowerInfo, grassInfo);
    this.buildObstacleTrees(treeInfo);
    this.placeFinishLine(stopInfo);
    this.createParticles();
  }

  getObstacles(): ObstacleData[] { return this.obstacles; }

  tick(delta: number): void {
    this.pulseT += delta;
    if (this.particleMat) {
      this.particleMat.opacity = 0.42 + 0.18 * Math.sin(this.pulseT * 0.6);
    }
  }

  // ── Terrain & sky ──────────────────────────────────────────────────────

  private createGround(): void {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(50, WORLD.TRACK_LENGTH + 300),
      new THREE.MeshStandardMaterial({ color: COLORS.GROUND, roughness: 1 }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0, WORLD.TRACK_LENGTH / 2);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private createSky(): void {
    this.scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(450, 16, 8),
      new THREE.MeshBasicMaterial({ color: '#5aaedb', side: THREE.BackSide }),
    ));
    const canopy = new THREE.Mesh(
      new THREE.PlaneGeometry(50, WORLD.TRACK_LENGTH + 300),
      new THREE.MeshBasicMaterial({ color: '#0b2e12', transparent: true, opacity: 0.52, side: THREE.DoubleSide }),
    );
    canopy.rotation.x = -Math.PI / 2;
    canopy.position.set(0, 14, WORLD.TRACK_LENGTH / 2);
    this.scene.add(canopy);
  }

  // ── Decorative jungle — all InstancedMesh, no shadows ─────────────────

  private buildDecorativeJungle(
    treeInfo:   ModelInfo,
    shrubInfo:  ModelInfo,
    flowerInfo: ModelInfo,
    grassInfo:  ModelInfo,
  ): void {
    const L = WORLD.TRACK_LENGTH;

    const treeSubs  = extractSubMeshes(this.assets.tree);
    const shrubSubs = extractSubMeshes(this.assets.shrub);
    const flowSubs  = extractSubMeshes(this.assets.flower);
    const grassSubs = extractSubMeshes(this.assets.grass);

    const treeM1: THREE.Matrix4[] = [];  // inner row
    const treeM2: THREE.Matrix4[] = [];  // outer row
    const shrubM: THREE.Matrix4[] = [];
    const flowM:  THREE.Matrix4[] = [];
    const grassM: THREE.Matrix4[] = [];

    // Inner row — every 24 units, both sides
    for (let z = 10; z < L + 20; z += 24) {
      for (const side of [-1, 1]) {
        const h = 8 + Math.random() * 4;
        const s = h / treeInfo.h0;
        const x = side * (7 + Math.random() * 6);
        treeM1.push(makeMatrix(x, -treeInfo.minY0 * s, z + (Math.random() - .5) * 10, s, Math.random() * Math.PI * 2));
      }
    }

    // Outer row — every 35 units, both sides
    for (let z = 5; z < L + 20; z += 35) {
      for (const side of [-1, 1]) {
        const h = 12 + Math.random() * 5;
        const s = h / treeInfo.h0;
        const x = side * (14 + Math.random() * 8);
        treeM2.push(makeMatrix(x, -treeInfo.minY0 * s, z + (Math.random() - .5) * 12, s, Math.random() * Math.PI * 2));
      }
    }

    // Shrubs — every 14 units, 60 % per side
    for (let z = 5; z < L; z += 14) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.6) {
          const h = 1.8 + Math.random() * 1.4;
          const s = h / shrubInfo.h0;
          const x = side * (4.8 + Math.random() * 5.5);
          shrubM.push(makeMatrix(x, -shrubInfo.minY0 * s, z + (Math.random() - .5) * 6, s, Math.random() * Math.PI * 2));
        }
      }
    }

    // Flowers — every 12 units, 60 %
    for (let z = 5; z < L; z += 12) {
      if (Math.random() < 0.6) {
        const side = Math.random() > .5 ? 1 : -1;
        const h = 1.0 + Math.random() * 0.8;
        const s = h / flowerInfo.h0;
        const x = side * (4.5 + Math.random() * 7);
        flowM.push(makeMatrix(x, -flowerInfo.minY0 * s, z + (Math.random() - .5) * 5, s, Math.random() * Math.PI * 2));
      }
    }

    // Grass — every 10 units, 50 %
    for (let z = 2; z < L; z += 10) {
      if (Math.random() < 0.5) {
        const h = 0.6 + Math.random() * 0.5;
        const s = h / grassInfo.h0;
        const x = (Math.random() - .5) * 22;
        grassM.push(makeMatrix(x, -grassInfo.minY0 * s, z + (Math.random() - .5) * 4, s, Math.random() * Math.PI * 2));
      }
    }

    spawnInstances(treeSubs,  treeM1, this.scene, false);
    spawnInstances(treeSubs,  treeM2, this.scene, false);
    spawnInstances(shrubSubs, shrubM, this.scene, false);
    spawnInstances(flowSubs,  flowM,  this.scene, false);
    spawnInstances(grassSubs, grassM, this.scene, false);
  }

  // ── Obstacle trees — individual clones, shadow-casting ────────────────

  private buildObstacleTrees(treeInfo: ModelInfo): void {
    for (let z = 65; z < WORLD.TRACK_LENGTH - 60; z += 55) {
      const x = (Math.random() - .5) * 7;
      const t = this.assets.tree.clone();
      const s = 9 / treeInfo.h0;
      t.scale.setScalar(s);
      t.position.set(x, -treeInfo.minY0 * s, z);
      t.rotation.y = Math.random() * Math.PI * 2;
      t.traverse(c => { (c as THREE.Mesh).castShadow = true; });
      this.scene.add(t);
      this.obstacles.push({ x, z });
    }
  }

  // ── Finish line with stop signs ────────────────────────────────────────

  private placeFinishLine(stopInfo: ModelInfo): void {
    const endZ = WORLD.TRACK_LENGTH - 10;

    const centre = this.assets.stop.clone();
    const sc = 8 / stopInfo.h0;
    centre.scale.setScalar(sc);
    centre.position.set(0, -stopInfo.minY0 * sc, endZ);
    this.scene.add(centre);

    for (const sx of [-5, 5]) {
      const flank = this.assets.stop.clone();
      const sf = 5 / stopInfo.h0;
      flank.scale.setScalar(sf);
      flank.position.set(sx, -stopInfo.minY0 * sf, endZ + 4);
      this.scene.add(flank);
    }

    // Gold finish ring on the ground
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(5, 0.18, 8, 48),
      new THREE.MeshBasicMaterial({ color: '#ffcc00', transparent: true, opacity: 0.9 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.05, endZ);
    this.scene.add(ring);

    // Gold arch pillars
    const pillarMat = new THREE.MeshBasicMaterial({ color: '#ffcc00' });
    for (const px of [-5, 5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 10, 8), pillarMat);
      p.position.set(px, 5, endZ);
      this.scene.add(p);
    }
  }

  // ── Atmospheric particles ──────────────────────────────────────────────

  private createParticles(): void {
    const count = 300;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3]     = (Math.random() - .5) * 28;
      pos[i * 3 + 1] = Math.random() * 14;
      pos[i * 3 + 2] = Math.random() * WORLD.TRACK_LENGTH;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particleMat = new THREE.PointsMaterial({
      color: '#fffaaa', size: 0.14, transparent: true, opacity: 0.5,
      sizeAttenuation: true, depthWrite: false,
    });
    this.scene.add(new THREE.Points(geo, this.particleMat));
  }
}
