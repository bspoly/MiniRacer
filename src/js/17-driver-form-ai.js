// ---- Driver form (Rules > AI drivers): in a championship each driver's form (-1 cold to +1 hot) moves with their results:
// beating what their pace says they should (their rank in the field) lifts it, a crash or a poor finish drains it, and it
// fades back a little every round. Hot drivers are a touch quicker and make fewer mistakes; cold ones the opposite.
const formOf = name => season && season.form && season.form[name] ? season.form[name].v : 0;
const formK = name => 1 + [0, .004, .01][opts.form ?? 1] * formOf(name);
const formErr = name => (opts.form ?? 1) ? 1 - .3 * formOf(name) : 1;
const FORM_HOT = .6, formTag = name => (opts.form ?? 1) && (opts.formShow ?? 1) ? (formOf(name) > FORM_HOT ? '🔥' : formOf(name) < -FORM_HOT ? '🧊' : '') : '';
function formUpdate(order) {
  const F = season.form || (season.form = {}), n = order.length, pace = season.drivers && season.drivers.pace || {}, ranks = Object.keys(pace).sort((a, b) => pace[b] - pace[a]);
  order.forEach((c, i) => {
    const f = F[c.name] || (F[c.name] = { v: 0, res: [] }), dnf = c.out && !c.elim, past = f.res.filter(r => r !== 'DNF');
    const exp = c.name === 'You' || ranks.indexOf(c.name) < 0 ? (past.length ? past.reduce((s, r) => s + r, 0) / past.length - 1 : (n - 1) / 2) : ranks.indexOf(c.name) * (n - 1) / Math.max(1, ranks.length - 1); // (where they "should" finish)
    const got = dnf ? n : i, surprise = clamp((exp - got) / Math.max(4, n / 2.5), -1, 1);
    const absK = clamp(((n - 1) / 2 - got) / Math.max(1, (n - 1) / 2), -1, 1); // (how high up they finished: 1 a win, -1 last)
    f.v = +clamp(f.v * .65 + .2 * surprise + .25 * absK + (dnf ? -.25 : i === 0 ? .15 : i < 3 ? .1 : i >= n * .7 ? -.08 : 0), -1, 1).toFixed(3); // (and a win or a podium is always good news)
    f.res = [...f.res, dnf ? 'DNF' : i + 1].slice(-5);
  });
}
function formNews() { // before the start: the hottest and the coldest driver in the race
  if (!season || !season.form || !(opts.form ?? 1) || !(opts.formShow ?? 1) || !racing()) return;
  const here = cars.filter(c => season.form[c.name]).map(c => [c, season.form[c.name]]), last = f => f.res.slice(-3).map(r => r === 'DNF' ? 'DNF' : 'P' + r).join(', ');
  const hot = here.filter(([, f]) => f.v > FORM_HOT).sort((a, b) => b[1].v - a[1].v)[0], cold = here.filter(([, f]) => f.v < -FORM_HOT).sort((a, b) => a[1].v - b[1].v)[0];
  if (hot) say(`🔥 ${hot[0] === car ? 'You are' : hot[0].name + ' is'} on a hot streak (${last(hot[1])})`, '#ffb347');
  if (cold) say(`🧊 ${cold[0] === car ? 'You are' : cold[0].name + ' is'} in a slump (${last(cold[1])})`, '#9cd8ff');
}
function awardPoints() { // finishing order (then running order for anyone still out) scores F1 points
  season.awarded = true;
  const order = result(), sp = {}; // (a sprint this weekend: 8-7-6-5-4-3-2-1 for its top 8)
  (weekend.sprintRes || []).forEach((r, i) => { if (i < 8 && !r.out) sp[r.name] = 8 - i; });
  (weekend.r1Res || []).forEach((r, i) => { if (!r.out) sp[r.name] = (sp[r.name] || 0) + ptsFor(i, weekend.r1Res.length); }); // (two races: race 1's points go in with race 2's)
  season.last = order.map((c, i) => ({ name: c.name, col: c.col, cls: c.cls | 0, pts: c.out && !c.elim ? 0 : classesOn() ? ptsFor(clsPos(c, order) - 1, order.filter(o => (o.cls | 0) === (c.cls | 0)).length) : ptsFor(i, order.length), sp: sp[c.name] || 0 })); // (classes: points for the place in your class) // no points for a wreck (being eliminated still scores)
  if (rxOn()) rxPoints(order); // (rallycross: the final counts double; the full event's own points, for everyone, every heat)
  for (let i = 1; i < order.length; i++) if (order[i].dhWith === order[i - 1]) { const a = season.last[i - 1], b = season.last[i]; a.pts = b.pts = (a.pts + b.pts) / 2; } // (a dead heat: the two places' points, split)
  if ((opts.flPoint ?? 0) && raceFast && raceFast.name) { const i = order.findIndex(c => c.name === raceFast.name), r = season.last[i]; if (r && !(order[i].out && !order[i].elim) && (opts.flPoint === 2 || i < 10)) { r.fl = 1; r.pts += 1; } } // (the fastest lap: a bonus point)
  for (const r of season.last) { season.pts[r.name] = (season.pts[r.name] || 0) + r.pts + r.sp; season.cols[r.name] = r.col; }
  { const F = season.fin || (season.fin = {}); order.forEach((c, i) => { (F[c.name] || (F[c.name] = []))[season.round] = c.out && !c.elim ? 0 : i + 1; }); } // (every finish, for the tie-breakers)
  if (season.career && career) careerBills(); // (the repair bill, and the budget cap)
  if (gpEng() && season.mode === 'race') season.engL = car && car.fail ? 1 : weekend.engL ?? 1; // (your engine, on to the next round: a new one after a failure)
  season.gpq = (season.gpq || []).filter(p => p.r > season.round); // (this round's grid penalties: done with)
  (season.hist || (season.hist = []))[season.round] = { t: T.name + (T.rev ? ' Rev' : ''), w: order[0] ? order[0].name : '?', me: car ? order.indexOf(car) + 1 : 0 }; // (round by round)
  formUpdate(order); // (hot and cold streaks)
  if (season.teams && opts.teamChamp !== 0) { season.tpts = season.tpts || {}; for (const r of season.last) { const t = season.teams.find(t => t.d.includes(r.name)); if (t) season.tpts[t.n] = (season.tpts[t.n] || 0) + r.pts + r.sp; } } // (the teams' table: both drivers' points)
  if (order[0] === car) season.youWon = (season.youWon || 0) + 1; // (rounds you've won, for 'Total domination')
  if (season.round === season.tracks.length - 1) {
    season.over = true; celebrate(); if (car && season.pts.You) pbSet('pts', season.pts.You); // (a personal best?)
    const tbl = champTable(season), mineCls = clsOf('You'), champ = rxFull() && season.rx && season.rx.cls ? season.rx.cls[0] : classesOn() ? (tbl.find(t => clsOf(t[0]) === mineCls) || tbl[0])[0] : tbl[0][0]; // (a full rallycross event: whoever won the final)
    if (classesOn()) { const other = tbl.find(t => clsOf(t[0]) !== mineCls); if (other) say(`🏆 ${CLS_N[clsOf(other[0])]} champion: ${other[0]}`, '#ffd84a'); }
    if (champ === 'You') { stats.champs++; unlock('champ'); addXp(300, 'Champion!'); firstTime('champ'); hofTitle(season.career ? 'Career title' : 'Championship', season.career ? `${SERIES[career.tier].n} · season ${career.seasonN}` : `${season.tracks.length} rounds`); if (season.tracks.length >= 3 && season.youWon === season.tracks.length) unlock('sweep'); saveStats(); }
    say(`🏆 ${champ === 'You' ? 'You are' : champ + ' is'} the champion!`, '#ffd84a'); news(champ === 'You' ? `${meName()} is the champion!` : `${champ} crowned champion`, season.career ? SERIES[career.tier].n : `${season.tracks.length} rounds`);
    talk(champ === 'You' ? 'youChampion' : 'champion', { a: champ }, 4);
    if (season.tpts) { const tc = Object.entries(season.tpts).sort((a, b) => b[1] - a[1])[0], mine = season.teams.find(t => t.d.includes('You')); if (tc) { say(`🏆 The teams' champions: ${tc[0]}!`, '#ffd84a'); news(`${tc[0]} win the teams' title`); if (mine && mine.n === tc[0]) { unlock('teamChamp'); hofTitle("Teams' title", tc[0]); saveStats(); } } }
    if (!season.chal) seasonEndPaddock(); // (Rookie of the Year, the transfer window)
  }
  season.grudges = {}; // grudges carry over to the next round: what's left of them, or half the worst they got
  for (const c of ais) {
    const g = {};
    for (const k in c.gpeak) { const v = Math.max(c.grudge[k] || 0, c.gpeak[k] * .55); if (v > .2) g[k] = Math.round(v * 100) / 100; }
    if (Object.keys(g).length) season.grudges[c.name] = g;
  }
  if (season.career && career) careerAward(order);
  saveSeason(); // (points in: resuming goes on to the next round; a finished season is cleared)
  reelGrab(); // (its best moments, into the season's highlights reel)
}

// ---- Game state ----
// ---- Rolling start: from the grid, a whole formation lap behind the pace car, two by two, everyone held in their slot
// (no overtaking); the pace car peels off into the pit lane at the end of it, the leader holds the pace, and the green
// flag drops as the leader nears the line. Standing start: the five red lights.
const FORM_BACK = 0, FORM_V = 6.5, GREEN_D = 380;
let rolling = null, pace = null, rollStart = false; // rolling: { lead } until the green flag; pace: the pace car { s, f, x, y, a, pit, pp }
const alongOf = c => { const i = c.idx, p = P[i]; return cum[i] + (c.x - p.x) * Math.cos(ang[i]) + (c.y - p.y) * Math.sin(ang[i]); }; // (how far round the lap, to the px)
function formLimit(c) { // the formation: hold your slot, measured from the leader (the leader: from the pace car)
  if (c.out || c.done) return Infinity;
  const L = rolling.lead, back = (s, t) => { let d = s - t; if (d < -trackLen / 2) d += trackLen; if (d > trackLen / 2) d -= trackLen; return d; };
  if (c === L) { const tgt = pace && !pace.pit ? back(pace.s, alongOf(c)) : null; return tgt == null ? FORM_V : clamp(pace.f + (tgt - 130) * .05, 0, 7); }
  // (each car keeps its distance to the one in the slot in front, like a real formation, so a slowing leader doesn't
  // concertina the pack; a little looser than the grid, so side-by-side pairs don't swap round the corners)
  // (the car physically just ahead, whoever it is: following a fixed slot could deadlock if two cars swap in a corner)
  const me = alongOf(c); let a = null, gap = Infinity;
  for (const o of cars) { if (o === c || o.out || o.gone) continue; const g = back(alongOf(o), me); if (g > 0 && g < gap) { gap = g; a = o; } }
  if (!a) return FORM_V; // (somehow at the front: carry on at formation speed)
  const want = 40;
  let v = Math.abs(a.f) + (gap - want) * (gap < want ? .1 : .05);
  if (gap < 18) v = Math.min(v, Math.abs(a.f) * .8); // (never draw level with the car you're lined up behind)
  const inLine = Math.abs(lateral(a) - lateral(c)) < 26; // (a slow car beside you, in the other lane, isn't in your way: crawl on rather than stop the whole queue)
  return clamp(v, inLine ? 0 : 1.6, 8.5);
}
function paceTick() { // the pace car: leads the formation, then off down the pit lane
  if (!pace || pace.gone) return;
  if (!pace.pit) {
    let vt = FORM_V; const p0 = atDist(pace.s);
    for (let d = 0, k = p0.i; d < 200; d += seglen[k], k = (k + 1) % N) vt = Math.min(vt, safe[k] * .8 + d * .01);
    pace.f += clamp(vt - pace.f, -.2, .1); pace.s += pace.f;
    const q = atDist(pace.s); Object.assign(pace, q);
    const toEntry = (cum[pit.entry] - pace.s + trackLen) % trackLen;
    if (toEntry < pace.f + 1) { pace.pit = true; pace.pp = 0; }
  } else { // down the pit lane (it's done its job: nobody follows)
    pace.pp += pace.f / PIT_STEP; const k = Math.floor(pace.pp), p = pit.path[k], q = pit.path[k + 1];
    if (!q) { pace.gone = true; return; }
    const t = pace.pp - k; pace.x = p.x + (q.x - p.x) * t; pace.y = p.y + (q.y - p.y) * t; pace.a = Math.atan2(q.y - p.y, q.x - p.x);
  }
}
function rollingTick() { // until the green flag
  if (!rolling) return;
  paceTick();
  const toLine = (trackLen - alongOf(rolling.lead) % trackLen) % trackLen;
  if (toLine > trackLen / 2) rolling.far = true; // (round the lap: past halfway)
  if ((rolling.far && toLine < GREEN_D) || step > 60 * 150) { // green! (with a failsafe, in case the pack gets stuck)
    GO = step; const re = rolling.restart;
    if (re) passT = [];
    if (rolling.restart) for (const c of cars) { if (!c.out && !c.done) c.cross--; c.cp = freshCp(); c.maxS = c.cross * N + c.idx; c.sec = -1; c.lapStep = 0; } // (a restart: the laps before stand)
    else for (const c of cars) { c.cross = 0; c.cp = freshCp(); c.maxS = c.idx; c.sec = -1; c.lapStep = 0; } // (the formation lap didn't count: lap 1 starts at the line)
    for (const c of ais) { c.spreadAt = step + rnd(360, 720); c.reactAt = 0; }
    rolling = null;
  }
}
// ---- Endurance: a race against the clock (10-60 minutes), from daylight through sunset into the night. Fuel: a tank
// lasts a stint, a little longer than the tyres (so the AI's stops still never come with 40%+ tyres left), a full tank
// is a touch slower, and running dry leaves you limping. When the time's up, the leader's lap is the last one.
let endur = null; // { total: seconds, flag: time's up }
const tyreLife = () => TYRE_LIFE[opts.wear || 1] * (endur ? 3 : 1); // (laps until the tyres are ~30%: much longer stints in an endurance race)
const fuelLaps = () => tyreLife() * 1.15;                           // (laps a full tank lasts)
const clockTxt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lapLabel = n => endur ? (endur.flag ? `LAP ${n} · FINAL LAP` : `LAP ${n} · ⏱ ${clockTxt(Math.max(0, endur.total - Math.max(0, step - GO) / 60))}`) : `LAP ${Math.min(n, LAPS)}/${LAPS}`;
function endurTick() {
  if (!endur || endur.flag || step <= GO || finished) return;
  if ((step - GO) / 60 >= endur.total) { // time's up: the leader's lap is the last
    endur.flag = true; const lead = standings()[0]; LAPS = lead.laps + 1; finalSaid = true;
    for (const c of ais) c.boxLap = Infinity;
    say('⏱ Time is up! Last lap', '#ffd84a'); talk(lead === car ? 'youFinal' : 'final', { a: lead.name }, 3);
  }
}
let GO = 180, LAPS = 3; const LANE = TW / 2 - 18; // (LAPS: this race's length: the Laps setting, or a sprint's) // GO: the frame the lights go out (a random moment after the 5th light, each race)
let bestSec = [Infinity, Infinity, Infinity]; // fastest time anyone has done in each sector this session (purple)
let camA = 0, viewTf = [1, 0, 0, 1, 0, 0]; // rotating camera: current view angle; the world->screen transform last drawn
const toScreen = (x, y) => [viewTf[0] * x + viewTf[2] * y + viewTf[4], viewTf[1] * x + viewTf[3] * y + viewTf[5]];
function worldAt(x, y) { // screen -> world (for clicks), whatever the rotation
  const [a, b, c, d, e, f] = viewTf, det = a * d - b * c;
  return [(d * (x - e) - c * (y - f)) / det, (-b * (x - e) + a * (y - f)) / det];
}
let lapDel = []; // (your laps deleted for track limits, by lap)
let AI = [], car, ais = [], cars = [], cam, zm = .85, rec, lapTimes, step, hits, finished, finishers, parts = [], confetti = [];
let shake = 0, flash = '', flashT = 0, ghost = null, ghostTime = Infinity, raceFast, passT = [];
const drops = Array.from({ length: 170 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: rnd(.6, 1.2) }));

// ---- The learner (Options > Time trial): a ghost that learns your line. It takes your quickest run through each of the lap's
// 20 mini-sectors from all your clean laps this session and stitches them into one lap, then drives it a little slower than
// that to start with and a little quicker with every lap you do, until it's just ahead of the best lap you've got in you.
const LM = 20, LEARN_COLS = ['#ff9f43', '#4ad8ff', '#7be37b', '#ff6fb5'];
let learn = null; // { key: the track, laps: [{ f: frames, cut: the frame each mini-sector starts, t }], lv: 0-1 learnt, frames, t, ideal }
const learnOn = () => (opts.ttLearn ?? 1) === 1 && mode === 'trial' && !hsOn() && !testDay;
const learnShown = () => learnOn() && !!learn && !!learn.frames && learn.key === T.label;
const learnCol = () => LEARN_COLS[opts.ttLearnCol | 0] || LEARN_COLS[0];
function learnLap(fr) { // (a lap done in time trial: fr, its frames, if it was a clean one)
  if (!learnOn()) return;
  if (!learn || learn.key !== T.label) learn = { key: T.label, laps: [], lv: 0 };
  learn.lv = Math.min(1, learn.lv + [.1, .18, .3][opts.ttLearnRate ?? 1]); // (every lap you do, it learns a bit more)
  if (fr && fr.length > 120) {
    const near = (i0, x, y) => { let bi = i0, bd = Infinity; for (let d = -30; d <= 30; d++) { const j = (i0 + d + N) % N, q = (P[j].x - x) ** 2 + (P[j].y - y) ** 2; if (q < bd) { bd = q; bi = j; } } return bi; };
    let i0 = nearestIdx(fr[0][0], fr[0][1]), u = i0 > N / 2 ? i0 - N : i0, k = 1; const cut = [0];
    for (let i = 1; i < fr.length && k < LM; i++) { const j = near(i0, fr[i][0], fr[i][1]); let d = j - i0; if (d < -N / 2) d += N; if (d > N / 2) d -= N; u += d; i0 = j; while (k < LM && u >= k * N / LM) cut[k++] = i; }
    if (k === LM) { cut[LM] = fr.length; learn.laps.push({ f: fr, cut, t: fr.length }); learn.laps.sort((a, b) => a.t - b.t); learn.laps.length = Math.min(learn.laps.length, 10); }
  }
  if (learn.laps.length) learnBuild();
}
function learnBuild() {
  const L = learn, out = [];
  for (let k = 0; k < LM; k++) {
    let best = L.laps[0]; for (const l of L.laps) if (l.cut[k + 1] - l.cut[k] < best.cut[k + 1] - best.cut[k]) best = l;
    const s = best.f.slice(best.cut[k], best.cut[k + 1]), prev = out[out.length - 1]; if (!s.length) continue;
    const dx = prev ? prev[0] - s[0][0] : 0, dy = prev ? prev[1] - s[0][1] : 0, da = prev ? wrapA(prev[2] - s[0][2]) : 0, E = Math.min(24, s.length);
    s.forEach((f, i) => { const w = i < E ? 1 - (i + 1) / (E + 1) : 0; out.push([f[0] + dx * w, f[1] + dy * w, f[2] + da * w]); }); // (eased in from where the last piece ended: no two laps take quite the same line)
  }
  const f = 1.03 - .036 * L.lv, n1 = Math.max(2, Math.round(out.length * f)); // (3% slower to start with; fully learnt, 0.6% quicker than your best bits)
  L.frames = Array.from({ length: n1 }, (_, j) => { const s = j * (out.length - 1) / (n1 - 1), a = out[s | 0], b = out[Math.min(out.length - 1, (s | 0) + 1)], t = s % 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + wrapA(b[2] - a[2]) * t]; });
  L.t = n1 / 60; L.ideal = out.length / 60;
}
function newCar(i, side, col, name, at) { // at: an exact spot (a grid slot) instead of sample i
  const a = at ? at.a : ang[i];
  return { x: at ? at.x : P[i].x - Math.sin(a) * side, y: at ? at.y : P[i].y + Math.cos(a) * side, a, vx: 0, vy: 0, idx: i, steer: 0, f: 0, s: 0,
           brake: false, col, name, cp: freshCp(), level: 0, tow: 0, out: false, gone: false, fail: false, mis: null, attack: 0, unlapping: false, laps: 0,
           cross: 0, lapStep: 0, done: false, stuck: 0, rev: 0,
           best: Infinity, split: [], bestSplit: null, bestLt: Infinity, posHist: [], // (lap bests, and your splits for the live delta)
           sec: -1, secStart: 0, secT: [null, null, null], secCol: ['', '', ''], prevT: [null, null, null], prevCol: ['', '', ''],
           bestSec: [Infinity, Infinity, Infinity], // sector times: this lap, last lap, and personal bests
           lane: 0, laneT: 0, hold: 0, wob: 0, maxS: i, gap: 0, finishStep: 0,
           tyre: 1, lapTyre: 1, perLap: 0, stops: 0, service: 0, inPit: false, dmg: 0, cmp: 1, tt: null, used: [], // tyres (wear, compound, temperature), pit stops, damage
           pitPlan: false, pitting: false, served: false, pp: 0, box: 0 };      // AI pit route state
}
// ---- Car setup (the Garage, or the pause menu): rear wing, gearing, brake bias and suspension, five steps each, kept for
// each track. Each is a trade: more wing grips and turns in harder but is slower on the straights; short gears pull
// harder but top out sooner; brake bias to the rear turns the car in on the brakes (and can snap it round), to the front
// it's stable but runs wide (the middle stops shortest); stiff springs sharpen it up, but bumps and kerbs kick it about.
const SETUP = [
  { id: 'wing', n: 'Rear wing', v: ['Lowest', 'Low', 'Middle', 'High', 'Highest'], desc: 'More wing: more grip and a sharper turn-in, but slower on the straights.' },
  { id: 'gear', n: 'Gearing', v: ['Shortest', 'Short', 'Middle', 'Long', 'Longest'], desc: 'Short gears: quicker acceleration, but a lower top speed. Long gears: the reverse.' },
  { id: 'bias', n: 'Brake bias', v: ['Front ++', 'Front', 'Middle', 'Rear', 'Rear ++'], desc: 'To the rear: the car turns in on the brakes (and can snap round). To the front: stable, but it runs wide. The middle stops shortest.' },
  { id: 'susp', n: 'Suspension', v: ['Softest', 'Soft', 'Middle', 'Stiff', 'Stiffest'], desc: 'Stiff: a sharper car that turns in quicker, but bumps and kerbs kick it about. Soft: the reverse.' },
  { id: 'ducts', n: 'Brake ducts', v: ['Smallest', 'Small', 'Middle', 'Big', 'Biggest'], desc: 'Bigger ducts cool the brakes faster (less brake fade), but cost a touch of top speed.' },
  { id: 'press', n: 'Tyre pressures', v: ['19 psi', '20 psi', '21 psi', '22 psi', '23 psi'], desc: 'Set cold: they rise as the tyres heat up, and grip best at about 27 psi hot (▲ or ▼ by the tyre temperature when they are out). A hot day or a hot track: start them lower; a cold or wet one: higher.' },
];
const SETUP_PRESETS = [['Balanced', { wing: 0, gear: 0, bias: 0, susp: 0, ducts: 0, press: 0 }], ['Street circuit', { wing: 2, gear: -1, bias: 1, susp: -1, ducts: 1, press: 0 }], ['High speed', { wing: -2, gear: 2, bias: 0, susp: 1, ducts: -1, press: 0 }], ['Wet', { wing: 2, gear: 0, bias: -1, susp: -2, ducts: -1, press: 2 }]];
const setupKey = () => mode !== 'menu' && T && !T.gen ? T.name : mode === 'menu' && !RANDOM_TRACK() && !GEN_TRACK() ? menuTrackName() : '*'; // (the track it's for: '*' is every track)
const setupOf = (k = setupKey()) => ({ wing: 0, gear: 0, bias: 0, susp: 0, ducts: 0, press: 0, ...((opts.setups || {})['*'] || {}), ...((opts.setups || {})[k] || {}) });
const setupName = () => { const s = setupOf(); return (SETUP_PRESETS.find(p => SETUP.every(q => p[1][q.id] === s[q.id])) || ['Custom'])[0]; };
function setupSet(v) { if (!pfCheck(v)) return; opts.setups = { ...(opts.setups || {}), [setupKey()]: { ...setupOf(), ...v } }; saveOpts(); if (car && (mode === 'trial' || mode === 'quali' || (mode === 'race' && step < GO))) { carPerf(car); car.p0 = myP0(); } } // (before the start, or in practice: straight away)
function setupPreset(d) { const k = SETUP_PRESETS.findIndex(p => p[0] === setupName()); setupSet(SETUP_PRESETS[k < 0 ? 0 : cyc(k, d, SETUP_PRESETS.length)][1]); }
const setupFx = s => ({ cool: 1 + .25 * (s.ducts || 0), top: 1 - .012 * s.wing + .012 * s.gear - .003 * (s.ducts || 0), acc: 1 - .03 * s.gear, grip: 1 + .03 * s.wing, steer: 1 + .02 * s.wing + .012 * s.susp, brake: 1 - .025 * Math.abs(s.bias), rot: .005 * s.bias, bump: 1 + .3 * s.susp });
const setupLate = () => (mode === 'race' && step >= GO && racing() ? ' (This race has started: it applies from the next one.)' : '') + (pfOn() ? ((opts.parcFerme ?? 1) === 1 ? ' 🔒 Parc fermé: locked until after the race (the brake bias and tyre pressures excepted).' : ' 🔒 Parc fermé: a change on the grid costs a drive-through (the brake bias and tyre pressures excepted).') : '');
defOpts('setup', 'Car setup', 'Setup for this track', [
  ...SETUP.map(q => ({ label: q.n, val: () => q.v[setupOf()[q.id] + 2], set: d => setupSet({ [q.id]: clamp(setupOf()[q.id] + d, -2, 2) }), desc: () => q.desc + setupLate() })),
  { label: 'Preset', val: setupName, set: setupPreset, desc: () => 'Balanced; Street circuit (grip for the tight corners); High speed (for the straights); Wet.' + setupLate() },
  { label: 'Starting tyres', val: () => cmpOn() ? START_CMP[opts.startCmp | 0] : 'One tyre', set: d => { if (cmpOn()) opts.startCmp = cyc(opts.startCmp | 0, d, opts.cmps === 1 ? 4 : 6); }, desc: () => 'The tyres you start the race on (Engineer picks: the best for the race and the weather). At a pit stop, T picks the next set.' + setupLate() },
]);
GROWS.push( // the Garage: the setup for the track picked on the RACE tab
  ...SETUP.map((q, i) => ({ group: i ? null : () => `SETUP · ${setupKey() === '*' ? 'EVERY TRACK' : setupKey().toUpperCase()}`, label: q.n, val: () => q.v[setupOf()[q.id] + 2], ch: d => setupSet({ [q.id]: clamp(setupOf()[q.id] + d, -2, 2) }) })),
  { label: 'Preset', val: setupName, ch: setupPreset },
  { label: 'Use on every track', val: () => '▶', ch: () => { opts.setups = { '*': setupOf() }; toasts.push({ t: '🔧  Setup copied', sub: 'Every track now uses this setup', at: performance.now() }); } });
defOpts('rules', 'Cars', 'Brakes', [
  { id: 'brakeFade', label: 'Brake fade', vals: ['Off', 'On', 'Heavy'], def: 1, pre: { Arcade: 0 }, desc: 'The brakes heat up with every hard stop and fade when they get too hot (orange, then red on the speedometer; the discs glow on the car), until they cool. Bigger brake ducts in the setup cool them faster.' },
]);
defOpts('rules', 'Cars', 'Push to pass', [
  { id: 'p2p', label: 'Push to pass', vals: ['Off', 'Mild (+5%)', 'Normal (+8%)', 'Strong (+12%)'], def: 0, pre: { Arcade: 2 }, desc: 'Extra power for as long as it is on (B, or X on a gamepad; again to save the rest), from an allowance for the race. The AI use theirs to attack and defend.' },
  { id: 'p2pTime', label: 'Allowance', vals: ['20 seconds', '40 seconds', '60 seconds', '100 seconds'], def: 2, en: () => opts.p2p > 0, desc: 'How many seconds of push to pass each car has for the race.' },
  { id: 'p2pLap1', label: 'On the first lap', vals: ['Not allowed', 'Allowed'], def: 0, en: () => opts.p2p > 0, desc: 'Whether it can be used from the start, or only from lap 2 (never under yellows or the safety car).' },
  { id: 'p2pAI', label: 'The AI use it', vals: OFFON, def: 1, en: () => opts.p2p > 0, desc: 'The AI drivers use theirs to attack a car just ahead on a straight, and to defend.' },
]);
defOpts('rules', 'Cars', 'Setups', [
  { id: 'setupOn', label: 'Car setups', vals: ['Off: everyone balanced', 'On'], def: 1, desc: 'Off: your setup is ignored and every car runs the balanced setup.' },
]);
// Classes (Rules > Race weekend): two classes racing together: GT3 and the slower GT4 cars (less power, less grip).
// Each class has its own positions and points (a championship crowns a champion in each); GT4s are shown the blue flag
// when a GT3 catches them; the GT4s start at the back of the grid. Which drivers are GT4: the slower ones (a share of the
// field you choose); your class: your choice.
const CLS_N = ['GT3', 'GT4']; // (their colours: PAL.cls)
const classesOn = () => (opts.classes ?? 0) === 1 && (mode === 'race' || mode === 'spectate' || mode === 'quali');
function clsOf(name) {
  if (!classesOn() || !weekend) return 0;
  const m = season ? (season.cls || (season.cls = {})) : (weekend.cls || (weekend.cls = {}));
  if (!Object.keys(m).length) { const ai = weekend.lineup.slice().sort((a, b) => weekend.pace[a] - weekend.pace[b]), k = Math.round(ai.length * [1 / 3, 1 / 2, 2 / 3][opts.gt4N ?? 0]); ai.forEach((n, i) => m[n] = i < k ? 1 : 0); m.You = opts.myClass | 0; }
  return m[name] | 0;
}
const clsPos = (c, list) => list.filter(o => (o.cls | 0) === (c.cls | 0)).indexOf(c) + 1; // (position in its class)
function carPerf(c) { // this car's performance for the race: its model's Balance of Performance, a career's series and upgrades, your setup
  const b = MODELS[c.liv && c.liv.model || 0].bop, cs = (season && season.career || testDay) && career;
  c.bop = null; c.brk = 1; c.steerK = 1; c.wearK = 1; c.rot = 0; c.bumpK = 1; c.cool = 1; c.bt = null;
  if (c === car) {
    const p = cs ? careerPerf() : { top: 1, acc: 1, grip: 1, brake: 1, steer: 1, wear: 1 }, s = setupFx(opts.setupOn === 0 ? { wing: 0, gear: 0, bias: 0, susp: 0 } : setupOf());
    c.bop = { top: b.top * p.top * s.top, acc: b.acc * p.acc * s.acc, grip: b.grip * p.grip * s.grip };
    c.brk = p.brake * s.brake; c.steerK = p.steer * s.steer; c.wearK = p.wear; c.rot = s.rot; c.bumpK = s.bump; c.cool = s.cool;
  } else if (cs) { const k = SERIES[career.tier].k; c.bop = { top: b.top * k, acc: b.acc * k, grip: b.grip }; }
  if (c.cls) { const k = c.bop || b; c.bop = { top: k.top * .9, acc: k.acc * .88, grip: k.grip * .95 }; } // (a GT4: less power, less grip)
}
function reset() {
  iv = null; xpRace = { total: 0, items: [] }; // (this session's XP)
  radioReset(); if (opts.touchSteer === 2) calibrateTilt();
  if (!wetMasks && !opts.classic && (opts.weather === 1 || opts.wx === WX_RANDOM || wxForce)) buildWetMasks(); // (rain possible: ready now, not mid-race)
  aiQ = mode !== 'spectate' && DIFF[opts.diff].target ? aiCalib()[DIFF[opts.diff].qi] : 1; // (Hard / Expert: this track's setting)
  const race = mode === 'race', spec = mode === 'spectate';
  const nAI = race ? opts.rivals : spec ? opts.field : 0, phase = racing() ? weekend.phase : 'gp';
  lightsAt = 0; introT = racing() && opts.tvIntro !== 0 && !(opts.start === 1 && (mode === 'race' || mode === 'spectate')) && !chal ? INTRO : 0; tvPop = null; // (the TV intro: before a standing start)
  lightsAt = introT; GO = introT + 150 + Math.round(rnd(12, 120)); // 5 lights by frame 150, then out after 0.2-2s: no way to time it
  const roll = opts.start === 1 && (mode === 'race' || mode === 'spectate'); rolling = null; pace = null;
  if (roll) GO = 1e9; // (the green flag decides when: see rollingTick)
  LAPS = phase === 'sprint' ? sprintLaps() : phase === 'race2' ? Math.max(1, Math.round(opts.laps * [1, 2 / 3, .5][opts.r2Len ?? 0])) : opts.laps;
  if (rxOn()) LAPS = rxLapsNow(); // (rallycross: the heats, a semi-final a lap longer, the final two)
  endur = phase === 'gp' && opts.format === 3 && (mode === 'race' || mode === 'spectate') ? { total: ENDUR_MIN[opts.endIdx ?? 2] * 60, flag: false } : null;
  if (endur) LAPS = Math.ceil(endur.total / (refLap(true) * 1.04)) + 1; // (a guess for the pit strategy; the clock decides)
  elim = phase === 'elim' ? { n0: 0, next: 1 } : null;
  bestSec = [Infinity, Infinity, Infinity];
  AI = weekend.lineup.slice(0, nAI).map((name, i) => { const pe = persona(name); return { name, col: nameCol(name), pe,
    skill: weekend.pace[name] * formK(name), off: (i % 2 ? 1 : -1) * (8 + (i * 13) % 30), // (their form: a touch either way)
    box: (i + (race ? 1 : 0)) % pit.boxes.length, wearK: rnd(.85, 1.15) * (pe.wear || 1),  // own pit box, and how hard this driver is on its tyres
    agg: AGGR[opts.aggr].f(clamp(pe.agg + rnd(-.1, .1), 0, 1)), err: pe.err * rnd(.85, 1.15) * formErr(name) }; }); // their personality, give or take a bit today (and their form)
  // Grid order: qualifying result if there was one, otherwise random (spectate) or quickest first with you mid-grid (race)
  const entries = spec ? AI.sort(() => Math.random() - .5) : [...AI].sort((a, b) => b.skill - a.skill);
  if (!spec) entries.splice(race ? (chal && chal.def.gridPos != null ? (chal.def.gridPos < 0 ? entries.length : Math.min(chal.def.gridPos, entries.length)) : Math.ceil(nAI / 2)) : 0, 0, { name: 'You' }); // (a challenge may say where you start)
  if (grid && racing()) entries.sort((a, b) => grid.indexOf(a.name) - grid.indexOf(b.name));
  const gpList = phase === 'gp' && racing() ? applyGridPens(entries) : []; // (grid penalties from the last round)
  if (phase === 'sprint') { const k = Math.min(8, entries.length); entries.splice(0, k, ...entries.slice(0, k).reverse()); } // sprint: the top 8 start in reverse
  if (classesOn()) { const g3 = entries.filter(e => !clsOf(e.name)), g4 = entries.filter(e => clsOf(e.name)); entries.splice(0, entries.length, ...g3, ...g4); } // (classes: the GT4s behind the GT3s)
  if (phase === 'race2' && weekend.r1Res) { const o = weekend.r1Res.map(r => r.name); entries.sort((a, b) => o.indexOf(a.name) - o.indexOf(b.name)); const k = Math.min([6, 8, 10, 99][opts.revN ?? 1], entries.length); entries.splice(0, k, ...entries.slice(0, k).reverse()); } // race 2: race 1's top finishers, reversed
  if (chaosOn() && (opts.chaosRev ?? 1) && !grid) entries.reverse(); // (chaos: the quickest at the back)
  if (rxOn()) rxGrid(entries); // (rallycross: the final's grid in points order)
  cars = []; ais = []; car = null;
  entries.forEach((e, k) => { // two-by-two staggered grid
    const g = rxOn() && !roll ? rxSlot(k, entries.length) : gridSlot(k, entries.length, roll ? FORM_BACK : 0), i = g.i, side = g.lat != null ? g.lat : entries.length > 1 ? (k & 1 ? 30 : -30) : 0; // (rallycross: side by side, in rows)
    if (e.name === 'You') { cars.push(car = newCar(i, side, myCol(), 'You', g)); car.liv = myLivery(); car.box = 0; } // (your box: the first one)
    else {
      const c = newCar(i, side, e.col, e.name, g); c.liv = aiLivery(e.name, e.col); // (their own livery, and their number)
      c.cfg = e; c.lane = c.laneT = c.gridLane = side; c.spreadAt = GO + rnd(360, 720); c.box = e.box; ais.push(c); cars.push(c); fitTyres(c, pickCmp(c, true)); planRace(c);
      c.reactAt = roll ? 0 : GO + Math.round(rnd(8, 30) * (e.pe.react || 1)); // everyone reacts to the lights a little differently (0.13-0.5s)
      c.launch = null; if (!roll && racing()) aiStart(c); // (now and then a bad start)
      c.grudge = {}; c.gpeak = {}; c.mad = null; // grudges (see blame): held from earlier rounds of a championship too
      const old = season && season.grudges && season.grudges[e.name];
      if (old) for (const k in old) c.grudge[k] = c.gpeak[k] = old[k];
    }
  });
  rollStart = roll;
  for (const c of cars) c.cls = clsOf(c.name);
  for (const c of cars) carPerf(c);
  if (weekend.teams) for (const c of cars) { c.team = teamOfName(c.name); if (c.team >= 0) c.box = c.team % pit.boxes.length; } // (teammates share a pit box)
  if (endur) { giveCoDrivers(); if (coopOn() && (opts.coopStart | 0) === 1) car.drv = 1; } // (endurance: a co-driver in every car; co-op: who starts)
  if (car) fitTyres(car, opts.startCmp > 0 && cmpList().includes(opts.startCmp - 1) ? opts.startCmp - 1 : pickCmp(car, true)); // (your tyres: your pick, or the engineer's)
  if (roll) { // the formation: everyone's slot, the leader, and the pace car just ahead of them
    cars.forEach((c, k) => c.slot = k); rolling = { lead: cars[0], bySlot: [...cars] };
    const s = alongOf(cars[0]) + 150; pace = { s, f: 0, ...atDist(s) };
  }
  grudgeTick();
  if (elim) elim.n0 = cars.length;
  const lead = car || cars[0];
  cam = { x: lead.x, y: lead.y }; zm = .9 * (opts.camZoom ?? 1);
  if (car) { car.posHist = [position(car)]; car.lastPos = car.posHist[0]; } // your grid slot, for the results chart
  for (const c of cars) { c.lapHist = []; c.posLaps = [position(c)]; } chartsOpen = false; // (the charts: everyone's laps and places)
  specTarget = cars[0]; specCam = 'tv'; tvNext = 0; caption = ''; tvEvent = null;
  rec = []; lapTimes = []; lapDel = []; finishers = []; cere = null; cereDone = false; uc = null; passT = []; step = 0; statsDone = false; hits = 0; finished = false; parts = []; confetti = []; flashT = 0;
  raceFast = { t: Infinity, name: '' };
  fireworks = []; fwUntil = 0; debris = []; highlights = []; sand = []; radar = null; haz = null; hazNext = 0; stormInit(); windRoll(); mistInit(); blow = []; pudSaid = false; for (const p of pud) p.w = clamp((wet - .45) / .55, 0, 1) * .8;
  feed = []; lastOrder = []; passLog = new Map(); finalSaid = false; toGoSaid = 0; paNext = 0; chantNext = 0; oils = []; spill = []; spillHot = []; spillSaid = -1e9; pfin = null; wconf = []; aiRadioAt = trainSaid = jamSaid = -1e9; yellows = []; tape = []; wetLog = []; sc = null; fcy = null; lateX = 0; redFlag = null; chatterAt = -1e9; recov = []; walkers = [];
  ccReset(); pwReset(); chaosReset(); rxReset(); if (net && net.role === 'host') netHostReset(); // (an online race: friends into their cars) // (the commentators' stats; the pit wall radio: a new race)
  if (season) say(`Round ${season.round + 1}/${season.tracks.length}: ${T.label}`, '#ffd84a');
  if (opts.wx === WX_RANDOM || RANDOM_TRACK()) say(`${T.label} · ${WEATHER[opts.weather]}`, '#9cf'); // announce what the dice rolled
  if (windS > .55 && racing()) { const h = -Math.cos(windA - ang[0]); say(`💨 A strong wind today: ${h > .5 ? 'a headwind' : h < -.5 ? 'a tailwind' : 'a crosswind'} down the main straight`, '#9cf'); }
  if (mode === 'race' && (opts.pitVar ?? 1)) say(`🚧 Pit lane: ${spdTxt(pit.limit)} limit${PIT_W < 60 ? ', a narrow lane (single file)' : ''}`, '#9cf');
  if (seasonsOn() && racing()) { const d = curDay(), s = seasonOf(d); say(`${SEASON_IC[s]} ${SEASONS[s]} · ${dayTxt(d)}${weekend.tod ? ' · ' + weekend.tod : ''} · ${Math.round(ambientT())}° in the air`, '#cfe7c4'); }
  else if (weekend.tod && racing()) say(`🕒 ${weekend.tod}`, '#cfe7c4'); // (the time of day it rolled)
  const tm = car && mateOf(car); if (tm && racing()) say(`🤝 Your teammate: ${tm.name} (${weekend.teams[car.team].n})`, '#9cf');
  const rv = rivalCar(); if (rv && racing() && mode === 'race') { const q = season && !season.round && !season.h2h ? RIVAL_Q.first : RIVAL_Q.pre; say(`💬 Your rival ${rv.name}: "${q[(Math.random() * q.length) | 0]}"`, '#ff9f5a'); }
  const feud = ais.filter(c => c.mad).sort((p, q) => q.grudge[q.mad] - p.grudge[p.mad])[0]; // a grudge from an earlier round
  if (feud) say(`😠 ${feud.name} hasn't forgiven ${feud.mad === 'You' ? 'you' : feud.mad} for last time`, '#ff7a5a');
  formNews(); // (who's hot, who's not)
  if (car) { car.engL = weekend && weekend.engL != null ? weekend.engL : 1; car.emode = 1; } // (your engine: what's left of it this weekend)
  for (const c of cars) { c.p0 = c === car ? myP0() : aiP0(); c.crew = CREW_T[crewOf(c) - 1]; } // (the tyre pressures; the pit crews)
  memStart(); // (who remembers you)
  for (const p of gpList) say(`⬇ Grid penalty: ${p.name === 'You' ? 'you' : p.name}, ${p.n} places back (${p.why})`, '#ff9f43'); // (last: still up when the lights go out)
  const gpAfter = phase === 'gp' && racing() && weekend.sprintRes; // (the Grand Prix, after this weekend's sprint)
  if (phase === 'sprint') say('🔄 Sprint race: the top 8 start in reverse order', '#9cf');
  else if (phase === 'race2') say(`🔄 Race 2: ${(opts.revN ?? 1) === 3 ? 'the whole grid' : 'the top ' + [6, 8, 10][opts.revN ?? 1]} in reverse order`, '#9cf');
  else if (phase === 'elim') say('❌ Elimination: the last cars across the line each lap are out', '#ff8a8a');
  else if (gpAfter) say('🏁 The Grand Prix: back to the qualifying grid', '#9cf');
  if (racing()) { hush(); speak([line('intro', { t: T.name + (T.rev ? ' Reverse' : '') }), // (just the name: never a generated track's seed) season ? `Round ${season.round + 1} of ${season.tracks.length}.` : '',
    phase === 'sprint' ? 'Sprint race, with a reversed grid.' : phase === 'elim' ? 'Elimination race! The last cars across the line each lap are out.' : gpAfter ? 'Now for the Grand Prix.' : '',
    WX_LINES[opts.weather], ccPre(),
    feud ? `${feud.name} hasn't forgiven ${feud.mad === 'You' ? 'you' : feud.mad} for last time.` : ''].filter(Boolean).join(' '), 2); }
  const paRoom = (GO - step) / 60; // (the announcer welcomes the crowd if there's time before the lights: the TV intro, a rolling start; and the grid, with more time)
  if (racing() && cars.length && paRoom > 6) paSay([opts.weather === 2 || opts.weather === 3 ? 'evening' : 'welcome', ...(paRoom > 11 ? ['grid'] : [])], { t: T.name, n: cars.length, a: paName(cars[0]) }, 2);
  else if (mode === 'quali') paSay('pitOpen', {}, 2);
  sk.clearRect(0, 0, W, H);
  initWeather();
  if (chal) { chal.st = {}; chal.res = null; if (chal.def.setup) chal.def.setup(chal.st); } // (a challenge: from the top)
  betStart(); // (spectating: call the podium first)
  if (mode === 'quali' && car && opts.qPits !== 0) { // qualifying: from your pit box, with an out-lap first
    const k = pit.boxPath[car.box], b = pit.boxes[car.box], q = pit.path[Math.min(pit.path.length - 1, k + 2)];
    Object.assign(car, { x: b.x, y: b.y, a: Math.atan2(q.y - b.y, q.x - b.x), vx: 0, vy: 0, f: 0, auto: true, pitting: true, served: true, pp: k, outLap: true });
    car.idx = nearestIdx(car.x, car.y); car.maxS = car.idx; cam = { x: car.x, y: car.y };
  }
}

// Changeable weather (Weather: Random, races only). Nothing is announced in advance: each race secretly rolls
// 0-3 changes at random points in the race, each one starting or stopping the rain. Rain builds up over a few
// seconds and the track gets slippery with it; once it stops, the track takes a while to dry out.
let rainOn = false, rainNow = 0, wet = 0, wxPlan = [], raceWet = false; // (raceWet: it rained in this race) // raining?, rain shown (0-1), track wetness (0-1), change points
function initWeather() {
  rainOn = opts.weather === 1 || !!(wxForce && wxForce.rain); rainNow = wet = rainOn ? 1 : 0; wxPlan = []; raceWet = rainOn;
  cloud = CLOUD_K() ? rnd(0, .5) * Math.min(1, CLOUD_K()) : 0; cloudAt = 0; trackTSaid = 0; trackT = trackTTarget(); // (the track: warm in the sun, cool under cloud)
  shower = null; wz = new Array(Math.max(1, Math.ceil(trackLen / ZONE))).fill(wet); zk = new Array(wz.length).fill(0); // (showers: the track's wet zones)
  if ((opts.wx !== WX_RANDOM && !(wxForce && wxForce.chg)) || !racing()) return;
  if (weekend && weekend.fc && weekend.phase !== 'sprint') { wxPlan = [...weekend.fc.plan]; return; } // (the race the forecast was for)
  const r = Math.random() ** (1 / rainK()), n = r < .4 ? 0 : r < .75 ? 1 : r < .93 ? 2 : 3; // (wetter in spring and autumn)
  for (let k = 0; k < n; k++) { // fractions of the race distance, kept apart so a shower lasts a while
    let f, tries = 0;
    do f = rnd(.08, .92); while (wxPlan.some(g => Math.abs(g - f) < .15) && ++tries < 20);
    wxPlan.push(f);
  }
  wxPlan.sort((a, b) => a - b);
}
function weatherTick() {
  if (wxPlan.length && step > GO) {
    const lead = standings()[0], quarters = lead.cp[2] ? 3 : lead.cp[1] ? 2 : lead.cp[0] ? 1 : 0; // checkpoints passed this lap
    if (!lead.done && (lead.laps + quarters / 4) / LAPS >= wxPlan[0]) {                                 // leader's share of the race done
      wxPlan.shift(); rainOn = !rainOn;
      if (showers()) showerTick(); // (the shower: here now)
      let at = null; if (rainOn && shower && showers()) { let bi = 0, bd = 1e9; for (let i = 0; i < N; i += 4) { const d = Math.hypot(P[i].x - shower.x, P[i].y - shower.y); if (d < bd) { bd = d; bi = i; } } at = placeName(bi); } // (where it's falling first)
      say(rainOn ? `🌧 ${at ? 'A shower! Rain is falling at ' + at : 'Rain is starting to fall!'}` : '🌤 The rain has stopped. The track will dry out', '#9cf'); talk(rainOn ? 'rain' : 'dry', {}, 2);
      if (rainOn && at && car && showers()) setTimeout(() => radio(`Rain at ${at}. ${wetAt(car) < .1 ? 'It is still dry where you are.' : 'Careful: it is slippery.'}`), 2500);
      if (car) { flash = rainOn ? '🌧 Rain!' : '🌤 Rain stopping'; flashT = 150; }
    }
  }
  rainNow = clamp(rainNow + (rainOn ? 1 / 480 : -1 / 300), 0, 1);                     // ~8s to full rain, 5s to stop
  if (showers() && wz) { showerTick(); zonesTick(); wet = wz.reduce((s, v) => s + v, 0) / wz.length; if (Math.max(...wz) > .3) raceWet = true; } // (showers: the track's wetness, on average)
  else { wet = rainOn ? Math.min(rainNow, wet + 1 / 900) : Math.max(0, wet - 1 / 2400); if (wz) { wz.fill(wet); zk.fill(rainNow); } } // ~15s to soak, ~40s to dry
  if (wet > .3) raceWet = true;
}
// Showers (Rules > Weather): with Random weather, rain comes as a shower drifting across the circuit on the wind, timed to
// the race's weather changes: it reaches the track as the rain starts and has passed by the time it stops. The track is
// wet in zones (200px each): each soaks while the shower is over it and dries once it has gone, so one part of the lap
// can be soaking while the rest is dry. Every car feels the zone it's in; the radar shows the shower coming.
const ZONE = 200;
let shower = null, wz = null, zk = null; // (the rain cell { x, y, r, vx, vy }; each zone's wetness, and how hard it's raining on it now)
const showers = () => opts.rainLocal !== 0 && opts.wx === WX_RANDOM && racing();
const zoneOf = i => wz ? Math.min(wz.length - 1, (cum[i] / ZONE) | 0) : 0;
const wetAt = c => wz && showers() && c.idx != null ? wz[zoneOf(c.idx)] : wet;
const cellK = (x, y) => { if (!shower) return 0; const d = Math.hypot(x - shower.x, y - shower.y), t = clamp((shower.r - d) / (shower.r * .3), 0, 1); return t * t * (3 - 2 * t); };
const rainAt = (x, y) => showers() ? rainNow * cellK(x, y) : rainNow; // (how hard it's raining here)
function fracEta(f) { // seconds until the leader is f of the way through the race (like rainEta)
  if (!cars.length || step <= GO) return null;
  const lead = standings()[0], done = (lead.laps + (lead.cp[2] ? .75 : lead.cp[1] ? .5 : lead.cp[0] ? .25 : 0)) / LAPS, t = (step - GO) / 60, lapT = lead.laps ? t / (lead.laps + .01) : (weekend.ref || 20);
  return Math.max(0, (f - done) * LAPS * lapT);
}
function showerTick() {
  const dx = Math.cos(windA), dy = Math.sin(windA), E = Math.hypot(W, H) / 2, cx = W / 2, cy = H / 2;
  if (!shower && (rainOn || (wxPlan.length && !rainOn && (rainEta() ?? 1e9) < 90))) { // a shower on its way: it arrives as the rain starts, and has gone by the time it stops
    const r = E * [.38, .55, .8][opts.rainSize ?? 1] * rnd(.85, 1.15), t0 = rainOn ? 0 : rainEta(), end = wxPlan[rainOn ? 0 : 1];
    const T = end != null ? Math.max(30, (fracEta(end) ?? 120) - t0) : Math.max(60, (fracEta(1) ?? 180) - t0), v = clamp((2 * E + 1.6 * r) / (T * 60), .25, 4);
    const s0 = -(E + .8 * r) - v * t0 * 60; // (where it starts, so it's touching the circuit when the rain begins)
    shower = { x: cx + dx * s0, y: cy + dy * s0, r, vx: dx * v, vy: dy * v };
  }
  if (!shower) { zk && zk.fill(0); return; }
  shower.x += shower.vx; shower.y += shower.vy;
  if (!rainOn && rainNow <= 0 && Math.hypot(shower.x - cx, shower.y - cy) > E + shower.r && (shower.x - cx) * dx + (shower.y - cy) * dy > 0) shower = null; // (gone by)
}
let zMid = null;
function zonesTick() { // each zone soaks while it's raining on it, and dries once the rain's gone
  const n = wz.length;
  if (!zMid || zMid.length !== n || zMid.P !== P) { zMid = Array.from({ length: n }, (_, z) => { const i = cum.findIndex(d => d >= (z + .5) * ZONE); return i < 0 ? N - 1 : i; }); zMid.P = P; } // (each zone's middle)
  for (let z = 0; z < n; z++) {
    const p = P[zMid[z]], k = rainNow * (shower ? cellK(p.x, p.y) : 0);
    zk[z] = k; wz[z] = k > wz[z] ? Math.min(k, wz[z] + 1 / 900) : Math.max(0, wz[z] - 1 / 2400);
  }
}
function placeName(i) { // the corner nearest a point on the lap, for the commentary
  let best = null, bd = 1e9; for (const r of cnRuns) { const d = Math.abs(cum[r.a] - cum[i]), dd = Math.min(d, trackLen - d); if (dd < bd) { bd = dd; best = r; } }
  return best && bd < 900 ? cnName(best).replace(/^The /, 'the ') : null;
}
// Track temperature (Rules > Weather): the sun heats the track, a passing cloud or the rain cools it, and so does the sun
// going down (a sunset race, an endurance race into the night); at dawn it warms up. On a hot track the tyres run hotter
// and wear faster; a cold one has less grip. Shown in the corner of the minimap; your engineer mentions the big swings.
let trackT = 30, cloud = 0, cloudAt = 0, trackTSaid = 0;
const CLOUD_K = () => [0, .5, 1.5][opts.clouds ?? 1];
function trackTTarget() {
  const lead = cars.length && racing() ? standings()[0] : null, done = lead && LAPS ? clamp((lead.laps || 0) / LAPS, 0, 1) : 0;
  let sun = [1, 0, 0, .55 * (1 - done), .15 + .6 * done, .25][opts.weather] ?? 1; // (sunset: fading; dawn: coming up)
  if (realSun() && [0, 3, 4].includes(opts.weather) && !endur) { const s = sunShadow(); sun = s ? clamp(.25 + Math.sin(s.el) / .82, .2, 1.1) : .2; } // (the real sun: how high it is, and the warmth the track has kept)
  if (endur && step > GO) sun *= 1 - clamp(((step - GO) / 60 / endur.total - .4) / .4, 0, 1); // (endurance: into the night)
  return ambientT() + 20 * sun * (1 - .75 * cloud) - 7 * wet + (opts.weather === 0 && !endur ? 6 * done - 2 : 0); // (a sunny day: the track heats up through the afternoon)
}
function trackTTick() {
  if (!cars.length) return;
  if (step - cloudAt > 600) { cloudAt = step; cloud = clamp(cloud + rnd(-.22, .22) * CLOUD_K(), 0, 1); } // (clouds come and go)
  trackT += (trackTTarget() - trackT) * .0006;
  if (car && racing() && opts.trackTemp !== 0 && step > GO + 600 && step - trackTSaid > 60 * 45) { // (the engineer: the big swings)
    if (trackT > 50 && trackTSaid >= 0) { trackTSaid = step; radio(`Track temperature's up to ${Math.round(trackT)} degrees. The tyres will run hot: look after them.`); }
    else if (trackT < 18 && trackTSaid >= 0) { trackTSaid = step; radio(`The track's cold, ${Math.round(trackT)} degrees. Keep some heat in the tyres.`); }
  }
}
const trackTemp = () => opts.trackTemp !== 0 ? trackT : ambientT() + 14; // (off: always an ordinary warm track)
const trackTGrip = () => { if (opts.trackTemp === 0) return 1; const t = trackT; return t < 20 ? 1 - Math.min(.05, (20 - t) * .0025) : t > 50 ? 1 - Math.min(.04, (t - 50) * .002) : 1; }; // (cold: less grip; very hot: a little less)
// The forecast (Rules > Weather): with the weather on Random, the weekend's weather is settled as soon as you pick the race,
// and the forecasters give it on the Race tab: the sky, and the chance of rain in the race (as reliable as the rules say).
let forecast = null;
const fcKey = () => `${RANDOM_TRACK() ? 'R' : GEN_TRACK() ? 'G' + opts.seed : curCustom() ? 'C' + curCustom().id : opts.track}|${opts.wx}|${opts.mode}|${opts.laps}|${opts.format}|${opts.event}`;
function rollForecast() {
  if (opts.wx !== WX_RANDOM || opts.mode === 1) { forecast = null; return null; }
  const key = fcKey(); if (forecast && forecast.key === key) return forecast;
  const weather = rollWx(), r = Math.random() ** (1 / rainK()), n = weather === 1 ? 0 : r < .4 ? 0 : r < .75 ? 1 : r < .93 ? 2 : 3, plan = [];
  for (let k = 0; k < n; k++) { let f, tries = 0; do f = rnd(.08, .92); while (plan.some(g => Math.abs(g - f) < .15) && ++tries < 20); plan.push(f); }
  plan.sort((a, b) => a - b);
  const acc = [1, .75, .4][opts.fcAcc ?? 1], truth = n ? rnd(60, 92) : rnd(5, 30), pct = Math.round(clamp(truth * acc + rnd(0, 100) * (1 - acc), 0, 100) / 5) * 5;
  return forecast = { key, weather, plan, pct, when: n ? plan[0] : rnd(.2, .8) };
}
const fcText = fc => `🌦 Forecast: ${WEATHER[fc.weather]}${fc.weather === 1 ? ' all race' : ` · ${fc.pct}% chance of rain in the race${fc.pct >= 50 ? ` (${fc.when < .35 ? 'early on' : fc.when < .65 ? 'mid-race' : 'late on'})` : ''}`}`;
function celebrate() {
  for (let i = 0; i < 180; i++)
    confetti.push({ x: rnd(0, VW), y: rnd(-VH, 0), vx: rnd(-1, 1), vy: rnd(2, 5), r: rnd(0, 7), c: `hsl(${rnd(0, 360)},90%,60%)` });
}

// Elimination: at the end of each lap, once enough cars are across the line, everyone still out on that lap is out of
// the race. The cuts are spread over the race so exactly one car is left at the end of the last lap: the winner.
let elim = null; // { n0: cars at the start, next: the lap whose cut is still to come }
const elimKeep = k => k >= LAPS ? 1 : Math.max(2, elim.n0 - Math.round(k * (elim.n0 - 1) / LAPS)); // cars left after lap k's cut
function elimLap(k) { // a car has just finished lap k
  if (k < elim.next) return;
  const alive = cars.filter(o => !o.out);
  if (alive.length > elimKeep(k)) {
    if (alive.filter(o => o.laps >= k).length < elimKeep(k)) return; // (still waiting for enough cars to get round)
    const outNow = alive.filter(o => o.laps < k).sort((a, b) => score(b) - score(a)); // (lapped cars too)
    for (const o of outNow) { o.frozen = o.cross * N + o.idx; o.out = true; o.elim = k; o.fade = 60; o.danger = false; o.mis = null; o.attack = 0; o.service = 0; o.blue = null; o.pitPlan = o.pitting = false; }
    say(outNow.length > 3 ? `❌ ${outNow.length} cars are out after lap ${k}` : `❌ Out after lap ${k}: ${outNow.map(o => o === car ? 'you' : o.name).join(', ')}`, '#ff8a8a');
    if (outNow.includes(car)) { // that's you: the spectator cameras take over
      flash = '❌ ELIMINATED — you are out!'; flashT = 240; beep(150, .5, 'sawtooth', .08); talk('youElim', {}, 3);
      specTarget = car; specCam = 'tv'; tvNext = step + 200; caption = 'You have been eliminated';
    } else if (car && !car.out && position(car) === elimKeep(k)) { flash = '😅 SAFE — only just!'; flashT = 120; talk('youSafe', {}, 2); }
    else talk(outNow.length === 1 ? 'elimOut' : 'elimMany', { a: outNow[0].name, n: outNow.length }, 2);
  }
  elim.next = k + 1;
  const left = cars.filter(o => !o.out);
  if (left.length === 1 && !left[0].done) { // the last one standing wins, there and then
    const w = left[0]; w.done = true; w.finishStep = step; finishers.push(w);
    say(`🏆 ${w === car ? 'You are' : w.name + ' is'} the last one standing!`, '#ffd84a'); talk(w === car ? 'youLastStanding' : 'lastStanding', { a: w.name }, 3);
    if (mode === 'spectate') { flash = `🏆 ${w.name} wins!`; flashT = 240; celebrate(); beep(990, .3, 'triangle', .08); }
  }
}
function elimTick() { // who's in the drop zone right now (they push harder, and the tower marks them)
  const order = standings(), kp = elimKeep(elim.next);
  order.forEach((c, i) => c.danger = !c.out && !c.done && i >= kp);
}

function endSector(c, k, frames) { // purple: quickest of anyone this session · green: personal best · yellow: slower
  const t = frames / 60;
  c.secT[k] = t; c.secCol[k] = t < bestSec[k] ? 'p' : t < c.bestSec[k] ? 'g' : 'y';
  c.bestSec[k] = Math.min(c.bestSec[k], t); bestSec[k] = Math.min(bestSec[k], t);
}
function lapDone(c) {
  if (c.done || c.out) return;
  trkLap(); // cruising round after the flag (its timer has stopped), or out of the race: not a real lap
  const lt = c.lapStep / 60, bad = c.lapBad, del = !!bad && opts.trackLim > 0 && (mode === 'quali' || mode === 'trial' ? opts.tlDelete !== 0 : opts.tlRaceDel === 1);
  c.lapBad = null;
  if (c.sec === 2) endSector(c, 2, c.lapStep - c.secStart); // the last sector ends on the line
  c.prevT = c.secT; c.prevCol = c.secCol; c.secT = [null, null, null]; c.secCol = ['', '', '']; c.sec = 0; c.secStart = 0;
  c.lapStep = 0; c.laps++;
  if (!del) c.best = Math.min(c.best, lt);
  if (racing()) { (c.lapHist || (c.lapHist = [])).push(lt); (c.posLaps || (c.posLaps = [])).push(position(c)); } // (for the charts after the race)
  if (c === car) { // your splits: this lap becomes the reference for the live delta if it's your best
    if (lt <= c.bestLt) { c.bestLt = lt; c.bestSplit = c.split; }
    c.split = [];
    if (racing()) c.posHist.push(position(c));
  }
  if (racing()) {
    ccLap(c); // (laps led; half distance)
    if (lt < raceFast.t && !del) {
      raceFast = { t: lt, name: c.name };
      if (c.laps > 1) { tvShow(`⏱ FASTEST LAP · ${dn(c.name).toUpperCase()} · ${lt.toFixed(2)}s`, '#7b3fd6'); say(`⏱ Fastest lap: ${dn(c.name)} ${lt.toFixed(2)}`, '#b98cff'); talkStat(c === car ? 'youFastest' : 'fastest', { a: c.name, t: lt.toFixed(2) }, 1, ccFast(c, lt)); }
    }
    const togo = LAPS - c.laps; // (the first car to start a lap is the leader)
    if (!endur && ((togo === 5 && LAPS >= 8) || (togo === 10 && LAPS >= 15)) && toGoSaid !== togo) { toGoSaid = togo; say(`${togo} laps to go`, '#ffd84a'); talk('toGo', { n: togo }, 2); }
    if (c.laps === LAPS - 1 && LAPS > 1 && !finalSaid) overtime(c); // (overtime: still under caution, one more lap)
    if (c.laps === LAPS - 1 && LAPS > 1 && !finalSaid) { // first car onto its last lap is the leader
      finalSaid = true; finalConfetti(); say(`Final lap! ${c.name === 'You' ? 'You lead' : c.name + ' leads'}`, '#ffd84a'); if ((opts.whiteFlag ?? 1) === 2 && car && !car.out) car.tlNote = { t: '⬜  WHITE FLAG — final lap', bg: '#4a4f57', until: step + 180 };
      talk(c === car ? 'youFinal' : 'final', { a: c.name }, 3);
    }
    if ((c.laps === LAPS || (endur && endur.flag && finishers.length)) && !elim) { // (elimination: the last car left wins, see elimLap; endurance: after the leader, everyone's done at the line)
      c.done = true; c.finishStep = step; finishers.push(c);
      { const past = cum[c.idx] + (c.fr || 0) * (seglen[c.idx] || 1), df = clamp(past / Math.max(.5, Math.abs(c.f)), -6, 6); c.finishT = step - df; c.crossAt = { x: c.x - c.vx * df, y: c.y - c.vy * df, a: c.a }; // (the moment it crossed the line, between two frames: timing to the thousandth)
        let k = finishers.length - 1; while (k > 0 && fT(finishers[k - 1]) > c.finishT && step - finishers[k - 1].finishStep <= 8) { finishers[k] = finishers[k - 1]; finishers[k - 1] = c; k--; } // (a close pair: in the order they really crossed)
        if (k === 0 && finishers.length > 1) say(`📸 The photo shows ${c === car ? 'you' : dn(c.name)} got there first!`, '#ffd84a');
        closeFinish(c); }
      if (swapsOn() && opts.swapMin && c.dt) { const sh = Math.min(...c.dt) / Math.max(1, c.dt[0] + c.dt[1]); if (sh < [0, .25, .33][opts.swapMin]) penalise(c, 60, `a driver under the minimum drive time (${Math.round(sh * 100)}%)`); } // (the minimum drive time)
      if (opts.twoCmp && cmpOn() && wearOn() && LAPS >= 4 && !raceWet && !elim && new Set(c.used.filter(u => u < 3)).size < 2) penalise(c, 10, 'only one tyre compound');
      if (finishers.length === 1) { mark(c, 6, 'The finish'); launchFireworks();
        if (penOf(c)) { say(`🏁 ${c === car ? 'You cross' : c.name + ' crosses'} the line first — with a ${penOf(c)}s penalty to come`, '#ffd84a'); talk('penFirst', { a: c === car ? 'you' : c.name, n: penOf(c) }, 3); }
        else { say(`🏁 ${c.name === 'You' ? 'You win' : c.name + ' wins'}!`, '#ffd84a'); talkStat(c === car ? 'youWin' : 'win', { a: c.name }, 3, ccWin(c)); paSay('win', { a: paName(c) }, 2); pwRadio(c, 'win', {}, true) || aiRadio(c, 'win', {}, 1, true); } }
      else if (finishers.length <= 3) (Math.random() < .6 && pwRadio(c, 'podium', { p: finishers.length })) || aiRadio(c, 'podium', { p: finishers.length }, .6, true); // (overheard: the winner, and the podium)
      if (mode === 'spectate') {
        if (finishers.length === 1) { flash = `🏁 ${c.name} wins!`; flashT = 240; celebrate(); beep(990, .3, 'triangle', .08); }
        if (finishers.length === cars.length) finished = true;
      }
    }
    if (elim) elimLap(c.laps);
  }
  // Tyre bookkeeping, and AI strategy: box at the end of the coming lap if it's this driver's planned
  // stop lap, or (whatever the plan says) if the tyres would be nearly gone by then
  if (c.tyre <= c.lapTyre) c.perLap = c.lapTyre - c.tyre;
  c.lapTyre = c.tyre;
  if (c.cfg && wearOn() && !c.done && !c.pitting && !c.pitPlan) {
    const left = LAPS - c.laps;
    const underBy = c.tyre - c.perLap < PIT_BELOW; // tyres will be under 40% by the time we reach the pits
    if (left >= 2 && underBy && (c.laps + 1 >= c.boxLap || c.tyre - c.perLap < .02)) c.pitPlan = true;
  }
  if (c.cfg && endur && !c.done) { const used = (c.fuelLap0 ?? 1) - (c.fuel ?? 1); c.fuelLap0 = c.fuel; if (used > 0) { const left = endLapsLeft(c); c.fuelSave = left * used > (c.fuel ?? 1) && left * used * .84 <= (c.fuel ?? 1); } } // (fuel to the flag, with some saving: save it)
  oweTick(c);
  if (c.cfg && c.owe && !c.done && !c.pitting) c.pitPlan = true; // (a penalty to serve: the pits, now)
  if (endur && c.cfg && !c.done && !c.pitting && !c.pitPlan && !endur.flag && !c.fuelSave && (c.fuel ?? 1) < 2.4 / fuelLaps()) c.pitPlan = true; // (fuel for under ~2.5 laps: box at the end of the next one)
  if (c.cfg && !c.done && !c.pitting && !c.pitPlan && opts.rainPit === 1 && wrongTyres(c) && LAPS - c.laps >= 2) c.pitPlan = true; // (for rain tyres, or back to slicks)
  if (c.cfg && !c.done && !c.pitting && c.dmg > .35 && LAPS - c.laps >= 2 && (!wearOn() || c.tyre - c.perLap < PIT_BELOW))
    c.pitPlan = true; // box for repairs (with tyre wear on, only once the tyres are under 40% too)
  if (c.cfg && wearOn() && c.tyre < .22 && c.moanStops !== c.stops && !c.pitting && !c.done) { c.moanStops = c.stops; aiRadio(c, 'tyres', {}, .6); } // (once a stint: the tyres are gone)
  if (c.cfg && wearOn() && !c.done && !endur) { // tyre management (Rules > AI drivers > Strategy): on the last stint, if the tyres won't make the flag, save them
    const left = LAPS - c.laps, need = left * (c.perLap || 0);
    if (!c.manage && (opts.aiManage ?? 1) && left >= 2 && c.stopsLeft <= 0 && !c.pitPlan && c.tyre - need < .1 && c.tyre > .15) { c.manage = true; chatter(`🍃 ${c.name} is managing the tyres: ${left} laps to go on ${Math.round(c.tyre * 100)}%`, '#9fe0a0'); }
    else if (c.manage && (!(opts.aiManage ?? 1) || c.tyre - need > .2 || c.pitPlan || left < 1)) c.manage = false;
  }
  if (c !== car) return;
  if (coDriving()) { lapTimes.push(lt); lapDel.push(del); rec = []; flash = `🤝 ${dn(car.co)}: lap ${lapTimes.length}, ${lt.toFixed(2)}s`; flashT = 120; if (c.done) { finished = true; if (finishers.indexOf(car) === 0) celebrate(); } return; } // (your co-driver's lap: not one of your records)
  lapTimes.push(lt); fuelCall(); pressCall(); pitBoard(); lapDel.push(del); addXp(5, 'Laps');
  if (chal && !chal.res && chal.def.lap) chalDone(chal.def.lap(chal.st, lt, del));
  stats.laps++; stats.km += trackLen / 2000; if (T.name === 'Suzuka') unlock('suzuka'); // (your career)
  if (stats.laps >= 100) unlock('century'); if (stats.km >= 1000) unlock('marathon');
  flash = `Lap ${lapTimes.length}: ${lt.toFixed(2)}s`;
  if (!del && !T.gen && !T.custom && !hsOn() && !testDay && (!topLaps.length || lt < topLaps[0])) leagueDirty = true; // (for the online league)
  if (del) { flash += `  — DELETED (${bad})`; beep(220, .25, 'sawtooth', .05); }
  else if (!hsOn() && !testDay && (!topLaps.length || lt < topLaps[0])) { flash += '  — NEW RECORD!'; beep(990, .25, 'triangle', .08); if (topLaps.length) { stats.records++; unlock('record'); addXp(20, 'Lap records'); } } else beep(660, .12, 'triangle');
  saveStats();
  if (!del && !hsOn() && !testDay) { topLaps.push(lt); topLaps.sort((a, b) => a - b); topLaps = topLaps.slice(0, 5); try { localStorage.setItem('miniRacerTop_' + T.label, JSON.stringify(topLaps)); } catch (e) {} }
  if (mode === 'trial' && !del) {
    const fr = friendsHere();
    if (fr.length === 1) { const vs = fr[0]; flash += `  (${lt < vs.time ? '' : '+'}${(lt - vs.time).toFixed(2)} vs ${vs.name})`; }
    else if (fr.length) flash += `  (P${1 + fr.filter(f => f.time < lt).length} of ${fr.length + 1} with the ghosts)`;
    else if (ghost) flash += `  (${lt < ghostTime ? '' : '+'}${(lt - ghostTime).toFixed(2)})`;
    if (learnShown()) flash += `  · 🧠 ${lt < learn.t ? '' : '+'}${(lt - learn.t).toFixed(2)}`; // (against the learner)
    const fresh = fr.filter(f => lt < f.time && !f.beaten); // (racing friends' ghosts: beat one for the first time)
    if (fresh.length) { fresh.forEach(f => f.beaten = true); unlock('ghost'); flash = `You beat ${andList(fresh.map(f => f.name))}'s ghost${fresh.length > 1 ? 's' : ''}! ${lt.toFixed(2)}s`; celebrate(); }
    if (beat) beatLap(lt); // (a beat-my-time challenge: its message wins)
    if (lt < ghostTime) { ghostTime = lt; ghost = rec; }
    if (rec.length > GHOST_STEP * 4 && !hsOn() && !testDay) saveBestGhost(lt, rec);
  }
  if (mode === 'trial') { if (testDay) testLap(lt, del); else learnLap(del ? null : rec); } // (a test day's lap; or the learner learns from it)
  if (hsOn()) hsLap(lt, del); // (the hot seat: a lap in someone's turn)
  rec = []; flashT = 150;
  if (c.done) { finished = true; const fp = finishers.indexOf(car); if (fp === 0) celebrate(); if (racing() && fp >= 0 && fp < 3 && cars.length > 1) sting(fp === 0); } // (the victory sting)
  if (mode === 'quali' && !weekend.prac && lapTimes.length >= qualiLaps()) finishQuali(bestValid());
}

