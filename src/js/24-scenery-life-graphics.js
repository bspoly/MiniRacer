// ---- Scenery life (Options > Graphics > Scenery): what makes a circuit a place. Built for each race (and the menu's fly-over)
// over the track's picture, and drawn live, in three passes: on the ground (under the cars), overhead (over them), and the
// night's lights (after the darkness). The paddock and the campsites (endurance), the teams' banners, camera drones,
// decorations for the time of year, boats, trains and planes; and at night, stars on the water, aircraft lights, fireworks
// over the city, lit billboards, the big wheel lit up and the city's glow.
let deco = null, spots = [], roofs = [], boards = []; // (the scenery's trees as it was painted [x, y, r...]; the city's roofs; the advertising boards)
const scOn = id => (opts[id] ?? 1) !== 0 && !opts.classic;
const CITYS = ['city', 'neon', 'monaco', 'corniche'];
const campOn = () => { const k = opts.camping ?? 1; return !opts.classic && !CITYS.includes(T.scenery) && (k === 2 || (k === 1 && (!!endur || opts.format === 3))); };
function decoSeason() { // the decorations up: 0 none, 1 winter lights, 2 Halloween, 3 a summer festival
  const k = opts.decos ?? 1; if (!k || opts.classic || !T) return 0; if (k > 1) return k - 1;
  const d = curDay(), s = latOf() < 0 ? (d + 182) % 365 : d;
  return d >= 288 && d <= 305 ? 2 : d >= 332 || d <= 6 ? 1 : s >= 172 && s <= 243 ? 3 : 0; // (Halloween: mid-October on; the lights: from the end of November to Twelfth Night; the festival: midsummer to August's end)
}
function glowK() { // how much the lights show: 0 in broad daylight, 1 at night
  if (!T) return 0;
  return clamp((lightLevel(T.nightRace && opts.weather === 1 ? 2 : opts.weather) - .12) / .8, 0, 1);
}
const lampsNow = () => deco && deco.tc === tc && deco.all ? deco.all : lamps; // (the track's lamps, and the scenery's: campfires, billboards, the big wheel...)
const decoKey = () => [T.label, campOn() | 0, scOn('drones') | 0, decoSeason(), scOn('anim') | 0, scOn('nightSky') | 0, scOn('nightDet') | 0].join('|');
function decoOf() { if (!T || !N || !tc) return null; return deco && deco.tc === tc && deco.key === decoKey() ? deco : decoBuild(); }
function plainMap() { // (once per track picture) which 8px cells of open ground are plain (1): nothing painted there; 2: trees (a railway may cut through)
  if (plainMap.c && plainMap.c.tc === tc) return plainMap.c;
  const w = Math.ceil(W / 8), h = Math.ceil(H / 8), c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(tc, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, [r0, g0, b0] = hexRgb(T.pal.out), s0 = r0 + g0 + b0 || 1, m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { // (the ground's own colour, a little lighter or darker: plain)
    const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], s = r + gg + b || 1, L = s / s0;
    m[i] = L > .72 && L < 1.32 && Math.abs(r / s - r0 / s0) + Math.abs(gg / s - g0 / s0) + Math.abs(b / s - b0 / s0) < .07 ? 1 : 0;
  }
  for (let k = 0; k < spots.length; k += 3) { // (the trees: not plain, whatever colour they are)
    const x = spots[k], y = spots[k + 1], r = spots[k + 2] * 1.6 + 12; // (and its shadow)
    for (let cy = Math.max(0, (y - r) / 8 | 0); cy <= Math.min(h - 1, (y + r) / 8 | 0); cy++) for (let cx = Math.max(0, (x - r) / 8 | 0); cx <= Math.min(w - 1, (x + r) / 8 | 0); cx++) m[cy * w + cx] = 2;
  }
  return plainMap.c = { tc, w, h, m };
}
const plainAt = (x, y, tr) => { const p = plainMap(), v = p.m[((y / 8) | 0) * p.w + ((x / 8) | 0)]; return v === 1 || (tr && v === 2); };
const nearStand = (x, y, m) => stands.some(s => { const dx = x - s.x, dy = y - s.y, u = dx * s.c + dy * s.s, w = dy * s.c - dx * s.s; return Math.abs(u) < s.L + m && w > -m && w < s.D + m; });
function clearDisc(D, x, y, r, field) { // open, plain ground for something r across: off the track, clear of the stands, the water, the pits and what's built already (field: trees may go, it makes its own clearing)
  if (x < r + 10 || y < r + 10 || x > W - r - 10 || y > H - r - 10 || !plainAt(x, y, field) || nearPit(x, y, r + 70) || nearStand(x, y, 50)) return false;
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; for (const f of [1, .55]) { const px = x + Math.cos(a) * r * f, py = y + Math.sin(a) * r * f; if (surf(px, py) !== 4 || isWater(px, py) || !plainAt(px, py, field)) return false; } }
  return !D.taken.some(([tx, ty, tr]) => Math.hypot(tx - x, ty - y) < tr + r + 25);
}
function waterAt(x, y) { // open water (the lagoon, not its beach; the sea, past the quay)
  if (surf(x, y) !== 4) return false;
  const [sx, sy] = T.shift;
  if (T.lagoon) { const [lx, ly, rx, ry] = T.lagoon; if (((x - lx - sx) / rx) ** 2 + ((y - ly - sy) / ry) ** 2 < .93) return true; }
  if (T.seaN != null && y < T.seaN + sy - 6) return true;
  return !!T.sea && Math.max(x - T.sea[0] - sx, y - T.sea[1] - sy) > 6;
}
const hueRgb = h => { const a = .3, f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (.7 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return `${f(0)},${f(8)},${f(4)}`; }; // (a bright colour of hue h, as "r,g,b")
const TENTS = ['#e4572e', '#29335c', '#f3a712', '#669bbc', '#2a9d8f', '#e9c46a', '#8338ec', '#d62828', '#eef2f0', '#3a86ff', '#5a8f29', '#ff7f50'];
const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
function person(D, cx, cy, r, sit) { // someone milling about (or sitting) within r of cx, cy
  const a = Math.random() * 7, d = Math.sqrt(Math.random()) * r, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
  D.walk.push({ x, y, tx: x, ty: y, cx, cy, r, sit, wait: rnd(0, 200), sp: rnd(.18, .38), col: anyOf(CROWD), skin: anyOf(SKIN) });
}
function decoBuild() {
  const D = deco = { tc, key: decoKey(), lamps: [], taken: [], camps: [], homes: [], walk: [], strip: null, pumpkins: [], xtrees: [], strings: [], trucks: [], stage: null, balloons: [], boats: [], rail: null, train: null,
    trainNext: 60 * rnd(6, 25), plane: null, planeNext: 60 * rnd(12, 40), sky: [], skyNext: 60 * rnd(3, 12), drones: [], fw: [], fwNext: 60 * 4, flash: [], stars: [], season: decoSeason(), t: 0, st: 0 };
  const anim = scOn('anim');
  if (anim && !CITYS.includes(T.scenery) && T.scenery !== 'hoops') railBuild(D); // (first: the rest keeps clear of the line)
  if (campOn()) { paddockBuild(D); campsBuild(D); }
  if (D.season) seasonBuild(D);
  if (anim) boatsBuild(D);
  if (scOn('nightSky')) for (let k = 0; k < 4000 && D.stars.length < 420; k++) { const x = rnd(0, W), y = rnd(0, H); if (waterAt(x, y)) D.stars.push({ x, y, b: rnd(.35, 1), ph: rnd(0, 7), s: rnd(.8, 1.7) }); } // (the stars, reflected in the water)
  if (scOn('nightDet')) {
    for (const b of boards) { const [r, g, bl] = hexRgb(b.bg === '#111' ? b.fg : b.bg); D.lamps.push({ x: b.x, y: b.y, r: b.w ? 95 : 62, rgb: `${r},${g},${bl}` }); } // (lit billboards)
    if (T.wheel) D.lamps.push({ x: T.wheel[0] + T.shift[0], y: T.wheel[1] + T.shift[1], r: T.wheel[2] + 25, rgb: '200,120,90' });
  }
  if (scOn('drones')) for (const [role, z] of [['lead', 92], ['grid', 74], ['fight', 84]]) D.drones.push({ role, x: P[0].x + rnd(-200, 200), y: P[0].y + rnd(-200, 200), vx: 0, vy: 0, z, z0: z, a: 0, tgt: null, pick: 0 });
  D.all = D.lamps.length ? lamps.concat(D.lamps) : lamps;
  return D;
}
function paddockBuild(D) { // the teams' motorhomes behind the garages, and people strolling between them
  const s = pit.side, G = pit.garages; if (!G || !G.length) return;
  G.forEach((g, k) => {
    const p = offset({ x: g.x, y: g.y, a: g.a }, s * 52), c = Math.cos(g.a), n = Math.sin(g.a);
    const pts = [[-25, -10], [25, -10], [-25, 10], [25, 10], [0, 0]].map(([u, w]) => [p.x + u * c - w * n, p.y + u * n + w * c]);
    if (pts.some(([x, y]) => surf(x, y) < 2 || surf(x, y) === 3 || isWater(x, y) || inStand(x, y))) return; // (on the grass or open ground: not the track, the lane or a gravel trap)
    if ([[-34, 0], [34, 0], [0, 18], [0, -18]].some(([u, w]) => surf(p.x + u * c - w * n, p.y + u * n + w * c) < 2)) return; // (and not right up against the tarmac)
    D.homes.push({ x: p.x, y: p.y, a: g.a, k }); D.taken.push([p.x, p.y, 34]);
  });
  if (D.homes.length < 2) return;
  const a = D.homes[0], b = D.homes[D.homes.length - 1], q0 = offset({ x: a.x, y: a.y, a: a.a }, -s * 30), q1 = offset({ x: b.x, y: b.y, a: b.a }, -s * 30);
  D.strip = [q0.x, q0.y, q1.x, q1.y];
  for (let k = 0, n = Math.min(26, D.homes.length * 2); k < n; k++) { const t = Math.random(); D.walk.push({ x: q0.x + (q1.x - q0.x) * t, y: q0.y + (q1.y - q0.y) * t, strip: true, t, dir: Math.random() < .5 ? -1 : 1, wait: rnd(0, 300), sp: rnd(.15, .32), col: anyOf(CROWD), skin: anyOf(SKIN), off: rnd(-7, 7) }); }
}
function campsBuild(D) { // fans camping out round the circuit for the long race: tents, caravans, a campfire, flags, and the campers
  const want = 6 + (Math.random() * 5 | 0);
  for (let t = 0; t < 1400 && D.camps.length < want; t++) {
    const i = (Math.random() * N) | 0, sd = Math.random() < .5 ? -1 : 1, r = rnd(55, 95), p = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, sd * (ro[i] + r + rnd(45, 240)));
    if (!clearDisc(D, p.x, p.y, r, true)) continue;
    const cp = { x: p.x, y: p.y, r, tents: [], vans: [], flags: [], fire: null, a: rnd(0, 3), g: mixHex(T.pal.out, '#d9cf9a', .14), e: mixHex(T.pal.out, '#000000', .12) }; // (its field: a worn patch, and its edge)
    const free = (x, y, q) => Math.hypot(x - p.x, y - p.y) < r - q && ![...cp.tents, ...cp.vans].some(o => Math.hypot(o.x - x, o.y - y) < o.s + q + 4) && (!cp.fire || Math.hypot(cp.fire.x - x, cp.fire.y - y) > q + 12);
    const fa = rnd(0, 7), fd = rnd(0, r * .25); cp.fire = { x: p.x + Math.cos(fa) * fd, y: p.y + Math.sin(fa) * fd };
    for (let k = 0, n = Math.round(r / 7); k < 60 && cp.vans.length < Math.max(1, n / 5 | 0); k++) { const a = rnd(0, 7), d = rnd(r * .3, r - 16), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (free(x, y, 14)) cp.vans.push({ x, y, s: 14, a: rnd(0, 7), kind: anyOf(['caravan', 'camper', 'car', 'car']), col: anyOf(TENTS) }); }
    for (let k = 0, n = Math.round(r / 6); k < 120 && cp.tents.length < n; k++) { const a = rnd(0, 7), d = rnd(14, r - 8), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, s = rnd(5.5, 8.5); if (free(x, y, s)) { const col = anyOf(TENTS); cp.tents.push({ x, y, s, a: rnd(0, 7), col, dk: shade(col, -.32), lt: shade(col, .22), ridge: Math.random() < .35, lamp: Math.random() < .4 }); } }
    for (let k = 0; k < 3; k++) { const a = rnd(0, 7), d = rnd(r * .4, r * .9); cp.flags.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, cols: anyOf(FLAGS), k: rnd(0, 7) }); }
    for (let k = 0, n = Math.round(r / 7); k < n; k++) person(D, p.x, p.y, r * .85, false);
    for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + rnd(-.3, .3); D.walk.push({ x: cp.fire.x + Math.cos(a) * 9, y: cp.fire.y + Math.sin(a) * 9, sit: true, col: anyOf(CROWD), skin: anyOf(SKIN) }); } // (round the fire)
    D.camps.push(cp); D.taken.push([p.x, p.y, r]); D.lamps.push({ x: cp.fire.x, y: cp.fire.y, r: 85, rgb: '255,140,60' });
  }
}
const FLAGS = [['#d22', '#fff', '#22a'], ['#009246', '#fff', '#ce2b37'], ['#000', '#dd0000', '#ffce00'], ['#0055a4', '#fff', '#ef4135'], ['#fff', '#d22', '#fff'], ['#ffd84a', '#111', '#ffd84a'], ['#1fbf4a', '#fff', '#1fbf4a'], ['#ae1c28', '#fff', '#21468b']];
function seasonBuild(D) { // the decorations: strings of lights or bunting along the stands and the pit wall; Christmas trees, pumpkins, or a festival
  const sn = D.season, cols = sn === 1 ? ['#ff3b3b', '#3bff6a', '#ffd23b', '#3bb4ff', '#fff2c8'] : sn === 2 ? ['#ff7a1a', '#7a2bd8', '#1a1a1a'] : ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8338ec', '#fff'];
  const str = (pts, nx, ny) => { if (pts.length < 4) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < pts.length; k += 2) { x0 = Math.min(x0, pts[k]); x1 = Math.max(x1, pts[k]); y0 = Math.min(y0, pts[k + 1]); y1 = Math.max(y1, pts[k + 1]); } D.strings.push({ pts: new Float32Array(pts), bb: [x0, y0, x1, y1], nx, ny, cols, bulbs: sn === 1 }); };
  for (const s of stands) { // along each stand's front wall, sagging between its posts
    const pts = []; for (let u = -s.L + 2; u <= s.L - 2; u += 7) { const w = 2.5 + 2.6 * Math.abs(Math.sin(Math.PI * (u + s.L) / 70)); pts.push(s.x + u * s.c - w * s.s, s.y + u * s.s + w * s.c); }
    str(pts, s.s, -s.c);
  }
  { const pts = []; let px = null, py = null; // along the pit wall
    for (let k = 0; k < pit.wall.length - 1; k++) { const a = pit.wall[k], b = pit.wall[k + 1], L = Math.hypot(b.x - a.x, b.y - a.y); for (let t = 0; t < L; t += 7) { const x = a.x + (b.x - a.x) * t / L, y = a.y + (b.y - a.y) * t / L; if (surf(x, y) === 4) { pts.push(x, y); px = x; py = y; } } }
    if (pts.length) str(pts, 0, 0); }
  const okAt = (x, y, m = 0) => surf(x, y) === 4 && !isWater(x, y) && !inStand(x, y) && !nearPit(x, y, 40 + m) && !posts.some(p => Math.hypot(p.x - x, p.y - y) < 30);
  if (sn === 1) for (const s of stands) for (const sd of [-1, 1]) { const u = sd * (s.L + 30), w = s.D * .45, x = s.x + u * s.c - w * s.s, y = s.y + u * s.s + w * s.c; if (okAt(x, y) && okAt(x + 14, y) && okAt(x - 14, y)) D.xtrees.push({ x, y, s: rnd(13, 17), b: Array.from({ length: 9 }, () => [rnd(0, 7), rnd(.3, .95), anyOf(['#ff3b3b', '#ffd23b', '#3bb4ff', '#f2f2f2', '#e040fb'])]) }); }
  if (sn === 2) {
    for (let d = 120, k = 0; d < trackLen; d += 165, k++) { const p = atDist(d), sd = k & 1 ? 1 : -1, q = offset(p, sd * (ro[p.i] + 22 + rnd(0, 10))); if (okAt(q.x, q.y)) D.pumpkins.push({ x: q.x, y: q.y, r: rnd(4.2, 6.8), ph: rnd(0, 7) }); }
    for (const s of stands) for (let u = -s.L + 40; u < s.L - 20; u += 150) D.pumpkins.push({ x: s.x + u * s.c - 6 * s.s, y: s.y + u * s.s + 6 * s.c, r: rnd(3.8, 5), ph: rnd(0, 7) }); // (on the front wall)
    for (const c of D.camps) for (let k = 0; k < 2; k++) D.pumpkins.push({ x: c.fire.x + rnd(-20, 20), y: c.fire.y + rnd(-20, 20), r: 4.5, ph: rnd(0, 7) });
    for (const p of D.pumpkins) D.lamps.push({ x: p.x, y: p.y, r: 46, rgb: '255,120,30' });
  }
  if (sn === 3 && stands[0]) { // the festival: a stage behind the main stand, with a crowd at the front; food trucks; balloons
    const s = stands[0];
    for (let t = 0; t < 900 && !D.stage; t++) { // (behind the main stand if there's room; if not, somewhere near the start line)
      const u = rnd(-s.L * .8, s.L * .8), w = s.D + rnd(110, 420), ra = rnd(0, 7), rd = rnd(260, 1100);
      const x = t < 300 ? s.x + u * s.c - w * s.s : P[0].x + Math.cos(ra) * rd, y = t < 300 ? s.y + u * s.s + w * s.c : P[0].y + Math.sin(ra) * rd;
      if (!clearDisc(D, x, y, 75, true)) continue;
      const a = (t < 300 ? Math.atan2(s.y - y, s.x - x) : Math.atan2(P[0].y - y, P[0].x - x)) + rnd(-.3, .3); // (facing back towards the stand, or the track)
      D.stage = { x, y, a, g: mixHex(T.pal.out, '#d9cf9a', .2), e: mixHex(T.pal.out, '#000000', .12) }; // (on its own field, trodden by the crowd) D.taken.push([x, y, 80]);
      for (let k = 0; k < 46; k++) { const f = rnd(18, 62), g = rnd(-38, 38); D.walk.push({ x: x + Math.cos(a) * f - Math.sin(a) * g, y: y + Math.sin(a) * f + Math.cos(a) * g, sit: true, dance: rnd(0, 7), col: anyOf(CROWD), skin: anyOf(SKIN) }); }
      D.lamps.push({ x: x + Math.cos(a) * 30, y: y + Math.sin(a) * 30, r: 120, rgb: '220,120,255' });
    }
    for (const st of stands.slice(0, 3)) for (const f of [-.55, .1, .6]) { const u = f * st.L, w = st.D + 34, x = st.x + u * st.c - w * st.s, y = st.y + u * st.s + w * st.c; if (okAt(x, y) && okAt(x + 14, y + 8) && okAt(x - 14, y - 8) && !D.taken.some(([tx, ty, tr]) => Math.hypot(tx - x, ty - y) < tr + 16)) D.trucks.push({ x, y, a: st.a, col: anyOf(TENTS), aw: anyOf(['#e63946', '#2a9d8f', '#f4a261', '#457b9d']) }); }
    for (let k = 0; k < 3; k++) D.balloons.push({ x: rnd(W * .15, W * .85), y: rnd(H * .15, H * .85), z: rnd(200, 330), sp: rnd(.22, .4), c1: anyOf(['#e63946', '#ffd23b', '#2a9d8f', '#3a86ff', '#ff7f50']), c2: anyOf(['#fff', '#1d3557', '#f4a261']), burn: 0 });
  }
}
function railBuild(D) { // a railway line straight across the map, well clear of the circuit (through the trees if it must)
  const [b0, b1, b2, b3] = pit.bb, ok = (x, y) => surf(x, y) === 4 && !isWater(x, y) && !nearStand(x, y, 60) && plainAt(x, y, true) && (x < b0 - 140 || x > b2 + 140 || y < b1 - 140 || y > b3 + 140 || !nearPit(x, y, 140));
  let best = null;
  for (let t = 0; t < 300; t++) {
    const band = t % 3 !== 2, a = band ? (t % 2) * Math.PI / 2 + rnd(-.25, .25) : rnd(0, Math.PI), dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx; // (mostly along the open margin round the circuit, near enough square to the map)
    const m = rnd(60, 380), cx = band && t % 2 ? (Math.random() < .5 ? m : W - m) : rnd(W * .1, W * .9), cy = band && !(t % 2) ? (Math.random() < .5 ? m : H - m) : rnd(H * .1, H * .9);
    let lo = -1e9, hi = 1e9; // (where the line crosses the map's edges)
    for (const [p, d, mx] of [[cx, dx, W], [cy, dy, H]]) if (Math.abs(d) > 1e-6) { const t0 = (0 - p) / d, t1 = (mx - p) / d; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); }
    if (hi - lo < 900) continue;
    let good = true, near = 0;
    for (let s = lo + 4; s <= hi - 4 && good; s += 22) {
      const x = cx + dx * s, y = cy + dy * s;
      if (!ok(x, y)) { good = false; break; }
      for (const o of [-70, 70]) if (surf(x + nx * o, y + ny * o) !== 4) good = false; // (well back from the barriers)
      for (const o of [-260, 260]) if (surf(x + nx * o, y + ny * o) !== 4) near++; // (in sight of the track: better)
    }
    if (good && (!best || near > best.near)) best = { x: cx + dx * lo, y: cy + dy * lo, dx, dy, len: hi - lo, near };
  }
  if (!best || best.near < 6) return;
  D.rail = best;
  for (let s = 0; s < best.len; s += 60) D.taken.push([best.x + best.dx * s, best.y + best.dy * s, 40]);
}
function boatsBuild(D) { // boats on the water: round the lagoon (or the harbour), and across the open sea
  const [sx, sy] = T.shift, big = T.scenery === 'monaco' || T.scenery === 'corniche' || T.scenery === 'neon';
  if (T.lagoon) {
    const [lx, ly, rx, ry] = T.lagoon, cx = lx + sx, cy = ly + sy, row = T.scenery === 'autumn';
    for (let t = 0, n = row ? 4 : 5; t < 80 && D.boats.length < n; t++) {
      const kx = rnd(.25, .72), ky = rnd(.25, .72), ox = rnd(-.15, .15) * rx, oy = rnd(-.15, .15) * ry;
      let good = true; for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283, x = cx + ox + Math.cos(a) * rx * kx, y = cy + oy + Math.sin(a) * ry * ky; if (!waterAt(x, y) || ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > .7) { good = false; break; } }
      if (!good) continue;
      const kind = row ? 'row' : anyOf(big ? ['motor', 'motor', 'yacht', 'sail'] : ['motor', 'sail', 'sail', 'row']);
      D.boats.push({ loop: [cx + ox, cy + oy, rx * kx, ry * ky], th: rnd(0, 7), dir: Math.random() < .5 ? -1 : 1, sp: { motor: rnd(1, 1.6), yacht: rnd(.45, .7), sail: rnd(.4, .7), row: rnd(.18, .28) }[kind], kind, col: anyOf(TENTS), L: { motor: rnd(22, 30), yacht: rnd(46, 70), sail: rnd(20, 28), row: 12 }[kind] });
    }
  }
  if (T.sea || T.seaN != null) for (let t = 0; t < 60 && D.boats.length < 9; t++) { // (out at sea: straight across, and round again)
    const horiz = T.seaN != null || Math.random() < .5, a = horiz ? 0 : Math.PI / 2, off = horiz ? (T.seaN != null ? T.seaN + sy - rnd(70, 300) : T.sea[1] + sy + rnd(90, 330)) : T.sea[0] + sx + rnd(90, 330);
    const x0 = horiz ? 30 : off, y0 = horiz ? off : 30, len = horiz ? W - 60 : H - 60;
    let good = off > 20 && (horiz ? off < H - 20 : off < W - 20); for (let s = 0; s < len && good; s += 40) if (!waterAt(x0 + Math.cos(a) * s, y0 + Math.sin(a) * s)) good = false;
    if (!good) continue;
    const kind = anyOf(['motor', 'yacht', 'sail', 'sail']);
    D.boats.push({ line: [x0, y0, Math.cos(a), Math.sin(a), len], u: rnd(0, len), dir: Math.random() < .5 ? -1 : 1, sp: { motor: rnd(1.4, 2.2), yacht: rnd(.6, .9), sail: rnd(.5, .8) }[kind], kind, col: anyOf(TENTS), L: { motor: rnd(24, 34), yacht: rnd(55, 85), sail: rnd(22, 30) }[kind] });
  }
}
function decoTick() { // (every frame, menu included) people, boats, trains, planes, drones, fireworks
  const D = decoOf(); if (!D) return;
  D.t++;
  if (step < D.st) for (const d of D.drones) { d.x = P[0].x + rnd(-150, 150); d.y = P[0].y + rnd(-150, 150); d.vx = d.vy = 0; } // (a new session: the drones start over)
  D.st = step;
  for (const p of D.walk) { // the people
    if (p.sit) continue;
    if (p.wait > 0) { p.wait--; continue; }
    if (p.strip) { const [x0, y0, x1, y1] = D.strip, L = Math.hypot(x1 - x0, y1 - y0) || 1; p.t += p.dir * p.sp / L; if (p.t < 0 || p.t > 1) { p.dir *= -1; p.t = clamp(p.t, 0, 1); p.wait = rnd(60, 400); } const nx = -(y1 - y0) / L, ny = (x1 - x0) / L; p.x = x0 + (x1 - x0) * p.t + nx * p.off; p.y = y0 + (y1 - y0) * p.t + ny * p.off; if (Math.random() < .002) p.wait = rnd(60, 300); continue; }
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
    if (d < 1) { p.wait = rnd(40, 360); const a = Math.random() * 7, r = Math.sqrt(Math.random()) * p.r; p.tx = p.cx + Math.cos(a) * r; p.ty = p.cy + Math.sin(a) * r; }
    else { p.x += dx / d * p.sp; p.y += dy / d * p.sp; }
  }
  for (const b of D.boats) { if (b.loop) b.th += b.dir * b.sp / Math.max(30, (b.loop[2] + b.loop[3]) / 2); else { b.u += b.dir * b.sp; if (b.u > b.line[4] || b.u < 0) { b.dir *= -1; b.u = clamp(b.u, 0, b.line[4]); } } }
  for (const b of D.balloons) { b.x += Math.cos(windA) * b.sp; b.y += Math.sin(windA) * b.sp; if (b.x < -200) b.x = W + 150; if (b.x > W + 200) b.x = -150; if (b.y < -200) b.y = H + 150; if (b.y > H + 200) b.y = -150; if (b.burn > 0) b.burn--; else if (Math.random() < .004) b.burn = 40; }
  if (D.rail) { // a train every minute or two
    if (D.train) { D.train.u += D.train.dir * D.train.sp; const n = D.train.n * 48; if (D.train.u < -n - 100 || D.train.u > D.rail.len + n + 100) { D.train = null; D.trainNext = D.t + 60 * rnd(45, 110); } }
    else if (D.t >= D.trainNext) { const dir = Math.random() < .5 ? 1 : -1, n = 5 + (Math.random() * 5 | 0); D.train = { dir, u: dir > 0 ? -n * 48 : D.rail.len + n * 48, sp: rnd(6, 9), n, freight: Math.random() < .4, col: anyOf(['#d62828', '#1d4fa8', '#2a9d8f', '#f2c230']) }; }
  }
  if (scOn('anim')) { // a plane coming in to land: low over the circuit, the same way each time (towards the airport)
    if (D.plane) { const p = D.plane; p.s += p.sp; p.z = 330 - 190 * p.s / p.len; if (p.s > p.len) { D.plane = null; D.planeNext = D.t + 60 * rnd(80, 170); } }
    else if (D.t >= D.planeNext && mode !== 'editor') { const h = (nameHash(T.name) % 628) / 100, dx = Math.cos(h), dy = Math.sin(h), ox = cam.x + rnd(-280, 280) * -dy, oy = cam.y + rnd(-280, 280) * dx; D.plane = { x0: ox - dx * 1700, y0: oy - dy * 1700, dx, dy, s: 0, len: 3400, sp: 3.2, z: 330 }; }
  }
  const night = glowK() > .55;
  if (scOn('nightSky') && night) { // airliners crossing the night sky, high up: just their lights
    if (D.t >= D.skyNext) { D.skyNext = D.t + 60 * rnd(20, 50); const h = rnd(0, 7), dx = Math.cos(h), dy = Math.sin(h); D.sky.push({ x: cam.x - dx * 1300 + rnd(-500, 500) * -dy, y: cam.y - dy * 1300 + rnd(-500, 500) * dx, dx, dy, sp: rnd(1.2, 1.9), life: 2600 / 1.2 }); }
    if ((CITYS.includes(T.scenery) || D.season === 3) && D.t >= D.fwNext) { // fireworks over the city (or the festival)
      D.fwNext = D.t + 60 * rnd(2.5, 7);
      for (let v = 0, nv = Math.random() < .3 ? 3 : 1; v < nv; v++) {
        let x = 0, y = 0, ok = false; for (let k = 0; k < 20 && !ok; k++) { x = cam.x + rnd(-900, 900); y = cam.y + rnd(-650, 650); ok = surf(x, y) === 4 && Math.hypot(x - cam.x, y - cam.y) > 260; }
        if (!ok) continue;
        const hue = rnd(0, 360), n = Math.round(rnd(30, 52)), sp = rnd(1.5, 2.8), at = D.t + v * 14;
        for (let k = 0; k < n; k++) { const a = k / n * 6.283 + rnd(-.1, .1), s = sp * rnd(.7, 1.05); D.fw.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(55, 85), max: 85, at, col: `hsl(${(hue + rnd(-25, 25)) | 0},95%,66%)` }); }
        D.flash.push({ x, y, at, rgb: hueRgb(hue) });
        if (ac && !muted && eng && Math.hypot(x - cam.x, y - cam.y) < 900) engineBang(.05 * volOf('volFx') / Math.max(.01, volOf('volEng')), 120, .25 + v * .24, .4); // (a distant thump)
      }
    }
  }
  for (const p of D.sky) { p.x += p.dx * p.sp; p.y += p.dy * p.sp; p.life--; } if (D.sky.length) D.sky = D.sky.filter(p => p.life > 0);
  for (const p of D.fw) { if (D.t < p.at) continue; p.x += p.vx; p.y += p.vy; p.vx *= .972; p.vy *= .972; p.life--; } if (D.fw.length) D.fw = D.fw.filter(p => p.life > 0);
  if (D.flash.length) D.flash = D.flash.filter(f => D.t - f.at < 30);
  if (D.drones.length && (racing() || mode === 'quali') && cars.length) droneTick(D);
}
function droneTick(D) { // the camera drones: one with the leader, one over the grid (then the start line), one over the closest fight near the camera
  const on = cars.filter(c => !c.gone && !c.out), order = standings();
  for (const d of D.drones) {
    let tx = P[0].x, ty = P[0].y;
    if (d.role === 'lead') { const l = finishers[0] || (step > GO ? order[0] : null); if (l) { tx = l.x - Math.cos(l.a) * 80; ty = l.y - Math.sin(l.a) * 80; } else { const g = gridSlot(0, 2); tx = g.x; ty = g.y; } }
    else if (d.role === 'grid') { if (step < GO + 120) { const g = gridSlot(((D.t / 150) | 0) % Math.max(1, cars.length), 2); tx = g.x; ty = g.y; } else { const q = offset({ x: P[0].x, y: P[0].y, a: ang[0] }, -pit.side * 90); tx = q.x + Math.sin(D.t * .01) * 120; ty = q.y + Math.cos(D.t * .013) * 60; } }
    else {
      if (D.t >= d.pick) { d.pick = D.t + 90; let best = null, bd = 1e9; for (let i = 1; i < order.length; i++) { const a = order[i - 1], b = order[i]; if (a.out || b.out || a.inPit || b.inPit || Math.abs(a.gap - b.gap) > .7) continue; const dd = Math.hypot(b.x - cam.x, b.y - cam.y); if (dd < bd) { bd = dd; best = b; } } d.tgt = best; }
      const c = d.tgt && !d.tgt.out ? d.tgt : on[0]; if (c) { tx = c.x - Math.cos(c.a) * 40; ty = c.y - Math.sin(c.a) * 40; }
    }
    const dx = tx - d.x, dy = ty - d.y, L = Math.hypot(dx, dy), want = Math.min(15, L * .07), wx = L ? dx / L * want : 0, wy = L ? dy / L * want : 0;
    d.vx += (wx - d.vx) * .07; d.vy += (wy - d.vy) * .07; d.x += d.vx; d.y += d.vy;
    if (Math.hypot(d.vx, d.vy) > .6) d.a += wrapA(Math.atan2(d.vy, d.vx) - d.a) * .1;
  }
}
function drawDeco() { // (on the ground, under the cars)
  const D = decoOf(); if (!D) return;
  const VR = Math.hypot(VW, VH) / zm / 2 + 60, inV = (x, y, m = 0) => Math.abs(x - cam.x) < VR + m && Math.abs(y - cam.y) < VR + m, t = performance.now() / 1000;
  const [shx, shy] = carSh, sk = .3; // (shadows: the way the cars' fall)
  if (D.rail) drawRail(D, VR, inV);
  for (const b of D.boats) drawBoat(b, inV, t);
  for (const cp of D.camps) if (inV(cp.x, cp.y, cp.r + 30)) drawCamp(cp, t, shx * sk, shy * sk);
  for (const h of D.homes) if (inV(h.x, h.y, 40)) drawHome(h);
  if (D.stage && inV(D.stage.x, D.stage.y, 90)) drawStage(D.stage, t);
  for (const k of D.trucks) if (inV(k.x, k.y, 20)) drawTruck2(k);
  for (const p of D.walk) if (inV(p.x, p.y)) { const j = p.dance != null ? Math.abs(Math.sin(t * 6 + p.dance)) * .8 : 0; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y - j, 1.9, 0, 7); ctx.fill(); ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(p.x, p.y - j, 1.05, 0, 7); ctx.fill(); }
  for (const x of D.xtrees) if (inV(x.x, x.y, 20)) drawXTree(x, shx, shy);
  for (const p of D.pumpkins) if (inV(p.x, p.y, 10)) drawPumpkin(p);
  for (const s of D.strings) if (s.bb[2] > cam.x - VR && s.bb[0] < cam.x + VR && s.bb[3] > cam.y - VR && s.bb[1] < cam.y + VR) drawString(s, t, false);
  if (scOn('pitBanners') && (racing() || mode === 'quali') && cars.length) drawBanners(inV, t);
  ctx.fillStyle = 'rgba(0,0,0,.16)'; // (the shadows of what's overhead)
  for (const d of D.drones) if (inV(d.x + shx * d.z / 4.3, d.y + shy * d.z / 4.3, 20)) { const x = d.x + shx * d.z / 4.3, y = d.y + shy * d.z / 4.3; ctx.save(); ctx.translate(x, y); ctx.rotate(d.a); for (const [ax, ay] of [[6, 6], [6, -6], [-6, 6], [-6, -6]]) { ctx.beginPath(); ctx.arc(ax, ay, 4, 0, 7); ctx.fill(); } ctx.fillRect(-4, -2.5, 8, 5); ctx.restore(); }
  if (D.plane) { const p = D.plane, x = p.x0 + p.dx * p.s + shx * p.z / 4.3, y = p.y0 + p.dy * p.s + shy * p.z / 4.3; if (inV(x, y, 80)) { ctx.save(); ctx.globalAlpha = .7; planeShape(x, y, Math.atan2(p.dy, p.dx), 1, 'rgba(0,0,0,.2)', null); ctx.restore(); } }
  for (const b of D.balloons) { const x = b.x + shx * b.z / 4.3, y = b.y + shy * b.z / 4.3; if (inV(x, y, 40)) { ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.fill(); } }
}
function drawRail(D, VR, inV) {
  const R = D.rail, ux = cam.x - R.x, uy = cam.y - R.y, along = ux * R.dx + uy * R.dy, perp = Math.abs(-ux * R.dy + uy * R.dx);
  if (perp > VR * 1.45 + 40) return;
  const s0 = Math.max(0, along - VR * 1.5), s1 = Math.min(R.len, along + VR * 1.5), a = Math.atan2(R.dy, R.dx);
  if (s1 <= s0) return;
  ctx.save(); ctx.translate(R.x, R.y); ctx.rotate(a);
  ctx.fillStyle = T.pal.out; ctx.fillRect(s0, -17, s1 - s0, 34);                         // the cleared verge
  ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(s0, -17, s1 - s0, 2); ctx.fillRect(s0, 15, s1 - s0, 2);
  ctx.fillStyle = '#8d877e'; ctx.fillRect(s0, -9, s1 - s0, 18);                          // the ballast
  ctx.fillStyle = '#5b4a39'; for (let s = Math.ceil(s0 / 7) * 7; s < s1; s += 7) ctx.fillRect(s, -7.5, 2.6, 15); // sleepers
  ctx.fillStyle = '#c3c7cf'; ctx.fillRect(s0, -5, s1 - s0, 1.4); ctx.fillRect(s0, 3.6, s1 - s0, 1.4); // the rails
  const tr = D.train;
  if (tr) for (let k = 0; k < tr.n; k++) { // the train: the engine leading, then the carriages (or wagons)
    const s = tr.u - tr.dir * k * 48; if (s < s0 - 60 || s > s1 + 60) continue;
    ctx.save(); ctx.translate(s, 0); if (tr.dir < 0) ctx.rotate(Math.PI);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-21, -5, 46, 14);
    if (k === 0) { ctx.fillStyle = tr.col; ctx.beginPath(); ctx.roundRect(-22, -6.5, 44, 13, [2, 6, 6, 2]); ctx.fill(); ctx.fillStyle = '#20252c'; ctx.fillRect(15, -5, 3, 10); ctx.fillStyle = 'rgba(255,255,255,.3)'; for (let f = -14; f < 10; f += 8) ctx.fillRect(f, -3, 5, 6); }
    else if (tr.freight) { ctx.fillStyle = ['#8a4b2a', '#3d5a80', '#6b705c', '#bc4749'][k % 4]; ctx.fillRect(-22, -6, 44, 12); ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let f = -20; f < 22; f += 6) ctx.fillRect(f, -6, 1, 12); }
    else { ctx.fillStyle = '#e9ecef'; ctx.beginPath(); ctx.roundRect(-22, -6, 44, 12, 2); ctx.fill(); ctx.fillStyle = tr.col; ctx.fillRect(-22, -1, 44, 2); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(-12, -4, 2, 8); ctx.fillRect(8, -4, 2, 8); }
    ctx.restore();
  }
  ctx.restore();
}
function boatAt(b) { if (b.loop) { const [cx, cy, rx, ry] = b.loop; return [cx + Math.cos(b.th) * rx, cy + Math.sin(b.th) * ry, Math.atan2(Math.cos(b.th) * ry * b.dir, -Math.sin(b.th) * rx * b.dir)]; } const [x0, y0, dx, dy] = b.line; return [x0 + dx * b.u, y0 + dy * b.u, Math.atan2(dy * b.dir, dx * b.dir)]; }
function drawBoat(b, inV, t) {
  const [x, y, a] = boatAt(b); if (!inV(x, y, b.L + 40)) return;
  const L = b.L, wk = b.kind === 'motor' ? 1 : b.kind === 'row' ? .25 : .5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); // the wake: a V spreading behind, and the churned water
  ctx.moveTo(-L * .45, -L * .1); ctx.lineTo(-L * .45 - 60 * wk, -L * .1 - 26 * wk); ctx.moveTo(-L * .45, L * .1); ctx.lineTo(-L * .45 - 60 * wk, L * .1 + 26 * wk); ctx.stroke();
  if (b.kind === 'motor') { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-L * .5 - 18, 0, 20, 3.5, 0, 0, 7); ctx.fill(); }
  const hull = () => { ctx.beginPath(); ctx.moveTo(-L / 2, -L / 7); ctx.lineTo(L * .2, -L / 7); ctx.quadraticCurveTo(L / 2, 0, L * .2, L / 7); ctx.lineTo(-L / 2, L / 7); ctx.closePath(); };
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.save(); ctx.translate(3, 3); hull(); ctx.fill(); ctx.restore();
  if (b.kind === 'row') { ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 2.6, 0, 0, 7); ctx.fill(); const o = Math.sin(t * 3) * .5; ctx.strokeStyle = '#d9c39a'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(-2 + o * 3, -7); ctx.moveTo(0, 2); ctx.lineTo(-2 + o * 3, 7); ctx.stroke(); ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(.5, 0, 1.4, 0, 7); ctx.fill(); ctx.restore(); return; }
  ctx.fillStyle = '#fafafa'; hull(); ctx.fill();
  if (b.kind === 'sail') { ctx.fillStyle = '#b98b5a'; ctx.fillRect(-L * .4, -L * .07, L * .5, L * .14); ctx.strokeStyle = '#555'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(-L * .05, 0); ctx.lineTo(-L * .42, 0); ctx.stroke(); const sw = Math.sin(windA - a) * L * .35; ctx.fillStyle = 'rgba(250,250,245,.95)'; ctx.beginPath(); ctx.moveTo(-L * .05, 0); ctx.quadraticCurveTo(-L * .25, sw * .9, -L * .42, sw * .3); ctx.closePath(); ctx.fill(); }
  else { ctx.fillStyle = b.kind === 'yacht' ? '#b98b5a' : b.col; ctx.fillRect(-L * .4, -L / 14, L * .55, L / 7); ctx.fillStyle = '#eef3f6'; ctx.fillRect(-L * .25, -L / 12, L * .26, L / 6); ctx.fillStyle = '#35546e'; ctx.fillRect(0, -L / 12, L * .05, L / 6); }
  ctx.restore();
}
function drawCamp(cp, t, sx, sy) {
  ctx.fillStyle = cp.e; ctx.beginPath(); ctx.ellipse(cp.x, cp.y, cp.r + 12, cp.r + 6, cp.a, 0, 7); ctx.fill(); // the field (a clearing, if it's among the trees), worn by the campers
  ctx.fillStyle = cp.g; ctx.beginPath(); ctx.ellipse(cp.x, cp.y, cp.r + 8, cp.r + 3, cp.a, 0, 7); ctx.fill();
  for (const v of cp.vans) drawVan(v);
  for (const k of cp.tents) { // tents from above: a dome (poles crossing over the top) or a ridge tent, the door flap at one end
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a); const s = k.s;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); k.ridge ? ctx.rect(-s + sx * 4, -s * .7 + sy * 4, 2 * s, 1.4 * s) : ctx.roundRect(-s + sx * 4, -s + sy * 4, 2 * s, 2 * s, s * .7); ctx.fill();
    if (k.ridge) { ctx.fillStyle = k.dk; ctx.fillRect(-s, 0, 2 * s, s * .7); ctx.fillStyle = k.col; ctx.fillRect(-s, -s * .7, 2 * s, s * .7); ctx.fillStyle = k.lt; ctx.fillRect(-s, -.4, 2 * s, .8); }
    else { ctx.fillStyle = k.col; ctx.beginPath(); ctx.roundRect(-s, -s, 2 * s, 2 * s, s * .7); ctx.fill(); ctx.fillStyle = k.lt; ctx.beginPath(); ctx.roundRect(-s, -s, s, s, [s * .7, 0, 0, 0]); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(-s * .75, -s * .75); ctx.lineTo(s * .75, s * .75); ctx.moveTo(s * .75, -s * .75); ctx.lineTo(-s * .75, s * .75); ctx.stroke(); }
    ctx.fillStyle = k.dk; ctx.fillRect(s - 2.2, -s * .3, 2.6, s * .6);
    ctx.restore();
  }
  const f = cp.fire; // the campfire: a ring of stones, the logs, the flames, and the smoke drifting off downwind
  ctx.fillStyle = '#7d7a75'; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 5.2, f.y + Math.sin(a) * 5.2, 1.3, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#2b2622'; ctx.beginPath(); ctx.arc(f.x, f.y, 4, 0, 7); ctx.fill();
  const fl = .7 + .3 * Math.sin(t * 13 + f.x) * Math.sin(t * 7.3); ctx.fillStyle = `rgba(255,${120 + 60 * fl | 0},30,.9)`; ctx.beginPath(); ctx.arc(f.x, f.y, 2.6 * fl, 0, 7); ctx.fill();
  for (let k = 0; k < 4; k++) { const p = (t * .35 + k / 4) % 1, d = 6 + p * 46; ctx.fillStyle = `rgba(200,200,200,${.22 * (1 - p)})`; ctx.beginPath(); ctx.arc(f.x + Math.cos(windA) * d + Math.sin(t + k) * 3, f.y + Math.sin(windA) * d, 3 + p * 9, 0, 7); ctx.fill(); }
  for (const g of cp.flags) drawFlag(g.x, g.y, g.cols, 13, 7, g.k, t);
}
function drawVan(v) { // a caravan (with its awning out), a camper van, or a car
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.a);
  if (v.kind === 'car') { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-6, -2.5, 15, 8); ctx.fillStyle = v.col; ctx.beginPath(); ctx.roundRect(-7.5, -3.5, 15, 7, 2.5); ctx.fill(); ctx.fillStyle = 'rgba(20,30,40,.8)'; ctx.fillRect(1.5, -2.6, 2.6, 5.2); ctx.fillRect(-4.5, -2.4, 1.6, 4.8); ctx.restore(); return; }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-11, -4, 26, 13);
  ctx.fillStyle = '#f2efe6'; ctx.beginPath(); ctx.roundRect(-13, -5.5, 26, 11, 3); ctx.fill();
  ctx.fillStyle = v.col; ctx.fillRect(-13, -1, 26, 1.6);
  ctx.fillStyle = '#d4cfc4'; ctx.fillRect(-4, -2.5, 6, 5); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .5; ctx.strokeRect(-4, -2.5, 6, 5);
  if (v.kind === 'caravan') { ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(18, 0); ctx.stroke(); for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#fff' : v.col; ctx.fillRect(-10 + k * 4, 5.5, 4, 6); } }
  else { ctx.fillStyle = '#26323c'; ctx.fillRect(9, -4.5, 3, 9); }
  ctx.restore();
}
function drawFlag(x, y, cols, len, h, k, t) { // a flag on a pole, streaming downwind (limp when it's calm)
  const ws = clamp(windS ?? .3, 0, 1), L = len * (.5 + .5 * Math.min(1, ws + .35)), a = windA + Math.sin(t * 2.3 + k) * .25 * (1.2 - ws), c = Math.cos(a), s = Math.sin(a);
  ctx.fillStyle = '#d8d8d8'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 7); ctx.fill();
  const n = cols.length, seg = 4;
  for (let j = 0; j < n; j++) { ctx.fillStyle = cols[j]; ctx.beginPath();
    for (let q = 0; q <= seg; q++) { const u = q / seg * L, wv = Math.sin(t * 7 + k - q * 1.2) * 1.4 * (q / seg), o = -h / 2 + j * h / n + wv; ctx.lineTo(x + u * c - o * s, y + u * s + o * c); }
    for (let q = seg; q >= 0; q--) { const u = q / seg * L, wv = Math.sin(t * 7 + k - q * 1.2) * 1.4 * (q / seg), o = -h / 2 + (j + 1) * h / n + wv; ctx.lineTo(x + u * c - o * s, y + u * s + o * c); }
    ctx.closePath(); ctx.fill(); }
}
function drawHome(h) { // a team's motorhome: long and white, a stripe in the team's colours, its awning out over the paddock
  const own = cars.filter(c => c.box === h.k && !c.gone), col = own.length ? (weekend && weekend.teams && own[0].team >= 0 ? teamCol(own[0].team) : own[0].col) : '#9aa0a8';
  ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-21, -6, 46, 18);
  ctx.fillStyle = '#f4f5f7'; ctx.beginPath(); ctx.roundRect(-24, -9, 48, 18, 3); ctx.fill();
  ctx.fillStyle = col; ctx.fillRect(-24, -2, 48, 4); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-24, 7, 48, 2);
  ctx.fillStyle = '#c9ccd2'; for (const u of [-14, 2]) ctx.fillRect(u, -6, 8, 3);
  const s = -pit.side; ctx.fillStyle = col; ctx.globalAlpha = .85; ctx.fillRect(-18, s > 0 ? 9 : -17, 36, 8); ctx.globalAlpha = 1; // (the awning, on the side towards the garages)
  ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let u = -18; u < 18; u += 6) ctx.fillRect(u, s > 0 ? 9 : -17, 3, 8);
  ctx.restore();
}
function drawStage(st, t) { // the festival stage: a floor, a coloured canopy, speaker stacks, the lighting truss
  ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.a);
  ctx.fillStyle = st.e; ctx.beginPath(); ctx.ellipse(18, 0, 86, 74, 0, 0, 7); ctx.fill(); ctx.fillStyle = st.g; ctx.beginPath(); ctx.ellipse(18, 0, 82, 70, 0, 0, 7); ctx.fill(); // (the field)
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-26, -40, 46, 88);
  ctx.fillStyle = '#2a2b31'; ctx.fillRect(-30, -44, 44, 88);
  const g = ctx.createLinearGradient(-30, 0, 14, 0); g.addColorStop(0, '#8338ec'); g.addColorStop(1, '#e63946'); ctx.fillStyle = g; ctx.globalAlpha = .9; ctx.fillRect(-30, -44, 30, 88); ctx.globalAlpha = 1;
  ctx.strokeStyle = '#9aa0aa'; ctx.lineWidth = 1.5; ctx.strokeRect(-28, -42, 40, 84);
  ctx.fillStyle = '#111'; for (const y of [-40, 32]) ctx.fillRect(8, y, 9, 9);
  ctx.restore();
}
function drawTruck2(k) { // a food truck by the stands, its hatch open and an awning out
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-10, -3, 24, 12);
  ctx.fillStyle = k.col; ctx.beginPath(); ctx.roundRect(-12, -5, 24, 10, 2); ctx.fill(); ctx.fillStyle = '#26323c'; ctx.fillRect(8, -4, 3, 8);
  for (let u = 0; u < 4; u++) { ctx.fillStyle = u % 2 ? '#fff' : k.aw; ctx.fillRect(-10 + u * 4, 5, 4, 5); }
  ctx.restore();
}
function drawXTree(x, shx, shy) { // a Christmas tree from above: layers of branches, baubles, a star on top
  const s = x.s; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(x.x + shx * 3, x.y + shy * 3, s, 0, 7); ctx.fill();
  for (const [k, col] of [[1, '#1d5a2c'], [.72, '#23703a'], [.45, '#2c8746']]) { ctx.fillStyle = col; ctx.beginPath(); for (let j = 0; j < 16; j++) { const a = j / 16 * 6.283, r = s * k * (j % 2 ? .78 : 1); ctx.lineTo(x.x + Math.cos(a) * r, x.y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
  for (const [a, f, col] of x.b) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x.x + Math.cos(a) * s * f, x.y + Math.sin(a) * s * f, 1.3, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffd23b'; ctx.beginPath(); for (let j = 0; j < 10; j++) { const a = j / 10 * 6.283 - Math.PI / 2, r = j % 2 ? 1.5 : 3.6; ctx.lineTo(x.x + Math.cos(a) * r, x.y + Math.sin(a) * r); } ctx.closePath(); ctx.fill();
}
function drawPumpkin(p) { // a pumpkin from above: ribbed, orange, a green stalk
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(p.x + 1.5, p.y + 1.5, p.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8740c'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(120,50,0,.45)'; ctx.lineWidth = .7; ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * p.r * .95, p.y + Math.sin(a) * p.r * .95); } ctx.stroke();
  ctx.fillStyle = '#4a7a2a'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, 7); ctx.fill();
}
function drawString(s, t, glow) { // a string of lights (winter) or bunting: the wire, then a bulb or a little flag at every point
  const P2 = s.pts, n = P2.length / 2, cols = s.cols;
  if (!glow) { ctx.strokeStyle = 'rgba(30,30,30,.55)'; ctx.lineWidth = .6; ctx.beginPath(); for (let k = 0; k < n; k++) k ? ctx.lineTo(P2[k * 2], P2[k * 2 + 1]) : ctx.moveTo(P2[0], P2[1]); ctx.stroke(); }
  for (let k = 0; k < n; k++) {
    const x = P2[k * 2], y = P2[k * 2 + 1], col = cols[k % cols.length];
    if (s.bulbs) { const tw = .55 + .45 * Math.sin(t * 2.2 + k * 1.7); if (glow) { ctx.globalAlpha = tw; ctx.fillStyle = col; ctx.fillRect(x - 1.4, y - 1.4, 2.8, 2.8); } else { ctx.fillStyle = col; ctx.fillRect(x - .9, y - .9, 1.8, 1.8); } }
    else if (!glow) { const nx = s.nx || 0, ny = s.ny || 0, bx = k + 1 < n ? P2[k * 2 + 2] - x : x - P2[k * 2 - 2], by = k + 1 < n ? P2[k * 2 + 3] - y : y - P2[k * 2 - 1], bl = Math.hypot(bx, by) || 1, ux = bx / bl * 2.4, uy = by / bl * 2.4, ox = nx ? nx * 4.5 : -uy * 1.9, oy = ny ? ny * 4.5 : ux * 1.9; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - ux, y - uy); ctx.lineTo(x + ux, y + uy); ctx.lineTo(x + ox, y + oy); ctx.closePath(); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function drawBanners(inV, t) { // the teams' colours: a banner on each garage's roof with its drivers' numbers, their flags out front, the team's stand on the pit wall; fans' banners on the main grandstand
  const s = pit.side;
  pit.boxes.forEach((b, k) => {
    const g = pit.garages[k]; if (!g || !inV(g.x, g.y, 60)) return;
    const own = cars.filter(c => c.box === k && !c.gone); if (!own.length) return;
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.a);
    own.forEach((c, j) => { const w = 44 / own.length, x0 = -22 + j * w; ctx.fillStyle = c.col; ctx.fillRect(x0, -6, w, 12); ctx.fillStyle = c.liv && c.liv.c2 || '#fff'; ctx.fillRect(x0, s > 0 ? 4 : -6, w, 2);
      if (c.liv && c.liv.num) { ctx.save(); ctx.translate(x0 + w / 2, 0); if (s < 0) ctx.rotate(Math.PI); ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = hexRgb(c.col).reduce((a, v) => a + v, 0) > 480 ? '#111' : '#fff'; ctx.fillText(c.liv.num, 0, 3); ctx.restore(); } });
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = .8; ctx.strokeRect(-22, -6, 44, 12);
    ctx.restore();
    own.forEach((c, j) => { const f = offset({ x: g.x, y: g.y, a: g.a }, -s * 24), u = j ? 18 : -18, x = f.x + Math.cos(g.a) * u, y = f.y + Math.sin(g.a) * u; drawFlag(x, y, [c.col, c.liv && c.liv.c2 || '#fff', c.col], 11, 6, k * 2 + j, t); }); // (out front, either side of the door)
    const w = offset({ x: b.x, y: b.y, a: b.a }, -s * (PIT_OFF + 10 - TW / 2 - 17)), col = weekend && weekend.teams && own[0].team >= 0 ? teamCol(own[0].team) : own[0].col; // the team's stand on the pit wall
    ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(b.a); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-12, -3, 26, 9); ctx.fillStyle = col; ctx.fillRect(-14, -4.5, 26, 9); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-14, -4.5, 26, 2);
    ctx.fillStyle = '#e8e8e8'; for (const u of [-8, 0, 8]) { ctx.beginPath(); ctx.arc(u, s * 8, 1.8, 0, 7); ctx.fill(); } ctx.restore();
  });
  const st = stands[0]; if (!st || !inV(st.x, st.y, st.L)) return; // fans' banners hung over the front of the main grandstand
  const who = [car, ...cars.filter(c => c !== car && ['Tia', 'Cody', 'Billy', 'Ryan', 'Julian'].includes(c.name)), ...standings().slice(0, 2)].filter((c, i, a) => c && a.indexOf(c) === i).slice(0, 7);
  who.forEach((c, i) => {
    const u = -st.L + (i + .5) * 2 * st.L / who.length, x = st.x + u * st.c + 1.5 * st.s, y = st.y + u * st.s - 1.5 * st.c, txt2 = `GO ${dn(c.name).toUpperCase().slice(0, 9)}!`;
    ctx.save(); ctx.translate(x, y); ctx.rotate(st.a); ctx.fillStyle = c.col; ctx.fillRect(-26, -3.5, 52, 8); ctx.fillStyle = c.liv && c.liv.c2 || '#fff'; ctx.fillRect(-26, 3.5, 52, 1);
    ctx.font = 'bold 5.5px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = hexRgb(c.col).reduce((a, v) => a + v, 0) > 480 ? '#111' : '#fff'; ctx.rotate(Math.PI); ctx.fillText(txt2, 0, 1); ctx.restore();
  });
}
function planeShape(x, y, a, k, body, wing) { // an airliner from above: fuselage, swept wings, tailplane, engines (k: its scale)
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
  ctx.fillStyle = wing || body; ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(-12, -36); ctx.lineTo(-18, -36); ctx.lineTo(-8, -3); ctx.lineTo(-8, 3); ctx.lineTo(-18, 36); ctx.lineTo(-12, 36); ctx.lineTo(6, 3); ctx.closePath(); ctx.fill(); // wings
  ctx.beginPath(); ctx.moveTo(-28, -2); ctx.lineTo(-36, -13); ctx.lineTo(-40, -13); ctx.lineTo(-35, -2); ctx.lineTo(-35, 2); ctx.lineTo(-40, 13); ctx.lineTo(-36, 13); ctx.lineTo(-28, 2); ctx.closePath(); ctx.fill(); // tailplane
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(-3, 0, 37, 4.2, 0, 0, 7); ctx.fill(); // fuselage
  if (wing) { ctx.fillStyle = '#9aa1ab'; for (const s of [-1, 1]) ctx.fillRect(-4, s * 13 - 1.6, 8, 3.2); ctx.fillStyle = '#1d4fa8'; ctx.fillRect(-38, -1, 9, 2); ctx.fillStyle = '#26323c'; ctx.fillRect(29, -1.6, 3, 3.2); }
  ctx.restore();
}
function drawDecoHigh() { // (over the cars) the camera drones, a plane coming in to land, the festival's balloons
  const D = decoOf(); if (!D) return;
  const VR = Math.hypot(VW, VH) / zm / 2 + 60, inV = (x, y, m = 0) => Math.abs(x - cam.x) < VR + m && Math.abs(y - cam.y) < VR + m, t = performance.now() / 1000;
  for (const b of D.balloons) if (inV(b.x, b.y, 60)) { const r = 22 * (1 + b.z / 400); ctx.save(); ctx.translate(b.x, b.y); for (let k = 0; k < 12; k++) { ctx.fillStyle = k % 2 ? b.c1 : b.c2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, k / 12 * 6.283, (k + 1) / 12 * 6.283); ctx.fill(); } ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(-r * .3, -r * .3, r * .5, 0, 7); ctx.fill(); ctx.fillStyle = b.c1; ctx.beginPath(); ctx.arc(0, 0, r * .22, 0, 7); ctx.fill(); if (b.burn > 0) { ctx.fillStyle = `rgba(255,${170 + Math.random() * 60 | 0},60,.9)`; ctx.beginPath(); ctx.arc(0, 0, r * .16, 0, 7); ctx.fill(); } ctx.restore(); } // (the burner flaring, seen through the top)
  if (D.plane) { const p = D.plane, x = p.x0 + p.dx * p.s, y = p.y0 + p.dy * p.s; if (inV(x, y, 120)) planeShape(x, y, Math.atan2(p.dy, p.dx), 1 + p.z / 420, '#eef1f4', '#d5dae0'); }
  for (const d of D.drones) {
    if (!inV(d.x, d.y, 20)) continue;
    const k = 1 + d.z / 380, bob = Math.sin(t * 2.1 + d.z) * 1.2;
    ctx.save(); ctx.translate(d.x, d.y + bob); ctx.rotate(d.a); ctx.scale(k, k);
    ctx.strokeStyle = '#2a2d33'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.moveTo(-6, 6); ctx.lineTo(6, -6); ctx.stroke(); // the arms
    for (const [ax, ay] of [[6, 6], [6, -6], [-6, 6], [-6, -6]]) { ctx.fillStyle = 'rgba(190,195,205,.32)'; ctx.beginPath(); ctx.arc(ax, ay, 4.2, 0, 7); ctx.fill(); const r = t * 40 + ax; ctx.strokeStyle = 'rgba(40,40,45,.7)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(ax - Math.cos(r) * 4, ay - Math.sin(r) * 4); ctx.lineTo(ax + Math.cos(r) * 4, ay + Math.sin(r) * 4); ctx.stroke(); } // the props, spinning
    ctx.fillStyle = '#33373f'; ctx.beginPath(); ctx.roundRect(-4.5, -3, 9, 6, 1.5); ctx.fill(); ctx.fillStyle = '#e8e8e8'; ctx.fillRect(-4.5, -.6, 9, 1.2); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(4.6, 0, 1.5, 0, 7); ctx.fill(); // the body; the camera under its nose
    ctx.restore();
  }
}
function drawDecoGlow(tf) { // (after the darkness) everything that lights up at night, and the night sky
  const D = decoOf(); if (!D) return;
  const k = glowK(); if (k < .03 && !D.fw.length) return;
  const VR = Math.hypot(VW, VH) / zm / 2 + 80, inV = (x, y, m = 0) => Math.abs(x - cam.x) < VR + m && Math.abs(y - cam.y) < VR + m, t = performance.now() / 1000, blink = (per, on, ph = 0) => ((t + ph) % per) < on;
  setT(...tf); ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, rgb, a) => { ctx.globalAlpha = Math.min(1, a); ctx.drawImage(lightSprite(rgb), x - r, y - r, r * 2, r * 2); };
  if (scOn('nightSky') && k > .45 && (opts.weather !== 1 || T.nightRace) && D.stars.length) { // stars in the water (not in the rain)
    ctx.fillStyle = '#fff';
    for (const s of D.stars) if (inV(s.x, s.y)) { ctx.globalAlpha = (k - .45) * 1.8 * s.b * (.55 + .45 * Math.sin(t * 2.6 + s.ph)); ctx.fillRect(s.x - s.s / 2, s.y - s.s / 2, s.s, s.s); }
  }
  for (const cp of D.camps) if (inV(cp.x, cp.y, cp.r + 60)) { // campfires; lanterns in the tents
    const f = cp.fire, fl = .75 + .25 * Math.sin(t * 13 + f.x) * Math.sin(t * 7.3 + f.y);
    glow(f.x, f.y, 34 * fl, '255,150,60', .9 * k); glow(f.x, f.y, 8, '255,230,160', k);
    for (const tn of cp.tents) if (tn.lamp) glow(tn.x, tn.y, tn.s * 1.5, '255,214,150', .55 * k);
  }
  for (const s of D.strings) if (s.bulbs && s.bb[2] > cam.x - VR && s.bb[0] < cam.x + VR && s.bb[3] > cam.y - VR && s.bb[1] < cam.y + VR) { ctx.globalAlpha = k; drawString(s, t, true); }
  for (const x of D.xtrees) if (inV(x.x, x.y, 20)) { for (const [a, f, col] of x.b) { const [r, g, b] = hexRgb(col); glow(x.x + Math.cos(a) * x.s * f, x.y + Math.sin(a) * x.s * f, 4.5, `${r},${g},${b}`, k * (.6 + .4 * Math.sin(t * 3 + a * 5))); } glow(x.x, x.y, 9, '255,220,90', k); }
  for (const p of D.pumpkins) if (inV(p.x, p.y, 20)) { const fl = .7 + .3 * Math.sin(t * 9 + p.ph) * Math.sin(t * 5.1 + p.ph * 2); glow(p.x, p.y, 16 * fl, '255,130,30', .9 * k); }
  if (D.stage && inV(D.stage.x, D.stage.y, 260)) { // the stage lights, sweeping out over the crowd
    const st = D.stage; ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.a);
    for (let j = 0; j < 4; j++) { const a = Math.sin(t * (.9 + j * .23) + j) * .7, rgb = ['255,60,200', '60,200,255', '170,90,255', '255,220,80'][j]; ctx.save(); ctx.translate(12, -30 + j * 20); ctx.rotate(a); ctx.globalAlpha = .28 * k; ctx.drawImage(beamSprite(rgb), 0, -40, 150, 80); ctx.restore(); }
    ctx.restore(); glow(st.x, st.y, 70, '200,120,255', .35 * k);
  }
  if (scOn('nightDet')) {
    for (const b of boards) if (inV(b.x, b.y, b.w ? 90 : 40)) { const [r, g, bl] = hexRgb(b.bg === '#111' ? b.fg : b.bg), bw = b.w || 70, bh = b.h || 7; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.globalAlpha = (b.w ? .28 : .5) * k; ctx.fillStyle = b.bg === '#111' ? b.fg : b.bg; ctx.fillRect(-bw / 2, -bh / 2, bw, bh); ctx.restore(); glow(b.x, b.y, b.w ? 95 : 44, `${r},${g},${bl}`, .3 * k); } // (lit billboards; the big ones: lit softer, so their names still read)
    if (T.wheel) { // the big wheel, lit up: bulbs chasing round the rim, the gondolas glowing
      const [wx, wy, r] = T.wheel, X = wx + T.shift[0], Y = wy + T.shift[1], rot = performance.now() / 7000;
      if (inV(X, Y, r + 40)) {
        const cols = ['255,80,80', '255,210,80', '80,220,255', '200,120,255'];
        for (let j = 0; j < 28; j++) { const u = -r + (j + .5) * 2 * r / 28, c = cols[(j + ((t * 6) | 0)) % 4]; glow(X + u, Y, 5, c, k); }
        for (let g = 0; g < 16; g++) { const a = rot + g * Math.PI * 2 / 16, s = Math.sin(a); glow(X + r * Math.cos(a), Y + 7, 6 + 2 * s, cols[g % 4], .7 * k); }
        glow(X, Y, 14, '255,240,200', k);
      }
    }
    if (['city', 'monaco', 'corniche'].includes(T.scenery)) for (let j = 0; j < roofs.length; j++) { // the city's glow, lit windows, and red lights on the tall towers
      const [x, y, w, h] = roofs[j], m = Math.max(w, h); if (!inV(x, y, m)) continue;
      glow(x, y, m * .95, '255,170,90', .1 * k);
      if ((j * 7) % 3 === 0) { ctx.globalAlpha = .6 * k; ctx.fillStyle = 'rgb(255,214,140)'; for (let q = 0; q < 3; q++) ctx.fillRect(x + ((j * 13 + q * 29) % 40) - 20, y + ((j * 17 + q * 23) % 30) - 15, 4, 3); }
      if (m > 120 && blink(1.6, .35, j * .37)) glow(x, y, 9, '255,40,40', k);
    }
  }
  for (const b of D.boats) { const [x, y, a] = boatAt(b); if (!inV(x, y, 30) || b.kind === 'row') continue; const c = Math.cos(a), s = Math.sin(a), L = b.L / 2; glow(x + c * L * .3 - s * 3, y + s * L * .3 + c * 3, 4, '80,255,120', k); glow(x + c * L * .3 + s * 3, y + s * L * .3 - c * 3, 4, '255,60,60', k); glow(x, y, 5, '255,250,230', .8 * k); } // (port red, starboard green, a masthead light)
  if (D.train) { const R = D.rail, tr = D.train; for (let j = 0; j < tr.n; j++) { const s = tr.u - tr.dir * j * 48, x = R.x + R.dx * s, y = R.y + R.dy * s; if (!inV(x, y, 50)) continue; if (j === 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(R.dy, R.dx) + (tr.dir < 0 ? Math.PI : 0)); ctx.globalAlpha = .3 * k; ctx.drawImage(beamSprite('255,244,214'), 22, -60, 200, 120); ctx.restore(); } else if (!tr.freight) glow(x, y, 20, '255,220,150', .45 * k); } }
  const nav = (x, y, a, sc) => { const c = Math.cos(a), s = Math.sin(a), w = 36 * sc, L = 37 * sc; glow(x - s * w * .4 - c * 12 * sc, y + c * w * .4 - s * 12 * sc, 7 * sc, '80,255,120', k); glow(x + s * w * .4 - c * 12 * sc, y - c * w * .4 - s * 12 * sc, 7 * sc, '255,50,50', k); if (blink(1.2, .08) || blink(1.2, .08, .25)) glow(x - c * L, y - s * L, 12 * sc, '255,255,255', k); if (blink(1, .5, .5)) glow(x, y, 6 * sc, '255,40,40', .8 * k); };
  if (D.plane) { const p = D.plane, x = p.x0 + p.dx * p.s, y = p.y0 + p.dy * p.s, a = Math.atan2(p.dy, p.dx), sc = 1 + p.z / 420; if (inV(x, y, 200)) { nav(x, y, a, sc); ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = .35 * k; ctx.drawImage(beamSprite('255,250,235'), 30 * sc, -70, 260, 140); ctx.restore(); } } // (its landing lights)
  for (const p of D.sky) if (inV(p.x, p.y, 40)) nav(p.x, p.y, Math.atan2(p.dy, p.dx), .45);
  for (const d of D.drones) if (inV(d.x, d.y, 20)) { const c = Math.cos(d.a), s = Math.sin(d.a); glow(d.x + c * 6, d.y + s * 6, 5, '120,255,150', k); glow(d.x - c * 6, d.y - s * 6, 5, '255,60,60', k); if (blink(1.1, .07, d.z)) glow(d.x, d.y, 12, '255,255,255', k); }
  if (D.season === 2 && k > .5) { // Halloween night: bats round the lamps, a ghost or two drifting over the infield
    ctx.globalCompositeOperation = 'source-over'; let n = 0;
    for (const l of lamps) { if (n >= 6 || !inV(l.x, l.y)) continue; n++; for (let j = 0; j < 3; j++) { const a = t * (1.2 + j * .3) + l.x + j * 2, r = 30 + j * 14, x = l.x + Math.cos(a) * r, y = l.y + Math.sin(a * 1.3) * r * .7, fl = Math.sin(t * 22 + j) * 2.5; ctx.fillStyle = 'rgba(20,10,25,.9)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 2 + fl); ctx.lineTo(x - 2, y); ctx.lineTo(x, y + 1.5); ctx.lineTo(x + 2, y); ctx.lineTo(x + 5, y - 2 + fl); ctx.closePath(); ctx.fill(); } }
    for (let j = 0; j < 2; j++) { const x = cam.x + Math.sin(t * .11 + j * 3) * VR * .7, y = cam.y + Math.cos(t * .08 + j * 2) * VR * .5; if (surf(x, y) !== 4) continue; ctx.globalAlpha = .38 * k; ctx.fillStyle = '#eef2ff'; ctx.beginPath(); ctx.arc(x, y - 4, 7, Math.PI, 0); for (let q = 0; q <= 4; q++) ctx.lineTo(x + 7 - q * 3.5, y + 7 + (q % 2 ? 2 : -1) + Math.sin(t * 4 + q) * 1); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#111'; ctx.globalAlpha = .6 * k; ctx.fillRect(x - 3, y - 5, 1.6, 2.4); ctx.fillRect(x + 1.4, y - 5, 1.6, 2.4); }
    ctx.globalCompositeOperation = 'lighter';
  }
  for (const f of D.flash) { const a = 1 - (D.t - f.at) / 30; if (a > 0 && D.t >= f.at && inV(f.x, f.y, 200)) glow(f.x, f.y, 170, f.rgb, .25 * a); } // (the burst lights up the ground, in its colour)
  for (const p of D.fw) { if (D.t < p.at || !inV(p.x, p.y)) continue; ctx.globalAlpha = Math.min(1, p.life / 35); ctx.fillStyle = p.col; ctx.fillRect(p.x - 1.6, p.y - 1.6, 3.2, 3.2); ctx.globalAlpha *= .35; ctx.fillRect(p.x - p.vx * 3 - 1.2, p.y - p.vy * 3 - 1.2, 2.4, 2.4); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
defOpts('opts', 'Graphics', 'Scenery', [
  { id: 'camping', label: 'Paddock and campsites', vals: ['Off', 'Endurance races', 'Every race'], def: 1, desc: 'The teams\' motorhomes behind the garages, with people strolling between them; and fans camping out round the circuit for the long race: tents and caravans, a campfire (glowing at night), flags, and the campers milling about.' },
  { id: 'pitBanners', label: 'Team banners', vals: OFFON, def: 1, desc: 'Each garage\'s roof in its drivers\' colours with their numbers, their flags out front, the team\'s stand on the pit wall; and fans\' banners on the main grandstand ("GO TIA!"), yours among them.' },
  { id: 'drones', label: 'Camera drones', vals: OFFON, def: 1, desc: 'Camera drones over the race (and their shadows): one with the leader, one over the grid and then the start line, one over the closest fight near the camera. Blinking lights at night.' },
  { id: 'decos', label: 'Decorations', vals: ['Off', 'For the time of year', 'Winter lights', 'Halloween', 'Summer festival'], def: 1, desc: 'For the time of year: Halloween from mid-October, winter lights from the end of November to early January, a summer festival from midsummer to the end of August (the race\'s date: see Rules > Seasons). Winter lights: strings of lights along the stands and the pit wall, Christmas trees. Halloween: pumpkins glowing along the barriers, orange and purple bunting, orange lamps, bats and the odd ghost at night. Summer festival: bunting, a stage behind the main stand (its lights sweeping at night), food trucks, hot-air balloons.' },
  { id: 'anim', label: 'Moving scenery', vals: OFFON, def: 1, desc: 'Boats on the water (motorboats with their wakes, sailing boats, yachts, rowing boats on the lake), a train every minute or two on the tracks with room for a railway, and planes coming in low to land.' },
  { id: 'nightSky', label: 'Night sky', vals: OFFON, def: 1, desc: 'At night: the stars reflected in the water, airliners\' lights crossing the sky, fireworks over the city (and the summer festival).' },
  { id: 'nightDet', label: 'Lit-up night details', vals: OFFON, def: 1, desc: 'At night: the advertising boards lit up, the big wheel\'s lights chasing round, and the city\'s glow, its lit windows and the red lights on the tall towers.' },
  { id: 'friendAds', label: "Friends' billboards", vals: ['Off', 'Big billboards', 'Every board'], def: 1, ch: () => reloadLook(), desc: 'Big billboards beyond the barriers down the straights, each an ad for a friend\'s business: TIA RACING, CODY\'S GARAGE, BILLY\'S BURGERS... (you too, by your name in Options > Profile). Every board: the little boards on the barriers carry the names too.' },
]);
