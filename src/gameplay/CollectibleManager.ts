import * as THREE from 'three';
import { COLLECT_CONFIG, WORLD, type CollectType } from '../core/Constants';
import { EventBus, Events } from '../core/EventBus';
import { GameState } from '../core/GameState';
import { AudioSystem } from '../systems/AudioSystem';
import type { GameAssets } from '../level/AssetLoader';

interface Item {
  group:      THREE.Group;
  mesh:       THREE.Object3D;
  ringOuter:  THREE.Mesh;
  ringInner:  THREE.Mesh;
  type:       CollectType;
  collected:  boolean;
  bobT:       number;
  baseY:      number;
}

const SPAWN: Array<{ type: CollectType; step: number; offset: number }> = [
  { type: 'apple',     step: 28,  offset: 0  },
  { type: 'mango',     step: 44,  offset: 16 },
  { type: 'nut',       step: 58,  offset: 8  },
  { type: 'iceAgeNut', step: 88,  offset: 44 },
];

const COLLECT_RADIUS = 2.6;

// Shared ring materials — cloned per-item so opacity can animate independently
const RING_MAT_OUTER = new THREE.MeshBasicMaterial({ color: '#22ff55', transparent: true, opacity: 0.85, side: THREE.DoubleSide });
const RING_MAT_INNER = new THREE.MeshBasicMaterial({ color: '#88ffaa', transparent: true, opacity: 0.45, side: THREE.DoubleSide });

function autoScaleModel(obj: THREE.Object3D, targetH: number): void {
  const box = new THREE.Box3().setFromObject(obj);
  const sz = new THREE.Vector3();
  box.getSize(sz);
  const s = targetH / (sz.y || 1);
  obj.scale.set(s, s, s);
  const b2 = new THREE.Box3().setFromObject(obj);
  const c = new THREE.Vector3();
  b2.getCenter(c);
  obj.position.sub(c);
}

// Compute ring radius from the item's actual XZ extents after scaling + centering
const _bbox = new THREE.Box3();
const _bsz  = new THREE.Vector3();
function ringRadiusFor(mesh: THREE.Object3D): number {
  _bbox.setFromObject(mesh);
  _bbox.getSize(_bsz);
  // Use largest horizontal extent, padded by 35 %
  return Math.max(_bsz.x, _bsz.z) * 0.5 * 1.35 + 0.15;
}

export class CollectibleManager {
  private items: Item[] = [];

  constructor(private scene: THREE.Scene, private assets: GameAssets) {}

  generate(): void {
    this.clear();
    const start = 55;
    const end   = WORLD.TRACK_LENGTH - 60;

    for (const { type, step, offset } of SPAWN) {
      for (let z = start + offset; z < end; z += step) {
        this.spawn(type,
          (Math.random() - 0.5) * 8.5,
          1.8 + Math.random() * 5.5,
          z + (Math.random() - 0.5) * 8,
        );
      }
    }
  }

  private spawn(type: CollectType, x: number, y: number, z: number): void {
    const cfg  = COLLECT_CONFIG[type];
    const base = this.getBaseModel(type);

    const group = new THREE.Group();
    group.position.set(x, y, z);

    // Clone, scale, and centre the 3-D model
    const mesh = base.clone();
    autoScaleModel(mesh, cfg.targetHeight);
    group.add(mesh);

    // Compute ring radius from actual scaled bounds so it always wraps outside
    const r = ringRadiusFor(mesh);

    // Outer glowing ring
    const ringOuter = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.10, 12, 48),
      RING_MAT_OUTER.clone(),
    );
    ringOuter.rotation.x = Math.PI / 2;
    group.add(ringOuter);

    // Inner thinner accent ring (slightly smaller)
    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.72, 0.05, 10, 40),
      RING_MAT_INNER.clone(),
    );
    ringInner.rotation.x = Math.PI / 2;
    group.add(ringInner);

    this.scene.add(group);
    this.items.push({
      group, mesh, ringOuter, ringInner,
      type, collected: false,
      bobT: Math.random() * Math.PI * 2, baseY: y,
    });
  }

  private getBaseModel(type: CollectType): THREE.Object3D {
    switch (type) {
      case 'apple':     return this.assets.apple;
      case 'mango':     return this.assets.mango;
      case 'nut':       return this.assets.nut;
      case 'iceAgeNut': return this.assets.iceAgeNut;
    }
  }

  update(delta: number, parrotPos: THREE.Vector3): void {
    for (const item of this.items) {
      if (item.collected) {
        // Spin and shrink until invisible
        item.mesh.rotation.y += 14 * delta;
        const ns = item.group.scale.x - 8 * delta;
        if (ns > 0.01) item.group.scale.setScalar(ns);
        continue;
      }

      // Bob
      item.bobT += delta * 1.8;
      item.group.position.y = item.baseY + Math.sin(item.bobT) * 0.14;

      // Gentle rotation
      item.mesh.rotation.y += 1.4 * delta;

      // Counter-rotate inner ring for dynamic feel
      item.ringInner.rotation.z += 0.8 * delta;

      // Pulse both rings (phase-offset so they breathe alternately)
      const pulse = Math.sin(item.bobT * 1.6);
      (item.ringOuter.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.30 * pulse;
      (item.ringInner.material as THREE.MeshBasicMaterial).opacity = 0.30 + 0.15 * -pulse;

      // Collect check
      if (parrotPos.distanceTo(item.group.position) < COLLECT_RADIUS) {
        this.collect(item);
      }
    }
  }

  private collect(item: Item): void {
    item.collected = true;

    const cfg = COLLECT_CONFIG[item.type];
    GameState.addScore(cfg.score);
    switch (item.type) {
      case 'apple':     GameState.addApple();   break;
      case 'mango':     GameState.addMango();   break;
      case 'nut':       GameState.addNut();     break;
      case 'iceAgeNut': GameState.addIceNut();  break;
    }

    AudioSystem.collect(item.type);
    EventBus.emit(Events.ITEM_COLLECT, item.type, cfg.score);

    // Pop effect
    item.group.scale.set(1.6, 1.6, 1.6);
  }

  clear(): void {
    for (const item of this.items) this.scene.remove(item.group);
    this.items = [];
  }
}
