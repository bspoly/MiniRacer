// ---- 100% damage: the car is wrecked. It stops where it is and burns until the marshals clear it (then it's
// gone), and the safety car comes out: everyone single file behind it, no overtaking, until it pits again.
function retire(c, how = 'wreck') { // 'wreck' (100% damage): on fire, safety car. 'engine': parked, smoking
  if (racing() && !simulating) { if (how === 'wreck' && c.hitBy && step - c.hitBy.at < 300 && c.hitBy.by !== c.name) gridPen(c.hitBy.by, GP_N(), `causing ${c === car ? 'your' : c.name + "'s"} crash`); if (c.owe) { gridPen(c.name, GP_N(), c.owe.why + ', not served'); c.owe = null; } } // (grid penalties for the next round)
  c.out = true; c.fire = how === 'wreck'; c.burnUntil = step + 60 * 40; // (a fallback: the recovery truck normally takes it away first)
  c.fireOut = step + 60 * 7; c.outAt = step;                     // the marshals put the fire out
  c.medAt = c.fire ? step + 45 : 0;                              // a big crash: the medical car goes to it
  c.truckAt = step + 60 * (c.fire ? 6 : 3);                      // then the recovery truck
  c.pitPlan = c.pitting = false; c.service = 0; c.blue = null; c.mis = null;
  if (!c.fire) { // parked up after an engine failure: yellow flags, and the safety car only if it's stuck on the racing line
    say(`${c === car ? 'You are' : c.name + ' is'} out — engine failure`, '#f96');
    if (surf(c.x, c.y) < 2) caution(false);
    return;
  }
  crowdGasp(c, 1);
  say(`🔥 ${c === car ? 'Your car is' : c.name + "'s car is"} wrecked and on fire — out of the race!`, '#f63'); talk(c === car ? 'youWreck' : 'wreck', { a: c.name }, 3);
  if (c === car) { // you're out: the spectator cameras take over (a few seconds on your wreck first)
    stats.wrecks++; unlock('wreck');
    flash = '🔥 Car destroyed — you are out!'; flashT = 240; shake = 14;
    specTarget = car; specCam = 'tv'; tvNext = step + 200; caption = 'Your race is over';
  }
  beep(55, .7, 'sawtooth', .1);
  if (mode === 'spectate') { specTarget = c; caption = `🔥 ${c.name} is out!`; tvNext = step + 240; }
  if (!checkRedFlag()) caution(true);
}
function burnTick(c) { // flames and black smoke from a wreck (or just smoke from a dead engine), until it's taken away
  if (c.medAt && step >= c.medAt) { c.medAt = 0; dispatch('med', c); }
  if (c.truckAt && step >= c.truckAt) { c.truckAt = 0; dispatch('truck', c); }
  if (!c.fire && !c.walked && step - c.outAt > 50) { // a dead engine: the driver climbs out and walks to the barrier
    const q = offset({ x: P[c.idx].x, y: P[c.idx].y, a: ang[c.idx] }, (Math.sign(lateral(c)) || 1) * (ro[c.idx] - 8));
    c.walked = true; walkers.push({ c, x: c.x, y: c.y, tx: q.x, ty: q.y, v: null, done: false });
  }
  if (step >= c.burnUntil) { c.gone = true; say(`🚜 Marshals have cleared ${c === car ? 'your' : c.name + "'s"} car`, '#9cf'); return; }
  if (!c.fire || step >= c.fireOut) { // a dead engine, or the fire's out: smoke (steam off the wreck, fading)
    if (Math.random() < (c.fire ? .15 : .25)) parts.push({ x: c.x, y: c.y, vx: rnd(.1, .5), vy: rnd(-.4, .1), life: 60, max: 60, c: c.fire ? '120,120,120' : '150,150,150' });
    return;
  }
  for (let k = 0; k < 3; k++) parts.push({ x: c.x + rnd(-10, 10), y: c.y + rnd(-6, 6), vx: rnd(-.3, .3), vy: rnd(-.3, .3), life: 16, max: 16, c: Math.random() < .5 ? '255,120,20' : '255,200,60' });
  if (Math.random() < .6) parts.push({ x: c.x + rnd(-6, 6), y: c.y + rnd(-6, 6), vx: rnd(.1, .6), vy: rnd(-.5, .1), life: 80, max: 80, c: '30,30,30' });
}

// Service vehicles: the medical car (big crashes) and the recovery truck drive up the edge of the track to a stopped car,
// do their job, then carry on and drive off. The driver climbs out and walks to the medical car (or to the barrier).
let recov = [], walkers = []; // vehicles: { kind: 'med'|'truck', c, s, f, lat, edge, tlat, state, t }; walkers: drivers on foot
function dispatch(kind, c) { // it keeps to the run-off, well away from the racing line, and never drives onto the track
  const side = Math.sign(lateral(c)) || 1, s = cum[c.idx], med = kind === 'med', deck = c.level === 1, wl = Math.abs(lateral(c));
  const edge = TW / 2 + 24, outer = ro[c.idx] - 16, byPits = side === pit.side && pit.set.has(c.idx);
  const far = side * (deck ? TW / 2 - 16 : byPits ? edge : Math.max(edge, outer)); // travelling: along the outside of the run-off
  const park = side * (deck ? TW / 2 - 16 : clamp(med ? wl + 30 : wl, edge, Math.max(edge, outer + 4))); // stopped: beside the car, just off the track at the nearest
  recov.push({ kind, c, side, edge: far, lat: far, tlat: park, s: s - 1100, stop: s + (med ? 8 : 12), // (the truck lifts a wreck on the track across onto its flatbed)
               f: med ? 8 : 6.5, fmax: med ? 8.5 : 6.5, state: 'come', t: 0, x: 0, y: 0, a: 0, level: 0, x0: c.x, y0: c.y, a0: c.a });
  if (med) { say(`🚑 The medical car is on its way to ${c === car ? 'you' : c.name}`, '#9cf'); talk('medical', { a: c === car ? 'you' : c.name }, 2); }
}
const smooth = k => k * k * (3 - 2 * k);
function recovTick() {
  for (const v of recov) {
    const c = v.c;
    if (v.state === 'come') { // brake to a stop right at the car, easing over to it for the last 220px
      const rem = v.stop - v.s, k = clamp(1 - rem / 220, 0, 1);
      v.f = Math.min(v.fmax, Math.sqrt(2 * .09 * Math.max(0, rem)) + .15); v.s = Math.min(v.stop, v.s + v.f);
      v.lat = v.edge + (v.tlat - v.edge) * smooth(k);
      if (v.s >= v.stop - .01) { v.state = 'work'; v.t = 0; v.f = 0; }
    } else if (v.state === 'work') {
      v.t++;
      if (v.kind === 'med') { // the driver climbs out and walks over; then off they go
        if (v.t === 25 && !c.walked) { c.walked = true; walkers.push({ c, x: c.x, y: c.y, tx: v.x, ty: v.y, v, done: false }); }
        if (v.t > 25 && !walkers.some(w => w.v === v)) v.state = 'go';
      } else { // the truck: lift the wreck onto the flatbed, then drive it away
        const k = smooth(clamp(v.t / 80, 0, 1)), bx = v.x - Math.cos(v.a) * 12, by = v.y - Math.sin(v.a) * 12;
        c.x = v.x0 + (bx - v.x0) * k; c.y = v.y0 + (by - v.y0) * k; c.a = v.a0 + wrapA(v.a - v.a0) * k; c.vx = c.vy = c.f = 0;
        if (v.t === 80) { c.gone = true; v.load = true; say(`🚜 Marshals have cleared ${c === car ? 'your' : c.name + "'s"} car`, '#9cf'); }
        if (v.t > 100) v.state = 'go';
      }
    } else { // away: speed up, back to the edge, and off
      v.f = Math.min(v.fmax, v.f + .06); v.s += v.f;
      v.lat = v.tlat + (v.edge - v.tlat) * smooth(clamp((v.s - v.stop) / 200, 0, 1));
      if (v.s - v.stop > 1200) v.dead = true;
    }
    const p = atDist(v.s), q = offset(p, v.lat), was = [v.x, v.y];
    v.x = q.x; v.y = q.y; v.level = levelOf({ idx: p.i });
    if (v.state !== 'work' && Math.hypot(v.x - was[0], v.y - was[1]) > .3) v.a = Math.atan2(v.y - was[1], v.x - was[0]);
  }
  recov = recov.filter(v => !v.dead);
  for (const w of walkers) { // on foot, at walking pace
    const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { if (!w.done) { w.done = true; w.until = step + (w.v ? 0 : 240);
      say(`👍 ${w.c === car ? "You're" : w.c.name + ' is'} out of the car and okay`, '#6f6'); if (w.v) talk(w.c === car ? 'youOkay' : 'okay', { a: w.c.name }, 2); } }
    else { w.x += dx / d * .7; w.y += dy / d * .7; w.a = Math.atan2(dy, dx); }
  }
  walkers = walkers.filter(w => !w.done || step < w.until);
}
const SUN = [[70, 50, .2], null, null, [170, 38, .17], [-160, 34, .15], null]; // per weather: which way shadows fall (per 150px of height), how dark; none in rain, at night or in fog
// ---- The sun (Options > Graphics > Sun) and the seasons (Rules > Weather > Seasons) ----
// Where the sun really is: each circuit at its own latitude (the real ones at their real one; north is up the map), on
// the race's date, at the race's time of day (a sunny race through the early afternoon, a sunset race into the dusk, a dawn
// race from first light; an endurance race from lunchtime into the night). The shadows fall away from it (cars, trees,
// buildings, grandstands, the big wheel), the hills are lit from its side and a sunset glows from where it sets: in the
// west, further north in midsummer; low in the winter, with long shadows. Classic: the old fixed sun, from the top left.
// The seasons: every race has a date (a championship runs from March to November; a single race is on today's date), and
// the scenery, the temperatures and the chance of rain follow the time of year.
const LAT = { 'Green Valley': 48, Downtown: 41, 'Desert Loop': 28, 'Harbour Point': 38, 'Maple Ridge': 46, 'Vineyard Hills': 43.5, 'Monte Carlo': 43.73, '6ix7seven': 40, 'Jeddah Corniche': 21.6, Suzuka: 34.84, Bahrain: 26.03, 'Marina Nights': 1.29, 'Spa-Francorchamps': 50.44, Monza: 45.62, Silverstone: 52.07, 'Nürburgring': 50.33, 'Brands Hatch': 51.36, Bathurst: -33.45 };
const SCEN_LAT = { trees: 48, autumn: 46, vineyard: 43, coast: 38, desert: 28, bahrain: 26, city: 41, monaco: 43.7, corniche: 21.6, neon: 1.3, hoops: 40, suzuka: 35 };
const latOf = (t = T) => t ? LAT[t.alt || t.name] ?? SCEN_LAT[t.scenery] ?? 45 : 45;
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], SEASON_IC = ['🌸', '☀', '🍂', '❄'], SEASON_MID = [105, 196, 288, 15];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let dayRoll = null, lookWx = null; // (Random time of year: this race's day; the weather a track is being painted for)
const todayDoy = () => { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
function curDay() { // the race's day of the year (1-365)
  const w = opts.seasonWhen ?? 0;
  if (w >= 2) return (SEASON_MID[w - 2] + (latOf() < 0 ? 182 : 0)) % 365 || 365; // (that season, wherever the track is)
  if (w === 1) return dayRoll ?? (dayRoll = 1 + Math.floor(Math.random() * 365));
  if (season && season.tracks && season.tracks.length > 1) return Math.round(75 + 245 * season.round / (season.tracks.length - 1)); // (mid-March to mid-November)
  return todayDoy();
}
const dayTxt = d => { const t = new Date(2026, 0, d); return `${t.getDate()} ${MONTHS[t.getMonth()]}`; };
const seasonsOn = () => (opts.seasons ?? 1) !== 0;
function seasonOf(d = curDay(), lat = latOf()) { const k = ((lat < 0 ? d + 182 : d) - 1 + 365) % 365 + 1; return k < 60 || k >= 335 ? 3 : k < 152 ? 0 : k < 244 ? 1 : 2; } // (spring from March; the south the other way round)
const seasonLook = () => seasonsOn() && !opts.classic && T && Math.abs(latOf()) > 15 ? seasonOf() : null; // (what the scenery looks like; the tropics: no seasons to see)
function seasonT() { // the time of year's effect on the air temperature (°C)
  if (!seasonsOn() || !T) return 0;
  const lat = latOf(), d = lat < 0 ? curDay() + 182 : curDay();
  return clamp(Math.abs(lat) / 45, .25, 1.15) * 8 * Math.cos(2 * Math.PI * (d - 200) / 365) - 4;
}
const rainK = () => (seasonsOn() && T && Math.abs(latOf()) > 15 ? [1.2, .7, 1.35, 1.25][seasonOf()] : 1) * (T && (T.scenery === 'desert' || T.scenery === 'bahrain') ? .5 : 1); // (how wet the time of year is; the desert: dry)
function rollWx() { // Random weather: the sky for a race weekend (rain and fog more likely in the wetter, colder seasons)
  const s = seasonsOn() && T && Math.abs(latOf()) > 15 ? seasonOf() : 1, w = [1.15, rainK(), 1, 1, 1, s === 1 ? .5 : s === 0 ? 1 : 1.4];
  let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let k = 0; k < w.length; k++) if ((r -= w[k]) < 0) return k; return 0;
}
function seasonLine() { // (the Race tab)
  const s = seasonOf(), d = curDay();
  return opts.event > 0 && opts.mode !== 1 && (opts.seasonWhen ?? 0) === 0 ? '🌸 ☀ 🍂 The season runs from March to November' : `${SEASON_IC[s]} ${SEASONS[s]} · ${dayTxt(d)}${(opts.seasonWhen ?? 0) === 1 ? ' (rolled again each race)' : ''}`;
}
function sunAt(lat, d, hr) { // the sun's bearing (radians clockwise from north) and height (radians) at solar time hr
  const R = Math.PI / 180, dec = 23.44 * R * Math.sin(2 * Math.PI * (284 + d) / 365), la = lat * R, H = (hr - 12) * 15 * R;
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.cos(la) * Math.sin(dec) - Math.sin(la) * Math.cos(dec) * Math.cos(H));
  return { az, el };
}
function dayLen(lat, d) { // sunrise and sunset (solar time, hours)
  const R = Math.PI / 180, dec = 23.44 * R * Math.sin(2 * Math.PI * (284 + d) / 365), h0 = Math.acos(clamp(-Math.tan(lat * R) * Math.tan(dec), -1, 1)) / R / 15;
  return [12 - h0, 12 + h0];
}
function raceProg() { // how far through the race we are (0-1); otherwise how far through ten minutes
  if (endur) return step > GO ? clamp((step - GO) / 60 / endur.total, 0, 1) : 0;
  if (racing() && cars.length && LAPS) { const lead = standings()[0], cp = lead && lead.cp || []; return lead ? clamp(((lead.laps || 0) + (cp[2] ? .75 : cp[1] ? .5 : cp[0] ? .25 : 0)) / LAPS, 0, 1) : 0; }
  return mode === 'menu' ? 0 : clamp(Math.max(0, (step || 0) - Math.min(GO || 0, 1e8)) / 36000, 0, 1); // (step: undefined until the first session after loading)
}
function raceHour(w = opts.weather, p = raceProg()) { // the time of day (solar time): it moves on through the race
  const [rise, set] = dayLen(latOf(), curDay());
  if (endur) return 13 + (set - 13) * p / .62; // (the sunset comes about 60% of the way through)
  return w === 3 ? set - .9 + .8 * p : w === 4 ? rise + .1 + .9 * p : w === 2 ? 23 : (todH ?? 13.25) + 1.75 * p; // (a time of day rolled for this race: from then)
}
const realSun = () => (opts.sunReal ?? 1) === 1 && !opts.classic;
const SHADOW0 = { x: .7071, y: .7071, len: 1, k: .2 }; // (the classic sun: shadows down and to the right)
function sunShadow(w = opts.weather, p) { // which way the shadows fall (unit x, y on the map), how long (1: as they always were), how dark; null: no sun
  if (!realSun()) { const s = SUN[w]; if (!s) return null; const L = Math.hypot(s[0], s[1]); return { x: s[0] / L, y: s[1] / L, len: L / 86, k: s[2] }; }
  if (!T || w === 1 || w === 2 || w === 5) return null;
  const { az, el } = sunAt(latOf(), curDay(), raceHour(w, p));
  if (el < -.01) return null;
  return { x: -Math.sin(az), y: Math.cos(az), len: clamp(1 / Math.tan(Math.max(.02, el)) / .7, .3, 2.6), k: clamp(.12 + el * .3, .12, .24), el, az };
}
let SUNB = SHADOW0, carSh = [2.5, 3.5, 1]; // (the shadows painted into the scenery; the cars' shadow this frame)
function bakeSun(w) { if (!realSun()) return SHADOW0; return sunShadow(w === 3 || w === 4 ? w : 0, 0) || SHADOW0; } // (night, rain, fog: the afternoon sun's shadows, softly)
// ---- Time of day (Rules > Weather > Time of day): every race at a random time of day, rolled each race: dawn, the
// morning, midday, the afternoon, the sunset or (Any time) the night. A dry sky only (rain and fog keep their own light);
// not the endurance races (their own day into night), the night races or a calendar round with its own time. The sun is
// where it would be at that hour: the shadows, the light, the scenery painted for it.
let todH = null; // (the race's start time under a daytime sky; the sun follows it. null: the usual early afternoon)
const TOD = [['🌅 Dawn', 4, 1], ['🌤 Morning', 0, 2, 8.6, 11], ['☀ Midday', 0, 2, 12, 13.6], ['🌤 Afternoon', 0, 2, 14.8, 16.8], ['🌇 Sunset', 3, 1.5], ['🌙 Night', 2, 1.5]]; // (name, the sky, how likely, the hours)
function todRoll() { // (beginWeekend) this race's time of day
  todH = null; weekend.tod = null;
  const k = opts.todRand | 0, w = opts.weather, cw = season && season.calWx && season.calWx[season.round];
  if (!k || chal || testDay || T.nightRace || T.arena || opts.format === 3 || ![0, 2, 3, 4].includes(w) || wxForce || (cw && cw[0])) return;
  const pool = TOD.filter(t => k === 2 || t[1] !== 2); let r = Math.random() * pool.reduce((s, t) => s + t[2], 0), t = pool[0];
  for (const q of pool) if ((r -= q[2]) < 0) { t = q; break; }
  opts.weather = t[1];
  if (t[1] === 0) { const [rise, set] = dayLen(latOf(), curDay()); todH = clamp(rnd(t[3], t[4]), rise + 1.2, set - 2.2); }
  const hr = raceHour(opts.weather, 0), hh = Math.floor(hr), mm = Math.floor((hr - hh) * 12) * 5;
  weekend.tod = `${t[0]} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
defOpts('rules', 'Weather', 'Time of day', [
  { id: 'todRand', label: 'Time of day', vals: ['As chosen', 'Random, in daylight', 'Random, any time'], def: 0, desc: 'Every race at a random time of day, rolled each race: dawn, the morning, midday, the afternoon, the sunset (Any time: the night too). With a dry sky only; not the endurance races (they have their own day into night). The sun, the shadows and the light follow the hour.' },
]);
const lookKey = w => realSun() || seasonLook() != null ? `${seasonLook()}|${realSun() ? (w === 3 || w === 4 ? w : 0) + ',' + curDay() + (w !== 3 && w !== 4 && todH != null ? ',' + todH.toFixed(1) : '') : ''}` : '';
const shOff = (k, a = 0, s = SUNB) => { const L = k * 1.414 * s.len, c = Math.cos(a), n = Math.sin(a); return [L * (s.x * c + s.y * n), L * (-s.x * n + s.y * c)]; }; // (a shadow k px each way under the classic sun: the same here, turned into a canvas rotated by a)
function sweptShadow(v, x, y, w, h, dx, dy) { // a box's shadow: the box swept along the shadow
  const cn = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; v.beginPath();
  hull([...cn, ...cn.map(([px, py]) => [px + dx, py + dy])]).forEach(([px, py], k) => k ? v.lineTo(px, py) : v.moveTo(px, py)); v.closePath(); v.fill();
}
function carShadow() { // (each frame) the cars' shadow: x, y offset and how long
  if (!realSun()) return [2.5, 3.5, 1];
  const s = sunShadow(); if (!s) return [1.2, 1.8, 1];
  return [s.x * 4.3 * s.len, s.y * 4.3 * s.len, s.len];
}
function reloadLook() { // (a setting that changes how the track looks: paint it again, once the clicking stops)
  clearTimeout(reloadLook.t); reloadLook.t = setTimeout(() => { if (mode === 'menu' && T && !RANDOM_TRACK()) { const g = [ghost, ghostTime]; loadTrack(tRef(T), T.rev); [ghost, ghostTime] = g; } }, 450);
}
const SEASON_GRASS = [['#5cb040', .2], ['#b5a85c', .16], ['#94803e', .18], ['#7f8a74', .3]];
function seasonPal(p) { // the grass and the land through the year (spring: fresh; summer: dry; autumn: tired; winter: dull)
  const s = seasonLook(); if (s == null || T.names[2] !== 'Grass') return p;
  const [col, k] = SEASON_GRASS[s], f = h => mixHex(h, col, k);
  return { ...p, run: f(p.run), runSp: f(p.runSp), out: f(p.out), outSp: f(p.outSp) };
}
function drawGlare(c) { // a low sun ahead (Options > Graphics > Sun): dazzle from that side of the screen
  if (!(opts.glare ?? 1) || !c || !realSun() || mode === 'menu' || c.idx == null) return;
  const s = sunShadow(); if (!s || s.el > .3) return; // (only a low sun: under ~17°)
  const toSun = Math.atan2(-s.y, -s.x), facing = Math.cos(toSun - c.a); if (facing < .3) return;
  const k = ((facing - .3) / .7) ** 2 * (1 - s.el / .3) * (1 - (cloud || 0) * .7); if (k < .02) return;
  const sa = toSun + camA, sx = VW / 2 + Math.cos(sa) * VW * .5, sy = VH / 2 + Math.sin(sa) * VH * .56;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, VW * .8);
  g.addColorStop(0, `rgba(255,238,196,${.75 * k})`); g.addColorStop(.3, `rgba(255,214,150,${.28 * k})`); g.addColorStop(1, 'rgba(255,200,140,0)');
  setT(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); ctx.globalCompositeOperation = 'source-over';
}
function drawWheel() { // a Ferris wheel seen from above: the rim edge-on, gondolas going round, and its round shadow on the ground
  const [wx, wy, r] = T.wheel, X = wx + T.shift[0], Y = wy + T.shift[1], rot = performance.now() / 7000;
  if (Math.hypot(X - cam.x, Y - cam.y) > Math.hypot(VW, VH) / zm / 2 + r + 300) return;
  const sun = sunShadow(), kx = sun ? sun.x * sun.len * .573 : 0, ky = sun ? sun.y * sun.len * .573 : 0; // (shadow shift per px of height)
  const G = 16, cols = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8338ec'];
  const at = t => { const h = 24 + r + r * Math.sin(t); return [X + r * Math.cos(t), Y, h]; }; // a point on the rim, and its height
  if (sun) { // the shadow: rim, spokes, gondolas and legs, thrown by the sun
    const sh = t => { const [x, y, h] = at(t); return [x + h * kx, y + h * ky]; }, hx = X + (24 + r) * kx, hy = Y + (24 + r) * ky;
    ctx.strokeStyle = `rgba(0,0,0,${sun.k})`; ctx.fillStyle = `rgba(0,0,0,${sun.k})`; ctx.lineWidth = 5; ctx.beginPath();
    for (let j = 0; j <= 48; j++) { const [x, y] = sh(j / 48 * Math.PI * 2); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath();
    for (let j = 0; j < 8; j++) { const [x, y] = sh(rot + j * Math.PI / 4); ctx.moveTo(hx, hy); ctx.lineTo(x, y); }
    for (const [lx, ly] of [[-45, -55], [45, -55], [-45, 55], [45, 55]]) { ctx.moveTo(hx, hy); ctx.lineTo(X + lx, Y + ly); }
    ctx.stroke();
    for (let k = 0; k < G; k++) { const [x, y] = sh(rot + k * Math.PI * 2 / G); ctx.fillRect(x - 4, y - 4, 8, 8); }
  }
  ctx.strokeStyle = '#6b6f78'; ctx.lineWidth = 4; ctx.beginPath(); // the A-frame legs
  for (const [lx, ly] of [[-45, -55], [45, -55], [-45, 55], [45, 55]]) { ctx.moveTo(X, Y); ctx.lineTo(X + lx, Y + ly); }
  ctx.stroke();
  const gond = top => { for (let k = 0; k < G; k++) { // (the gondolas under the axle first, then the rim, then the ones up top)
    const t = rot + k * Math.PI * 2 / G, s = Math.sin(t); if ((s > 0) !== top) continue;
    const g = 6.5 + 2 * s; ctx.fillStyle = cols[k % cols.length]; ctx.beginPath(); ctx.roundRect(X + r * Math.cos(t) - g / 2, Y - g / 2 + 7, g, g, 2); ctx.fill(); } };
  gond(false);
  ctx.fillStyle = '#e8e9ee'; ctx.fillRect(X - r, Y - 4, r * 2, 8); ctx.fillStyle = '#9aa0aa'; ctx.fillRect(X - r, Y - 1, r * 2, 2); // the rim, edge-on
  ctx.fillStyle = '#4b4f58'; ctx.beginPath(); ctx.arc(X, Y, 9, 0, 7); ctx.fill();                                           // the hub
  gond(true);
}
function drawRecov(level) { // the vehicles on this level (1: on the bridge deck), and people on foot
  for (const v of recov) {
    if ((v.level === 1) !== (level === 1) || !v.x) continue;
    if (v.kind === 'med') {
      drawRoadCar(v.x, v.y, v.a, '#eef0f2', 'med');
      if (!opts.classic) continue;
      ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.a);
      ctx.fillStyle = '#1f9d55'; ctx.fillRect(-12, -7, 3, 14); // (green band)
      const on = step % 16 < 8; ctx.fillStyle = on ? '#3b82ff' : '#e6f0ff'; ctx.fillRect(-4, -6, 3, 5); ctx.fillStyle = on ? '#e6f0ff' : '#3b82ff'; ctx.fillRect(-4, 1, 3, 5);
      ctx.restore();
      continue;
    }
    if (!opts.classic) { drawTruck(v); continue; }
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.a);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-28, -9, 60, 22); // shadow
    ctx.fillStyle = '#111'; for (const [wx, wy] of [[-20, -11], [-20, 11], [-6, -11], [-6, 11], [18, -11], [18, 11]]) ctx.fillRect(wx - 4, wy - 2, 8, 4);
    ctx.fillStyle = '#6b7079'; ctx.fillRect(-30, -10, 38, 20);                     // flatbed
    ctx.fillStyle = '#585d65'; for (let k = -26; k < 6; k += 6) ctx.fillRect(k, -10, 2, 20);
    ctx.fillStyle = '#f2a900'; ctx.beginPath(); ctx.roundRect(8, -10, 20, 20, 4); ctx.fill(); // cab
    ctx.fillStyle = '#8cd3ff'; ctx.fillRect(20, -7, 5, 14);                      // windscreen
    ctx.fillStyle = step % 20 < 10 ? '#ffb000' : '#5a3a00'; ctx.fillRect(11, -4, 4, 8); // beacon
    if (v.load) drawCar(-12, 0, 0, 0, v.c.fire ? '#2a2522' : v.c.col, false, v.c.fire ? { pat: 4 } : v.c.liv);    // the wreck, on the back
    ctx.restore();
  }
  if (level === 1) return;
  for (const w of walkers) { // a driver on foot: helmet in their team colour
    const bob = Math.sin(step * .35) * .6;
    ctx.save(); ctx.translate(w.x, w.y + bob); ctx.rotate(w.a || 0);
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(0, 0, 3, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = w.c.col; ctx.beginPath(); ctx.arc(1, 0, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(2.4, -2, 1.4, 4);
    ctx.restore();
  }
}

// ---- Trains in the rain (Rules > AI drivers > Racecraft): on a wet track the AI drivers tuck into the tyre tracks of
// the car ahead (less standing water there) and sit a little further back in its spray, so the field strings out into
// long trains. Rain masters still go round, so does anyone with a grudge (or in the drop zone), and anyone stuck for
// nine seconds behind a car that's clearly slower.
defOpts('rules', 'AI drivers', 'Racecraft', [
  { id: 'rainTrains', label: 'Trains in the rain', vals: OFFON, def: 1, desc: 'In the wet, AI drivers follow in the tyre tracks of the car ahead and sit a little further back in its spray, so they form long trains. Rain masters (and the frustrated, after a while) still go round.' },
]);
function sprayFollow(c, blk) { // (from aiDrive: true = following in the spray this step)
  if (!(opts.rainTrains ?? 1) || wet < .3 || !blk || blk.o.out || blk.o.pitting || blk.df > 150 || sc || !racing() || step < c.spreadAt || c.danger || c.mad === blk.o.name || (c.cfg.pe?.rain ?? 1) < 1) { c.sprayT = 0; return false; }
  if (blk.o.f < c.f - .4) { if ((c.sprayT = (c.sprayT || 0) + 1) > 60 * 9) return false; } // (stuck behind a slow one: had enough, round it goes)
  c.laneT = clamp(c.lane + blk.dl, -LANE, LANE); c.hold = 10; c.inSpray = step; return true;
}
function towTick() { // slipstream: how much each car is tucked in behind another (0-1), eased in and out
  const sk = opts.slip ?? 2, k = [.6, 1, 1.5][opts.slipK ?? 1];
  for (const c of cars) {
    let t = 0, by = null;
    if (sk && !sc && !c.out && !c.inPit && !c.pitting && !c.service && Math.abs(c.f) > 4) {
      const fx = Math.cos(c.a), fy = Math.sin(c.a);
      for (const o of cars) {
        if (o === c || o.out || o.fail || o.inPit || Math.abs(o.f) < 4 || apart(c, o) || Math.cos(o.a - c.a) < .9) continue;
        const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx + dy * fy;
        if (df > 20 && df < 170 && Math.abs(dy * fx - dx * fy) < 18) { const v = 1 - (df - 20) / 150; if (v > t) { t = v; by = o; } }
      }
    }
    c.tow += (t - c.tow) * .08; c.towBy = by;
  }
  // Trains (Rules > Cars > Slipstream): the longer the line in front, the stronger the tow (the third car gets 22% more,
  // the fourth 44%...). towE: the tow the physics feel.
  for (const c of cars) {
    let n = 1, o = c; while (o.towBy && o.tow > .35 && n < 8) { o = o.towBy; n++; }
    c.trainN = n; c.towE = c.tow * k * (sk === 2 ? 1 + .22 * Math.min(3, Math.max(0, n - 2)) : 1);
  }
  if (sk === 2 && racing() && step % 30 === 0 && step - trainSaid > 60 * 40 && step > GO + 60 * 20 && !finished) { // (a long train: the commentator calls it)
    const top = cars.reduce((m, c) => !c.out && !c.done && (c.trainN || 1) >= 3 && (!m || c.trainN > m.trainN) ? c : m, null);
    if (top) { trainSaid = step; chatter(wet > .3 && (opts.rainTrains ?? 1) ? `🌧 A ${top.trainN}-car train in the spray: nobody can see a thing!` : `🚂 A ${top.trainN}-car slipstream train!`, '#8cf'); talk('train', { n: top.trainN }, 1); }
  }
}
let trainSaid = -1e9, jamSaid = -1e9;
function trainHold(c, blk) { // a slipstream train: hold station in the tow on the straight, and pull out for the braking zone
  if ((opts.slip ?? 2) !== 2 || !blk || blk.o.out || c.tow < .5 || c.towBy !== blk.o || blk.o.f < c.f - .8 || c.mad === blk.o.name || c.danger || nextTurn(c, 240)) return false;
  c.laneT = clamp(c.lane + blk.dl, -LANE, LANE); c.hold = 8; return true;
}

let sc = null; // safety car: { s (distance along the track), f (speed), x, y, a, clearAt, pitting }
function atDist(s) { // point on the centreline s px from the start line
  s = ((s % trackLen) + trackLen) % trackLen;
  let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= s) lo = m; else hi = m - 1; }
  const p = along(lo, s - cum[lo]); return { ...p, i: lo };
}
const alongGap = (a, b) => (b - a + trackLen) % trackLen; // track distance from a forward to b
// ---- Full course yellow (Rules > Flags & safety): after an incident, instead of the safety car, every car slows to a set
// speed wherever it is (positions frozen: overtaking is a penalty) until the marshals have cleared it; then a five-second
// countdown and green. Or the safety car for the big crashes and a full course yellow for the rest, or neither.
let fcy = null; // { clearAt, ending: the frame the green flag comes }
const fcyV = () => [3.6, 5, 6.4][opts.fcyV ?? 1];
function caution(big) { // an incident on the track: what happens (big: a wreck on fire)
  const m = opts.caution ?? 2;
  if (!racing() || finished || elim || m === 3) return;
  if (sc || m === 0 || (m === 2 && big)) { fcy = null; deploySC(); return; } // (a safety car takes over from a full course yellow)
  if (fcy) { fcy.clearAt = Math.max(fcy.clearAt, step + 60 * 10); fcy.ending = 0; return; }
  fcy = { clearAt: step + 60 * 10, ending: 0 };
  say(`🟨 FULL COURSE YELLOW — ${spdTxt(fcyV())} limit, no overtaking`, '#fd3'); talk('fcy', {}, 3);
  if (car && !car.out) { flash = '🟨 FULL COURSE YELLOW'; flashT = 120; }
}
function fcyTick() {
  if (!fcy) return;
  if (!fcy.ending && step > fcy.clearAt && !cars.some(c => c.out && !c.gone && !c.elim)) { fcy.ending = step + 60 * 5; say('🟨 Full course yellow ending — get ready', '#fd3'); talk('fcyEnd', {}, 2); }
  if (fcy.ending && step >= fcy.ending) { fcy = null; say('🟢 GREEN FLAG — racing resumes!', '#6f6'); talk('green', {}, 3); if (car && !car.out) { flash = '🟢 GREEN FLAG — GO!'; flashT = 120; } }
}
defOpts('rules', 'Flags & safety', 'Flags', [
  { id: 'bwFlag', label: 'Black-and-white flag', vals: ['Track limits only', 'Also weaving and contact'], def: 1, desc: 'A warning for unsporting driving: for track limits (the last warning before a penalty), and also for weaving to defend and for causing contact (a second one is a 5-second penalty).' },
  { id: 'meatball', label: 'Black-and-orange flag', vals: OFFON, def: 1, desc: 'The "meatball" flag, with the car\'s number: damaged badly enough to be unsafe (a broken wheel, or 60% damage), it must pit for repairs. You get two laps; then a drive-through.' },
  { id: 'whiteFlag', label: 'White flag', vals: ['Off', 'Slow vehicle ahead', 'Final lap (US style)'], def: 1, desc: 'F1 style: the marshals wave white before a slow vehicle (the medical car or a recovery truck, a car limping on a broken wheel or with a failing engine), and you are warned as you come up to it. US style: the white flag means the final lap.' },
  { id: 'oil', label: 'Oil on the track', vals: OFFON, def: 1, desc: 'An engine that lets go leaves a trail of oil: slippery (the AI can spin on it) until the marshals put cement dust down, then gone a minute or so later. The marshals nearby wave the oil flag.' },
]);
defOpts('rules', 'Flags & safety', 'Finish', [
  { id: 'photoFin', label: 'Photo finish', vals: OFFON, def: 1, desc: 'Within a tenth of a second across the line, the finish line camera\'s photo pops up (black and white, the gap to the thousandth).' },
  { id: 'deadHeat', label: 'Dead heats', vals: OFFON, def: 1, desc: 'Timing is to the thousandth: level to that, it is a dead heat: they share the place, and the points for the two places are split.' },
  { id: 'flPoint', label: 'Fastest lap point', vals: ['Off', 'Top 10 finishers', 'Any finisher'], def: 0, desc: 'In a championship, a bonus point for the fastest lap of the race (as long as that driver finishes: in the top 10, or anywhere). ⏱ by their points.' },
]);
defOpts('rules', 'Flags & safety', 'After a crash', [
  { id: 'caution', label: 'Incidents', vals: ['Safety car', 'Full course yellow', 'Safety car for big crashes', 'Yellow flags only'], def: 2, pre: { Arcade: 3 },
    desc: 'What happens when a car is wrecked or stopped on the track. Full course yellow: everyone slows to a set speed where they are, no overtaking. The third: the safety car for a wreck on fire, a full course yellow for a stopped car.' },
  { id: 'fcyV', label: 'Full course yellow speed', vals: ['80 km/h', '110 km/h', '140 km/h'], def: 1, en: () => opts.caution === 1 || opts.caution === 2, desc: 'The speed limit for everyone under a full course yellow.' },
]);
// ---- Red flags (Rules > Flags & safety): a huge crash stops the race. Everyone slows and heads for the grid; the session
// is suspended (fresh tyres and repairs, if the rules allow); then a restart from the grid in the running order: a
// standing start with the lights, or rolling behind the pace car. The laps already done stand; the lap it stopped on
// is run again.
let redFlag = null; // { at, phase: 'slow' (heading in) | 'held' (on the grid) }
function checkRedFlag() { // a wreck: is it a huge crash?
  const m = opts.redFlag ?? 1; if (!m || !racing() || finished || elim || redFlag) return false;
  const wrecks = cars.filter(c => c.out && c.fire && !c.gone && step - c.outAt < 60 * 8).length;
  if (m === 2 ? wrecks < 1 : wrecks < 2) return false;
  return throwRed();
}
function throwRed(why = '🟥 RED FLAG — the race is stopped!') { // (out comes the red flag: everyone slows and heads for the grid)
  redFlag = { at: step, phase: 'slow', order: standings().filter(c => !c.out && !c.done), sc: new Map(cars.map(c => [c, score(c)])), laps: new Map(cars.map(c => [c, [c.laps, c.cross]])) }; sc = null; fcy = null; // (the order, as it stood when the flag came out)
  say(why, '#ff4a3a'); talk('redFlag', {}, 4); paSay('red', {}, 2); if (car && !car.out) { flash = '🟥 RED FLAG — slow down'; flashT = 200; }
  return true;
}
function redTick() {
  if (!redFlag) return;
  if (redFlag.phase === 'slow' && step - redFlag.at > 60 * 4) { redFlag.phase = 'held'; redFlag.heldAt = step; GO = 1e9; redGrid(); }
  else if (redFlag.phase === 'held' && step - redFlag.heldAt > 60 * 5) { redFlag = null; redGo(); }
}
function redGrid() { // everyone still running onto the grid, in the running order (the lap they were on: run again)
  const order = redFlag.order.filter(c => !c.out && !c.done), lead = order[0]; if (!lead) return;
  const ls = redFlag.sc.get(lead), [L0, C0] = redFlag.laps.get(lead);
  order.forEach((c, k) => {
    const down = Math.floor((ls - redFlag.sc.get(c)) / N), g = gridSlot(k, order.length); // (lapped: still lapped)
    Object.assign(c, { x: g.x, y: g.y, a: g.a, vx: 0, vy: 0, f: 0, idx: g.i, steer: 0, cp: freshCp(), sec: -1, lapStep: 0, mis: null, wob: 0, attack: 0, pitting: false, pitPlan: false,
      served: false, service: 0, stopGo: false, auto: false, rejoin: null, inPit: false, yield: null, stuck: 0, rev: 0, tow: 0, laps: L0 - down, cross: C0 - 1 - down });
    c.maxS = c.cross * N + c.idx; c.lane = c.laneT = c.gridLane = g.side || (k & 1 ? 30 : -30); c.hold = 0; setFr(c);
    if (opts.redFree !== 0) { c.dmg = 0; c.dmgC = null; c.limp = null; c.meat = null; c.punct = false; fitTyres(c, pickCmp(c)); c.tyre = c.lapTyre = 1; if (endur) { c.fuel = 1; c.dry = false; } if (c.cfg) planStint(c); }
  });
  passT = []; yellows = []; for (const c of cars) if (c.out && !c.gone) c.gone = true; recov = []; walkers = []; debris = [];
  say(`⏸ Session suspended${opts.redFree !== 0 ? ': fresh tyres and repairs for everyone' : ''}`, '#ff8a7a');
}
function redGo() { // the restart
  const order = standings().filter(c => !c.out && !c.done);
  if (opts.redRestart === 1) { // rolling, behind the pace car
    order.forEach((c, k) => c.slot = k); rolling = { lead: order[0], bySlot: order, restart: true }; rollStart = true;
    const s = alongOf(order[0]) + 150; pace = { s, f: 0, ...atDist(s) }; GO = 1e9;
    say('🔄 Restart: a rolling start behind the pace car', '#9cf');
  } else { // standing: the lights
    lightsAt = step; rollStart = false; GO = step + 150 + Math.round(rnd(12, 120));
    for (const c of ais) { c.reactAt = GO + Math.round(rnd(8, 30) * (c.cfg.pe.react || 1)); c.spreadAt = GO + rnd(360, 720); aiStart(c); }
    if (car) { car.jumped = false; car.heldUntil = 0; car.launch = car.lch = car.stall = null; }
    say('🚦 Restart: a standing start from the grid', '#9cf');
  }
  talk('restart', {}, 3);
}
defOpts('rules', 'Flags & safety', 'Safety car', [
  { id: 'scPit', label: 'AI stops under the safety car', vals: ['Off', 'Some', 'Most'], def: 1, desc: 'A stop costs less with the field slowed, so the AI drivers due one soon come in (if their tyres allow a stop); tyre whisperers tend to stay out. Your engineer offers you the cheap stop too.' },
  { id: 'scRestart', label: 'Safety car restarts', vals: ['Racing as it pits', 'The leader controls the restart'], def: 1,
    desc: 'The leader controls it: once the safety car pits, the leader sets the pace and picks the moment to go (the AI somewhere in the last stretch; you, by putting your foot down near the line). Nobody passes before the line.' },
]);
defOpts('rules', 'Flags & safety', 'Red flags', [
  { id: 'redFlag', label: 'Red flags', vals: ['Off', 'For a huge crash (two wrecks)', 'For any wreck'], def: 1, pre: { Arcade: 0 }, desc: 'The race is stopped: everyone heads for the grid, then a restart in the running order. The laps already done stand.' },
  { id: 'redRestart', label: 'Restart', vals: ['Standing start (the lights)', 'Rolling, behind the pace car'], def: 0, en: () => opts.redFlag !== 0 },
  { id: 'redFree', label: 'Tyres and repairs', vals: ['No', 'Yes: fresh tyres and repairs for all'], def: 1, en: () => opts.redFlag !== 0, desc: 'Under the red flag the teams may fit new tyres and fix the damage.' },
]);
// Pit stops under a safety car (Rules > Flags & safety > Safety car): with the field slowed, a stop costs less, so the AI
// due one soon come in now (as long as their tyres allow a stop: never on 40% or more); tyre whisperers tend to stay out.
// Your engineer offers you the cheap stop too.
const SCPIT_PE = { 'Tyre whisperer': .5, 'Veteran': 1.2, 'Smooth operator': 1.1, 'Hothead': .8 };
function scPitCalls() {
  const k = opts.scPit ?? 1; if (!k || !wearOn() || endur) return;
  const in_ = [];
  for (const c of ais) {
    if (c.out || c.done || c.pitting || c.pitPlan || !c.cfg || LAPS - c.laps < 2 || !tyresAllowPit(c)) continue;
    if (Math.random() > (k === 2 ? .9 : .6) * (SCPIT_PE[c.cfg.pe && c.cfg.pe.n] ?? 1)) continue;
    c.pitPlan = true; in_.push(c);
  }
  if (in_.length) setTimeout(() => { if (racing()) say(`🛞 ${andList(in_.slice(0, 3).map(c => c.name))}${in_.length > 3 ? ` and ${in_.length - 3} more` : ''} will pit under the safety car`, '#9cf'); }, 1500);
  if (car && !car.out && !car.done && car.tyre < .6 && LAPS - car.laps >= 2 && (opts.strat ?? 1)) radio('Safety car! Box this lap for a cheap stop?');
}
function deploySC() {
  if (!racing() || finished || elim) return; // (never in an elimination race: yellow flags only)
  if (sc) { sc.clearAt = Math.max(sc.clearAt, step + 60 * 14); sc.pitting = false; return; } // another wreck: stays out longer
  const lead = standings().find(c => !c.done && !c.out);
  if (!lead) return;
  sc = { s: cum[lead.idx] + 400, f: 6, clearAt: step + 60 * 14, pitting: false, lane: 0 };
  sc.s0 = sc.s;
  Object.assign(sc, atDist(sc.s));
  for (const c of cars) c.unlapping = false;
  say('🚨 SAFETY CAR deployed — no overtaking!', '#fd3'); talk('sc', {}, 3); paSay('sc', {}, 1.5); scPitCalls(); // (a cheap stop, for whoever's due one)
}
const scRunning = c => !c.out && !c.done && !c.fail && !c.pitting && !c.inPit && !c.service;
function isLapped(c, lead) { // a lap or more down on the leader
  return c !== lead && scRunning(c) && (lead.cross * trackLen + cum[lead.idx]) - (c.cross * trackLen + cum[c.idx]) >= trackLen;
}
