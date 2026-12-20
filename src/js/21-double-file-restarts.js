// ---- Double-file restarts (Rules > Starts > Restarts): when the safety car is in this lap, the queue forms up two by two
// (the leader on the left, second beside them, and so on), each car holding station on the one two places ahead (its
// column) and never edging ahead of the one beside it; then the restart goes as usual, side by side into the first corner.
defOpts('rules', 'Starts', 'Restarts', [
  { id: 'scFile', label: 'Safety car restarts', vals: ['Single file', 'Double file'], def: 0, pre: { Arcade: 1 }, desc: 'Double file: on the safety car\'s last lap the field lines up two by two (the leader on the left), so the restart is side by side into the first corner. Single file: one long queue, as in Formula 1.' },
]);
const DBL_LANE = 32, DBL_GAP = 70;
const dblOn = () => (opts.scFile | 0) === 1;
function dblForm() { // (from scTick: the queue, front to back, every 10 steps)
  if (!sc || !sc.dbl || step % 10) return;
  const ref = sc.gone ? (sc.headIn && !sc.headIn.out ? alongOf(sc.headIn) + 40 : null) : sc.s;
  if (ref == null) return;
  sc.q = cars.filter(c => scRunning(c) && !c.unlapping).sort((a, b) => alongGap(alongOf(a), ref) - alongGap(alongOf(b), ref));
  const k = car ? sc.q.indexOf(car) : -1; // (you: told which side, and again while you're on the wrong one)
  if (k >= 0 && !sc.jump && (!car.dblSaid || (Math.abs(lateral(car) - dblLane(car)) > 22 && step - car.dblSaid > 240))) { car.dblSaid = step; flash = `⇆ DOUBLE FILE: line up on the ${k & 1 ? 'RIGHT ▶' : '◀ LEFT'}`; flashT = 200; }
}
const dblLane = c => { const k = sc && sc.dbl && sc.q ? sc.q.indexOf(c) : -1; return k < 0 ? null : k & 1 ? DBL_LANE : -DBL_LANE; };
function dblLimit(c) { // the speed that holds your place in the two columns (null: not in the queue)
  const q = sc.q, k = q ? q.indexOf(c) : -1; if (k < 0) return null;
  const me = alongOf(c), hold = (f, g, want) => g > 500 ? 10.5 : g > 160 ? 8.5 : Math.max(0, f + (g - want) * .04);
  let lim;
  if (k >= 2) lim = hold(Math.abs(q[k - 2].f), alongGap(me, alongOf(q[k - 2])), DBL_GAP); // (your column: the car two ahead)
  else if (!sc.gone) lim = hold(sc.f, alongGap(me, sc.s), 75 + 10 * k); // (the front row: behind the safety car)
  else if (k === 1) lim = hold(Math.abs(q[0].f), alongGap(me, alongOf(q[0])), 10); // (beside the leader)
  else return null; // (the leader at the restart: as usual)
  if (k >= 1) { const g = alongGap(me, alongOf(q[k - 1])); if (g < 6 || g > trackLen - 30) lim = Math.min(lim, Math.max(0, Math.abs(q[k - 1].f) - .5)); } // (never ahead of the car beside you)
  return lim;
}
// ---- A late safety car (Rules > Starts > Restarts): with two laps or fewer to go, the safety car comes in this lap
// whatever (no waving the lapped cars by), so the race restarts for a sprint to the flag instead of finishing behind it.
// Overtime: if the leader still starts the last lap behind the safety car (or under a full course yellow), the race
// goes on another lap, up to three.
defOpts('rules', 'Starts', 'Restarts', [
  { id: 'lateSC', label: 'A late safety car', vals: ['Finish behind it', 'Last-lap restart', 'Overtime: extra laps'], def: 1, pre: { Arcade: 2 },
    desc: 'With two laps or fewer to go, the safety car comes in this lap (the lapped cars stay where they are), for a sprint to the flag. Overtime: if the leader still starts the final lap behind it, the race is extended a lap at a time (up to 3) for a green-flag finish.' },
]);
let lateX = 0; // (overtime laps added this race)
function lateSC() { // (from scTick: the safety car out with two laps or fewer to go)
  if (!(opts.lateSC ?? 1) || sc.gone || sc.pitting || endur || elim || !racing() || !sc.lead || LAPS - sc.lead.laps > 2) return;
  sc.pitting = true; sc.late = true; sc.unlap = false; for (const c of cars) c.unlapping = false;
  say('🚨 Safety car in this lap: a sprint to the flag!', '#fd3'); talk('scIn', {}, 2);
}
function overtime(c) { // (from lapDone: the leader onto the last lap, still under caution)
  if ((opts.lateSC ?? 1) !== 2 || lateX >= 3 || endur || elim || !racing() || !((sc && !sc.gone) || fcy)) return false;
  LAPS++; lateX++; say(`⏱ OVERTIME: one more lap for a green-flag finish${lateX > 1 ? ` (+${lateX})` : ''}`, '#ffd84a');
  if (car && !car.out) { flash = '⏱ OVERTIME: +1 LAP'; flashT = 150; }
  return true;
}
function scTick() {
  const lead = standings().find(c => !c.done && !c.out);
  if (!lead) { sc = null; return; }
  let head = null, headGap = Infinity; // the front of the queue: the nearest car behind the safety car (not one unlapping)
  for (const c of cars) {
    if (!scRunning(c) || c.unlapping) continue;
    const g = alongGap(cum[c.idx], sc.s); if (g < headGap) { headGap = g; head = c; }
  }
  if (sc.pitting && !sc.dbl && dblOn() && racing()) { sc.dbl = true; sc.dblAt = sc.s; say('⇆ Double-file restart: the field lines up two by two', '#fd3'); } // (double file: forming up on the last lap)
  dblForm();
  if (sc.gone) { // it has pulled in: racing resumes when the front of the queue reaches the line (or after 20s)
    const h = sc.headIn && !sc.headIn.out ? sc.headIn : lead;
    if (opts.scRestart !== 0 && !sc.jump) { // the leader picks the moment: the AI somewhere in the last stretch; you, when you put your foot down
      const toLine = (trackLen - cum[h.idx]) % trackLen;
      if (h === car ? car.f > SC_PACE + .6 && toLine < 900 : toLine < sc.jumpAt) { sc.jump = step; if (h !== car) say(`🚦 ${h.name} goes!`, '#fd3'); }
    }
    if (h.idx < 12 || h.idx > N - 3 || h.laps > sc.inLaps || step > sc.greenBy) {
      sc = null; say('🟢 GREEN FLAG — racing resumes!', '#6f6'); talk('green', {}, 3); if (car) { flash = '🟢 GREEN FLAG — GO!'; flashT = 120; }
    }
    return;
  }
  sc.lead = lead; lateSC(); // (two laps or fewer to go: in this lap, for a restart)
  // Once the wreck is cleared and it has led the pack round for at least a lap: every lapped car in the queue is
  // waved past to unlap itself (the safety car moves over to the right to let them by), and only when they're all
  // through does it come in, at the end of that lap
  if (!sc.pitting && !sc.unlap && step > sc.clearAt && sc.s - sc.s0 > trackLen) {
    const lapped = cars.filter(c => isLapped(c, lead) && alongGap(cum[c.idx], sc.s) < trackLen / 2); // (behind the safety car)
    if (lapped.length) { lapped.forEach(c => c.unlapping = true); sc.unlap = true; sc.unlapAt = step; say('🔄 Lapped cars may now overtake the safety car', '#fd3'); }
    else { sc.pitting = true; say('Safety car in this lap', '#fd3'); talk('scIn', {}, 2); }
  }
  if (sc.unlap) {
    for (const c of cars) if (c.unlapping) { // through once it's clear of the safety car
      const past = alongGap(sc.s, cum[c.idx]);
      if (!scRunning(c) || (past > 50 && past < trackLen / 2)) c.unlapping = false;
    }
    if (step - sc.unlapAt > 60 && (!cars.some(c => c.unlapping) || step - sc.unlapAt > 60 * 120)) { // (2-minute failsafe)
      sc.unlap = false; for (const c of cars) c.unlapping = false;
      sc.pitting = true; say('All lapped cars through — safety car in this lap', '#fd3'); talk('scIn', {}, 2);
    }
  }
  const p = atDist(sc.s);
  let vt = headGap > 700 ? 4 : 7.5; // wait for the queue to catch up (not for the leader: it may be stuck behind others), then lead it round
  for (let d = 0, k = p.i; d < 250; d += seglen[k], k = (k + 1) % N) vt = Math.min(vt, safe[k] * .85 + d * .01);
  sc.f += clamp(vt - sc.f, -.25, .12); sc.s += sc.f;
  sc.lane += ((sc.unlap ? LANE * .6 : 0) - sc.lane) * .04; // moves over to the right while lapped cars go by on the left
  const q = atDist(sc.s); Object.assign(sc, q, offset(q, sc.lane));
  if (sc.pitting && Math.abs(alongGap(cum[pit.entry], sc.s)) < 20 && !(sc.dbl && !sc.late && sc.s - sc.dblAt < trackLen * .6)) { // off down the pit lane (double file: not before they've had time to form up)
    sc.gone = true; sc.headIn = head || lead; sc.inLaps = sc.headIn.laps; sc.greenBy = step + 60 * 20; sc.jumpAt = rnd(260, 820); sc.jump = 0; say('The safety car is in', '#fd3');
    if (opts.scRestart !== 0) say(`🚦 ${sc.headIn === car ? 'You control' : sc.headIn.name + ' controls'} the restart`, '#fd3');
  }
}
const mayUnlap = c => !!sc && !!sc.unlap && !!c.unlapping && scRunning(c); // waved past the safety car to unlap
const SC_PACE = 6.8; // (the pace behind the safety car, and at a restart until the leader goes)
function scFollow(c) { // the car ahead in the queue: its speed, and how far back to sit
  let gap = Infinity, f = 0; const my = cum[c.idx];
  for (const o of cars) { if (o === c || o.out || o.fail || o.inPit || o.pitting || apart(c, o) || mayUnlap(o)) continue; const g = alongGap(my, cum[o.idx]); if (g > 5 && g < gap) { gap = g; f = Math.abs(o.f); } }
  return gap > 500 ? 10.5 : gap > 160 ? 8.5 : Math.max(0, f + (gap - 75) * .04);
}
function scLimit(c) { // under the safety car: top speed keeps you in single file behind whoever is in front
  if (!sc || c.inPit || c.pitting || c.out || c.done) return Infinity;
  if (mayUnlap(c)) return 9.5; // waved past to unlap: on your way round (at a sensible speed)
  if (sc.dbl && !(sc.jump && step >= sc.jump + (c === car ? 0 : 8 + (c.slot || 0) % 5 * 4))) { const d = dblLimit(c); if (d != null) return d; } // (double file: your place in the two columns)
  if (sc.gone && opts.scRestart !== 0) { // the restart: the leader sets the pace until they go; the rest go when they see it (a moment later)
    const toLine = (trackLen - cum[c.idx]) % trackLen;
    if (c === sc.headIn) return sc.jump ? Infinity : c === car && toLine < 900 ? Infinity : SC_PACE;
    if (!sc.jump || step < sc.jump + (c === car ? 0 : 8 + (c.slot || 0) % 5 * 4)) { const lim = scFollow(c); return Math.min(lim, SC_PACE + .3); }
  }
  let gap = Infinity, f = 0;
  const my = cum[c.idx];
  if (!sc.gone) { gap = alongGap(my, sc.s); f = sc.f; }
  for (const o of cars) {
    if (o === c || o.out || o.fail || o.inPit || o.pitting || apart(c, o) || mayUnlap(o)) continue;
    const g = alongGap(my, cum[o.idx]);
    if (g > 5 && g < gap) { gap = g; f = Math.abs(o.f); }
  }
  return gap > 500 ? 10.5 : gap > 160 ? 8.5 : Math.max(0, f + (gap - 75) * .04); // catch up, then hold station ~75px back
}

// ---- Pit crews (Options > Graphics > Pit crews): as a car comes down the pit lane its crew waits at the front of the
// garage; when it stops they run out: four on the wheel guns, a jack at each end, and the lollipop man in front of the
// nose (red: brakes on; green: go). Then back to the garage. In the team's colours.
// Final-lap confetti (Options > Graphics): as the leader starts the last lap, the main grandstand throws ticker tape: it
// flutters out over the track, settles and fades.
let wconf = [];
function finalConfetti() {
  if (!(opts.finalConf ?? 1) || !stands.length || opts.classic) return;
  const s = stands[0];
  for (let k = 0; k < 150; k++) { const u = rnd(-s.L, s.L), w = rnd(0, s.D * .8), v = rnd(.6, 2.4); wconf.push({ x: s.x + u * s.c - w * s.s, y: s.y + u * s.s + w * s.c, vx: s.s * v + rnd(-.5, .5), vy: -s.c * v + rnd(-.5, .5), z: rnd(10, 26), r: rnd(0, 6), col: anyOf(CROWD), t: 0 }); }
}
function wconfTick() { for (const p of wconf) { p.t++; if (p.z > 0) { p.x += p.vx + Math.sin(p.t * .2 + p.r) * .3; p.y += p.vy + Math.cos(p.t * .17 + p.r) * .3; p.vx *= .985; p.vy *= .985; p.z -= .09; p.r += .15; } } wconf = wconf.filter(p => p.t < 60 * 14); }
function drawWConf() { for (const p of wconf) { ctx.globalAlpha = Math.min(1, (60 * 14 - p.t) / 120); ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillRect(-1.6, -.8, 3.2, 1.6); ctx.restore(); } ctx.globalAlpha = 1; }
// Big screens (Options > Graphics > Big screens) behind the grandstands, showing the race: the top three and the lap, a
// close-up of the leader, and the latest news, in turn.
function drawScreens() {
  if (!(opts.bigScreens ?? 1) || !racing() || !stands.length || opts.classic || step < 1) return;
  const vr = Math.hypot(VW, VH) / zm / 2 + 120, order = standings(), view = ((step / 240) | 0) % 3, lead = order[0];
  stands.slice(0, 3).forEach((s, n) => {
    const u = s.L * (n % 2 ? -.5 : .5), w = s.D + 30, x = s.x + u * s.c - w * s.s, y = s.y + u * s.s + w * s.c;
    if (Math.abs(x - cam.x) > vr || Math.abs(y - cam.y) > vr) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(s.a);
    ctx.fillStyle = '#3a3d44'; ctx.fillRect(-3, 22, 6, 14); ctx.fillStyle = '#16181c'; ctx.fillRect(-48, -27, 96, 52); ctx.fillStyle = '#05070a'; ctx.fillRect(-45, -24, 90, 46); // (the frame, and its leg)
    const lines = (arr, col) => arr.forEach((t, i) => txt(t, 0, -9 + i * 13, F(9, true), i ? '#e8ecf2' : col, 'center'));
    if (view === 0) lines([endur ? 'ENDURANCE' : `LAP ${Math.min(LAPS, (lead.laps | 0) + 1)}/${LAPS}`, ...order.slice(0, 3).map((c, i) => `${i + 1} ${dn(c.name).slice(0, 10).toUpperCase()}`)], ACC);
    else if (view === 1 && lead) { ctx.save(); ctx.beginPath(); ctx.rect(-45, -24, 90, 46); ctx.clip(); ctx.fillStyle = '#2a2f37'; ctx.fillRect(-45, -24, 90, 46); drawCar(0, 2, -Math.PI / 2 + Math.sin(step * .02) * .3, 0, lead.col, false, lead.liv); ctx.restore(); txt(`LEADER · ${dn(lead.name).toUpperCase()}`, 0, -15, F(8, true), ACC, 'center'); }
    else { const f = feed[feed.length - 1]; wrap(f ? f.t.replace(/[^\x20-\u024f]/g, '').trim() : T.label, -40, -8, 80, 11, F(8.5, true), '#e8ecf2'); }
    ctx.restore();
  });
}
// Pit wall timing screens (Options > Graphics > Pit wall screens): on the pit wall by each team's box, a monitor on a stand:
// their car's position, last lap and sectors (purple, green, yellow), the gap to the car ahead; now and then the top four.
function drawPitScreens() {
  if (!(opts.pitScreens ?? 1) || !pit || !pit.boxes || !racing() && mode !== 'quali' || opts.classic || step < 1) return;
  const vr = Math.hypot(VW, VH) / zm / 2 + 60, s = pit.side, order = standings(), top = ((step / 300) | 0) % 4 === 3;
  const tag = c => dn(c.name).slice(0, 3).toUpperCase(), SC = { p: '#b46cff', g: '#2fd05a', y: '#ffd54a' };
  pit.boxes.forEach((b, k) => {
    const own = cars.filter(c => c.box === k && !c.gone); if (!own.length) return;
    const w0 = offset({ x: b.x, y: b.y, a: b.a }, -s * (PIT_OFF + 10 - TW / 2 - 17)), x = w0.x + Math.cos(b.a) * 29, y = w0.y + Math.sin(b.a) * 29;
    if (Math.abs(x - cam.x) > vr || Math.abs(y - cam.y) > vr) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(b.a + (s > 0 ? Math.PI : 0)); // (the text faces the pit lane)
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-12, -7, 27, 17); ctx.fillStyle = '#2a2d33'; ctx.fillRect(-1, -12, 2, 4); // (its shadow and its stand)
    ctx.fillStyle = '#15171b'; ctx.fillRect(-14, -9, 28, 17); ctx.fillStyle = '#04060a'; ctx.fillRect(-13, -8, 26, 15);
    ctx.textAlign = 'left'; ctx.font = 'bold 3.6px system-ui';
    const line = (t, ly, col, r) => { ctx.fillStyle = col; ctx.textAlign = r ? 'right' : 'left'; ctx.fillText(t, r ? 12 : -12, ly); };
    if (top) order.slice(0, 4).forEach((c, i) => { line(`${i + 1} ${tag(c)}`, -4.5 + i * 3.6, own.includes(c) ? ACC : '#e8ecf2'); if (i) line('+' + Math.max(0, c.gap - order[0].gap).toFixed(1), -4.5 + i * 3.6, '#9cf', true); });
    else { const c = own[((step / 150) | 0) % own.length], p = order.indexOf(c) + 1, lh = c.lapHist && c.lapHist[c.lapHist.length - 1], a = order[p - 2];
      line(`P${p} ${tag(c)}`, -4, c.col === '#000000' ? '#ccc' : c.col); line(c.inPit || c.pitting ? 'PIT' : `L${(c.laps | 0) + 1}`, -4, '#9cf', true);
      line(lh ? lh.toFixed(3) : '--.---', .5, lh && lh <= c.best + 1e-6 ? SC.g : '#e8ecf2');
      line(a && Math.abs(a.maxS - c.maxS) < N ? `+${Math.abs(a.gap - c.gap).toFixed(1)}` : p === 1 ? 'LEAD' : '', .5, '#e8ecf2', true);
      (c.prevCol || []).forEach((v, i) => { ctx.fillStyle = SC[v] || '#333'; ctx.fillRect(-12 + i * 8.4, 3.2, 7.6, 2.4); }); }
    ctx.restore();
  });
}
function drawCrews() {
  if (!(opts.pitCrew ?? 1) || !pit || !pit.boxes || !racing() && mode !== 'quali') return;
  const vr = Math.hypot(VW, VH) / zm / 2 + 80;
  for (const c of cars) {
    if (c.gone || c.box == null) continue;
    const b = pit.boxes[c.box], g = (pit.garages && pit.garages[c.box]) || b; if (!b || Math.abs(b.x - cam.x) > vr || Math.abs(b.y - cam.y) > vr) continue;
    const col = weekend && weekend.teams && c.team >= 0 ? teamCol(c.team) : c.col, ga = g.a ?? b.a, gx = Math.cos(ga), gy = Math.sin(ga);
    const dx = b.x - g.x, dy = b.y - g.y, dl = Math.hypot(dx, dy) || 1, home = k => ({ x: g.x + dx / dl * 12 + gx * (k - 2.5) * 7, y: g.y + dy / dl * 12 + gy * (k - 2.5) * 7 }); // (lined up at the front of the garage, facing the box)
    const man = (x, y, work) => { const j = work ? Math.sin(step * .9 + x) * .6 : 0; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + j, y, 3.1, 2.3, ga, 0, 7); ctx.fill(); ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.arc(x + j, y, 1.5, 0, 7); ctx.fill(); };
    if (c.service > 0) { // at work
      const t = (c.serviceMax || 0) - c.service, p = Math.min(1, t / 16), ca = Math.cos(c.a), sa = Math.sin(c.a), at = (ox, oy) => ({ x: c.x + ox * ca - oy * sa, y: c.y + ox * sa + oy * ca });
      const spots = [[11.5, -13], [11.5, 13], [-10.5, -13], [-10.5, 13], [25, 0], [-25, 0]];
      spots.forEach(([ox, oy], k) => { const s = at(ox, oy), h = home(k), x = h.x + (s.x - h.x) * p, y = h.y + (s.y - h.y) * p; man(x, y, p >= 1 && k < 4);
        if (p >= 1 && k < 4 && (step + k * 3) % 9 < 2) { ctx.fillStyle = '#ffd54a'; ctx.fillRect(x - .6 + rnd(-1, 1), y - .6 + rnd(-1, 1), 1.2, 1.2); } }); // (the wheel guns)
      const go = c.service <= 2 || (c === car && pg && pg.rel && step >= pg.rel.green), lp = at(33, 0), sg = at(22, 0);
      man(lp.x, lp.y, false); ctx.strokeStyle = '#ccc'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(lp.x, lp.y); ctx.lineTo(sg.x, sg.y); ctx.stroke(); // (the lollipop)
      ctx.fillStyle = go ? '#2fd05a' : '#e53030'; ctx.beginPath(); ctx.arc(sg.x, sg.y, 3.4, 0, 7); ctx.fill();
    } else if (c.pitting && !c.served && c.inPit) { for (let k = 0; k < 6; k++) { const h = home(k); man(h.x, h.y, false); } } // (waiting for it)
  }
}
function drawBoxes() { // each pit box (and its garage door) in the colours of the drivers who use it; yours outlined
  const s = pit.side;
  pit.boxes.forEach((b, k) => {
    const own = cars.filter(c => c.box === k && !c.gone);
    if (!own.length) return;
    const stripe = (p, y, w, h) => { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); own.forEach((c, j) => { ctx.fillStyle = c.col; ctx.fillRect(-w / 2 + j * w / own.length, y, w / own.length, h); }); ctx.restore(); };
    stripe(b, s > 0 ? 8 : -12, 40, 4);
    if (pit.garages[k]) stripe(pit.garages[k], s > 0 ? -20 : 14, 50, 6);
    if (own.includes(car)) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.strokeStyle = step % 40 < 26 ? ACC : 'rgba(255,216,74,.35)'; ctx.lineWidth = 3; ctx.strokeRect(-23, -14, 46, 28); ctx.restore(); }
  });
}
// Pit wall reactions (Rules > AI drivers > Strategy): when a car pits, the teams of the cars just ahead and behind it (within
// 3 seconds, on the same lap) may bring theirs in on the next lap to cover the undercut: only if their tyres allow it (never
// an AI stop on 40% or more). The calm, strategic types react most; hotheads and tyre whisperers tend to stay out.
const REACT_PE = { 'Veteran': 1.3, 'Smooth operator': 1.2, 'Tyre whisperer': .6, 'Hothead': .5, 'Rookie': .7 };
function pitReact(p) {
  const k = opts.pitReact ?? 1;
  if (!k || !racing() || sc || fcy || !wearOn() || elim || endur) return;
  const told = [];
  for (const c of ais) {
    if (c === p || c.out || c.done || c.pitting || c.pitPlan || !c.cfg || LAPS - c.laps < 2 || Math.abs(c.maxS - p.maxS) > N / 2 || Math.abs(c.gap - p.gap) > 3) continue;
    if (c.tyre - (c.perLap || 0) >= PIT_BELOW) continue; // (the 40% rule: they couldn't stop by the end of the next lap)
    if (Math.random() > (k === 2 ? .9 : .5) * (REACT_PE[c.cfg.pe && c.cfg.pe.n] ?? 1)) continue;
    c.pitPlan = true; told.push(c);
  }
  if (told.length) {
    chatter(`📋 The pit wall reacts: ${andList(told.map(c => c.name))} will pit to cover ${p === car ? 'you' : p.name}`, '#9cf');
    if (p === car) radio(`${told[0].name} ${told.length > 1 ? 'and ' + (told.length - 1) + ' more are' : 'is'} pitting to cover your stop.`);
  }
  if (p !== car && car && !car.out && !car.done && (opts.strat ?? 1) && Math.abs(car.maxS - p.maxS) < N / 2 && Math.abs(car.gap - p.gap) < 3 && LAPS - car.laps >= 2)
    radio(`${p.name} has pitted. ${car.gap > p.gap ? 'Box to cover the undercut?' : 'Stay out and build a gap.'}`); // (your engineer's view of it)
}
// The tyre change at a stop (Rules > Tyres & pits > Pit stops; Y, or LB on a gamepad, before you pit): all four, the fronts
// only (a quicker stop: the same compound, half the wear gone), or none (fuel, repairs, a penalty). The AI change only
// the fronts for a short last stint.
const CHG_N = ['all four tyres', 'the fronts only (a quicker stop)', 'no tyres'], CHG_T = [1, .6, .25];
const chgOf = c => (opts.tyreChange ?? 1) ? c.change | 0 : 0;
const aiChange = c => (opts.tyreChange ?? 1) && wearOn() && LAPS - c.laps <= Math.max(2, Math.floor(maxStint(c) * .3)) && !wrongTyres(c) ? 1 : 0;
// ---- The pit stop mini-game (Rules > Tyres & pits > Pit stops): at your stop a marker sweeps across a bar for each wheel
// in turn: press (Space, X on a gamepad, or tap the panel) while it's in the green and the crew are quicker on that wheel;
// too early or too late and a wheel nut sticks. Then the lollipop: go on green. Leave it alone and the crew work at their
// normal pace (and let you go themselves).
let pg = null;
const PG_SWEEP = 36, PG_W = ['FRONT LEFT', 'FRONT RIGHT', 'REAR LEFT', 'REAR RIGHT'];
const pgZone = () => { const a = rnd(.45, .7); return [a, a + .16]; };
function pitGameStart() { pg = (opts.pitGame ?? 1) && car && !car.stopGo ? { k: 0, t: 0, n: [4, 2, 0][chgOf(car)], zone: pgZone(), res: [], saved: 0, touched: false, rel: null } : null; }
function pitGameTick() { if (pg && pg.k < pg.n && ++pg.t > PG_SWEEP) { pg.res.push('–'); pg.k++; pg.t = 0; pg.zone = pgZone(); } } // (no press: the normal pace)
function pitGamePress() {
  if (!pg || !car || !car.service) return;
  pg.touched = true;
  if (pg.k < pg.n) { // a wheel
    const p = pg.t / PG_SWEEP, [a, b] = pg.zone, good = p >= a && p <= b, near = p >= a - .08 && p <= b + .08, d = good ? -12 : near ? -3 : 14;
    car.service = Math.max(1, car.service + d); pg.saved -= d; pg.res.push(good ? '✓' : near ? '~' : '✗');
    beep(good ? 1180 : near ? 700 : 180, .06, good ? 'triangle' : 'square', .05); pg.k++; pg.t = 0; pg.zone = pgZone(); return;
  }
  if (pg.rel && !pg.rel.go) { // the lollipop
    if (step < pg.rel.green) { pg.rel.green = step + Math.round(rnd(10, 24)); beep(160, .12, 'sawtooth', .05); flash = '🔴 Too early — wait for the green'; flashT = 60; } // (the light resets: a longer wait)
    else { pgGo(); beep(990, .08, 'triangle', .06); }
  }
}
function pgGo() { pg.rel.go = true; pg.saved -= step - pg.rel.at; } // (released: the time held counts against the crew's gains)
// ---- Your pit board (Options > HUD > Pit board): each lap as you pass the pit wall, the board: your position, the gap to
// the car ahead and to the one behind, and the laps (or, in an endurance race, the time) left.
function pitBoard() {
  if (!(opts.pitBoard ?? 1) || !racing() || !car || car.done || car.out) return;
  const order = standings(), i = order.indexOf(car), a = order[i - 1], b = order[i + 1];
  const g = o => o && !o.out && Math.abs(o.maxS - car.maxS) < N ? Math.abs(o.gap - car.gap).toFixed(1) : null, tag = o => dn(o.name).slice(0, 3).toUpperCase();
  car.board = { at: step, p: classesOn() ? `P${clsPos(car, order)}` : `P${i + 1}`, a: i === 0 ? 'LEAD' : g(a) ? `+${g(a)} ${tag(a)}` : '', b: g(b) ? `−${g(b)} ${tag(b)}` : '',
    l: endur ? clockTxt(Math.max(0, endur.total - (step - GO) / 60)) : `L${Math.max(0, LAPS - car.laps)}` };
}
function drawPitBoard() {
  const b = car && car.board; if (!b) return; const age = step - b.at; if (age > 200) return;
  const w = 124, h = 118, x = VW - w - 18, y = 200;
  ctx.globalAlpha = Math.min(1, age / 8, (200 - age) / 20);
  ctx.fillStyle = '#0d0d0f'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  txt(b.p, x + w / 2, y + 31, F(25, true), ACC, 'center'); txt(b.a, x + w / 2, y + 57, F(15, true), '#fff', 'center'); txt(b.b, x + w / 2, y + 79, F(15, true), '#fff', 'center'); txt(b.l, x + w / 2, y + 106, F(18, true), '#7fd0ff', 'center');
  ctx.globalAlpha = 1;
}
function drawPitGame() {
  if (!pg || !car || !car.service) return;
  const w = 360, h = 92, x = VW / 2 - w / 2, y = VH - h - 130;
  panel(x, y, w, h, 12); hit(x, y, w, h, pitGamePress);
  txt(`PIT STOP${(opts.crews ?? 1) ? ' · ' + crewStars(crewOf(car)) : ''}`, x + 14, y + 22, F(13, true), ACC);
  txt(`${keyName(keyOf('pitgame'))} or tap, in the green`, x + w - 14, y + 22, F(10.5), DIM, 'right');
  for (let k = 0; k < 4; k++) {
    const bx = x + 14 + k * 84, r = pg.res[k], cur = k === pg.k && pg.k < pg.n, skip = k >= pg.n;
    ctx.fillStyle = cur ? 'rgba(255,216,74,.18)' : 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(bx, y + 32, 78, 20, 6); ctx.fill();
    txt(skip ? '—' : r || PG_W[k], bx + 39, y + 46, F(r ? 13 : 9, true), r === '✓' ? GOOD : r === '✗' ? BAD : r === '~' ? PAL.warm : skip ? DIM : '#c8ced6', 'center');
  }
  if (pg.k < pg.n) { // the sweep
    const bx = x + 14, bw = w - 28, by = y + 62, [a, b] = pg.zone, p = pg.t / PG_SWEEP;
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(bx, by, bw, 12);
    ctx.globalAlpha = .55; ctx.fillStyle = GOOD; ctx.fillRect(bx + a * bw, by, (b - a) * bw, 12); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.fillRect(bx + p * bw - 2, by - 3, 4, 18);
  } else if (pg.rel) { const g = step >= pg.rel.green; ctx.fillStyle = g ? GOOD : BAD; ctx.beginPath(); ctx.arc(x + w / 2 - 20, y + 70, 9, 0, 7); ctx.fill(); txt(g ? 'GO!' : 'WAIT…', x + w / 2, y + 75, F(13, true), g ? GOOD : BAD); }
  else txt(pg.touched ? 'The crew are finishing off…' : 'The crew are at work…', x + w / 2, y + 74, F(11), DIM, 'center');
}
// ---- Pit crews (Rules > Tyres & pits > Pit stops): every team's crew has a rating, ★ to ★★★★★ (fixed: the team's name
// decides it), for how quick their stops are and how rarely they fumble one. Yours: set in the Rules (in a career
// with a contract, your team's). Botched stops: a stuck wheel nut, the wrong tyres out, or a loose wheel that comes off
// a few seconds after the car rejoins (it limps back like a puncture). More likely for a worse crew, and in the rush of
// a safety car.
const CREW_T = [1.18, 1.08, 1, .93, .86], CREW_BOTCH = [2, 1.5, 1, .7, .4];
function crewOf(c) { // 1-5 stars
  if (!(opts.crews ?? 1)) return 3;
  if (c === car) return career && career.contract && season && season.career ? 1 + nameHash(career.contract.team + '#crew') % 5 : (opts.crewYou ?? 2) + 1;
  const t = weekend && weekend.teams && c.team >= 0 && weekend.teams[c.team] ? weekend.teams[c.team].n : c.name;
  return 1 + nameHash(t + '#crew') % 5;
}
const crewStars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
function botchStop(c) { // (as the car stops in its box)
  const k = opts.botch ?? 1; if (!k || c.stopGo || chgOf(c) === 2) return;
  if (Math.random() > [0, .03, .07][k] * CREW_BOTCH[crewOf(c) - 1] * (sc ? 1.4 : 1)) return;
  const r = Math.random(), who = c === car ? 'your' : c.name + "'s";
  if (r < .6) { const d = Math.round(rnd(90, 300)); c.service += d; c.serviceMax += d; chatter(`😬 A slow stop for ${c === car ? 'you' : c.name}: a stuck wheel nut!`, '#ffb3a0'); if (c === car) { flash = `😬 Stuck wheel nut! +${(d / 60).toFixed(1)}s`; flashT = 150; } else aiRadio(c, 'botch', {}, .7); }
  else if (r < .85) { const d = Math.round(rnd(180, 300)); c.service += d; c.serviceMax += d; chatter(`😬 Chaos in ${who} pit box: the wrong tyres were out!`, '#ffb3a0'); if (c === car) { flash = `😬 The wrong tyres! +${(d / 60).toFixed(1)}s`; flashT = 150; } else aiRadio(c, 'botch', {}, .7); }
  else c.loose = true; // (it comes off out on track)
}
function looseTick(c) { // a wheel not properly fitted: off it comes, a few seconds after the stop
  if (!c.loose || c.service || c.inPit || c.out) return;
  if (c.looseAt == null) c.looseAt = step + Math.round(rnd(4, 12) * 60);
  if (step < c.looseAt) return;
  c.loose = false; c.looseAt = null; c.tyre = Math.min(c.tyre, .3); c.punct = true;
  say(`🛞 ${c === car ? 'You have' : c.name + ' has'} lost a wheel! Released with it loose`, '#f96'); talk(c === car ? 'youPuncture' : 'puncture', { a: c.name }, 2);
  if (c === car) { flash = '🛞 A LOOSE WHEEL — get back to the pits!'; flashT = 240; beep(90, .4, 'sawtooth', .08); } else c.pitPlan = true;
  if (opts.penRel) { const pk = penKind(opts.penRel); if (pk) penalise(c, pk[0], 'an unsafe release (a loose wheel)', pk[1] === 'dt' ? 'dt' : 'time'); }
}
// Pit autopilot: once you've turned into the pit lane, the car drives itself (like the AI does) down the lane, stops in
// your box for the crew, and hands back to you at the pit exit
function pitAutoCheck() {
  if (car.auto || car.done || car.out || mode !== 'race' || !pit.set.has(car.idx) || lateral(car) * pit.side < TW / 2 + 4) return; // (still on the track)
  let best = -1, bd = 24 * 24;
  for (let k = 0; k < pit.inIdx; k++) { const p = pit.path[k], d = (p.x - car.x) ** 2 + (p.y - car.y) ** 2; if (d < bd) { bd = d; best = k; } }
  if (best < 0) return;
  { const pk = penKind(opts.penLine ?? 1); if (pk && racing()) { // (the pit entry line: turning in across it, past where it starts, is a penalty)
    const q = pit.path[best], i = nearestIdx(q.x, q.y), lat = ((q.y - P[i].y) * Math.cos(ang[i]) - (q.x - P[i].x) * Math.sin(ang[i])) * pit.side; // (how far off the track the lane is where you joined it)
    if (lat > TW / 2 + 60) { penalise(car, pk[0], 'crossing the pit entry line', pk[1]); radio('You crossed the pit entry line. That is a penalty.'); } } }
  car.auto = true; car.pitting = true; car.pp = best;
  car.served = car.owe ? car.owe.kind === 'dt' : !((wearOn() && car.tyre < .97) || car.dmg > .05 || car.punct); // (nothing to fix: straight through; a drive-through: straight through; a stop-go: stop, but nothing's done)
  flash = '🔧 PIT LANE — autopilot on'; flashT = 120;
}
function pitAuto() {
  if (car.rejoin != null) { // out of the pit lane: ease onto the track, aiming well down it, and line up before handing back
    let j = car.idx, d = 0; while (d < 70 + Math.abs(car.f) * 8) { d += seglen[j]; j = (j + 1) % N; }
    const t = { x: P[j].x, y: P[j].y }, err = Math.abs(wrapA(car.a - ang[car.idx])); // (aiming down the middle of the track)
    const st = clamp(wrapA(Math.atan2(t.y - car.y, t.x - car.x) - car.a) * 3, -1, 1);
    let vt = 10; for (let k = car.idx, dd = 0; dd < 300; dd += seglen[k], k = (k + 1) % N) vt = Math.min(vt, Math.sqrt((safe[k] * .7) ** 2 + 2 * AI_DECEL * dd)); // (the AI's corner speeds, slowed to suit your car's steering)
    if (err > .5) vt = Math.min(vt, 4); // (not pointing down the track yet: steady)
    physics(car, car.f < vt - .1, clamp((car.f - vt) * 1.2, 0, .9), st);
    const aim = Math.abs(wrapA(Math.atan2(t.y - car.y, t.x - car.x) - car.a)), onTrack = Math.abs(lateral(car)) < TW / 2 - 12;
    const lined = onTrack && ((err < .1 && Math.abs(turn[car.idx]) < .3 && Math.abs(turn[j]) < .45) // (lined up on a straight-ish bit,
      || (car.rejoin > 40 && aim < .08 && err < .3));                                             //  or settled on its line through a bend)
    car.rejoin++; car.lined = lined ? (car.lined || 0) + 1 : 0;
    if (car.lined > 6 || car.rejoin > 240) { car.auto = false; car.rejoin = null; car.lined = 0; flash = '🟢 Pit exit — over to you!'; flashT = 90; } // (lined up for a moment; or 2.5s, whatever)
    return;
  }
  if (car.served && car.pp >= pit.outIdx + 4) { servedPen(car); car.pitting = car.pitPlan = car.served = false; car.rejoin = 0; } // (past the end of the pit wall: rejoin from here)
  const { tx, ty, vt } = car.pitting ? aiPit(car) : {};
  if (!car.pitting) { car.rejoin = car.rejoin || 0; physics(car, true, false, 0); return; } // (end of the pit lane: now the rejoin)
  const st = clamp(wrapA(Math.atan2(ty - car.y, tx - car.x) - car.a) * 3, -1, 1);
  physics(car, car.f < vt - .1, clamp((car.f - vt) * 1.2, 0, .9), st);
}
function servedPen(c) { // out of the pit lane: a drive-through or stop-go is served
  if (c.owe && (c.owe.kind === 'dt' || c.owe.done)) { say(`⚖ ${c === car ? 'You have' : c.name + ' has'} served the ${c.owe.kind === 'dt' ? 'drive-through' : 'stop-go'}`, '#9cf'); c.owe = null; }
  c.speeding = false; if (c === car) car.limiter = false;
}
function serviceTick(c) { // car sits in its box while the crew fits new tyres and fixes any damage
  c.vx = c.vy = c.f = 0; c.brake = true;
  if (c === car && pg) { pitGameTick(); if (c.service <= 1 && pg.touched && !(pg.rel && pg.rel.go)) { if (!pg.rel) pg.rel = { at: step, green: step + Math.round(rnd(4, 14)) }; if (step - pg.rel.green <= 24) return; pgGo(); } } // (the mini-game; then the lollipop, if you're playing)
  if (c.service === 1 && opts.release !== 1 && laneTraffic(c) && (c.hold2 = (c.hold2 || 0) + 1) < 240) return; // (the crew waits for a gap in the pit lane)
  if (--c.service > 0) return;
  c.hold2 = 0;
  if (opts.release === 1 && laneTraffic(c) && opts.penRel && Math.random() < .5) { const pk = penKind(opts.penRel); if (pk) penalise(c, pk[0], 'an unsafe release', pk[1] === 'dt' ? 'dt' : 'time'); } // (released into the path of a car coming down the lane)
  if (c.stopGo) { c.stopGo = false; c.served = true; if (c.owe) c.owe.done = true; if (c === car) { flash = '⚖ Stop-go served — go!'; flashT = 100; } return; } // (nothing done)
  const chg = chgOf(c), was = c.cmp, oldT = c.tyre; // (the tyre change: all four; the fronts only, the same compound; or none)
  if (!chg) { fitTyres(c, c === car && car.nextCmp != null && cmpList().includes(car.nextCmp) ? car.nextCmp : pickCmp(c)); if (c === car) car.nextCmp = null; }
  if (c !== car && cmpOn() && c.cmp !== was && (CMP[c.cmp].rain || CMP[was].rain)) say(`🔧 ${c.name} goes onto ${CMP[c.cmp].n.toLowerCase()}${CMP[c.cmp].rain ? 's' : ' tyres'}`, '#9cf');
  c.tyre = chg === 1 ? (1 + oldT) / 2 : chg === 2 ? oldT : 1; c.dmg = 0; c.dmgC = null; c.limp = null; c.meat = null; c.punct = chg === 2 ? c.punct : false; c.stops++; c.served = true; if (endur) { c.fuel = 1; c.dry = false; } c.dust = chg === 2 ? c.dust : chg === 1 ? (c.dust || 0) * .45 : 0; c.change = 0;
  c.fat = c.swap && c.co ? 0 : (c.fat || 0) * .7; // (a fresh driver; or a drink and a breather)
  if (c.swap && c.co) { c.swap = false; c.drv = c.drv ? 0 : 1; if (c === car && coopOn()) coSwap(); if (c === car) { flash = `⇄ Driver change: ${dn(drvName(c))} takes over`; flashT = 150; } else if (position(c) <= 3) say(`⇄ Driver change for ${c.name}'s car: ${drvName(c)} in`, '#9cf'); }
  if (c === car || (watching() && c === specTarget)) tvShow(`🔧 PIT STOP · ${dn(c.name).toUpperCase()} · ${(c.serviceMax / 60).toFixed(1)}s${cmpOn() ? ' · ' + CMP[c.cmp].n.toUpperCase() + 'S' : ''}`, '#1f6fb3');
  if (c.cfg) { c.stopsLeft--; planStint(c); }
  if (c === car) { flash = (chg === 2 ? 'Go go go!' : chg === 1 ? 'Fresh fronts — go go go!' : 'Fresh tyres — go go go!') + (pg && pg.saved ? `  (the crew: ${pg.saved > 0 ? '−' : '+'}${Math.abs(pg.saved / 60).toFixed(1)}s)` : ''); flashT = 120; beep(880, .2, 'triangle', .07); pg = null; }
}

function laneTraffic(c) { // a car coming down the pit lane, just behind this one's box
  return cars.some(o => o !== c && !o.service && o.pitting && o.inPit && o.pp < c.pp && c.pp - o.pp < 7 && Math.abs(o.f) > 1);
}
const inLane = c => c.service || c.inPit || (c.pitting && c.pp > 4); // in the pit lane proper (past the entry ramp)
// Grudges: when one car runs into another, the victim (an AI driver) holds it against them. Past GRUDGE_ON they race
// that car harder: attack it, block it, sit on its gearbox, squeeze it. It cools off over a few laps (hotheads take
// longer, veterans hardly bother), it's settled by passing them (revenge), and in a championship it carries over.
const GRUDGE_ON = .5;
function blame(a, b, hard) { // contact: who ran into whom? nose to tail, the car behind; side by side, whoever moved across
  const t = ang[a.idx], tx = Math.cos(t), ty = Math.sin(t), dx = b.x - a.x, dy = b.y - a.y;
  const along = dx * tx + dy * ty, side = Math.sign(dy * tx - dx * ty) || 1;
  let culprit = null;
  if (Math.abs(along) > 14) culprit = along > 0 ? a : b;
  else {
    const la = (a.vy * tx - a.vx * ty) * side, lb = -(b.vy * tx - b.vx * ty) * side; // (how fast each moved towards the other)
    if (Math.abs(la - lb) > .4) culprit = la > lb ? a : b;
  }
  const pk = penKind(opts.penHit ?? 1), key = 'st' + [a.name, b.name].sort().join();
  if (culprit && (opts.bwFlag ?? 1) === 1 && hard > 2.9 && hard <= [4.4, 3.6, 3.1][opts.penStrict ?? 1] && !sc && !fcy && step > GO + 600 && !culprit.bwHit && (culprit !== car || opts.penYou !== 0)) { culprit.bwHit = true; bwFlag(culprit, 'causing contact'); } // (a smaller hit: a warning first)
  if (culprit && pk && hard > [4.4, 3.6, 3.1][opts.penStrict ?? 1] && !sc && !fcy && step > GO + 600 && (culprit !== car || opts.penYou !== 0) && step - (passLog.get(key) ?? -1e9) > 600) {
    passLog.set(key, step); penalise(culprit, pk[0], `causing a collision with ${(culprit === a ? b : a) === car ? 'you' : (culprit === a ? b : a).name}`, pk[1]); // (the stewards: the car to blame)
  }
  const amt = clamp(.15 + (hard - 2.5) * .25, .15, .8) * (1 - .5 * wet); // (a bigger hit, a bigger grudge; in the wet they're more forgiving)
  const where = placeName(b.idx), at = where ? ' at ' + where : ''; // (for the grudge history)
  if (culprit) { const v = culprit === a ? b : a; if (hard > 3) v.hitBy = { by: culprit.name, at: step }; addGrudge(v, culprit, amt, (hard > 4.2 ? 'a big hit' : hard > 3.2 ? 'a hit' : 'contact') + at); if (hard > 3) aiRadio(v, 'hit', { b: culprit }, .7); if (culprit === car) memHit(v, amt); } // (the victim tells the team, and remembers it was you; if it puts them out, a grid penalty for the culprit)
  else { addGrudge(a, b, amt / 2, 'a coming-together' + at); addGrudge(b, a, amt / 2, 'a coming-together' + at); } // six of one, half a dozen of the other
}
// AI memory (Rules > AI drivers > Memory): run into a driver and they remember it, race after race (stats.drivers[name].beef,
// fading each race: quickly, or slowly). Next time they start with a grudge against you, and a big one never quite cools
// all race (memYou: its floor): they attack you, block you and squeeze you. Getting past you settles some of it.
function memHit(v, amt) {
  if (!(opts.aiMemory ?? 1) || !v || !v.cfg || mode !== 'race') return;
  const dr = stats.drivers || (stats.drivers = {}), d = dr[v.name] || (dr[v.name] = { r: 0, ahead: 0, w: 0 });
  d.beef = +Math.min(1.5, (d.beef || 0) + amt * .8).toFixed(3); d.beefAt = T.name;
}
function memStart() { // (at the start: who remembers what)
  if (!(opts.aiMemory ?? 1) || mode !== 'race' || !car || !stats.drivers) return;
  let top = null;
  for (const c of ais) {
    const d = stats.drivers[c.name]; if (!d || !(d.beef > .15) || !c.grudge) continue;
    c.memYou = Math.min(.9, d.beef * .7); c.grudge.You = Math.max(c.grudge.You || 0, Math.min(1.2, d.beef)); c.gpeak.You = Math.max(c.gpeak.You || 0, c.grudge.You);
    if (!top || d.beef > stats.drivers[top.name].beef) top = c;
  }
  if (top) say(`😠 ${top.name} remembers your last run-in${stats.drivers[top.name].beefAt ? ' at ' + stats.drivers[top.name].beefAt : ''}`, '#ff7a5a');
}
function addGrudge(c, o, amt, why) {
  if (!c.grudge || c.out || o.out) return; // (only the AI hold grudges: yours are up to you)
  const was = c.grudge[o.name] || 0, now = Math.min(1.5, was + amt * (c.cfg.pe?.grudge || 1));
  c.grudge[o.name] = now; c.gpeak[o.name] = Math.max(c.gpeak[o.name] || 0, now); grudgeNote(c, o, now, why);
  if (was < GRUDGE_ON && now >= GRUDGE_ON && step - (c.madSaid ?? -1e9) > 600) {
    c.madSaid = step; c.mad = o.name; if (o === car) unlock('nemesis');
    const text = `😠 ${c.name} is furious with ${o === car ? 'you' : o.name}!`;
    say(text, '#ff7a5a'); talk(o === car ? 'furiousYou' : 'furious', { a: c.name, b: o.name }, 2); aiRadio(c, 'mad', { b: o }, .5);
    if (watching() && specCam === 'tv') { specTarget = c; caption = text; tvNext = step + 300; } // (the TV director follows the angry one)
  }
}
function grudgeTick() { // twice a second: grudges cool off, and each driver goes after the car they're angriest with (if still running)
  for (const c of ais) {
    if (!c.grudge) continue;
    let top = null, tv = GRUDGE_ON;
    for (const k in c.grudge) {
      const v = c.grudge[k] = Math.max(k === 'You' ? c.memYou || 0 : 0, c.grudge[k] - 30 * .00013 / (c.cfg.pe?.grudge || 1)); // (a remembered grudge against you never quite cools)
      if (v <= 0) { delete c.grudge[k]; continue; }
      if (v >= tv && cars.some(o => o.name === k && !o.out && !o.done)) { top = k; tv = v; }
    }
    c.mad = top;
  }
}
function collide() {
  if (rolling) return; // (the formation lap: everyone's careful, nobody touches)
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d === 0 || d >= 26 || inLane(a) || inLane(b) || apart(a, b) || a.gone || b.gone || a.elim || b.elim) continue; // no contact in the pit lane, or over/under a bridge
    if (a.out && b.out) continue;
    const ka = a.out ? 0 : b.out ? 1 : .5, kb = 1 - ka; // a wreck doesn't budge: the other car takes all of the bump
    const nx = dx / d, ny = dy / d, push = 26 - d;
    a.x -= nx * push * ka; a.y -= ny * push * ka; b.x += nx * push * kb; b.y += ny * push * kb;
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rv < 0) {
      if (rv < -2.5 && racing() && step > GO + 120 && !simulating) blame(a, b, -rv); // (before the bump changes how they're moving)
      a.vx += nx * rv * ka; a.vy += ny * rv * ka; b.vx -= nx * rv * kb; b.vy -= ny * rv * kb;
      if ((a === car || b === car) && rv < -2) { car.touched = true; shake = Math.max(shake, 5); beep(110, .1, 'sawtooth', .06); rumble(.45, 100); }
      if (rv < -2.5 && racing() && step > GO + 120) { // contact! (said once per pair every few seconds)
        const key = 'hit' + [a.name, b.name].sort().join();
        if (step - (passLog.get(key) ?? -1e9) > 300 && mates(a, b) && !a.out && !b.out) { chatter(`😬 Teammates ${a === car ? 'you' : a.name} and ${b === car ? 'you' : b.name} have touched! The team won't be happy`, '#ff7a5a'); if (a === car || b === car) radio('Careful! That is your teammate.'); }
        if (step - (passLog.get(key) ?? -1e9) > 300) {
          passLog.set(key, step); chatter(`💥 Contact between ${a === car ? 'you' : a.name} and ${b === car ? 'you' : b.name}!`);
          talk('contact', { a: a === car ? 'you' : a.name, b: b === car ? 'you' : b.name }, 1);
        }
      }
      if (rv < -3) { addDamage(a, (-rv - 3) * .03, b.x, b.y); addDamage(b, (-rv - 3) * .03, a.x, a.y); if (rv < -4) mark(a, 3, `Contact: ${dn(a.name)} and ${dn(b.name)}`); } // heavy contact
    }
  }
}

function progress(c, go) {
  if (T.arena) { c.idx = trackIdx(c); setFr(c); c.level = 0; c.inPit = false; if (go && !c.done) c.lapStep++; return; } // (an arena: no laps)
  const bi = trackIdx(c);
  for (let k = 1; k <= 3; k++) if (Math.abs(bi - k * N / 4) < 12) c.cp[k - 1] = 1;
  if (bridge && Math.abs(bi - bridge.mid) < 12) c.cp[3] = 1;
  const fwd = bi - c.idx < -N / 2, back = bi - c.idx > N / 2;
  c.idx = bi; setFr(c); // update position before lapDone so standings are right at the moment of crossing
  if (fwd) { c.cross++; if (go && c.cp.every(v => v) && !c.outLap && !redFlag) lapDone(c); else { if (c.outLap && c.cp.every(v => v)) c.outLap = false; c.sec = 0; c.secStart = c.lapStep; c.lapBad = null; if (mode === 'quali' || mode === 'trial') { c.lapStep = c.secStart = 0; if (c === car) { c.split = []; rec = []; if (testDay) testDay.mixed = false; } } } c.cp = freshCp(); }
  if (go) { // sectors: a third of the lap each
    const sn = bi >= secIdx[2] ? 2 : bi >= secIdx[1] ? 1 : 0;
    if (c.sec < 0) { c.sec = sn; c.secStart = c.lapStep; }
    else if (sn === c.sec + 1) { endSector(c, c.sec, c.lapStep - c.secStart); c.sec = sn; c.secStart = c.lapStep; }
  }
  else if (back) c.cross--;
  c.level = levelOf(c);
  c.inPit = c.x > pit.bb[0] && c.y > pit.bb[1] && c.x < pit.bb[2] && c.y < pit.bb[3] && pit.path.some(p => p.full && (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < 32 * 32);
  if (!go) return;
  if (c === car && !c.done && c.split[bi] === undefined) c.split[bi] = c.lapStep; // (when you first reached each point this lap)
  if (!c.done) c.lapStep++;
  // Live timing: the first car to reach each point stamps the time; everyone else's gap is measured against it
  const sc = c.cross * N + c.idx;
  if (sc > c.maxS) {
    for (let s = c.maxS + 1; s <= sc; s++) if (passT[s] === undefined) passT[s] = step;
    c.gap = (step - passT[sc]) / 60; c.maxS = sc;
  }
}
const setFr = c => { const p = P[c.idx]; c.fr = clamp(((c.x - p.x) * Math.cos(ang[c.idx]) + (c.y - p.y) * Math.sin(ang[c.idx])) / (seglen[c.idx] || 1), -.49, .99); }; // (how far past its track sample a car is: two cars at the same sample in the right order)
const score = c => c.done ? 1e9 - finishers.indexOf(c) : c.out ? -1e7 + (c.frozen ?? c.cross * N + c.idx) : c.cross * N + c.idx + (c.fr || 0); // wrecks last (the eliminated: where they were)
const standings = () => [...cars].sort((a, b) => score(b) - score(a));
const position = c => standings().indexOf(c) + 1;
function gapText(c, lead) {
  if (c.done) return c === finishers[0] ? '🏁 Win' : c.dhWith === finishers[0] ? '🏁 =' : `+${((fT(c) - fT(finishers[0])) / 60).toFixed(3)} 🏁`;
  if (c.elim) return `OUT L${c.elim}`; // (eliminated after that lap)
  if (c.out) return c.gone ? 'OUT' : '🔥 OUT';
  if (c === lead) return step > GO ? `Lap ${Math.min(c.laps + 1, LAPS)}` : '';
  const down = Math.floor((lead.maxS - c.maxS) / N);
  return down >= 1 ? `+${down} lap${down > 1 ? 's' : ''}` : step > GO ? `+${c.gap.toFixed(2)}` : '';
}

const lateral = c => (c.y - P[c.idx].y) * Math.cos(ang[c.idx]) - (c.x - P[c.idx].x) * Math.sin(ang[c.idx]); // + = right of centreline
