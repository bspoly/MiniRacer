// ---- Pursuit (MODES): one car up the road from you, and a clock running down. Catch it (draw alongside, or get past)
// and the clock gets more time, and the next car is already up the road ahead, a little quicker than the last (the
// friends first). How many can you catch before the time runs out? On the track picked on the Race tab. (Options >
// Modes > Pursuit: the gap, the time to start with and for each catch, how much quicker each one is.)
const PURS_GAP = () => [320, 560, 850][opts.pursGap ?? 1], PURS_T0 = () => [30, 45, 60][opts.pursTime ?? 1], PURS_ADD = () => [10, 15, 20][opts.pursAdd ?? 1], PURS_UP = () => [.008, .015, .025][opts.pursRamp ?? 1];
function pursPlace(t, d, f) { // the target: d px up the road from you, already doing f
  const p = along(car.idx, d), i = nearestIdx(p.x, p.y);
  Object.assign(t, { x: p.x, y: p.y, a: p.a, vx: Math.cos(p.a) * f, vy: Math.sin(p.a) * f, f, steer: 0, mis: null, wob: 0, rev: 0, stuck: 0, lane: 0, laneT: 0, hold: 0, attack: 0, idx: i });
  t.cross = car.cross + (i < car.idx ? 1 : 0); t.maxS = t.cross * N + i; t.cp = freshCp(); setFr(t);
}
function pursName(s) { const pool = [...FRIENDS.filter(n => !s.names.includes(n)), ...shuffled(NAMES.filter(n => !s.names.includes(n) && !FRIENDS.includes(n) && inPaddock(n)))]; return pool[0] || FRIENDS[s.n % FRIENDS.length]; } // (the friends first)
function pursDress(t, s) { // (the next car to catch: who's driving it, and how quick)
  const name = pursName(s); s.names.push(name);
  t.name = name; t.col = nameCol(name); t.liv = aiLivery(name, t.col); t.grudge = {}; t.gpeak = {}; t.mad = null;
  Object.assign(t.cfg, { name, col: t.col, pe: persona(name), skill: s.k0 * (1 + PURS_UP() * s.n) });
}
function pursSetup(s) {
  const t = ais[0]; if (!car || !t) return;
  Object.assign(s, { n: 0, left: PURS_T0(), names: [], k0: .92 * (t.cfg.skill || 1) }); // (the first one: a little slower than they'd race; at your difficulty, and quicker every catch)
  pursDress(t, s); pursPlace(t, PURS_GAP(), 0);
}
function pursTick(s) {
  const t = ais[0]; if (!car || !t || step <= GO || car.done) return null;
  s.left -= 1 / 60;
  const d = Math.hypot(t.x - car.x, t.y - car.y), ahead = score(t) - score(car);
  if ((d < 46 && ahead < 4) || ahead < -2) { // caught! more time, and the next one's up the road
    s.n++; s.left += PURS_ADD(); flash = `🎯 Caught ${t.name}!  +${PURS_ADD()}s`; flashT = 120; beep(988, .12, 'triangle', .07); setTimeout(() => beep(1318, .16, 'triangle', .07), 120);
    say(`🎯 You caught ${t.name}! ${s.n} so far`, '#ffd84a'); if (s.n === 5) talk('youPass', { b: t.name, p: 1 }, 2);
    for (let k = 0; k < 14; k++) parts.push({ x: t.x, y: t.y, vx: rnd(-2, 2), vy: rnd(-2, 2), life: 26, max: 26, c: '255,216,74' });
    pursDress(t, s); pursPlace(t, PURS_GAP(), Math.max(0, car.f) * .92);
  }
  if (s.left <= 0) { car.done = true; s.left = 0; const k = s.n, best = stats.pursuit || 0; if (k > best) { stats.pursuit = k; saveStats(); }
    return { medal: k >= 6 ? 3 : k >= 4 ? 2 : k >= 2 ? 1 : 0, text: `Time's up: you caught ${k} car${k === 1 ? '' : 's'}${k ? ` (${andList(s.names.slice(0, k))})` : ''}. Gold for six, silver for four, bronze for two.${k > best && best ? ' A new best!' : best ? ` Your best: ${best}.` : ''}` }; }
  return null;
}
function drawPursHud(s) {
  const t = ais[0], x = 12, y = 12, w = 240, h = 104, left = Math.max(0, s.left ?? PURS_T0());
  panel(x, y, w, h, 12);
  txt('🎯 PURSUIT', x + 14, y + 22, F(11, true), INFO); txt(`Caught: ${s.n || 0}`, x + w - 14, y + 22, F(13, true), ACC, 'right');
  txt(`${left.toFixed(1)}s`, x + 14, y + 60, F(30, true), left < 10 ? BAD : '#fff');
  if (t && car) { const dd = ((cum[t.idx] - cum[car.idx]) % trackLen + trackLen) % trackLen, sec = dd / Math.max(4, Math.abs(car.f)) / 60; txt(`${dn(t.name)} · ${sec < .05 ? 'alongside!' : sec.toFixed(1) + 's up the road'}`, x + 14, y + 86, F(13, true), t.col); }
  return h;
}
function drawPursMark() { // (the world) a ring round the car you're after
  const t = ais[0]; if (!t || !car || car.done) return;
  const k = .5 + .5 * Math.sin(step * .2); ctx.strokeStyle = `rgba(255,216,74,${.4 + .4 * k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(t.x, t.y, 30 + 4 * k, 0, 7); ctx.stroke();
}
CHALS.push({ id: 'pursuit', sec: 'Modes', n: 'Pursuit', ic: '🎯', hud: drawPursHud, world: drawPursMark,
  desc: 'One car up the road from you (on the track picked on the Race tab), and a clock running down. Catch it (draw alongside, or get past) for more time, and the next one is already up the road ahead, a little quicker than the last. How many can you catch before the time runs out?',
  goal: s => `${s.n || 0} caught · ${Math.max(0, s.left ?? PURS_T0()).toFixed(0)}s left`, goalText: 'Catch as many as you can', medals: ['Catch six', 'Catch four', 'Catch two'],
  tips: 'Every catch adds time, but each car is a little quicker than the last: the clean, quick corners are where you gain. A slipstream on the straights helps you close in.',
  opts: () => ({ ...CHAL_RACE, track: opts.track, layout: opts.layout === 1 ? 1 : 0, wx: 0, rivals: 1, diff: opts.diff ?? 1, laps: 99, wear: 0, damage: 0, pdmg: 0, trackLim: 0, teams: 0, rival: 0, p2p: 0 }), gridPos: 1, setup: pursSetup, tick: pursTick });
defOpts('opts', 'Modes', 'Pursuit', [
  { id: 'pursGap', label: 'Gap to the car ahead', vals: ['Close', 'Medium', 'Far'], def: 1, desc: 'How far up the road each car starts.' },
  { id: 'pursTime', label: 'Time to start with', vals: ['30 seconds', '45 seconds', '60 seconds'], def: 1, desc: 'The clock at the start.' },
  { id: 'pursAdd', label: 'Time for a catch', vals: ['+10 seconds', '+15 seconds', '+20 seconds'], def: 1, desc: 'Added to the clock for every car you catch.' },
  { id: 'pursRamp', label: 'Each one quicker', vals: ['A little', 'Normal', 'A lot'], def: 1, desc: 'How much quicker each car is than the one before.' },
]);
// ---- Tips (Options > Modes > Spectating): before a race you watch, call the podium: pick who'll finish first, second
// and third. Points only, nothing else at stake: 5 for each one in exactly the right place, 2 for one on the podium in
// another place, and 10 more for all three spot on. With the odds on, a long shot (from the back of the grid) is worth
// up to three times as much as the pole-sitter. Your picks wear ①②③ on the timing tower and their name tags; the
// points come at the flag. Records > Tipster keeps the tally.
let bet = null; // { open (picking), pick: [names, in order], grid: [names, in grid order], done (scored), pts, lines }
const BET_NUM = ['①', '②', '③'];
const betOn = () => (opts.bets ?? 2) !== 0;
const betOdds = name => { if ((opts.bets ?? 2) !== 2 || !bet) return 1; const g = bet.grid.indexOf(name), n = bet.grid.length; return +(1 + 2 * Math.max(0, g) / Math.max(1, n - 1)).toFixed(1); }; // (pole: x1; the back of the grid: x3)
const betTag = name => { const k = bet && !bet.open ? bet.pick.indexOf(name) : -1; return k >= 0 ? BET_NUM[k] : ''; };
function betStart() { bet = null; if (mode === 'spectate' && betOn() && cars.length >= 4 && !chal) bet = { open: true, pick: [], grid: cars.map(c => c.name) }; } // (reset: a race to watch)
function betPick(name) { const p = bet.pick, k = p.indexOf(name); if (k >= 0) p.splice(k, 1); else if (p.length < 3) p.push(name); beep(k >= 0 ? 440 : 660 + 110 * p.length, .05); }
function betLock() { if (!bet || bet.pick.length < 3) return; bet.open = false; say(`🎟 Your tip: ${bet.pick.map((n, k) => `${k + 1}. ${dn(n)}`).join('  ')}`, '#ffd84a'); beep(990, .1, 'triangle', .06); }
function betKey(e) {
  if (e.key === 'Enter') betLock(); else if (e.key === 'Escape') { bet = null; flash = 'No tip this time'; flashT = 60; } else if (e.key === 'Backspace') bet.pick.pop();
  else if (/^[1-9]$/.test(e.key)) { const n = bet.grid[+e.key - 1]; if (n) betPick(n); }
}
function betSettle() { // (the finish) the points
  if (!bet || bet.open || bet.done || bet.pick.length < 3) return; bet.done = true;
  const res = result().slice(0, 3).map(c => c.name), lines = []; let pts = 0, exact = 0;
  bet.pick.forEach((n, k) => { const at = res.indexOf(n), o = betOdds(n); if (at === k) exact++; pts += (at === k ? 5 : at >= 0 ? 2 : 0) * o; lines.push(`${dn(n)} ${at === k ? '✔' : at >= 0 ? `(P${at + 1})` : '✖'}`); });
  if (exact === 3) pts += 10;
  pts = Math.round(pts); bet.pts = pts; bet.lines = lines;
  const S = stats.tips || (stats.tips = { n: 0, pts: 0, best: 0, exact: 0, hist: [] });
  S.n++; S.pts += pts; S.best = Math.max(S.best, pts); if (exact === 3) S.exact++;
  S.hist.unshift({ t: T.label, pick: [...bet.pick], res, pts }); S.hist = S.hist.slice(0, 10); saveStats();
  toasts.push({ t: `🎟  Your tip: ${pts ? '+' + pts + ' points' : 'no points'}${exact === 3 ? ' — spot on!' : ''}`, sub: lines.join(' · '), at: performance.now() });
  say(`🎟 Your tip: ${lines.join(', ')} · ${pts} point${pts === 1 ? '' : 's'}`, '#ffd84a'); if (exact === 3) celebrate();
}
function drawBet() { // (spectating, before the start) pick the podium
  const n = bet.grid.length, per = 12, cols = Math.ceil(n / per), cw = 168, rh = 27, w = Math.max(460, cols * cw + 40), h = 150 + Math.min(n, per) * rh, x = VW / 2 - w / 2, y = Math.max(8, VH / 2 - h / 2);
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, VW, VH);
  panel(x, y, w, h, 16); ctx.fillStyle = '#10131a'; ctx.globalAlpha = .7; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.globalAlpha = 1;
  txt('🎟  CALL THE PODIUM', VW / 2, y + 34, F(20, true), ACC, 'center');
  txt('Who finishes 1st, 2nd and 3rd? Points only: nothing else at stake.' + ((opts.bets ?? 2) === 2 ? ' The further back, the bigger the odds.' : ''), VW / 2, y + 56, F(12), DIM, 'center');
  bet.grid.forEach((name, i) => {
    const cx = VW / 2 - (cols * cw) / 2 + Math.floor(i / per) * cw, cy = y + 74 + (i % per) * rh, k = bet.pick.indexOf(name), c = cars.find(o => o.name === name), hov = hovered(cx + 2, cy, cw - 8, rh - 3);
    ctx.fillStyle = k >= 0 ? 'rgba(255,216,74,.24)' : hov ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(cx + 2, cy, cw - 8, rh - 3, 7); ctx.fill();
    ctx.fillStyle = c ? c.col : '#888'; ctx.fillRect(cx + 8, cy + 6, 4, rh - 15);
    txt(`${i + 1}`, cx + 30, cy + 17, F(11, true), DIM, 'right');
    const pe = c && c.cfg && c.cfg.pe; txt(`${pe && opts.hudIcons !== 0 ? pe.ic + ' ' : ''}${dn(name)}${season ? ' ' + formTag(name) : ''}`.slice(0, 18), cx + 36, cy + 17, F(12.5, k >= 0), k >= 0 ? ACC : '#fff');
    txt(k >= 0 ? BET_NUM[k] : (opts.bets ?? 2) === 2 ? `×${betOdds(name)}` : '', cx + cw - 12, cy + 17, F(k >= 0 ? 14 : 10.5, true), k >= 0 ? ACC : INFO, 'right');
    hit(cx + 2, cy, cw - 8, rh - 3, () => betPick(name));
  });
  const by = y + h - 50, picks = bet.pick.map((p, k) => `${k + 1}. ${dn(p)}`).join('   ') || 'Click three drivers, in order (or press their grid numbers)';
  txt(picks, VW / 2, by - 8, F(12.5, true), bet.pick.length ? '#fff' : DIM, 'center');
  button(bet.pick.length === 3 ? 'Lock it in (Enter)' : `Pick ${3 - bet.pick.length} more`, VW / 2 - 190, by, 220, 36, betLock, bet.pick.length === 3);
  button('No tip (Esc)', VW / 2 + 42, by, 148, 36, () => { bet = null; });
}
defOpts('opts', 'Modes', 'Spectating', [
  { id: 'bets', label: 'Call the podium', vals: ['Off', 'On', 'On, with odds'], def: 2, desc: 'Before a race you watch, pick who finishes 1st, 2nd and 3rd: points only (5 for each one spot on, 2 for one on the podium in another place, 10 more for all three). With odds: a long shot from the back of the grid counts up to three times as much. Records > Tipster keeps the tally.' },
]);
CHALS.push({ id: 'hotseat', sec: 'Party', n: 'Hot seat', ic: '🪑', hot: true, desc: 'Take turns with your friends on this computer: one drives while the others watch, then pass it on. Each driver gets a few laps of time trial on the same track in the same car (in their own colour and name), and the best lap wins. Two to eight drivers.',
  goalText: 'The fastest lap of everyone', tips: "The leader's ghost shows the time to beat. No restarts: Esc ends your turn early, and a lap off the track limits doesn't count. Play several turns each for a rematch." });
CHALS.unshift(DAILY, WEEKLY); // (rolled for the day, and the week, when the MODES tab shows them)
// ---- Career: start in the Club Cup in a tired old car, earn prize money, spend it on the engine, brakes, aero and tyres,
// and work up the ladder (the top 3 of a season are offered promotion) to the GT3 Masters and endurance racing. Each
// season is a championship (the same rivals all season, grudges and all); after each round, back to the CAREER tab.
const SERIES = [
  { n: 'Club Cup', k: .88, diff: 0, rivals: 7, rounds: 4, laps: 3, pay: 1, desc: 'Club racing: slower cars, a small grid, and rivals still learning.' },
  { n: 'GT Challenge', k: .94, diff: 1, rivals: 11, rounds: 5, laps: 4, pay: 1.8, desc: 'Quicker cars, a bigger grid, and drivers who know what they are doing.' },
  { n: 'GT3 Masters', k: 1, diff: 2, rivals: 15, rounds: 6, laps: 5, pay: 3, desc: 'Full GT3 cars against the best in the business.' },
  { n: 'World Endurance', k: 1.03, diff: 3, rivals: 19, rounds: 4, laps: 6, pay: 5, endur: true, desc: 'The top: long races into the night, fuel stops, and a huge grid.' },
];
const UPGRADES = [
  { id: 'eng', n: 'Engine', ic: '⚙', desc: 'More power: a higher top speed, and quicker acceleration' },
  { id: 'brk', n: 'Brakes', ic: '🛑', desc: 'Stronger brakes: brake later for the corners' },
  { id: 'aero', n: 'Aero', ic: '✈', desc: 'Downforce: more grip, and the car turns in harder' },
  { id: 'tyre', n: 'Tyres & suspension', ic: '🛞', desc: 'Kinder on the tyres, and more grip everywhere' },
];
const UP_COST = [8000, 15000, 26000, 42000, 65000], UP_MAX = UP_COST.length;
const PRIZE = [20000, 15000, 12000, 10000, 8000, 6500, 5000, 4000, 3200, 2500, 2000, 1600, 1300, 1000, 800, 600, 500, 400, 300, 200];
let career = null;
try { career = JSON.parse(localStorage.getItem('miniRacerCareer')) || null; } catch (e) {}
const saveCareer = () => { try { career ? localStorage.setItem('miniRacerCareer', JSON.stringify(career)) : localStorage.removeItem('miniRacerCareer'); } catch (e) {} };
const money = v => '$' + Math.round(v).toLocaleString('en-GB');
function careerPerf(cr = career) { // your car against the series' car (1 = the same): a tired one to start with, plus your upgrades (or, under contract, the team's car)
  const u0 = cr.contract ? cr.contract.car : cr.up, tu = testDay && testDay.tr >= 0 && cr === career && !cr.contract ? UPGRADES[testDay.tr].id : null, u = tu ? { ...u0, [tu]: Math.min(UP_MAX, u0[tu] + 1) } : u0, k = SERIES[cr.tier].k * (cr.contract ? 1 : .96); /* (a test day: one more level of the upgrade being tried) */
  return { top: k * (1 + .018 * u.eng), acc: k * (1 + .03 * u.eng), brake: 1 + .08 * u.brk, steer: 1 + .03 * u.aero, grip: 1 + .05 * u.aero + .03 * u.tyre, wear: 1 - .08 * u.tyre };
}
function newCareer() {
  career = { v: 1, started: Date.now(), tier: 0, seasonN: 0, money: 10000, up: { eng: 0, brk: 0, aero: 0, tyre: 0 }, races: 0, wins: 0, podiums: 0, titles: 0, history: [], season: null, review: null };
  newCareerSeason(); saveCareer();
}
function newCareerSeason() {
  const s = SERIES[career.tier], order = shuffled(trackPool()).slice(0, s.rounds);
  career.seasonN++; career.review = null; career.lastTest = null;
  career.offers = opts.sponsors !== 0 ? sponsorOffers() : null; career.sponsor = null;
  career.season = { round: 0, tracks: order, revs: order.map(() => Math.random() < .3), wx: order.map(() => [0, 0, 0, 0, 1, 1, 2, 3, 4, 5][(Math.random() * 10) | 0]),
    pts: {}, cols: {}, awarded: false, over: false, mode: 'race', drivers: pickDrivers(s.rivals, true), opts: {}, career: true, ...champRules() };
  career.season.rookies = rookiesOf(career.season.drivers.lineup); career.spent = 0; career.capPaid = 0; // (a new season: its rookies, and the budget cap starts again)
}
function careerRace() { // the next round: this series' settings (yours put back afterwards), the season's drivers
  const cs = career.season; if (!cs || career.review) return;
  if (cs.awarded) { cs.round++; cs.awarded = false; }
  const s = SERIES[career.tier], k = cs.round;
  useOpts({ mode: 0, event: 0, quali: 1, format: s.endur ? 3 : 0, endIdx: 0, start: 0, laps: s.laps, rivals: s.rivals, diff: s.diff, wx: cs.wx[k], layout: 0, ...(career.contract ? { teamName: career.contract.team, teams: 1 } : {}), ...(career.sponsor ? { decS: Math.max(0, DECALS.indexOf(career.sponsor.n.toUpperCase())) } : {}) });
  career.offers = null; // (the offers go once the season's under way)
  chal = null; season = cs; setTab('race'); dropSavedRace();
  mode = 'race'; towerFull = opts.hudTower === 1;
  loadTrack(cs.tracks[k], cs.revs[k]); beginWeekend();
}
function careerAward(order) { // after the points: prize money and bonuses, and the season's end
  const s = SERIES[career.tier], p = order.indexOf(car) + 1, ct = career.contract, prize = Math.round((PRIZE[p - 1] || 100) * s.pay * PAY_K() * (ct ? ct.share : 1)) + (ct ? ct.salary : 0); // (under contract: the salary, and your share of the prize)
  const bonus = Math.round(((weekend.pole ? 3000 : 0) + (raceFast.name === 'You' ? 2000 : 0) + (!hits && !car.touched && car.done ? 1500 : 0)) * s.pay * PAY_K());
  career.money += prize + bonus; career.races++; if (p === 1) { career.wins++; unlock('career1'); } if (p <= 3) career.podiums++;
  career.last = { p, n: order.length, prize, bonus, track: T.label, pole: !!weekend.pole, fast: raceFast.name === 'You', rep: career.bill ? career.bill.rep : 0, capPen: career.bill ? career.bill.pen : null };
  sponsorAward(order);
  if (season.over) { // the season's done: where you finished, a title, promotion?
    const table = champTable(season), pos = table.findIndex(t => t[0] === 'You') + 1;
    const champ = pos === 1, promo = pos <= [1, 3, 5][opts.careerPromo ?? 1] && career.tier < SERIES.length - 1, purse = Math.round(([50000, 30000, 20000][pos - 1] || 0) * s.pay * PAY_K());
    career.money += purse; if (champ) { career.titles++; unlock('careerTitle'); addXp(500, 'Career title'); }
    career.history.push({ n: career.seasonN, tier: career.tier, pos, pts: (table[pos - 1] || [0, 0])[1], champ: table[0][0] });
    career.review = { pos, champ, promo, purse, of: table.length };
    const ct = career.contract; if (ct) { // (the team: did you do what they wanted?)
      const ok = pos <= ct.target; career.review.ct = { team: ct.team, ok, target: ct.target };
      if (!ok) { career.contract = null; career.review.ct.end = 'They let you go.'; }
      else if (ct.season >= ct.seasons) { career.review.ct.end = 'Your contract is up: they want you back.'; career.review.renew = { ...ct, season: 1, seasons: 2, salary: Math.round(ct.salary * 1.25 / 100) * 100 }; career.contract = null; }
      else { ct.season++; career.review.ct.end = 'On to the next season with them.'; }
    }
    if (!career.contract) career.contractOffers = contractOffers(promo ? career.tier + 1 : career.tier, pos, table.length);
    const sp = career.sponsor; if (sp) { const bonus = sp.met >= Math.ceil(sp.of * .75) ? sp.per * 3 : 0; career.money += bonus; career.review.sp = { n: sp.n, met: sp.met, of: sp.of, bonus }; career.sponsor = null; } // (the season's done: the sponsor's season bonus)
  }
  saveCareer();
}
// ---- Sponsors (Rules > Career): each career season, pick one of three offers: their name on the side of your car, a
// signing fee, and a bonus every race you meet their goal (and a season bonus if you meet it in three races out of four).
const SPONSORS = ['Sunny Cola', 'Grip Tyres', 'Blaze Fuel', 'Nitro', 'Turbo X', 'Apex', 'Velocity', 'Orbit', 'Hyperion', 'Zest'];
const SP_GOALS = [
  { id: 'top10', t: 'Finish in the top 10', pay: 1200, ok: r => r.p <= 10 }, { id: 'top5', t: 'Finish in the top 5', pay: 2500, ok: r => r.p <= 5 },
  { id: 'podium', t: 'Finish on the podium', pay: 5000, ok: r => r.p <= 3 }, { id: 'win', t: 'Win the race', pay: 9000, ok: r => r.p === 1 },
  { id: 'clean', t: 'A clean race (no contact, no penalties)', pay: 2200, ok: r => r.clean }, { id: 'gain', t: 'Finish higher than you started', pay: 1800, ok: r => r.p < r.grid },
  { id: 'fast', t: 'Set the fastest lap', pay: 3500, ok: r => r.fast }, { id: 'mate', t: 'Beat your teammate', pay: 2200, ok: r => r.mate, need: () => opts.teams !== 0 },
  { id: 'rival', t: 'Beat your rival', pay: 2600, ok: r => r.rival, need: () => opts.rival !== 0 },
];
const PAY_K = () => [.6, 1, 1.6][opts.careerPay ?? 1];
function sponsorOffers() { // three sponsors, three different goals: the harder the goal, the bigger the bonus
  const s = SERIES[career.tier], names = shuffled(SPONSORS), goals = shuffled(SP_GOALS.filter(g => !g.need || g.need())).slice(0, 3);
  return goals.map((g, k) => ({ n: names[k], g: g.id, fee: Math.round(g.pay * rnd(1.6, 2.6) * s.pay * PAY_K() / 100) * 100, per: Math.round(g.pay * s.pay * PAY_K() / 100) * 100 }));
}
function signSponsor(o) { news(`${o.n} back ${meName()}`, SERIES[career.tier].n); career.sponsor = { ...o, met: 0, of: 0 }; career.money += o.fee; career.offers = null; saveCareer(); toasts.push({ t: `🤝  ${o.n} is your sponsor`, sub: `+${money(o.fee)} to sign · ${money(o.per)} every race you ${SP_GOALS.find(g => g.id === o.g).t.toLowerCase()}`, at: performance.now() }); beep(990, .15, 'triangle', .07); }
function sponsorAward(order) { // (after each career race: did you meet the goal?)
  const sp = career.sponsor; if (!sp) return;
  const g = SP_GOALS.find(x => x.id === sp.g), p = order.indexOf(car) + 1, m = mateOf(car), rv = rivalCar();
  const r = { p, grid: cars.indexOf(car) + 1, clean: !hits && !car.touched && !penOf(car) && !car.pens, fast: raceFast.name === 'You', mate: !!m && order.indexOf(m) > order.indexOf(car), rival: !!rv && order.indexOf(rv) > order.indexOf(car) };
  const ok = !!(g && car.done && g.ok(r)); sp.of++; if (ok) { sp.met++; career.money += sp.per; }
  career.last.sp = { n: sp.n, ok, pay: ok ? sp.per : 0 };
}
// ---- Contracts (Rules > Career): at the end of a season, teams in the series you'll race in next can offer you a drive:
// their car (not yours: it may be better, or not), a salary every race and a share of the prize money, for a season or
// two, with a target for the championship. Meet it and they'll want you back (for more); miss it and they let you go.
// Or stay independent, in your own car. (Your own car waits in the garage, upgrades and all.)
const CT_TARGETS = [[1, 'Win the championship'], [3, 'Finish in the top 3'], [5, 'Finish in the top 5'], [10, 'Finish in the top 10']];
function contractOffers(tier, pos, of) { // (better finishes: more offers, and better teams)
  const s = SERIES[tier], n = opts.contracts === 0 ? 0 : pos <= 3 ? 3 : pos <= Math.ceil(of / 2) ? 2 : 1, names = shuffled(TEAM_NAMES), out = [];
  for (let k = 0; k < n; k++) {
    const q = clamp((1 - pos / (of + 1)) * .8 + Math.random() * .45, 0, 1), lv = () => clamp(Math.round(q * 4.5 + rnd(-1, 1)), 0, UP_MAX); // (q: how good a team it is)
    const t = CT_TARGETS[clamp(3 - Math.round(q * 3 + rnd(-.5, .5)), 0, 3)];
    out.push({ team: names[k], tier, seasons: Math.random() < .5 ? 1 : 2, salary: Math.round(s.pay * (1200 + q * 3800) * PAY_K() / 100) * 100, share: +(.5 + q * .3).toFixed(2),
      car: { eng: lv(), brk: lv(), aero: lv(), tyre: lv() }, target: t[0] });
  }
  return out;
}
function signContract(o) {
  news(`${meName()} signs for ${o.team}`, `${SERIES[o.tier].n} · ${o.seasons} season${o.seasons > 1 ? 's' : ''}`);
  career.contract = { ...o, season: 1 }; career.tier = o.tier; career.review = null; career.contractOffers = null; newCareerSeason(); saveCareer();
  toasts.push({ t: `✍  You drive for ${o.team}`, sub: `${SERIES[o.tier].n} · ${money(o.salary)} a race · ${o.seasons} season${o.seasons > 1 ? 's' : ''}`, at: performance.now() }); beep(990, .15, 'triangle', .07);
}
function careerContinue() { // from the results: back to the CAREER tab (a finished season: its review)
  quitToMenu(); setTab('career');
}
// ---- Test days (Rules > Career > Testing): a day at the next round's circuit on your own, before its race weekend: try an
// upgrade before you buy it (1: your car as it is; 2-5: one more level of the engine, the brakes, the aero or the tyres) and
// compare the laps. One halfway through the season, or one before every round. (Not for your lap records: not your car.)
let testDay = null; // { k: the round, tr: the car (-1 yours; 0-3 with that upgrade), laps: [{ t, tr }], mixed: changed mid-lap, n: laps allowed, track }
function testDue() { // (a test day before the next round?)
  if (!career || career.review || !career.season || !(opts.testDays ?? 1)) return false;
  const cs = career.season, k = cs.round + (cs.awarded ? 1 : 0);
  return k < cs.tracks.length && !(cs.tested || []).includes(k) && (opts.testDays === 2 || k === Math.floor(cs.tracks.length / 2));
}
function startTest() {
  const cs = career.season, k = cs.round + (cs.awarded ? 1 : 0);
  (cs.tested || (cs.tested = [])).push(k); saveCareer();
  useOpts({ mode: 1, event: 0, wx: 0, layout: 0 }); chal = null; season = null; setTab('race'); dropSavedRace();
  testDay = { k, tr: -1, laps: [], mixed: false, n: [0, 5, 10][opts.testLen ?? 0], track: TRACKS[cs.tracks[k]] ? TRACKS[cs.tracks[k]].name + (cs.revs[k] ? ' Reverse' : '') : 'Test day' };
  mode = 'trial'; towerFull = false; loadTrack(cs.tracks[k], cs.revs[k]); beginWeekend();
  toasts.push({ t: '🧪  Test day', sub: '1: your car · 2-5: try an upgrade (engine, brakes, aero, tyres) · Esc: done', at: performance.now() });
}
function testPick(k) { // (1-5, or a click: the car to drive)
  if (!testDay || !car) return; const tr = k - 2; // (1: your car; 2-5: engine, brakes, aero, tyres)
  if (tr >= 0 && (career.contract || career.up[UPGRADES[tr].id] >= UP_MAX)) { beep(200, .1); flash = career.contract ? "🧪 In the team's car: no upgrades to try" : `🧪 ${UPGRADES[tr].n}: already as good as it gets`; flashT = 120; return; }
  if (tr === testDay.tr) return;
  testDay.tr = tr; testDay.mixed = true; carPerf(car); // (this lap: two cars in one, so it won't count)
  flash = tr < 0 ? '🧪 Your car, as it is' : `🧪 Trying: ${UPGRADES[tr].n}, level ${career.up[UPGRADES[tr].id] + 1}`; flashT = 150; beep(760, .06, 'triangle', .05);
}
function testLap(lt, del) { // (a lap on the test day)
  if (!del && !testDay.mixed) testDay.laps.push({ t: lt, tr: testDay.tr });
  testDay.mixed = false;
  if (testDay.n && lapTimes.length >= testDay.n) setTimeout(() => { if (testDay && mode === 'trial') quitToMenu(); }, 1500); // (that's the day done)
}
const testBest = (laps, tr) => { const v = laps.filter(l => l.tr === tr).map(l => l.t); return v.length ? Math.min(...v) : null; };
function testDone(td) { // (back to the career: what the day showed)
  if (!career) return;
  career.lastTest = { k: td.k, b: [-1, 0, 1, 2, 3].map(tr => { const t = testBest(td.laps, tr); return t == null ? null : +t.toFixed(3); }) };
  saveCareer(); setTab('career');
}
function drawTestDay() { // (the panel: the cars to try, and the best lap in each)
  const w = 540, h = 66, x = Math.max(12, Math.min(VW / 2 - w / 2, VW - 252 - w)), y = VH - h - 14, cw = (w - 20) / 5, base = testBest(testDay.laps, -1);
  panel(x, y, w, h, 10);
  txt(`🧪 TEST DAY · ${testDay.track.toUpperCase()}${testDay.n ? ` · LAP ${Math.min(lapTimes.length + 1, testDay.n)} OF ${testDay.n}` : ''} · 1-5 OR CLICK · ESC: DONE`, x + 12, y + 16, F(10.5, true), INFO);
  [-1, 0, 1, 2, 3].forEach((tr, i) => {
    const bx = x + 10 + i * cw, on = testDay.tr === tr, maxed = tr >= 0 && (!!career.contract || career.up[UPGRADES[tr].id] >= UP_MAX), b = testBest(testDay.laps, tr);
    ctx.fillStyle = on ? 'rgba(255,216,74,.22)' : hovered(bx, y + 22, cw - 6, 38) && !maxed ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(bx, y + 22, cw - 6, 38, 8); ctx.fill();
    ctx.globalAlpha = maxed ? .4 : 1;
    txt(`${i + 1} · ${tr < 0 ? 'Your car' : UPGRADES[tr].ic + ' ' + UPGRADES[tr].n.split(' ')[0] + ' +1'}`, bx + (cw - 6) / 2, y + 37, F(11, on), on ? ACC : '#fff', 'center');
    txt(b == null ? '—' : b.toFixed(2) + (tr >= 0 && base != null ? ` (${b - base < 0 ? '' : '+'}${(b - base).toFixed(2)})` : ''), bx + (cw - 6) / 2, y + 53, F(10.5, true), b != null && tr >= 0 && base != null ? (b < base ? GOOD : BAD) : '#c8ced6', 'center');
    ctx.globalAlpha = 1;
    if (!maxed) hit(bx, y + 22, cw - 6, 38, () => testPick(i + 1));
  });
}
function careerNextSeason(up) { career.contractOffers = null; if (career.contract) up = false; if (up && career.tier < SERIES.length - 1) { news(`${meName()} moves up to the ${SERIES[career.tier + 1].n}`); career.tier++; if (career.tier === SERIES.length - 1) unlock('careerTop'); } newCareerSeason(); saveCareer(); }
function buyUpgrade(id) { const lv = career.up[id], cost = UP_COST[lv]; if (lv >= UP_MAX || career.money < cost) { beep(200, .1); return; } if (capOn() && (career.spent || 0) + cost > capOf()) { beep(200, .1); toasts.push({ t: '💰  Over the budget cap', sub: `${money(Math.max(0, capOf() - (career.spent || 0)))} left to spend this season`, at: performance.now() }); return; } career.money -= cost; career.spent = (career.spent || 0) + cost; career.up[id]++; saveCareer(); beep(1046, .12, 'triangle', .07); }
// ---- Budget cap (Rules > Career > Budget): one spending limit a season, for the upgrades and the crash repairs. Repairs are
// billed after every race (a big shunt costs more than a dented nose; in a team's car the team pays). Go over the cap and
// it's a fine (twice the overspend) or points docked (one for every $2,000 over).
const CAP_BASE = [36000, 64000, 100000, 150000];
const capOn = () => !!career && (opts.budgetCap ?? 2) > 0;
const capOf = () => Math.round(CAP_BASE[career.tier] * [0, .7, 1, 1.5][opts.budgetCap ?? 2] * PAY_K() / 1000) * 1000;
function careerBills() { // (a career race's points are in: the repair bill, and the cap)
  const d = Math.min(1.6, (car && car.dmgTot || 0) + (car && car.out && car.fire ? .6 : 0)), rep = (opts.repairs ?? 1) && car && !career.contract ? Math.round(d * 9000 * SERIES[career.tier].pay * PAY_K() / 100) * 100 : 0;
  career.bill = { rep, pen: null };
  if (rep) { career.money -= rep; career.spent = (career.spent || 0) + rep; }
  const over = capOn() ? (career.spent || 0) - capOf() - (career.capPaid || 0) : 0;
  if (over <= 0) return;
  career.capPaid = (career.capPaid || 0) + over;
  if ((opts.budgetPen ?? 0) === 0) { const fine = over * 2; career.money -= fine; career.bill.pen = { fine }; news(`${meName()} fined ${money(fine)} for breaking the budget cap`); say(`💰 Over the budget cap: a ${money(fine)} fine`, '#ff9f43'); }
  else { const pts = Math.max(1, Math.ceil(over / 2000)); season.pts.You = (season.pts.You || 0) - pts; career.bill.pen = { pts }; news(`${meName()} docked ${pts} point${pts > 1 ? 's' : ''} for breaking the budget cap`); say(`💰 Over the budget cap: ${pts} point${pts > 1 ? 's' : ''} docked`, '#ff9f43'); }
}
let careerSure = 0; // (retiring takes a second click)
function drawCareer(L, top) {
  const h = VH - top - 26, R = L + 460;
  if (!career) { // no career yet
    panel(L, top, 850, h, 14);
    txt('🏆  CAREER', L + 30, top + 50, F(26, true), '#fff');
    wrap('Start at the bottom, in the Club Cup, in a tired old car. Race for prize money, spend it on the engine, the brakes, the aero and the tyres, and finish in the top three of a season to move up: GT Challenge, GT3 Masters, and finally World Endurance, the long races into the night. The same rivals all season, and they remember who hit them.', L + 30, top + 90, 790, 22, F(15), '#d6dbe0');
    SERIES.forEach((s, i) => { txt(`${i + 1}. ${s.n}`, L + 30, top + 220 + i * 28, F(15, true), ACC); txt(s.desc, L + 230, top + 220 + i * 28, F(13), '#c8ced6'); });
    txt(`You race as ${opts.pname || 'You'}, #${opts.num}, in the ${MODELS[opts.model | 0].n} car (the Garage tab changes these).`, L + 30, top + h - 80, F(13), DIM);
    button('▶  START A CAREER', L + 850 - 290, top + h - 64, 260, 44, () => { newCareer(); beep(880, .15, 'triangle', .07); }, true);
    return;
  }
  const s = SERIES[career.tier], cs = career.season;
  panel(L, top, 440, h, 14);
  txt(`SEASON ${career.seasonN} · ${s.n.toUpperCase()}`, L + 22, top + 34, F(17, true), '#fff');
  txt(money(career.money), L + 418, top + 34, F(17, true), GOOD, 'right');
  if (career.review) { // the season's over: how it went, and what next
    const r = career.review;
    txt(r.champ ? '🏆  CHAMPION!' : `You finished P${r.pos} of ${r.of}`, L + 220, top + 100, F(26, true), r.champ ? ACC : '#fff', 'center');
    if (r.purse) txt(`End-of-season prize: ${money(r.purse)}`, L + 220, top + 130, F(14), GOOD, 'center');
    if (r.sp) txt(`${r.sp.n}: goal met in ${r.sp.met} of ${r.sp.of} races${r.sp.bonus ? ` · season bonus ${money(r.sp.bonus)}` : ''}`, L + 220, top + 152, F(13), r.sp.bonus ? GOOD : DIM, 'center');
    const promoN = ['The champion', 'The top three', 'The top five'][opts.careerPromo ?? 1];
    if (!r.renew && !career.contract && !(career.contractOffers && career.contractOffers.length)) wrap(r.promo ? `That's a promotion: the ${SERIES[career.tier + 1].n} want you. Move up, or have another season in the ${s.n}?` : career.tier === SERIES.length - 1 ? 'You are at the top of the ladder. Another season?' : `${promoN} move up. Another go at the ${s.n}?`, L + 30, top + 170, 380, 20, F(14), '#d6dbe0');
    if (r.ct) txt(`${r.ct.team}: ${CT_TARGETS.find(t => t[0] === r.ct.target)[1].toLowerCase()} ${r.ct.ok ? '✓' : '✗'}. ${r.ct.end}`, L + 220, top + 172, F(12.5, true), r.ct.ok ? GOOD : BAD, 'center');
    const offers = [...(r.renew ? [r.renew] : []), ...(career.contractOffers || [])];
    if (career.contract) button(`▶  Season ${career.contract.season} with ${career.contract.team}`, L + 30, top + 240, 380, 40, () => careerNextSeason(false), true);
    else if (offers.length) { // (drive for a team, or stay independent)
      txt('CONTRACT OFFERS', L + 22, top + 206, F(11, true), INFO);
      offers.slice(0, 3).forEach((o, i) => {
        const yy = top + 214 + i * 64, t = CT_TARGETS.find(x => x[0] === o.target)[1];
        ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(L + 14, yy, 412, 58, 10); ctx.fill();
        txt(`${o.team}${o === r.renew ? ' (again)' : ''}`, L + 26, yy + 20, F(14, true), '#fff'); txt(`${SERIES[o.tier].n} · ${o.seasons} season${o.seasons > 1 ? 's' : ''} · ${money(o.salary)} a race + ${Math.round(o.share * 100)}% of the prize`, L + 26, yy + 36, F(11), '#c8ced6');
        txt(`Car: engine ${o.car.eng} · brakes ${o.car.brk} · aero ${o.car.aero} · tyres ${o.car.tyre}  ·  ${t}`, L + 26, yy + 51, F(10.5), DIM);
        button('Sign', L + 342, yy + 14, 74, 28, () => signContract(o), true);
      });
      const by = top + 214 + Math.min(3, offers.length) * 64 + 6;
      if (r.promo) button(`⬆  Independent: move up to the ${SERIES[career.tier + 1].n}`, L + 14, by, 412, 30, () => careerNextSeason(true));
      button(`↻  Independent: another season in the ${s.n}`, L + 14, by + (r.promo ? 36 : 0), 412, 30, () => careerNextSeason(false));
    } else {
      if (r.promo) button(`⬆  Move up to the ${SERIES[career.tier + 1].n}`, L + 30, top + 240, 380, 40, () => careerNextSeason(true), true);
      button(`↻  Another season in the ${s.n}`, L + 30, top + (r.promo ? 292 : 240), 380, 36, () => careerNextSeason(false), !r.promo);
    }
  } else { // the next round, and the championship so far
    const k = cs.round + (cs.awarded ? 1 : 0), ti = cs.tracks[k], wx = cs.wx[k];
    txt(`ROUND ${k + 1} OF ${cs.tracks.length}`, L + 22, top + 66, F(11, true), INFO);
    txt(`${TRACKS[ti].name}${cs.revs[k] ? ' Reverse' : ''}`, L + 22, top + 90, F(20, true), ACC);
    txt(`${s.endur ? '10-minute endurance race' : s.laps + ' laps'} · ${s.rivals} rivals · ${WEATHER[wx]} · ${DIFF[s.diff].n} AI`, L + 22, top + 112, F(13), '#c8ced6');
    button('▶  RACE', L + 290, top + 72, 128, 40, () => withTip(careerRace), true);
    if (career.offers && !career.sponsor && cs.round === 0 && !cs.awarded && opts.sponsors !== 0) { // (the season's sponsor: pick one)
      txt('SPONSORS: PICK ONE FOR THE SEASON', L + 22, top + 146, F(11, true), INFO);
      career.offers.forEach((o, i) => {
        const yy = top + 158 + i * 76, g = SP_GOALS.find(x => x.id === o.g);
        ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(L + 14, yy, 412, 68, 10); ctx.fill();
        txt(o.n, L + 28, yy + 24, F(16, true), '#fff'); txt(`+${money(o.fee)} to sign`, L + 300, yy + 24, F(12, true), GOOD, 'right');
        txt(`${money(o.per)} every race you:`, L + 28, yy + 44, F(12), DIM); txt(g.t, L + 28, yy + 60, F(12.5, true), ACC);
        button('Sign', L + 318, yy + 18, 96, 32, () => signSponsor(o), true);
      });
      button('No sponsor this season', L + 14, top + 390, 200, 26, () => { career.offers = null; saveCareer(); });
    } else {
    if (career.sponsor) { const sp = career.sponsor, g = SP_GOALS.find(x => x.id === sp.g); txt(`🤝 ${sp.n}: ${g.t.toLowerCase()} (${money(sp.per)}) · ${sp.met} of ${sp.of}`, L + 22, top + h - 42, F(12), '#9cf'); }
    txt('CHAMPIONSHIP', L + 22, top + 146, F(11, true), INFO);
    const table = champTable(cs), names = table.length ? table.map(t => t[0]) : ['You', ...cs.drivers.lineup];
    const show = names.slice(0, 10); if (!show.includes('You')) show.push('You');
    show.forEach((n, i) => {
      const yy = top + 168 + i * 22, pos = names.indexOf(n) + 1, me = n === 'You';
      if (me) { ctx.fillStyle = 'rgba(255,216,74,.12)'; ctx.fillRect(L + 14, yy - 15, 412, 20); }
      ctx.fillStyle = me ? myCol() : nameCol(n); ctx.fillRect(L + 44, yy - 10, 4, 12);
      txt(String(pos), L + 36, yy, F(13, true), DIM, 'right'); txt(dn(n) + ((opts.rookies ?? 1) && cs.rookies && cs.rookies.includes(n) ? ' 🔰' : ''), L + 56, yy, F(14, me), me ? ACC : '#fff');
      txt(`${cs.pts[n] || 0} pts`, L + 418, yy, F(13), '#d0d5db', 'right');
    });
    }
    if (testDue()) button(`🧪  TEST DAY at ${TRACKS[ti].name}${cs.revs[k] ? ' Reverse' : ''}: try an upgrade before you buy it`, L + 14, top + h - 82, 412, 30, startTest);
    else if (career.lastTest && career.lastTest.k === k) { const b = career.lastTest.b, base = b[0]; txt(fitName('🧪 Test day: ' + (b.every(t => t == null) ? 'no clean laps' : b.map((t, i) => t == null ? null : `${i ? UPGRADES[i - 1].n.split(' ')[0] + ' +1' : 'your car'} ${t.toFixed(2)}${i && base != null ? ` (${t - base < 0 ? '' : '+'}${(t - base).toFixed(2)})` : ''}`).filter(Boolean).join(' · ')), 412, F(11.5)), L + 22, top + h - 64, F(11.5), '#9cf'); } // (what the test day showed)
    if (career.last) txt(`Last race: P${career.last.p} at ${career.last.track} · +${money(career.last.prize + career.last.bonus + (career.last.sp ? career.last.sp.pay : 0))}${career.last.bonus || (career.last.sp && career.last.sp.pay) ? ' (with bonuses)' : ''}${career.last.rep ? ` · repairs −${money(career.last.rep)}` : ''}`, L + 22, top + h - 20, F(12), DIM);
  }
  // your car: the upgrades
  panel(R, top, 390, h, 14);
  const ctr = career.contract; txt(ctr ? `${ctr.team.toUpperCase()}'S CAR` : 'YOUR CAR', R + 20, top + 34, F(17, true), '#fff'); txt(MODELS[opts.model | 0].n, R + 370, top + 34, F(13), DIM, 'right');
  const p = careerPerf();
  [['Top speed', p.top / s.k], ['Acceleration', p.acc / s.k], ['Braking', p.brake], ['Cornering', (p.steer + p.grip) / 2]].forEach(([n, v], i) => {
    const yy = top + 64 + i * 22; txt(n, R + 20, yy, F(12), DIM); bar(R + 120, yy - 8, 190, 6, (v - .9) / .4, v >= 1 ? GOOD : ACC); txt(Math.round(v * 100) + '%', R + 370, yy, F(12, true), '#fff', 'right');
  });
  txt('(100% = the series car)', R + 20, top + 160, F(11), DIM);
  if (capOn()) { const sp = career.spent || 0; txt(`💰 Budget cap: ${money(sp)} of ${money(capOf())}`, R + 370, top + 160, F(11, true), sp > capOf() ? BAD : sp > capOf() * .8 ? PAL.warm : '#9fe0a0', 'right'); } // (this season's spending)
  if (ctr) wrap(`You drive for ${ctr.team} (season ${ctr.season} of ${ctr.seasons}): ${money(ctr.salary)} a race and ${Math.round(ctr.share * 100)}% of the prize money. Their target: ${CT_TARGETS.find(t => t[0] === ctr.target)[1].toLowerCase()}. Your own car waits in the garage: upgrade it for when you're independent again.`, R + 20, top + 178, 350, 16, F(11.5), '#9cf');
  UPGRADES.forEach((u, i) => {
    const yy = top + (ctr ? 236 : 190) + i * (ctr ? 52 : 62), lv = career.up[u.id], cost = UP_COST[lv], can = lv < UP_MAX && career.money >= cost && !(capOn() && (career.spent || 0) + cost > capOf());
    ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(R + 12, yy, 366, 54, 10); ctx.fill();
    txt(`${u.ic}  ${u.n}`, R + 24, yy + 21, F(14, true), '#fff');
    for (let d = 0; d < UP_MAX; d++) { ctx.fillStyle = d < lv ? ACC : 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(R + 30 + d * 14, yy + 38, 4.5, 0, 7); ctx.fill(); }
    txt(u.desc, R + 104, yy + 42, F(10.5), '#aab2bc');
    if (lv >= UP_MAX) txt('MAXED', R + 364, yy + 22, F(12, true), GOOD, 'right');
    else button(money(cost), R + 262, yy + 6, 104, 26, () => buyUpgrade(u.id), can);
  });
  txt(`${career.races} races · ${career.wins} wins · ${career.podiums} podiums · ${career.titles} titles`, R + 20, top + h - 48, F(12), '#c8ced6');
  const sure = performance.now() < careerSure;
  button(sure ? 'Click again to retire' : 'Retire (start over)', R + 20, top + h - 36, 170, 26, () => { if (!sure) { careerSure = performance.now() + 4000; return; } hof().careers.push({ started: career.started, ended: Date.now(), seasons: career.seasonN, tier: career.tier, races: career.races, wins: career.wins, podiums: career.podiums, titles: career.titles, money: career.money, name: opts.pname || 'You' }); saveStats(); career = null; saveCareer(); careerSure = 0; });
}
MENU_KEYS.career = e => { if (e.key === 'Enter' || e.key === ' ') { if (!career) newCareer(); else if (!career.review) withTip(careerRace); } };
hotLaps();
