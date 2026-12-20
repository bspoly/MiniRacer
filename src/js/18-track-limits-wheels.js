// ---- Track limits: all four wheels over the white line (the edge of the tarmac) is a strike, once per trip off; going off
// on the inside of a corner is cutting it. After the warnings (the last with the black-and-white flag) every strike is a
// time penalty, added to the race time at the end. In qualifying and time trial the lap is deleted instead.
const PEN_S = [3, 5, 10];
defOpts('rules', 'Penalties', 'Track limits', [
  { id: 'trackLim', label: 'Track limits', vals: ['Off', 'Warnings only', 'Warnings, then penalties'], def: 2, pre: { Arcade: 0 },
    desc: 'All four wheels over the white line is a strike (so is cutting a corner). After the warnings, every strike is a time penalty, added to your race time at the end.' },
  { id: 'tlWarn', label: 'Warnings before a penalty', rng: [1, 5, 1], def: 3, en: () => opts.trackLim === 2, desc: 'The last warning comes with the black-and-white flag.' },
  { id: 'tlPen', label: 'Penalty', vals: ['3 seconds', '5 seconds', '10 seconds'], def: 1, en: () => opts.trackLim > 0, desc: 'The time added to your race for each penalty.' },
  { id: 'tlCut', label: 'Cutting a corner', vals: ['A strike', 'An instant penalty'], def: 0, pre: { Realistic: 1 }, en: () => opts.trackLim === 2, desc: 'Going off on the inside of a corner: a shortcut.' },
  { id: 'tlDelete', label: 'Delete laps: qualifying, time trial', vals: OFFON, def: 1, pre: { Arcade: 0 }, en: () => opts.trackLim > 0, desc: "A lap with a strike doesn't count: not for the grid, the lap records or your ghost." },
  { id: 'tlRaceDel', label: 'Delete laps: races', vals: OFFON, def: 0, pre: { Realistic: 1 }, en: () => opts.trackLim > 0, desc: "A race lap with a strike can't be the fastest lap." },
  { id: 'tlAI', label: 'AI track limits', vals: OFFON, def: 1, en: () => opts.trackLim > 0, desc: 'The AI drivers get warnings and penalties too (they rarely go off, unless they make a mistake).' },
]);
function limitsTick(c) { // every step: off the track?
  if (onJoker(c)) { c.offT = 0; return; } // (rallycross: out on the joker loop is on the track)
  if (!c.out && !c.inPit && !c.pitting && c.level !== 1 && Math.abs(lateral(c)) > TW / 2 + 9 && !(pit.set.has(c.idx) && lateral(c) * pit.side > 0)) c.offAt = step; // (for giving back a place gained off the track)
  if (!opts.trackLim || c.out || c.done || c.gone || c.inPit || c.pitting || c.service || c.auto || c.level === 1 || c.mis || rolling || (sc && !sc.gone) || step < GO + 60 || (c.cfg && opts.tlAI === 0)) { c.offT = 0; return; }
  const lat = lateral(c);
  if (Math.abs(lat) < TW / 2 + 9 || (pit.set.has(c.idx) && lat * pit.side > 0)) { c.offT = 0; return; } // (on the track; or heading into the pit lane)
  if (++c.offT === 5 && Math.abs(c.f) > 3) trackLimit(c, corner[c.idx] && Math.sign(lat) === Math.sign(turn[c.idx]));
}
// ---- More flags (Rules > Flags & safety > Flags). The black-and-white flag (a warning for unsporting driving) now also for
// weaving to defend and for causing contact (a second time: a 5-second penalty). The black-and-orange ("meatball") flag,
// with the car's number: it's damaged badly enough to be unsafe (a broken wheel, or 60% damage): into the pits for repairs;
// ignore it for two laps (you) and it's a drive-through.
function bwFlag(c, why) {
  if ((opts.bwFlag ?? 1) !== 1 || !racing()) return;
  c.bw = (c.bw || 0) + 1;
  if (c.bw >= 2) { const pk = penKind(opts.penHit ?? 1); if (pk) penalise(c, 5, why + ' (after a warning)'); return; }
  say(`🏳 Black-and-white flag for ${c === car ? 'you' : c.name}: ${why}`, '#ddd');
  if (c === car) { car.tlNote = { t: '⬛⬜  BLACK-AND-WHITE FLAG — ' + why, bg: '#1c1c1c', until: step + 180 }; radio('Black and white flag. Careful: the next one is a penalty.'); }
  else talk('bwFlag', { a: c.name }, 1);
}
function meatballTick() { // (every second)
  if (!(opts.meatball ?? 1) || !racing() || finished) return;
  for (const c of cars) {
    if (c.out || c.done || c.service || c.pitting || !(c.limp != null || c.dmg >= .6)) continue;
    if (!c.meat) {
      c.meat = { lap: c.laps }; say(`⬛🟠 Black-and-orange flag for #${c === car ? opts.num : numOf(c.name)} ${c === car ? '(you)' : c.name}: into the pits for repairs`, '#ff9f43');
      if (c === car) { car.tlNote = { t: '⬛🟠  BLACK-AND-ORANGE FLAG — pit for repairs', bg: '#3a2410', until: step + 240 }; radio('Black and orange flag: the car is not safe. Box this lap.'); } else c.pitPlan = true;
    } else if (c === car && car.laps - c.meat.lap >= 2 && !c.meat.pen) { c.meat.pen = true; penalise(car, 0, 'ignoring the black-and-orange flag', 'dt'); }
  }
}
function trackLimit(c, cut) {
  const why = cut ? 'cutting a corner' : 'track limits', me = c === car;
  if (mode === 'quali' || mode === 'trial') { // the lap is deleted
    if (opts.tlDelete === 0 || c.lapBad) return;
    c.lapBad = why; if (me) { car.tlNote = { t: `✖  LAP DELETED — ${why}`, bg: '#b3261e', until: step + 150 }; beep(220, .2, 'sawtooth', .05); }
    return;
  }
  if (!racing()) return;
  c.lapBad = c.lapBad || why; const k = c.strikes = (c.strikes || 0) + 1, N = opts.tlWarn ?? 3;
  if (opts.trackLim === 2 && ((cut && opts.tlCut === 1) || k > N)) { penalise(c, PEN_S[opts.tlPen ?? 1], why); return; }
  const bw = opts.trackLim === 2 && k === N, of = opts.trackLim === 2 ? ` ${k} of ${N}` : ` (${k})`;
  if (me || bw) say(`🏳 ${bw ? 'Black-and-white flag' : 'Track limits'}: ${me ? 'you' : c.name}${of}`, '#ddd');
  if (me) {
    car.tlNote = { t: bw ? '⬛⬜  BLACK-AND-WHITE FLAG — one more is a penalty' : `⚠  TRACK LIMITS — warning${of}`, bg: bw ? '#1c1c1c' : '#8a6d00', until: step + 150 };
    beep(440, .08, 'square', .04); if (bw) radio("Black and white flag. One more and it's a penalty."); else if (k === 1) radio('Careful, track limits. Keep it on the track.');
  } else if (bw) talk('bwFlag', { a: c.name }, 1);
}
function penalise(c, s, why, kind = 'time') { // a time penalty (added to the race time at the end), or one to serve in the pit lane: a drive-through, or a 10-second stop-go
  if (c.out && !c.elim && gpOn() && racing()) { gridPen(c.name, GP_N(), why); return; } // (out of the race already: a grid penalty for the next round instead)
  if (kind !== 'time' && (c.owe || c.done || finished)) { kind = 'time'; s = s || (kind === 'sg' ? 30 : 20); } // (one at a time; and at the end of the race it's time instead: what a trip through the pits costs)
  const what = kind === 'dt' ? 'drive-through penalty' : kind === 'sg' ? '10-second stop-go penalty' : `${s}-second penalty`;
  if (kind === 'time') { c.pen = (c.pen || 0) + s; c.pens = (c.pens || 0) + 1; }
  else c.owe = { kind, why, by: c.laps + (opts.penLaps ?? 3), done: false };
  c.penWhy = why;
  say(`⚖ STEWARDS: ${what} for ${c === car ? 'you' : c.name} (${why})`, '#ff9f43'); mark(c, 2, `Penalty for ${dn(c.name)}`);
  if (c === car) {
    car.tlNote = { t: `⚖  ${what.toUpperCase()} — ${why}`, bg: '#c0392b', until: step + 240 }; beep(180, .35, 'sawtooth', .06);
    radio(kind === 'time' ? `That's a ${s} second penalty, for ${why}. It goes on your race time.` : `We have a ${kind === 'dt' ? 'drive-through' : 'stop-go'} penalty, for ${why}. Serve it in the next ${opts.penLaps ?? 3} laps: come into the pits.`);
  } else { talk('penalty', { a: c.name, n: s, w: why }, 2); if (kind === 'time' && Math.random() < .6) pwRadio(c, 'penalty', { n: s, w: why }); } // (and their engineer breaks it to them)
}
defOpts('rules', 'Penalties', 'Track limits', [
  { id: 'giveBack', label: 'Places gained off the track', vals: ['Keep them', 'Give them back, or 5 seconds', 'Give them back, or a drive-through'], def: 1, pre: { Arcade: 0, Realistic: 2 },
    desc: 'Pass someone with your wheels off the track and you have 20 seconds to let them back past (the AI always do), or it\'s a penalty.' },
]);
defOpts('rules', 'Penalties', 'Collisions', [
  { id: 'penHit', label: 'Causing a collision', vals: ['No penalty', '5 seconds', '10 seconds', 'Drive-through', 'Stop-go (10 s)'], def: 1, pre: { Arcade: 0, Realistic: 3 },
    desc: 'The stewards look at every hard hit, and penalise the car to blame (the one behind, or the one that moved across). Drive-through and stop-go are served in the pit lane, within a few laps.' },
  { id: 'penStrict', label: 'Stewards', vals: ['Lenient: big hits only', 'Normal', 'Strict'], def: 1, en: () => opts.penHit > 0, desc: 'How hard a hit has to be before the stewards step in.' },
  { id: 'penYou', label: 'Penalties for you', vals: OFFON, def: 1, en: () => opts.penHit > 0, desc: 'Off: only the AI drivers are penalised for collisions.' },
  { id: 'penLaps', label: 'Laps to serve a penalty', rng: [1, 5, 1], def: 3, desc: 'A drive-through or stop-go must be served within this many laps, or 30 seconds go on the race time instead.' },
]);
defOpts('rules', 'Penalties', 'Pit lane', [
  { id: 'limiter', label: 'Pit limiter', vals: ['Automatic', 'You press it (L)'], def: 0, pre: { Realistic: 1 }, desc: 'You press it: switch the limiter on before the pit lane speed line, or you\'ll be speeding.' },
  { id: 'penLine', label: 'Pit entry and exit lines', vals: ['No penalty', '5 seconds', '10 seconds', 'Drive-through'], def: 1, desc: 'Turning into the pit lane across the solid line (a late dive), or cutting across the line at the pit exit (an AI driver, now and then).' },
  { id: 'penSpeed', label: 'Speeding in the pit lane', vals: ['No penalty', '5 seconds', '10 seconds', 'Drive-through'], def: 3, desc: 'Over the pit lane speed limit (you, with the limiter off; or an AI driver who forgets theirs).' },
  { id: 'release', label: 'Leaving the box', vals: ['The crew waits for a gap', 'The crew can get it wrong'], def: 0, pre: { Realistic: 1 }, desc: 'The crew holds a car in its box until the pit lane behind is clear, or (sometimes) sends it out into the path of another car.' },
  { id: 'penRel', label: 'Unsafe release', vals: ['No penalty', '5 seconds', '10 seconds'], def: 1, en: () => opts.release === 1, desc: 'The penalty for being sent out of the box into the path of another car.' },
]);
const penKind = v => [null, [5, 'time'], [10, 'time'], [0, 'dt'], [0, 'sg']][v] || null; // (the choices in Rules > Penalties)
// ---- The undercut tracker (Options > HUD): when the car just ahead of you or just behind (within 8 seconds) pits, a
// panel shows where you'd come out against it after your own stop, live, as its fresh tyres go to work; your engineer
// has a word too
let uc = null; // { o: the car that pitted, at, ahead: it was ahead of you }
const pitLoss = () => (pit.len * (1 / pit.limit - 1 / 9.5) + PIT_TIME) / 60; // (roughly what a stop costs, seconds)
function ucTick() {
  if (opts.hudUc === 0 || !car || car.out || car.done || mode !== 'race' || finished) { uc = null; return; }
  if (uc && (uc.o.out || uc.o.done || car.pitting || car.service || step - uc.at > 60 * 100)) uc = null;
  if (uc) { if (!uc.o.pitting && !uc.o.service && !uc.told && step - uc.at > 60 * 22) { uc.told = true; const p = car.gap + pitLoss() - uc.o.gap; radio(p > 0 ? `${uc.o.name} would be ${p.toFixed(1)} ahead of you after your stop. Push, or box now.` : `You'd still be ${(-p).toFixed(1)} ahead of ${uc.o.name} after your stop.`); } return; }
  const order = standings(), i = order.indexOf(car);
  for (const o of [order[i - 1], order[i + 1]]) if (o && o.pitting && !o.out && Math.abs(o.gap - car.gap) < 8 && step - (o.ucAt ?? -1e9) > 60 * 40) {
    o.ucAt = step; uc = { o, at: step, ahead: order.indexOf(o) < i };
    radio(uc.ahead ? `${o.name} has pitted. Push now: this is your chance to overcut.` : `${o.name} has pitted behind you: watch the undercut.`); break;
  }
}
function drawUc() {
  if (!uc || !car || finished) return;
  const o = uc.o, w = 250, x = touchDriving() ? VW / 2 - w / 2 : VW - w - 12, y = VH - 116 - 64, inPit = o.pitting || o.service || o.inPit;
  const p = car.gap + pitLoss() - o.gap; // (+: after your stop you'd be behind them)
  panel(x, y, w, 56); ctx.fillStyle = o.col; ctx.fillRect(x + 8, y + 10, 4, 36);
  txt(`🔄 ${uc.ahead ? 'OVERCUT' : 'UNDERCUT'} · ${dn(o.name).toUpperCase()} PITTED`, x + 20, y + 22, F(11, true), INFO);
  txt(inPit ? 'In the pits…' : `After your stop: ${Math.abs(p).toFixed(1)}s ${p > 0 ? 'behind' : 'ahead'}`, x + 20, y + 44, F(15, true), inPit ? DIM : p > 0 ? BAD : GOOD);
}
defOpts('opts', 'HUD', 'Strategy', [
  { id: 'hudUc', label: 'Undercut tracker', vals: HIDESHOW, def: 1, desc: 'When the car just ahead or behind you pits, where you would come out against it after your own stop (live), and a word from your engineer.' },
]);
function giveBackTick() { // (twice a second) a place to give back: done, or a penalty
  for (const c of cars) {
    const g = c.giveBack; if (!g) continue;
    if (g.to.out || g.to.done || c.out || c.done || score(g.to) > score(c)) { if (c === car && !g.to.out && score(g.to) > score(c)) say('↩ Place given back', '#9cf'); c.giveBack = null; continue; }
    if (step > g.until) { c.giveBack = null; const pk = penKind(opts.giveBack === 2 ? 3 : 1); penalise(c, pk[0], 'not giving back a place gained off the track', pk[1]); }
  }
}
function oweTick(c) { // a drive-through or stop-go not served in time: 30 seconds instead
  if (c.owe && !c.pitting && !c.inPit && c.laps > c.owe.by && !c.done && !c.out) { const w = c.owe.why; c.owe = null; penalise(c, 30, w + ', not served'); }
}
// The result: whoever crossed the line, by their race time with any penalties added (then the cars still running, from
// their gap on the road; the retired last). Without penalties, simply the order they crossed the line.
const penOf = c => c.pen || 0;
const bestValid = () => { const v = lapTimes.filter((t, i) => !lapDel[i]); return v.length ? Math.min(...v) : null; }; // (your best lap that wasn't deleted)
// Timing to the thousandth (c.finishT: the exact moment across the line), and a photo finish when it's close (Rules >
// Flags & safety > Finish): within a tenth, the photo from the finish line camera pops up (black and white, the gap to the
// thousandth). Level to the thousandth: a dead heat: they share the place, and the points for the two places are split.
const fT = c => c.finishT ?? c.finishStep;
let pfin = null;
function closeFinish(c) {
  const i = finishers.indexOf(c), a = finishers[i - 1], b = finishers[i + 1], o = a && Math.abs(fT(c) - fT(a)) < 6 ? a : b && Math.abs(fT(b) - fT(c)) < 6 ? b : null;
  if (!o || !racing()) return;
  const [p, q] = fT(o) <= fT(c) ? [o, c] : [c, o], gap = (fT(q) - fT(p)) / 60;
  if (gap < .0005 && (opts.deadHeat ?? 1)) { p.dhWith = q; q.dhWith = p; say(`⚖ A dead heat! ${dn(p.name)} and ${dn(q.name)} can't be separated`, '#ffd84a'); talk('deadHeat', { a: p.name, b: q.name }, 3); }
  if ((opts.photoFin ?? 1) && gap < .1) {
    pfin = { p, q, gap, at: performance.now(), dh: !!p.dhWith };
    if (!p.dhWith) { say(`📸 Photo finish: ${p === car ? 'you' : dn(p.name)} by ${gap.toFixed(3)}s`, '#ddd'); talk('photo', {}, 2); }
  }
}
function drawPhoto() { // the finish line camera's picture: the leading car at the line, the other where it was then
  if (!pfin) return; const age = (performance.now() - pfin.at) / 1000; if (age > 6) { pfin = null; return; }
  const w = 320, h = 150, x = VW / 2 - w / 2, y = 64, S = 2.6, a0 = ang[0], ca = Math.cos(-a0), sa = Math.sin(-a0), P0 = P[0];
  ctx.globalAlpha = Math.min(1, age * 4, (6 - age) * 2);
  panel(x, y, w, h + 30, 10); ctx.save(); ctx.beginPath(); ctx.rect(x + 8, y + 8, w - 16, h - 16); ctx.clip();
  ctx.fillStyle = '#6d6d6d'; ctx.fillRect(x + 8, y + 8, w - 16, h - 16); // (the track, in black and white)
  const cx = x + w / 2, cy = y + h / 2 - 4;
  for (let k = 0; k < 12; k++) { ctx.fillStyle = k % 2 ? '#111' : '#eee'; ctx.fillRect(cx - 3, y + 8 + k * (h - 16) / 12, 6, (h - 16) / 12); } // (the line)
  const place = (pos, c) => { const dx = pos.x - P0.x, dy = pos.y - P0.y, u = dx * ca - dy * sa, v = dx * sa + dy * ca; ctx.save(); if ('filter' in ctx) ctx.filter = 'grayscale(1) contrast(1.15)'; ctx.translate(cx + u * S, cy + v * S); ctx.scale(S, S); drawCar(0, 0, (pos.a - a0), 0, c.col, false, c.liv); ctx.restore(); };
  const pq = pfin.q.crossAt, dt = fT(pfin.q) - fT(pfin.p); // (the second car, back where it was as the first crossed)
  if (pfin.p.crossAt) place(pfin.p.crossAt, pfin.p);
  if (pq) place({ x: pq.x - pfin.q.vx * dt, y: pq.y - pfin.q.vy * dt, a: pq.a }, pfin.q);
  ctx.restore();
  txt(pfin.dh ? '📸 DEAD HEAT' : `📸 PHOTO FINISH · ${dn(pfin.p.name).toUpperCase()} BY ${pfin.gap.toFixed(3)}s`, VW / 2, y + h + 12, F(13, true), pfin.dh ? ACC : '#fff', 'center');
  ctx.globalAlpha = 1;
}
function result() {
  const order = [...finishers, ...standings().filter(c => !c.done)];
  if (elim || !order.some(c => penOf(c) > 0)) return order;
  const t0 = finishers[0] ? (fT(finishers[0]) - GO) / 60 : 0, time = c => (c.done ? (fT(c) - GO) / 60 : t0 + (c.gap || 0)) + penOf(c);
  return [...order.filter(c => !c.out).sort((a, b) => time(a) - time(b)), ...order.filter(c => c.out)];
}
// ---- Tyres: compounds and temperature (Rules > Tyres & pits). Soft: the most grip, but it wears fastest and overheats
// soonest; medium; hard: lasts, but is slow to warm up; and for the rain intermediates (damp to wet) and full wets (heavy
// rain). Each works best in its own temperature window: cold tyres slide (out of the pits, off the grid without tyre
// blankets, behind the safety car), and overheated ones (sliding about, a hot day) lose grip and wear faster. Off: one
// tyre for everyone, always at its best.
const CMP = [
  { n: 'Soft', s: 'S', col: '#e8342e', grip: 1.025, wear: 1.55, lo: 74, hi: 108, heat: 1.05 },
  { n: 'Medium', s: 'M', col: '#f2c230', grip: 1, wear: 1, lo: 84, hi: 110, heat: 1 },
  { n: 'Hard', s: 'H', col: '#eeeeee', grip: .975, wear: .65, lo: 88, hi: 120, heat: .9 },
  { n: 'Intermediate', s: 'I', col: '#39b54a', grip: .965, wear: 1.3, lo: 55, hi: 95, heat: 1.1, rain: 1 },
  { n: 'Wet', s: 'W', col: '#2d7de0', grip: .935, wear: 1.8, lo: 45, hi: 88, heat: 1.2, rain: 2 },
];
const cmpOn = () => (opts.cmps ?? 2) > 0;
const cmpList = () => opts.cmps === 1 ? [0, 1, 2] : [0, 1, 2, 3, 4];
const cmpOf = c => CMP[cmpOn() ? c.cmp ?? 1 : 1];
function ambientT() { // the air temperature (°C): the weather, a desert, an endurance race going into the night
  let a = [24, 16, 14, 20, 11, 12][opts.weather] ?? 22;
  if (T.scenery === 'desert' || T.scenery === 'bahrain') a += 12;
  a += seasonT(); // (the time of year)
  if (endur && step > GO) a -= 10 * clamp(((step - GO) / 60 / endur.total - .4) / .4, 0, 1);
  return a;
}
const startT = c => opts.blankets === 0 ? ambientT() + 10 : cmpOf(c).lo - 8; // (fresh tyres: off the blankets, or cold)
function tempGrip(c) { // 1 in the window; less when cold (up to 15%), or overheated (up to 10%)
  if (opts.tyreTemp === 0) return 1;
  const k = cmpOf(c), t = c.tt ?? k.lo;
  return t < k.lo ? 1 - Math.min(.15, (k.lo - t) * .0033) : t > k.hi ? 1 - Math.min(.1, (t - k.hi) * .0028) : 1;
}
function wetK(c) { // how much a wet track hurts this tyre (1 = as it always did; slicks worse, rain tyres far better)
  if (!cmpOn()) return 1;
  const r = cmpOf(c).rain || 0;
  return r === 1 ? .55 + .9 * Math.abs(wet - .45) : r === 2 ? .45 + .55 * (1 - wet) : 1.45;
}
// Tyre pressures (Rules > Tyres & pits > Temperature): set cold in the setup (19-23 psi), they rise with the tyre
// temperature (0.075 psi a degree) and grip best in a window around 27 psi hot; outside it, up to 6% less grip (and too
// high, more wear). The AI's engineers set theirs right for the conditions at the start; a change of weather catches
// everyone out.
const P_BEST = 27.2, myP0 = () => 21 + ((opts.setupOn ?? 1) ? setupOf().press || 0 : 0);
const aiP0 = () => { const p = clamp(P_BEST - .075 * (30 + .25 * (ambientT() - 20) + .35 * (trackTemp() - 34) + 52 - 30 * wet - 25), 18, 24.5); return isFinite(p) ? p : 21.5; }; // (for the tyre temperature they expect: theirs run at about 82°C in the dry)
const pressOn = () => (opts.pressures ?? 1) === 1 && opts.tyreTemp !== 0;
const pressOf = c => (c.p0 ?? 21) + .075 * ((c.tt ?? 80) - 25);
function pressGrip(c) { if (!pressOn() || c.p0 == null) return 1; const off = Math.max(0, Math.abs(pressOf(c) - P_BEST) - .8); return 1 - Math.min(.06, off * .012); }
function pressCall() { // (your engineer, once a race: pressures well out of the window)
  if (!pressOn() || !car || car.pressSaid || lapTimes.length < 2 || car.p0 == null) return;
  const p = pressOf(car); if (Math.abs(p - P_BEST) < 1.3) return;
  car.pressSaid = true; radio(`Your tyre pressures are ${p > P_BEST ? 'high' : 'low'}: ${p.toFixed(1)} psi. ${p > P_BEST ? 'Lower' : 'Raise'} them in the setup next time.`);
}
function tyreGrip(c) { // the compound (and a rain tyre on a dry track), and the temperature
  const k = cmpOf(c), dry = k.rain && wet < .15 ? 1 - (k.rain === 2 ? .08 : .04) * (1 - wet / .15) : 1;
  return (cmpOn() ? k.grip : 1) * dry * tempGrip(c) * pressGrip(c); // (and the pressures)
}
function cmpWear(c) { // x the wear: the compound, a rain tyre on a dry track, and overheating
  const k = cmpOf(c); let w = cmpOn() ? k.wear : 1;
  if (cmpOn() && k.rain && wet < .15) w *= k.rain === 2 ? 4 : 2.5;
  if (opts.tyreTemp !== 0 && c.tt > k.hi) w *= 1 + (c.tt - k.hi) * .015;
  if (pressOn() && c.p0 != null && pressOf(c) > P_BEST + .8) w *= 1 + (pressOf(c) - P_BEST - .8) * .03; // (over-inflated: the middle of the tread wears)
  if (opts.trackTemp !== 0 && trackT > 45) w *= 1 + (trackT - 45) * .012; // (a very hot track eats the tyres)
  return w;
}
// ---- Tyre weaving (Rules > Starts > Formation): behind the pace car or the safety car the pace is too slow to keep the
// tyres in their window; swinging from side to side scrubs heat back into them (steering hard at a crawl: the tyres head
// for the top of their window). The AI drivers weave too, when there's room beside them and not on the run to the green.
defOpts('rules', 'Starts', 'Formation', [
  { id: 'weave', label: 'Tyre weaving', vals: OFFON, def: 1, en: () => opts.tyreTemp !== 0, desc: 'Behind the pace car or the safety car, steer from side to side to scrub heat into cold tyres (the 🔥 by the tyre temperature); the AI drivers weave too. Off: weaving does nothing.' },
]);
const weaveOn = () => (opts.weave ?? 1) === 1 && opts.tyreTemp !== 0;
const weaveNow = () => !!(rolling || sc || fcy) && racing();
function weaveHeat(c, af) { // (from tyreHeat)
  if (c === car && !c.weaveTip && c.tt < cmpOf(c).lo - 3 && step > 90 && !(sc && sc.gone)) { c.weaveTip = true; say('🔥 Cold tyres: weave from side to side to warm them up', '#ffb347'); }
  const w = (c.cfg && c !== car ? (c.wv ? .7 : 0) : Math.abs(c.steer)) - .25; if (w <= 0 || af < 1.2) return;
  c.tt += (cmpOf(c).hi - 6 - c.tt) * .0045 * w * Math.min(1, af / 4); c.weaveT = step;
}
function aiWeave(c) { // (an AI driver warming their tyres: not in the pits, not lining up for the green, with nobody alongside)
  c.wv = 0;
  if (c.pitting || c.inPit || c.out || c.done || c.f < 2.5 || (sc && sc.gone) || (fcy && fcy.ending) || c.tt == null || c.tt > cmpOf(c).lo + 14) return false;
  if (rolling && rolling.far && (trackLen - alongOf(rolling.lead) % trackLen) % trackLen < GREEN_D + 600) return false;
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  for (const o of cars) { if (o === c || o.out || Math.abs(o.x - c.x) > 70 || Math.abs(o.y - c.y) > 70) continue; const dx = o.x - c.x, dy = o.y - c.y; if (Math.abs(dx * fx + dy * fy) < 36 && Math.abs(dy * fx - dx * fy) < 46) return false; }
  c.wv = 1; return true;
}
function tyreHeat(c, f, dn, slide) { // every step: the tyres head for the temperature this much work brings (speed, cornering, braking, sliding; less on a cold or wet day)
  if (opts.tyreTemp === 0) return;
  if (c.tt == null) c.tt = startT(c);
  const af = Math.abs(f), work = af / 11 * (.55 + 1.6 * Math.abs(c.steer)) + (dn > .1 && af > 2 ? .35 * dn : 0) + .6 * Math.min(3, slide);
  const target = 30 + .25 * (ambientT() - 20) + .35 * (trackTemp() - 34) + (35 * Math.min(1, af / 4) + 38 * work) * cmpOf(c).heat - 30 * wet; // (racing hard, a medium sits at ~95-105°C; standing still, the air temperature)
  c.tt += (target - c.tt) * (af > .5 ? .0022 : .0012) * (1 + .8 * wet);
  if (weaveOn() && weaveNow()) weaveHeat(c, af); // (weaving behind the pace car or the safety car)
}
function pickCmp(c, start) { // the tyres for the next stint (the AI's choice, or your engineer's)
  if (!cmpOn()) return 1;
  if (opts.cmps === 2 && wet > .55) return 4; // (heavy rain: wets)
  if (opts.cmps === 2 && (wet > .22 || (start && opts.weather === 1))) return 3; // (damp: intermediates)
  const R = LAPS - (c.laps || 0), used = c.used || [], must = opts.twoCmp && !used.some(u => u < 3 && u !== (used.find(v => v < 3) ?? -1)) && used.some(u => u < 3);
  const fits = k => { const per = TYRE_PER_LAP / tyreLife() * (c.cfg?.wearK || 1) * CMP[k].wear; return R * per < .7; }; // (would it last to the end?)
  let k = !wearOn() ? 0 : start ? (c.cfg ? (opts.twoCmp ? [0, 1, 1] : [0, 1, 1, 2])[(Math.random() * (opts.twoCmp ? 3 : 4)) | 0] : fits(0) ? 0 : 1) : fits(0) ? 0 : fits(1) ? 1 : 2;
  if (must && used.includes(k)) k = [0, 1, 2].find(v => !used.includes(v) && (fits(v) || v === 2)) ?? 2; // (the two-compound rule: something different)
  return k;
}
function fitTyres(c, k) { // new tyres of compound k (the start, a pit stop)
  c.cmp = cmpOn() ? k : 1; c.tt = startT(c); (c.used || (c.used = [])).push(c.cmp);
}
defOpts('rules', 'Tyres & pits', 'Compounds', [
  { id: 'cmps', label: 'Tyre compounds', vals: ['Off: one tyre for all', 'Dry: soft, medium, hard', 'All: plus inters and wets'], def: 2, pre: { Arcade: 0 },
    desc: 'Soft: the most grip, wears fastest. Medium. Hard: lasts, slow to warm. Intermediates for a damp track, wets for heavy rain (and slicks slide badly in the wet). Choose yours in the Garage, and at a pit stop with T.' },
  { id: 'twoCmp', label: 'Two compounds in a dry race', vals: OFFON, def: 0, pre: { Realistic: 1 }, en: () => cmpOn() && opts.wear > 0, desc: 'Everyone has to use two different dry compounds (4+ laps, tyre wear on): miss it and it\'s a 10-second penalty. Off if it rains.' },
  { id: 'rainPit', label: 'AI stop early for rain tyres', vals: OFFON, def: 0, en: () => opts.cmps === 2, desc: 'Off (the usual rule): the AI never stop with 40% or more tyre left, even when the rain comes. On: they can stop any time to change to (or from) rain tyres.' },
]);
defOpts('rules', 'Tyres & pits', 'Temperature', [
  { id: 'tyreTemp', label: 'Tyre temperature', vals: OFFON, def: 1, pre: { Arcade: 0 }, desc: 'Tyres grip best in their window: cold ones slide (out of the pits, after a safety car), overheated ones lose grip and wear faster.' },
  { id: 'blankets', label: 'Tyre blankets', vals: ['Off: tyres start cold', 'On: tyres start warm'], def: 1, pre: { Realistic: 0 }, en: () => opts.tyreTemp !== 0, desc: 'Off: fresh tyres (at the start, after a stop) are cold, and take a lap to come in.' },
  { id: 'pressures', label: 'Tyre pressures', vals: OFFON, def: 1, pre: { Arcade: 0 }, en: () => opts.tyreTemp !== 0, desc: 'Set cold in the car setup; they rise as the tyres heat up and grip best at about 27 psi hot. Too high (a hot day): less grip and more wear; too low (a cold one): less grip. Your engineer says if they are well out.' },
]);
const START_CMP = ['Engineer picks', ...CMP.map(k => k.n)];
GROWS.splice(GROWS.findIndex(r => r.label === 'Rear wing'), 0, { group: 'TYRES', label: 'Starting tyres', val: () => cmpOn() ? START_CMP[opts.startCmp | 0] : 'One tyre (compounds off)', ch: d => { if (cmpOn()) opts.startCmp = cyc(opts.startCmp | 0, d, opts.cmps === 1 ? 4 : 6); } }); // (the Garage: before the setup)
defOpts('rules', 'Tyres & pits', 'Pit stops', [
  { id: 'pitGame', label: 'Pit stop mini-game', vals: OFFON, def: 1, desc: 'At your stop, press (Space, X, or tap) as the marker crosses the green for each wheel and the crew are quicker; miss and a wheel nut sticks. Then go on the green light. Leave it alone and the crew work at their normal pace.' },
  { id: 'crews', label: 'Pit crew ratings', vals: OFFON, def: 1, desc: 'Every team\'s crew has a rating, ★ to ★★★★★: how quick their stops are (about 1.2 seconds either way) and how rarely they fumble one. Shown when a car pits.' },
  { id: 'crewYou', label: 'Your pit crew', vals: ['★', '★★', '★★★', '★★★★', '★★★★★'], def: 2, en: () => (opts.crews ?? 1) === 1, desc: 'How good your crew is (in a career, with a contract: your team\'s crew).' },
  { id: 'botch', label: 'Botched stops', vals: ['Off', 'Rare', 'Normal'], def: 1, pre: { Arcade: 0 }, desc: 'Now and then a stop goes wrong: a stuck wheel nut, the wrong tyres out, or a loose wheel that comes off out on track (back to the pits, and a penalty if unsafe releases are penalised). More likely with a worse crew, and in the rush of a safety car.' },
  { id: 'pitQueue', label: 'Pit lane traffic', vals: ['Cars drive through', 'Queues'], def: 1, desc: 'Queues: cars in the pit lane queue behind the car ahead (a crowded lane under a safety car jams up).' },
  { id: 'dblStack', label: 'Double-stacking', vals: ['Both at once', 'Wait their turn'], def: 1, desc: 'Teammates share a pit box: when both come in together, the second waits behind the first.' },
  { id: 'tyreChange', label: 'Tyre change choice', vals: OFFON, def: 1, desc: 'Before a stop (Y, or LB on a gamepad): all four tyres, the fronts only (a quicker stop: the same compound, half the wear gone), or none (for fuel, repairs, a penalty). The AI change just the fronts for a short last stint.' },
]);
defOpts('rules', 'Tyres & pits', 'Qualifying', [
  { id: 'qPits', label: 'Qualifying starts', vals: ['On the grid', 'In the pits, with an out-lap'], def: 1, desc: 'In the pits: drive out of your box and do an out-lap to warm the tyres before your flying laps.' },
  { id: 'qLaps', label: 'Flying laps', rng: [1, 5, 1], def: 3, desc: 'How many timed laps you get in a qualifying session (a knockout session: two).' },
]);
// Tyres: grip and speed fall away as they wear (gently at first, then faster); at 0% it's a puncture, until the next pit stop
const tyreF = c => c.punct ? .4 : 1 - .14 * (1 - c.tyre) ** 2; // (x top speed and corner speed)
function puncture(c) {
  c.punct = true;
  say(`💥 Puncture for ${c === car ? 'you' : c.name}!`, '#f96'); talk(c === car ? 'youPuncture' : 'puncture', { a: c.name }, 2);
  if (c === car) { flash = '💥 PUNCTURE — get back to the pits!'; flashT = 240; beep(90, .4, 'sawtooth', .08); }
  else c.pitPlan = true; // (straight into the pits)
}
function physics(c, up, dn, st) {
  if (c.air > 0) { rxFly(c, st); return; } // (rallycross: off a jump, in the air)
  const onDeck = c.level === 1, S = onDeck ? 0 : surf(c.x, c.y), sp = SURF[S] || SURF[2]; // a bridge deck is all tarmac
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  let f = c.vx * fx + c.vy * fy, l = -c.vx * fy + c.vy * fx; // forward / lateral speed
  const bop = bopOf(c), fk = endur ? (c.dry ? .27 : 1 - .025 * (c.fuel ?? 1)) : 1; // (fuel: a full tank weighs you down; a dry one leaves you limping)
  const thr = c.fail && c === car ? 0 : up === true ? 1 : +up || 0; // (your engine gone: no power)
  const tg = tyreGrip(c), wk = wetK(c); // (compound and temperature; how the wet hurts these tyres)
  const tgk = trackGripK(c); // (the rubber on the line, marbles off it)
  const pk = c.p2pOn ? P2P_K() : 0; // (push to pass: more power)
  const ek = EK(), gr = ek && grade.length && !onDeck ? grade[c.idx] * ek * Math.cos(c.a - ang[c.idx]) : 0, gh = gripHill(c, f); // (the hill the way the car points: + uphill; the load over a crest or in a dip)
  const ws = wheelspin(c, thr, f, S, wk), [lkB, lkS] = lockup(c, dn, f, S, wk); // (your driving aids: TC and ABS)
  const [wh, wc] = windOn(c), wb = 1 + .04 * wh; // (the wind: into it or behind, and across)
  if (thr) f += .17 * thr * ws * launchK(c) * (1 + 1.4 * pk) * bop.acc * emAcc(c) * dmgDrive(c) * fk * sp.acc * (1 - .15 * wet * wk) * Math.min(1.02, tg) * (c.punct ? .5 : .85 + .15 * c.tyre) * Math.min(1, gh); // (worn tyres: less drive; a puncture, half)
  if (dn) f -= (f > .5 ? .32 : .08) * dn * (c.brk || 1) * wb * clamp(1 + 1.2 * gr, .75, 1.25) * Math.min(1, gh) * Math.min(1.02, tgk) * fadeK(c) * lkB; // (hot brakes fade; locked wheels slide) // (downhill: longer to stop)
  if (gr && Math.abs(f) > .3) f -= .3 * gr * Math.sign(f); // (gravity, along the slope) // dn: true/1 = full brake, AI uses partial amounts (c.brk: upgraded brakes)
  if (c.done && c === car) f *= .97;
  if (c.out) f *= .9; // a wreck grinds to a halt (no reversing)
  const tow = S < 2 ? (c.towE ?? c.tow) : 0, towD = Math.min(1, tow); // slipstream: less drag and a higher top speed right behind another car (towD: the drag can't go below none)
  f = clamp(f * (sp.drag + (1 - sp.drag) * .6 * towD), -3, 11 * clamp(1 - gr, .85, 1.15) * (1 + pk) * bop.top * emTop(c) * (fk < .5 ? .3 : fk) * (isPl(c) ? 1 : aiK('top')) * (1 - .18 * c.dmg) * (c.limp != null ? .45 : 1) * (1 + .07 * tow * (1 + .4 * Math.max(0, wh))) * (1 - .035 * wh) * (c.bag > step ? .985 : 1) * tyreF(c)); // damage and worn tyres cost top speed (a headwind too; a bag on the nose)
  if (c.inPit && f > pit.limit && (isPl(c) ? opts.limiter !== 1 || car.limiter : !c.speeding)) f = Math.max(pit.limit, f - .4); // pit lane speed limiter (yours: automatic, or press it)
  if (c.inPit && !c.service && c.pp > pit.inIdx && c.pp < pit.outIdx && f > pit.limit + .25 && !c.caught && racing()) { c.caught = true; const pk = penKind(opts.penSpeed ?? 3); if (pk) penalise(c, pk[0], 'speeding in the pit lane', pk[1]); }
  if (!c.inPit && !c.pitting) c.caught = false;
  if (isPl(c) && sc) { const lim = scLimit(c); if (f > lim) f = Math.max(lim, f - .3); } // safety car: no overtaking
  if (fcy && !c.inPit && !c.pitting && !c.out && !c.done && f > fcyV()) f = Math.max(fcyV(), f - .25); // full course yellow: the limiter
  if (redFlag && !c.out && f > 3) f = Math.max(3, f - .25); // (red flag: slowly, back to the grid)
  if (isPl(c) && rolling) { const lim = formLimit(c) + .15; if (f > lim) f = Math.max(lim, f - .3); } // formation: hold your slot
  const l0 = l, aq = pud.length && S < 2 && !onDeck && Math.abs(f) > 4.5 ? aquaplane(c, f) : 0; // (standing water: skating on it)
  // AI gets extra grip and steering so it can hold its line (worn tyres slow it via its target speed instead)
  l *= isPl(c) ? 1 - sp.grip * driftK(c, thr) * bop.grip * clamp(1 - .4 * wet * wk, .2, 1) * tg * gh * tgk * (c.punct ? .35 : .55 + .45 * c.tyre) : c.mis && c.mis.t === 'spin' ? .94 : .5; // (a spinning AI car slides)
  if (wc && Math.abs(f) > 4) l += wc * (.012 + .045 * windGust) * (f / 11) ** 2 * (isPl(c) ? 1 : .5); // (a gust across the track: a nudge sideways)
  if (aq > .02) { l += (l0 - l) * .8 * aq; f *= 1 - .012 * aq; aquaFx(c, aq); }
  if (c.hb) [f, l] = rxHand(c, f, l, l0); // (the handbrake: the rear wheels locked, the back end swinging round) // (aquaplaning: the grip gone, the water dragging)
  if (wearOn()) { // tyres wear with distance, faster when sliding or off the asphalt
    // (your car's handling carries far more sideways drift through a normal corner than the AI's grippier
    // model, so only a share of it counts: a clean lap costs you about what it costs the AI; big slides still hurt)
    const life = tyreLife() * trackLen, slide = Math.abs(l) * (isPl(c) ? .12 : 1);
    c.tyre = Math.max(0, c.tyre - Math.abs(f) / life * (c.cfg?.wearK || c.wearK || 1) * (c.manage ? .75 : 1) * cmpWear(c) * (.7 + Math.min(1, slide) * .8 + (S === 1 ? .3 : S >= 2 ? .5 : 0)));
    if (c.tyre <= 0 && !c.punct && !c.out && !c.done) puncture(c);
    if (c.punct && Math.abs(f) > 1.5 && Math.random() < .35) parts.push({ x: c.x - fx * 12, y: c.y - fy * 12, vx: -fx * rnd(.3, 1.2) + rnd(-.4, .4), vy: -fy * rnd(.3, 1.2) + rnd(-.4, .4), life: 10, max: 10, c: '255,200,80' }); // (sparks off the rim)
  }
  if (swapsOn() && c.dt && step > GO && !c.out && !c.done) c.dt[c.drv | 0]++; // (each driver's time in the car)
  if (endur && step > GO && !c.out && !c.done && !c.service) { // burning fuel
    c.fuel = Math.max(0, (c.fuel ?? 1) - Math.abs(f) / (fuelLaps() * trackLen) * fuelUse(c, thr)); // (the throttle and the engine mode)
    if (c.fuel <= 0 && !c.dry) { c.dry = true; say(`⛽ ${c === car ? 'You are' : c.name + ' is'} out of fuel!`, '#f96'); if (c === car) { flash = '⛽ Out of fuel — limp back to the pits'; flashT = 240; } else c.pitPlan = true; }
  }
  engineTick(c, thr, f, S); looseTick(c);
  if ((opts.dirt ?? 1) && racing() && !c.service && step > GO) { const sf = Math.min(1, Math.abs(f) / 11); c.dirt = Math.min(1, (c.dirt || 0) + (S >= 3 ? .006 : S === 2 ? .0025 : 0) * sf + (wet > .3 && c.tow > .2 ? .0008 * c.tow : 0) + .000015 * sf); } // (getting grubby)
  beadTick(c, f); // (rain on the bodywork)
  if (c.oilLeft > 0 && step % 20 === 0 && Math.abs(f) > .5) { c.oilLeft--; oilDrop(c); if (!c.oilLeft && (opts.oil ?? 1)) { const at = cornerPhrase(c); say(`🛢 Oil on the track${at ? ' ' + at : ''}! The marshals are on it`, '#e0c060'); } } // (a trail of it as it coasts)
  if (oils.length && S < 2) { const ok = oilAt(c); if (ok) { l *= 1 + .5 * ok; /* (less grip: the slide dies away more slowly) */ if (c.cfg && !c.mis && Math.abs(f) > 6.5 && step - (c.oilHit ?? -1e9) > 120) { c.oilHit = step; if (Math.random() < .3 * ok) { c.mis = { t: 'spin', n: 45, dir: Math.random() < .5 ? -1 : 1 }; incident(c, `🛢 ${c.name} spins on the oil!`); } } } } // (on the oil: it slides)
  spillTick(c, S, f); // (gravel dragged back onto the track)
  if (c.limp != null && Math.abs(f) > 1 && Math.random() < .6) { const [ox, oy] = CORNER_XY[c.limp], ca = Math.cos(c.a), sa = Math.sin(c.a); parts.push({ x: c.x + ox * ca - oy * sa, y: c.y + ox * sa + oy * ca, vx: -fx * rnd(.5, 1.5) + rnd(-.5, .5), vy: -fy * rnd(.5, 1.5) + rnd(-.5, .5), life: 12, max: 12, c: '255,200,80' }); } // (sparks off the bare hub)
  if (bumpy[c.idx] && S < 2 && Math.abs(f) > 4 && !onDeck && Math.random() < .35) { // a bump: a kick sideways, a jolt
    l += rnd(-1, 1) * (isPl(c) ? .45 : .2) * (c.bumpK || 1) * Math.abs(f) / 11;
    if (c === car) { shake = Math.max(shake, 1.6); rumble(.22, 80); }
  }
  l += kerbTick(c, f, onDeck, S); // (rumble strips, sausage kerbs)
  c.steer += (st - c.steer) * .25;
  if (!c.service && !c.out) { brakeTick(c, dn, f); dustTick(c, dn, f); } // (hot brakes; brake dust)
  if (!c.service && !c.out) tyreHeat(c, f, dn, Math.abs(l) * (isPl(c) ? .12 : 1));
  if (c.rot && dn >= .5 && f > 3) { c.a += c.steer * c.rot * Math.min(1, f / 8); if (c.rot > .007 && dn >= 1 && Math.abs(c.steer) > .6 && f > 7 && Math.random() < .012) { c.a += Math.sign(c.steer) * .07; if (c === car) shake = Math.max(shake, 2); } } // (brake bias: rear turns in, and can snap round)
  if (c.dmgC || c.limp != null) c.a += dmgPull(c) * .0035 * Math.min(1, Math.abs(f) / 6) * Math.sign(f); // (one side damaged: it pulls that way)
  c.a += c.steer * (isPl(c) ? .042 * (c.steerK || 1) * lkS : .055 * aiK('st')) * dmgSteer(c) * (1 - .6 * aq) * Math.min(1, Math.abs(f) / 3) * Math.sign(f); // ...and steering (light, aquaplaning) (locked fronts: hardly any)
  c.vx = f * fx - l * fy; c.vy = f * fy + l * fx;

  const nx = c.x + c.vx, ny = c.y + c.vy, p0 = P[c.idx], ca = Math.cos(ang[c.idx]), sa = Math.sin(ang[c.idx]);
  const blocked = onDeck // on a bridge the parapets are walls, whatever is on the ground below
    ? (x, y) => Math.abs((y - p0.y) * ca - (x - p0.x) * sa) > TW / 2 - 2
    : (x, y) => surf(x, y) === 4;
  if (blocked(nx, ny) || blocked(nx + fx * 14, ny + fy * 14)) { // wall!
    if (c === car && Math.abs(f) > 2) {
      shake = Math.min(14, Math.abs(f) * 1.5); hits++; beep(70, .15, 'sawtooth', .08); rumble(Math.min(1, Math.abs(f) / 8), 160);
      if (Math.abs(f) > 6) { say('💥 Big hit into the wall!', '#f66'); talk('ouch', {}, 2); }
    }
    const crash = c.mis && c.mis.t === 'crash'; // out of control, straight into the barrier: a big one
    if (crash) { c.mis = null; if (Math.abs(f) > 5) incident(c, `💥 Huge crash for ${c.name}!`); }
    const soft = !onDeck && md[(ny | 0) * W + (nx | 0)] === TYRE_WALL; // (tyres soak up more of a hit than concrete or steel)
    if (Math.abs(f) > 4) addDamage(c, (Math.abs(f) - 4) * .04 * (crash ? 4.5 : 1) * (soft ? .55 : 1), c.x + c.vx * 6, c.y + c.vy * 6); // (the corner that hit the wall)
    c.vx *= -.35; c.vy *= -.35;
    const p = P[c.idx]; c.x += (p.x - c.x) * .03; c.y += (p.y - c.y) * .03; // nudge off the wall so you don't stick
  } else { c.x = nx; c.y = ny; }

  // Skid marks, smoke, dust, spray, flames
  // (your car drifts a little through every normal corner, far more than the AI's grippier model, so it only counts as a slide
  // well beyond that; and your brakes are all-or-nothing, so they only lock when you're also turning hard)
  const me = isPl(c), rx = -fy, ry = fx, sliding = Math.abs(l) > (me ? 2.4 : 1.3) || (dn >= 1 && f > 4 && (!me || Math.abs(l) > 1.6));
  const mark = col => { if (opts.gfxSkids === 0) return; sk.fillStyle = col; for (const s of [-7, 7]) sk.fillRect(c.x - fx * 10 + rx * s - 1.5, c.y - fy * 10 + ry * s - 1.5, 3, 3); };
  if (S < 2 && sliding) { mark('rgba(15,15,15,.28)'); if (Math.random() < .4) puff(c, smokeOf(c), 30); }
  if (S === 2 && Math.abs(f) > 1) mark('rgba(40,40,15,.12)');
  if (S === 3 && Math.abs(f) > .8 && Math.random() < .7) puff(c, '225,200,150', 40);
  else if (S < 2 && Math.abs(f) > 6 && hot() && Math.random() < .12) puff(c, '226,206,160', 26); // (sand on the road: a little dust behind every car)
  if (S < 2 && Math.abs(f) > 3 && Math.random() < .75 * wet && !opts.classic) spray(c); else if (S < 2 && Math.abs(f) > 4 && Math.random() < .5 * wet) puff(c, '200,210,225', 22); // (spray in the wet)
  if (S === 1 && c.bumpK > 1 && Math.abs(f) > 4 && Math.random() < .25) l += rnd(-1, 1) * .3 * (c.bumpK - 1) * Math.abs(f) / 11; // (stiff springs: the kerbs kick)
  if (c === car && S === 1 && Math.abs(f) > 3) { shake = Math.max(shake, 1.5); if (step % 8 === 0) rumble(.12, 90); }
  if (c.dmg > .3 && Math.random() < c.dmg * .5) puff(c, '80,80,80', 34); // badly damaged cars smoke
  if (c.dmg > .5 && Math.abs(f) > 5 && Math.random() < (c.dmg - .4) * .5 && !opts.classic) // (bodywork dragging on the ground: sparks)
    for (let k = 0; k < 2; k++) parts.push({ x: c.x - fx * 18 + rx * rnd(-6, 6), y: c.y - fy * 18 + ry * rnd(-6, 6), vx: -fx * rnd(.5, 2) + rnd(-.6, .6), vy: -fy * rnd(.5, 2) + rnd(-.6, .6), life: 9, max: 9, c: '255,190,70' });
  c.f = f; c.s = S; c.brake = dn > .1; c.slip = S < 2 ? Math.abs(l) * (isPl(c) ? .55 : 1) : 0; // slip drives the tyre squeal (scaled the same way for your car)
}

