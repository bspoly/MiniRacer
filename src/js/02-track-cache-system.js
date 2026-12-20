// ---- The track cache (Options > System > Performance): the last few tracks built this session are kept in memory (the
// track's picture, its surface map, its shape, the scenery, the pit lane, the corners...), so loading one again (back to
// the menu after a race, browsing the TRACKS tab, the same track in another light, the next round on a track you've just
// raced) takes no time at all. Keyed on everything that changes how a track is built: the track itself (and which way
// round, mirrored or not), the light it's painted in, and the settings loadTrack reads. The skid marks' layer starts clean.
let tCache = [], tCur = null; // ({ t: the track object, key, s: everything loadTrack built }, the latest first; tCur: the loaded track's entry)
const tcN = () => [0, 2, 4][opts.trackCache ?? 1] ?? 2;
const tcKey = rev => [rev ? 1 : 0, lookKey(lookWx ?? (opts.wx === WX_RANDOM ? 0 : opts.wx)), opts.classic | 0, opts.cnInvent ?? 1, opts.elev ?? 1, opts.elevCrest ?? 1, opts.kerbs ?? 1, opts.pitVar ?? 1, opts.puddles ?? 1, opts.friendAds ?? 1, (opts.friendAds ?? 1) ? (opts.pname || '') : ''].join('|');
function tcTrim() { tCache = tCache.slice(0, tcN()); if (!tCache.includes(tCur)) tCur = null; }
function tcSave(key) { // (the end of loadTrack: keep what was built)
  tCur = null;
  if (!tcN() || T.cid === '__test' || T.cid === '__rp') return;
  const s = { bumpy, W, H, P, N, ang, turn, street, corner, ro, seglen, trackLen, cum, safe, md, tc, mm, MS, lamps, pit, secIdx, kerbT, sausage, rubLine, rubOff, marbleDots, elev, grade, crest, elevRange, safeFlat,
    cnRuns, cnIdx, cnStraights, hills, stands, posts, SUNB, pud, PIT_W, tunnel, neonLights, bridge, spots, roofs, boards, rxT, rl: null, tp: { ...T } };
  const e = { t: T, key, s };
  tCache = [e, ...tCache.filter(x => !(x.t === T && x.key === key))]; tCur = e; tcTrim();
}
function tcLoad(key) { // (the start of loadTrack: built before, just as it would be now? then that, straight back)
  const e = tcN() ? tCache.find(x => x.t === T && x.key === key) : null; if (!e) return false;
  tCache = [e, ...tCache.filter(x => x !== e)];
  const s = e.s;
  for (const k of Object.keys(T)) if (!(k in s.tp)) delete T[k]; Object.assign(T, s.tp); // (the track's own facts, as they were: its label, its palette, its look...)
  ({ bumpy, W, H, P, N, ang, turn, street, corner, ro, seglen, trackLen, cum, safe, md, tc, mm, MS, lamps, pit, secIdx, kerbT, sausage, rubLine, rubOff, marbleDots, elev, grade, crest, elevRange, safeFlat,
    cnRuns, cnIdx, cnStraights, hills, stands, posts, SUNB, pud, PIT_W, tunnel, neonLights, bridge, spots, roofs, boards, rxT, rl } = s);
  skc = mk(W, H); sk = skc.getContext('2d'); // (no skid marks yet)
  ghost = null; ghostTime = Infinity; if (opts.ghOwn === 2) loadBestGhost();
  try { topLaps = JSON.parse(localStorage.getItem('miniRacerTop_' + T.label)) || []; } catch (er) { topLaps = []; }
  cam = { x: P[0].x, y: P[0].y }; wetMasks = null;
  try { setT(1, 0, 0, 1, 0, 0); ctx.drawImage(tc, 0, 0, 1, 1); } catch (er) {}
  tCur = e;
  return true;
}

// ---- Kerbs (Rules > Tracks > Kerbs): as well as the flat red-and-white kerbs, rumble strips (ridged: they shake the car
// and cost a little grip) on the fast corners and chicanes, and sausage kerbs (yellow humps) behind the apex of each
// chicane: cut across one and it throws the car sideways, and it can spin you or do some damage.
let kerbT = new Uint8Array(0), sausage = new Int8Array(0); // (each sample: 1 = a rumble strip; the side of a sausage kerb, if any)
function buildKerbs() {
  kerbT = new Uint8Array(N); sausage = new Int8Array(N);
  if ((opts.kerbs ?? 1) === 0) return;
  const R = rng(nameHash(T.label) + 7), gap = (a, b) => ((cum[b] - cum[a]) % trackLen + trackLen) % trackLen;
  cnRuns.forEach((r, k) => {
    const pv = cnRuns[k - 1], nx = cnRuns[k + 1], len = (r.b - r.a + N) % N;
    const slow = q => { let m = 99; for (let i = q.a, n = 0; n <= (q.b - q.a + N) % N; i = (i + 1) % N, n++) m = Math.min(m, safe[i]); return m < 6.5; };
    const pair = o => o && Math.sign(o.tot) !== Math.sign(r.tot) && Math.abs(o.tot) > .5 && Math.abs(r.tot) > .5 && gap(o === pv ? o.b : r.b, o === pv ? r.a : o.a) < 130 && slow(o) && slow(r);
    const chic = pair(pv) || pair(nx);
    r.kt = chic || (Math.abs(r.tot) < 1.2 ? R() < .4 : R() < .15) ? 1 : 0;
    for (let i = r.a, n = 0; n <= len; i = (i + 1) % N, n++) kerbT[i] = r.kt;
    if (chic && !street[r.a] && (opts.kerbs ?? 1) === 1) { const sd = Math.sign(r.tot) || 1, mid = (r.a + (len >> 1)) % N, span = Math.max(3, len >> 2); for (let d = -span; d <= span; d++) sausage[(mid + d + N) % N] = sd; } // (behind the apex, on the inside)
  });
}
function drawKerbExtras(v) { // on the track's image: ridges across the rumble strips, and the sausage kerbs
  if (!kerbT.length || opts.classic) return;
  const KI = TW / 2 - .5, KO = TW / 2 + 10, quad = (a, b, s, o0, o1) => { const p = offset(a, s * o0), q = offset(b, s * o0), r = offset(b, s * o1), t = offset(a, s * o1); v.beginPath(); v.moveTo(p.x, p.y); v.lineTo(q.x, q.y); v.lineTo(r.x, r.y); v.lineTo(t.x, t.y); v.closePath(); v.fill(); };
  for (let dd = 0; dd < trackLen; dd += 6) {
    const p = atDist(dd); if (kerbT[p.i] !== 1 || !corner[p.i] || (bridge && bridge.upper.has(p.i))) continue;
    const p2 = atDist(dd + 2.5);
    for (const sd of [-1, 1]) { const m = offset(p, sd * (KO - 3)); if (surf(m.x, m.y) === 0) continue; v.fillStyle = 'rgba(0,0,0,.3)'; quad(p, p2, sd, KI + 1, KO - 1); }
  }
  for (let dd = 0; dd < trackLen; dd += 15) {
    const p = atDist(dd), sd = sausage[p.i]; if (!sd || (bridge && bridge.upper.has(p.i))) continue;
    const p2 = atDist(dd + 11), m = offset(p, sd * (KO + 8)); if (surf(m.x, m.y) === 0 || surf(m.x, m.y) === 4) continue;
    v.fillStyle = 'rgba(0,0,0,.35)'; quad(p, p2, sd, KO + 3, KO + 17);
    v.fillStyle = '#f2c230'; quad(p, p2, sd, KO + 2, KO + 15);
    v.fillStyle = 'rgba(255,255,255,.4)'; quad(p, p2, sd, KO + 3, KO + 6);
  }
}
// Brake fade (Rules > Cars > Brakes): the brakes heat up with every stop from speed and cool in the air; past about 650°C
// they fade (up to 45% less braking) until they cool down again. Long, heavy braking zones and downhill ones are the worst.
// Bigger brake ducts (the setup) cool them faster, for a touch of top speed. On the speedometer: the brakes' temperature.
function brakeTick(c, dn, f) {
  if ((opts.brakeFade ?? 1) === 0) return;
  if (c.bt == null) c.bt = ambientT() + 60;
  const af = Math.abs(f), heat = dn > .05 && af > 1 ? dn * af * [0, 2.4, 3.2][opts.brakeFade ?? 1] : 0;
  c.bt += heat - (c.bt - ambientT() - 40) * (.0007 + .00045 * af) * (c.cool || 1);
  if (c === car && c.bt > 760 && !c.fadeSaid && racing()) { c.fadeSaid = true; radio('Your brakes are fading: brake earlier for a lap and let them cool.'); }
}
const fadeK = c => { const t = c.bt ?? 0; return (opts.brakeFade ?? 1) === 0 || t < 650 ? 1 : Math.max(.55, 1 - (t - 650) / 700); };
// ---- Driving aids (Options > Assists), for your car. Traction control: too much throttle at low speed (more so in the wet,
// on cold tyres, while turning) spins the rear wheels: TC cuts the power (High: no slide at all; Low: a little), and with it
// off the car slides and steps out. ABS: brake hard at speed (more so while turning, in the wet) and the fronts lock: ABS
// holds them just short of it; without it the car won't turn while they're locked, and the tyres flat-spot. The TC and ABS
// lights flash on the speedometer when they step in.
// ---- Engine modes (Rules > Cars > Engine; E, or RB on a gamepad): Save (a leaner mix: a little less power, 20% less fuel,
// easy on the engine), Race, and Push (qualifying mode: more power and top speed, 15% more fuel, and it wears the engine:
// c.engL, 1 new, 0 worn out). A tired engine loses power, and a worn-out one can let go. Yours has to last the weekend
// (qualifying and the race). The AI push to attack and defend, and save fuel when they need to.
const EM_N = ['SAVE', 'RACE', 'PUSH'], EM_ACC = [.975, 1, 1.02], EM_TOP = [.988, 1, 1.01], EM_F = [.8, 1, 1.15], EM_W = [.4, 1, 8];
const emOn = () => (opts.emodes ?? 1) === 1, emOf = c => emOn() ? c.emode ?? 1 : 1;
const engK = c => emOn() && (opts.engWear ?? 1) ? 1 - .06 * Math.max(0, .5 - (c.engL ?? 1)) / .5 : 1; // (a tired engine: up to 6% down on power)
const emAcc = c => emOn() ? EM_ACC[emOf(c)] * engK(c) : 1, emTop = c => emOn() ? EM_TOP[emOf(c)] * engK(c) : 1;
function engineTick(c, thr, f, S) { // (every frame: the engine wears with the throttle, most in Push)
  if (c === car && c.fail && !c.out && Math.abs(c.f) < .3 && step - c.failAt > 30) { retire(c, 'engine'); specTarget = car; specCam = 'tv'; tvNext = step + 200; caption = 'Your race is over'; return; } // (your engine let go: you've rolled to a stop)
  if (!emOn() || !(opts.engWear ?? 1) || !thr || S >= 2 || c.out || c.fail || (!racing() && mode !== 'quali')) return;
  c.engL = Math.max(0, (c.engL ?? 1) - thr * Math.abs(f) / 11 * EM_W[emOf(c)] * [0, 1.1e-5, 2.2e-5][opts.engWear ?? 1]);
  if (c === car) { if (weekend) weekend.engL = c.engL; if (c.engL < .3 && !c.engSaid) { c.engSaid = true; radio('The engine is getting tired. Turn it down to Race or Save.'); flash = '⚙ Engine wearing out'; flashT = 150; } }
  if (racing() && c.engL < .12 && Math.random() < (.12 - c.engL) * .006 * thr) { // (it lets go)
    if (c === car) { c.fail = true; c.failAt = step; if (gpEng()) gridPen('You', GP_ENG(), 'a new engine'); oilDrop(c); c.oilLeft = 4; say('💨 Your engine has let go!', '#f96'); flash = '💨 Engine failure — you are out'; flashT = 200; talk('engine', { a: 'you' }, 3); }
    else engineFailure(c);
  }
}
// Fuel (endurance): burnt with distance and throttle, so lifting and coasting into the braking zones saves some (Rules >
// Race weekend > Endurance > Fuel use); Save mode saves more.
const fuelUse = (c, thr) => ((opts.fuelThr ?? 1) ? (.45 + .55 * thr) / .86 : 1) * (emOn() ? EM_F[emOf(c)] : 1);
function liftNow(c) { // coming up to a braking zone: lift now and coast into it
  if (!rl && N) buildRacingLine(); if (!rl || c.inPit || c.pitting || Math.abs(c.f) < 6) return false;
  const f = Math.abs(c.f); let over = -9;
  for (let n = 0, j = c.idx, d = 0; n < 60 && d < 700; n++) { const v = rl.vt[j] * (1 - .12 * wet), can = Math.sqrt(v * v + 2 * RL_D * Math.max(0, d - f * 4)); over = Math.max(over, f - can); d += seglen[j]; j = (j + 1) % N; }
  return over > -1.4 && over < 0; // (a moment before you'd need to brake)
}
const endLapsLeft = c => { if (!endur) return LAPS - c.laps; if (endur.flag) return 1; const lt = (c === car ? lapTimes[lapTimes.length - 1] : c.lapHist && c.lapHist[c.lapHist.length - 1]) || 60; return Math.max(1, Math.ceil((endur.total - (step - GO) / 60) / lt) + 1); };
function fuelCall() { // endurance, each lap you complete: your engineer's fuel target (Rules > Race weekend > Endurance)
  if (!endur || !car || car.out || car.done) return;
  const used = (car.fuelLap0 ?? 1) - (car.fuel ?? 1); car.fuelLap0 = car.fuel; car.fuelTgt = null;
  if (!(used > 0)) { car.fuelBoxSaid = false; return; } // (a stop this lap: a fresh tank)
  car.fuelUsed = used;
  if (!(opts.fuelTarget ?? 1)) return;
  const left = endLapsLeft(car), fuel = car.fuel ?? 1;
  if (left * used > fuel && left * used * .86 <= fuel) { // (the flag is within reach on this tank, with some saving)
    car.fuelTgt = fuel / left;
    radio(`Fuel: save ${((used - car.fuelTgt) * 100).toFixed(1)} this lap. Lift and coast into the braking zones${emOn() && emOf(car) !== 0 ? ', and try Save mode' : ''}.`);
  } else if (left * used > fuel && !car.fuelBoxSaid) { car.fuelBoxSaid = true; radio('We cannot make the flag on this fuel. Push, and we stop.'); }
}
function wheelspin(c, thr, f, S, wk) { // x the drive; may kick the car sideways
  if (!isPl(c) || !thr || S >= 2 || f < .3 || f > 6.8) return 1;
  const cold = opts.tyreTemp !== 0 && c.tt != null && c.tt < cmpOf(c).lo - 10 ? 1.3 : 1, spin = thr * (1 - f / 6.8) * (.45 + Math.abs(c.steer)) * (1 + 1.4 * wet * wk) * cold;
  if (spin < .5) return 1;
  const tc = opts.tc ?? 2, k = Math.min(1, (spin - .5) * 2); c.tcOn = step;
  if (tc === 2) return 1 - .25 * k; // (the power cut: no slide)
  const kick = (tc === 1 ? .08 : .2) * k * Math.sign(c.steer || (Math.random() - .5)); c.a += kick * .12; c.spinL = kick; // (the rear steps out)
  if (tc === 0 && Math.random() < .5 * k) puff(c, smokeOf(c), 26);
  return 1 - (tc === 1 ? .15 : .3) * k;
}
function lockup(c, dn, f, S, wk) { // x the braking, and x the steering while the fronts are locked
  if (!isPl(c) || dn < .85 || f < 4 || S >= 2) return [1, 1];
  const lock = dn * f / 11 * (.55 + Math.abs(c.steer)) * (1 + 1.4 * wet * wk);
  if (lock < .55) return [1, 1];
  c.absOn = step;
  if ((opts.abs ?? 1) === 1) return [.96, 1]; // (ABS: a touch less bite, full steering)
  if (wearOn()) c.tyre = Math.max(0, c.tyre - .00015); if (Math.random() < .4) puff(c, smokeOf(c, '225,225,225'), 24); // (locked: a flat spot, and smoke)
  return [.88, .3];
}
// Auto-brake: brakes for the corners when you're coming in too fast for the racing line (When needed: only when you'd
// clearly miss it; Always: it does all the braking). Steering assist: steers you towards the racing line (Gentle: mostly
// when you near the edge of the track; Strong: all the time).
function assists(c, up, dn, st) {
  const ab = opts.autoBrake | 0, sa = opts.steerAssist | 0;
  if (!ab && !sa) return [up, dn, st];
  if (!rl && N) buildRacingLine();
  if (!rl || c.inPit || c.pitting || c.out || step < GO) return [up, dn, st];
  const f = Math.abs(c.f), wk = (1 - .12 * wet) * (ab === 2 ? .86 : .95);
  if (ab) { // (coming in too fast for anything in the next ~900px?)
    let over = 0;
    for (let n = 0, j = c.idx, d = 0; n < 70 && d < 900; n++) { const v = rl.vt[j] * wk, can = Math.sqrt(v * v + 2 * RL_D * Math.max(0, d - f * 4)); over = Math.max(over, f - can); d += seglen[j]; j = (j + 1) % N; }
    if (over > (ab === 2 ? 0 : .6)) { dn = Math.max(dn, ab === 2 ? clamp(over * 2, .5, 1) : 1); up = 0; c.abOn = step; }
  }
  if (sa) { // (a point on the racing line ahead, and the steering towards it)
    let j = c.idx; for (let d = 0, look = 90 + f * 10; d < look; ) { d += seglen[j]; j = (j + 1) % N; }
    const hd = Math.hypot(c.vx, c.vy) > 1 ? Math.atan2(c.vy, c.vx) : c.a; // (the way the car is actually going)
    const p = rl.pts[j], want = clamp(wrapA(Math.atan2(p.y - c.y, p.x - c.x) - hd) * 4, -1, 1), edge = Math.abs(lateral(c)) > TW / 2 - 18;
    const k = sa === 2 ? .85 : edge ? .6 : Math.abs(st) < .2 ? .15 : 0;
    st = st + (want - st) * k;
  }
  return [up, dn, st];
}
function kerbTick(c, f, onDeck, S) { // (physics: rumble strips shake; a sausage kerb kicks)
  if (!kerbT.length || onDeck || Math.abs(f) < 3 || c.idx == null || onJoker(c)) return 0;
  const i = c.idx; let dl = 0;
  if (kerbT[i] === 1 && S === 1) { dl += rnd(-1, 1) * .12 * Math.abs(f) / 11; if (c === car) { shake = Math.max(shake, 2.2); if (step % 5 === 0) rumble(.2, 70); } }
  const sd = sausage[i], lat = lateral(c);
  if (c.onSaus) c.onSaus--;
  else if (sd && sd * lat > TW / 2 + 8 && sd * lat < TW / 2 + 30) { // over a sausage kerb
    c.onSaus = 15; const k = Math.abs(f) / 11; dl -= sd * rnd(.6, 1.2) * k;
    if ((opts.kerbDmg ?? 1) && Math.abs(f) > 5) addDamage(c, .015 * k);
    if (c === car) { shake = Math.max(shake, 6); rumble(.7, 200); beep(80, .12, 'square', .06); if (!c.sausSaid) { c.sausSaid = true; flash = '🟨 Sausage kerb! Don\'t cut the chicane'; flashT = 120; } }
    else if (c.cfg && Math.abs(f) > 7 && Math.random() < .25) c.mis = { t: 'spin', n: 40, dir: -sd };
  }
  return dl;
}
// ---- Track evolution (Rules > Tracks): rubber goes down on the racing line as the cars lap (through qualifying and the
// race), so a green track is slippery at first and quicker later; rain washes it away. Marbles: the rubber worn off the
// tyres collects off the line in the corners: drive through them and there's less grip, and the tyres pick some up for a
// few seconds. Both show on the track: the line darkens, and the marbles are little black pellets.
let trk = { rub: .35, mar: 0 }, rubLine = null, rubOff = null, marbleDots = null;
const RUB_K = () => [0, 1, 3][opts.rubber ?? 1], MAR_K = () => [0, 1, 2.5][opts.marbles ?? 1];
function buildRubber() { // (with the track: where the racing line runs, and where marbles can collect)
  const sm = P.map((_, i) => { let s = 0; for (let k = -18; k <= 18; k++) s += turn[(i + k + N) % N]; return s / 37; });
  rubOff = sm.map(v => clamp(v * 55, -40, 40)); rubLine = P.map((p, i) => offset({ x: p.x, y: p.y, a: ang[i] }, rubOff[i]));
  const R = rng(nameHash(T.label) + 99), d = [];
  for (let i = 0; i < N; i += 2) {
    if (!corner[i]) continue;
    const side = rubOff[i] > 0 ? -1 : 1; // (off the line, on the side with more room)
    for (let k = 0; k < 3; k++) {
      const lat = rubOff[i] + side * (46 + R() * 20); if (Math.abs(lat) > TW / 2 - 6) continue;
      const p = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, lat); d.push(p.x + (R() - .5) * 12, p.y + (R() - .5) * 12, R());
    }
  }
  marbleDots = new Float32Array(d);
}
const inMarbles = c => MAR_K() && trk.mar > .03 && rubOff && c.idx != null && corner[c.idx] && Math.abs(lateral(c) - rubOff[c.idx]) > 44;
function trackGripK(c) { // x grip from the track: the rubber on the line, marbles off it, marbles on the tyres
  if (!rubOff || c.idx == null) return rx ? rxGrip(c) : 1;
  const off = Math.abs(lateral(c) - rubOff[c.idx]); let g = rx ? rxGrip(c) : 1; // (rallycross: the dirt, the snow)
  if (RUB_K()) g *= off < 45 ? .975 + .05 * trk.rub : .975 + .015 * trk.rub;
  if (inMarbles(c)) g *= 1 - .14 * Math.min(1, trk.mar * MAR_K());
  return g * (1 - .1 * (c.dirty || 0)) * (1 - .14 * (c.spk || 0)) * trackTGrip(); // (marbles or stones on the tyres; gravel on the track)
}
function trkLap() { // (every lap by any car lays a little rubber down, and wears a little off into marbles)
  if (RUB_K()) trk.rub = Math.min(1, trk.rub + .004 * RUB_K());
  if (MAR_K()) trk.mar = Math.min(1, trk.mar + .004);
}
function trkTick() {
  if (!rubOff || !cars.length) return;
  if (wet > .05) { trk.rub = Math.max(0, trk.rub - wet * .0004); trk.mar = Math.max(0, trk.mar - wet * .001); } // (the rain: rubber and marbles washed away)
  for (const c of cars) if (!c.gone && !c.out) c.dirty = inMarbles(c) && Math.abs(c.f) > 2 ? Math.min(1, (c.dirty || 0) + .03 * Math.min(1, trk.mar * MAR_K())) : (c.dirty || 0) * .985;
  if (car && racing() && !trk.told && car.dirty > .4) { trk.told = true; radio("You've picked up marbles off the line. Careful for a corner or two."); }
  if (car && racing() && step === GO + 200 && weekend.fc && opts.fcShow !== 0 && weekend.fc.weather !== 1) radio(weekend.fc.pct >= 50 ? `The forecast says ${weekend.fc.pct}% chance of rain. Keep an eye on the radar.` : `The forecast says a ${weekend.fc.pct}% chance of rain. Should stay dry.`);
  if (car && racing() && step === GO + 300 && RUB_K() && !trk.said) { trk.said = true; if (trk.rub < .15) radio("The track's green: not much grip yet. It'll come as the rubber goes down."); else if (trk.rub > .85) radio("The track's rubbered in: lots of grip on the racing line."); }
}
function drawTrackEvo(x0, y0, w0, h0) {
  if (opts.classic || !rubLine) return;
  const x1 = x0 + w0, y1 = y0 + h0;
  if (RUB_K() && trk.rub > .05) { // the rubber on the line: darker as it builds up
    ctx.strokeStyle = `rgba(0,0,0,${(.1 * trk.rub).toFixed(3)})`; ctx.lineWidth = 30; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); let on = false;
    for (let i = 0; i <= N; i++) { const p = rubLine[i % N], vis = p.x > x0 - 40 && p.x < x1 + 40 && p.y > y0 - 40 && p.y < y1 + 40; if (vis) { on ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); on = true; } else on = false; }
    ctx.stroke();
  }
  if (MAR_K() && trk.mar > .02 && marbleDots) { // marbles: little black pellets off the line
    const lim = Math.min(1, trk.mar * MAR_K()); ctx.fillStyle = 'rgba(18,18,20,.8)';
    for (let k = 0; k < marbleDots.length; k += 3) { if (marbleDots[k + 2] > lim) continue; const x = marbleDots[k], y = marbleDots[k + 1]; if (x < x0 || x > x1 || y < y0 || y > y1) continue; ctx.fillRect(x - 1.3, y - 1.3, 2.6, 2.6); }
  }
}
// ---- Hills (Rules > Tracks > Hills): uphill the cars slow down (and stop sooner), downhill they run faster and need longer
// to brake; over a crest they go light (less grip), in a dip (a compression) they're pressed down (more). The heights: the
// real circuits' own profiles, set heights round Monte Carlo and Suzuka, and elsewhere the ground's hills.
let elev = new Float32Array(0), grade = new Float32Array(0), crest = new Float32Array(0), elevRange = 0;
const EK = () => [0, 1, 1.8][opts.elev ?? 1]; // (how much the hills matter)
function buildElevation() {
  const e = new Float32Array(N), nw = T.wp.length;
  if (T.el) { const pr = T.el.match(/../g).map(s => parseInt(s, 36) / 5), M = pr.length; for (let i = 0; i < N; i++) { const f = ((P[i].wp + .5) / nw * M) % M, k = f | 0, t = f - k; e[i] = pr[k] * (1 - t) + pr[(k + 1) % M] * t; } }
  else if (T.elw) { const [sx, sy] = T.shift; for (let i = 0; i < N; i++) { const k = P[i].wp, A = T.wp[k], B = T.wp[(k + 1) % nw], dx = B[0] - A[0], dy = B[1] - A[1], t = ((P[i].x - sx - A[0]) * dx + (P[i].y - sy - A[1]) * dy) / Math.max(1, dx * dx + dy * dy); e[i] = T.elw[k % T.elw.length] + (T.elw[(k + 1) % T.elw.length] - T.elw[k % T.elw.length]) * clamp(t, 0, 1); } } // (between the waypoints' heights)
  else { const amp = hillsOf(T), h = hillField(); for (let i = 0; i < N; i++) e[i] = h.at(P[i].x, P[i].y) * 28 * amp; }
  const sm = a => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let k = -8; k <= 8; k++) { const q = 9 - Math.abs(k); s += a[(i + k + N) % N] * q; w += q; } o[i] = s / w; } return o; };
  elev = sm(sm(e)); const lo = Math.min(...elev); for (let i = 0; i < N; i++) elev[i] -= lo; elevRange = Math.max(...elev);
  grade = new Float32Array(N); crest = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = (i - 3 + N) % N, b = (i + 3) % N; let d = 0; for (let k = a; k !== b; k = (k + 1) % N) d += seglen[k]; grade[i] = clamp((elev[b] - elev[a]) / Math.max(1, d * .5), -.25, .25); } // (rise over run, in metres)
  grade = sm(grade);
  for (let i = 0; i < N; i++) { const a = (i - 6 + N) % N, b = (i + 6) % N; let d = 0; for (let k = a; k !== b; k = (k + 1) % N) d += seglen[k]; crest[i] = (grade[b] - grade[a]) / Math.max(1, d * .5); } // (how the slope changes: < 0 over a crest, > 0 in a dip; per metre)
  crest = sm(crest);
  safeFlat = safe.slice(); applyHillsToAI();
}
let safeFlat = null;
function applyHillsToAI() { // (the AI's corner speeds: a little slower over a crest, a little quicker in a dip)
  if (!safeFlat) return; const k = EK() && opts.elevCrest !== 0 ? EK() : 0;
  for (let i = 0; i < N; i++) { const v = Math.min(safeFlat[i], 11) * 6.1; safe[i] = safeFlat[i] * Math.sqrt(clamp(1 + .3 * k * v * v * crest[i] / 9.81, .75, 1.15)); }
}
const gripHill = (c, f) => { const k = EK(); if (!k || opts.elevCrest === 0 || !crest.length) return 1; const v = Math.abs(f) * 6.1; return clamp(1 + .3 * k * v * v * crest[c.idx] / 9.81, .6, 1.2); }; // (x grip: light over a crest)
// ---- Corner names: every corner on every track has a number (counted from the start line) and a name: the real ones at
// the real circuits (placed from OpenStreetMap), the famous ones at Monte Carlo, Suzuka and Jeddah, and made-up ones
// elsewhere (Options > HUD: or just numbers). Shown as you arrive at each corner; the commentators use them too.
let cnRuns = [], cnIdx = new Int16Array(0), cnStraights = []; // (the corners in lap order: { a, b, t, n }; each sample's corner; named straights)
const CN_WORDS = {
  trees: ['Oak', 'Birch', 'Fern', 'Willow', 'Beech', "Keeper's", 'Mill', 'Warren', 'Heron', 'Old Barn', 'Bluebell', 'Kestrel', 'Badger', 'Hollow', 'Lodge'],
  city: ['Station', 'Market', 'Cathedral', 'Arcade', 'Bank', 'Plaza', 'Museum', 'Tram', 'Library', 'Opera', 'Clocktower', 'Canal', 'Docklands', 'Theatre', 'Viaduct'],
  desert: ['Mirage', 'Dune', 'Oasis', 'Canyon', 'Mesa', 'Scorpion', 'Sandstorm', 'Caravan', 'Cactus', 'Falcon', 'Sunset', 'Nomad', 'Camel', 'Dust Devil', 'Sphinx'],
  coast: ['Lighthouse', 'Cliff', 'Gull', 'Beacon', 'Anchor', 'Pier', 'Cove', "Smugglers'", 'Coastguard', 'Harbour', 'Seal', 'Driftwood', 'Tide', 'Rockpool', "Mariner's"],
  autumn: ['Maple', 'Acorn', 'Chestnut', 'Squirrel', 'Bonfire', 'Harvest', 'Copper', 'Owl', 'Hazel', 'Fox', 'Toadstool', 'Conker', 'Pumpkin', 'Rowan', 'Misty'],
  vineyard: ["Vintner's", 'Cellar', 'Château', 'Terrace', 'Olive', 'Barrel', 'Vine', 'Press', 'Cork', 'Grape', 'Sommelier', 'Cypress', 'Villa', 'Chapel', 'Vendange'],
  hoops: ['Loop', 'Spiral', 'Twist', 'Swirl', 'Bounce', 'Zigzag', 'Flip', 'Wobble', 'Zoom', 'Whirl', 'Boing', 'Jelly', 'Doodle', 'Squiggle', 'Hoopla'],
  neon: ['Neon', 'Skyline', 'Casino', 'Marina', 'Tower', 'Midnight', 'Boulevard', 'Laser', 'Penthouse', 'Jackpot', 'Glitter', 'Moonlight', 'Rooftop', 'Afterglow', 'Nightclub'],
};
function buildCornerNames() {
  const fwd = (i, j) => ((cum[j] - cum[i]) % trackLen + trackLen) % trackLen; // (along the lap from i to j)
  let runs = []; cnIdx = new Int16Array(N).fill(-1); cnStraights = [];
  let i0 = 0; while (i0 < N && corner[i0]) i0++; // (start counting on a straight, so a corner never wraps round the loop's end)
  if (i0 >= N) { cnRuns = []; return; }
  for (let k = 1; k <= N; k++) {
    const i = (i0 + k) % N;
    if (corner[i] && !corner[(i - 1 + N) % N]) runs.push({ a: i, b: i });
    else if (corner[i] && runs.length) runs[runs.length - 1].b = i;
  }
  runs.sort((p, q) => cum[p.a] - cum[q.a]); // (turn 1 is the first after the start line)
  for (const r of runs) { r.len = fwd(r.a, r.b); r.tot = 0; for (let i = r.a; i !== r.b; i = (i + 1) % N) r.tot += wrapA(ang[(i + 1) % N] - ang[i]); r.n = null; }
  // the track's names: the closest pairs first, one name to a corner (another close by joins it: "Eau Rouge – Raidillon");
  // a name with no corner near it belongs to a straight
  const STRAIGHT = /Straight|Hill$|Drop$|^The (Stem|Bridge|Diagonal|Tunnel)$|^Top Bar$|^Beau Rivage$|^Massenet$/;
  const named = (T.cn || []).map(([w, n]) => ({ i: P.findIndex(p => p.wp === w), n })).filter(o => o.i >= 0 && (!STRAIGHT.test(o.n) || !cnStraights.push(o)));
  const dist = (o, r) => { const f = fwd(r.a, o.i); return f <= r.len ? 0 : Math.min(f - r.len, fwd(o.i, r.a)); };
  const RR = Math.max(320, trackLen / T.wp.length * 1.1), pairs = [], took = new Set();
  for (const o of named) for (const r of runs) { const d = dist(o, r); if (d <= RR) pairs.push({ d, o, r }); }
  pairs.sort((p, q) => p.d - q.d);
  for (const { o, r } of pairs) if (!took.has(o) && !r.n) { r.n = o.n; r.ni = o.i; took.add(o); }
  for (const o of named) {
    if (took.has(o)) continue;
    const p = pairs.find(q => q.o === o);
    if (!p) { cnStraights.push(o); continue; }
    const r = p.r; if (r.n !== o.n && !r.n.includes(o.n)) r.n = fwd(o.i, r.ni) < trackLen / 2 ? o.n + ' – ' + r.n : r.n + ' – ' + o.n;
  }
  // an unnamed corner right next to a named one (the rest of the esses, or of a chicane) takes its name
  for (let pass = 0; pass < 2; pass++) runs.forEach((r, k) => {
    if (r.n || Math.abs(r.tot) < .2) return;
    const a = runs[k - 1], b = runs[k + 1], ga = a && a.n ? fwd(a.b, r.a) : Infinity, gb = b && b.n ? fwd(r.b, b.a) : Infinity;
    if (Math.min(ga, gb) < 200) r.n = ga <= gb ? a.n : b.n;
  });
  runs = runs.filter(r => r.n || Math.abs(r.tot) >= .2); // (a slight kink with no name isn't counted as a corner)
  if ((!T.cn || T.cnFill) && !T.cnNum && (opts.cnInvent ?? 1)) { // made-up names (tracks with no real ones): the scenery's words, and the kind of corner
    const R = rng(nameHash(T.name) + 77), words = [...(CN_WORDS[T.scenery] || CN_WORDS.trees)], used = new Set(runs.map(r => r.n));
    const cx = []; runs.forEach((r, k) => { if (k && fwd(runs[k - 1].b, r.a) < 110) cx[cx.length - 1].push(r); else cx.push([r]); }); // (corners close together: one complex)
    for (const g of cx) {
      if (g.some(r => r.n)) continue;
      const tot = Math.abs(g.reduce((s, r) => s + r.tot, 0)), turns = g.length > 1 && g.some((r, k) => k && Math.sign(r.tot) !== Math.sign(g[k - 1].tot)), len = fwd(g[0].a, g[g.length - 1].b);
      const kind = turns ? (len < 260 ? 'Chicane' : 'Esses') : tot > 2.5 ? 'Hairpin' : tot > 1.3 ? (R() < .5 ? 'Corner' : 'Bend') : (R() < .5 ? 'Curve' : 'Kink');
      let w; do w = words.splice((R() * words.length) | 0, 1)[0]; while (w && used.has(w + ' ' + kind));
      if (!w) continue;
      used.add(w + ' ' + kind);
      const nm = (R() < .12 && kind !== 'Hairpin' ? 'The ' : '') + w + ' ' + kind;
      for (const r of g) r.n = nm;
    }
  }
  runs.forEach((r, k) => { r.t = k + 1; for (let i = r.a; i !== r.b; i = (i + 1) % N) cnIdx[i] = k; cnIdx[r.b] = k; });
  cnRuns = runs;
}
function cornerAhead(c, far = 330) { // the corner c is in, or the next one within far px: { r, d }
  if (!cnRuns.length || !c || c.idx == null) return null;
  for (let d = 0, j = c.idx; d < far; j = (j + 1) % N) { const k = cnIdx[j]; if (k >= 0) return { r: cnRuns[k], d }; d += seglen[j]; }
  return null;
}
const cnName = r => r.n || 'Turn ' + r.t;
function cornerPhrase(c) { // for the commentary: "into Druids", "at Stowe", "out of the Parabolica", "on the Hangar Straight" (or nothing)
  if (!cnRuns.length || opts.cnTalk === 0 || !c) return '';
  const the = n => /^Parabolica/.test(n) ? 'the ' + n : n.replace(/^The /, 'the ');
  const ah = cornerAhead(c, 240); if (ah) return (ah.d ? 'into ' : 'at ') + the(cnName(ah.r));
  for (let d = 0, j = c.idx; d < 180; ) { j = (j - 1 + N) % N; d += seglen[j]; const k = cnIdx[j]; if (k >= 0) return 'out of ' + the(cnName(cnRuns[k])); }
  let best = null, bd = 700; for (const s of cnStraights) { const d = Math.abs(cum[s.i] - cum[c.idx]), dd = Math.min(d, trackLen - d); if (dd < bd) { bd = dd; best = s; } }
  const sn = best && best.n;
  return !sn ? '' : sn === 'The Tunnel' ? 'in the Tunnel' : /^The /.test(sn) ? 'on the ' + sn.slice(4) : /Straight$/.test(sn) ? 'on the ' + sn : /Hill$|Drop$|Rivage$|Bar$/.test(sn) ? 'on ' + sn : 'at ' + sn;
}
let cnShow = null; // (the corner on screen: { r, at, out })
function drawCornerTag(c, spec) { // bottom centre: the corner you're arriving at
  if (!(opts.cnShow ?? 1) || !c || c.out || c.done || introOn() || T.arena) { cnShow = null; return; }
  const ah = cornerAhead(c), now = performance.now();
  if (ah && (!cnShow || cnShow.r !== ah.r)) cnShow = { r: ah.r, at: now, out: 0 };
  else if (!ah && cnShow && !cnShow.out) cnShow.out = now;
  if (!cnShow) return;
  const a = Math.min(1, .05 + (now - cnShow.at) / 200) * (cnShow.out ? Math.max(0, 1 - (now - cnShow.out) / 700) : 1);
  if (a <= 0) { cnShow = null; return; }
  const r = cnShow.r, st = opts.cnStyle ?? 2, name = st === 1 || !r.n ? null : r.n, num = st === 0 && r.n ? null : 'T' + r.t;
  const y = touchDriving() ? touchLayout().top - 46 : spec ? VH - 104 : VH - 48, cx = VW / 2 + (spec ? 0 : 40);
  ctx.globalAlpha = a; ctx.font = F(17, true);
  const tw = name ? ctx.measureText(name).width : 0, w = tw + (num ? 44 : 0) + 28;
  panel(cx - w / 2, y, w, 34, 17);
  let x = cx - w / 2 + 14;
  if (num) { ctx.fillStyle = ACC; ctx.beginPath(); ctx.roundRect(x, y + 7, 36, 20, 10); ctx.fill(); txt(num, x + 18, y + 22, F(12, true), '#1a1a1a', 'center'); x += 44; }
  if (name) txt(name, x, y + 23, F(17, true), '#fff');
  ctx.globalAlpha = 1;
}
