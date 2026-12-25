import { bathroomMirror } from '../render/mirror';
import * as THREE from 'three';
import { Engine } from '../core/engine';
import { Assets } from '../core/assets';
import { Input } from '../core/input';
import { Player } from '../core/player';
import { Level } from '../core/level';
import { LightRig } from '../render/lighting';
import { Sky } from '../render/sky';
import { AudioEngine, PlayOpts, Sound } from '../audio/engine';
import { Captions, SoundSource, Subtitles } from './captions';
import { Interact } from './interact';
import { Doors } from './doors';
import { World } from './world';
import { Guide } from './guide';
import { SaveData, SaveStore } from './save';
import { Settings, loadSettings, saveSettings } from './settings';
import { SCRIPT, NAMES } from '../story/script';
import { Ui } from '../ui/ui';
import { Actors } from '../actors/actors';
import { Ambience } from '../audio/ambience';
import { Screens } from '../ui/screens';
import { Driving } from '../drive/driving';

/** Wires the systems together and owns everything a checkpoint has to remember. */
export class Game {
  readonly engine: Engine;
  readonly assets: Assets;
  readonly input: Input;
  readonly player: Player;
  readonly rig = new LightRig();
  readonly sky = new Sky();
  readonly audio: AudioEngine;
  readonly caps: Captions;
  readonly subs: Subtitles;
  readonly use = new Interact();
  readonly doors: Doors;
  readonly world: World;
  readonly saves = new SaveStore();
  readonly ui: Ui;
  readonly guide: Guide;
  readonly actors: Actors;
  readonly amb: Ambience;
  readonly screens: Screens;
  level!: Level;
  /** the truck and the road; only where there is an outdoors */
  drive: Driving | null = null;
  settings: Settings = loadSettings();
  /** persistent story facts */
  flags: Record<string, any> = {};
  names: Record<string, string> = { ...NAMES };
  /** what Erin has on her */
  has = { glasses: false, torch: false };
  /** story switches */
  glassesLocked = false;
  expBias = 1;
  /** seconds the browser has gone without giving us the mouse */
  private unheld = 0;
  private mirror: THREE.Object3D | null = null;
  paused = true;
  playing = false;
  onGlasses: (on: boolean) => void = () => {};
  /** tell the current scene again from its beginning; set by the director */
  retry: () => void = () => {};
  /** per-frame story hooks, cleared on every beat */
  readonly ticks = new Set<(dt: number) => void>();

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.engine = new Engine(canvas);
    this.assets = new Assets(this.engine.renderer);
    this.audio = new AudioEngine(this.assets);
    this.input = new Input(canvas);
    this.player = new Player(this.engine.camera);
    this.caps = new Captions(root);
    this.subs = new Subtitles(root);
    this.doors = new Doors(this);
    this.world = new World(this);
    this.actors = new Actors(this);
    this.amb = new Ambience(this);
    this.screens = new Screens();
    this.ui = new Ui(this, root); this.caps.avoid = this.ui.taskEl;
    this.guide = new Guide(this, root);
    this.engine.scene.add(this.sky.dome, this.sky.snow);
    this.player.onStep = (s, run) => this.step(s, run);
    this.engine.onFrame = (dt) => this.frame(dt);
  }

  async init() {
    await this.assets.init();
    this.audio.voices = await this.assets.json<any>('audio/voice.json').catch(() => ({}));
    this.applySettings();
  }

  applySettings() {
    const s = this.settings, a = this.audio;
    this.engine.apply(s);
    this.player.sensitivity = s.sensitivity;
    this.player.invertY = s.invertY;
    this.player.bob = s.bob ? 1 : 0;
    a.volume('master', s.master); a.volume('voice', s.voice); a.volume('sfx', s.sfx); a.volume('amb', s.amb); a.volume('music', s.music);
    a.clearDialogue = s.clearDialogue;
    a.tinnitus(s.tinnitus ? 0.0035 : 0);
    this.subs.enabled = s.subtitles;
    this.ui.applyText(s);
    saveSettings(s);
  }

  /** Open a level. Play needs every zone in place, because doors and props belong to zones; the title needs one. */
  async setLevel(name: string, first: string[] | null, onProgress?: (f: number) => void) {
    if (this.level?.def.name !== name) {
      const l = await Level.open(name, this.assets, this.rig, this.engine.env);
      if (this.level) { this.actors.clear(); this.drive?.stop(); this.drive = null; this.level.dispose(); }
      this.level = l;
      this.engine.scene.add(l.scene);
      if (name === 'exchange') l.scene.add((this.mirror ??= bathroomMirror()));
      this.player.bvh = l.bvh;
      this.use.bvh = l.bvh;
    }
    await this.level.load(first ?? [...this.level.zones.keys()], onProgress);
    // the title only needs one room; the country is built when somebody can go there
    if (name === 'exchange' && !first && !this.drive) { this.drive = new Driving(this); this.level.scene.add(this.drive.country.group); await this.drive.ready(); }
    this.use.clear();
    this.doors.attach();
    this.screens.bind(this.level);
    this.sky.dome.visible = name !== 'dispatch';
    if (name === 'dispatch') this.sky.snow.visible = false;
    this.level.current = '';
    const F: Record<string, string> = { ext: 'snow', living: 'tile', hall: 'tile', bed: 'wood', switch: 'concrete', vault: 'concrete', den: 'wood', room: 'carpet' };
    this.player.surfaceAt = (q) => F[this.level.zoneAt(q)] ?? 'tile';
  }

  // ------------------------------------------------------------ sound helpers
  sfx(id: string, o: PlayOpts = {}): Promise<Sound | null> {
    return this.audio.play('sfx/' + id, { bus: 'sfx', ...o });
  }
  /** A caption from the glasses; silently does nothing when they are off. */
  caption(text: string, at: SoundSource, dur = 2.2, key?: string) {
    if (this.caps.worn) this.caps.tag(text, at, dur, key);
  }
  /** Erin noticing something, in text only. */
  think(text: string, dur = Math.max(2.4, text.length * 0.055)) {
    this.subs.show(text, dur, '', 'think');
  }
  lineText(id: string) {
    const l = SCRIPT[id];
    if (!l) throw new Error('No line ' + id);
    return l;
  }

  setGlasses(on: boolean, quiet = false) {
    if (on && !this.has.glasses) return;
    if (this.caps.worn === on) return;
    this.caps.setWorn(on);
    this.engine.post.u.uLens.value = on ? 1 : 0;
    if (!on) this.caps.clear();
    if (!quiet) void this.sfx(on ? 'glasses_on' : 'glasses_off', { direct: true, gain: 0.5 });
    this.onGlasses(on);
  }

  // ------------------------------------------------------------ the floor
  private thud: { p: THREE.Vector3; t: number; w: number } | null = null;
  /** With the glasses off she stops reading and starts feeling: a step nearby arrives as a ring through the picture. */
  feel(p: THREE.Vector3, w = 1) {
    if (this.caps.worn) return;
    const d = p.distanceTo(this.player.head);
    if (d > 15) return;
    this.thud = { p, t: 0, w: w * (1.25 - d / 16) };
  }
  private feelUpdate(dt: number) {
    const u = this.engine.post.u.uPulse.value as THREE.Vector4, h = this.thud;
    if (!h || (h.t += dt) > 0.95) { this.thud = null; u.w = 0; return; }
    const cam = this.engine.camera, v = h.p.clone().applyMatrix4(cam.matrixWorldInverse);
    let x = 0.5, y = 0.5;
    if (v.z < -0.2) { v.applyMatrix4(cam.projectionMatrix); x = v.x * 0.5 + 0.5; y = v.y * 0.5 + 0.5; }
    else { x = v.x < 0 ? -0.25 : 1.25; y = 0.2; }
    u.set(THREE.MathUtils.clamp(x, -0.3, 1.3), THREE.MathUtils.clamp(y, -0.2, 1.2), h.t * 1.15, h.w * (1 - h.t / 0.95));
  }

  // ------------------------------------------------------------ frame
  private step(surface: string, run: boolean) {
    const n = 1 + Math.floor(Math.random() * 4);
    void this.sfx(`step_${surface}_${n}`, { gain: run ? 0.5 : 0.32, rate: 0.94 + Math.random() * 0.12 });
  }

  private frame(dt: number) {
    const p = this.player;
    if (!this.paused && this.level) {
      if (this.input.consume('pause')) { this.ui.pause(); return; }
      p.update(dt, this.input);
      this.drive?.update(dt);
      if (this.has.torch && !this.drive?.on && this.input.consume('light')) {
        this.engine.torchOn = !this.engine.torchOn;
        void this.sfx('torch', { direct: true, gain: 0.4 });
      }
      if (this.has.glasses && !this.glassesLocked && this.input.consume('glasses')) this.setGlasses(!this.caps.worn);
      this.use.update(dt, this.engine.camera, this.input.consume('use'), this.input.mouseHeld || this.input.down.has('use'));
      this.ui.prompt(this.use.current, this.use.progress);
      if (this.input.consume('hint')) this.guide.ask();
      this.guide.update(dt);
      this.doors.update(dt);
      this.unheld = this.input.locked || this.ui.busy || document.pointerLockElement ? 0 : this.unheld + dt;
      this.ui.needClick(this.unheld > 0.8);
      // costs a second look at the room, so only from inside the bathroom or its doorway
      const q = this.player.pos; if (this.mirror) this.mirror.visible = q.x > 9.6 && q.x < 12.5 && q.z < -7.2 && q.z > -10.6 && q.y > -0.5 && this.settings.quality !== 'low';
      for (const f of this.ticks) f(dt);
      this.actors.update(dt);
      this.amb.update();
      this.caps.update(dt, this.engine.camera, innerWidth, innerHeight);
      this.feelUpdate(dt);
    }
    if (this.level) {
      this.engine.camera.updateMatrixWorld();
      this.level.update(p.head);
      if (this.drive) this.drive.country.group.visible = this.level.zones.get('ext')!.root.visible;
      this.world.update(dt);
      this.screens.update(dt);
      this.sky.update(dt, p.head, this.engine.post.rt.height);
      this.audio.update(this.engine.camera);
    }
    this.input.endFrame();
  }

  /** Behind the menu: the front room at night, one jack on the switchboard lit. */
  titleShot() {
    for (const p of this.level.props.values()) { p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ); p.node.visible = !['heater', 'bowl'].includes(p.name); }
    this.world.setTime('night');
    this.world.lamps({ living: 0, hall: 0, bed: 0, bath: 0, sw: 0, pw: 0, den: 0, lamp: 0.95, jack: 1, hub: 1, pilot: 1, street: 1 });
    this.world.unsteady('jack', 1, 'bulb');
    this.expBias = 1.3; this.world.exp = -1;
    this.engine.post.u.uFade.value = 0;
    this.player.place(new THREE.Vector3(4.25, 0, -2.75), -0.8, -0.02);
    this.player.fixedEye = 1.3; this.player.eye = 1.3;
    // one pool of light on the switchboard; reset() puts the lamp out again
    const l = this.engine.lamp2;
    l.visible = true; l.position.set(5.0, 2.7, -3.1); l.target.position.set(7, 0.75, -2.95); l.target.updateMatrixWorld(); l.intensity = 6; l.angle = 0.85; l.penumbra = 1; this.player.syncCamera(0);
    this.audio.setHearing(1, 0.1);
  }

  // ------------------------------------------------------------ checkpoints
  snapshot(chapter: string, beat: number, label: string): SaveData {
    const props: Record<string, any> = {};
    for (const p of this.level.props.values()) {
      const moved = p.node.position.distanceToSquared(p.home) > 1e-6 || p.node.quaternion.angleTo(p.homeQ) > 1e-3;
      if (p.name.startsWith('door_')) continue;
      if (!p.node.visible || moved) props[p.name] = [p.node.visible ? 1 : 0, ...p.node.position.toArray(), ...p.node.quaternion.toArray()].map((x) => +x.toFixed(4));
    }
    const q = this.player;
    return {
      v: 2, chapter, beat, label, at: Date.now(), flags: structuredClone(this.flags),
      world: {
        level: this.level.def.name, truck: this.drive?.snapshot(), rig: this.rig.snapshot(), world: this.world.snapshot(), doors: this.doors.snapshot(), props, names: { ...this.names },
        player: [...q.pos.toArray(), q.yaw, q.pitch], has: { ...this.has }, worn: this.caps.worn, torch: this.engine.torchOn, hearing: this.audio.hearing, locked: this.glassesLocked,
      },
    };
  }

  async restore(s: SaveData, zones: string[] | null, onProgress?: (f: number) => void) {
    const w = s.world;
    await this.setLevel(w.level, zones, onProgress);
    this.flags = structuredClone(s.flags);
    this.names = { ...NAMES, ...w.names };
    for (const p of this.level.props.values()) {
      p.node.visible = true; p.node.position.copy(p.home); p.node.quaternion.copy(p.homeQ);
      const d = w.props[p.name];
      if (d) { p.node.visible = !!d[0]; p.node.position.fromArray(d, 1); p.node.quaternion.fromArray(d, 4); this.level.relight(p); }
    }
    this.rig.restore(w.rig);
    this.world.restore(w.world);
    this.rig.restore(w.rig);
    this.doors.restore(w.doors);
    this.has = { ...w.has };
    this.glassesLocked = !!w.locked;
    this.caps.clear();
    this.caps.worn = !w.worn;
    this.setGlasses(w.worn, true);
    this.caps.setWorn(!!w.worn);
    this.engine.torchOn = w.torch;
    this.audio.setHearing(w.hearing, 0.1);
    this.player.place(new THREE.Vector3(...(w.player.slice(0, 3) as [number, number, number])), w.player[3], w.player[4]);
    this.drive?.restore(w.truck);
  }

  /** Back to a neutral body between beats and after interruptions. */
  release() {
    const p = this.player;
    p.canMove = p.canLook = true;
    p.lookLimit = null;
    p.forceCrouch = p.canCrouch = false;
    p.speed = 1;
    p.fixedEye = null;
    this.engine.zoom = 1;
    this.expBias = 1;
    this.ticks.clear();
    this.use.enabled = true;
    this.engine.post.u.uLid.value = 0;
    this.engine.post.u.uPulse.value.w = 0;
    this.engine.lamp2.intensity = 0;
    // a scene that starts in the driving seat stays in it
    if (this.drive?.on) { p.canMove = false; p.fixedEye = 1.5; this.drive.held = false; }
  }
}
