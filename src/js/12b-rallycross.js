// ---- Rallycross (MODES > Modes: Rallycross, RX championship; Options > Modes > Rallycross). v103, the full update:
// the circuits built for it (Hollowmere, Frostvik, Côte Rouge, Pedreira: stretches of dirt, a joker loop that's a route of
// its own round an island of hay bales, jumps), the RX cars (a four-wheel-drive Supercar with launch control and anti-lag,
// or the slower Lites), the handbrake, rallycross starts (side by side in rows; a jump start costs you), the full event
// (Q1 to Q4: heats of five, every heat timed against the others; semi-finals of six; a six-car final), the RX championship
// (four meetings, the last one in the snow on studded tyres), dust clouds that hide the cars behind (mud in the wet), the
// dirt changing over a meeting (a line cleans up, ruts dig in, gravel is dragged onto the tarmac), the joker as strategy
// (radio calls, the TV graphic, a 🃏 on the tower, the commentators). On any other circuit, rallycross still works as it
// did: a circuit dressed for it (stretches of dirt, the joker a marked lane down one side of a straight).
let rx = null, rxS = null, rxT = null; // (this race's rallycross; the AI's corner speeds on the dirt; the circuit's own layout: see rxGeom)
const RX_JV = 5.45, RX_PEN = 10, RX_JW = 84; // (the joker lane's limit, ~120 km/h; the time for missing the joker; the joker loop's width)
const rxIds = ['rx', 'rxchamp'];
const rxOn = () => !!chal && rxIds.includes(chal.def.id) && racing();
const rxFull = () => !!chal && chal.def.id === 'rx' && (opts.rxFormat ?? 1) === 1;
const rxChamp = () => !!chal && chal.def.id === 'rxchamp';
const rxHeats = () => (opts.rxHeats ?? 1) + 1;
const rxNQ = () => [2, 4][opts.rxQ ?? 1];
const rxG = () => [.84, .74, .64][opts.rxDirt ?? 1];
const rxPlan = () => (season && season.rx && season.rx.plan[season.round]) || { k: 'heat', n: 1 };
const rxKind = () => rxPlan().k;
const rxFinal = () => !!season && rxKind() === 'final';
const rxModel = () => [5, 6, null][opts.rxCar ?? 0];
const hbNow = () => (opts.hbrake ?? 1) === 2 || ((opts.hbrake ?? 1) === 1 && !!rx); // (the handbrake: rallycross, or every race)
const rxTrk = n => TRACKS.findIndex(t => t.name === n);
const rxTracks = () => TRACKS.map((t, i) => t.rxt ? i : -1).filter(i => i >= 0);
const RXC_ORDER = ['Hollowmere', 'Pedreira', 'Côte Rouge', 'Frostvik']; // (the RX championship: the winter round last)
const RX_QP = 16, RX_SP = [6, 5, 4, 3, 2, 1], RX_FP = [8, 5, 4, 3, 2, 1]; // (the full event's points: heats 16, 15, 14...; semis; the final)

// The circuit's own layout (from loadTrack, with the track: kept in the track cache): the dirt, the joker loop (where it
// leaves and rejoins, which side, its path and its own corner speeds) and the jumps. Positions are given in waypoints
// (3.5: halfway from waypoint 3 to 4), so they stay put the other way round or mirrored.
function rxGeom() {
  rxT = null; const X = T.rxt; if (!X) return;
  const nw = T.wp.length, pw = i => P[i].wp + (P[i].f || 0);
  const at = w => { let bi = 0, bd = Infinity; for (let i = 0; i < N; i++) { let d = Math.abs(pw(i) - w); d = Math.min(d, nw - d); if (d < bd) { bd = d; bi = i; } } return bi; };
  const inR = (i, a, b) => { const x = pw(i); return a <= b ? x >= a && x <= b : x >= a || x <= b; };
  const dirt = new Uint8Array(N); for (let i = 0; i < N; i++) if (X.dirt.some(([a, b]) => inR(i, a, b))) dirt[i] = 1;
  let a = at(X.jk[0]), b = at(X.jk[1]); const s = X.jk[2] * (T.rev ? -1 : 1) * (T.mir ? -1 : 1), D = X.jk[3];
  if (T.rev) [a, b] = [b, a];
  const L = (b - a + N) % N, off = new Float32Array(N), pts = [];
  for (let k = 0; k <= L; k++) { const i = (a + k) % N, u = k / L, q = Math.min(1, Math.min(u, 1 - u) / .3), sm = q * q * (3 - 2 * q); off[i] = s * D * sm; pts.push({ ...offset({ x: P[i].x, y: P[i].y, a: ang[i] }, off[i]), i }); }
  const n = pts.length, hd = pts.map((p, k) => { const q = pts[Math.min(n - 1, k + 1)], o = pts[Math.max(0, k - 1)]; return Math.atan2(q.y - o.y, q.x - o.x); });
  const sl = pts.map((p, k) => k < n - 1 ? Math.hypot(pts[k + 1].x - p.x, pts[k + 1].y - p.y) : 0);
  const v = pts.map((p, k) => { const k0 = Math.max(0, k - 4), k1 = Math.min(n - 1, k + 4); let arc = 0; for (let m = k0; m < k1; m++) arc += sl[m]; return clamp(AI_CORNER * arc / Math.max(1e-3, Math.abs(wrapA(hd[k1] - hd[k0]))), 3.5, 11); });
  rxT = { dirt, jk: { a, b, m: (a + (L >> 1)) % N, s, D, off, pts, v, sl }, jumps: (X.jumps || []).map(at) };
}
const inLoop = (c, i = c.idx) => !!rxT && !!rxT.jk && i != null && ((i - rxT.jk.a + N) % N) <= ((rxT.jk.b - rxT.jk.a + N) % N);
const onJoker = c => inLoop(c) && lateral(c) * rxT.jk.s > TW / 2 - 10; // (out on the joker loop: on the track, for the track limits)
const rxDirtCol = () => T.scenery === 'vineyard' ? [154, 88, 56] : T.scenery === 'desert' ? [176, 146, 104] : [124, 94, 62];
const rgbS = (c, k = 1, a = 1) => `rgba(${c.map(v => clamp(v * k, 0, 255) | 0).join(',')},${a})`;
function rxBuild(c, pal, vis, ph) { // (build(): the joker loop on the surface map and the picture. 0: barriers, run-off, the island; 1: the tarmac)
  if (!rxT || !rxT.jk) return;
  const J = rxT.jk; c.lineCap = c.lineJoin = 'round';
  if (ph === 0) {
    if (vis) { c.lineWidth = RX_JW + 74; c.strokeStyle = pal.wall; polyline(c, J.pts); }
    c.lineWidth = RX_JW + 60; c.strokeStyle = pal.run; polyline(c, J.pts);
    const ins = [], outs = []; // the island: between the circuit's edge and the loop's inside edge, where there's room
    for (const p of J.pts) { const o = Math.abs(J.off[p.i]); if (o - RX_JW / 2 - 8 < TW / 2 + 14) continue; const q = { x: P[p.i].x, y: P[p.i].y, a: ang[p.i] }; ins.push(offset(q, J.s * (TW / 2 + 9))); outs.push(offset(q, J.s * (o - RX_JW / 2 - 6))); }
    if (ins.length > 2) { c.fillStyle = pal.out; c.beginPath(); ins.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); for (let k = outs.length - 1; k >= 0; k--) c.lineTo(outs[k].x, outs[k].y); c.closePath(); c.fill(); }
  } else {
    if (vis) { c.lineWidth = RX_JW + 4; c.strokeStyle = '#eee'; polyline(c, J.pts); }
    c.lineWidth = RX_JW; c.strokeStyle = pal.asph; polyline(c, J.pts);
  }
}
function rxPaint(v) { // (on the track's picture: the dirt, its ruts and stones; the joker loop's markings; the jumps)
  const dc = rxDirtCol(), R = rng(nameHash(T.name) + 103), runsOf = test => { v.beginPath(); let on = false; for (let i = 0; i <= N; i++) { const k = i % N; if (test(k)) { on ? v.lineTo(P[k].x, P[k].y) : v.moveTo(P[k].x, P[k].y); on = true; } else on = false; } v.stroke(); };
  v.save(); v.lineCap = 'butt'; v.lineJoin = 'round';
  v.lineWidth = TW + 22; v.strokeStyle = rgbS(dc, .8); runsOf(k => rxT.dirt[k]); // (the dirt runs right out over the kerbs)
  v.lineWidth = TW + 6; v.strokeStyle = rgbS(dc); runsOf(k => rxT.dirt[k]);
  for (let i = 0; i < N; i++) { // stones and loose bits
    if (!rxT.dirt[i]) continue;
    for (let k = 0; k < 26; k++) { const p = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, (R() - .5) * (TW + 4)), q = R(); v.fillStyle = q < .5 ? rgbS(dc, 1.18, .55) : rgbS(dc, .7, .45); v.fillRect(p.x + (R() - .5) * 14, p.y + (R() - .5) * 14, 1.5 + R() * 2.5, 1.5 + R() * 2); }
  }
  v.lineWidth = 9; v.strokeStyle = rgbS(dc, .72, .5); for (const o of [-26, 26]) { v.beginPath(); let on = false; for (let i = 0; i <= N; i++) { const k = i % N; if (rxT.dirt[k]) { const p = offset({ x: P[k].x, y: P[k].y, a: ang[k] }, o + Math.sin(k * .3) * 3); on ? v.lineTo(p.x, p.y) : v.moveTo(p.x, p.y); on = true; } else on = false; } v.stroke(); } // (two ruts, worn in)
  if (rxT.jk) { // the joker loop: yellow lines down both edges, JOKER at the half-way, an arrow board where it leaves
    const J = rxT.jk; v.setLineDash([16, 12]); v.strokeStyle = '#ffd84a'; v.lineWidth = 3;
    for (const sd of [-1, 1]) { v.beginPath(); J.pts.forEach((p, k) => { const q = offset({ x: p.x, y: p.y, a: ang[p.i] }, sd * (RX_JW / 2 - 5)); k ? v.lineTo(q.x, q.y) : v.moveTo(q.x, q.y); }); v.stroke(); }
    v.setLineDash([]);
    const m = J.pts[J.pts.length >> 1]; v.save(); v.translate(m.x, m.y); v.rotate(ang[m.i] + (Math.cos(ang[m.i]) < 0 ? Math.PI : 0)); /* (the right way up) */ v.font = 'bold 22px system-ui'; v.textAlign = 'center'; v.fillStyle = 'rgba(255,216,74,.9)'; v.fillText('JOKER', 0, 8); v.restore();
    const e = J.pts[Math.min(J.pts.length - 1, 4)], bp = offset({ x: P[e.i].x, y: P[e.i].y, a: ang[e.i] }, -J.s * (TW / 2 + 26));
    v.save(); v.translate(bp.x, bp.y); v.rotate(ang[e.i]); v.fillStyle = '#111'; v.fillRect(-10, -16, 20, 32); v.fillStyle = '#ffd84a'; v.beginPath(); v.moveTo(-6, -10 * -J.s); v.lineTo(6, 0); v.lineTo(-6, 10 * -J.s); v.closePath(); v.fill(); v.restore();
  }
  for (const i of rxT.jumps) { // a jump: the ramp up lit, the far side in shadow, marker boards each side
    v.save(); v.translate(P[i].x, P[i].y); v.rotate(ang[i]);
    const g = v.createLinearGradient(-40, 0, 26, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(255,245,220,.28)'); g.addColorStop(.68, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    v.fillStyle = g; v.fillRect(-40, -TW / 2 - 2, 66, TW + 4);
    for (const sd of [-1, 1]) { v.fillStyle = '#111'; v.fillRect(-4, sd * (TW / 2 + 16) - 5, 8, 10); v.fillStyle = '#ffd84a'; v.fillRect(-4, sd * (TW / 2 + 16) - 5, 8, 3); v.fillRect(-4, sd * (TW / 2 + 16) + 2, 8, 3); }
    v.restore();
  }
  v.restore();
}
function rxDress(v) { // (after the scenery: catch fencing along the dirt, hay bales round the joker island, spectator banks, the big screen)
  const R = rng(nameHash(T.name) + 31);
  v.save(); v.lineCap = 'round';
  for (let i = 0; i < N; i += 2) { // catch fencing: posts and mesh just outside the run-off on the dirt stretches
    if (!rxT.dirt[i]) continue;
    for (const sd of [-1, 1]) { const p = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, sd * (ro[i] + 9)); if (surf(p.x, p.y) !== 4 || inStand(p.x, p.y) || (rxT.jk && inLoop(null, i) && sd === rxT.jk.s)) continue; v.fillStyle = 'rgba(70,70,70,.55)'; v.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); if (i % 6 === 0) { v.fillStyle = '#5a4630'; v.fillRect(p.x - 2, p.y - 2, 4, 4); } }
  }
  if (rxT.jk) { const J = rxT.jk; for (let k = 2; k < J.pts.length - 2; k += 2) { const p = J.pts[k], o = Math.abs(J.off[p.i]); if (o - RX_JW / 2 < TW / 2 + 24) continue; for (const e of [TW / 2 + 15, o - RX_JW / 2 - 12]) { const q = offset({ x: P[p.i].x, y: P[p.i].y, a: ang[p.i] }, J.s * e); v.save(); v.translate(q.x, q.y); v.rotate(ang[p.i]); v.fillStyle = '#d9b94a'; v.beginPath(); v.roundRect(-7, -4, 14, 8, 2); v.fill(); v.strokeStyle = 'rgba(120,90,20,.6)'; v.lineWidth = 1; for (let x = -4; x <= 4; x += 4) { v.beginPath(); v.moveTo(x, -4); v.lineTo(x, 4); v.stroke(); } v.restore(); } } } // (hay bales: both edges of the island)
  let banks = 0; // spectator banks: grassy mounds outside the corners, people on top
  for (let t = 0; t < 400 && banks < 4; t++) {
    const i = (R() * N) | 0; if (!corner[i]) continue;
    const sd = -Math.sign(turn[i]) || 1, c = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, sd * (ro[i] + 70)), r = 46;
    if (!allOut([[c.x, c.y], [c.x + r, c.y], [c.x - r, c.y], [c.x, c.y + r], [c.x, c.y - r]]) || nearPit(c.x, c.y, 160)) continue;
    let near = false; for (let j = 0; j < N; j += 3) if ((P[j].x - c.x) ** 2 + (P[j].y - c.y) ** 2 < (ro[j] + r + 14) ** 2) { near = true; break; } if (near) continue;
    banks++; v.save(); v.translate(c.x, c.y); v.rotate(ang[i]);
    const g = v.createRadialGradient(-10, -10, 4, 0, 0, r * 1.4); g.addColorStop(0, shade(T.pal.run, .12)); g.addColorStop(1, shade(T.pal.run, -.25)); v.fillStyle = g; v.beginPath(); v.ellipse(0, 0, r * 1.5, r, 0, 0, 7); v.fill();
    for (let k = 0; k < 70; k++) { const a = R() * 7, d = Math.sqrt(R()) * .85; v.fillStyle = ['#e33', '#36c', '#fd3', '#fff', '#3a3', '#f80', '#222'][(R() * 7) | 0]; v.beginPath(); v.arc(Math.cos(a) * r * 1.5 * d, Math.sin(a) * r * d, 2.2, 0, 7); v.fill(); }
    v.restore();
  }
  { // the big screen, behind the start line on the outside
    const i = 0, sd = -pit.side, c = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, sd * (ro[i] + 40));
    if (allOut([[c.x, c.y], [c.x + 30, c.y], [c.x - 30, c.y]])) { v.save(); v.translate(c.x, c.y); v.rotate(ang[i]); v.fillStyle = '#222'; v.fillRect(-34, -6, 68, 12); v.fillStyle = '#3c78c8'; v.fillRect(-31, -4, 62, 8); v.fillStyle = '#111'; v.fillRect(-26, 6, 4, 8); v.fillRect(22, 6, 4, 8); v.restore(); }
  }
  v.restore();
}
function rxKit(g, M) { // (carSprite: the bits that make it a rallycross car)
  const [wsF, wsB] = M.cab;
  g.fillStyle = '#16171b'; g.beginPath(); g.roundRect(wsB - 3.4, -1.7, 2.8, 3.4, .8); g.fill(); // (the roof scoop)
  g.fillStyle = 'rgba(0,0,0,.5)'; for (const s of [-1, 1]) g.fillRect(wsF + 2.4, s * 3.2 - .5, 4.4, 1); // (bonnet vents)
  g.fillStyle = '#0d0e10'; for (const s of [-1, 1]) g.fillRect(-14.4, s > 0 ? 9 : -10.3, 1.4, 1.3); // (mud flaps)
  g.fillStyle = '#ff7a1a'; g.fillRect(-17.7, -.9, .8, 1.8); // (the tow hook)
}

// ---- The race: rxReset (from reset, every race), rxTick (every step), and the drawing
function rxReset() {
  rx = null; rxS = null;
  const on = rxOn(); if (!on && !rxT) return;
  let dirt, jk = null;
  if (rxT) { dirt = rxT.dirt; if (on && (opts.rxJoker ?? 1)) jk = { a: rxT.jk.a, b: rxT.jk.b, m: rxT.jk.m, s: rxT.jk.s, loop: true }; }
  else { // (any circuit, dressed for it: three stretches of dirt, the joker a marked lane down the straightest stretch)
    const R = rng(nameHash(T.name + '#rx')), seg = (a, len) => { for (let k = 0; k < len; k++) dirt[(a + k) % N] = 1; }; dirt = new Uint8Array(N);
    for (let s = 0; s < 3; s++) seg(Math.floor((.12 + s * .29 + R() * .08) * N), Math.floor(N * (.1 + R() * .06)));
    let jb = -1, best = Infinity; const L = Math.floor(N * .07);
    for (let a = Math.floor(N * .18); a < N * .75; a += 4) { let t = 0; for (let k = 0; k < L; k++) t += Math.abs(turn[(a + k) % N]); if (t < best) { best = t; jb = a; } }
    if (opts.rxJoker ?? 1) jk = { a: jb, b: (jb + L) % N, m: (jb + (L >> 1)) % N, s: 1 };
  }
  const w = on ? rxWx() : {}, m = on ? rxModel() : null, ex = new Float32Array(N);
  for (let i = 0; i < N; i++) if (dirt[(i - 1 + N) % N] && !dirt[i]) for (let k = 0; k < 14; k++) { const j = (i + k) % N; if (dirt[j]) break; ex[j] = Math.max(ex[j], 1 - k / 14); } // (just off the dirt: gravel dragged onto the tarmac)
  rx = { on, dirt, jk, snow: !!w.snow, studs: !!w.snow && (opts.rxStuds ?? 1) === 1, flakes: [], dust: [], exit: ex, evo: rxEvoGet(), lc: m != null, m, said: {} };
  const g = Math.sqrt(rxG()); rxS = new Float32Array(N); for (let k = 0; k < N; k++) rxS[k] = (dirt[k] ? g : 1) * (rx.snow ? (rx.studs ? .93 : .86) : 1);
  for (const c of cars) { c.air = 0; c.landT = 0; c.rxPi = c.idx; c.rxL = 0; c.hbV = 0; c.inDust = -99; }
  if (!on) return;
  if (m != null) for (const c of cars) { c.liv = { ...(c.liv || {}), model: m }; c.bop = { ...MODELS[m].bop }; } // (everyone in the same rallycross car)
  if (jk) for (const c of cars) { c.jk = false; c.jkC = 0; c.jkNeed = 1; c.jkIn = false; c.jkGo = false; c.jkPen = false; c.jkWarn = false; c.rxStuck = 0; c.jkLap = Math.floor(Math.random() * Math.max(1, LAPS - 1)); }
  const js = opts.rxJS ?? 1; for (const c of ais) c.rxJump = js > 0 && Math.random() < .025; // (now and then an AI driver jumps the start)
  rxAnnounce();
  if (rx.snow) say(`❄ Snow at the rallycross!${rx.studs ? ' Studded tyres on.' : ''}`, '#dff');
  else if (wet > .3) say('🌧 Rain at the rallycross: the dirt is mud', '#9cf');
}
function rxAnnounce() {
  const p = rxPlan(), E = season && season.rx;
  if (rxChamp()) say(`🏆 RX championship · round ${(p.ev | 0) + 1}/4 · ${T.name}${T.rxt && T.rxt.winter ? ' (the winter round)' : ''} · ${p.k === 'final' ? 'THE FINAL (grid: the heat result)' : 'the heat'}`, '#ffd84a');
  else if (rxFull() && E) {
    if (p.k === 'q') { const H = E.heats[season.round] || [], h = H.findIndex(g => g.includes('You')) + 1; say(`🏁 Q${p.n} · heat ${h} of ${H.length}: every heat is timed, and ranked against the others`, '#ffd84a'); }
    else if (p.k === 'semi') say('🏁 Semi-final: the top three go through to the final', '#ffd84a');
    else { say('🏆 THE FINAL: six cars, one winner', '#ffd84a'); talk('rxFinal', {}, 2); }
  } else if (p.k === 'final') { say('🏆 THE FINAL: the grid in points order, double points', '#ffd84a'); talk('rxFinal', {}, 2); }
}
const rxWx = () => (season && season.rx && season.rx.wx[rxPlan().ev | 0]) || {};
function rxEvoGet() { if (!(opts.rxEvo ?? 1)) return 0; const E = season && season.rx; return E ? E.evo[T.name] ?? .1 : .15; }
const inJoker = (c, i = c.idx) => !!rx && !!rx.jk && i != null && ((i - rx.jk.a + N) % N) <= ((rx.jk.b - rx.jk.a + N) % N);
function rxGrip(c) { // x grip: the dirt (its clean line, as it evolves), gravel dragged onto the tarmac, the snow, a heavy landing
  if (!rx || c.idx == null) return 1;
  const i = c.idx; let g = 1;
  if (rx.dirt[i]) { g = rxG(); if (rx.evo && rubOff) g *= Math.abs(lateral(c) - rubOff[i]) < 42 ? 1 + .09 * rx.evo : 1 - .05 * rx.evo; }
  else if (rx.exit[i] && rx.evo) g *= 1 - .08 * rx.evo * rx.exit[i];
  if (rx.snow) g *= rx.studs ? .86 : .74;
  if (c.landT > step) g *= .78;
  return g;
}
function rxLane(c) { // (the AI: into the joker on the lap they've picked; the last lap at the latest)
  if (!rx || !rx.jk) return;
  if (c.jk) { if (!inJoker(c)) c.jkGo = false; return; }
  if (c.laps < c.jkLap && LAPS - c.laps > 1) return;
  const toA = (rx.jk.a - c.idx + N) % N;
  if (rx.jk.loop) { if (toA < 90 || inJoker(c)) c.jkGo = true; return; }
  if (toA < 60 || inJoker(c)) { c.laneT = rx.jk.s * LANE * .75; c.hold = 20; }
}
function rxAim(c, j) { // (aiDrive: the lateral to aim at, at sample j: round the joker loop when taking it)
  const J = rxT && rxT.jk; if (!J || !rx || !rx.jk || !rx.jk.loop) return c.lane;
  if (!(c.jkGo || (inLoop(c) && lateral(c) * J.s > TW / 2 + 8)) || !inLoop(null, j)) return c.lane;
  return J.off[j];
}
function rxVt(c, vt) { // (aiDrive: rallycross speeds: easing off before a jump (less air, landed pointing the right way); the joker)
  if (rxT && rxT.jumps.length && (opts.rxJumps ?? 1)) for (const j of rxT.jumps) { const d = (cum[j] - cum[c.idx] + trackLen) % trackLen; if (d < 220) vt = Math.min(vt, 8.4); }
  return rx.jk ? rxJkVt(c, vt) : vt;
}
function rxJkVt(c, vt) { // (slow for the joker: the lane's limit, or the loop's bends)
  if (!rx.jk.loop) return inJoker(c) && lateral(c) * rx.jk.s > 18 ? Math.min(vt, RX_JV) : vt;
  const J = rxT.jk, ins = inLoop(c) && lateral(c) * J.s > TW / 2 + 8;
  if (!c.jkGo && !ins) return vt;
  let k = inLoop(c) ? (c.idx - J.a + N) % N : 0, d = inLoop(c) ? 0 : (cum[J.a] - cum[c.idx] + trackLen) % trackLen;
  if (d > 500) return vt;
  for (; k < J.v.length && d < 400; k++) { vt = Math.min(vt, Math.sqrt(J.v[k] ** 2 + 2 * AI_DECEL * d)); d += J.sl[k] || 15; }
  return vt;
}
function rxTakeoff(c) { // off a jump: how long in the air goes with the speed
  const k = [0, .8, 1.25][opts.rxJumps ?? 1], v = Math.abs(c.f); if (!k || v < 4 || c.inPit) return;
  c.air = c.air0 = Math.round(clamp(v * 1.45 * k, 4, 22)); c.airV = v * k;
  if (c.airV > 9.5 && (c === car || (racing() && position(c) <= 3 && Math.random() < .3)) && step - (rx.said.jump ?? -1e9) > 600) { rx.said.jump = step; talk(c === car ? 'youJump' : 'rxJump', { a: c.name }, 1); }
}
function rxFly(c, st) { // (physics, in the air: no grip; only a touch of steering: it carries on where it was going)
  c.air--; c.steer += ((st || 0) - c.steer) * .25;
  const da = c.steer * .012 * Math.sign(c.f || 1), ca = Math.cos(da * .6), sa = Math.sin(da * .6), vx = c.vx; c.a += da; c.vx = vx * ca - c.vy * sa; c.vy = vx * sa + c.vy * ca;
  c.x += c.vx; c.y += c.vy; c.vx *= .997; c.vy *= .997; c.f = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a); c.brake = false; c.slip = 0;
  if (c.air <= 0) rxLand(c);
}
function rxLand(c) { // back down: a thump, a cloud of dust; a big one costs grip for a moment (and maybe a little damage)
  const v = c.airV || 0, hard = v > 8.5, col = rx && rx.snow ? '235,240,248' : rgbS(rxDirtCol(), 1.1, 1).slice(5, -3);
  c.landT = step + (hard ? 30 : 14);
  for (let k = 0; k < (hard ? 10 : 5); k++) parts.push({ x: c.x + rnd(-14, 14), y: c.y + rnd(-10, 10), vx: rnd(-1.2, 1.2) + c.vx * .2, vy: rnd(-1.2, 1.2) + c.vy * .2, life: 40, max: 40, c: col, smoke: true });
  if (hard) { c.a += rnd(-1, 1) * .025; if ((opts.rxJumpDmg ?? 1) && v > 9.8) addDamage(c, .03 * (v - 9.8)); }
  if (c === car) { shake = Math.max(shake, hard ? 6 : 3); rumble(hard ? .6 : .3, 140); beep(60, .08, 'sine', .07); }
}
function rxLift(c, fn) { // (drawRacer: a car in the air, bigger, its shadow left behind on the ground)
  const t = 1 - c.air / (c.air0 || 1), h = Math.sin(Math.PI * t) * Math.min(1, (c.airV || 6) / 10), s = 1 + .2 * h, keep = carSh;
  carSh = [keep[0] + 14 * h, keep[1] + 14 * h, keep[2]];
  ctx.save(); ctx.translate(c.x, c.y); ctx.scale(s, s); ctx.translate(-c.x, -c.y); fn(); ctx.restore(); carSh = keep;
}
function rxHand(c, f, l, l0) { // (physics: the handbrake locks the rear wheels: the back lets go and swings round, and it slows)
  const k = c.hb;
  l += (l0 - l) * .6 * k;
  if (Math.abs(f) > .5) f -= Math.sign(f) * Math.min(Math.abs(f) - .5, .045 * k);
  c.a += c.steer * .042 * k * Math.min(1, Math.abs(f) / 4) * Math.sign(f);
  if (Math.abs(f) > 2 && Math.random() < .45) puff(c, rx && c.idx != null && rx.dirt[c.idx] ? rgbS(rxDirtCol(), 1.15, 1).slice(5, -3) : smokeOf(c), 26);
  return [f, l];
}
function rxJumpStart(c) { // a jump start (Options > Modes > Rallycross): three seconds, or a second joker to take
  const k = opts.rxJS ?? 1; if (!k || !rx || !rx.on) return;
  if (c !== car) { chatter(`🚦 Jump start: ${c.name}!`, '#f96'); talk('rxJS', { a: c.name }, 1); }
  if (k === 2 && rx.jk) { c.jkNeed = 2; c.jk = false; if (c === car) say('🃏 Jump start: two jokers for you this race', '#f96'); }
  else penalise(c, 3, 'a jump start', 'time');
}
function rxTick() {
  const J = rx.jk, dk = [0, 1, 1.8][opts.rxDust ?? 1], dc = rgbS(rxDirtCol(), 1.15, 1).slice(5, -3);
  if (rx.on && step === GO) for (const c of ais) if (c.rxJump) rxJumpStart(c);
  for (const c of cars) {
    if (c.gone || c.idx == null) continue;
    if (rxT && rxT.jumps.length && !c.out && !(c.air > 0) && c.rxPi != null && step > GO) for (const j of rxT.jumps) { const a = (j - c.rxPi + N) % N, b = (c.idx - j + N) % N; if (a > 0 && a < 10 && b < 10 && Math.abs(lateral(c)) < TW / 2 + 10) rxTakeoff(c); }
    c.rxPi = c.idx;
    if (c.out) continue;
    if (J) { // the joker: counted at its half-way, out in the lane (or round the loop)
      const inL = inJoker(c) && lateral(c) * J.s > (J.loop ? rxT.jk.D * .5 : 18);
      if (!J.loop && inL && c.f > RX_JV) c.f = Math.max(RX_JV, c.f - .22); // (the tight lane: slow)
      if (!inJoker(c)) c.jkIn = false;
      else if (inL && !c.jkIn && ((c.idx - J.m + N) % N) < 25) { c.jkIn = true; c.jkC = (c.jkC || 0) + 1; c.jk = c.jkC >= (c.jkNeed || 1); rxJokerSaid(c); }
      if (c.done && !c.jk && !c.jkPen) { c.jkPen = true; penalise(c, RX_PEN * ((c.jkNeed || 1) - (c.jkC || 0)), 'no joker lap', 'time'); }
      if (c === car && !c.jk && !c.done && LAPS - c.laps === 1 && !c.jkWarn) { c.jkWarn = true; flash = '🃏 Last lap: take the joker!'; flashT = 150; }
    }
    const sp = Math.abs(c.f), fx = Math.cos(c.a), fy = Math.sin(c.a), onDirt = rx.dirt[c.idx] && !onJoker(c) && !c.inPit;
    if (onDirt && sp > 3 && !(c.air > 0)) { // dust, mud or snow off the back
      if (wet > .3) { if (Math.random() < .5 * dk) parts.push({ x: c.x - fx * 16 + rnd(-6, 6), y: c.y - fy * 16 + rnd(-6, 6), vx: -fx * rnd(.5, 2) + rnd(-.8, .8), vy: -fy * rnd(.5, 2) + rnd(-.8, .8), life: 22, max: 22, c: '92,70,48' }); if ((opts.dirt ?? 1) && racing()) c.dirt = Math.min(1, (c.dirt || 0) + .002); }
      else if (rx.snow) { if (Math.random() < .4 * dk) parts.push({ x: c.x - fx * 16, y: c.y - fy * 16, vx: -fx * rnd(.3, 1) + rnd(-.6, .6), vy: -fy * rnd(.3, 1) + rnd(-.6, .6), life: 40, max: 40, c: '240,244,250', smoke: true }); }
      else if (dk && Math.random() < .42 * dk * sp / 11) rx.dust.push({ x: c.x - fx * 18 + rnd(-6, 6), y: c.y - fy * 18 + rnd(-6, 6), vx: c.vx * .2 + rnd(-.3, .3), vy: c.vy * .2 + rnd(-.3, .3), r: rnd(9, 14), life: 0, max: rnd(110, 170) * (dk > 1 ? 1.3 : 1) });
    }
    if (c !== car && rx.on && sp > 3 && sp < 8 && Math.abs(turn[c.idx]) > 1.1) { c.hbV = step + 6; if (onDirt && Math.random() < .3) puff(c, dc, 22); } // (the AI flick the handbrake round the hairpins)
    if (rx.m === 5 && c.brake && sp > 4 && Math.random() < .08 && opts.gfxFx !== 0) parts.push({ x: c.x - fx * 20, y: c.y - fy * 20, vx: -fx * .6, vy: -fy * .6, life: 7, max: 7, c: Math.random() < .5 ? '255,150,40' : '255,220,90' }); // (anti-lag: flames off the throttle)
    if (c.rxL !== c.laps) { if (rx.evo != null && (opts.rxEvo ?? 1) && c.laps > (c.rxL || 0)) { rx.evo = Math.min(1, rx.evo + .0022); if (season && season.rx) season.rx.evo[T.name] = rx.evo; } c.rxL = c.laps; if (c === car && rx.on) rxCall(); }
  }
  if (car && rx.dirt[car.idx] && rx.evo > .25 && Math.abs(car.f) > 4 && !(car.air > 0) && Math.random() < .12 * rx.evo) { const r = rnd(-1, 1) * .012 * rx.evo, ca = Math.cos(r), sa = Math.sin(r), vx = car.vx; car.vx = vx * ca - car.vy * sa; car.vy = vx * sa + car.vy * ca; shake = Math.max(shake, 1.2); } // (the ruts: they tug at the wheel)
  if (rx.dust.length) { // the dust clouds: drifting, spreading, settling; the AI can't see through them
    const wx = windA != null ? Math.cos(windA) * .25 * (windS || 0) : 0, wy = windA != null ? Math.sin(windA) * .25 * (windS || 0) : 0;
    for (const d of rx.dust) { d.life++; d.x += d.vx + wx; d.y += d.vy + wy; d.vx *= .95; d.vy *= .95; d.r += .32; }
    rx.dust = rx.dust.filter(d => d.life < d.max); if (rx.dust.length > 320) rx.dust.splice(0, rx.dust.length - 320);
    for (const c of ais) { if (c.out || c.gone) continue; const px = c.x + Math.cos(c.a) * 40, py = c.y + Math.sin(c.a) * 40; for (const d of rx.dust) { if (d.life < 12) continue; const r = d.r * .7; if ((d.x - px) ** 2 + (d.y - py) ** 2 < r * r) { c.inDust = step; break; } } }
  }
  if (rx.snow) { const v = Math.hypot(VW, VH) / zm / 2; while (rx.flakes.length < 160) rx.flakes.push({ x: cam.x + rnd(-v, v), y: cam.y + rnd(-v, v), z: rnd(.3, 1), t: rnd(0, 7) }); for (const f of rx.flakes) { f.t += .03; f.x += Math.sin(f.t) * .4 + (windA ? Math.cos(windA) * .6 : .3); f.y += .5 + f.z * .5; if (Math.abs(f.x - cam.x) > v || Math.abs(f.y - cam.y) > v) { f.x = cam.x + rnd(-v, v); f.y = cam.y - v * rnd(.8, 1); } } }
}
function rxJokerSaid(c) { // (a joker taken: the flash, the TV graphic, the commentators)
  if (c.jkC > 1 && !c.jk) return;
  if (c === car) { flash = c.jk ? '🃏 Joker lap done' : '🃏 One joker done: one more to take'; flashT = 90; tvShow('🃏 JOKER · ' + dn('You').toUpperCase(), '#c9971c'); if (Math.random() < .6) talk('youJoker', {}, 1); return; }
  if (!racing()) return;
  const p = position(c);
  if (p <= 3 || c === specTarget) tvShow(`🃏 JOKER · ${dn(c.name).toUpperCase()} · P${p}`, '#c9971c');
  if (p <= 4 && Math.random() < .5) talk('joker', { a: c.name }, 1); else if (Math.random() < .4) chatter(`🃏 ${c.name} takes the joker`);
}
function rxCall() { // your engineer on the joker, once a lap at most (Options > Modes > Rallycross: Joker calls)
  if (!(opts.rxCalls ?? 1) || !rx.jk || !car || car.jk || car.done || car.out || step < GO + 60) return;
  const left = LAPS - car.laps; if (left < 2) return;
  const ord = standings(), p = ord.indexOf(car), ahead = ord[p - 1], behind = ord[p + 1], gap = (a, b) => ((alongOf(a) - alongOf(b)) % trackLen + trackLen) % trackLen;
  const dA = ahead ? gap(ahead, car) : Infinity, dB = behind ? gap(car, behind) : Infinity;
  car.rxStuck = ahead && dA < 70 ? (car.rxStuck || 0) + 1 : 0;
  if (ahead && ahead.jk && dA < 120 && !rx.said.jkAhead) { rx.said.jkAhead = ahead.name; radio(`${ahead.name} has used the joker. Stay out and keep the pressure on.`); }
  else if (car.rxStuck >= 1 && ahead && !ahead.jk) radio(`You are stuck behind ${ahead.name}. Take the joker this lap: clear air, and they still have theirs to do.`);
  else if (!ahead && dB > 420) radio('You have the gap. Take the joker this lap.');
  else if (left === 2) radio('Two laps to go and the joker still to do: this lap or the next.');
}
function drawRx(x0, y0, w0, h0) { // (on the ground: snow, the dirt (baked into a rallycross circuit's picture; painted on others), the joker lane, the dirt's evolution)
  if (!rx) return;
  if (rx.snow) { ctx.fillStyle = 'rgba(236,242,250,.42)'; ctx.fillRect(x0, y0, w0, h0); }
  const strip = (test, w, col, off) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.beginPath(); let on = false; for (let i = 0; i <= N; i++) { const k = i % N; if (test(k)) { const p = off ? off[k] : P[k]; if (!on) { ctx.moveTo(p.x, p.y); on = true; } else ctx.lineTo(p.x, p.y); } else on = false; } ctx.stroke(); };
  if (!rxT) {
    strip(k => rx.dirt[k], TW, rx.snow ? '#b9b2a6' : '#8a6a46');
    strip(k => rx.dirt[k] && k % 6 < 3, TW * .5, rx.snow ? 'rgba(140,128,112,.35)' : 'rgba(110,82,52,.45)'); // (ruts)
  }
  if (rx.evo > .05 && rubLine && !opts.classic) { // the meeting so far: a cleaner, darker line through the dirt; gravel dragged out onto the tarmac
    strip(k => rx.dirt[k], 30, `rgba(40,28,18,${(.22 * rx.evo).toFixed(3)})`, rubLine);
    strip(k => rx.exit[k] > .3, TW - 10, rgbS(rxDirtCol(), 1, +(.28 * rx.evo).toFixed(3)));
  }
  if (rx.jk && !rx.jk.loop) {
    const s = rx.jk.s, len = (rx.jk.b - rx.jk.a + N) % N;
    ctx.strokeStyle = 'rgba(255,216,74,.13)'; ctx.lineWidth = TW / 2 - 14; ctx.beginPath(); // (the lane itself, tinted)
    for (let k = 0; k <= len; k++) { const i = (rx.jk.a + k) % N, p = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, s * (TW / 4 + 7)); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke();
    ctx.save(); ctx.setLineDash([14, 10]); ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 3; ctx.beginPath();
    for (let k = 0; k <= len; k++) { const i = (rx.jk.a + k) % N, p = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, s * 14); k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); } ctx.stroke(); ctx.restore();
    const m = rx.jk.m, p = offset({ x: P[m].x, y: P[m].y, a: ang[m] }, s * 40);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang[m] + Math.PI / 2); ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,216,74,.85)'; ctx.fillText('JOKER', 0, 6); ctx.restore();
  }
}
let rxSpr = null; // (one soft dust puff, in this circuit's colour)
function drawRxDust() {
  if (!rx || !rx.dust.length) return;
  const col = rxDirtCol().map((v, k) => Math.round((v + 2 * [228, 214, 190][k]) / 3)).join(); /* (dust: paler than the dirt it's thrown up from) */ if (!rxSpr || rxSpr.col !== col) { const c = mk(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, `rgba(${col},.9)`); gr.addColorStop(.55, `rgba(${col},.5)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); rxSpr = { c, col }; }
  for (const d of rx.dust) { const a = Math.min(1, d.life / 10) * (1 - d.life / d.max) * .62; if (a <= .01) continue; ctx.globalAlpha = a; ctx.drawImage(rxSpr.c, d.x - d.r, d.y - d.r, d.r * 2, d.r * 2); }
  ctx.globalAlpha = 1;
}
function drawRxSnow() { if (!rx || !rx.snow || !rx.on) return; ctx.fillStyle = 'rgba(255,255,255,.85)'; for (const f of rx.flakes) { ctx.globalAlpha = .4 + f.z * .5; ctx.beginPath(); ctx.arc(f.x, f.y, .8 + f.z * 1.4, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
function rxTowerTag(c, x, y) { // (the timing tower: the joker, taken (gold) or still to do (an outline); ×2 after a jump start)
  ctx.beginPath(); ctx.roundRect(x - 6, y - 10, 12, 13, 2.5);
  if (c.jk) { ctx.fillStyle = '#e8b923'; ctx.fill(); txt('J', x, y, F(9, true), '#1a1406', 'center'); }
  else { ctx.strokeStyle = 'rgba(232,185,35,.55)'; ctx.lineWidth = 1.2; ctx.stroke(); txt('J', x, y, F(9, true), 'rgba(232,185,35,.55)', 'center'); }
  if ((c.jkNeed || 1) > 1 && !c.jk) txt('×2', x + 8, y, F(8, true), BAD);
}

// ---- The meeting: the plan (heats, semis, final), who races in each, the grid, the points
function rxNewEvent() {
  const plan = [];
  if (rxChamp()) for (let e = 0; e < RXC_ORDER.length; e++) plan.push({ k: 'heat', n: 1, ev: e }, { k: 'final', ev: e });
  else if (rxFull()) { for (let q = 1; q <= rxNQ(); q++) plan.push({ k: 'q', n: q }); plan.push({ k: 'semi' }, { k: 'final' }); }
  else { for (let h = 1; h <= rxHeats(); h++) plan.push({ k: 'heat', n: h }); plan.push({ k: 'final' }); }
  return { plan, wx: {}, evo: {}, heats: [], hr: {}, K: null, youK: null, qrank: null, semis: null, semiRes: null, finalists: null, final: null, cls: null };
}
function rxSky() { // (beginWeekend: the meeting's weather, rolled once: snow (the winter round), or rain)
  if (!season) return; if (!season.rx) season.rx = rxNewEvent();
  const E = season.rx, ev = rxPlan().ev | 0;
  if (!E.wx[ev]) { const s = opts.rxSnow ?? 1, rn = opts.rxRain ?? 1, win = !!(T.rxt && T.rxt.winter); const snow = s === 2 || (s === 1 && (rxChamp() ? win : Math.random() < (win ? .6 : .3))); E.wx[ev] = { snow, rain: !snow && Math.random() < [0, .2, .45][rn] }; }
  if (E.wx[ev].rain) { opts.weather = 1; wxForce = { rain: true }; }
}
const rxRounds = () => (opts.rxFormat ?? 1) === 1 ? rxNQ() + 2 : rxHeats() + 1;
function rxLapsNow() { const b = [4, 6, 8][opts.rxLaps ?? 0], k = rxKind(); return b + (k === 'final' ? 2 : k === 'semi' ? 1 : 0); }
function rxPick() { // where the meeting is (Options > Modes > Rallycross: Venue)
  const k = opts.rxVenue ?? 0;
  const tk = tmpPrev && 'track' in tmpPrev ? tmpPrev.track : opts.track; // (yours, not the challenge's)
  if (k === 2 && tk < TRACKS.length) return tk;
  if (k === 1) { const pool = trackPool().filter(i => !TRACKS[i].real && !TRACKS[i].alt); return anyOf(pool.length ? pool : trackPool()); }
  return anyOf(rxTracks());
}
const rxOrder = () => { const t = rxPick(); return Array.from({ length: rxRounds() }, () => t); };
const rxChampOrder = () => RXC_ORDER.flatMap(n => [rxTrk(n), rxTrk(n)]);
function rxSlot(k, n) { // (a rallycross grid: side by side in rows; five in a row for a heat, two rows of three for a final of six)
  const per = n <= 5 ? n : n === 6 ? 3 : 4, row = Math.floor(k / per), col = k % per, inRow = Math.min(per, n - row * per), gap = per >= 5 ? 27 : per === 4 ? 31 : 38;
  const lat = (col - (inRow - 1) / 2) * gap, p = atDist(-(60 + row * 46));
  return { ...offset(p, lat), i: p.i, lat };
}
const rxStand = names => { const t = champTable(season).map(r => r[0]); return [...names].sort((a, b) => { const i = t.indexOf(a), j = t.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); }); };
function rxGrid(entries) { // (reset: who's in this race, and in what order)
  if (!season || !season.rx) return;
  const E = season.rx, p = rxPlan(), all = entries.map(e => e.name), place = names => entries.sort((a, b) => { const i = names.indexOf(a.name), j = names.indexOf(b.name); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  if (rxFull()) {
    let names;
    if (p.k === 'q') { if (!E.heats[season.round]) { const o = p.n === 1 ? shuffled(all) : rxStand(all), g = []; for (let i = 0; i < o.length; i += 5) g.push(o.slice(i, i + 5)); if (g.length > 1 && g[g.length - 1].length < 3) g[g.length - 2].push(...g.pop()); E.heats[season.round] = g; } names = E.heats[season.round].find(g => g.includes('You')); }
    else if (p.k === 'semi') { if (!E.semis) { const st = E.qrank || rxStand(all); const top = st.slice(0, 12); E.semis = [top.filter((_, i) => i % 2 === 0), top.filter((_, i) => i % 2)]; } names = E.semis.find(g => g.includes('You')); }
    else names = E.finalists;
    if (!names) return;
    const keep = names.map(n => entries.find(e => e.name === n)).filter(Boolean); entries.splice(0, entries.length, ...keep);
    return;
  }
  if (p.k !== 'final') return;
  place(rxChamp() ? E.hr[p.ev | 0] || all : champTable(season).map(t => t[0])); // (the final: the heat's result / the points so far)
}
const rxTime = c => c.out ? Infinity : !c.done ? 1e5 - c.laps : (fT(c) - GO) / 60 + penOf(c); // (still running at the end: behind everyone who finished)
function rxLearn(order) { // (how quick everyone is here: for timing the heats you're not in)
  const E = season.rx, pace = season.drivers.pace, fin = order.filter(c => !c.out && c.done && c.cfg && pace[c.name]);
  if (fin.length) { const k = fin.map(c => rxTime(c) * pace[c.name] / LAPS).sort((a, b) => a - b)[fin.length >> 1]; E.K = E.K ? E.K * .5 + k * .5 : k; }
  if (car && !car.out && car.done && E.K) { const y = E.K / (rxTime(car) / LAPS); E.youK = E.youK ? E.youK * .5 + y * .5 : y; }
}
function rxSimHeat(names, laps) { // (a heat you're not in: each driver's time from their pace, a little luck, and the odd moment)
  const E = season.rx, pace = season.drivers.pace;
  return names.map(n => { const sk = n === 'You' ? E.youK || 1 : pace[n] || 1; let t = (E.K || 9) * laps / sk * (1 + rnd(-.013, .013)); if (Math.random() < .08) t += rnd(2, 9); if (Math.random() < .012) t = Infinity; return { name: n, t }; }).sort((a, b) => a.t - b.t);
}
function rxPoints(order) { // (awardPoints: this round's points)
  const E = season.rx, p = rxPlan(); if (!E) return;
  rxLearn(order);
  if (!rxFull()) {
    if (p.k === 'final') for (const r of season.last) r.pts *= 2; // (the final counts double)
    else E.hr[p.ev | 0] = order.map(c => c.name); // (the heat's result: the final's grid)
    return;
  }
  const all = [...season.drivers.lineup, 'You'], row = (n, pts, extra) => ({ name: n, col: season.cols[n] || (n === 'You' ? myCol() : nameCol(n)), cls: 0, pts, sp: 0, ...extra });
  const mine = order.map(c => c.name), others = all.filter(n => !mine.includes(n)), by = {};
  const put = rows => { season.last = [...mine.map(n => by[n]).filter(Boolean), ...Object.values(by).filter(r => !mine.includes(r.name))]; };
  if (p.k === 'q') {
    const res = order.map(c => ({ name: c.name, t: rxTime(c) }));
    for (const g of E.heats[season.round]) if (!g.includes('You')) res.push(...rxSimHeat(g, LAPS));
    res.sort((a, b) => a.t - b.t);
    res.forEach((r, i) => by[r.name] = row(r.name, r.t >= 1e5 ? 1 : Math.max(1, RX_QP - i), { t: r.t }));
    put();
    say(`⏱ Q${p.n}: you were ${ordinal(res.findIndex(r => r.name === 'You') + 1)} of ${res.length} on time`, '#ffd84a');
    if (p.n === rxNQ()) { // the heats done: the standings decide the semi-finals
      const tot = n => (season.pts[n] || 0) + (by[n] ? by[n].pts : 0);
      E.qrank = [...all].sort((a, b) => tot(b) - tot(a)); const me = E.qrank.indexOf('You') + 1;
      if (me > 12) { say(`❌ P${me} after the heats: out before the semi-finals`, '#f96'); rxSimRest(by, 'semi'); put(); }
      else say(`✅ P${me} after the heats: through to the semi-finals`, '#9fe0a0');
    }
  } else if (p.k === 'semi') {
    const other = E.semis.find(g => !g.includes('You')) || [], sim = rxSimHeat(other, LAPS).map(r => r.name);
    E.semiRes = [mine, sim];
    for (const s of E.semiRes) s.forEach((n, i) => by[n] = row(n, RX_SP[i] || 0));
    E.finalists = rxFinalists();
    put();
    if (!E.finalists.includes('You')) { say(`❌ P${mine.indexOf('You') + 1} in your semi-final: not through to the final`, '#f96'); rxSimRest(by, 'final'); put(); }
    else say('✅ Through to the FINAL!', '#9fe0a0');
  } else {
    E.final = mine; mine.forEach((n, i) => by[n] = row(n, RX_FP[i] || 0)); put(); E.cls = rxCls();
  }
}
function rxFinalists() { // (the top three of each semi; the grid: the winners first, then the seconds, then the thirds, each by the heats' standings)
  const E = season.rx, q = n => (E.qrank || []).indexOf(n), f = [];
  for (let k = 0; k < 3; k++) f.push(...E.semiRes.map(s => s[k]).filter(Boolean).sort((a, b) => q(a) - q(b)));
  return f;
}
function rxSimRest(by, from) { // (you're out: the rest of the meeting, run without you; it ends this round)
  const E = season.rx, laps = rxLapsNow(), add = (n, v) => { if (by[n]) by[n].pts += v; else by[n] = { name: n, col: season.cols[n] || nameCol(n), cls: 0, pts: v, sp: 0 }; };
  if (from === 'semi') { const top = E.qrank.slice(0, 12); E.semis = [top.filter((_, i) => i % 2 === 0), top.filter((_, i) => i % 2)]; E.semiRes = E.semis.map(g => rxSimHeat(g, laps + 1).map(r => r.name)); for (const s of E.semiRes) s.forEach((n, i) => add(n, RX_SP[i] || 0)); E.finalists = rxFinalists(); }
  E.final = rxSimHeat(E.finalists, [4, 6, 8][opts.rxLaps ?? 0] + 2).map(r => r.name); E.final.forEach((n, i) => add(n, RX_FP[i] || 0));
  E.cls = rxCls(); season.tracks.splice(season.round + 1); // (no more rounds: the meeting's over for you)
  say(`🏆 The final: ${E.final.slice(0, 3).map(dn).join(', ')}`, '#ffd84a');
}
function rxCls() { // the meeting's result: the final, then by the semi-finals, then by the heats' standings
  const E = season.rx, out = [...(E.final || [])], sp = n => { for (const s of E.semiRes || []) { const k = s.indexOf(n); if (k >= 0) return k; } return 99; }, q = n => (E.qrank || []).indexOf(n);
  return out.concat((E.qrank || []).filter(n => !out.includes(n)).sort((a, b) => (sp(a) - sp(b)) || (q(a) - q(b))));
}
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function rxGoal() {
  const p = rxPlan(), pos = car ? position(car) : '?', jk = rx && rx.jk && car && !car.jk ? ' · 🃏 joker to do' : '';
  const what = rxChamp() ? `Round ${(p.ev | 0) + 1}/4 ${p.k === 'final' ? 'final' : 'heat'}` : p.k === 'q' ? `Q${p.n}` : p.k === 'semi' ? 'Semi-final: top 3 go through' : p.k === 'final' ? 'THE FINAL' : `Heat ${p.n}`;
  return `${what} · P${pos}${jk}`;
}
function rxFinish() {
  if (!season || !season.over) return null;
  const E = season.rx;
  if (rxFull() && E && E.cls) { const p = E.cls.indexOf('You') + 1, w = dn(E.cls[0]); return { medal: p === 1 ? 3 : p <= 3 ? 2 : p <= 6 ? 1 : 0, text: p === 1 ? 'You won the final: the rallycross winner!' : p <= 6 ? `P${p} in the final (${w} won it).` : `Out before the final: P${p} overall (${w} won the final).` }; }
  const tbl = champTable(season), p = tbl.findIndex(t => t[0] === 'You') + 1;
  return { medal: p === 1 ? 3 : p <= 3 ? 2 : p <= tbl.length / 2 ? 1 : 0, text: p === 1 ? `${rxChamp() ? 'RX champion' : 'Rallycross winner'}, with ${season.pts.You} points!` : `P${p} on points, ${season.pts.You || 0} (${dn(tbl[0][0])} won with ${tbl[0][1]}).` };
}
Object.assign(CALL, {
  joker: ['{a} takes the joker.', 'Into the joker goes {a}.', 'And {a} has used the joker lap.'],
  youJoker: ['Joker lap done.', 'That is your joker taken.'],
  rxJump: ['Big air for {a}!', '{a} flies over the jump!'], youJump: ['Big air!', 'What a jump!'],
  rxFinal: ['Here we go: the final!', 'Six cars, one winner: it is the final.'],
  rxJS: ['Jump start for {a}: that is a penalty.', '{a} went too early!'],
});
Object.assign(CO, { joker: ['Clever timing.', 'That could pay off.', 'Clear air when they come out?'], rxJump: ['The crowd loves that!'] });
