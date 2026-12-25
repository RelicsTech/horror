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
import { Composure } from './composure';
import { SaveData, SaveStore } from './save';
import { Settings, loadSettings, saveSettings } from './settings';
import { SCRIPT, NAMES } from '../story/script';
import { Ui } from '../ui/ui';
import { Actors } from '../actors/actors';
import { Ambience } from '../audio/ambience';
import { Screens } from '../ui/screens';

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
  readonly composure: Composure;
  readonly saves = new SaveStore();
  readonly ui: Ui;
  readonly actors: Actors;
  readonly amb: Ambience;
  readonly screens: Screens;
  level!: Level;
  settings: Settings = loadSettings();
  /** persistent story facts */
  flags: Record<string, any> = {};
  names: Record<string, string> = { ...NAMES };
  /** which items Holly has on her */
  has = { glasses: false, torch: false };
  /** story switches */
  glassesLocked = false;
  expBias = 1;
  paused = true;
  playing = false;
  onGlasses: (on: boolean) => void = () => {};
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
    this.composure = new Composure(this);
    this.actors = new Actors(this);
    this.amb = new Ambience(this);
    this.screens = new Screens(this);
    this.ui = new Ui(this, root);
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

  async setLevel(name: string, first: string[], onProgress?: (f: number) => void) {
    if (this.level?.def.name !== name) {
      const l = await Level.open(name, this.assets, this.rig, this.engine.env);
      if (this.level) { this.actors.clear(); this.level.dispose(); }
      this.level = l;
      this.engine.scene.add(l.scene);
      this.player.bvh = l.bvh;
      this.use.bvh = l.bvh;
    }
    let done = 0;
    await Promise.all(first.map((z) => this.level.load([z]).then(() => onProgress?.(++done / first.length))));
    this.use.clear();
    this.doors.attach();
    this.screens.bind(this.level);
    this.sky.dome.visible = name !== 'dispatch';
    if (name === 'dispatch') this.sky.snow.visible = false;
    this.level.current = '';
  }

  // ------------------------------------------------------------ sound helpers
  sfx(id: string, o: PlayOpts = {}): Promise<Sound | null> {
    return this.audio.play('sfx/' + id, { bus: 'sfx', ...o });
  }
  /** A caption from the glasses; silently does nothing when they are off. */
  caption(text: string, at: SoundSource, dur = 2.2, key?: string) {
    if (this.caps.worn) this.caps.tag(text, at, dur, key);
  }
  /** Holly noticing something, in text only. */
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
      if (this.has.torch && this.input.consume('light')) {
        this.engine.torchOn = !this.engine.torchOn;
        void this.sfx('torch', { direct: true, gain: 0.4 });
      }
      if (this.has.glasses && !this.glassesLocked && this.input.consume('glasses')) this.setGlasses(!this.caps.worn);
      this.use.update(dt, this.engine.camera, this.input.consume('use'), this.input.mouseHeld || this.input.down.has('use'));
      this.ui.prompt(this.use.current, this.use.progress);
      this.doors.update(dt);
      this.composure.update(dt);
      for (const f of this.ticks) f(dt);
      this.actors.update(dt);
      this.amb.update(dt);
      this.caps.update(dt, this.engine.camera, innerWidth, innerHeight);
    }
    if (this.level) {
      this.engine.camera.updateMatrixWorld();
      this.level.update(p.head);
      this.world.update(dt);
      this.screens.update(dt);
      this.sky.update(dt, p.head, this.engine.post.rt.height);
      this.audio.update(this.engine.camera);
    }
    this.input.endFrame();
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
      v: 1, chapter, beat, label, at: Date.now(), flags: structuredClone(this.flags),
      world: {
        level: this.level.def.name, rig: this.rig.snapshot(), world: this.world.snapshot(), doors: this.doors.snapshot(), props, names: { ...this.names },
        player: [...q.pos.toArray(), q.yaw, q.pitch], has: { ...this.has }, worn: this.caps.worn, torch: this.engine.torchOn, hearing: this.audio.hearing, locked: this.glassesLocked,
      },
    };
  }

  async restore(s: SaveData, zones: string[], onProgress?: (f: number) => void) {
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
  }

  /** Back to a neutral body between beats and after interruptions. */
  release() {
    const p = this.player;
    p.canMove = p.canLook = true;
    p.lookLimit = null;
    p.forceCrouch = p.canCrouch = false;
    p.speed = 1;
    p.eye = 1.6;
    this.engine.zoom = 1;
    this.expBias = 1;
    this.composure.stop();
    this.ticks.clear();
    this.use.enabled = true;
    this.engine.post.u.uLid.value = 0;
  }
}
