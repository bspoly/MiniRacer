// ---- Endurance co-op (Rules > Race weekend > Endurance): with driver swaps on, your co-driver can be a real teammate:
// an AI driver who drives your car through their stints (you watch, the camera on your car; the space bar speeds it up).
// The car changes hands at the stops, as the swaps say: you bring it in and they take it out; they bring it in when the
// tyres or the fuel say so (or for a penalty), and it's yours again from the box. Their laps aren't your lap records.
let coAI = false; // (physics, while the co-driver's at the wheel of your car: it handles like an AI car)
const coopOn = () => swapsOn() && (opts.coop ?? 0) !== 0 && mode === 'race' && !!car && !chal;
const coDriving = () => coopOn() && car.drv === 1 && !car.out;
const isPl = c => c === car && !coAI; // (you're driving it)
const coFast = () => coDriving() && !!car.coFast && !paused && !finished && !photo;
function coDrive(go) { // (update, in place of your inputs) the co-driver's stint
  if (!car.coCfg) { const pc = Object.values(weekend.pace || {}), avg = pc.length ? pc.reduce((a, b) => a + b, 0) / pc.length : 1; car.coCfg = { name: car.co, skill: avg * [.97, 1, 1.02][opts.coopSkill ?? 1], off: 0, agg: .4, err: .55, pe: { n: 'Co-driver' }, wearK: 1, box: car.box }; }
  if (car.cfg !== car.coCfg) { car.cfg = car.coCfg; planRace(car); car.lane = car.laneT = clamp(lateral(car), -LANE, LANE); car.hold = car.stuck = car.rev = 0; car.mis = null; } // (their stint starts: their own plan for it)
  coAI = true;
  try { if (go || rolling) aiDrive(car); else physics(car, false, false, 0); } finally { coAI = false; }
}
function coHandOver() { if (car && car.cfg && car.cfg === car.coCfg && !coDriving()) { delete car.cfg; car.coFast = false; car.pitPlan = false; } } // (yours again: none of their settings left on it)
function coSwap() { // (serviceTick: the drivers have changed over)
  if (!car.drv) { if (car.pitting) car.auto = true; car.coFast = false; say(`🤝 ${dn(car.co)} hands the car back to you`, '#9cf'); radio(`Good stint from ${car.co}. It's all yours.`); } // (the autopilot takes you out of the box)
  else { say(`🤝 ${dn(car.co)} takes over your car`, '#9cf'); radio(`${car.co} is in. Sit back: ${keyName(keyOf('pitgame'))} speeds the stint up.`); }
}
function drawCoop() { // (the HUD) who's driving, and the fast-forward
  const t = `🤝 ${dn(car.co)} is driving · ${keyName(keyOf('pitgame'))}: ${car.coFast ? '⏩ ×4 on' : '⏩ speed up'}`;
  ctx.font = F(13, true); const w = ctx.measureText(t).width + 30, x = (VW - w) / 2, y = 14; // (top centre: clear of the ticker and the speedometer)
  panel(x, y, w, 28, 14); txt(t, VW / 2, y + 19, F(13, true), car.coFast ? ACC : '#cfe7ff', 'center');
}
defOpts('rules', 'Race weekend', 'Endurance', [
  { id: 'coop', label: 'Your co-driver', vals: ['You drive it all', 'An AI teammate'], def: 0, en: () => opts.swaps !== 0, desc: 'With driver swaps on: an AI teammate drives your car through their stints and hands it back at the next driver change (you watch; the space bar speeds it up). Their laps are not your lap records.' },
  { id: 'coopSkill', label: 'Co-driver pace', vals: ['Steady (a little slower)', 'Like the field', 'Quick'], def: 1, en: () => opts.swaps !== 0 && (opts.coop ?? 0) !== 0, desc: 'How quick your co-driver is, against the rest of the field.' },
  { id: 'coopStart', label: 'Who starts', vals: ['You', 'Your co-driver'], def: 0, en: () => opts.swaps !== 0 && (opts.coop ?? 0) !== 0, desc: 'Who drives the first stint.' },
]);
// ---- AI racecraft and mistakes ----
// Each driver has an aggression (agg, 0-1) and an error rate (err, ~0.5-1.5), rolled per race.
function nextTurn(c, dist) { // the next real corner within dist px: which way it goes (s = +1 for a right) and how far
  for (let k = c.idx, d = 0; d < dist; d += seglen[k], k = (k + 1) % N) if (Math.abs(turn[k]) > .45) return { s: Math.sign(turn[k]), d };
  return null;
}
// ---- Mind games (Rules > AI drivers > Racecraft): before diving up the inside, an AI driver may sell a dummy: it pulls
// out to the outside of the car ahead for a moment, then darts the other way, late on the brakes. A defender who covers
// the dummy (they move to block the side the attacker is showing) leaves the inside open.
defOpts('rules', 'AI drivers', 'Racecraft', [
  { id: 'mindGames', label: 'Mind games', vals: ['Off', 'Now and then', 'Often'], def: 1, desc: 'Before diving up the inside, an AI driver may sell a dummy: pulling out to the outside first, then darting the other way. A defender who bites leaves the door open (late brakers and veterans love it; rookies hardly ever).' },
]);
const MIND_PE = { 'Late braker': 1.4, 'Veteran': 1.3, 'Hothead': 1.2, 'Rookie': .4 };
function feintStart(c, blk, nt) { // (attacking: a dummy first?)
  const k = opts.mindGames ?? 1; if (!k || !nt || nt.d < 160 || !blk) return false;
  if (Math.random() > [0, .3, .6][k] * (MIND_PE[c.cfg.pe && c.cfg.pe.n] ?? 1)) return false;
  c.feint = 20; c.feintSide = nt.s; c.feintOn = blk.o; c.laneT = clamp(lateral(blk.o) - nt.s * 42, -LANE, LANE); c.hold = 22; // (out to the outside)
  return true;
}
function feintTick(c, blk) { // (holding the dummy; then the real move)
  if (--c.feint > 0 && !sc && blk && blk.o === c.feintOn) return;
  const o = c.feintOn; c.feint = 0; c.feintOn = null;
  if (!blk || blk.o !== o || sc) return; // (the moment's gone)
  c.attack = 50; c.laneT = c.feintSide * LANE; c.hold = 60; c.feints = (c.feints || 0) + 1;
  if (step - (c.mindSaid ?? -1e9) > 900) { c.mindSaid = step; chatter(`🎭 ${c.name} sells ${o === car ? 'you' : o.name} a dummy, and dives the other way!`, '#fc6'); talk('dive', { a: c.name, b: o === car ? 'you' : o.name }, o === car ? 2 : 1); }
}
function attackTarget(c, blk) { // go for a gap up the inside of the car just ahead, braking late into the corner?
  if (blk && mates(c, blk.o)) return false; // (not your teammate)
  const mad = blk && c.mad === blk.o.name, agg = mad ? 1 : Math.min(1, (c.cfg.agg || 0) + (c.danger ? .35 : 0) + (blk && blk.o === car ? (c.memYou || 0) * .6 : 0)); // (a grudge, the drop zone, or a memory of you: up for it)
  if (!blk || sc || fcy || redFlag || !racing() || agg < .35 || step < c.spreadAt || blk.df > 95 || blk.o.out || blk.o.pitting) return false;
  if (blk.o.f > c.f + (mad ? .6 : .3) || Math.random() > .04 * agg * (c.cfg.pe?.late || 1) * (mad ? 3 : 1)) return false; // only when we're as quick, and the moment feels right
  const nt = nextTurn(c, 260); return !!nt && nt.d > 60;
}
const STUB_PE = { 'Hothead': 1.6, 'The Wall': 1.5, 'Rookie': 1.3, 'Late braker': 1.1, 'Veteran': .3, 'Smooth operator': .5 }; // (who's most likely to fight the leaders)
const blueNow = c => c.blue && !(c.stubUntil > step); // (a stubborn backmarker: ignoring the blue flag for now)
function defendFrom(c) { // one move across to cover the inside when a quicker car is right behind (not for lapping leaders, unless it's a stubborn backmarker)
  const def = c.cfg.pe?.defend || 1, agg = (c.cfg.agg || 0) * def, since = step - (c.defended ?? -1e9); // (The Wall: twice as keen)
  const stub = c.stubUntil > step; if (sc || blueNow(c) || step < c.spreadAt || since < 120 || (!c.mad && !stub && !c.memYou && (agg < .5 || since < 240 / def))) return false;
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  for (const o of cars) {
    if (o === c || o.out || o.pitting || apart(c, o) || (score(o) - score(c) > N / 2 && !(stub && o === c.blue)) || mates(c, o)) continue;
    const aggO = agg + (o === car ? (c.memYou || 0) * .6 : 0); // (they remember you: blocking you comes easier)
    if (o.name !== c.mad && !(stub && o === c.blue) && (aggO < .5 || since < 240 / def)) continue; // (a grudge: we block that car whatever; a stubborn backmarker: the leader)
    const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx + dy * fy, dl = dy * fx - dx * fy;
    if (df < -12 && df > -80 && Math.abs(dl) < 50 && o.f > c.f + .15) {
      const nt = nextTurn(c, 300);
      c.laneT = o.feint > 0 ? clamp(lateral(o) * .9, -LANE, LANE) : nt ? nt.s * LANE * .8 : clamp(c.lane + dl, -LANE, LANE); c.hold = 70; c.defended = step; // (a dummy: they bite, and cover the wrong side)
      if (o.feint > 0) o.bit = (o.bit || 0) + 1;
      return true;
    }
  }
  return false;
}
defOpts('rules', 'AI drivers', 'Form', [
  { id: 'form', label: 'Driver form', vals: ['Off', 'Mild', 'Strong'], def: 1, pre: { Arcade: 0 }, desc: 'In a championship, drivers go on hot and cold streaks: beat what their pace says they should and their confidence grows (a touch quicker, fewer mistakes); crash or finish down the order and it drains. Mild: up to ±0.4% pace; Strong: ±1%.' },
  { id: 'formShow', label: 'Show form', vals: HIDESHOW, def: 1, en: () => (opts.form ?? 1) > 0, desc: '🔥 hot and 🧊 cold beside their names on the timing tower and the championship table, and news of the streaks before the start.' },
]);
defOpts('rules', 'AI drivers', 'Strategy', [
  { id: 'pitReact', label: 'Pit wall reactions', vals: ['Off', 'Sometimes', 'Nearly always'], def: 1, desc: 'When a car pits, the teams of the cars just ahead and behind it (within 3 seconds) may bring theirs in on the next lap to cover the undercut, if their tyres allow a stop. Your engineer tells you when a car near you pits.' },
  { id: 'aiManage', label: 'Tyre management', vals: OFFON, def: 1, desc: 'On their last stint, drivers whose tyres will not last to the flag slow down a touch to save them (🍃 on the timing tower).' },
]);
defOpts('rules', 'AI drivers', 'Memory', [
  { id: 'aiMemory', label: 'They remember your hits', vals: ['Off', 'For a few races', 'For a long time'], def: 1, pre: { Arcade: 0 }, desc: 'Run into a driver and they remember it next time: they start the race with a grudge against you and race you harder (attacking, blocking, squeezing). It fades over the next few races (or many), and some of it goes when they get past you. Records > Drivers shows who remembers.' },
]);
defOpts('rules', 'AI drivers', 'Racecraft', [
  { id: 'pressure', label: 'Mistakes under pressure', vals: ['Off', 'Normal', 'High'], def: 1, desc: 'A car sitting right behind for a few seconds makes a driver more likely to lock up, run wide or spin (the calm ones less, the rookies and hotheads more).' },
  { id: 'backmark', label: 'Backmarkers', vals: ['Always move over', 'Some fight', 'Many fight'], def: 1, pre: { Arcade: 0 }, desc: 'Being lapped, some drivers (hotheads, The Wall and rookies most) ignore the blue flags for a few seconds and defend against the leaders.' },
]);
defOpts('rules', 'Cars', 'Engine', [
  { id: 'emodes', label: 'Engine modes', vals: OFFON, def: 1, desc: 'Save, Race and Push (E, or RB on a gamepad). Save: a little less power and 20% less fuel. Push (qualifying mode): more power and top speed, 15% more fuel, and it wears the engine. The AI push to attack and defend.' },
  { id: 'engWear', label: 'Engine wear', vals: ['Off', 'Normal', 'High'], def: 1, pre: { Arcade: 0 }, en: () => emOn(), desc: 'Your engine has to last the weekend (qualifying and the race). Push wears it about 8 times faster than Race; a tired engine loses power, and a worn-out one can let go. The bar under the mode on the speedometer shows what is left.' },
]);
defOpts('rules', 'Cars', 'Slipstream', [
  { id: 'slip', label: 'Slipstream', vals: ['Off', 'Normal', 'Trains'], def: 2, desc: 'Tucked in behind another car you go faster. Trains: the longer the line in front, the stronger the tow, and the AI hold station in it on the straights until the braking zone, then pull out and pass.' },
  { id: 'slipK', label: 'Tow strength', vals: ['Weak', 'Normal', 'Strong'], def: 1, en: () => (opts.slip ?? 2) > 0, desc: 'How much faster a car in the slipstream goes.' },
]);
let highlights = []; // (for the replay director: { t: tape frame, i: car, w: how big, what })
const mark = (c, w, what) => { if (racing() && tape.length) highlights.push({ t: tape.length, i: cars.indexOf(c), w, what }); };
function incident(c, text) { // commentary, and the TV director cuts to it
  say(text, '#f96'); mark(c, 5, text.replace(/^\W+\s*/, ''));
  if (watching() && specCam === 'tv') { specTarget = c; caption = text; tvNext = step + 240; }
}
const ENGINE_FAIL = 2.5e-6; // chance per car per frame: about 1 car in 25 per race loses its engine
let chatterAt = -1e9;        // minor commentary (moves, contact, running wide) is spaced out so the ticker isn't flooded
function chatter(text, col = '#f96') { if (!finished && step - chatterAt > 150) { chatterAt = step; say(text, col); } }
// Pressure (Rules > AI drivers): a car sitting right behind (and keeping up) builds up the pressure on a driver (0-1) over
// about three seconds; it drains once they're clear. Under pressure, mistakes come more often: the calm drivers feel it
// less, the rookies and the hotheads more.
const PRESS_PE = { 'The Wall': .5, 'Veteran': .4, 'Smooth operator': .7, 'Rookie': 1.6, 'Hothead': 1.4 };
const pressK = c => 1 + [0, 1.5, 3][opts.pressure ?? 1] * (c.press || 0) * (PRESS_PE[c.cfg.pe && c.cfg.pe.n] ?? 1);
function pressTick() { // (every 10 frames)
  const k = opts.pressure ?? 1;
  for (const c of ais) {
    if (!k || c.out || c.done || !c.cfg || c.pitting || c.inPit || step < GO + 60 * 30) { c.press = 0; continue; }
    const fx = Math.cos(c.a), fy = Math.sin(c.a); let by = null;
    for (const o of cars) { if (o === c || o.out || o.done || o.inPit || apart(c, o)) continue; const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx + dy * fy; if (df < -12 && df > -75 && Math.abs(dy * fx - dx * fy) < 40 && o.f > c.f - .25 && (o === car || !o.cfg || (o.cfg.skill || 1) > (c.cfg.skill || 1))) { by = o; break; } } // (a quicker driver, right behind)
    c.press = clamp((c.press || 0) + (by && !sc && !fcy ? .033 : -.067), 0, 1); if (by) c.presser = by;
    if (by && c.press >= .8 && !c.pressSaid) { c.pressSaid = true; aiRadio(c, 'pressure', { b: by }, .35); }
    if (c.press < .2) c.pressSaid = false;
  }
  if ((opts.pitQueue ?? 1) && racing() && step - jamSaid > 60 * 40 && cars.filter(c => inLane(c) && !c.service && Math.abs(c.f) < pit.limit * .5).length >= 3) { jamSaid = step; chatter('🚦 A traffic jam in the pit lane!', '#9cf'); } // (a queue in the pit lane)
  if (emOn()) for (const c of ais) c.emode = c.out || c.done ? 1 : c.attack > 0 || c.danger || ((c.press || 0) > .4 && LAPS - c.laps <= 2) ? 2 : c.fuelSave ? 0 : 1; // (the AI's engine modes)
  const fk = opts.fatigue ?? 1; // fatigue (Rules > Race weekend > Endurance): a long stint wears a driver out (full after 20 minutes; Strong: 12)
  if (endur && fk && step > GO) for (const c of ais) if (!c.out && !c.done && !c.service) {
    const was = c.fat || 0; c.fat = Math.min(1, was + 10 / (60 * 60 * [0, 20, 12][fk]));
    if (was < .6 && c.fat >= .6) { chatter(`😓 ${c.name} is tiring: a long stint in the car`, '#ffcf8a'); aiRadio(c, 'tired', {}, .6); }
  }
}
function maybeMistake(c) { // more likely for error-prone drivers, in the wet, on worn tyres, when damaged, or mid-attack
  const p = .00008 * ERRS[opts.errs].m * (c.cfg.err || 1) * (1 + 1.5 * wet) * (1.6 - .6 * c.tyre) * (1 + c.dmg) * (c.attack > 0 ? 3 : 1) * (c.danger ? 1.5 : 1) * pressK(c) * (1 + [0, 2, 3][opts.fatigue ?? 1] * (c.fat || 0)); // (and a car right behind; and tiredness)
  if (Math.random() > p) return;
  const pz = (c.press || 0) > .5 && c.presser && !c.presser.out ? c.presser : null; // (under pressure: said after a real mistake, below)
  const nt = nextTurn(c, 220), r = Math.random(), at = cornerPhrase(c), sp = at ? ' ' + at : '';
  const v = { a: c.name, at };
  if (r < .4 || !nt) { c.wob = 45; if (c.f > 6) { chatter(`${c.name} runs wide${sp}!`); talk('wide', v, 1); } }
  else if (r < .64) { c.mis = { t: 'lock', n: 40 }; c.tyre = Math.max(0, c.tyre - .03); incident(c, `${c.name} locks up${sp}!`); talk('lock', v, 1); }
  else if (r < .86 || c.f < 7) { c.mis = { t: 'spin', n: 55, dir: Math.random() < .5 ? -1 : 1 }; incident(c, `🌀 ${c.name} spins${sp}!`); talk('spin', v, 2); aiRadio(c, 'spin', {}, .5); }
  else { c.mis = { t: 'crash', n: 150, dir: -nt.s }; incident(c, `⚠ ${c.name} has lost it${sp}!`); talk('crash', v, 2); } // (only at speed)
  if (pz && c.mis) setTimeout(() => { if (racing()) { chatter(`😰 The pressure told on ${c.name}, with ${pz === car ? 'you' : pz.name} right behind`, '#ffb3a0'); if (Math.random() < .4) talk('pressure', { a: c.name, b: pz === car ? 'you' : pz.name }, 1); } }, 700);
}
function mistakeControls(c, up, dn, st) { // what the driver's inputs become during a mistake
  const m = c.mis;
  if (--m.n <= 0 || (Math.abs(c.f) < .5 && m.t !== 'crash')) { c.mis = null; return { up, dn, st }; }
  if (m.t === 'lock') return { up: false, dn: 1, st: st * .15 }; // brakes locked: straight on
  if (m.t === 'spin') { c.a += m.dir * .08 * Math.min(1, Math.abs(c.f) / 4); return { up: false, dn: .4, st: m.dir }; }
  return { up: true, dn: 0, st: m.dir * .2 };                   // crash: off towards the barriers
}
// ---- Oil on the track (Rules > Flags & safety): an engine that lets go leaves a trail of oil as the car coasts to a
// stop. It's slippery (much less grip; the AI can spin on it) until the marshals get there and put cement dust down
// (better, not perfect), and gone a minute or so later. The marshals nearby wave the oil flag (yellow, red stripes).
let oils = [];
function oilDrop(c) { if ((opts.oil ?? 1) && racing() && c.idx != null) oils.push({ x: c.x + rnd(-6, 6), y: c.y + rnd(-6, 6), r: rnd(20, 30), idx: c.idx, at: step, until: step + 60 * rnd(60, 100), a: rnd(0, 7) }); }
function oilAt(c) { // how slippery it is under this car: 0 none, 1 fresh oil
  let k = 0; for (const o of oils) { if (step >= o.until) continue; if ((o.x - c.x) ** 2 + (o.y - c.y) ** 2 < o.r * o.r) k = Math.max(k, step - o.at > 600 ? .45 : 1); }
  return k;
}
function oilTick() { // (every second) the marshals, and the clean-up
  oils = oils.filter(o => step < o.until);
}
function drawOil() {
  for (const o of oils) {
    const dust = step - o.at > 600, fade = Math.min(1, (o.until - step) / 300);
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a); ctx.globalAlpha = fade * (dust ? .55 : .75);
    ctx.fillStyle = dust ? '#c9c4b8' : '#16140f'; ctx.beginPath(); ctx.ellipse(0, 0, o.r, o.r * .7, 0, 0, 7); ctx.fill();
    if (!dust) { const g = ctx.createLinearGradient(-o.r, 0, o.r, 0); g.addColorStop(0, 'rgba(120,60,200,.18)'); g.addColorStop(.5, 'rgba(40,200,160,.18)'); g.addColorStop(1, 'rgba(230,180,40,.18)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(o.r * .15, -o.r * .1, o.r * .7, o.r * .4, 0, 0, 7); ctx.fill(); } // (the rainbow sheen)
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
// ---- Gravel on the track (Rules > Tracks > Gravel on the track): a car that runs wide through a gravel trap (or the sand)
// drags stones back with it, a trail where it rejoins. Less grip on them (the AI lift a little), and a car carrying them
// slides for a corner, until the cars going over them sweep them off (a couple of laps with a full field; a few minutes
// at most). The marshals nearby wave the slippery-surface flag while there's a lot of it.
let spill = [], spillHot = [], spillSaid = -1e9, spillSpr = null;
const spillOn = () => (opts.spill ?? 2) !== 0;
function spillTick(c, S, f) { // (physics, every car)
  if (!spillOn() || c.idx == null || c.level === 1) { c.spk = 0; return; }
  const sp = Math.abs(f);
  if (S === 3) { if (sp > 1.2 && step > GO) c.grav = Math.min(1, (c.grav || 0) + .022 * Math.min(1, sp / 5)); c.spk = 0; c.grav0 = null; return; } // (in the trap: picking stones up)
  c.spk = spill.length && S < 2 && (opts.spill ?? 2) === 2 ? spillAt(c, sp) : 0;
  if (!(c.grav > 0) || S >= 2 || sp < 1) return; // (dropped once it's back on the track, or a kerb)
  if (c.grav0 == null) { // (just rejoined)
    c.grav0 = c.grav;
    if ((opts.spill ?? 2) === 2) c.dirty = Math.min(1, (c.dirty || 0) + .45 * c.grav); // (stones on the tyres: a slide or two)
    if (c.grav > .55 && racing() && step - spillSaid > 60 * 40) { spillSaid = step; const at = cornerPhrase(c); say(`🪨 ${c === car ? 'You drag' : c.name + ' drags'} gravel back onto the track${at ? ' ' + at : ''}`, '#d8c890'); }
  }
  if (step % 3) return;
  const drop = Math.min(c.grav, .08 + .06 * Math.random()); c.grav -= drop; if (c.grav < .02) c.grav = 0;
  if (spill.length > 260) spill.shift();
  spill.push({ x: c.x + rnd(-6, 6), y: c.y + rnd(-6, 6), n: clamp(drop * 8, .25, 1), a: rnd(0, 7), v: (Math.random() * 4) | 0, idx: c.idx, at: step });
}
function spillAt(c, sp) { // how much gravel is under this car (0-1); driving over it sweeps it away
  let k = 0;
  for (const s of spill) { const dx = s.x - c.x, dy = s.y - c.y; if (dx * dx + dy * dy < 225) { k = Math.max(k, s.n); if (sp > 2) s.n -= .01 * sp / 11; } }
  return Math.min(1, k);
}
function spillSec() { // (every second) it settles and blows away; where there's a lot of it, for the marshals' flags
  if (!spill.length) { spillHot = []; return; }
  for (const s of spill) s.n -= .004;
  spill = spill.filter(s => s.n > .06);
  const h = new Set(); for (const s of spill) if (s.n > .45) h.add(s.idx); spillHot = [...h];
}
function spillSprites() { // four little scatters of stones (and dust), in this track's gravel colour
  const col = T.pal.grav; if (spillSpr && spillSpr.col === col) return spillSpr.s;
  const [r, g, b] = hexRgb(col), s = [];
  for (let v = 0; v < 4; v++) {
    const c = mk(64, 64), x = c.getContext('2d'); x.scale(2, 2);
    x.fillStyle = `rgba(${r},${g},${b},.22)`; x.beginPath(); x.ellipse(16, 16, 13, 7, 0, 0, 7); x.fill();
    for (let k = 0; k < 34; k++) {
      const a = Math.random() * 7, d = Math.sqrt(Math.random()) * 12 * (k < 10 ? .5 : 1), px = 16 + Math.cos(a) * d * 1.15, py = 16 + Math.sin(a) * d * .62, j = rnd(-34, 24), rr = rnd(.5, 1.35);
      x.fillStyle = 'rgba(0,0,0,.32)'; x.beginPath(); x.arc(px + .45, py + .45, rr, 0, 7); x.fill();
      x.fillStyle = `rgb(${clamp(r + j, 0, 255) | 0},${clamp(g + j, 0, 255) | 0},${clamp(b + j * .9, 0, 255) | 0})`; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill();
    }
    s.push(c);
  }
  spillSpr = { col, s }; return s;
}
function drawSpill(x0, y0, w0, h0) {
  if (!spill.length) return;
  const sp = spillSprites();
  for (const s of spill) {
    if (s.x < x0 - 20 || s.x > x0 + w0 + 20 || s.y < y0 - 20 || s.y > y0 + h0 + 20) continue;
    ctx.globalAlpha = Math.min(1, s.n * 1.3); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.drawImage(sp[s.v], -16, -16, 32, 32); ctx.restore();
  }
  ctx.globalAlpha = 1;
}
defOpts('rules', 'Tracks', 'Gravel on the track', [
  { id: 'spill', label: 'Gravel on the track', vals: ['Off', 'Just the look', 'Less grip'], def: 2, pre: { Arcade: 1 }, desc: 'A car that runs wide through a gravel trap (or the sand) drags stones back onto the track where it rejoins. Less grip: on the stones, and for a corner or two on tyres that picked them up (the AI lift a little there); the cars going over them sweep them off the line. The marshals wave the slippery-surface flag while there\'s a lot of it.' },
]);
function engineFailure(c) {
  if (gpEng() && racing()) gridPen(c.name, GP_ENG(), 'a new engine'); // (a new engine for the next round)
  c.fail = true; c.failAt = step; oilDrop(c); c.oilLeft = 4; // (and it's dropping oil) c.mis = null; c.attack = 0; c.pitPlan = false;
  incident(c, `💨 Engine failure for ${c.name}!`); talk('engine', { a: c.name }, 3); pwRadio(c, 'engine', {}, true) || aiRadio(c, 'engine', {}, .8, true);
}

function aiDrive(c) {
  const cfg = c.cfg, fx = Math.cos(c.a), fy = Math.sin(c.a);
  // Traffic: nearest car just ahead of us in our path
  let blk = null;
  for (const o of cars) {
    if (o === c || o.service || o.gone || o.elim || (c.pitting && inLane(o)) || apart(c, o)) continue; // cars in their box, or (for us in the pits) anyone in the lane
    const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx + dy * fy, dl = dy * fx - dx * fy;
    if (df > 0 && df < (o.out ? 220 : 120) && Math.abs(dl) < (o.out ? 34 : 28) && (!blk || df < blk.df)) blk = { o, df, dl }; // (a wreck: seen from further off)
  }
  if (rolling && blk && !blk.o.out) blk = null; // (the formation lap: no racing, no going round anyone: hold your column, the formation keeps the gaps)
  if (c.pitPlan && !c.pitting && pit.entrySet.has(c.idx)) {
    if (tyresAllowPit(c)) { c.pitting = true; c.pp = 0; c.served = !!(c.owe && c.owe.kind === 'dt'); c.speeding = Math.random() < .015 * ERRS[opts.errs].m; } // (a drive-through: no stop; the odd one forgets the limiter)
    else c.pitPlan = false; // still 40%+ tyres: stay out, and think again at the end of this lap
  }
  let tx, ty, vt;
  if (c.pitting) ({ tx, ty, vt } = aiPit(c));
  else {
    const lineUp = c.pitPlan && pit.approach.has(c.idx); // boxing this lap: get over to the pit side early
    if (c.fail) { c.laneT = Math.sign(lateral(c) || 1) * (TW / 2 + 45); c.hold = 999; } // engine gone: pull off the track
    else if (c.limp != null && !lineUp) { c.laneT = (lateral(c) >= 0 ? 1 : -1) * LANE * .9; c.hold = 30; } // (a broken wheel: crawl round off the racing line)
    else if (blk && blk.o.out) { // a wreck ahead: pick a side (the one with room, or the one we're on) and stick to it till we're past
      const wl = lateral(blk.o); // (where it really is across the track)
      if (c.passing !== blk.o) { const right = LANE - wl, left = wl + LANE; c.passing = blk.o; c.passSide = right > left + 6 ? 1 : left > right + 6 ? -1 : lateral(c) >= wl ? 1 : -1; }
      c.laneT = clamp(wl + c.passSide * 38, -LANE, LANE); c.hold = 30;
    }
    else if (lineUp) { c.laneT = pit.side * LANE; c.hold = 0; }
    else if (sc && sc.unlap && !sc.gone) { c.laneT = mayUnlap(c) ? -LANE * .8 : LANE * .6; c.hold = 20; } // unlapping: the queue keeps right, lapped cars pass on the left
    else if (sc && sc.dbl && !sc.jump && dblLane(c) != null) { c.laneT = dblLane(c); c.hold = 30; } // (double file: your column)
    else if (c.feint > 0) feintTick(c, blk); // (mind games: the dummy, then the real move)
    else if (c.attack > 0) c.attack--; // going up the inside: hold that line
    else if (attackTarget(c, blk)) { // aggressive: dive up the inside of the car ahead into the next corner
      const nt = nextTurn(c, 260); if (!feintStart(c, blk, nt)) { c.attack = 50; c.laneT = nt.s * LANE; c.hold = 60; } // (or a dummy first: mind games)
      if (!c.feint && step - (c.attackSaid ?? -1e9) > 600 && blk.o.f > 5) {
        c.attackSaid = step; chatter(`${c.name} dives up the inside of ${blk.o === car ? 'you' : blk.o.name}!`, '#fc6');
        talk('dive', { a: c.name, b: blk.o === car ? 'you' : blk.o.name }, blk.o === car ? 2 : 1);
      }
    }
    else if (defendFrom(c)) { } // aggressive: move across to block a car trying to pass
    else if (sprayFollow(c, blk)) { } // (the wet: in the tyre tracks of the car ahead)
    else if (trainHold(c, blk)) { } // (in a slipstream train: stay in line until the braking zone)
    else if (blk && blk.o.f < c.f + (step < c.spreadAt ? -1 : .5)) { // slower car ahead (off the start: clearly slower)
      const oLane = c.lane + blk.dl, room = L => { // how close the nearest car ahead is to lane L
        let r = 99;
        for (const o of cars) {
          if (o === c || apart(c, o)) continue;
          const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx + dy * fy;
          if (df > -30 && df < 220) r = Math.min(r, Math.abs(c.lane + dy * fx - dx * fy - L));
        }
        return r;
      };
      const A = clamp(oLane - 44, -LANE, LANE), B = clamp(oLane + 44, -LANE, LANE), rA = room(A), rB = room(B);
      c.laneT = rA > rB + 4 || (Math.abs(rA - rB) <= 4 && Math.abs(A - c.lane) < Math.abs(B - c.lane)) ? A : B; // go round on the freer side
      c.hold = 90;
    } else if (--c.hold <= 0) c.laneT = step < c.spreadAt ? c.gridLane : cfg.off; // hold our grid column while the pack spreads out
    const pz = cfg.pe || {};
    if ((pz.defend || pz.n === 'Hothead') && !sc && !rolling && racing() && step > c.spreadAt && Math.abs(turn[c.idx]) < .25 && !blueNow(c)) { // (The Wall and hotheads: weave to cover the car behind)
      const fx2 = Math.cos(c.a), fy2 = Math.sin(c.a);
      const o = cars.find(o => o !== c && !o.out && !apart(c, o) && (() => { const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx2 + dy * fy2; return df < -20 && df > -95 && Math.abs(dy * fx2 - dx * fy2) < 45 && o.f > c.f - .3; })());
      if (o) {
        c.laneT = clamp(lateral(o) * .8 + Math.sin(step * .07 + (c.slot || 0)) * 12, -LANE, LANE); c.hold = 25;
        if (!c.weaving || step - c.weaving > 600) { c.weaving = step; c.weaves = (c.weaves || 0) + 1; if (c.weaves === 3 || c.weaves === 6) bwFlag(c, 'weaving to defend'); if (Math.random() < .5) { chatter(`🛡 ${c.name} is weaving to keep ${o === car ? 'you' : o.name} behind!`); talk('weave', { a: c.name, b: o === car ? 'you' : o.name }, 1); aiRadio(o, 'blocked', { b: c }, .4); } }
      }
    }
    if (blueNow(c) && !lineUp && !(blk && blk.o.out)) { c.laneT = lateral(c.blue) > 0 ? -LANE : LANE; c.hold = 30; } // move over for the leaders (not into a wreck)
    if (haz) hazLane(c); // (an animal or a tumbleweed in the way: round it)
    if (rx) rxLane(c); // (rallycross: the joker lane, on their lap for it)
    c.lane += (c.laneT - c.lane) * (blk && blk.o.out && blk.df < 150 ? .14 : .05); // (a wreck ahead: get across quickly, before reaching it)
    // Aim at a point ahead on our lane
    let j = c.idx, d = 0;
    while (d < 50 + Math.abs(c.f) * 8) { d += seglen[j]; j = (j + 1) % N; }
    const la = rx ? rxAim(c, j) : c.lane; // (rallycross: out round the joker loop)
    tx = P[j].x - Math.sin(ang[j]) * la; ty = P[j].y + Math.cos(ang[j]) * la;
    // Target speed: fast enough that we can still brake down to every bend ahead in time
    // (attacking: brake later and carry a little more speed in)
    const late = c.attack > 0 ? 1 + .5 * (cfg.agg || 0) * (cfg.pe?.late || 1) : 1, carry = c.attack > 0 ? 1 + .05 * (cfg.agg || 0) : 1;
    const bp = bopOf(c); let k = c.idx; vt = 11 * aiK('top') * bp.top * (c.p2pOn ? 1 + P2P_K() : 1) * (grade.length ? clamp(1 - grade[c.idx] * EK(), .85, 1.15) : 1); d = 0; // (the top speed: lower uphill, higher downhill)
    const pe = cfg.pe || {}, cf = aiK('cf') * bp.grip * tyreGrip(c) * Math.sqrt(trackGripK(c) / (rx ? rxGrip(c) : 1)), bf = aiK('bf') * (pe.late ? 1.1 : 1); // (a late braker: always; the tyres' grip)
    const hb = (grade.length ? clamp(1 + 1.2 * grade[c.idx] * EK(), .75, 1.25) : 1) * fadeK(c); // (downhill, or with hot brakes: it takes longer to stop)
    while (d < 300) { vt = Math.min(vt, Math.sqrt((safe[k] * carry * cf * (rxS ? rxS[k] : 1)) ** 2 + 2 * AI_DECEL * bf * late * hb * (rxS ? rxS[k] * rxS[k] : 1) * d)); d += seglen[k]; k = (k + 1) % N; } // (rallycross: slower on the dirt ahead, and braking takes longer on it)
    if (rx) vt = rxVt(c, vt); // (rallycross: the joker lane's limit, the joker loop's bends; easing off for a jump)
    vt *= 1 + .07 * (c.towE ?? c.tow); // a tow raises the top speed (more in a train)
    if ((pe.wear || 1) < .95 && wearOn() && racing()) vt *= c.tyre > .65 ? .985 : c.tyre < .4 ? 1.012 : 1; // (a tyre saver: easy on new tyres, pushing on old ones)
    if (c.manage) vt *= .985; // (managing the tyres: lifting and coasting)
    if (c.fat) vt *= 1 - [0, .012, .02][opts.fatigue ?? 1] * c.fat; // (tired, at the end of a long stint)
    if (c.dmgC && hlDmgOn()) { const [l, r] = hlOf(c, true); if (l + r < 2) vt *= 1 - .05 * (1 - (l + r) / 2) * clamp(lightLevel(T.nightRace && opts.weather === 1 ? 2 : opts.weather) * 2 - 1, 0, 1); } // (in the dark on one headlight, or none: steadier)
    const wl = 1 - .08 * wet * (cfg.pe?.rain ?? 1) * wetK(c), vCorner = vt * wl; // (a rain master loses half as much in the wet)
    if (c.yield) { if (step > c.yield.until || score(c.yield.to) > score(c) || c.yield.to.out) c.yield = null; else { c.laneT = lateral(c.yield.to) > 0 ? -LANE : LANE; c.hold = 20; vt *= .9; } } // (team orders: move over and lift)
    vt *= c.done ? .4 : cfg.skill * (mode !== 'spectate' ? DIFF[opts.diff].m : 1) * wl * tyreF(c) * (opts.weather === 5 ? .96 : 1) * (mist.length ? 1 - .04 * mistAt(c.x, c.y) : 1) * (c.danger ? 1.012 : 1) * (c.rivalPush ? 1.004 : 1) * (step - (c.inDust ?? -99) < 3 ? .985 : 1); // (a touch slower in fog, or blind in a dust cloud; pushing in the drop zone)
    if (mayUnlap(c)) vt = Math.min(9.5, vCorner); // waved past by the safety car: on your way round, whatever your pace
    if (lineUp) vt = Math.min(vt, 6); // slow enough to make the turn into the pit entry
    if (blueNow(c)) vt *= .93;        // lift to let a lapping car by
    if (c.yellow) vt = Math.min(vt, 7); // slow through a yellow-flag zone
    if (pud.length && wet > .3) vt = Math.min(vt, pudVt(c)); // (deep water ahead: lift)
    if (sc) vt = Math.min(vt, scLimit(c)); // safety car: single file, no overtaking
    if (fcy) vt = Math.min(vt, fcyV() - .05);
    if (redFlag) vt = Math.min(vt, 2.9);
    if (rolling) vt = Math.min(vt, formLimit(c)); // formation: hold your grid slot
    if (c.fail) vt = Math.max(0, Math.min(vt, c.f - .06)); // no power: coasting to a stop
    if (c.limp != null) vt = Math.min(vt, 4.2); // (on three wheels)
  }
  let st = clamp(wrapA(Math.atan2(ty - c.y, tx - c.x) - c.a) * 3, -1, 1);
  if (weaveOn() && weaveNow() && cfg && aiWeave(c)) st = clamp(st + Math.sin(step * .13 + (c.slot || 0) * 1.9) * .45, -1, 1); // (weaving to warm the tyres)
  if (cfg && cfg.pe && cfg.pe.n === 'Rookie' && racing() && !c.mis && !rolling && c.f > 6) { st = clamp(st + Math.sin(step * .19 + c.x * .01) * .06, -1, 1); if (Math.random() < .0012 && !sc) c.wob = 30; } // (a rookie: a bit twitchy, and runs wide now and then)
  const agg = cfg.agg || 0, ag = blk && c.mad === blk.o.name ? 1 : agg; // aggressive drivers sit closer and don't mind a nudge (with a grudge: everyone)
  if (blk && blk.o.out) { if (blk.df < 90 && Math.abs(blk.dl) < 30) vt = Math.min(vt, 2.2); } // a wreck in the way: creep round it (never stop dead behind it)
  else if (blk && blk.df < 45 - 18 * ag + (c.inSpray === step ? 16 * wet : 0) + (step - (c.inDust ?? -99) < 3 ? 14 : 0) + AI_FOLLOW * Math.max(0, c.f - blk.o.f) && Math.abs(blk.dl) < 22) vt = Math.min(vt, blk.o.f - .2 + .3 * ag); // (mostly) don't rear-end anyone (closing fast: back off sooner)
  const beside = !c.pitting && !sc && (agg > .6 || c.mad) && cars.find(o => o !== c && !o.out && !apart(c, o) &&
    Math.abs((o.x - c.x) * fx + (o.y - c.y) * fy) < 24 && Math.abs((o.y - c.y) * fx - (o.x - c.x) * fy) < 42);
  if (beside && Math.random() < .03 * (beside.name === c.mad ? 1.5 : agg > .6 ? agg : 0)) { c.laneT = c.lane + Math.sign((beside.y - c.y) * fx - (beside.x - c.x) * fy) * 14; c.hold = 25; } // squeeze them
  // The odd wobble that sends a car wide
  if (c.wob > 0) { c.wob--; st = clamp(st + Math.sin(c.wob * .3) * .8, -1, 1); vt *= 1.05; }
  let up = c.f < vt - .1, dn = clamp((c.f - vt) * 1.2, 0, .9); // progressive braking, never a full lock
  // Mistakes (see below): a lock-up, a spin or a crash takes over the controls for a moment
  if (c.mis) ({ up, dn, st } = mistakeControls(c, up, dn, st));
  else if (racing() && !simulating && !c.done && !c.pitting && !c.fail && !sc && step > GO + 120 && c.f > 5) maybeMistake(c);
  if (c !== car && !c.fail && !c.done && racing() && !simulating && step > GO && Math.random() < ENGINE_FAIL) engineFailure(c);
  // Back out if we want to go but can't (stopping for our box or queueing doesn't count)
  c.stuck = Math.abs(c.f) < .6 && vt > 1.5 ? c.stuck + 1 : 0;
  if (c.stuck > 80) { c.rev = 50; c.stuck = 0; }
  if (c.rev > 0) { c.rev--; up = false; dn = 1; st = -st; }
  if (c.fail) { up = false; c.rev = 0; if (Math.random() < .5) puff(c, '140,140,140', 50); } // smoking, no power
  physics(c, up, dn, st);
  if (c.fail && Math.abs(c.f) < .3 && step - c.failAt > 30) retire(c, 'engine');
}

function aiPit(c) { // follow the pit lane: brake to the limit, pull into our box, then rejoin
  const path = pit.path, bi = pit.boxPath[c.box];
  let best = c.pp, bd = Infinity;
  for (let k = Math.max(0, c.pp - 2); k < Math.min(path.length, c.pp + 15); k++) {
    const d = (path[k].x - c.x) ** 2 + (path[k].y - c.y) ** 2; if (d < bd) { bd = d; best = k; }
  }
  c.pp = best;
  if (best > pit.inIdx && bd > 50 * 50) { // missed the pit lane (wrong side of the pit wall): try again next lap
    c.pitting = false; c.lane = c.laneT = 0;
    return { tx: c.x + Math.cos(c.a) * 60, ty: c.y + Math.sin(c.a) * 60, vt: 11 };
  }
  // Drive in the fast lane (track side of the pit lane) so cars sitting in their boxes don't block it,
  // and drift across to the box side of the lane as we approach our box
  const lat = !c.served && best >= bi - 10 ? 10 : -Math.min(16, PIT_W / 2 - 9); // (a narrow lane: tucked in a little)
  const t = offset(path[Math.min(path.length - 1, best + 5)], pit.side * lat);
  let vt = best < pit.inIdx ? Math.min(6, Math.sqrt(pit.limit ** 2 + 2 * AI_DECEL * (pit.inIdx - best) * PIT_STEP))
         : best <= pit.outIdx ? (c.speeding || (isPl(c) && opts.limiter === 1 && !car.limiter) ? pit.limit + 1.6 : pit.limit) : 11; // (no limiter on: too fast)
  if (!c.served) { // (a teammate in our shared box, or just ahead for it: we wait behind, our turn next)
    const stack = (opts.dblStack ?? 1) ? cars.find(o => o !== c && o.box === c.box && !o.out && (o.service > 0 || (o.pitting && !o.served && o.pp > c.pp && o.pp <= bi + 1))) : null;
    vt = Math.min(vt, Math.sqrt(2 * AI_DECEL * Math.max(0, (stack ? bi - 4 : bi) - best) * PIT_STEP));
    if (stack && !c.stackSaid && best >= bi - 14) { c.stackSaid = true; chatter(`🔧 Double stack! ${c === car ? 'You wait' : c.name + ' waits'} behind ${stack === car ? 'you' : stack.name} at the shared box`, '#9cf'); if (c === car) radio('Double stack: wait behind your teammate.'); }
    if (!stack && best >= bi - 1 && c.inPit && Math.abs(c.f) < .6) { // (if we got pushed past our box, the crew comes to us)
      if (c.cfg) c.change = aiChange(c); c.swap = swapDue(c); c.service = c.serviceMax = c.owe && c.owe.kind === 'sg' ? 600 : Math.round(rnd(.85, 1.15) * PIT_TIME * ((c.crew || 1)) * CHG_T[chgOf(c)] + (endur ? (1 - (c.fuel ?? 1)) * 150 : 0) + (c.swap ? SWAP_T() : 0)); // (a driver change: a few seconds more) // crews aren't all equally quick (and refuelling takes a while); a stop-go: ten seconds, no work
      c.stopGo = !!(c.owe && c.owe.kind === 'sg'); botchStop(c); c.stackSaid = false; if (c === car && !coAI) pitGameStart();
      say(`🔧 ${c === car ? 'You pit' : c.name + ' pits'} from P${position(c)} (tyres ${Math.round(c.tyre * 100)}%)${(opts.crews ?? 1) ? ' · crew ' + crewStars(crewOf(c)) : ''}`, '#9cf'); talk(c === car ? 'youPit' : 'pit', { a: c.name, p: position(c) }, 1); pitReact(c); // (the other pit walls react)
    }
  }
  if (best >= path.length - 3) { servedPen(c); c.pitting = c.pitPlan = c.served = false; c.lane = c.laneT = pit.side * 30; c.hold = 60; if (c.cfg && racing() && Math.random() < .015 * ERRS[opts.errs].m) { const pk = penKind(opts.penLine ?? 1); if (pk) { c.lane = c.laneT = 0; penalise(c, pk[0], 'crossing the pit exit line', pk[1]); } } } // (now and then an AI driver cuts across the pit exit line)
  if ((opts.pitQueue ?? 1) && c.inPit) { // (pit lane traffic: queue behind the car ahead in our lane, rather than drive through it)
    const fx = Math.cos(c.a), fy = Math.sin(c.a);
    for (const o of cars) { if (o === c || o.service || o.out || !(o.pitting || o.inPit)) continue; const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx + dy * fy, dl = dy * fx - dx * fy; if (df > 8 && df < 40 && Math.abs(dl) < 12) vt = Math.min(vt, Math.max(0, o.f - .15)); }
  }
  return { tx: t.x, ty: t.y, vt };
}

// AI pit strategy. Each driver decides at the start how many stops to make: the fewest the tyres allow,
// or one more for fresher (faster) tyres. Stints are then split unevenly at random, so some drivers stop
// early (undercut), some go long, and the field spreads its stops over many laps. Replanned after every stop.
const TYRE_PER_LAP = .86;          // tyre lost per lap by the AI on a clean lap, x TYRE_LIFE (measured)
const PIT_BELOW = .4;               // nobody (AI) may pit with this much tyre left or more
const wearPerLap = c => TYRE_PER_LAP / tyreLife() * c.cfg.wearK * (cmpOn() ? cmpOf(c).wear : 1);
const maxStint = c => Math.max(2, Math.min(Math.floor(.95 / wearPerLap(c)), endur ? Math.floor(fuelLaps() * .9) : 99)); // laps to ~5% tyres (endurance: or as far as a tank goes)
const minStint = c => Math.min(maxStint(c), Math.ceil((1 - PIT_BELOW) / wearPerLap(c) + .15)); // laps to get under 40%
function planRace(c) {
  c.boxLap = Infinity;
  if (!wearOn()) return;
  const M = maxStint(c), need = Math.ceil(LAPS / M) - 1;
  const extra = LAPS >= 6 && LAPS >= (need + 2) * minStint(c) && Math.random() < .35; // about a third stop once more
  c.stopsLeft = need + (extra ? 1 : 0);
  if (opts.twoCmp && cmpOn() && LAPS >= 4 && !raceWet) c.stopsLeft = Math.max(1, c.stopsLeft); // (two compounds: at least one stop)
  planStint(c);
}
function planStint(c) { // lap at the end of which to box next
  const R = LAPS - c.laps, M = maxStint(c);
  c.stopsLeft = Math.max(c.stopsLeft, Math.ceil(R / M) - 1); // a damage stop may have used one up
  if (c.stopsLeft <= 0 || R < 3) { c.boxLap = Infinity; return; }
  const k = c.stopsLeft, even = R / (k + 1);
  const stint = clamp(Math.round(even * rnd(.6, 1.35)), Math.max(minStint(c), R - k * M), Math.min(M, R - 2));
  c.boxLap = c.laps + stint;
}
const wrongTyres = c => opts.cmps === 2 && ((!cmpOf(c).rain && wet > .35) || (cmpOf(c).rain && wet < .08)); // (slicks in the wet, rain tyres on a dry track)
const tyresAllowPit = c => !!c.owe || !wearOn() || c.tyre < PIT_BELOW || (endur && (c.fuel ?? 1) < 2.6 / fuelLaps()) || (opts.rainPit === 1 && wrongTyres(c)); // (running out of fuel beats the tyre rule; so do rain tyres, if allowed)

// Damage by corner (Rules > Damage): each hit lands on the corner it came from (front or rear, left or right). A damaged
// front turns in less, a damaged rear puts the power down worse, and a car with one side hurt pulls towards it (you steer
// against it). A big enough hit to one corner breaks the wheel (Broken wheels): the car limps back to the pits on three,
// in a shower of sparks, off the racing line.
const cornerOn = () => (opts.dmgCorner ?? 1) === 1, CORNERS = ['front-left', 'front-right', 'rear-left', 'rear-right'], CORNER_XY = [[12, -9], [12, 9], [-12, -9], [-12, 9]];
function cornerOf(c, hx, hy) { const ca = Math.cos(c.a), sa = Math.sin(c.a), fw = (hx - c.x) * ca + (hy - c.y) * sa, lt = (hy - c.y) * ca - (hx - c.x) * sa; return (fw >= 0 ? 0 : 2) + (lt >= 0 ? 1 : 0); }
const dmgSteer = c => cornerOn() && c.dmgC ? 1 - .35 * Math.max(c.dmgC[0], c.dmgC[1]) - .1 * c.dmg : 1 - .25 * c.dmg;
const dmgDrive = c => (cornerOn() && c.dmgC ? 1 - .3 * Math.max(c.dmgC[2], c.dmgC[3]) : 1) * (c.limp != null ? .5 : 1);
const dmgPull = c => !cornerOn() || !c.dmgC ? 0 : (c.dmgC[1] + .5 * c.dmgC[3]) - (c.dmgC[0] + .5 * c.dmgC[2]) + (c.limp != null ? (c.limp % 2 ? .6 : -.6) : 0); // (+: pulls right)
function addDamage(c, a, hx, hy) { // races only (and only if switched on); announced when a car first gets badly hurt (hx, hy: where the hit came from)
  if (!racing() || !opts.damage || (c === car && !opts.pdmg) || c.out || finished) return;
  const before = c.dmg; c.dmg = Math.min(1, c.dmg + a * DMG_MULT[opts.damage]); if (c === car) car.dmgTot = (car.dmgTot || 0) + c.dmg - before; /* (for the repair bill) */
  if (hx != null && cornerOn()) { // (the corner it hit)
    const k = cornerOf(c, hx, hy), g = a * DMG_MULT[opts.damage] * 1.6; c.dmgC = c.dmgC || [0, 0, 0, 0]; c.dmgC[k] = Math.min(1, c.dmgC[k] + g);
    if ((opts.limp ?? 1) && c.limp == null && c.dmgC[k] >= .55 && g >= .15 && c.dmg < 1) { // (the wheel's broken: limp back)
      c.limp = k; c.tyre = Math.min(c.tyre, .3); incident(c, `🛞 ${c === car ? 'Your' : c.name + "'s"} ${CORNERS[k]} wheel is broken!`); talk(c === car ? 'youPuncture' : 'puncture', { a: c.name }, 2);
      if (c === car) { flash = '🛞 BROKEN WHEEL — limp back to the pits!'; flashT = 240; radio('The wheel is broken. Bring it in slowly, stay off the racing line.'); } else c.pitPlan = true;
    }
  }
  if (c.dmg - before > .22) crowdGasp(c, Math.min(1, (c.dmg - before) * 2.5)); // (a big hit: the crowd gasps)
  if (c.dmg - before > .1) for (let k = 0; k < 3 + Math.round((c.dmg - before) * 12); k++) debris.push({ x: c.x + rnd(-14, 14), y: c.y + rnd(-14, 14), a: rnd(0, 7), w: rnd(2, 6), h: rnd(1.2, 3), col: Math.random() < .4 ? c.col : '#1d1e22', until: step + 60 * rnd(15, 30) }); // (bits of carbon left on the track)
  if (before < .3 && c.dmg >= .3 && c.dmg < 1) say(`🔧 ${c === car ? 'Your car is' : c.name + ' is'} damaged — losing speed`, '#f96');
  if (c.dmg >= 1) retire(c);
}

