/* A player. Finds its way with A* over the real collision mesh, walks with the game's own controls, faces things and
   presses Use. It never teleports: if it cannot get somewhere, neither can a person, and that is reported. */
(() => {
  const V = (x, y, z = 0) => ({ x, y: z, z: -y }), R = 0.24, C = 0.2;
  // Where nothing is waiting to be used, it knows only what the game tells the player: the goal line and the mark that
  // points at it. If those are missing or wrong it gets lost, as a person would.
  const B = (window.BOT = { log: [], beat: '', t: 0, pick: 0, note(m) { const s = `[${B.t.toFixed(0)}s ${B.beat}] ${m}`; B.log.push(s); console.info('BOT ' + s); } });
  const inp = () => G.input, pl = () => G.player;
  let mc = new MessageChannel(), res = null; mc.port1.onmessage = () => res && res(); const yieldTask = () => new Promise((r) => { res = r; mc.port2.postMessage(0); });
  const v3 = (x, y, z) => pl().pos.clone().set(x, y, z);
  function floor(x, y, z) { const r = new Ray_(); r.origin.set(x, y + 0.9, z); r.direction.set(0, -1, 0); const h = G.level.bvh.raycastFirst(r, 2); if (h && h.distance < 1.5) return h.point.y; if (G.drive && y > -6 && G.level.zoneAt(v3(x, y + 0.5, z)) === 'ext') { const g = G.drive.country.road.height(x, z); return Math.abs(g - y) < 1.2 ? g : null; } return null; }
  let Ray_ = null, Box_ = null, Line_ = null;
  function blocked(x, y, z, tall) {
    const s = new Line_(v3(x, y + R + 0.24, z), v3(x, y + tall - R, z)), b = new Box_().setFromPoints([s.start, s.end]).expandByScalar(R); let hit = false; const a = v3(0, 0, 0), c = v3(0, 0, 0);
    G.level.bvh.shapecast({ intersectsBounds: (q) => q.intersectsBox(b), intersectsTriangle: (t) => { if (t.closestPointToSegment(s, a, c) < R - 0.035) { hit = true; return true; } return false; } });
    if (hit) return true;
    if (G.drive && y > -1.5 && G.level.zoneAt(v3(x, y + 0.5, z)) === 'ext') { const q = { x, z }; G.drive.country.solids.push(q, 0.26, undefined, (k) => !!k.low); if (Math.hypot(q.x - x, q.z - z) > 0.03) return true; }
    for (const [n, k] of pl().blockers) { if (!k.on || y > k.max.y || y + tall < k.min.y) continue; const d = G.doors.all.get(n); if (d && !d.locked) continue; const cx = Math.min(Math.max(x, k.min.x), k.max.x), cz = Math.min(Math.max(z, k.min.z), k.max.z); if (Math.hypot(x - cx, z - cz) < R - 0.02) return true; }
    return false;
  }
  const cache = new Map(); let cacheKey = '';
  function cell(ix, iz, y) {
    const k = ix + ',' + iz + ',' + Math.round(y * 2.5); if (cache.has(k)) return cache.get(k);
    const x = ix * C, z = iz * C, f = floor(x, y, z), low = G.player.canCrouch && f !== null && f < -0.4; let o = null;
    if (f !== null && Math.abs(f - y) < 0.45) o = !blocked(x, f, z, 1.7) ? f : low && !blocked(x, f, z, 0.96) ? f : null;
    cache.set(k, o); return o;
  }
  function path(goal, max = 60000) {
    const p = pl().pos, ck = [...pl().blockers].map(([n, b]) => n + (b.on ? 1 : 0) + (G.doors.all.get(n)?.locked ? 'L' : '')).join() + G.level.def.name; if (ck !== cacheKey) { cache.clear(); cacheKey = ck; }
    const s = [Math.round(p.x / C), Math.round(p.z / C), p.y], K = (a) => a[0] + ',' + a[1] + ',' + Math.round(a[2] * 2.5), open = [[0, s]], g = new Map([[K(s), 0]]), from = new Map(), nodes = new Map([[K(s), s]]); let n = 0;
    while (open.length && n++ < max) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i; const [, c] = open.splice(bi, 1)[0], kc = K(c);
      if (c.done) continue; c.done = 1;
      if (goal.ok(c[0] * C, c[2], c[1] * C)) { const out = [c]; let k = kc; while (from.has(k)) { k = from.get(k); out.unshift(nodes.get(k)); } return out.map((q) => v3(q[0] * C, q[2], q[1] * C)); }
      for (let dx = -1; dx < 2; dx++) for (let dz = -1; dz < 2; dz++) {
        if (!dx && !dz) continue; const f = cell(c[0] + dx, c[1] + dz, c[2]); if (f === null) continue; if (dx && dz && (cell(c[0] + dx, c[1], c[2]) === null || cell(c[0], c[1] + dz, c[2]) === null)) continue;
        const q = [c[0] + dx, c[1] + dz, f], kq = K(q), w = g.get(kc) + Math.hypot(dx, dz) * C; if (w < (g.get(kq) ?? 1e9) - 1e-6) { g.set(kq, w); from.set(kq, kc); nodes.set(kq, q); open.push([w + goal.h(q[0] * C, q[2], q[1] * C), q]); }
      }
    }
    return null;
  }
  B.path = path;
  /** Everywhere she can stand, starting from where she is. */
  B.flood = () => { const p = pl().pos, q = [[Math.round(p.x / C), Math.round(p.z / C), p.y]], seen = new Map(); cache.clear(); while (q.length) { const c = q.pop(), k = c[0] + ',' + c[1] + ',' + Math.round(c[2] * 2.5); if (seen.has(k)) continue; seen.set(k, [c[0] * C, -c[1] * C, c[2]]); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = cell(c[0] + dx, c[1] + dz, c[2]); if (f !== null && Math.abs(c[0] * C) < 16 && Math.abs(c[1] * C) < 20) q.push([c[0] + dx, c[1] + dz, f]); } } return [...seen.values()]; };
  B.init = () => { const T = window.__T; Ray_ = T.Ray; Box_ = T.Box3; Line_ = T.Line3; };
  function near(t, reach, r0 = 0.18) { return { ok: (x, y, z) => { const e = y < -0.4 && x > 2.95 && x < 8.6 && -z > 2.6 && -z < 5.7 ? 0.86 : 1.6, ey = y + e, d = Math.hypot(t.x - x, t.y - ey, t.z - z); if (d > reach) return false; const r = new Ray_(); r.origin.set(x, ey, z); r.direction.set(t.x - x, t.y - ey, t.z - z).normalize(); const h = G.level.bvh.raycastFirst(r, 2); return !h || h.distance > d - r0 - 0.27; }, h: (x, y, z) => Math.max(0, Math.hypot(t.x - x, t.z - z) - reach) + Math.abs(t.y - y - 1) * 0.6 }; }
  const spot = (t, d = 0.3) => ({ ok: (x, y, z) => Math.hypot(t.x - x, t.z - z) < d && Math.abs(t.y - y) < 0.6, h: (x, y, z) => Math.hypot(t.x - x, t.z - z) + Math.abs(t.y - y) * 0.6 });
  function face(t, dt) { const c = G.engine.camera.position, dx = t.x - c.x, dy = t.y - c.y, dz = t.z - c.z, y = Math.atan2(-dx, -dz), p = Math.atan2(dy, Math.hypot(dx, dz)); let d = ((y - pl().yaw + Math.PI) % 6.2831853 + 6.2831853) % 6.2831853 - Math.PI; if (pl().canLook) { const m = 4 * dt; pl().yaw += Math.max(-m, Math.min(m, d)); pl().pitch += Math.max(-m, Math.min(m, p - pl().pitch)); } return Math.abs(d) < 0.05 && Math.abs(p - pl().pitch) < 0.05; }
  let route = null, rkey = '', idx = 0, stuck = 0, last = null, bad = new Map();
  const stop = () => { inp().down.delete('fwd'); };
  function follow(key, goal, dt) { // true when there
    if (rkey !== key || !route) { route = path(goal); rkey = key; idx = 0; stuck = 0; if (!route) { if (!bad.has(key)) { bad.set(key, B.t); B.note('UNREACHABLE ' + key + ' from ' + pl().pos.toArray().map((x) => x.toFixed(2)).join(' ')); } stop(); return null; } }
    if (idx >= route.length) { stop(); return true; }
    const p = pl().pos; while (idx < route.length && Math.hypot(route[idx].x - p.x, route[idx].z - p.z) < 0.16) idx++; if (idx >= route.length) { stop(); return true; }
    const n = route[idx];
    for (const [id, d] of G.doors.all) { const b = pl().blockers.get(id); if (!b || !b.on || d.locked || p.y > b.max.y || p.y + 1.7 < b.min.y) continue; const ahead = route.slice(idx, idx + 5).some((q) => q.x > b.min.x - 0.25 && q.x < b.max.x + 0.25 && q.z > b.min.z - 0.25 && q.z < b.max.z + 0.25); if (ahead && Math.hypot(d.center.x - p.x, d.center.z - p.z) < 1.25) { stop(); const u = G.use.items.get(id); if (!u?.enabled) return null; if (face(G.use.where(u, v3(0, 0, 0)), dt) || G.use.current?.id === id) { if (G.use.current?.id === id) inp().press('use'); else { stuck += dt; if (stuck > 2) { stuck = 0; B.note('door prompt never appeared ' + id + ' cur ' + G.use.current?.id); rkey = ''; } } } return false; } }
    const y = Math.atan2(-(n.x - p.x), -(n.z - p.z)); let d = ((y - pl().yaw + Math.PI) % 6.2831853 + 6.2831853) % 6.2831853 - Math.PI; pl().yaw += Math.max(-6 * dt, Math.min(6 * dt, d)); pl().pitch *= 0.9; if (Math.abs(d) < 0.6) inp().down.add('fwd'); else stop();
    if (last && Math.hypot(last.x - p.x, last.z - p.z) < 0.004) stuck += dt; else stuck = Math.max(0, stuck - dt); last = p.clone(); if (stuck > 1.6) { stuck = 0; B.note('stuck at ' + p.toArray().map((x) => x.toFixed(2)).join(' ') + ' for ' + key); route = null; rkey = ''; }
    return false;
  }
  function ui() { // paper, tablet, phone, choices: true while one is up
    const c = document.querySelector('.choice'); if (c) { if (!c._t) c._t = B.t; if (B.t - c._t > 1.2) { const b = [...c.querySelectorAll('button')]; const k = b.map((x) => x.textContent).join(), t = (B.tries[k] = (B.tries[k] ?? -1) + 1), want = b[(Math.min(B.pick, b.length - 1) + t) % b.length]; B.note('choose: ' + want.textContent); c._t = 1e9; want.click(); } return true; }
    const el = document.querySelector('.screen.on:not(.title), .screen.doc, .screen.tab, .screen.phone, .screen.credits'); if (!el) return false; const now = performance.now(); if (!el._t) { el._t = now; B.note('reading ' + el.className + ': ' + el.textContent.trim().replace(/\s+/g, ' ').slice(0, 70)); }
    if (now - el._t < 750 || el._d > now) return true; el._d = now + 1500; const l = el.querySelector('.log'); if (l) { l.scrollTop = 1e6; l.dispatchEvent(new Event('scroll')); }
    const o = el.querySelectorAll('.opts button'); if (o.length) { const b = o[Math.min(B.pick, o.length - 1)]; B.note('reply: ' + b.textContent); b.click(); } else dispatchEvent(new KeyboardEvent('keydown', { code: el.className.includes('credits') ? 'Escape' : 'KeyE', key: 'e' })); return true;
  }
  /** Behind the wheel, with the keys a person has: on or off, nothing in between. */
  function drive() {
    const d = G.drive, c = d.car, R = d.country.road, k = inp().down, task = document.querySelector('.task.on')?.textContent ?? '', set = (n, on) => (on ? k.add(n) : k.delete(n)), v = c.speed;
    set('hand', false); if (d.held || pl().fixedEye === null) { for (const n of ['fwd', 'back', 'left', 'right']) set(n, false); return; }
    B.max = Math.max(B.max ?? 0, d.mph); if (c.slip > 0.6) B.slid = (B.slid ?? 0) + 1 / 30; const n = R.near(c.x, c.z); if (Math.abs(n.off) > 3.6 && !(c.x > -70 && c.x < 80) && B.t - (B.offAt ?? -9) > 6) { B.offAt = B.t; B.note('OFF THE ROAD by ' + n.off.toFixed(1) + ' at ' + n.s.toFixed(0)); }
    const g = G.guide.target(v3(0, 0, 0)), halt = /Stop the truck|^Get out|Go round/.test(task) || (!g && !/Drive/.test(task));
    if (!g || halt || (dist0(g) < 7 && !/Drive\. Get/.test(task))) { set('fwd', false); set('back', v > 0.7); set('left', false); set('right', false); if ((/^Get out|Go round/.test(task) || (g && !halt)) && Math.abs(v) < 1 && d.mayExit === true) inp().press('use'); return; }
    const dist = Math.hypot(g.x - c.x, g.z - c.z), near = dist < 42; let a = g, want = Math.min(o_speed(), Math.sqrt(2 * 2.2 * Math.max(0, dist - 5)));
    if (!near) { const gs = R.near(g.x, g.z).s, dir = Math.sign(gs - n.s), east = dir > 0; a = R.at(n.s + dir * (8 + Math.abs(v) * 0.8), east ? 1.3 : -1.3); const to = (R.bridge - n.s) * dir; if (to > -14 && to < 70) want = Math.min(want, B.sab === 'chase' ? 0 : 8.5); }
    if (B.sab === 'chase' && B.beat === 'chase' && n.s < R.bridge + 330) want = 0;
    let e = Math.atan2(-(a.x - c.x), -(a.z - c.z)) - c.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    // facing the wrong way: back round, like anybody
    if (Math.abs(e) > 1.9 && !B.rev) B.rev = B.t; if (B.rev && (Math.abs(e) < 1.1 || B.t - B.rev > 5)) B.rev = Math.abs(e) < 1.1 ? 0 : B.t; const back = B.rev && B.t - B.rev < 2.6;
    if (back) { set('back', true); set('fwd', false); set('left', e < 0); set('right', e > 0); return; }
    const lead = e - c.yawRate * 0.25; set('left', lead > 0.045); set('right', lead < -0.045); set('fwd', v < want - 0.3); set('back', v > want + 1.2 && v > 0.7);
    if (dist < 13 && Math.abs(v) < 1 && d.mayExit === true) inp().press('use');
    if (d.wantsHelp) { B.note('STUCK IN THE TRUCK at ' + n.s.toFixed(0) + ' off ' + n.off.toFixed(1) + ' x ' + c.x.toFixed(1) + ' z ' + c.z.toFixed(1) + ' yaw ' + c.yaw.toFixed(2) + ' goal ' + g.x.toFixed(0) + ' ' + g.z.toFixed(0) + ' keys ' + [...k].join() + ' "' + task.slice(0, 30) + '"'); inp().press('reset'); }
    if (G.guide.shown) B.marked = (B.marked ?? 0) + 1 / 30;
  }
  const dist0 = (g) => (g ? Math.hypot(g.x - G.drive.car.x, g.z - G.drive.car.z) : 99);
  const o_speed = () => B.speed ?? 15;
  let lastItem = '', since = 0, prog = '';
  /** Free to walk, nobody talking, and nothing on screen says what to do. */
  function goalWatch(dt) {
    const quiet = pl().canMove && G.engine.post.u.uFade.value < 0.5 && !document.querySelector('.subs p, .cap.say:not(.out)'), told = document.querySelector('.task.on') && !document.querySelector('.nohud');
    B.lost = quiet && !told ? (B.lost ?? 0) + dt : quiet || told ? 0 : B.lost ?? 0; if (B.lost > 6) { B.lost = -1e9; B.note('NO GOAL ON SCREEN for 6 s'); } if (told && B.lost < 0) B.lost = 0;
    if (G.guide.shown) B.marked = (B.marked ?? 0) + dt;
  }
  function think(dt) {
    if (ui()) { stop(); return; }
    goalWatch(dt);
    if (pl().canMove && !B.free) { const q = pl().pos; cache.clear(); if (cell(Math.round(q.x / C), Math.round(q.z / C), q.y) === null && blocked(q.x, q.y, q.z, G.player.forceCrouch ? 0.96 : 1.7)) B.note('LET GO INSIDE SOMETHING at ' + q.toArray().map((x) => x.toFixed(2)).join(' ')); } B.free = pl().canMove;
    if (G.drive?.on) { drive(); return; } for (const k of ['back', 'left', 'right', 'hand']) inp().down.delete(k);
    // LOSE=beat : get it wrong on purpose, once
    if (B.sab === B.beat) { stop(); if (B.beat === 'vault') { const h = G.actors.all.get('lowell'); if (h?.root.visible && pl().canMove) { if (!G.engine.torchOn) inp().press('light'); if (follow('sab' + Math.floor(B.t / 3), spot(h.pos, 1.6), dt)) face(h.pos.clone().setY(h.pos.y + 1.5), dt); return; } } else if (B.beat !== 'laura' || G.use.items.size && [...G.use.items.keys()].filter((q) => /^scr/.test(q)).length === 2) return; }
    const beat = B.beat, p = pl(), task = document.querySelector('.task.on')?.textContent ?? ''; inp().down.delete('use');
    const items = [...G.use.items.values()].filter((u) => u.enabled && (!u.minor) && !G.doors.all.has(u.id) && (u.id !== 'truck' || /(in|to) the truck/i.test(task)));
    const it = items.find((u) => !(bad.get(u.id) > B.t - 25));
    if (it) {
      const w = G.use.where(it, v3(0, 0, 0)); if (lastItem !== it.id) { lastItem = it.id; since = B.t; B.note('going for ' + it.id + ' "' + it.verb + ' ' + it.label + '"'); }
      if (p.canMove) { const r = follow(it.id, near(w, Math.max(0.5, (it.reach ?? 1.9) + it.r - 0.45), it.r), dt); if (r === null) return; if (!r) return; }
      face(w, dt); if (G.use.current?.id === it.id) { if (it.hold) inp().down.add('use'); else { inp().press('use'); since = B.t; } } else if (G.use.current && G.use.current.id !== it.id && B.t - since > 30) { B.note('prompt is on ' + G.use.current.id + ' not ' + it.id); since = B.t; }
      if (B.t - since > 45) { since = B.t; B.note('cannot use ' + it.id + ' dist ' + w.distanceTo(p.head).toFixed(2) + ' cur ' + G.use.current?.id); bad.set(it.id, B.t); rkey = ''; } return;
    }
    if (!p.canMove) { stop(); const q = p.canLook && G.guide.target(v3(0, 0, 0)); if (q) face(q, dt); return; }
    const g = G.guide.target(v3(0, 0, 0)); if (!g) { stop(); return; }
    const key = 'goal' + beat + [g.x, g.y, g.z].map((x) => Math.round(x)).join();
    if (!B.reach[key]) { const at = (r) => ({ ok: (x, y, z) => Math.hypot(g.x - x, g.z - z) < r && Math.abs(g.y - y - 0.9) < 1.6, h: (x, y, z) => Math.max(0, Math.hypot(g.x - x, g.z - z) - r) + Math.abs(g.y - y - 1) * 0.6 }); let r = 0.45, w = path(at(r)); if (!w) w = path(at((r = 1.4))); B.reach[key] = at(r); B.note('goal "' + task.slice(0, 50) + '"' + (w ? '' : ' UNREACHABLE'));
      const n = G.guide.route(g).next; if (w && n.distanceTo(g) > 0.1 && Math.min(...w.map((q) => Math.hypot(q.x - n.x, q.z - n.z))) > 0.9) B.note('MARK OFF THE PATH at ' + n.toArray().map((x) => x.toFixed(1)).join(' ')); }
    if (follow(key, B.reach[key], dt)) face(g, dt);
  }
  B.start = async (o) => {
    B.pick = o.pick ?? 0; Ray_ = G.level.bvh.geometry.boundingBox ? null : null; const T = window.__T; Ray_ = T.Ray; Box_ = T.Box3; Line_ = T.Line3; inp().lock = () => {}; const E = G.engine; E.running = false; G.ui.pause = () => {}; let n = 0, stall = 0, sig = '';
    const wr = G.saves.write.bind(G.saves); G.saves.write = async (d) => { await wr(d); console.info('BOTSAVE ' + JSON.stringify(d)); B.beat = ['', '', ''][0] + (B.names[d.chapter]?.[d.beat] ?? d.beat); rkey = ''; stall = B.t; B.note('=== ' + d.chapter + ' / ' + B.beat + ' (' + d.label + ')'); if (o.until === d.chapter + ':' + d.beat) B.done = 'reached'; };
    const ff = DIR.onFinished; DIR.onFinished = () => { B.done = 'finished'; };
    if (o.save) { B.beat = B.names[o.save.chapter]?.[o.save.beat] ?? 'x'; B.note('=== restored ' + o.chapter + ' / ' + B.beat); }
    B.sab = o.sab; B.speed = o.speed; const rt = G.retry; G.retry = () => { B.note('LOST the scene'); B.sab = null; rt(); };
    G.ui.closeAll(); void DIR.play(o.save ? { save: o.save } : { chapter: o.chapter }); const t0 = performance.now(), dt = 1 / 30;
    while (!B.done && performance.now() - t0 < (o.ms ?? 55000)) {
      
      if (!B.beat || document.querySelector('.card.on') || (B.cardAt = B.cardAt ?? 0) > performance.now()) { await new Promise((r) => setTimeout(r, 60)); continue; }
      if (!G.paused && G.playing) { B.t += dt; try { think(dt); } catch (e) { B.note('BOT ERROR ' + e.stack); break; } E.time += dt; E.onFrame(dt); if (o.shots) { const seenNow = [...document.querySelectorAll('.cap.say b')].map((x) => x.textContent).join(); const now = seenNow + (document.querySelector('.subs')?.textContent ?? '') + (document.querySelector('.task.on')?.textContent ?? '') + B.beat, gap = B.t - (B.shotAt ?? -99); if ((now !== B.shotKey && gap > 7) || gap > 40) { B.shotKey = now; B.shotAt = B.t; for (let i = 0; i < 6; i++) { E.time += dt; B.t += dt; E.onFrame(dt); } E.draw(0.4); await new Promise((r) => setTimeout(r, 300)); await new Promise((r) => requestAnimationFrame(() => { E.draw(0.4); r(); })); await window.snap(`${B.beat}_${String(Math.round(B.t)).padStart(4, '0')}`); } } const s2 = (document.querySelector('.task.on')?.textContent ?? '') + [...G.use.items.keys()].join() + (document.querySelector('.subs')?.textContent ?? ''); if (s2 !== sig) { sig = s2; stall = B.t; B.real = performance.now(); } if (document.querySelector('.screen.on:not(.title), .screen.doc, .screen.tab, .screen.phone')) stall = B.t; if (B.t - stall > 75 && performance.now() - (B.real ?? 0) > 5000) { B.note('STALL task="' + (document.querySelector('.task.on')?.textContent ?? '') + '" items=' + [...G.use.items.keys()].join() + ' pos=' + pl().pos.toArray().map((x) => x.toFixed(2)).join(' ') + ' zone=' + G.level.current + ' move=' + pl().canMove); stall = B.t; if (++B.stalls > 3) break; } }
      await yieldTask(); if (n++ % 40 === 0) await new Promise((r) => setTimeout(r, 0)); if (document.querySelector('.fatal')) { B.note('FATAL'); break; }
    }
    B.note('END ' + (B.done ?? 'time up') + ', mark shown ' + Math.round(B.marked ?? 0) + ' s' + ' top speed ' + Math.round(B.max ?? 0) + ' mph, sliding ' + (B.slid ?? 0).toFixed(1) + ' s, flags ' + JSON.stringify(G.flags)); return B.log;
  };
  B.stalls = 0; B.tries = {}; B.reach = {};
})();
