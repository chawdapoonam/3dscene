import * as THREE from 'three';
import { CAM, COLORS, WORLD, OBSTACLE, PLAYER } from './Constants';
import { EventBus, Events } from './EventBus';
import { GameState } from './GameState';
import { loadAll } from '../level/AssetLoader';
import { EnvironmentBuilder } from '../level/EnvironmentBuilder';
import { InputSystem } from '../systems/InputSystem';
import { AudioSystem } from '../systems/AudioSystem';
import { ParrotController } from '../gameplay/ParrotController';
import { CollectibleManager } from '../gameplay/CollectibleManager';
import { HUD } from '../ui/HUD';

export class Game {
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  // Use Timer (replaces deprecated Clock in r0.168+)
  private timer = new THREE.Timer();
  private playing = false;
  private sun!: THREE.DirectionalLight;

  private environment!: EnvironmentBuilder;
  private parrot!: ParrotController;
  private collectibles!: CollectibleManager;
  private input = new InputSystem();
  private hud   = new HUD();

  private cameraOffset = new THREE.Vector3(0, CAM.OFFSET_Y, CAM.OFFSET_Z);

  constructor(private container: HTMLElement) {}

  async init(): Promise<void> {
    // ── Renderer ──────────────────────────────────────────────────────────
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft deprecated in r0.168
    this.container.appendChild(this.renderer.domElement);

    // ── Scene ─────────────────────────────────────────────────────────────
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(COLORS.SKY);
    this.scene.fog = new THREE.FogExp2(COLORS.FOG, 0.006);

    // ── Camera ────────────────────────────────────────────────────────────
    this.camera = new THREE.PerspectiveCamera(CAM.FOV, window.innerWidth / window.innerHeight, CAM.NEAR, CAM.FAR);
    this.camera.position.set(0, 4.5, 3);
    this.camera.lookAt(0, 3, 20);

    // ── Lighting ──────────────────────────────────────────────────────────
    const hemi = new THREE.HemisphereLight(COLORS.HEMI_SKY, COLORS.HEMI_GND, 0.9);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight(COLORS.SUN, 2.2);
    this.sun.position.set(12, 22, -8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(512, 512); // 512 sufficient for gameplay shadows
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far  = 60;
    const d = 16;
    this.sun.shadow.camera.left   = -d;
    this.sun.shadow.camera.right  = d;
    this.sun.shadow.camera.top    = d;
    this.sun.shadow.camera.bottom = -d;
    this.scene.add(this.sun, this.sun.target);

    // ── Resize ────────────────────────────────────────────────────────────
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // ── Loading ───────────────────────────────────────────────────────────
    this.hud.showLoading();

    const assets = await loadAll((pct, label) => {
      this.hud.setLoadingProgress(pct, label);
    });

    // ── Environment ───────────────────────────────────────────────────────
    this.environment = new EnvironmentBuilder(this.scene, assets);
    this.environment.build();

    // ── Parrot ────────────────────────────────────────────────────────────
    this.parrot = new ParrotController(this.scene, assets.parrot, assets.mixer);

    // ── Collectibles ──────────────────────────────────────────────────────
    this.collectibles = new CollectibleManager(this.scene, assets);

    // ── Events ────────────────────────────────────────────────────────────
    this.setupEvents();

    // ── Show start screen ─────────────────────────────────────────────────
    GameState.setPhase('START');
    this.hud.showStart();

    // ── Render loop ───────────────────────────────────────────────────────
    this.renderer.setAnimationLoop(() => this.tick());
  }

  private setupEvents(): void {
    EventBus.on(Events.ITEM_COLLECT, () => {
      this.hud.update();
      this.hud.popScore();
    });

    EventBus.on(Events.OBSTACLE_HIT, () => {
      this.hud.damageFlash();
      this.hud.update();
    });
  }

  startGame(): void {
    AudioSystem.click();
    GameState.reset();
    GameState.setPhase('PLAYING');
    this.parrot.reset();
    this.collectibles.generate();
    this.input.reset();
    this.playing = true;
    this.timer.update(); // reset delta baseline
    this.hud.showHUD();
  }

  private tick(): void {
    this.timer.update();
    const delta = this.playing ? Math.min(this.timer.getDelta(), 0.1) : 0;
    const phase = GameState.phase;

    if (phase === 'PLAYING') {
      this.updatePlaying(delta);
    } else if (phase === 'START') {
      this.updateIdleCamera(delta);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private updatePlaying(delta: number): void {
    const input = this.input.getVector();

    // Update parrot
    this.parrot.update(delta, input);

    // Environment tick (particle pulse)
    this.environment.tick(delta);

    // Update collectibles
    this.collectibles.update(delta, this.parrot.position);

    // Obstacle collision
    this.checkObstacles();

    // Move sun with parrot for consistent lighting
    this.sun.position.set(
      this.parrot.position.x + 12,
      22,
      this.parrot.position.z - 10,
    );
    this.sun.target.position.copy(this.parrot.position);
    this.sun.target.updateMatrixWorld();

    // Chase camera
    this.updateChaseCamera(delta);

    // Progress update
    const prog = this.parrot.position.z / WORLD.TRACK_LENGTH;
    GameState.setProgress(prog);
    this.hud.update();

    // Win condition
    if (this.parrot.position.z >= WORLD.TRACK_LENGTH) {
      this.endGame(true);
    }
  }

  private checkObstacles(): void {
    if (this.parrot.isInvulnerable()) return;

    for (const obs of this.environment.getObstacles()) {
      const pp = this.parrot.position;
      const dx = pp.x - obs.x;
      const dz = pp.z - obs.z;
      const distXZ = Math.sqrt(dx * dx + dz * dz);

      if (distXZ < OBSTACLE.COLLISION_RADIUS_XZ && pp.y < OBSTACLE.COLLISION_MAX_Y) {
        GameState.addScore(-OBSTACLE.SCORE_PENALTY);
        GameState.addTreeHit();
        this.parrot.triggerHit();
        AudioSystem.crash();
        EventBus.emit(Events.OBSTACLE_HIT);
        break;
      }
    }
  }

  private updateChaseCamera(delta: number): void {
    const pp = this.parrot.position;
    const shake = this.parrot.getShake();

    const targetX = pp.x * 0.65;
    const targetY = pp.y + this.cameraOffset.y;
    const targetZ = pp.z + this.cameraOffset.z;

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, CAM.LERP_XY * delta) + shake.x;
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetY, CAM.LERP_XY * delta) + shake.y;
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetZ, CAM.LERP_Z  * delta);

    const lookX = pp.x * 0.45;
    const lookY = pp.y * 0.75 + CAM.LOOK_Y;
    const lookZ = pp.z + CAM.LOOK_Z;
    this.camera.lookAt(lookX, lookY, lookZ);
  }

  private updateIdleCamera(_delta: number): void {
    this.camera.position.set(0, 4.5, 3);
    this.camera.lookAt(0, 3.5, 20);
    this.parrot.position.set(0, 3.5, 15);
    this.parrot.mesh.rotation.set(0, 0, 0);
  }

  private endGame(victory: boolean): void {
    GameState.setPhase('OVER');
    GameState.saveHigh();
    this.playing = false;

    if (victory) {
      AudioSystem.victory();
    } else {
      AudioSystem.crash();
    }

    this.hud.showGameOver(victory);
  }
}
