import * as THREE from 'three';
import { Post } from '../render/post';
import { makeRoomEnv, ENV_MEAN } from '../render/env';
import type { Settings } from '../game/settings';

/** Renderer, camera, flashlight and frame timing. Knows nothing about the story. */
export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(68, 1, 0.03, 220);
  readonly post: Post;
  readonly env: THREE.Texture;
  readonly torch: THREE.SpotLight;
  /** a light somebody else is carrying */
  readonly lamp2 = new THREE.SpotLight('#ffcf8a', 0, 14, 0.62, 0.8, 1.6);
  /** the truck's headlights: one wide beam, aimed by whoever is driving */
  readonly head = new THREE.SpotLight('#ffe9c4', 0, 130, 0.56, 1, 1.05);
  private torchTarget = new THREE.Object3D();
  private torchDir = new THREE.Vector3(0, 0, -1);
  torchOn = false;
  torchPower = 1;
  time = 0;
  fps = 60;
  private last = 0;
  private scale = 0.7;
  private samples = 4;
  private cap = 0;
  baseFov = 68;
  zoom = 1;
  onFrame: (dt: number) => void = () => {};
  onContextLost: () => void = () => {};
  running = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    const r = this.renderer;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    r.setPixelRatio(1);
    this.env = makeRoomEnv(r);
    this.post = new Post(r);
    this.torch = new THREE.SpotLight('#fff1da', 0, 26, 0.5, 1, 1.55);
    this.torch.castShadow = true;
    this.torch.shadow.mapSize.set(1024, 1024);
    this.torch.shadow.camera.near = 0.15;
    this.torch.shadow.bias = -0.0006;
    this.torch.shadow.normalBias = 0.012;
    this.torch.target = this.torchTarget;
    this.scene.add(this.torch, this.torchTarget, this.lamp2, this.lamp2.target, this.head, this.head.target, this.camera);
    this.scene.fog = new THREE.FogExp2('#05070a', 0.0);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.running = false;
      this.onContextLost();
    });
    addEventListener('resize', () => this.resize());
  }

  /** Reflection strength that makes the neutral environment average to one. */
  static readonly envNorm = 1 / ENV_MEAN;

  apply(s: Settings) {
    this.baseFov = s.fov;
    this.cap = s.fpsCap;
    this.samples = s.quality === 'low' ? 0 : s.quality === 'medium' ? 2 : 4;
    this.scale = s.resolution;
    this.torch.shadow.mapSize.setScalar(s.quality === 'high' ? 1024 : 512);
    this.torch.shadow.map?.dispose();
    this.torch.shadow.map = null;
    this.torch.shadow.intensity = s.shadows ? 1 : 0;
    this.post.u.uGrain.value = s.grain ? 1 : 0;
    this.post.u.uGamma.value = s.brightness;
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    // `resolution` is relative to a 1080-line picture so a 4K display doesn't cost four times as much
    const lines = Math.min(h * devicePixelRatio, 1440);
    this.post.resize(w, h, (lines * this.scale) / h, this.samples);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const raw = (now - this.last) / 1000;
      if (this.cap && raw < 1 / this.cap - 0.002) return;
      this.last = now;
      this.fps += (1 / Math.max(raw, 1e-3) - this.fps) * 0.05;
      this.tick(Math.min(raw, 0.05));
    };
    requestAnimationFrame(loop);
  }

  tick(dt: number) {
    this.time += dt;
    this.onFrame(dt);
    this.draw(dt);
  }

  private v = new THREE.Vector3();
  draw(dt: number) {
    const c = this.camera, r = this.renderer;
    const f = this.baseFov / this.zoom;
    if (Math.abs(c.fov - f) > 0.01) {
      c.fov += (f - c.fov) * Math.min(1, dt * 6);
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
    // the light trails the hand a little behind the eye
    c.getWorldDirection(this.v);
    this.torchDir.lerp(this.v, 1 - Math.exp(-dt * 13)).normalize();
    const e = c.matrixWorld.elements;
    this.torch.position.set(e[12] + e[0] * 0.17 - e[4] * 0.2, e[13] + e[1] * 0.17 - e[5] * 0.2, e[14] + e[2] * 0.17 - e[6] * 0.2);
    this.torchTarget.position.copy(this.torch.position).addScaledVector(this.torchDir, 5);
    this.torch.intensity = this.torchOn ? 21 * this.torchPower : 0;
    this.torch.shadow.autoUpdate = this.torchOn;
    r.info.reset();
    r.setRenderTarget(this.post.rt);
    r.clear();
    r.render(this.scene, c);
    this.post.render(this.time);
  }
}
