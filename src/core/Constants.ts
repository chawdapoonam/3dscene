// ─── Player / Parrot ───────────────────────────────────────────────────────
export const PLAYER = {
  SPEED_X: 13,
  SPEED_Y: 9,
  MIN_Y: 1.5,
  MAX_Y: 9.5,
  MAX_X: 4.5,
  BANK_ANGLE: 0.38,
  PITCH_ANGLE: 0.14,
  YAW_ANGLE: 0.12,
  LERP: 10,
  FORWARD_SPEED: 16,
  MODEL_HEIGHT: 3.8,
  INVULN_DURATION: 1.5,
};

// ─── Camera ────────────────────────────────────────────────────────────────
export const CAM = {
  FOV: 65,
  NEAR: 0.1,
  FAR: 600,
  OFFSET_Y: 2.4,
  OFFSET_Z: -7.0,
  LOOK_Y: 0.9,
  LOOK_Z: 5.5,
  LERP_XY: 6,
  LERP_Z: 8,
};

// ─── World ─────────────────────────────────────────────────────────────────
export const WORLD = {
  TRACK_LENGTH: 1400,
  GROUND_Y: 0,
};

// ─── Collectibles ──────────────────────────────────────────────────────────
export const COLLECT_CONFIG = {
  apple:     { score: 10,  targetHeight: 2.0, ring: '#e8334a', glow: '#ff4466' },
  mango:     { score: 20,  targetHeight: 2.2, ring: '#f0a020', glow: '#ffcc33' },
  nut:       { score: 15,  targetHeight: 1.8, ring: '#8B6040', glow: '#c48850' },
  iceAgeNut: { score: 30,  targetHeight: 1.8, ring: '#44aadd', glow: '#88ccff' },
} as const;

export type CollectType = keyof typeof COLLECT_CONFIG;

// ─── Colors / Palette ──────────────────────────────────────────────────────
export const COLORS = {
  SKY:       '#2a7a4a',
  FOG:       '#1e5c35',
  GROUND:    '#1a5228',
  SUN:       '#fff9e0',
  HEMI_SKY:  '#c8f0d8',
  HEMI_GND:  '#1a4a22',
};

// ─── Asset paths (Vite public dir — served at root) ───────────────────────
export const ASSETS = {
  PARROT:      '/assets/models/Parrot.glb',
  APPLE:       '/assets/models/apple.glb',
  MANGO:       '/assets/models/mango.glb',
  NUT:         '/assets/models/nut.glb',
  ICE_AGE_NUT: '/assets/models/iceage_nut.glb',
  TREE:        '/assets/models/tree_3d.glb',
  FLOWER:      '/assets/models/flower.glb',
  GRASS:       '/assets/models/grass.glb',
  SHRUB:       '/assets/models/shrub.glb',
  STOP:        '/assets/models/stop.glb',
};

// ─── Obstacle ──────────────────────────────────────────────────────────────
export const OBSTACLE = {
  SCORE_PENALTY: 15,
  TREE_HEIGHT: 9,
  COLLISION_RADIUS_XZ: 2.3,
  COLLISION_MAX_Y: 8.5,
};
