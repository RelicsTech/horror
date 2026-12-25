/** Player settings. Small, synchronous, and independent of save games. */
export interface Settings {
  master: number; voice: number; sfx: number; amb: number; music: number;
  sensitivity: number; invertY: boolean; fov: number; brightness: number;
  quality: 'low' | 'medium' | 'high'; resolution: number; shadows: boolean; grain: boolean; fpsCap: number;
  subtitles: boolean; captionSize: number; captionBg: boolean; clearDialogue: boolean;
  bob: boolean; tinnitus: boolean; holdToggle: boolean; easyLook: boolean; dyslexic: boolean;
  /** the mark that points at the current goal */
  guide: 'off' | 'auto' | 'always';
}
export const DEFAULTS: Settings = {
  master: 0.9, voice: 1, sfx: 0.9, amb: 0.85, music: 0.8,
  sensitivity: 1, invertY: false, fov: 68, brightness: 1,
  quality: 'high', resolution: 0.7, shadows: true, grain: true, fpsCap: 0,
  subtitles: true, captionSize: 1, captionBg: true, clearDialogue: false,
  bob: true, tinnitus: true, holdToggle: false, easyLook: false, dyslexic: false,
  guide: 'auto',
};
const KEY = 'inaudible.settings.v1';

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const out: any = { ...DEFAULTS };
    // accept only known keys of the right type, so a damaged entry can't break start-up
    for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) if (typeof raw[k] === typeof DEFAULTS[k] && raw[k] === raw[k]) out[k] = raw[k];
    if (!['low', 'medium', 'high'].includes(out.quality)) out.quality = DEFAULTS.quality;
    if (!['off', 'auto', 'always'].includes(out.guide)) out.guide = DEFAULTS.guide;
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: settings last for this visit */ }
}
