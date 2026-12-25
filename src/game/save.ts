/** Checkpoint storage in IndexedDB: a primary record, the one before it, and a checksum on each. */
export interface SaveData {
  v: 2; // 1 was the first story; its saves mean nothing here
  chapter: string;
  beat: number;
  at: number;
  label: string;
  flags: Record<string, any>;
  world: any;
}
interface Rec { id: string; sum: number; json: string }

const sum = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const valid = (d: any): d is SaveData => d && d.v === 2 && typeof d.chapter === 'string' && Number.isInteger(d.beat) && typeof d.flags === 'object' && typeof d.world === 'object';

export class SaveStore {
  private db: Promise<IDBDatabase | null>;
  private mem = new Map<string, Rec>();
  constructor() {
    this.db = new Promise((res) => {
      try {
        const r = indexedDB.open('inaudible', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'id' });
        r.onsuccess = () => res(r.result);
        r.onerror = r.onblocked = () => res(null);
      } catch { res(null); }
    });
  }
  private async tx<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
    const db = await this.db;
    if (!db) return undefined;
    return new Promise((res) => {
      try {
        const t = db.transaction('saves', mode), q = f(t.objectStore('saves'));
        t.oncomplete = () => res(q.result);
        t.onerror = t.onabort = () => res(undefined);
      } catch { res(undefined); }
    });
  }
  private async get(id: string): Promise<SaveData | null> {
    const r = ((await this.tx('readonly', (s) => s.get(id))) as Rec | undefined) ?? this.mem.get(id);
    if (!r || typeof r.json !== 'string' || sum(r.json) !== r.sum) return null;
    try {
      const d = JSON.parse(r.json);
      return valid(d) ? d : null;
    } catch { return null; }
  }
  private async put(id: string, d: SaveData) {
    const json = JSON.stringify(d), rec = { id, json, sum: sum(json) };
    this.mem.set(id, rec);
    await this.tx('readwrite', (s) => s.put(rec));
  }
  async write(d: SaveData) {
    const prev = await this.get('main');
    if (prev) await this.put('prev', prev);
    await this.put('main', d);
  }
  /** Latest good checkpoint; falls back to the previous one if the newest is damaged. */
  async read(): Promise<{ data: SaveData; recovered: boolean } | null> {
    const a = await this.get('main');
    if (a) return { data: a, recovered: false };
    const b = await this.get('prev');
    return b ? { data: b, recovered: true } : null;
  }
  async clear() {
    this.mem.delete('main'); this.mem.delete('prev');
    await this.tx('readwrite', (s) => s.delete('main'));
    await this.tx('readwrite', (s) => s.delete('prev'));
  }
  /** Things that outlive a playthrough: finished once, chapters reached. */
  async meta(patch?: Record<string, any>): Promise<Record<string, any>> {
    let m: Record<string, any> = {};
    const r = ((await this.tx('readonly', (s) => s.get('meta'))) as Rec | undefined) ?? this.mem.get('meta');
    try { if (r && sum(r.json) === r.sum) m = JSON.parse(r.json); } catch { /* start clean */ }
    if (patch) {
      m = { ...m, ...patch };
      const json = JSON.stringify(m), rec = { id: 'meta', json, sum: sum(json) };
      this.mem.set('meta', rec);
      await this.tx('readwrite', (s) => s.put(rec));
    }
    return m;
  }
}
