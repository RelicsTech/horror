import raw from '../../content/script.txt?raw';

export interface Line {
  id: string;
  who: string;
  text: string;
}
/** The same file that drives voice production drives subtitles, so the two cannot drift apart. */
export const SCRIPT: Record<string, Line> = {};
for (const l of raw.split('\n')) {
  if (!l.includes('|') || l.startsWith('#')) continue;
  const [id, text] = l.split('|').map((x) => x.trim());
  SCRIPT[id] = { id, who: id.split('.')[0], text };
}
/** Nobody has a name until the player has been given it: the glasses number strangers, and the chapters fill these in. */
export const NAMES: Record<string, string> = {
  e: 'Erin', j: 'Jess', r: 'SPEAKER 1', t: 'SPEAKER 2', l: 'CALLER', b: 'DEPUTY',
};
