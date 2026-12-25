import * as THREE from 'three';
import type { Game } from '../game/game';
import type { Level } from '../core/level';
import type { Actor } from '../actors/actors';

const SANS = '"IBM Plex Sans", sans-serif', MONO = '"IBM Plex Mono", monospace';
type Draw = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
interface Scr { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; draw: Draw | null; every: number; next: number }

/** Monitors, tablet, laptop: small canvases drawn into emissive materials. */
export class Screens {
  private s = new Map<string, Scr>();
  private lv: Level | null = null;
  private t = 0;
  cad: CadState = { unit: '', rows: [], call: null, caret: true };
  private call: { rt: THREE.WebGLRenderTarget; scene: THREE.Scene; cam: THREE.PerspectiveCamera; a: Actor } | null = null;
  constructor(private g: Game) {}

  bind(l: Level) {
    this.lv = l;
    for (const [n] of this.s) this.apply(n);
  }
  private apply(n: string) {
    const s = this.s.get(n);
    for (const m of this.lv?.screens.get(n) ?? []) {
      m.emissive.set('#ffffff'); m.emissiveMap = s?.draw ? s.tex : null; m.emissiveIntensity = s?.draw ? 1.15 : 0; m.needsUpdate = true;
    }
  }
  show(n: string, draw: Draw | null, w = 640, h = 400, every = 0.25) {
    let s = this.s.get(n);
    if (!s || s.cv.width !== w) {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = false; // glTF UVs run top-down
      this.s.set(n, (s = { cv, tex, draw, every, next: 0 }));
    }
    s.draw = draw; s.every = every; s.next = 0;
    this.apply(n);
  }
  clear() { for (const n of [...this.s.keys()]) this.show(n, null, this.s.get(n)!.cv.width, this.s.get(n)!.cv.height); this.endCall(); }

  update(dt: number) {
    this.t += dt;
    for (const [n, s] of this.s) {
      if (!s.draw || (s.next -= dt) > 0) continue;
      s.next = s.every;
      if (!this.lv?.screens.has(n)) continue;
      const c = s.cv.getContext('2d')!;
      c.save(); s.draw(c, s.cv.width, s.cv.height, this.t); c.restore();
      s.tex.needsUpdate = true;
    }
    for (const m of this.lv?.screens.get('scr_laptop') ?? []) if (this.call && m.emissiveMap !== this.call.rt.texture) { m.emissive.set('#fff'); m.emissiveMap = this.call.rt.texture; m.emissiveIntensity = 1; m.needsUpdate = true; }
    if (this.call) {
      this.call.a.update(dt);
      const r = this.g.engine.renderer, old = r.getRenderTarget();
      r.setRenderTarget(this.call.rt); r.clear(); r.render(this.call.scene, this.call.cam); r.setRenderTarget(old);
    }
  }

  /** Steph's end of the video call: a real person in a small kitchen of her own, filmed by a cheap webcam. */
  async startCall() {
    const a = await this.g.actors.get('steph', true);
    const scene = new THREE.Scene();
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 200;
    const c = cv.getContext('2d')!;
    // out-of-focus kitchen: window light, cabinets, a fridge with paper on it
    c.filter = 'blur(5px)';
    const g = c.createLinearGradient(0, 0, 320, 0); g.addColorStop(0, '#8d7a5e'); g.addColorStop(1, '#5a4b3b'); c.fillStyle = g; c.fillRect(-10, -10, 340, 220);
    c.fillStyle = '#6c5238'; c.fillRect(-10, 0, 150, 58); c.fillStyle = '#5a432d'; for (const x of [40, 90]) c.fillRect(x, 0, 2, 58);
    c.fillStyle = '#d9d2c2'; c.fillRect(232, 20, 80, 190); c.fillStyle = '#b9b09d'; c.fillRect(232, 84, 80, 3);
    for (const [x, y, w, h, f] of [[242, 34, 20, 26, '#e8d9a8'], [268, 40, 24, 18, '#9fb7c4'], [250, 98, 30, 36, '#efe6d6'], [286, 104, 14, 20, '#cf8f7a']] as [number, number, number, number, string][]) { c.fillStyle = f; c.fillRect(x, y, w, h); }
    c.fillStyle = '#ffeec4'; c.beginPath(); c.arc(168, 34, 18, 0, 7); c.fill(); c.fillStyle = '#4a4038'; c.fillRect(-10, 120, 250, 14);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), new THREE.MeshBasicMaterial({ map: tx })); bg.position.set(0, 1.5, -1.6);
    scene.add(bg, a.root);
    a.place(new THREE.Vector3(0.02, 0, 0), Math.PI);
    const col = (i: number, r: number, gg: number, b: number) => a.cube[i].set(r, gg, b);
    col(0, 0.75, 0.6, 0.44); col(1, 0.28, 0.25, 0.25); col(2, 0.7, 0.58, 0.44); col(3, 0.16, 0.13, 0.11); col(4, 0.55, 0.52, 0.52); col(5, 0.3, 0.24, 0.18);
    const cam = new THREE.PerspectiveCamera(36, 0.315 / 0.198, 0.05, 10);
    cam.position.set(0.05, 1.44, 0.98); cam.lookAt(0.02, 1.46, 0);
    a.look = cam;
    a.setPose('call', 0);
    // sRGB-encoded 8-bit target so the laptop shows it like any other video
    const rt = new THREE.WebGLRenderTarget(400, 252, { samples: 2, type: THREE.HalfFloatType });
    rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.repeat.y = -1; rt.texture.offset.y = 1; // glTF UVs run top-down, render targets do not
    this.call = { rt, scene, cam, a };
    return a;
  }
  endCall() {
    if (!this.call) return;
    this.call.scene.remove(this.call.a.root); this.call.rt.dispose(); this.call = null;
    for (const m of this.lv?.screens.get('scr_laptop') ?? []) { m.emissiveMap = null; m.emissiveIntensity = 0; m.needsUpdate = true; }
    this.apply('scr_laptop');
  }

  // ---------------------------------------------------------------- pictures
  static sidenote(title: string, body: string, foot = '', progress = -1): Draw {
    return (c, w, h) => {
      c.fillStyle = '#101317'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#7cc4ff'; c.font = `600 ${h * 0.055}px ${SANS}`; c.fillText('Sidenote', w * 0.07, h * 0.12);
      c.fillStyle = '#fff'; c.font = `600 ${h * 0.115}px ${SANS}`; wrap(c, title, w * 0.07, h * 0.34, w * 0.86, h * 0.13);
      c.fillStyle = '#b6bdc6'; c.font = `400 ${h * 0.068}px ${SANS}`; wrap(c, body, w * 0.07, h * 0.6, w * 0.86, h * 0.092);
      if (progress >= 0) { c.fillStyle = '#2a2f36'; c.fillRect(w * 0.07, h * 0.86, w * 0.86, 6); c.fillStyle = '#7cc4ff'; c.fillRect(w * 0.07, h * 0.86, w * 0.86 * progress, 6); }
      c.fillStyle = '#7d8590'; c.font = `400 ${h * 0.05}px ${SANS}`; c.fillText(foot, w * 0.07, h * 0.94);
    };
  }
  static lock: Draw = (c, w, h) => {
    c.fillStyle = '#07080a'; c.fillRect(0, 0, w, h); c.fillStyle = '#dfe3e8'; c.textAlign = 'center'; c.font = `400 ${h * 0.2}px ${SANS}`; c.fillText('Sidenote', w / 2, h * 0.52);
    c.fillStyle = '#7cc4ff'; c.beginPath(); c.arc(w / 2, h * 0.7, 6, 0, 7); c.fill();
  };

  /** Computer-aided dispatch: the call card is part of the story, so it is legible. */
  drawCad: Draw = (c, w, h, t) => {
    const s = this.cad;
    c.fillStyle = '#0b1016'; c.fillRect(0, 0, w, h); c.fillStyle = '#16202b'; c.fillRect(0, 0, w, 34);
    c.font = `600 17px ${SANS}`; c.fillStyle = '#c8d4e0'; c.fillText('MERRILL COUNTY 9-1-1   CONSOLE 3', 14, 23); c.textAlign = 'right'; c.fillText(s.clock ?? '01:34', w - 14, 23); c.textAlign = 'left';
    const L = 14, W = w * 0.62;
    c.fillStyle = '#111a23'; c.fillRect(L, 46, W - 20, h - 60);
    if (s.call) {
      c.fillStyle = s.call.live ? '#c23b2a' : '#2c4a3a'; c.fillRect(L, 46, W - 20, 30); c.fillStyle = '#fff'; c.font = `600 17px ${SANS}`; c.fillText(s.call.live ? '9-1-1  CONNECTED' : 'CLOSED', L + 10, 67);
      let y = 104;
      for (const [k, v, hot] of s.call.rows) {
        c.font = `500 14px ${SANS}`; c.fillStyle = '#6f8398'; c.fillText(k, L + 10, y); c.font = `500 ${hot ? 21 : 18}px ${MONO}`; c.fillStyle = hot ? '#ffd27a' : '#e4edf5'; c.fillText(v, L + 100, y); y += 28;
      }
      y += 8; c.fillStyle = '#6f8398'; c.font = `500 14px ${SANS}`; c.fillText('REMARKS', L + 10, y); y += 24; c.font = `500 17px ${MONO}`; c.fillStyle = '#e4edf5';
      for (const r of s.rows.slice(-7)) { wrap(c, r, L + 10, y, W - 50, 22); y += 24; }
      if (s.call.live && t % 1 < 0.5) c.fillRect(L + 10, y - 14, 10, 17);
    } else { c.fillStyle = '#4a5b6c'; c.font = `500 18px ${SANS}`; c.fillText('No active call', L + 12, 76); }
    const X = W + 6; c.fillStyle = '#111a23'; c.fillRect(X, 46, w - X - 14, h - 60); c.fillStyle = '#6f8398'; c.font = `500 14px ${SANS}`; c.fillText('UNITS', X + 10, 68);
    [['4-01', 'OFF'], ['4-07', 'AVAILABLE'], ['4-12', s.unit || 'AVAILABLE'], ['MED 2', 'QUARTERS'], ['ARD FD', 'PAGED OUT']].forEach(([a, b], i) => { c.font = `500 17px ${MONO}`; c.fillStyle = '#e4edf5'; c.fillText(a, X + 10, 98 + i * 27); c.fillStyle = b === 'EN ROUTE' ? '#ffb35c' : b === 'AVAILABLE' ? '#74c98d' : '#6f8398'; c.font = `500 13px ${SANS}`; c.fillText(i === 4 ? 'VOLUNTEER' : b, X + 92, 97 + i * 27); });
  };
  /** Road map with a pin that is, and always was, correct. */
  drawMap: Draw = (c, w, h, t) => {
    c.fillStyle = '#e8e6dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d4d0c1'; c.lineWidth = 1; for (let x = 0; x < w; x += 46) line(c, x, 0, x, h); for (let y = 0; y < h; y += 46) line(c, 0, y, w, y);
    c.strokeStyle = '#b8d0dd'; c.lineWidth = 12; c.beginPath(); c.moveTo(-10, h * 0.8); c.bezierCurveTo(w * 0.3, h * 0.6, w * 0.5, h, w + 10, h * 0.72); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 9; line(c, 0, h * 0.42, w, h * 0.42); line(c, w * 0.62, 0, w * 0.62, h); c.strokeStyle = '#e3b04c'; c.lineWidth = 6; line(c, 0, h * 0.42, w, h * 0.42);
    c.fillStyle = '#4b4a44'; c.font = `600 19px ${SANS}`; c.fillText('ARDITH', w * 0.64, h * 0.36); c.font = `500 14px ${SANS}`; c.fillText('HWY 30', 14, h * 0.4); c.fillText('RD 9', w * 0.63, h * 0.95); c.fillText('MERRILL  34 MI', 14, h * 0.52);
    if (this.cad.pin) { const [x, y] = this.cad.pin; const k = (t * 0.8) % 1; c.strokeStyle = `rgba(200,40,30,${1 - k})`; c.lineWidth = 3; c.beginPath(); c.arc(w * x, h * y, 8 + k * 34, 0, 7); c.stroke(); c.fillStyle = '#c8281e'; c.beginPath(); c.arc(w * x, h * y, 8, 0, 7); c.fill(); }
  };
  drawPhone: Draw = (c, w, h, t) => {
    c.fillStyle = '#0d1218'; c.fillRect(0, 0, w, h); const lit = this.cad.ring && t % 0.8 < 0.45;
    ['911-1', '911-2', '911-3', 'ADMIN', 'STATE', 'HOSP'].forEach((n, i) => { const x = 12 + (i % 3) * (w / 3 - 5), y = 14 + Math.floor(i / 3) * (h * 0.34), on = i === 1 && (lit || this.cad.line); c.fillStyle = on ? (this.cad.line ? '#2f8a50' : '#d8382a') : '#1b2632'; c.fillRect(x, y, w / 3 - 20, h * 0.29); c.fillStyle = on ? '#fff' : '#7d91a5'; c.font = `600 ${h * 0.085}px ${SANS}`; c.fillText(n, x + 10, y + h * 0.13); });
    const y0 = h * 0.84; c.strokeStyle = '#4fd18b'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x < w; x += 4) { const a = this.cad.line ? (this.cad.level ?? 0.5) : 0.02; c.lineTo(x, y0 + Math.sin(x * 0.7 + t * 40) * Math.sin(x * 0.13 + t * 7) * h * 0.11 * a); } c.stroke();
  };
  drawRadio: Draw = (c, w, h) => {
    c.fillStyle = '#0c0f12'; c.fillRect(0, 0, w, h);
    ['MCSO 1', 'MCSO 2', 'FIRE', 'EMS', 'STATE', 'PUBLIC WKS'].forEach((n, i) => { const x = 12 + (i % 2) * (w / 2 - 6), y = 12 + Math.floor(i / 2) * (h / 3 - 4); c.fillStyle = i === 0 ? '#21435c' : '#192129'; c.fillRect(x, y, w / 2 - 20, h / 3 - 14); c.fillStyle = '#d5e0ea'; c.font = `600 ${h * 0.075}px ${SANS}`; c.fillText(n, x + 12, y + h * 0.13); c.fillStyle = i === 0 ? '#7cc4ff' : '#506272'; c.font = `500 ${h * 0.05}px ${SANS}`; c.fillText(i === 0 ? 'SELECTED' : 'MONITOR', x + 12, y + h * 0.21); });
  };
}
export interface CadState { clock?: string; unit: string; rows: string[]; call: { live: boolean; rows: [string, string, boolean?][] } | null; caret: boolean; pin?: [number, number]; ring?: boolean; line?: boolean; level?: number }
const line = (c: CanvasRenderingContext2D, a: number, b: number, x: number, y: number) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); };
function wrap(c: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, lh: number) {
  let l = '';
  for (const k of s.split(' ')) { if (c.measureText(l + k).width > w && l) { c.fillText(l, x, y); y += lh; l = ''; } l += k + ' '; }
  c.fillText(l, x, y);
}
