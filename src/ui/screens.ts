import * as THREE from 'three';
import type { Level } from '../core/level';

const SANS = '"IBM Plex Sans", sans-serif', MONO = '"IBM Plex Mono", monospace';
type Draw = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
interface Scr { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; draw: Draw | null; every: number; next: number }

/** Monitors: small canvases drawn into emissive materials. */
export class Screens {
  private s = new Map<string, Scr>();
  private lv: Level | null = null;
  private t = 0;
  cad: CadState = { unit: '', rows: [], call: null, caret: true };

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
  clear() { for (const n of [...this.s.keys()]) this.show(n, null, this.s.get(n)!.cv.width, this.s.get(n)!.cv.height); }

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
  }

  // ---------------------------------------------------------------- pictures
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
    [['4-01', 'OFF'], ['4-07', 'AVAILABLE'], ['4-12', s.unit || 'AVAILABLE'], ['MED 2', 'QUARTERS'], ['ARD FD', 'STANDBY']].forEach(([a, b], i) => { c.font = `500 17px ${MONO}`; c.fillStyle = '#e4edf5'; c.fillText(a, X + 10, 98 + i * 27); c.fillStyle = b === 'EN ROUTE' ? '#ffb35c' : b === 'AVAILABLE' ? '#74c98d' : '#6f8398'; c.font = `500 13px ${SANS}`; c.fillText(b, X + 92, 97 + i * 27); });
  };
  /** Road map with a pin that is, and always was, correct. */
  drawMap: Draw = (c, w, h, t) => {
    c.fillStyle = '#e8e6dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d4d0c1'; c.lineWidth = 1; for (let x = 0; x < w; x += 46) line(c, x, 0, x, h); for (let y = 0; y < h; y += 46) line(c, 0, y, w, y);
    c.strokeStyle = '#b8d0dd'; c.lineWidth = 12; c.beginPath(); c.moveTo(-10, h * 0.8); c.bezierCurveTo(w * 0.3, h * 0.6, w * 0.5, h, w + 10, h * 0.72); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 9; line(c, 0, h * 0.42, w, h * 0.42); line(c, w * 0.62, 0, w * 0.62, h); c.strokeStyle = '#e3b04c'; c.lineWidth = 6; line(c, 0, h * 0.42, w, h * 0.42);
    c.fillStyle = '#4b4a44'; c.font = `600 19px ${SANS}`; c.fillText('ARDITH', w * 0.64, h * 0.36); c.font = `500 14px ${SANS}`; c.fillText('HWY 30', 14, h * 0.4); c.fillText('ROUTE 2', w * 0.63, h * 0.95); c.fillText('MERRILL  34 MI', 14, h * 0.52);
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
