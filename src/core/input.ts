/** Keyboard and mouse. Actions are bound to physical codes so layouts other than QWERTY still work. */
export type Action = 'fwd' | 'back' | 'left' | 'right' | 'use' | 'light' | 'glasses' | 'walk' | 'crouch' | 'hint' | 'pause' | 'hand' | 'reset';

const BIND: Record<string, Action> = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyE: 'use', KeyF: 'light', KeyG: 'glasses', ShiftLeft: 'walk', ShiftRight: 'walk', KeyC: 'crouch', ControlLeft: 'crouch', Tab: 'hint', Escape: 'pause', Space: 'hand', KeyR: 'reset',
};

export class Input {
  readonly down = new Set<Action>();
  private hit = new Set<Action>();
  dx = 0;
  dy = 0;
  mouseHeld = false;
  /** set by the UI: while false the game ignores everything */
  enabled = false;
  onLockLost: () => void = () => {};
  locked = false;
  /** last lock error, shown to the player rather than failing silently */
  lockError = '';

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      const a = BIND[e.code];
      if (!a || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (this.enabled && (e.code === 'Tab' || e.code.startsWith('Arrow') || e.code === 'ControlLeft' || e.code === 'Space')) e.preventDefault();
      if (!this.down.has(a)) this.hit.add(a);
      this.down.add(a);
    });
    addEventListener('keyup', (e) => {
      const a = BIND[e.code];
      if (a) this.down.delete(a);
    });
    addEventListener('blur', () => this.release());
    el.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !this.enabled) return;
      if (!this.locked) this.lock();
      else {
        this.hit.add('use');
        this.mouseHeld = true;
      }
    });
    addEventListener('mouseup', () => (this.mouseHeld = false));
    addEventListener('mousemove', (e) => {
      if (!this.locked || !this.enabled) return;
      // some browsers report a single huge delta right after locking
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.dx += e.movementX;
      this.dy += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === el;
      if (was && !this.locked) this.onLockLost();
    });
  }

  lock() {
    const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined;
    p?.catch?.((e: Error) => (this.lockError = e.message));
  }
  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  release() {
    this.down.clear();
    this.hit.clear();
    this.mouseHeld = false;
    this.dx = this.dy = 0;
  }
  pressed(a: Action) {
    return this.hit.has(a);
  }
  consume(a: Action) {
    return this.hit.delete(a);
  }
  /** Test hook used by the automated playthrough; harmless in production. */
  press(a: Action) {
    this.hit.add(a);
  }
  endFrame() {
    this.hit.clear();
    this.dx = this.dy = 0;
  }
}
