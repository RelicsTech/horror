import * as THREE from 'three';
import { Chapter, D, dress, extras, failSoon, lift, watchStuck, wheel } from './common';
import { SayOpts, Stage } from './stage';
import { cab } from './cut';
import { STREET } from './otherend';
import { Vehicle } from '../drive/vehicle';

/** Laura and Tom on the bench seat beside her. */
async function aboard(s: Stage) {
  const d = wheel(s), l = await s.actor('denise'), t = await s.actor('dale'); d.riders.length = 0; d.board(l, 'mid'); d.board(t, 'right');
  l.feel({ worry: 0.8 }); t.feel({ worry: 0.6, press: 0.3 }); return { l, t };
}
const HOSPITAL_SIDE = 105;

/** Roy, following. He drives the same road with the same physics until the bridge, where he does not slow down. */
class Pursuer {
  readonly v: Vehicle;
  gone = false; done = false;
  private t = 0; private from = new THREE.Vector3(); private y0 = 0;
  constructor(private s: Stage, start: number) {
    const d = wheel(s), R = d.country.road, truck = d.other('roy', 'sedan'); truck.lights(true, 0);
    this.v = new Vehicle(R, d.country.solids, { base: 2.9 });
    const p = R.at(start, -1.4); this.v.place(p.x, p.z, R.yaw(start, false)); d.tail = { v: this.v, t: truck };
    s.every((dt) => this.tick(dt));
  }
  get s0() { return wheel(this.s).country.road.near(this.v.x, this.v.z).s; }
  private tick(dt: number) {
    const d = wheel(this.s), R = d.country.road, v = this.v, T = d.tail?.t ?? d.other('roy', 'sedan'), G = d.country.gap; if (this.done) return;
    if (this.gone) {
      // off the ice, through the board that was never a rail, and down
      this.t += dt; const t = this.t, side = R.at(G.s, G.off + 2.6), k = Math.min(1, t / 0.8), out = this.from.clone().lerp(side, k); const past = Math.max(0, t - 0.55);
      out.addScaledVector(new THREE.Vector3(v.vx, 0, v.vz).normalize(), past * 3.2); out.y = this.from.y + 0.1 - 4.9 * past * past * 1.0; const floor = this.from.y - 4.05; if (out.y < floor) out.y = floor;
      T.root.position.copy(out); T.root.rotation.set(-Math.min(0.75, past * 0.9), this.y0 + k * 0.55, Math.min(0.5, past * 0.5), 'YXZ'); T.root.updateMatrixWorld(true); v.x = out.x; v.z = out.z;
      if (t > 0.45 && G.board.visible) { G.board.visible = false; void this.s.sfx('sledge_break', out, 1.2); this.s.tag('RAIL', out.clone(), 2.2, 'rail'); }
      if (t > 1.7) { this.done = true; T.lights(false, 0); void this.s.sfx('ice_crack', out, 1.4); void this.s.sfx('plate_drop', out, 1); this.s.tag('ice breaking', out.clone(), 3, 'ice'); }
      return;
    }
    const at = this.s0, mine = d.s, gap = at - mine, over = mine < R.bridge - 16;
    const a = R.at(at - (7 + v.speed * 0.7), -0.9), want = Math.atan2(-(a.x - v.x), -(a.z - v.z)), e = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
    // he keeps coming, but he waits for the road to be hers before he takes the bridge
    const hold = !over && at < R.bridge + 60 ? Math.min(gap - 16, 0) * 0.5 : (gap - THREE.MathUtils.lerp(6, 15, Math.min(1, Math.abs(d.speed) / 8))) * 0.32, target = over ? 19 : THREE.MathUtils.clamp(Math.abs(d.speed) + hold, 0, 21);
    v.update(dt, { gas: v.speed < target ? 1 : 0, brake: v.speed > target + 2 ? 0.7 : 0, steer: Math.max(-1, Math.min(1, e * 4)), hand: false }); T.pose(v, dt); T.lights(true, v.braking);
    if (over && at < G.s + 9) { this.gone = true; this.from.copy(T.root.position); this.y0 = v.yaw; }
  }
}

export const creek: Chapter = {
  id: 'brg', title: 'Mill Creek', sub: '10:52 p.m.',
  async setup(s) {
    const g = s.g, d = wheel(s), x = extras(s);
    dress(s, { tod: 'blizzard', lamps: { living: 0.25, den: 1 } }); x.plate.visible = false; for (const o of x.covered) o.visible = false;
    Object.assign(g.names, { r: 'Roy', t: 'Tom', l: 'Laura' }); d.country.gap.board.visible = true;
    // the truck is somewhere on the street; from a fresh start, where the last chapter would have left it
    const n = d.country.road.near(d.car.x, d.car.z), facing = d.car.fx < -0.4; if (!d.on || Math.abs(n.off) > 5 || !facing || Math.abs(d.car.x - STREET.x) > 16) { d.stop(); d.placeOn(d.country.road.near(STREET.x, STREET.z).s, false); }
    if (!d.on) void d.enter(true);
  },
  beats: [
    {
      id: 'chase', label: 'Mill Creek',
      async run(s) {
        const g = s.g, d = wheel(s), R = d.country.road, r = cab(s); extras(s); g.ui.hud(true); if (!d.on) await s.hold(d.enter(true)); watchStuck(s);
        d.country.gap.board.visible = true; d.lights = true; d.mayExit = 'No. Drive.';
        const { l, t } = await aboard(s), L: SayOpts = { actor: l }, T: SayOpts = { actor: t }, ACROSS = R.at(R.bridge - HOSPITAL_SIDE, 0).setY(1.2);
        s.go(s.fade(0, 0.8)); void g.amb.score('hunt', 0.55, 3);
        s.task('Drive. Get across Mill Creek.', 'West, out of town, toward the highway', ACROSS);
        await s.until(() => d.s < R.town0 + 60);
        s.go((async () => {
          await s.lines(['j.brg.01', r], 'e.brg.01', ['j.brg.02', r], 'e.brg.02', ['j.brg.03', r]);
        })());
        await s.until(() => d.s < R.town0 - 20);
        const roy = new Pursuer(s, Math.min(d.s + 95, R.town1));
        // too slow is the only way to lose this
        let near = 0; s.every((dt) => { const c = !roy.gone && Math.hypot(roy.v.x - d.car.x, roy.v.z - d.car.z) < 7.5 && Math.abs(d.speed) < 3; near = c ? near + dt : Math.max(0, near - dt); if (near > (g.settings.easyLook ? 9 : 4) && near < 90) { near = 99; s.go(s.fade(1, 0.3)); s.go(failSoon(s, 'He pulled up beside the truck. Keep it moving.')); } });
        await s.wait(5);
        await s.until(() => d.s < R.bridge + 400);
        await s.lines(['l.brg.01', L], ['t.brg.01', { ...T, gap: 1 }], ['l.brg.02', L]);
        await s.until(() => d.s < R.bridge + 130);
        s.task('Slow down before the bridge', 'S to brake, before the ice and not on it', ACROSS);
        s.go((async () => { await s.say('l.brg.03', L); await s.say('e.brg.03'); await s.lines(['t.brg.02', T], ['l.brg.04', L]); })());
        await s.until(() => d.s < R.bridge - 16);
        s.task('Keep going', 'Off the bridge', ACROSS);
        await s.until(() => roy.gone);
        void g.amb.score(null, 0, 1.2);
        s.task('Stop the truck', 'S to brake', null);
        await s.until(() => roy.done); await s.until(() => Math.abs(d.speed) < 1 || d.s < R.bridge - 80);
        d.held = true; s.task(null); await s.until(() => Math.abs(d.speed) < 0.6);
        await s.wait(1.4);
        await s.say('e.brg.04', { gap: 1.6 });
        d.tail = null; d.truck.mirror(null); g.flags.royDown = true;
      },
    },
    {
      id: 'ben', label: 'Mill Creek, the far side',
      async run(s) {
        const g = s.g, d = wheel(s), R = d.country.road; extras(s); g.ui.hud(true); lift(s); if (!d.on) await s.hold(d.enter(true)); d.held = false;
        d.country.gap.board.visible = false; d.mayExit = 'He is coming to us.'; const { l, t } = await aboard(s);
        const at = Math.max(24, d.s - 34), p = R.at(at, 1.5), car = d.park('ben', 'sheriff', p.x, p.z, R.yaw(at, true), true); s.every(() => car.lights(true, 0, true));
        // two cars nose to nose: each lights the people between them
        const lamp = g.engine.lamp2, f = new THREE.Vector3(0, 0, -1).applyQuaternion(car.root.getWorldQuaternion(new THREE.Quaternion()));
        lamp.color.set('#ffe9c4'); lamp.distance = 34; lamp.intensity = 60; lamp.visible = true; lamp.position.copy(car.root.position).addScaledVector(f, 2.6).add(new THREE.Vector3(0, 0.8, 0)); lamp.target.position.copy(lamp.position).addScaledVector(f, 10); lamp.target.updateMatrixWorld();
        d.lights = d.leaveOn = true; s.tag('siren, close', car.root, 3);
        const b = await s.actor('marcus'); const q = R.at(at + 5, 0.2); b.place(q.setY(R.height(q.x, q.z)), R.yaw(at, true)); b.look = g.player.cam; b.feel({ worry: 0.6 });
        await s.wait(1.6);
        d.mayExit = true; s.task('Get out', 'E. It is over.', null);
        d.onExit = () => { for (const [a, k] of [[l, 1.4], [t, 2.1]] as const) { d.unboard(a); const w = d.doorAt(1).clone().addScaledVector(new THREE.Vector3(d.car.fx, 0, d.car.fz), k - 1); a.place(w.setY(R.height(w.x, w.z)), d.car.yaw); a.setPose('stand', 0); a.solid = false; } };
        await s.until(() => !d.on); d.mayEnter = 'Not yet.';
        s.task('Go to the deputy', 'With Laura and Tom', b.bones.head);
        const mid = (o: number) => { const w = R.at(at + 7.4, o); return w.setY(R.height(w.x, w.z)); };
        s.go(s.hold(l.walk([mid(-0.6)], 1.2)).then(() => { l.look = b.root; l.face2(b.pos); })); s.go(s.hold(t.walk([mid(-1.7)], 1.1)).then(() => { t.face2(b.pos); }));
        await s.until(() => s.near(b.pos, 4.4)); s.task(null);
        g.player.canMove = false; await s.lookAt(b.headPos(), 0.7); g.player.canLook = true; g.player.lookLimit = [g.player.yaw, 1.2, -0.6, 0.5];
        await s.until(() => l.pos.distanceTo(b.pos) < 3.6);
        b.look = l.bones.head; g.names.b = 'Deputy';
        await s.say('b.brg.01', { actor: b, gap: 1.6 }); g.names.b = 'Ben';
        l.look = b.bones.head; l.feel({ sad: 0.4, worry: 0.3 });
        await s.say('l.brg.05', { actor: l, gap: 1.8 });
        await s.fade(1, 2.2);
        lamp.intensity = 0; lamp.distance = 14; lamp.color.set('#ffcf8a'); d.leaveOn = false;
        d.clear(); d.stop();
      },
    },
  ],
};
export { D };
