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
export const NAMES: Record<string, string> = {
  hn: '', h: 'Holly', st: 'Steph', da: 'Dale', ib: 'Marcus', co: 'Cody', wa: 'Caller', de: 'Caller', sn: 'Sidenote', lo: 'SPEAKER 2',
};
