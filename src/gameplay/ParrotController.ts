import * as THREE from 'three';
import { PLAYER } from '../core/Constants';
import type { InputVector } from '../systems/InputSystem';

export class ParrotController {
  readonly mesh: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  invulnTime = 0;
  shakeTime = 0;
  shakeIntensity = 0;

  constructor(scene: THREE.Scene, mesh: THREE.Object3D, mixer: THREE.AnimationMixer) {
    this.mesh = mesh;
    this.mixer = mixer;

    // Auto-scale
    const box = new THREE.Box3().setFromObject(mesh);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const s = PLAYER.MODEL_HEIGHT / (sz.y || 1);
    mesh.scale.set(s, s, s);

    // Model faces +Z by default — no initial y-rotation needed
    mesh.rotation.y = 0;

    mesh.position.set(0, 4, 0);
    scene.add(mesh);
  }

  get position(): THREE.Vector3 { return this.mesh.position; }

  reset(): void {
    this.mesh.position.set(0, 4, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.invulnTime = 0;
    this.shakeTime = 0;
  }

  update(delta: number, input: InputVector): void {
    const dt = Math.min(delta, 0.1);

    // Advance wing animation
    this.mixer.update(dt);

    // Forward movement (auto-runner)
    this.mesh.position.z += PLAYER.FORWARD_SPEED * dt;

    // Lateral / vertical movement — negate x so right-input = screen right
    this.mesh.position.x -= input.x * PLAYER.SPEED_X * dt;
    this.mesh.position.y += input.y * PLAYER.SPEED_Y * dt;

    // Clamp position within playfield
    this.mesh.position.x = THREE.MathUtils.clamp(this.mesh.position.x, -PLAYER.MAX_X, PLAYER.MAX_X);
    this.mesh.position.y = THREE.MathUtils.clamp(this.mesh.position.y, PLAYER.MIN_Y, PLAYER.MAX_Y);

    // Banking / pitch / yaw — signs flipped to match negated x movement
    const targetRoll  =  input.x * PLAYER.BANK_ANGLE;
    const targetPitch = -input.y * PLAYER.PITCH_ANGLE;
    const targetYaw   = -input.x * PLAYER.YAW_ANGLE;

    this.mesh.rotation.z = THREE.MathUtils.lerp(this.mesh.rotation.z, targetRoll,  PLAYER.LERP * dt);
    this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, targetPitch, PLAYER.LERP * dt);
    this.mesh.rotation.y = THREE.MathUtils.lerp(this.mesh.rotation.y, targetYaw,   PLAYER.LERP * dt);

    // Invulnerability blinking
    if (this.invulnTime > 0) {
      this.invulnTime -= dt;
      this.mesh.visible = Math.floor(this.invulnTime * 14) % 2 === 0;
      if (this.invulnTime <= 0) this.mesh.visible = true;
    }

    // Shake decay
    if (this.shakeTime > 0) this.shakeTime -= dt;
  }

  getShake(): { x: number; y: number } {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.shakeIntensity,
      y: (Math.random() - 0.5) * this.shakeIntensity,
    };
  }

  triggerHit(): void {
    this.invulnTime = PLAYER.INVULN_DURATION;
    this.shakeTime = 0.45;
    this.shakeIntensity = 0.5;
  }

  isInvulnerable(): boolean { return this.invulnTime > 0; }
}
