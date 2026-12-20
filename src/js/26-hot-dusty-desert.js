// ---- Hot and dusty (the desert tracks): a shimmer of heat haze in the sun, and sand blowing across the road on the wind
const hot = () => (T.scenery === 'desert' || T.scenery === 'bahrain') && !opts.classic;
let sand = [];
// ---- Wind (Rules > Weather > Wind): each race has its own wind, a direction and a strength (calm to blustery), drifting a
// little and gusting as the race goes. Into a headwind the cars top out lower and stop sooner; with it behind them, they're
// quicker down the straight and need to brake earlier; a gust across the track gives a nudge sideways at speed. A tow is
// worth more into the wind. The windsocks and the arrow on the minimap show it; the showers, the sand and the leaves drift with it.
const WIND_MAX = () => [0, .4, .7, 1][opts.wind ?? 2];
let windA = 0, windA0 = 0, windS = 0, windGust = 0, windGT = 0, storm = false; // (which way it blows (towards), its mean; strength 0-1; the gust on top, and when the next comes; a thunderstorm today)
function windRoll() { // (every session) the wind: its direction, and how strong
  windA0 = windA = rnd(0, 6.283); windGust = 0; windGT = 0;
  const m = WIND_MAX(); windS = m && (racing() || mode === 'quali') ? m * rnd(.3, 1) * (storm ? 1.25 : 1) : 0;
}
function windTick() { // drifting round a little, and gusting
  if (!windS) { windGust = 0; return; }
  windA = windA0 + .3 * Math.sin(step / 2900 + windA0 * 3) + .12 * Math.sin(step / 700);
  if ((opts.windGust ?? 1) && step >= windGT) { windGT = step + Math.round(rnd(180, 600)); windGust = rnd(.3, 1) * (storm ? 1.5 : 1); }
  windGust *= .992;
}
const windNow = () => windS * (1 + .6 * windGust); // (the strength right now, gust and all: 0 to ~1.6)
const windTxt = w => opts.mph ? Math.round(w * 30 * .6214) + ' mph' : Math.round(w * 30) + ' km/h';
function windOn(c) { // the wind on this car: [into it (+ a headwind, - a tailwind), across it (+ pushing it right)]; none in a tunnel or under a bridge
  const w = windNow(); if (!w || (tunnel && tunnel.has(c.idx)) || c.level === -1) return [0, 0];
  const d = windA - c.a; return [-Math.cos(d) * w, Math.sin(d) * w];
}
function drawSock(p) { // a windsock on its pole behind the marshals: it fills and points downwind (limp when it's calm)
  const bx = p.x - Math.sin(p.a) * p.s * 13 + Math.cos(p.a) * 14, by = p.y + Math.cos(p.a) * p.s * 13 + Math.sin(p.a) * 14;
  const w = windNow(), fill = clamp(w / .8, 0, 1), a = windA + Math.sin(step * .21 + p.i) * (.05 + .12 * windGust), L = 5 + 11 * fill, ca = Math.cos(a), sa = Math.sin(a);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(bx + 1.5, by + 2, 2.2, 0, 7); ctx.fill();
  for (let k = 0; k < 4; k++) {
    const t0 = k / 4 * L, t1 = (k + 1) / 4 * L, nar = .45 * (.6 + .4 * fill), w0 = 3.2 - k * nar, w1 = 3.2 - (k + 1) * nar;
    ctx.fillStyle = k % 2 ? '#f4f4f4' : '#ff6a1a'; ctx.beginPath();
    ctx.moveTo(bx + ca * t0 - sa * w0, by + sa * t0 + ca * w0); ctx.lineTo(bx + ca * t1 - sa * w1, by + sa * t1 + ca * w1);
    ctx.lineTo(bx + ca * t1 + sa * w1, by + sa * t1 - ca * w1); ctx.lineTo(bx + ca * t0 + sa * w0, by + sa * t0 - ca * w0); ctx.fill();
  }
  ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(bx, by, 1.6, 0, 7); ctx.fill(); // (the pole, from above)
}
// ---- Morning mist (Rules > Weather > Mist): a dawn race starts with mist lying in the low ground and over the water, in
// soft banks that drift on the breeze and thin out as the sun climbs (gone by about half distance). In the thick of a
// bank the world goes milky; the AI drivers ease off a touch in it.
let mist = []; // { x, y, r, k, ph }
function mistInit() { // (each session, from reset)
  mist = []; const m = [0, .6, 1][opts.mist ?? 1]; if (!m || opts.weather !== 4 || T.nightRace || opts.classic) return;
  const lo = elevRange > 2 ? i => 1 - elev[i] / elevRange : () => .6;
  for (let tries = 0; mist.length < 22 && tries < 800; tries++) {
    const i = (Math.random() * N) | 0, q = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, rnd(-420, 420)), low = lo(i);
    if (Math.random() > low * low * 1.6 + (isWater(q.x, q.y) ? .8 : 0)) continue; // (the dips, and over the water)
    mist.push({ x: q.x, y: q.y, r: rnd(240, 560), k: m * rnd(.55, 1), ph: rnd(0, 6) });
  }
  if (mist.length && racing()) say('🌫 Mist lying in the low ground this morning: it should burn off as the sun climbs', '#cfd8e0');
}
const mistFade = () => clamp(1 - raceProg() / .5, 0, 1); // (burning off as the sun climbs)
function mistTick() { if (!mist.length) return; const v = windS ? windNow() * .25 : .08; for (const b of mist) { b.x += Math.cos(windA) * v; b.y += Math.sin(windA) * v; } }
function mistAt(x, y) { // how thick the mist is here (0-1)
  if (!mist.length) return 0; const f = mistFade(); if (!f) return 0;
  let k = 0; for (const b of mist) { const d = Math.hypot(x - b.x, y - b.y); if (d < b.r) k = Math.max(k, b.k * (1 - d / b.r) ** .7); }
  return k * f;
}
function drawMist(tf, focus) { // the banks (over the cars), then a milky veil if we're in one
  if (!mist.length) return; const f = mistFade(); if (!f) return;
  setT(...tf); const t = performance.now() / 1000, vr = Math.hypot(VW, VH) / zm / 2;
  for (const b of mist) {
    if (Math.abs(b.x - cam.x) > vr + b.r || Math.abs(b.y - cam.y) > vr + b.r) continue;
    const r = b.r * (1 + .05 * Math.sin(t * .3 + b.ph)), g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    g.addColorStop(0, `rgba(226,230,236,${.62 * b.k * f})`); g.addColorStop(.55, `rgba(226,230,236,${.35 * b.k * f})`); g.addColorStop(1, 'rgba(226,230,236,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill();
  }
  const here = focus ? mistAt(focus.x, focus.y) : 0;
  if (here > .05) { setT(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(222,226,232,${.38 * here})`; ctx.fillRect(0, 0, VW, VH); setT(...tf); }
}
// ---- Thunderstorms (Rules > Weather > Storms): a race with rain in it can bring a storm: lightning (a flash over
// everything; Options > Graphics > Lightning: Gentle, a soft glow instead), and the thunder after it, later and quieter
// the further away the strike was (three seconds to a kilometre). With red flags: a strike right by the circuit stops the race.
let bolts = [], boltNext = 0, flashK = 0, flashSeq = null, stormRed = false;
function stormInit() { // (each session: from reset) will today's rain come with thunder?
  bolts = []; flashK = 0; flashSeq = null; stormRed = false; boltNext = 0;
  const wetDay = opts.weather === 1 || wxPlan.length > 0;
  storm = !!(opts.storms ?? 1) && wetDay && !opts.classic && mode !== 'trial' && Math.random() < .3 * (seasonsOn() && seasonOf() === 1 ? 1.6 : 1) * (opts.weather === 1 ? 1.4 : 1);
  if (storm && racing()) say('⛈ Thunderstorms about today: lightning when the rain comes', '#9cf');
}
function stormTick() {
  if (flashSeq) { flashK = flashSeq.shift() ?? 0; if (!flashSeq.length) flashSeq = null; } else flashK *= .8;
  for (const b of bolts) b.t--; bolts = bolts.filter(b => b.t > 0);
  if (!storm || step < 60) return;
  const rn = Math.max(rainAt(cam.x, cam.y), rainNow * (showers() ? .6 : 1));
  if (rn < .55) return;
  if (!boltNext) { boltNext = step + Math.round(rnd(4, 14) * 60); return; }
  if (step < boltNext) return;
  boltNext = step + Math.round(rnd(6, 22) * 60 / (.5 + rn));
  strike();
}
function strike() { // a bolt: the flash now, the thunder later
  const km = Math.random() < .15 ? rnd(.25, 1) : rnd(1, 7), gentle = (opts.flashes ?? 0) === 1, b = clamp(1.2 / (km + .4), .12, 1); // (how far, how bright)
  flashSeq = gentle ? [...Array(16)].map((_, k) => .3 * b * Math.sin(k / 15 * Math.PI)) : [b, b * .25, 0, b * .8, b * .5, b * .3, b * .15];
  if (km < 1.5 && !gentle) bolts.push({ a: rnd(0, 6.283), t: 12, seed: (Math.random() * 1e9) | 0 });
  thunder(km);
  if (km < 1 && racing() && step > GO) say(`⚡ Lightning ${km < .6 ? 'right over the circuit' : 'close to the circuit'}!`, '#e8ecff');
  if (km < .6 && (opts.storms ?? 1) === 2 && (opts.redFlag ?? 1) && racing() && step > GO + 300 && !finished && !redFlag && !elim && !stormRed && !sc) {
    stormRed = true; throwRed('🟥 ⚡ RED FLAG: lightning right over the circuit! The race is stopped');
  }
}
function thunder(km) { // the rumble, ~3 seconds a kilometre after the flash (a sharp crack first, if it's close)
  if (!ac || muted) return;
  const t0 = ac.currentTime + km * 2.9, len = 2.5 + km * .5 + Math.random() * 2;
  const n = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = n.getChannelData(0);
  let last = 0; for (let i = 0; i < d.length; i++) { last = last * .985 + (Math.random() * 2 - 1) * .015; d[i] = last * 6; } // (brown noise: the rumble)
  const src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain(), vol = .5 * clamp(1.2 / (km + .5), .08, 1) * volOf('volFx');
  src.buffer = n; lp.type = 'lowpass'; lp.frequency.value = km < 1 ? 900 : Math.max(160, 380 - km * 25);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + (km < 1 ? .03 : .4));
  for (let k = 1; k < 5; k++) g.gain.linearRampToValueAtTime(vol * rnd(.35, 1), t0 + len * k / 5); // (the rolls in it)
  g.gain.linearRampToValueAtTime(0, t0 + len);
  src.connect(lp).connect(g).connect(ac.destination); src.start(t0); src.stop(t0 + len + .1);
}
function drawStorm() { // (screen space) the flash, and a bolt if it was close
  if (flashK > .01) { ctx.fillStyle = `rgba(232,238,255,${Math.min(.85, flashK * .7)})`; ctx.fillRect(0, 0, VW, VH); }
  for (const b of bolts) {
    const R = rng(b.seed), x0 = VW / 2 + Math.cos(b.a) * VW * .7, y0 = VH / 2 + Math.sin(b.a) * VH * .7; // (in from off the edge of the screen)
    const tx = VW / 2 + (R() - .5) * VW * .5, ty = VH / 2 + (R() - .5) * VH * .5, pts = [[x0, y0]];
    for (let k = 1; k <= 12; k++) pts.push([x0 + (tx - x0) * k / 12 + (R() - .5) * 40, y0 + (ty - y0) * k / 12 + (R() - .5) * 40]);
    ctx.globalAlpha = clamp(b.t / 12, 0, 1) * (b.t % 4 < 2 ? 1 : .55); ctx.lineCap = 'round';
    for (const [w, col] of [[24, 'rgba(200,212,255,.12)'], [10, 'rgba(170,190,255,.42)'], [3.4, '#f6f8ff']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([px, py], k) => k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke(); }
    ctx.lineWidth = 1.2; ctx.strokeStyle = '#e8ecff'; // (a fork or two)
    for (let f = 0; f < 2; f++) { const s = pts[3 + ((R() * 6) | 0)]; let fx = s[0], fy = s[1]; ctx.beginPath(); ctx.moveTo(fx, fy); for (let k = 0; k < 4; k++) { fx += (tx - x0) / 14 + (R() - .5) * 40; fy += (ty - y0) / 14 + (R() - .5) * 40; ctx.lineTo(fx, fy); } ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
// ---- Standing water (Rules > Weather > Standing water): in the rain, water collects in the dips and along the edge here
// and there. The puddles grow while it rains and shrink as it dries out (dark, shiny patches). Hit one at speed and the car
// aquaplanes: the grip goes for a moment, the steering goes light, a sheet of spray. Wet tyres clear the water best,
// intermediates less, slicks hardly at all. The AI drivers lift through the deep ones (and now and then get caught out).
let pud = [], pudSaid = false; // { i, lat, r, w (0-1: how much water now), x, y, a, ph }
function puddlesInit() { // where the water can collect on this track (with the track: the same places every time)
  pud = []; const m = opts.puddles ?? 1; if (!m || !N) return;
  const R = rng(nameHash(T.label) + 154), n = m === 2 ? 12 : 7, used = [];
  const dips = []; if (crest.length === N) for (let i = 0; i < N; i++) if (crest[i] > .0008 && crest[i] >= crest[(i + 1) % N] && crest[i] >= crest[(i - 1 + N) % N]) dips.push(i); // (the bottom of each dip)
  for (let tries = 0; pud.length < n && tries < 400; tries++) {
    const i = dips.length && R() < .6 ? dips[(R() * dips.length) | 0] : (R() * N) | 0;
    if (cum[i] < 400 || cum[i] > trackLen - 300 || pit.set.has(i) || (bridge && (bridge.upper.has(i) || bridge.under.has(i))) || (tunnel && tunnel.has(i))) continue;
    if (used.some(j => { const d = Math.abs(cum[j] - cum[i]); return Math.min(d, trackLen - d) < 260; })) continue;
    used.push(i); const r = (m === 2 ? 21 : 17) + R() * 12, lat = (R() < .5 ? -1 : 1) * R() * (TW / 2 - r - 6);
    const q = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, lat);
    pud.push({ i, lat, r, w: 0, x: q.x, y: q.y, a: ang[i], ph: R() * 6 });
  }
}
function pudTick() { // filling while it rains, draining (slower than the track dries) once it stops
  for (const p of pud) {
    const w = wz && showers() ? wz[zoneOf(p.i)] : wet, tgt = clamp((w - .45) / .55, 0, 1) * (.75 + .25 * Math.sin(p.ph * 3));
    p.w = clamp(tgt > p.w ? p.w + (tgt - p.w) * .01 : p.w - .0004, 0, 1);
    if (p.w > .55 && !pudSaid && car && racing() && step > GO) { pudSaid = true; const at = placeName(p.i); radio(`Standing water ${at ? 'at ' + at : 'out there'}. Careful: you'll aquaplane through it.`); }
  }
}
function aquaplane(c, f) { // how far this car is skating on a puddle's water (0-1)
  let k = 0;
  for (const p of pud) { if (p.w < .08) continue; const dx = c.x - p.x, dy = c.y - p.y; if (Math.abs(dx) > 60 || Math.abs(dy) > 60) continue; const d = Math.hypot(dx, dy), r = p.r * (.45 + .55 * p.w) + 6; if (d < r) k = Math.max(k, p.w * (1 - d / r)); }
  if (!k) return 0;
  return clamp(k * 1.6, 0, 1) * clamp((Math.abs(f) - 4.5) / 4, 0, 1) * (cmpOn() ? [1, .65, .35][cmpOf(c).rain | 0] : .8); // (faster: worse; wets clear the water)
}
function aquaFx(c, aq) { // the spray, and now and then an AI driver caught out
  c.aquaAt = step; if (Math.random() < aq) spray(c); if (Math.random() < aq * .6) spray(c);
  if (c === car) shake = Math.max(shake, 1.4 * aq);
  else if (c.cfg && !c.mis && aq > .5 && Math.random() < .01 * aq * ERRS[opts.errs].m) { c.mis = { t: 'spin', n: 40, dir: Math.random() < .5 ? -1 : 1 }; incident(c, `💧 ${c.name} aquaplanes and spins!`); }
}
function pudVt(c) { // the AI: lift for deep water just ahead on our line (a rain master, less)
  let v = 99;
  for (const p of pud) { if (p.w < .45) continue; const d = (cum[p.i] - cum[c.idx] + trackLen) % trackLen; if (d < 170 && Math.abs(c.lane - p.lat) < p.r + 14) v = Math.min(v, 9.6 - 2.4 * p.w * (c.cfg.pe?.rain ?? 1)); }
  return v;
}
function drawPuddles() {
  if (!pud.length || opts.classic) return; const vr = Math.hypot(VW, VH) / zm / 2 + 60, t = performance.now() / 1000;
  for (const p of pud) {
    if (p.w < .03 || Math.abs(p.x - cam.x) > vr || Math.abs(p.y - cam.y) > vr) continue;
    const r = p.r * (.45 + .55 * p.w), rn = rainAt(p.x, p.y);
    const a = .55 * Math.min(1, p.w * 1.4), g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(24,32,48,${a})`); g.addColorStop(.72, `rgba(24,32,48,${a * .85})`); g.addColorStop(1, 'rgba(24,32,48,0)'); // (soft at the edges)
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(1.5, .85);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(200,215,240,${.12 * p.w})`; ctx.beginPath(); ctx.ellipse(-r * .2, -r * .32, r * .55, r * .12, -.2, 0, 7); ctx.fill(); // (the sky in it)
    if (rn > .15) { ctx.strokeStyle = `rgba(210,222,240,${.25 * rn})`; ctx.lineWidth = .6; // (raindrops landing)
      for (let k = 0; k < 4; k++) { const ph = (t * .9 + k / 4 + p.ph) % 1, rx = (p.ph * 7 + k * 13) % (r * 1.2) - r * .6, ry = (p.ph * 11 + k * 7) % r - r / 2; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(rx, ry, .8 + ph * 3.5, 0, 7); ctx.stroke(); } }
    ctx.restore();
  }
}
// ---- Leaves and dust (Options > Graphics > Leaves and dust): bits blowing across the track on the wind, to suit the place
// and the season: leaves among the trees (autumn colours in autumn, blossom petals in spring), dust off the dry ground,
// litter on the street circuits. The cars stir them up as they pass. (The desert tracks have their blowing sand instead.)
let blow = [], blowK = null;
function blowKind() { // what's blowing about here: { cols, kind, n (how much) } or null
  const s = seasonLook(), sc = T.scenery;
  if (['city', 'monaco', 'corniche', 'neon'].includes(sc)) return { cols: ['#f2f2f2', '#e8e2d0', '#d8e4f0', '#f4d9a0'], kind: 'paper', n: .45 };
  if (sc === 'desert' || sc === 'bahrain') return null;
  if (sc === 'coast' || (sc === 'vineyard' && s === 1)) return { cols: ['#d9c79a', '#cbb683', '#e2d3a8'], kind: 'dust', n: .8 };
  return [{ cols: ['#f4c6d6', '#fbe8ef', '#ffffff'], kind: 'petal', n: 1 }, { cols: ['#5f8f35', '#76a34a', '#c9b45a'], kind: 'leaf', n: .35 }, { cols: AUTUMN_LEAVES, kind: 'leaf', n: 1 }, { cols: ['#6b5236', '#7a5e3c', '#5a4632'], kind: 'leaf', n: .5 }][s ?? (sc === 'autumn' ? 2 : 1)];
}
function newBlow(bk, R, anywhere) { // (a new one: anywhere in view to start with, then in on the upwind side)
  const wx = Math.cos(windA), wy = Math.sin(windA), t = rnd(-R, R);
  return { x: anywhere ? cam.x + rnd(-R, R) : cam.x - wx * R * .95 - wy * t, y: anywhere ? cam.y + rnd(-R, R) : cam.y - wy * R * .95 + wx * t,
    vx: 0, vy: 0, r: rnd(0, 6.28), vr: rnd(-.08, .08), t: rnd(0, 9), f: rnd(.6, 1.6), dr: rnd(1.2, 3.2), c: bk.cols[(Math.random() * bk.cols.length) | 0], s: rnd(.8, 1.3), kind: bk.kind };
}
function blowTick() {
  const g = opts.gfxLeaves ?? 2; if (!g || opts.classic) { blow = []; return; }
  if (!blowK || blowK.T !== T || blowK.s !== seasonLook()) blowK = { T, s: seasonLook(), k: blowKind() };
  const bk = blowK.k; if (!bk) { blow = []; return; }
  const want = Math.round([0, 34, 80][g] * bk.n * (rainNow > .3 ? .35 : 1)), R = Math.hypot(VW, VH) / zm / 2 + 60;
  const w = windS ? windNow() : .25, wx = Math.cos(windA), wy = Math.sin(windA);
  while (blow.length < want) blow.push(newBlow(bk, R, true));
  if (blow.length > want) blow.length = want;
  for (const b of blow) {
    b.t += .05; const fl = Math.sin(b.t * b.f) * .6;
    b.vx += (wx * w * b.dr - b.vx) * .03 - wy * fl * .04; b.vy += (wy * w * b.dr - b.vy) * .03 + wx * fl * .04;
    b.x += b.vx; b.y += b.vy; b.r += b.vr * (.3 + Math.hypot(b.vx, b.vy));
    if (Math.hypot(b.x - cam.x, b.y - cam.y) > R) Object.assign(b, newBlow(bk, R, false));
  }
  if (step % 2 === 0) for (const c of cars) { // (the cars stir them up)
    if (c.gone || Math.abs(c.f || 0) < 4) continue;
    for (const b of blow) { const dx = b.x - c.x, dy = b.y - c.y; if (dx * dx + dy * dy < 900) { b.vx += Math.cos(c.a) * c.f * .12 + rnd(-1, 1); b.vy += Math.sin(c.a) * c.f * .12 + rnd(-1, 1); b.vr += rnd(-.2, .2); } }
  }
}
function drawBlow(tf) {
  if (!blow.length) return; setT(...tf);
  for (const b of blow) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c;
    if (b.kind === 'paper') { ctx.globalAlpha = .9; ctx.fillRect(-3 * b.s, -2.2 * b.s, 6 * b.s, 4.4 * b.s); }
    else if (b.kind === 'dust') { ctx.globalAlpha = .35; ctx.beginPath(); ctx.arc(0, 0, 2.2 * b.s, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.ellipse(0, 0, (b.kind === 'petal' ? 1.8 : 3.2) * b.s, (b.kind === 'petal' ? 1.3 : 1.7) * b.s, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }
}
// ---- Wildlife and litter (Rules > Tracks > Hazards): now and then something strays onto the circuit, to suit the place:
// ducks waddling across among the trees, a deer bounding over in the autumn woods, a hare or a fox, seagulls landing by the
// sea, a tumbleweed rolling across the desert, a plastic bag blowing over a street circuit, a dog on the loose. The marshals
// nearby wave a yellow flag; the drivers lift and steer round. The animals always get away. A bag can catch on a car's nose
// (a little less top speed until it blows off: pull out of the tow); a tumbleweed bursts if it's hit.
const HAZ = { trees: ['ducks', 'hare'], autumn: ['deer', 'hare', 'fox'], coast: ['gulls'], desert: ['weed'], bahrain: ['weed'], vineyard: ['dog', 'hare'],
  city: ['bag'], monaco: ['bag', 'gulls'], corniche: ['bag'], neon: ['bag'], hoops: ['bag', 'dog'], suzuka: ['hare', 'ducks'] };
const HAZ_TXT = { ducks: '🦆 Ducks crossing the track', hare: '🐇 A hare on the track', deer: '🦌 A deer on the track', fox: '🦊 A fox on the track', gulls: '🐦 Seagulls on the track', dog: '🐕 A dog on the loose on the track', weed: '🌾 A tumbleweed rolling across the track', bag: '🛍 A plastic bag blowing across the track' };
const ANIMALS = ['ducks', 'hare', 'deer', 'fox', 'gulls', 'dog'];
let haz = null, hazNext = 0; // the one on the circuit now: { kind, i, s (crossing: +1 to the right), lat, u (px along from i), v, mem: [{ dl, du, sz, fly }], state, t }
function hazSpawn() {
  const kinds = (HAZ[T.scenery] || ['hare']).filter(k => (opts.hazAnimals ?? 1) || !ANIMALS.includes(k)); if (!kinds.length) return;
  const kind = anyOf(kinds), ref = car && !car.out && !car.done ? car : standings()[0]; if (!ref || ref.idx == null) return;
  let i = atDist(cum[ref.idx] + rnd(700, 1600)).i; // (somewhere ahead, where someone will see it)
  for (let k = 0; k < 40 && (Math.abs(turn[i]) > .35 || pit.set.has(i) || (bridge && (bridge.upper.has(i) || bridge.under.has(i))) || (tunnel && tunnel.has(i)) || cum[i] < 300 || cum[i] > trackLen - 300); k++) i = (i + 3) % N;
  if (Math.abs(turn[i]) > .35 || pit.set.has(i)) return;
  const wl = Math.sin(windA - ang[i]), s = kind === 'weed' || kind === 'bag' ? (wl >= 0 ? 1 : -1) : Math.random() < .5 ? 1 : -1; // (litter: blown across with the wind)
  const n = kind === 'ducks' ? 3 + ((Math.random() * 3) | 0) : kind === 'gulls' ? 2 + ((Math.random() * 3) | 0) : kind === 'deer' && Math.random() < .4 ? 2 : 1;
  const mem = [...Array(n)].map((_, k) => kind === 'gulls' ? { dl: rnd(-TW / 2 + 12, TW / 2 - 12), du: rnd(-30, 30), sz: rnd(.9, 1.1), fly: 0 } : { dl: -k * (kind === 'ducks' ? 7 : 18), du: kind === 'ducks' ? 0 : rnd(-12, 12), sz: kind === 'ducks' && k ? .55 : 1, fly: 0 });
  const v = { ducks: .32, hare: 1.5, deer: 3, fox: 1.3, dog: 1.2, gulls: 0, weed: .7 + 1.6 * (windS ? windNow() : .4), bag: .6 + 1.8 * (windS ? windNow() : .4) }[kind];
  haz = { kind, i, s, lat: kind === 'gulls' ? 0 : -s * (TW / 2 + 55), u: 40, v, mem, state: kind === 'gulls' ? 'sit' : 'go', t: 0, said: false, ph: rnd(0, 6) };
}
const hazPos = m => { const p = along(haz.i, Math.max(0, haz.u + m.du)); return offset(p, haz.kind === 'gulls' ? m.dl : haz.lat + m.dl * haz.s); };
function hazTick() { // (every frame)
  for (const c of cars) if (c.bag && step < c.bag && (c.tow || 0) < .1 && Math.random() < .004) { c.bag = 0; if (c === car) { flash = '🛍 The bag has blown off'; flashT = 90; } } // (out of the tow: off it blows)
  const m = opts.hazards ?? 1;
  if (!m || !racing() || finished) { haz = null; return; }
  if (!haz) {
    if (step < GO + 60 * 25 || sc || fcy || redFlag || rolling) return;
    if (!hazNext) { hazNext = step + Math.round(rnd(.6, 1.4) * 60 * [0, 300, 130][m]); return; }
    if (step >= hazNext) { hazNext = 0; hazSpawn(); }
    return;
  }
  const h = haz; h.t++;
  const onTrack = h.mem.some(q => !q.fly && Math.abs(h.kind === 'gulls' ? q.dl : h.lat + q.dl * h.s) < TW / 2 + 20);
  if (onTrack && !h.said) { h.said = true; const at = placeName(h.i); say(`${HAZ_TXT[h.kind]}${at ? ' at ' + at : ''}!${h.kind === 'bag' ? '' : ' Yellow flag'}`, '#fd3');
    if (car && !car.out && !car.done) { const d = (cum[h.i] - cum[car.idx] + trackLen) % trackLen; if (d < 2200 && h.kind !== 'bag') radio(`Careful: ${HAZ_TXT[h.kind].replace(/^\S+ /, '').replace(/^A /, 'a ').replace(/^(Ducks|Seagulls)/, s => s.toLowerCase())} ahead${at ? ' at ' + at : ''}.`); } }
  if (onTrack && h.kind !== 'bag') { const z = yellows.find(z => z.idx === h.i); if (z) z.until = step + 60; else yellows.push({ idx: h.i, until: step + 60 }); }
  // the cars: the animals scatter from them; litter is hit
  for (const c of cars) {
    if (c.gone || c.out || Math.abs(c.f || 0) < 1) continue;
    for (const q of h.mem) {
      if (q.fly || q.gone) continue; const p = hazPos(q), d = Math.hypot(p.x - c.x, p.y - c.y);
      if (h.kind === 'gulls' && d < 150) { h.state = 'fly'; q.fly = 1; }
      else if (ANIMALS.includes(h.kind) && d < 40) { if (h.kind === 'ducks') q.fly = 1; else h.state = 'flee'; }
      else if (h.kind === 'weed' && d < 16) { q.gone = true; for (let k = 0; k < 14; k++) parts.push({ x: p.x, y: p.y, vx: Math.cos(c.a) * c.f * .3 + rnd(-1.5, 1.5), vy: Math.sin(c.a) * c.f * .3 + rnd(-1.5, 1.5), life: 26, max: 26, c: '170,130,80' }); if (c === car) shake = Math.max(shake, 1.5); }
      else if (h.kind === 'bag' && d < 15 && !c.bag) { q.gone = true; c.bag = step + Math.round(rnd(300, 900)); if (c === car) { flash = '🛍 A plastic bag on your nose!'; flashT = 150; radio("You've picked up a bag on the front wing. Pull out of the tow and it should blow off."); } else chatter(`🛍 ${c.name} picks up a plastic bag on the front wing!`); }
    }
  }
  // moving
  const fast = h.state === 'flee' ? 2.6 : 1;
  if (h.kind === 'gulls') { if (h.state === 'fly') for (const q of h.mem) if (q.fly) { q.fly++; q.dl += (q.dl >= 0 ? 1 : -1) * 1.8; q.du += 1.2; } }
  else {
    const wob = h.kind === 'hare' ? Math.sin(h.t * .12 + h.ph) : 0, pause = h.kind === 'hare' && Math.sin(h.t * .05 + h.ph) > .85; // (a hare: zigzags, and stops to look)
    if (!pause || h.state === 'flee') h.lat += h.s * h.v * fast * (1 + .5 * wob);
    if (h.kind === 'dog') h.u += 1.4 * Math.sin(h.t * .03 + h.ph) + .6; // (a dog: runs about a bit, along the track too)
    for (const q of h.mem) if (q.fly) { q.fly++; q.du += 1.6; q.dl -= 1.2; }
  }
  const gone = h.mem.every(q => q.gone || q.fly > 70) || (h.kind !== 'gulls' && h.s * h.lat > TW / 2 + 70) || h.t > 60 * 40 || h.u > 2000;
  if (gone) haz = null;
}
function hazLane(c) { // the AI: steer round it
  if (!haz) return; const d = (cum[haz.i] - cum[c.idx] + trackLen) % trackLen; if (d > 260) return;
  for (const q of haz.mem) { if (q.fly || q.gone) continue; const lat = haz.kind === 'gulls' ? q.dl : haz.lat + q.dl * haz.s; if (Math.abs(lat) < TW / 2 + 6 && Math.abs(c.lane - lat) < 34) { c.laneT = clamp(lat + (c.lane >= lat ? 46 : -46), -LANE, LANE); c.hold = 25; return; } }
}
function drawHaz() {
  if (!haz) return; const h = haz, t = h.t;
  for (const q of h.mem) {
    if (q.gone || q.fly > 70) continue;
    const p = hazPos(q), hd = h.kind === 'gulls' ? (q.fly ? Math.atan2(1, q.dl >= 0 ? 1 : -1) + p.a - Math.PI / 2 : p.a + 1.3) : p.a + h.s * Math.PI / 2 + (q.fly ? -.6 : 0), sz = q.sz;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.4, 1.4); // (a touch bigger than life, so they're seen)
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(carSh[0] * .25, carSh[1] * .25, 4 * sz + (h.kind === 'deer' ? 5 : 0), 2.4 * sz, hd, 0, 7); ctx.fill(); // (its shadow)
    if (q.fly) { ctx.globalAlpha = clamp(1 - q.fly / 70, 0, 1); ctx.scale(1 + q.fly / 90, 1 + q.fly / 90); } // (flying off: bigger as it rises, then gone)
    ctx.rotate(hd);
    const el = (x, y, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); };
    if (h.kind === 'ducks') {
      if (q.fly) { ctx.fillStyle = sz < 1 ? '#d8b830' : '#7a6a52'; const f = Math.sin(t * .8) * 3; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(-3, s * (5 + f) * sz); ctx.lineTo(2, s * 1.5); ctx.fill(); } }
      el(0, 0, 4.4 * sz, 2.8 * sz, sz < 1 ? '#e8c840' : '#7a5a3a'); el(3.6 * sz, 0, 1.8 * sz, 1.7 * sz, sz < 1 ? '#d8b830' : '#2f6b3a'); el(5.3 * sz, 0, .9 * sz, .6 * sz, '#f08a20');
    } else if (h.kind === 'gulls') {
      if (q.fly) { ctx.fillStyle = '#c9ced6'; const f = Math.sin(t * .7 + q.dl) * 3; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(-2, s * (7 + f)); ctx.lineTo(-3.5, s * (6 + f)); ctx.lineTo(-1.5, 0); ctx.fill(); } }
      el(0, 0, 3.8, 1.9, '#f4f4f4'); if (!q.fly) el(-.6, 0, 2.6, 1.6, '#b9bec7'); el(3.2, 0, 1.3, 1.2, '#f8f8f8'); el(4.6, 0, .9, .4, '#f2c230');
    } else if (h.kind === 'hare' || h.kind === 'fox') {
      const fx = h.kind === 'fox', body = fx ? '#d2691e' : '#8a6f52';
      if (fx) { el(-6, 0, 3.2, 1.3, '#c96a2a'); el(-8.6, 0, 1, .9, '#f4f0e8'); } else el(-4.6, 0, 1.2, 1.2, '#e8e2d8');
      el(0, 0, fx ? 5 : 4.6, fx ? 2.2 : 2.4, body); el(4.2, 0, 2, 1.7, body);
      if (fx) { ctx.fillStyle = '#3a2a1a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(4.4, s * 1.4, .7, 0, 7); ctx.fill(); } } else for (const s of [-1, 1]) { ctx.save(); ctx.translate(3.6, s * .8); ctx.rotate(s * .35 + Math.PI); el(1.9, 0, 2.1, .6, '#7a6046'); ctx.restore(); }
    } else if (h.kind === 'deer') {
      const g = Math.sin(t * .5 + q.dl) * 2.2; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1; ctx.beginPath(); // (legs, mid-bound)
      for (const [x, s] of [[3.5, 1], [-3.5, 1], [3.5, -1], [-3.5, -1]]) { ctx.moveTo(x, s * 2); ctx.lineTo(x + (x > 0 ? g : -g), s * 3.2); } ctx.stroke();
      el(-6, 0, 1.6, 1.4, '#f4ece0'); el(0, 0, 6.5, 2.9, '#8b5a2b'); el(6.5, 0, 2.6, 1.7, '#7c4e24');
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = .9; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(6, s * 1); ctx.lineTo(5, s * 3.6); ctx.lineTo(6.5, s * 4.6); ctx.moveTo(5.5, s * 2.3); ctx.lineTo(4, s * 3); } ctx.stroke();
    } else if (h.kind === 'dog') {
      ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.lineTo(-7.5, Math.sin(t * .6) * 2.2); ctx.stroke(); // (a wagging tail)
      el(0, 0, 4.8, 2.4, '#7a5230'); el(4.6, 0, 2.2, 2, '#6a4628'); for (const s of [-1, 1]) el(4, s * 1.8, 1, .6, '#4a3018');
    } else if (h.kind === 'weed') {
      ctx.rotate(t * h.v * .12 * h.s); ctx.strokeStyle = '#a07a48'; ctx.lineWidth = .8; ctx.beginPath(); // (a ball of tangled twigs, rolling)
      for (let k = 0; k < 9; k++) { const a = k * 2.4, b = a + 1.9; ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); ctx.quadraticCurveTo(Math.cos(a + .9) * 2, Math.sin(a + .9) * 2, Math.cos(b) * 6.5, Math.sin(b) * 6.5); }
      ctx.stroke(); ctx.strokeStyle = 'rgba(120,88,50,.8)'; ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 7); ctx.stroke();
    } else if (h.kind === 'bag') {
      const f = 1 + .15 * Math.sin(t * .5); ctx.scale(f, 2 - f); ctx.globalAlpha *= .9; el(0, 0, 3.6, 3, '#f4f6f8'); ctx.strokeStyle = '#d6dbe2'; ctx.lineWidth = .8; ctx.beginPath(); ctx.arc(-3, 0, 1.6, 1.6, 4.7); ctx.stroke();
    }
    ctx.restore();
  }
}
function drawBag(c) { // a plastic bag stuck on a car's nose
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); const f = Math.sin(step * .9) * .6;
  ctx.fillStyle = 'rgba(244,246,248,.92)'; ctx.beginPath(); ctx.ellipse(19, f, 2.6, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#d0d5dc'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(18, -5 + f); ctx.lineTo(21.5, -7 + f * 2); ctx.moveTo(18, 5 + f); ctx.lineTo(21.5, 7 + f * 2); ctx.stroke();
  ctx.restore();
}
function sandTick() { // streaks of sand, blown across whatever the camera is looking at
  if (!hot() || opts.weather === 1 || rainOn || opts.gfxSand === 0) { sand = []; return; }
  const wx = Math.cos(windA), wy = Math.sin(windA), R = Math.hypot(VW, VH) / zm / 2 + 80;
  while (sand.length < 46) sand.push({ x: cam.x + rnd(-R, R), y: cam.y + rnd(-R, R), v: rnd(3, 7), len: rnd(18, 60), a: rnd(.08, .22) });
  const sk = windS ? .45 + windNow() : 1; // (blown along as hard as the wind blows)
  for (const s of sand) {
    s.x += wx * s.v * sk; s.y += wy * s.v * sk;
    if (Math.hypot(s.x - cam.x, s.y - cam.y) > R) { const t = rnd(-R, R); s.x = cam.x - wx * R * .95 - wy * t; s.y = cam.y - wy * R * .95 + wx * t; } // (back in on the upwind side)
  }
}
function drawSand(tf) {
  if (!sand.length) return;
  const wx = Math.cos(windA), wy = Math.sin(windA);
  setT(...tf); ctx.lineCap = 'round';
  for (const s of sand) { ctx.strokeStyle = `rgba(232,206,158,${s.a})`; ctx.lineWidth = 1.6 + s.a * 6; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - wx * s.len, s.y - wy * s.len); ctx.stroke(); }
}
function hazeK() { // how strong the heat haze is (Options > Graphics > Heat haze). Hot days: any track baking in the sun, growing as the track
  // heats up through the afternoon (in the desert, always some); Desert only: as it always was. None at night, in the rain or at dusk
  const g = opts.gfxHaze ?? 1; if (!g || opts.classic || opts.weather !== 0 || (endur && step > GO && (step - GO) / 60 / endur.total > .4)) return 0;
  if (g === 2) return hot() ? 1 : 0;
  const tt = opts.trackTemp !== 0 ? trackT : ambientT() + 14;
  return Math.max(hot() ? .55 : 0, clamp((tt - 40) / 15, 0, hot() ? 1 : .7)) * (1 - .6 * cloud);
}
function drawGround(x0, y0, w0, h0) { // the track image; with a heat haze, drawn in strips nudged side to side in a slow wave
  const hk = hazeK(); if (hk < .04) { ctx.drawImage(tc, x0, y0, w0, h0, x0, y0, w0, h0); return; }
  const t = performance.now() / 1000, sh = Math.max(8, 14 / zm);
  for (let y = y0; y < y0 + h0; y += sh) {
    const hgt = Math.min(sh, y0 + h0 - y), dx = hk * (Math.sin(t * 2.1 + y * .05) * .7 + Math.sin(t * 3.3 + y * .13) * .4) / zm;
    ctx.drawImage(tc, x0, y, w0, hgt, x0 + dx, y, w0, hgt);
  }
}
