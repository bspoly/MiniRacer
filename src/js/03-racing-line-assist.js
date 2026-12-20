// ---- Racing-line assist (Options > Assists): the line to take, painted on the track ahead of you and coloured for braking.
// The ideal line (wide into a corner, clip the apex, wide out) is the smoothest path that stays on the tarmac, worked out
// once per track; with it, the speed you can carry through each point, and braking back from every corner.
let rl = null; // { pts, vt: the speed at each point, zone: 0 flat out, 1 a corner, 2 braking }
const RL_D = .26; // (the braking the line plans with: a touch under what your car can do)
function buildRacingLine() {
  const lim = TW / 2 - 20, off = new Float32Array(N), nx = ang.map(a => -Math.sin(a)), ny = ang.map(a => Math.cos(a));
  for (let it = 0; it < 160; it++) for (let i = 0; i < N; i++) { // (each point pulled towards the middle of its neighbours, but kept on the track)
    const a = (i - 4 + N) % N, b = (i + 4) % N;
    const mx = (P[a].x + nx[a] * off[a] + P[b].x + nx[b] * off[b]) / 2, my = (P[a].y + ny[a] * off[a] + P[b].y + ny[b] * off[b]) / 2;
    off[i] = clamp((mx - P[i].x) * nx[i] + (my - P[i].y) * ny[i], -lim, lim);
  }
  const pts = P.map((p, i) => ({ x: p.x + nx[i] * off[i], y: p.y + ny[i] * off[i] }));
  const vmax = pts.map((_, i) => {
    let a = i, b = i, da = 0, db = 0; while (da < 40) { a = (a - 1 + N) % N; da += seglen[a]; } while (db < 40) { db += seglen[b]; b = (b + 1) % N; }
    const h0 = Math.atan2(pts[i].y - pts[a].y, pts[i].x - pts[a].x), h1 = Math.atan2(pts[b].y - pts[i].y, pts[b].x - pts[i].x);
    return clamp(.032 * (da + db) / Math.max(1e-3, Math.abs(wrapA(h1 - h0))), 3.2, 11); // (your car turns at most .042 rad a step, and slides a little: that caps the speed round a bend this tight)
  });
  const vt = Float32Array.from(vmax);
  for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i >= 0; i--) { const j = (i + 1) % N; vt[i] = Math.min(vt[i], Math.sqrt(vt[j] ** 2 + 2 * RL_D * seglen[i])); }
  rl = { pts, off, vt, zone: Array.from(vt, (v, i) => v < vmax[i] - .15 ? 2 : vmax[i] < 10.4 ? 1 : 0) };
}
function drawRaceLine() {
  const k = opts.rlAssist | 0;
  if (!k || !rl || !car || car.out || car.done || car.auto || photo || watching() || !(mode === 'race' || mode === 'trial' || mode === 'quali')) return;
  const f = Math.abs(car.f), wk = 1 - .12 * wet, COL = PAL.line; // (green, yellow, red: or the colour-blind mode's)
  ctx.lineCap = 'round'; ctx.lineWidth = 7;
  let d = 0, prev = null;
  for (let n = 0, i = car.idx; n < 170 && d < 1500; n++) {
    const j = (i + n) % N, p = rl.pts[j], v = rl.vt[j] * wk;
    const z = k === 3 ? (f > Math.sqrt(v * v + 2 * RL_D * Math.max(0, d - f * 5)) ? 2 : f > v + .25 ? 1 : 0) : rl.zone[j]; // (coloured for your speed: red = brake now, yellow = you'll need to slow for this)
    if (prev && (k > 1 || z === 2) && n > 2) {
      ctx.strokeStyle = `rgba(${COL[z]},${.62 * (1 - d / 1500)})`; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    prev = p; d += seglen[j];
  }
}
// Pit lane: runs alongside the main straight on the infield side, with ramps in and out.
// `path` is a point every PIT_STEP px from entry to exit; the AI follows it when it pits.
// ---- Pit lanes (Rules > Tracks > Pit lanes): every circuit its own. The speed limit (60 km/h on the street circuits and
// the tight old tracks, 100 on the long fast ones, 80 elsewhere), narrow single-file lanes on the street circuits, and on
// the made-up circuits a lane of its own length (an early way in, a long way out), wherever it fits beside the track.
const PIT_KMH = { 'Monte Carlo': 60, 'Marina Nights': 60, Downtown: 60, 'Jeddah Corniche': 60, 'Brands Hatch': 60, Bathurst: 60, 'Green Valley': 100, 'Desert Loop': 100, 'Maple Ridge': 100, Monza: 100, 'Spa-Francorchamps': 100, Bahrain: 100, Hollowmere: 60, Frostvik: 60, 'Côte Rouge': 60, Pedreira: 60 };
function pitPlan(side) { // this circuit's pit lane: its speed limit, its width, and how far before and after the line it runs
  const per = (opts.pitVar ?? 1) === 1, base = T.alt || T.name;
  const kmh = !per ? 110 : PIT_KMH[base] ?? (T.street === 'all' ? 60 : T.gen ? [80, 100][nameHash(T.label) % 2] : 80);
  const w = per && T.street === 'all' ? 46 : 60;
  let inD = T.pitIn || 660, outD = T.pitOut || 560;
  if (per && !T.real && !T.custom && !T.pitIn && !T.pitSide && !T.fitRunoff && !T.fig8) { // (a made-up circuit: its own lane, if it fits)
    const R = rng(nameHash(T.label) + 26), cands = [[900, 560], [660, 820], [920, 800], [1100, 640], [760, 700], [660, 560]];
    for (let k = cands.length - 2; k > 0; k--) { const j = (R() * (k + 1)) | 0; [cands[k], cands[j]] = [cands[j], cands[k]]; } // (shuffled; the standard lane last)
    const ok = cands.find(([a, b]) => pitFits(a, b, w, side)); if (ok) [inD, outD] = ok;
  }
  return { kmh, w, inD, outD };
}
function pitFits(inD, outD, w, side) { // does a lane this long fit? (no bend towards it too tight to follow, and clear of the rest of the circuit)
  if (inD + outD > trackLen * .4) return false;
  const entry = backIdx(inD), exit = fwdIdx(outD), idxs = []; for (let i = entry; i !== exit; i = (i + 1) % N) idxs.push(i);
  const inWp = (i, a, b) => P[i].wp >= a && P[i].wp <= b;
  if (T.tunnel && idxs.some(i => inWp(i, T.tunnel[0], T.tunnel[1] - 1))) return false;
  if (T.bridge && idxs.some(i => inWp(i, T.bridge[0], T.bridge[1]) || inWp(i, T.bridge[2], T.bridge[3]))) return false;
  for (const i of idxs) { const a = (i - 6 + N) % N, b = (i + 6) % N, arc = Math.max(1, (cum[b] - cum[a] + trackLen) % trackLen); if (Math.sign(turn[i]) === side && arc / Math.max(1e-4, Math.abs(turn[i])) < PIT_OFF + 70) return false; }
  const span = new Set(idxs);
  for (let k = 0; k < idxs.length; k += 3) {
    const i = idxs[k], p = { x: P[i].x, y: P[i].y, a: ang[i] }, q = offset(p, side * (PIT_OFF + w / 2 + 70)), q2 = offset(p, side * PIT_OFF);
    for (let j = 0; j < N; j += 2) {
      if (span.has(j)) continue; const dj = Math.abs(cum[j] - cum[i]); if (Math.min(dj, trackLen - dj) < 320) continue; // (the track just before and after the lane)
      if ((P[j].x - q.x) ** 2 + (P[j].y - q.y) ** 2 < (ro[j] + 30) ** 2 || (P[j].x - q2.x) ** 2 + (P[j].y - q2.y) ** 2 < (ro[j] + w / 2 + 20) ** 2) return false;
    }
  }
  return true;
}
function buildPit() {
  const turnSum = ang.reduce((s, a, i) => s + wrapA(ang[(i + 1) % N] - a), 0);
  const side = T.pitSide ? T.pitSide * (T.rev ? -1 : 1) : turnSum > 0 ? 1 : -1; // the infield is on the side the circuit turns towards (a figure of eight says which)
  const pl = pitPlan(side); PIT_W = pl.w; // (this circuit's own pit lane)
  const entry = backIdx(pl.inD), exit = fwdIdx(pl.outD), idxs = []; // (a real circuit with a short pit straight: a shorter lane)
  for (let i = entry; i !== exit; i = (i + 1) % N) idxs.push(i);
  let L = 0; for (const i of idxs) L += seglen[i];
  const RIN = Math.min(300, L * .3), ROUT = Math.min(170, L * .2), inner = TW / 2 - PIT_W / 2; // long gentle way in (cars arrive quick), shorter way out
  const path = [];
  for (let d = 0; d <= L; d += PIT_STEP) { // smooth S-curve from the track edge out to the pit lane and back
    const r = clamp(Math.min(d / RIN, (L - d) / ROUT), 0, 1), s = r * r * (3 - 2 * r);
    path.push({ ...offset(along(entry, d), side * (inner + (PIT_OFF - inner) * s)), full: r >= 1 });
  }
  const boxes = [], boxPath = [], garages = [], wall = [];
  for (let d = RIN + 50; d < L - ROUT - 40; d += 58) {
    const c = along(entry, d);
    boxes.push(offset(c, side * (PIT_OFF + 10)));
    boxPath.push(Math.round(d / PIT_STEP));
    garages.push(offset(c, side * (PIT_OFF + PIT_W / 2 + 26)));
  }
  for (let d = RIN - 30; d <= L - ROUT + 30; d += 20) wall.push(offset(along(entry, d), side * (TW / 2 + 17)));
  const approach = new Set(); // the 700px of track before the pit entry, where pitting cars line up for it
  for (let i = entry, d = 0; d < 700; ) { i = (i - 1 + N) % N; d += seglen[i]; approach.add(i); }
  const full = path.filter(p => p.full), bb = [Math.min(...full.map(p => p.x)) - 40, Math.min(...full.map(p => p.y)) - 40, Math.max(...full.map(p => p.x)) + 40, Math.max(...full.map(p => p.y)) + 40];
  pit = { side, entry, exit, len: L, path, boxes, boxPath, garages, wall, limit: pl.kmh / 22, kmh: pl.kmh, approach, bb,
          set: new Set(idxs), entrySet: new Set(idxs.slice(0, 3)),        // track samples alongside the pit / at its mouth
          inIdx: Math.round(RIN / PIT_STEP), outIdx: Math.round((L - ROUT) / PIT_STEP), // speed-limit lines, as path indices
          lineIn: offset(along(entry, RIN), side * PIT_OFF), lineOut: offset(along(entry, L - ROUT), side * PIT_OFF) };
}

function polyline(c, pts) { c.beginPath(); pts.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); }
function runs(c, filter) { // stroke continuous runs of samples that pass filter
  c.beginPath(); let on = false;
  for (let i = 0; i <= N; i++) {
    const k = i % N;
    if (filter(k)) { on ? c.lineTo(P[k].x, P[k].y) : c.moveTo(P[k].x, P[k].y); on = true; } else on = false;
  }
  c.stroke();
}
function segs(c, wf, col) { // per-segment strokes (variable width)
  c.strokeStyle = col;
  for (let i = 0; i < N; i++) {
    const p = P[i], q = P[(i + 1) % N];
    c.lineWidth = wf(i); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
  }
}
function build(c, pal, vis) {
  c.fillStyle = pal.out; c.fillRect(0, 0, W, H);
  c.lineCap = c.lineJoin = 'round';
  if (vis) {                                                   // barriers
    segs(c, i => ro[i] * 2 + 14, pal.wall);
    c.lineWidth = PIT_W + 14; c.strokeStyle = pal.wall; polyline(c, pit.path);
  }
  segs(c, i => ro[i] * 2, pal.run);                            // runoff
  c.fillStyle = pal.grav;                                      // gravel traps on corner outsides
  if (!opts.classic) { if (!T.paved) gravelTraps(c); } // (Bahrain: paved run-off all round)
  else for (let i = 0; i < N; i += 2) if (corner[i] && !street[i]) { // (classic: a row of round stamps)
    const s = Math.sign(turn[i]), a = ang[i], o = TW / 2 + 55, r = Math.min(95, ro[i] - o - 5);
    if (r < 10) continue; // runoff too narrow for a gravel trap
    c.beginPath(); c.arc(P[i].x + Math.sin(a) * s * o, P[i].y - Math.cos(a) * s * o, r, 0, 7); c.fill();
  }
  rxBuild(c, pal, vis, 0); // (a rallycross circuit's joker loop: its barriers, its run-off and the island)
  c.lineWidth = PIT_W; c.strokeStyle = pal.asph; polyline(c, pit.path);  // pit lane
  c.lineWidth = 7; c.strokeStyle = vis ? '#cfcfcf' : pal.out; polyline(c, pit.wall); // pit wall (before the track: a stretch of track close by wins over it)
  if (!vis) { c.fillStyle = pal.out; for (const g of pit.garages) { c.save(); c.translate(g.x, g.y); c.rotate(g.a); c.fillRect(-25, -20, 50, 40); c.restore(); } }
  c.lineWidth = TW + 20; c.strokeStyle = pal.kerb || '#f2f2f2'; runs(c, i => corner[i]);   // kerbs
  if (vis) { c.strokeStyle = '#d22'; c.setLineDash([16, 16]); runs(c, i => corner[i]); c.setLineDash([]);
             c.lineWidth = TW + 4; c.strokeStyle = '#eee'; runs(c, () => true); } // white edge lines
  c.lineWidth = TW; c.strokeStyle = pal.asph; runs(c, () => true); rxBuild(c, pal, vis, 1); if (T.arena) { c.fillStyle = pal.asph; c.beginPath(); P.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.fill(); } /* (an arena: paved right across) */         // asphalt
}
const TYRE_WALL = 235; // (in the surface map: tyre barriers, a wall like any other but softer to hit)
function surf(x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return 4;
  const r = md[(y | 0) * W + (x | 0)];
  return r < 30 ? 0 : r < 90 ? 1 : r < 150 ? 2 : r < 215 ? 3 : 4;
}
const allOut = (pts) => pts.every(([x, y]) => surf(x, y) === 4 && !inStand(x, y)); // clear ground (not track, not a grandstand)
const nearPit = (x, y, r) => pit.path.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 < r * r);

function cornerRuns() { // each (non-street) corner as a run of samples turning one way: { a: first sample, len, s: +1 right-hander }
  let st = 0; while (st < N - 1 && corner[st]) st++; // (start scanning on a straight, so no run is split at the wrap)
  const runs = []; let cur = null;
  for (let k = 0; k < N; k++) {
    const i = (st + k) % N, s = Math.sign(turn[i]);
    if (!corner[i] || street[i]) continue;
    if (cur && cur.s === s && k - cur.last <= 6) cur.last = k; else runs.push(cur = { k0: k, last: k, s });
  }
  return runs.map(r => ({ a: (st + r.k0) % N, len: r.last - r.k0 + 1, s: r.s }));
}
function gravelTraps(c) { // (the new look) one smooth trap round the outside of each corner, widest just past the apex
  for (const r of cornerRuns()) {
    if (r.len < 4) continue;
    const a = (r.a - 3 + N) % N, L = r.len + 19, sd = -r.s, inner = TW / 2 + 18, ph = r.a * .37, ws = [];
    for (let k = 0; k < L; k++) {
      const i = (a + k) % N, t = k / (L - 1), prof = Math.sin(Math.PI * t ** .75) ** .55;
      ws.push(Math.max(0, (Math.min(ro[i] - 10, TW / 2 + 165) - inner) * prof * (1 + .07 * Math.sin(k * .21 + ph))));
    }
    if (Math.max(...ws) < 25) continue; // (no room for one here)
    const pt = (k, o) => offset({ x: P[(a + k) % N].x, y: P[(a + k) % N].y, a: ang[(a + k) % N] }, sd * o);
    c.beginPath();
    for (let k = 0; k < L; k++) { const q = pt(k, inner); k ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }
    for (let k = L - 1; k >= 0; k--) { const q = pt(k, inner + ws[k]); c.lineTo(q.x, q.y); }
    c.closePath(); c.fill();
  }
}

// ---- The art: the modern look (Classic, the original flat look, is a secret setting: type "classic" on the menu) ----
const hexRgb = h => { if (h.startsWith('rgb')) return h.match(/\d+/g).slice(0, 3).map(Number); h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const shade = (h, f) => { const [r, g, b] = hexRgb(h), t = f < 0 ? 0 : 255, p = Math.abs(f); return `rgb(${Math.round(r + (t - r) * p)},${Math.round(g + (t - g) * p)},${Math.round(b + (t - b) * p)})`; }; // f > 0 lighter, < 0 darker
function hillsOf(t) { // how hilly the ground is (0: flat)
  return { 'Vineyard Hills': 1, 'Maple Ridge': 1, 'Harbour Point': .8, Suzuka: .8, 'Green Valley': .7, 'Monte Carlo': .6, '6ix7seven': .4, 'Desert Loop': .5, Bahrain: .15 }[t.name]
    ?? (t.gen || t.custom ? { trees: .7, autumn: 1, vineyard: 1, coast: .8, desert: .5, hoops: .4, city: 0 }[t.scenery] ?? .5 : 0);
}
let hills = null;
function hillField() { // the lie of the land: a smooth random height (0-1) on 300px cells, the same every time on a track
  if (hills && hills.T === T) return hills;
  const HC = 300, HW = Math.ceil(W / HC) + 2, HH = Math.ceil(H / HC) + 2, Hg = new Float32Array(HW * HH), R = rng(nameHash(T.name) + 4242);
  for (let i = 0; i < Hg.length; i++) Hg[i] = R();
  return hills = { T, HC, HW, Hg, at: (x, y) => { // (the same smooth blend as the shading)
    const hx = x / HC, hy = y / HC, x0 = hx | 0, y0 = hy | 0, ux = hx - x0, uy = hy - y0, sx = ux * ux * (3 - 2 * ux), sy = uy * uy * (3 - 2 * uy), r = y0 * HW + x0;
    const A = Hg[r], B = Hg[r + 1], C = Hg[r + HW], D = Hg[r + HW + 1];
    return (A + (B - A) * sx) * (1 - sy) + (C + (D - C) * sx) * sy;
  } };
}
function artGround(v) { // texture every surface in one pass, then the track's markings on top
  const img = v.getImageData(0, 0, W, H), d = img.data, mow = T.names[2] === 'Grass';
  const G = new Float32Array(65536); for (let i = 0; i < 65536; i++) G[i] = Math.random() - .5;   // fine grain (a 256px tile)
  const C = 96, LW = Math.ceil(W / C) + 2, LH = Math.ceil(H / C) + 2, Lo = new Float32Array(LW * LH); // soft patches (96px cells)
  for (let i = 0; i < Lo.length; i++) Lo[i] = Math.random() - .5;
  const { HC, HW, Hg } = hillField(), amp = hillsOf(T), lk = 84.85 * clamp(.8 + .2 * SUNB.len, 1, 1.4), LX = SUNB.x * lk, LY = SUNB.y * lk; // (the hills: 300px cells; lit from the sun's side)
  for (let y = 0; y < H; y++) {
    const fy = y / C, y0 = fy | 0, ty = (fy - y0) * (fy - y0) * (3 - 2 * (fy - y0)), row = y0 * LW, gy = (y & 255) << 8;
    const hy = y / HC, hy0 = hy | 0, uy = hy - hy0, sy = uy * uy * (3 - 2 * uy), dsy = 6 * uy * (1 - uy) / HC, hrow = hy0 * HW;
    for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4, s = md[k >> 2], fx = x / C, x0 = fx | 0, t = fx - x0, tx = t * t * (3 - 2 * t);
      const a = Lo[row + x0], b = Lo[row + x0 + 1], c = Lo[row + LW + x0], e = Lo[row + LW + x0 + 1];
      const lo = (a + (b - a) * tx) * (1 - ty) + (c + (e - c) * tx) * ty, gr = G[gy | (x & 255)];
      const f = s < 30 ? 1 + gr * .1 + lo * .1                                                   // tarmac: grain, faint patches
              : s < 90 ? 1 + gr * .05                                                            // kerb
              : s < 150 ? 1 + gr * .08 + lo * .12 + (mow ? ((((x + y * .6) / 44) | 0) & 1 ? .045 : -.045) : 0) // run-off (grass: mown stripes)
              : s < 215 ? 1 + gr * .36 + lo * .08                                                // gravel: pebbly
              : 1 + gr * .09 + lo * .22;                                                          // the land: big soft patches
      let sh = 1;
      if (amp) { // hill shading: the slope of the ground towards the light (from wherever the sun is: SUNB)
        const hx = x / HC, hx0 = hx | 0, ux = hx - hx0, sx = ux * ux * (3 - 2 * ux), dsx = 6 * ux * (1 - ux) / HC;
        const A = Hg[hrow + hx0], B = Hg[hrow + hx0 + 1], Cc = Hg[hrow + HW + hx0], E = Hg[hrow + HW + hx0 + 1];
        const dhx = ((B - A) * (1 - sy) + (E - Cc) * sy) * dsx, dhy = ((Cc - A) * (1 - sx) + (E - B) * sx) * dsy;
        sh = 1 + clamp(-(dhx * LX + dhy * LY) * amp, -.2, .2);
      }
      const ff = f * sh;
      d[k] *= ff; d[k + 1] *= ff; d[k + 2] *= ff;
    }
  }
  v.putImageData(img, 0, 0);
  // The rubbered-in racing line (towards the inside of the bends), and skid marks into the big braking zones
  const sm = P.map((_, i) => { let s = 0; for (let k = -18; k <= 18; k++) s += turn[(i + k + N) % N]; return s / 37; });
  const line = P.map((p, i) => offset({ x: p.x, y: p.y, a: ang[i] }, clamp(sm[i] * 55, -40, 40)));
  v.lineCap = v.lineJoin = 'round';
  v.strokeStyle = 'rgba(0,0,0,.09)'; v.lineWidth = 34; polyline(v, [...line, line[0]]);
  v.strokeStyle = 'rgba(0,0,0,.06)'; v.lineWidth = 15; polyline(v, [...line, line[0]]);
  v.strokeStyle = 'rgba(15,15,18,.16)'; v.lineWidth = 1.6;
  for (let i = 0; i < N; i++) {
    const tu = Math.abs(turn[i]);
    if (tu < .75 || tu < Math.abs(turn[(i + 1) % N]) || tu < Math.abs(turn[(i - 1 + N) % N])) continue; // (the apex of a tight bend)
    for (let m = 0; m < 3; m++) for (const w of [-6, 6]) {
      const j0 = (i - 44 + m * 6 + N) % N, jit = rnd(-7, 7); v.beginPath();
      for (let j = 0; j < 30; j++) { const q = offset(line[(j0 + j) % N], w + jit); j ? v.lineTo(q.x, q.y) : v.moveTo(q.x, q.y); }
      v.stroke();
    }
  }
  // Bumpy patches: a few rough stretches of patched tarmac (they unsettle the car: see physics)
  v.save();
  for (let i = 0; i < N; i++) if (bumpy[i]) {
    const p = { x: P[i].x, y: P[i].y, a: ang[i] };
    v.save(); v.translate(p.x, p.y); v.rotate(p.a);
    v.fillStyle = (i >> 1) & 1 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.05)'; v.fillRect(-7, -TW / 2 + 4, 14, TW - 8); // (patches of newer and older tarmac)
    if (i % 3 === 0) { v.strokeStyle = 'rgba(0,0,0,.35)'; v.lineWidth = 1; v.beginPath(); v.moveTo(0, -TW / 2 + 8); for (let k = -TW / 2 + 8; k < TW / 2 - 8; k += 9) v.lineTo(rnd(-4, 4), k); v.stroke(); } // (cracks)
    v.restore();
  }
  v.restore();
  // Kerbs: red and white blocks on both edges through the corners
  // (each block is a quad between two points on the edge, so the kerb bends smoothly with the corner)
  const KI = TW / 2 - .5, KO = TW / 2 + 10, quad = (a, b, s, o0, o1) => { const p = offset(a, s * o0), q = offset(b, s * o0), r = offset(b, s * o1), t = offset(a, s * o1); v.beginPath(); v.moveTo(p.x, p.y); v.lineTo(q.x, q.y); v.lineTo(r.x, r.y); v.lineTo(t.x, t.y); v.closePath(); v.fill(); };
  for (let dd = 0, k = 0; dd < trackLen; dd += 12, k++) {
    const p = atDist(dd); if (!corner[p.i] || (bridge && bridge.upper.has(p.i))) continue;
    const p2 = atDist(dd + 12.4);
    for (const sd of [-1, 1]) {
      const m = offset(p, sd * (KO - 3)); if (surf(m.x, m.y) === 0) continue; // (the inside of a hairpin tighter than the track is wide)
      v.fillStyle = k & 1 ? '#f2f2f2' : '#d8262b'; quad(p, p2, sd, KI, KO);
      v.fillStyle = 'rgba(0,0,0,.16)'; quad(p, p2, sd, KO - 2, KO);        // (the kerb's outer lip, in shade)
      v.fillStyle = 'rgba(255,255,255,.12)'; quad(p, p2, sd, KI, KI + 1.5); // (its sunny edge by the track)
    }
  }
  // Painted grid boxes behind the start line (exactly where the cars line up: see gridSlot), and the pit lane's edge lines
  v.strokeStyle = 'rgba(255,255,255,.8)'; v.lineWidth = 2;
  for (let k = 0; k < (T.arena ? 0 : 24); k++) {
    const q = gridSlot(k, 2);
    v.save(); v.translate(q.x, q.y); v.rotate(q.a); v.beginPath(); v.moveTo(15, -12.5); v.lineTo(23, -12.5); v.lineTo(23, 12.5); v.lineTo(15, 12.5); v.stroke(); v.restore();
  }
  v.strokeStyle = 'rgba(255,255,255,.55)'; v.lineWidth = 1.5;
  for (const sd of [-1, 1]) { // (only where they're clear of the track: the lane starts and ends inside its edge)
    v.beginPath(); let on = false;
    pit.path.forEach((p, k) => {
      const c = along(pit.entry, k * PIT_STEP), o = Math.hypot(p.x - c.x, p.y - c.y) + sd * pit.side * (PIT_W / 2 - 3), q = offset(p, sd * (PIT_W / 2 - 3));
      if (o > TW / 2 + 4) { on ? v.lineTo(q.x, q.y) : v.moveTo(q.x, q.y); on = true; } else on = false;
    });
    v.stroke();
  }
}
function artBarriers(v) { // tyre walls on the outside of the fast bends; advertising boards along the barriers on the straights
  const ADS = [['#d8262b', '#fff'], ['#1d4fa8', '#ffd84a'], ['#111', '#f5a623'], ['#f2c230', '#1a1a1a'], ['#0d8a52', '#fff'], ['#fff', '#d8262b'], ['#6b2fb5', '#fff']];
  const clear = (x, y) => surf(x, y) === 4 && !inStand(x, y);
  // (a point meant to be o px out from sample i really is that far from this part of the track: round the inside of a bend
  // tighter than o, an offset line folds back over itself into an X, and nothing may be drawn there)
  const trueOff = (q, o, i) => { for (let k = -90; k <= 90; k += 2) { const p = P[(i + k + N) % N]; if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 < (o - 7) ** 2) return false; } return true; };
  // Steel guardrail (Armco) along the barriers of the open circuits: a lit rail on posts (street circuits keep their concrete walls)
  for (let i = 0; i < N; i++) if (!street[i]) for (const s of [-1, 1]) {
    if (s === pit.side && pit.set.has(i)) continue;
    const j = (i + 1) % N, p = { x: P[i].x, y: P[i].y, a: ang[i] }, q = { x: P[j].x, y: P[j].y, a: ang[j] }, m = offset(p, s * (ro[i] + 3.5));
    if (!clear(m.x, m.y) || !trueOff(m, ro[i] + 3.5, i)) continue;
    const seg = (o, w, col) => { const a = offset(p, s * o), b = offset(q, s * o); v.strokeStyle = col; v.lineWidth = w; v.beginPath(); v.moveTo(a.x, a.y); v.lineTo(b.x, b.y); v.stroke(); };
    seg(ro[i] + 3.5, 6, '#8e949c'); seg(ro[i] + 2.2, 1.6, '#dfe3e8'); seg(ro[i] + 5.8, 1.2, 'rgba(0,0,0,.35)');
    if (i % 3 === 0) { const b = offset(p, s * (ro[i] + 7.5)); v.fillStyle = '#4a4e55'; v.fillRect(b.x - 1.5, b.y - 1.5, 3, 3); } // (a post)
  }
  // Tyre walls round the outside of the corners: two staggered rows of tyres packed tight against the rail, strapped
  // together with a belt along the front; some stacks have their tops painted red and white
  const tyre = (x, y, top) => {
    v.fillStyle = top || '#1d1d20'; v.beginPath(); v.arc(x, y, 3.3, 0, 7); v.fill();
    v.strokeStyle = top ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.07)'; v.lineWidth = .8; v.beginPath(); v.arc(x, y, 2.4, 0, 7); v.stroke();
    v.fillStyle = '#0b0b0c'; v.beginPath(); v.arc(x, y, 1.55, 0, 7); v.fill();
    v.strokeStyle = 'rgba(255,255,255,.14)'; v.lineWidth = .7; v.beginPath(); v.arc(x, y, 3, 3.5, 4.9); v.stroke();
  };
  const tyres = []; // (every tyre, so they can be made solid below)
  for (const r of cornerRuns()) {
    const sd = -r.s, i0 = (r.a - 4 + N) % N, len = r.len + 22, painted = (r.a * 7) % 5 < 2; // (about 2 corners in 5 are painted)
    if (r.len < 4 || (sd === pit.side && pit.set.has(r.a))) continue;
    const line = o => [...Array(len)].map((_, k) => { const i = (i0 + k) % N; if (ro[i] < 110) return null; const q = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, sd * (ro[i] - o)); return trueOff(q, ro[i] - o, i) ? q : null; });
    const onRun = q => [2, 3].includes(surf(q.x, q.y));
    // (spaced along the barrier's own curve, which is longer than the centreline round the outside of a bend)
    for (const [o, ph] of [[3.4, 0], [9.1, 3.3], [12.1, -1]]) { // the back row (against the rail), the front row, then the belt across their faces
      const L = line(o); let n = 0, belt = [];
      const flush = () => { if (belt.length > 1) { v.strokeStyle = '#26262a'; v.lineWidth = 1.8; v.lineCap = 'round'; polyline(v, belt); } belt = []; };
      for (let k = 0, carry = ph < 0 ? 0 : ph; k < len - 1; k++) {
        const a = L[k], b = L[k + 1]; if (!a || !b) { flush(); continue; }
        const sl = Math.hypot(b.x - a.x, b.y - a.y);
        if (ph < 0) { if (onRun(a)) belt.push(a); else flush(); continue; }
        for (; carry < sl; carry += 6.6, n++) {
          const t = carry / sl, q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
          if (onRun(q)) { tyre(q.x, q.y, painted ? ((n >> 1) & 1 ? '#e9e9e9' : '#cf2f2a') : null); tyres.push(q); }
        }
        carry -= sl;
      }
      flush();
    }
  }
  for (const q of tyres) for (let y = Math.floor(q.y - 4); y <= q.y + 4; y++) for (let x = Math.floor(q.x - 4); x <= q.x + 4; x++) { // the tyres are solid: a barrier (a soft one)
    if (x < 0 || y < 0 || x >= W || y >= H || (x - q.x) ** 2 + (y - q.y) ** 2 > 3.6 ** 2) continue;
    const k = y * W + x; if (md[k] >= 90 && md[k] < 215) md[k] = TYRE_WALL;
  }
  for (let i = 0; i < N; i++) {
    if (i % 26 === 0 && !corner[i]) for (const s of [-1, 1]) { // an advertising board on the barrier
      if (s === pit.side && pit.set.has(i)) continue;
      const q = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, s * (ro[i] + 3.5)), [bg, fg] = ADS[(i / 26 + (s > 0 ? 3 : 0)) % ADS.length | 0];
      const px = v.getImageData(q.x | 0, q.y | 0, 1, 1).data;
      if (surf(q.x, q.y) !== 4 || inStand(q.x, q.y) || px[2] > px[0] + 40) continue; // (not in a grandstand or out on the water)
      v.save(); v.translate(q.x, q.y); v.rotate(ang[i]);
      v.fillStyle = 'rgba(0,0,0,.3)'; v.fillRect(-34, s > 0 ? 3.5 : -6.5, 70, 3);
      v.fillStyle = bg; v.fillRect(-35, -3.5, 70, 7);
      if ((opts.friendAds ?? 1) === 2) { if (Math.cos(ang[i]) < 0) v.rotate(Math.PI); v.fillStyle = fg; v.font = 'bold 5.6px system-ui, sans-serif'; v.textAlign = 'center'; v.textBaseline = 'middle'; v.fillText(friendBrand(i * 3 + (s > 0 ? 1 : 0)), 0, .4, 66); } // (a friend's name on it)
      else { v.fillStyle = fg; v.fillRect(-26, -1.2, 20, 2.4); v.fillRect(-2, -1.2, 8, 2.4); v.fillRect(10, -1.2, 16, 2.4); }
      v.restore();
      boards.push({ x: q.x, y: q.y, a: ang[i], bg, fg }); // (lit up at night)
    }
  }
  if (opts.friendAds ?? 1) friendBillboards(v, ADS, clear);
}
// ---- The friends' billboards (Options > Graphics > Scenery): big hoardings on the grass beyond the barriers down the
// straights, every one an ad for a friend's business: TIA RACING, CODY'S GARAGE, BILLY'S BURGERS... (the friends, and you
// by your name). Readable from the car; lit up at night. Or on every board, the little ones on the barriers too.
const AD_TPL = [n => `${n} RACING`, n => `${n}'S GARAGE`, n => `${n} MOTORS`, n => `${n} ENERGY`, n => `${n}'S BURGERS`, n => `${n} TYRES`, n => `TEAM ${n}`, n => `${n} OIL`, n => `${n} COFFEE`, n => `${n}'S PIZZA`, n => `${n} TV`, n => `${n} AIRWAYS`, n => `${n} COLA`, n => `${n} BANK`];
const adNames = () => [...FRIENDS, ...((opts.pname || '').trim() && (opts.pname || '').trim().toLowerCase() !== 'you' ? [opts.pname.trim().slice(0, 10)] : [])].map(n => n.toUpperCase());
function friendBrand(k) { const ns = adNames(), h = nameHash(T.label) + k * 7; return AD_TPL[(h * 13 + (k >> 1)) % AD_TPL.length](ns[(h + k) % ns.length]); } // (the same on a track every time)
function friendBillboards(v, ADS, clear) { // (artBarriers) the big ones
  const R = rng(nameHash(T.label) + 17), BW = 150, BH = 34, water = (x, y) => { const p = v.getImageData(x | 0, y | 0, 1, 1).data; return p[2] > p[0] + 40; };
  let k = 0, last = -1e9, first = 0;
  for (let i = 0; i < N; i++) {
    if (cum[i] - last < 600 || (k && first + trackLen - cum[i] < 600)) continue; // (spread out round the lap)
    let ok = true; for (let j = -12; j <= 12; j += 3) if (corner[(i + j + N) % N]) ok = false; if (!ok) continue; // (a straight)
    for (const s of R() < .5 ? [-1, 1] : [1, -1]) {
      if (pit.set.has(i) && s === pit.side) continue;
      const o = ro[i] + 26 + BH / 2, c = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, s * o), ca = Math.cos(ang[i]), sa = Math.sin(ang[i]);
      const pts = []; for (const u of [-.55, -.3, 0, .3, .55]) for (const w of [-.65, 0, .65]) pts.push([c.x + ca * u * BW * 1.1 - sa * w * BH * 1.4, c.y + sa * u * BW * 1.1 + ca * w * BH * 1.4]);
      if (!pts.every(([x, y]) => clear(x, y) && !water(x, y)) || nearPit(c.x, c.y, 110)) continue;
      const inside = (x, y, m) => { const dx = x - c.x, dy = y - c.y; return Math.abs(dx * ca + dy * sa) < BW / 2 + m && Math.abs(-dx * sa + dy * ca) < BH / 2 + m; }; // (in the board's footprint, with a margin)
      let hit = false; for (let t = 0; t < spots.length; t += 3) if (inside(spots[t], spots[t + 1], 4 + spots[t + 2] * .6)) { hit = true; break; } // (not on top of a tree)
      if (hit || roofs.some(r => inside(r[0], r[1], Math.max(r[2], r[3]) / 2 + 10))) continue; // (or a building)
      last = cum[i]; if (!k) first = cum[i];
      const [bg, fg] = ADS[(k * 3 + 1) % ADS.length], text = friendBrand(1000 + k), a = ang[i] + (ca < 0 ? Math.PI : 0); // (the right way up, looking north)
      v.save(); v.translate(c.x, c.y); v.rotate(a);
      v.fillStyle = 'rgba(0,0,0,.32)'; v.fillRect(-BW / 2 + 4, -BH / 2 + 5, BW, BH); // (its shadow)
      v.fillStyle = '#2a2d33'; v.fillRect(-BW / 2 - 2, -BH / 2 - 2, BW + 4, BH + 4); // (the frame)
      v.fillStyle = bg; v.fillRect(-BW / 2, -BH / 2, BW, BH);
      v.fillStyle = fg; v.globalAlpha = .9; v.beginPath(); v.arc(-BW / 2 + 15, 0, 9, 0, 7); v.fill(); v.globalAlpha = 1; // (a logo)
      v.fillStyle = bg; v.font = 'bold 11px system-ui, sans-serif'; v.textAlign = 'center'; v.textBaseline = 'middle'; v.fillText(text[0], -BW / 2 + 15, .5);
      v.fillStyle = fg; v.font = 'bold 15px system-ui, sans-serif'; v.fillText(text, 12, 1, BW - 40);
      v.restore();
      boards.push({ x: c.x, y: c.y, a, bg, fg, w: BW, h: BH }); k++;
      break;
    }
  }
}
function tree(v, x, y, r, c0, c1) { // a tree from above (classic: three circles)
  spots.push(x, y, r);
  if (opts.classic) {
    v.fillStyle = 'rgba(0,0,0,.3)'; v.beginPath(); v.arc(x + 5, y + 5, r, 0, 7); v.fill();
    v.fillStyle = c0; v.beginPath(); v.arc(x, y, r, 0, 7); v.fill();
    v.fillStyle = c1; v.beginPath(); v.arc(x - r * .3, y - r * .3, r * .55, 0, 7); v.fill();
    return;
  }
  const sl = treeLook(c0); if (sl === 'bare') return bareTree(v, x, y, r); if (sl) [c0, c1] = sl; // (the time of year: blossom, autumn colours, bare branches)
  const n = 5 + ((Math.random() * 3) | 0), cl = [[x, y, r * .56]]; // a lumpy canopy: a few overlapping clumps
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .6; cl.push([x + Math.cos(a) * r * .4, y + Math.sin(a) * r * .4, r * rnd(.48, .64)]); }
  const blob = (dx, dy, k) => { v.beginPath(); for (const [cx, cy, cr] of cl) { v.moveTo(cx + dx + cr * k, cy + dy); v.arc(cx + dx, cy + dy, cr * k, 0, 7); } v.fill(); };
  const s = SUNB, L = r * .67 * s.len;
  v.fillStyle = 'rgba(0,0,0,.28)'; blob(s.x * L, s.y * L, 1);  // its shadow, thrown away from the sun
  v.fillStyle = shade(c0, -.3); blob(0, 0, 1);                 // the canopy, darker underneath...
  v.fillStyle = c0; blob(-s.x * r * .1, -s.y * r * .1, .88);   // ...lit from the sun's side
  v.fillStyle = c1; for (const [cx, cy, cr] of cl) { v.beginPath(); v.arc(cx - s.x * cr * .42, cy - s.y * cr * .42, cr * .42, 0, 7); v.fill(); }
  v.fillStyle = shade(c1, .3); for (let i = 0; i < 3; i++) { const [cx, cy, cr] = cl[(Math.random() * cl.length) | 0]; v.beginPath(); v.arc(cx - s.x * cr * .53, cy - s.y * cr * .53, cr * .16, 0, 7); v.fill(); }
}
const EVERGREEN = ['#24421f', '#6f7f55', '#1f3d1c', '#5a6f33'], AUTUMN_LEAVES = ['#d2691e', '#e8a33c', '#b8401f', '#c9a227', '#8b3a1a', '#e07b28'];
function treeLook(c0) { // a tree's colours at this time of year (null: as it is; 'bare': winter). Evergreens stay as they are
  const s = seasonLook(); if (s == null || EVERGREEN.includes(c0)) return null;
  const r = Math.random(), autumnal = AUTUMN_LEAVES.includes(c0);
  if (s === 0) return r < .25 ? (r < .14 ? ['#f0b3c8', '#fbdbe6'] : ['#ece8dc', '#ffffff']) : ['#3f8a2e', '#62a843']; // spring: fresh green, some blossom
  if (s === 1) return autumnal ? ['#245a1c', '#3a7a2e'] : null;                                                     // summer: deep green
  if (s === 2) { if (autumnal || r > .72) return null; const col = AUTUMN_LEAVES[(Math.random() * 6) | 0]; return [col, shade(col, .22)]; } // autumn
  return r < .78 ? 'bare' : autumnal ? ['#3a4a2a', '#4d5e38'] : null;                                               // winter: mostly bare
}
function bareTree(v, x, y, r) { // a tree in winter, from above: bare branches spreading from the trunk, and their thin shadow
  const n = 6 + ((Math.random() * 3) | 0), br = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * .5, L = r * rnd(.7, 1); br.push([a, L, a + rnd(.4, .7), a - rnd(.4, .7), rnd(.45, .65)]); }
  const s = SUNB, ox = s.x * r * .5 * s.len, oy = s.y * r * .5 * s.len; v.lineCap = 'round';
  for (const [dx, dy, col, w] of [[ox, oy, 'rgba(0,0,0,.2)', 1], [0, 0, '#5a4636', 1]]) {
    v.strokeStyle = col;
    for (const [a, L, b1, b2, m] of br) {
      const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, mx = x + Math.cos(a) * L * m, my = y + Math.sin(a) * L * m;
      v.lineWidth = 2 * w; v.beginPath(); v.moveTo(x + dx * .3, y + dy * .3); v.lineTo(ex + dx, ey + dy); v.stroke();
      v.lineWidth = 1; v.beginPath(); for (const b of [b1, b2]) { v.moveTo(mx + dx, my + dy); v.lineTo(mx + Math.cos(b) * L * .45 + dx, my + Math.sin(b) * L * .45 + dy); } v.stroke();
    }
  }
  v.fillStyle = '#4a3a2c'; v.beginPath(); v.arc(x, y, Math.max(2, r * .14), 0, 7); v.fill();
}
function hull(pts) { // convex hull (monotone chain)
  pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function block(v, x, y, w, h, col, rot = 0) { // a building's roof from above, with its shadow (classic: a flat box)
  if (opts.classic) {
    v.fillStyle = 'rgba(0,0,0,.4)'; v.fillRect(x + 10, y + 10, w, h);
    v.fillStyle = col; v.fillRect(x, y, w, h);
    v.strokeStyle = 'rgba(0,0,0,.25)'; v.lineWidth = 4; v.strokeRect(x + 4, y + 4, w - 8, h - 8);
    return;
  }
  const [dx, dy] = shOff(Math.min(w, h) * .22 + 10, rot), cn = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; // a long shadow, away from the sun (rot: the canvas is turned by rot, so turn the shadow back)
  v.fillStyle = 'rgba(0,0,0,.3)'; v.beginPath(); // (the box swept along the shadow: the hull of it and its shifted copy)
  hull([...cn, ...cn.map(([px, py]) => [px + dx, py + dy])]).forEach(([px, py], k) => k ? v.lineTo(px, py) : v.moveTo(px, py));
  v.closePath(); v.fill();
  const g = v.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, shade(col, .1)); g.addColorStop(1, shade(col, -.12));
  v.fillStyle = g; v.fillRect(x, y, w, h);
  v.fillStyle = shade(col, .32); v.fillRect(x, y, w, 3); v.fillRect(x, y, 3, h);             // the parapet, lit along the top and left...
  v.fillStyle = shade(col, -.32); v.fillRect(x, y + h - 3, w, 3); v.fillRect(x + w - 3, y, 3, h); // ...in shade along the bottom and right
  v.strokeStyle = 'rgba(0,0,0,.14)'; v.lineWidth = 1; v.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
}
function vineCols() { // the vines through the year: [the odd one, the rest]
  const s = seasonLook();
  return s === 0 ? ['#8cb84a', '#6f9e36'] : s === 2 ? (Math.random() < .5 ? ['#c99a34', '#b07a26'] : ['#b5562e', '#9a4426']) : s === 3 ? ['#7a6448', '#665238'] : ['#6b8f2c', '#4e7a26'];
}
function paintLagoon(v) { // water (with a beach) on every off-track pixel inside T.lagoon, plus ripples and boats
  const [sx, sy] = T.shift, [lx, ly, rx, ry] = T.lagoon, cx = lx + sx, cy = ly + sy;
  const inLagoon = (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  const x0 = Math.max(0, Math.floor(cx - rx * 1.2)), y0 = Math.max(0, Math.floor(cy - ry * 1.2));
  const iw = Math.min(W - x0, Math.ceil(rx * 2.4)), ih = Math.min(H - y0, Math.ceil(ry * 2.4));
  const img = v.getImageData(x0, y0, iw, ih), d = img.data;
  for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
    const X = x0 + x, Y = y0 + y, e = inLagoon(X, Y);
    if (e > 1.2 || surf(X, Y) !== 4) continue;
    const k = (y * iw + x) * 4, j = Math.random() * 12;
    if (e < 1) { // water (the new look: deeper and darker out in the middle, pale in the shallows, foam at the edge)
      if (opts.classic) { d[k] = 36 + j; d[k + 1] = 112 + j; d[k + 2] = 150 + j * 1.5; }
      else { const t = Math.min(1, (1 - e) / .3), fo = e > .955 ? (e - .955) / .045 * .7 : 0; const r0 = 70 - 48 * t + j, g0 = 158 - 72 * t + j, b0 = 176 - 40 * t + j * 1.5; d[k] = r0 + (240 - r0) * fo; d[k + 1] = g0 + (248 - g0) * fo; d[k + 2] = b0 + (250 - b0) * fo; }
    }
    else { const [r, g, b] = T.shore || [226, 210, 160]; d[k] = r + j; d[k + 1] = g + j; d[k + 2] = b + j; } // beach (or quay)
  }
  v.putImageData(img, x0, y0);
  v.strokeStyle = 'rgba(255,255,255,.35)'; v.lineWidth = 2; // ripples
  for (let i = 0; i < 260; i++) {
    const x = cx + rnd(-rx, rx), y = cy + rnd(-ry, ry);
    if (inLagoon(x, y) < .9 && surf(x, y) === 4) { v.beginPath(); v.moveTo(x, y); v.quadraticCurveTo(x + 8, y - 4, x + 16, y); v.stroke(); }
  }
  for (let i = 0, b = 0; i < 200 && b < 9; i++) { // moored boats
    const x = cx + rnd(-rx, rx) * .8, y = cy + rnd(-ry, ry) * .7, a = rnd(0, 7), L = rnd(26, 46);
    if (inLagoon(x, y) > .6 || !allOut([[x, y], [x + 30, y], [x - 30, y]])) continue;
    b++; v.save(); v.translate(x, y); v.rotate(a);
    v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.ellipse(4, 4, L / 2, L / 6, 0, 0, 7); v.fill();
    v.fillStyle = '#f4f4f4'; v.beginPath(); v.ellipse(0, 0, L / 2, L / 6, 0, 0, 7); v.fill();
    v.fillStyle = ['#2b6fe0', '#c33', '#e8a020'][b % 3]; v.fillRect(-L / 6, -L / 14, L / 3, L / 7);
    v.restore();
  }
  return inLagoon;
}
