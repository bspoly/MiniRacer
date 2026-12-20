// ---- Stats and achievements: your career, saved in this browser ----
const STATS_KEY = 'miniRacerStats';
const stats = { races: 0, wins: 0, podiums: 0, poles: 0, fastLaps: 0, laps: 0, km: 0, overtakes: 0, wrecks: 0, champs: 0, sprintWins: 0, elimWins: 0,
                records: 0, react: null, streak: 0, tracks: {}, ach: {} };
try { Object.assign(stats, JSON.parse(localStorage.getItem(STATS_KEY)) || {}); } catch (e) {}
const saveStats = () => { try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) {} };
const ACH = [ // id, name, how you get it
  ['first', 'Lights out', 'Finish a race'], ['win', 'Winner', 'Win a race'], ['podium', 'Podium', 'Finish in the top 3'],
  ['hattrick', 'Hat-trick', 'Win 3 races in a row'], ['fromBack', 'From the back', 'Win from last on the grid (6+ cars)'],
  ['pole', 'Pole position', 'Take pole in qualifying'], ['q3', 'Knockout king', 'Take pole in knockout qualifying'],
  ['fastLap', 'Purple patch', 'Set the fastest lap of a race'], ['slam', 'Grand slam', 'Pole, the win and the fastest lap in one weekend'],
  ['clean', 'Clean sheet', 'Win without touching a wall or a car'], ['pitWin', 'Pit perfect', 'Win a race after a pit stop'],
  ['sprint', 'Sprint king', 'Win a sprint race'], ['elim', 'Last one standing', 'Win an elimination race'],
  ['champ', 'Champion', 'Win a championship'], ['sweep', 'Total domination', 'Win every round of a championship (3+)'],
  ['giant', 'Giant killer', 'Win against 39 or more rivals'], ['rain', 'Singing in the rain', 'Win in the wet'],
  ['night', 'Night rider', 'Win a race at night'], ['fog', 'Fog lights', 'Win a race in the fog'],
  ['reverse', 'Wrong way round', 'Win on a reverse layout'], ['react', 'Lightning reflexes', 'React to the lights in under 0.20s'],
  ['record', 'Record breaker', 'Beat a lap record'], ['ghost', 'Ghostbuster', "Beat a friend's ghost"],
  ['nemesis', 'Nemesis', 'Make an AI driver furious with you'], ['suzuka', 'Crossover', 'Drive a lap of Suzuka'],
  ['tourist', 'Tourist', 'Race on every track'], ['globe', 'Globetrotter', 'Win on every track'],
  ['century', 'Centurion', 'Drive 100 laps'], ['marathon', 'Marathon', 'Drive 1,000 km'], ['overtaker', 'Overtaker', 'Make 100 overtakes'],
  ['school', 'Graduate', 'Earn a medal in every driving school lesson'], ['allGold', 'Golden laps', 'Gold on every hot lap'], ['week', 'Every day', 'Win a daily challenge medal 7 days running'],
  ['teamChamp', 'Team player', "Win the teams' championship"], ['career1', 'Pro driver', 'Win a race in your career'], ['careerTitle', 'Title winner', 'Win a career championship'], ['careerTop', 'Top of the ladder', 'Reach World Endurance in your career'], ['watcher', 'Armchair fan', 'Watch a whole race in Spectate'], ['jump', 'Too eager', 'Jump the start'], ['wreck', 'Write-off', 'Destroy your car'], ['roty', 'Rookie of the year', 'Be the best rookie in a championship'],
];
let toasts = [], statsDone = false; // (statsDone: this race is already counted)
// ---- XP and levels: everything you do earns XP (laps, overtakes, finishing, wins, poles, clean races, medals, achievements,
// titles); levels bring a title (Rookie, Club racer... Legend) and, at levels 3, 6, 10, 15 and 20, a new livery pattern
// (Options > Profile: everything unlocked now, if you'd rather). Shown on the results, the Race tab and Records.
const LV_TITLES = [[1, 'Rookie'], [3, 'Club racer'], [6, 'Racer'], [10, 'Pro'], [15, 'Ace'], [20, 'Champion'], [30, 'Legend']];
const xpFor = L => 75 * L * (L + 1); // (the XP it takes to reach level L + 1)
const lvOf = xp => { let L = 1; while (xp >= xpFor(L)) L++; return L; };
const titleOf = L => LV_TITLES.filter(t => L >= t[0]).pop()[1];
const LV_REWARDS = { 3: 14, 6: 15, 10: 16, 15: 17, 20: 18 }; // (level: the livery pattern it unlocks)
const livLevel = p => +(Object.keys(LV_REWARDS).find(k => LV_REWARDS[k] === p) || 0);
const ACH_LIV = { 19: 'night', 20: 'rain', 21: 'champ', 22: 'ghost', 23: 'fastLap', 24: 'react', 25: 'tourist', 26: 'sweep', 27: 'overtaker', 28: 'hattrick' }; // (collectible liveries: the achievement that brings each)
const livAch = p => ACH_LIV[p] ? ACH.find(a => a[0] === ACH_LIV[p]) : null, achLiv = id => +(Object.keys(ACH_LIV).find(k => ACH_LIV[k] === id) ?? -1);
const livUnlocked = p => p < 14 || opts.unlockAll === 1 || (ACH_LIV[p] ? !!stats.ach[ACH_LIV[p]] : lvOf(stats.xp || 0) >= livLevel(p));
const MEDAL_XP = [0, 50, 100, 150];
let xpRace = null; // (this session's XP: { total, items: [[what, xp]] })
function addXp(n, why) {
  if (!n || simulating) return;
  const before = lvOf(stats.xp || 0); stats.xp = (stats.xp || 0) + n;
  if (xpRace) { xpRace.total += n; const it = xpRace.items.find(i => i[0] === why); if (it) it[1] += n; else xpRace.items.push([why, n]); }
  const after = lvOf(stats.xp);
  if (after > before && opts.xpOn !== 0) { const rw = LV_REWARDS[after]; toasts.push({ t: `⭐  Level ${after}: ${titleOf(after)}`, sub: rw != null && opts.unlockAll !== 1 ? `New livery pattern: ${LIVERIES[rw]} (Garage > Livery)` : `${(xpFor(after) - stats.xp).toLocaleString()} XP to level ${after + 1}`, at: performance.now() }); beep(1175, .2, 'triangle', .07); }
  saveStats();
}
function xpBar(x, y, w, big) { // your level, title and progress to the next
  const xp = stats.xp || 0, Lv = lvOf(xp), lo = Lv > 1 ? xpFor(Lv - 1) : 0, hi = xpFor(Lv);
  txt(`Level ${Lv} · ${titleOf(Lv)}`, x, y, F(big ? 15 : 12.5, true), ACC);
  bar(x, y + 6, w, big ? 6 : 4, (xp - lo) / (hi - lo), ACC); txt(`${(xp - lo).toLocaleString()} / ${(hi - lo).toLocaleString()} XP`, x + w, y, F(big ? 12 : 10.5), DIM, 'right');
}
// ---- Hall of fame (Records): every title you win goes in the trophy cabinet; every career you retire from is kept; and the
// dates of your firsts (first race, first win, first pole...) and your best runs.
function hof() { return stats.hof || (stats.hof = { titles: [], careers: [], firsts: {} }); }
function firstTime(k) { const f = hof().firsts; if (!f[k]) { f[k] = Date.now(); saveStats(); } }
function hofTitle(kind, detail) { hof().titles.push({ at: Date.now(), kind, detail, track: T ? T.label : '' }); saveStats(); }
// ---- The drivers: a helmet portrait each (their colours, their number), and a bio: where they're from, their age, their
// racing style, a favourite track, what they say; and your record against them (Records > Drivers). The friends' bios
// stick to the racing.
const NATIONS = ['British', 'Australian', 'American', 'German', 'French', 'Italian', 'Japanese', 'Brazilian', 'Spanish', 'Dutch', 'Canadian', 'New Zealander', 'Belgian', 'Mexican', 'Finnish', 'South African', 'Austrian', 'Swedish', 'Danish', 'Argentinian'];
const P_QUOTES = { 'Late braker': ['The braking zone is where races are won.', 'If there is a gap, I am going for it.'], 'Rocket starter': ['Give me five red lights and I am gone.', 'The first corner is my favourite corner.'],
  'Smooth operator': ['Smooth is fast.', 'Look after the tyres and the tyres look after you.'], Hothead: ["Don't touch my car.", 'I race hard. If you do not like it, stay out of my way.'],
  'Rain master': ['Bring on the rain.', 'Wet track, big smile.'], Rookie: ['Just happy to be here. And to beat everyone.', 'Learning every lap.'],
  'Tyre whisperer': ['One stop? I can do none.', 'Everybody else pits. I keep going.'], 'The Wall': ['Nobody gets past me.', 'You want this place? Come and take it.'],
  Veteran: ["I've seen it all. Twice.", 'Patience wins championships.'], 'Qualifying ace': ['Give me one lap.', 'Pole position is a state of mind.'] };
function bioOf(name) {
  const R = rng(nameHash(name) + 4321), p = persona(name), friend = FRIENDS.includes(name), q = P_QUOTES[p.n] || ['Let us race.'];
  const nat = NATIONS[(R() * NATIONS.length) | 0], age = 19 + ((R() * 18) | 0), fav = TRACKS[(R() * TRACKS.length) | 0].name, quote = q[(R() * q.length) | 0];
  return { name, friend, nat: friend ? null : nat, age: friend ? null : age, p, fav, quote, num: numOf(name), col: nameCol(name), liv: aiLivery(name, nameCol(name)) };
}
function drawHelmet(x, y, r, col, c2, num, h) { // a helmet from the front: the shell in their colour, its design (h.pat: HELM_PATS) in c2, the visor (h.v: VISORS), their number
  const [cr, cg, cb] = cssRgb(col), lite = `rgb(${Math.min(255, cr + 70)},${Math.min(255, cg + 70)},${Math.min(255, cb + 70)})`, dark = `rgb(${cr * .55 | 0},${cg * .55 | 0},${cb * .55 | 0})`, pat = h && h.pat || 0;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x + r * .08, y + r * .12, r * .9, r * .96, 0, 0, 7); ctx.fill();
  const shell = () => { ctx.beginPath(); ctx.ellipse(x, y, r * .86, r * .93, 0, 0, 7); };
  const g = ctx.createRadialGradient(x - r * .35, y - r * .45, r * .08, x, y, r); g.addColorStop(0, lite); g.addColorStop(.6, col); g.addColorStop(1, dark);
  ctx.fillStyle = g; shell(); ctx.fill();
  ctx.save(); shell(); ctx.clip();
  ctx.fillStyle = c2 || '#fff';
  const poly = pts => { ctx.beginPath(); pts.forEach(([u, v], k) => k ? ctx.lineTo(x + u * r, y + v * r) : ctx.moveTo(x + u * r, y + v * r)); ctx.closePath(); ctx.fill(); };
  const star = (u, v, s) => { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? s * .45 : s; ctx.lineTo(x + (u + Math.cos(a) * q) * r, y + (v + Math.sin(a) * q) * r); } ctx.closePath(); ctx.fill(); };
  if (pat === 0) ctx.fillRect(x - r * .13, y - r, r * .26, r * .95); // a stripe over the top
  else if (pat === 2) ctx.fillRect(x, y - r, r, r * 2); // halves
  else if (pat === 3) for (const [u, v, s] of [[0, -.68, .2], [-.5, -.44, .15], [.5, -.44, .15], [-.68, .06, .13], [.68, .06, .13]]) star(u, v, s); // stars
  else if (pat === 4) poly([[-1, .5], [-.92, -.1], [-.74, .18], [-.6, -.46], [-.42, .04], [-.28, -.64], [-.12, .08], [0, -.52], [.12, .08], [.28, -.64], [.42, .04], [.6, -.46], [.74, .18], [.92, -.1], [1, .5], [1, 1], [-1, 1]]); // flames, up from the chin
  else if (pat === 5) for (let i = -5; i < 5; i++) for (let j = 0; j < 2; j++) { if ((i + j) & 1) ctx.fillRect(x + i * r * .2, y - r * .62 + j * r * .2, r * .2, r * .2); } // a chequered band
  else if (pat === 6) ctx.fillRect(x - r, y - r * .5, r * 2, r * .2); // a ring round it
  else if (pat === 7) poly([[-.55, -.88], [.08, -.88], [-.1, -.44], [.44, -.44], [-.26, .42], [-.04, -.16], [-.5, -.16]]); // a lightning bolt
  else if (pat === 8) poly([[-.64, -.08], [0, -.88], [.64, -.08], [.38, -.08], [0, -.52], [-.38, -.08]]); // an arrow, up
  else if (pat === 9) for (const [u, v] of [[-.5, -.6], [.1, -.76], [.55, -.46], [-.15, -.36], [.3, -.12], [-.66, -.14], [.72, .16], [-.42, .16]]) { ctx.beginPath(); ctx.arc(x + u * r, y + v * r, r * .1, 0, 7); ctx.fill(); } // dots
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x - r, y + r * .5, r * 2, r); // (the chin bar, in shade)
  ctx.restore();
  ctx.fillStyle = visorFill(h ? h.v | 0 : 0, x - r * .64, r * 1.28); ctx.beginPath(); ctx.roundRect(x - r * .64, y - r * .06, r * 1.28, r * .44, r * .2); ctx.fill(); // the visor
  ctx.fillStyle = 'rgba(200,225,255,.3)'; ctx.beginPath(); ctx.roundRect(x - r * .5, y + r * .01, r * .5, r * .09, r * .05); ctx.fill();
  if (num != null) { ctx.font = F(Math.max(8, r * .36), true); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.5, r * .08); ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(String(num), x, y - r * .38); ctx.fillStyle = '#fff'; ctx.fillText(String(num), x, y - r * .38); }
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(1, r * .04); shell(); ctx.stroke();
}
// ---- News (Records > News, and a ticker across the top of the menu): headlines from your racing: wins, podiums, comebacks,
// carnage, rain, champions, interviews, sponsors, contracts, promotions.
function news(h, sub = '') { if (simulating) return; const n = stats.news || (stats.news = []); n.unshift({ at: Date.now(), h, sub }); if (n.length > 40) n.length = 40; saveStats(); }
const meName = () => opts.pname || 'You';
function raceNews(pos, grid) { // (after a race: what the papers say)
  const tr = T.name, me = meName(), res = result(), w = res[0], wrecks = cars.filter(c => c.out && !c.elim).length;
  if (mode === 'spectate') { news(anyOf([`${w.name} wins at ${tr}`, `Victory for ${w.name} at ${tr}`, `${w.name} takes the flag at ${tr}`]), `${cars.length} cars · ${LAPS} laps`); return; }
  if (pos === 1) news(grid - pos >= 5 ? `${me} charges from P${grid} to win at ${tr}` : anyOf([`${me} wins at ${tr}`, `${me} storms to victory at ${tr}`, `Victory for ${me} at ${tr}`, `${me} is unstoppable at ${tr}`]), `From P${grid} · ${LAPS} laps · ${cars.length} cars`);
  else if (pos && pos <= 3) news(`${me} on the podium at ${tr}`, `P${pos}, behind ${w.name}`);
  else news(anyOf([`${w.name} wins at ${tr}`, `${w.name} takes victory at ${tr}`]), pos ? `${me} finishes P${pos}${grid - pos >= 4 ? ` after starting P${grid}` : ''}` : `${me} retires`);
  if (wrecks >= 2) news(`Carnage at ${tr}: ${wrecks} cars out`, 'A race of attrition');
  if (raceWet && pos === 1) news(`${me} masters the rain at ${tr}`);
}
// ---- Push to pass (Rules > Cars): extra power for as long as it's on (B, or X on a gamepad: press again to save the rest),
// from an allowance of seconds for the race. The AI use theirs to attack a car just ahead on a straight, and to defend
// from one using its own. Not on the first lap (unless the rules say), and not under yellows or the safety car.
const P2P_K = () => [0, .05, .08, .12][opts.p2p ?? 0], P2P_TOTAL = () => [20, 40, 60, 100][opts.p2pTime ?? 2] * 60;
const p2pLeft = c => c.p2p ?? P2P_TOTAL();
const p2pOk = c => !!P2P_K() && racing() && step > GO && (opts.p2pLap1 === 1 || c.laps >= 1) && !sc && !fcy && !redFlag && !rolling && !c.inPit && !c.pitting && !c.done && !c.out && p2pLeft(c) > 0;
function p2pTick(c) { // (the boost burns while it's on; the AI decide when)
  if (c.p2pOn) { if (!p2pOk(c) || (c.p2pUntil && step > c.p2pUntil)) { c.p2pOn = false; c.p2pUntil = 0; } else { c.p2p = p2pLeft(c) - 1; if (c.p2p <= 0) { c.p2pOn = false; if (c === car) { flash = '⚡ Push to pass: all used'; flashT = 90; } } } }
  if (c.cfg && opts.p2pAI !== 0 && !c.p2pOn && step % 20 === 0 && p2pOk(c) && safe[c.idx] >= 10 && (p2pLeft(c) / P2P_TOTAL() > 1 - (c.laps + 1) / LAPS - .1 || LAPS - c.laps <= 1)) { // (the AI: a car just ahead on a straight, or one behind using theirs)
    const ahead = cars.find(o => o !== c && !o.out && o.idx != null && ((o.idx - c.idx + N) % N) * 15 < 110 && ((o.idx - c.idx + N) % N) > 0 && Math.abs(o.f - c.f) < 1.2);
    const behind = cars.find(o => o !== c && o.p2pOn && ((c.idx - o.idx + N) % N) > 0 && ((c.idx - o.idx + N) % N) * 15 < 90);
    if ((ahead && Math.random() < .35 * ((c.cfg.agg || .5) + .3)) || (behind && Math.random() < .5)) { c.p2pOn = true; c.p2pUntil = step + (120 + Math.random() * 180 | 0); if (ahead && Math.random() < .3) chatter(`⚡ ${c.name} hits push-to-pass on ${ahead === car ? 'you' : ahead.name}!`, '#8cf'); }
  }
}
function unlock(id) {
  if (stats.ach[id] || simulating) return;
  stats.ach[id] = Date.now(); saveStats(); addXp(100, 'Achievement');
  const a = ACH.find(x => x[0] === id);
  const last = toasts[toasts.length - 1]; // (several at once: they queue up, a moment apart)
  toasts.push({ t: `🏆  ${a[1]}`, sub: a[2], at: Math.max(performance.now(), last ? last.at + 1600 : 0) });
  const lp = achLiv(id); if (lp >= 0 && opts.unlockAll !== 1) toasts.push({ t: `🎨  Livery collected: ${LIVERIES[lp]}`, sub: 'Yours to use: Garage > Livery editor', at: toasts[toasts.length - 1].at + 1600 });
}
function raceStats() { // once per race you drove in (or watched to the end)
  ccRecord(); // (the commentators' book)
  if (leagueDirty && opts.leagueAuto !== 0 && leagueUrl()) setTimeout(leagueSync, 500);
  if (mode === 'spectate') { unlock('watcher'); raceNews(0, 0); return; }
  const pos = car.done ? result().indexOf(car) + 1 : 0, won = pos === 1, tr = stats.tracks[T.name] || (stats.tracks[T.name] = { r: 0, w: 0 });
  stats.races++; tr.r++; raceNews(pos, car.posHist[0] || pos);
  if (mode === 'race') { const res = result(), me = res.indexOf(car), dr = stats.drivers || (stats.drivers = {}); for (const c of cars) { if (c === car) continue; const d = dr[c.name] || (dr[c.name] = { r: 0, ahead: 0, w: 0 }); d.r++; if (d.beef) { d.beef = +(d.beef * [1, .6, .85][opts.aiMemory ?? 1]).toFixed(3); if (d.beef < .05) delete d.beef; } /* (memories fade, race by race) */ if (me >= 0 && res.indexOf(c) > me) d.ahead++; if (res[0] === c) d.w++; } } // (you against each driver)
  if (car.done) { firstTime('race'); if (pos === 1) firstTime('win'); if (pos && pos <= 3) firstTime('podium'); if (weekend.pole) firstTime('pole'); unlock('first'); addXp(60 + Math.max(0, cars.length - pos) * 8 + (pos === 1 ? 100 : pos <= 3 ? 50 : 0), 'Finishing P' + pos); } // (the race: finishing, and where)
  pbRace(pos); // (personal bests)
  if (car.done && !hits && !car.touched && !penOf(car)) addXp(50, 'A clean race');
  if (weekend.pole) addXp(40, 'Pole position');
  if (pos && pos <= 3) { stats.podiums++; unlock('podium'); }
  if (raceFast.name === 'You') { stats.fastLaps++; unlock('fastLap'); addXp(30, 'Fastest lap'); }
  if (won) {
    stats.wins++; tr.w++; unlock('win'); if (++stats.streak >= 3) unlock('hattrick'); stats.bestStreak = Math.max(stats.bestStreak || 0, stats.streak);
    if (car.posHist[0] === cars.length && cars.length >= 6) unlock('fromBack');
    if (weekend.pole && raceFast.name === 'You') unlock('slam');
    if (!hits && !car.touched) unlock('clean');
    if (car.stops) unlock('pitWin');
    if (weekend.phase === 'sprint') { stats.sprintWins++; unlock('sprint'); }
    if (elim) { stats.elimWins++; unlock('elim'); }
    if (cars.length >= 40) unlock('giant');
    if (wet > .5 || opts.weather === 1) unlock('rain');
    if (opts.weather === 2) unlock('night'); if (opts.weather === 5) unlock('fog');
    if (T.rev) unlock('reverse');
  } else stats.streak = 0;
  if (TRACKS.every(t => stats.tracks[t.name])) unlock('tourist');
  if (TRACKS.every(t => (stats.tracks[t.name] || {}).w)) unlock('globe');
  if (stats.overtakes >= 100) unlock('overtaker');
  saveStats();
}
function drawToasts() { // achievements as they unlock, bottom centre, for a few seconds
  const now = performance.now(); toasts = toasts.filter(t => now - t.at < 5000);
  toasts.filter(t => now >= t.at).reverse().forEach((t, i) => { // (newest at the bottom)
    if (!t.shown) { t.shown = true; beep(1046, .12, 'triangle', .07); setTimeout(() => beep(1568, .2, 'triangle', .07), 130); }
    const age = now - t.at, w = 340, x = VW / 2 - w / 2, y = VH - 64 - i * 56;
    ctx.globalAlpha = Math.min(1, age / 250, (5000 - age) / 500);
    panel(x, y, w, 48, 12); ctx.strokeStyle = 'rgba(255,216,74,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x, y, w, 48, 12); ctx.stroke();
    txt(t.t, VW / 2, y + 21, F(15, true), ACC, 'center'); txt(t.sub, VW / 2, y + 39, F(12), '#cfd5dc', 'center');
  });
  ctx.globalAlpha = 1;
}
// The RECORDS tab: pages down the left (your career stats, the achievements, and more added by other parts of the game)
let recPage = 0;
const REC_PAGES = [
  ['Career stats', (x, y, w, h) => {
    txt('YOUR STATS', x + 24, y + 36, F(18, true), '#fff');
    if (opts.xpOn !== 0) xpBar(x + w - 330, y + 30, 300, true);
    [['Races', stats.races], ['Wins', stats.wins], ['Podiums', stats.podiums], ['Pole positions', stats.poles], ['Fastest laps', stats.fastLaps],
     ['Championships', stats.champs], ['Sprint wins', stats.sprintWins], ['Elimination wins', stats.elimWins], ['Laps driven', stats.laps],
     ['Distance', opts.mph ? `${Math.round(stats.km * .6214).toLocaleString()} miles` : `${Math.round(stats.km).toLocaleString()} km`], ['Overtakes', stats.overtakes], ['Best reaction', stats.react ? stats.react.toFixed(2) + 's' : '—'],
     ['Lap records', stats.records], ['Cars written off', stats.wrecks], ['Tracks raced', `${TRACKS.filter(t => stats.tracks[t.name]).length} / ${TRACKS.length}`]]
      .forEach(([k, v], i) => { const c = i < 8 ? 0 : 1, xx = x + 24 + c * (w / 2), yy = y + 78 + (i % 8) * 34; txt(k, xx, yy, F(14), DIM); txt(String(v), xx + w / 2 - 70, yy, F(16, true), '#fff', 'right'); });
  }],
  ['Achievements', (x, y, w, h) => {
    txt(`ACHIEVEMENTS  ${ACH.filter(a => stats.ach[a[0]]).length} / ${ACH.length}`, x + 24, y + 36, F(18, true), ACC);
    const cw = (w - 40) / 2, rh = Math.min(28, (h - 60) / Math.ceil(ACH.length / 2));
    ACH.forEach(([id, name, how], i) => {
      const cx = x + 20 + (i % 2) * cw, cy = y + 52 + Math.floor(i / 2) * rh, on = !!stats.ach[id];
      ctx.globalAlpha = on ? 1 : .42;
      txt(on ? '🏆' : '🔒', cx + 10, cy + 13, F(13), '#fff', 'center');
      txt(name, cx + 26, cy + 9, F(12.5, true), on ? ACC : '#e6e9ee'); txt(how + (achLiv(id) >= 0 ? `  ·  🎨 ${LIVERIES[achLiv(id)]}` : ''), cx + 26, cy + 20.5, F(10), '#aab2bc'); // (and the livery it brings)
      ctx.globalAlpha = 1;
    });
  }],
];
REC_PAGES.push(['Tipster', (x, y, w, h) => {
  const S = stats.tips;
  txt('🎟  TIPSTER', x + 24, y + 36, F(18, true), ACC);
  txt('Calling the podium before the races you watch (Spectate). Points only.', x + 24, y + 58, F(12), DIM);
  if (!S || !S.n) { txt('No tips yet: watch a race (Mode: Spectate) and call the podium before the start.', x + 24, y + 96, F(14), '#e6e9ee'); return; }
  [['Races tipped', S.n], ['Points', S.pts], ['Points a race', (S.pts / S.n).toFixed(1)], ['Best race', S.best], ['Spot on (all three)', S.exact]].forEach(([k, v], i) => { txt(k, x + 24, y + 96 + i * 26, F(14), DIM); txt(String(v), x + 290, y + 96 + i * 26, F(15, true), '#fff', 'right'); });
  txt('RECENT TIPS', x + 330, y + 90, F(11, true), INFO);
  (S.hist || []).slice(0, Math.floor((h - 120) / 38)).forEach((r, i) => { // (each: the track and the points; then the picks, how each one did)
    const yy = y + 114 + i * 38;
    txt(r.t.slice(0, 26), x + 330, yy, F(12.5, true), '#e6e9ee'); txt(`+${r.pts}`, x + w - 24, yy, F(13, true), r.pts ? ACC : DIM, 'right');
    txt(r.pick.map((n, k) => `${dn(n)} ${r.res[k] === n ? '✔' : r.res.includes(n) ? `P${r.res.indexOf(n) + 1}` : '✖'}`).join(' · '), x + 330, yy + 16, F(11.5), DIM);
  });
}]);let lbTrack = 0; // (the track and layout the leaderboard shows)
REC_PAGES.push(['Leaderboard', (x, y, w, h) => {
  const labels = lbLabels(); lbTrack = cyc(lbTrack, 0, labels.length); const label = labels[lbTrack], me = (opts.pname || '').trim() || 'You';
  txt('LEADERBOARD', x + 24, y + 36, F(18, true), '#fff');
  button('◀', x + w - 330, y + 16, 34, 28, () => lbTrack = cyc(lbTrack, -1, labels.length));
  txt(label, x + w - 180, y + 36, F(15, true), ACC, 'center');
  button('▶', x + w - 64, y + 16, 34, 28, () => lbTrack = cyc(lbTrack, 1, labels.length));
  let list = ((league && league.laps && league.laps[label]) || []).filter(e => e && e.n && isFinite(e.t)).map(e => ({ n: String(e.n).slice(0, 16), t: +e.t, car: e.car | 0 }));
  const mine = myBests()[label];
  if (mine != null && !list.some(e => e.n === me && e.t <= mine + 1e-4)) { list = list.filter(e => e.n !== me); list.push({ n: me, t: mine, car: opts.model | 0 }); }
  if (opts.lbFriends ?? 1) for (const [n, t] of Object.entries(friendBoard()[label] || {})) if (n !== me && !list.some(e => e.n === n && e.t <= t + 1e-4)) { list = list.filter(e => e.n !== n); list.push({ n, t, car: 0, fr: 1 }); } // (your friends' times, from their codes)
  list.sort((a, b) => a.t - b.t);
  const best = list[0] && list[0].t;
  list.slice(0, 14).forEach((e, i) => {
    const yy = y + 80 + i * 26, you = e.n === me;
    if (you) { ctx.fillStyle = 'rgba(255,216,74,.12)'; ctx.fillRect(x + 16, yy - 17, w - 32, 24); }
    txt(String(i + 1), x + 44, yy, F(14, true), i < 3 ? ['#e8c547', '#c9ced6', '#cf8a52'][i] : DIM, 'right');
    txt(e.n, x + 60, yy, F(15, you), you ? ACC : '#fff');
    txt(e.fr ? '👥 friend' : (MODELS[e.car] || MODELS[0]).n, x + w * .5, yy, F(12), DIM);
    txt(e.t.toFixed(3), x + w - 110, yy, F(15, true), i === 0 ? '#b98cff' : '#fff', 'right');
    if (i) txt('+' + (e.t - best).toFixed(3), x + w - 30, yy, F(12), DIM, 'right');
  });
  if (!list.length) wrap('No lap times on this track yet. Drive a lap (any mode) and your best shows here' + (leagueUrl() ? ', and goes up to your league.' : '.'), x + 24, y + 90, w - 48, 20, F(14), DIM);
  const lu = leagueUrl(), by = y + h - 30;
  txt(lu ? `League: ${opts.league.slice(0, 24)}` : list.some(e => e.fr) ? "Your times and your friends' (from their codes: Records > Friends). An online league: Options > Online." : 'Just your times. With your friends: Records > Friends, or an online league (Options > Online).', x + 24, by + 4, F(12, true), lu ? INFO : DIM);
  if (leagueMsg) txt(leagueMsg, x + 24, by - 18, F(12), leagueMsg[0] === '✖' ? BAD : GOOD);
  if (lu) button(leagueBusy ? 'Syncing…' : '⟳  Sync now', x + w - 150, by - 16, 130, 30, () => leagueSync());
}]);
REC_PAGES.push(['Replays', (x, y, w, h) => {
  txt('SAVED REPLAYS', x + 24, y + 36, F(18, true), '#fff');
  button('⤒  Open a replay file', x + w - 232, y + 16, 210, 30, loadReplayFile, true);
  const idx = replayIndex().slice().reverse();
  if (!idx.length) wrap(`None yet. After a race, watch the replay (V) and press 💾 Keep: up to ${RP_MAX} are kept here. ⤓ Download saves a replay as a file (.mrr) to keep, or to send to a friend: open it here with "Open a replay file".`, x + 24, y + 86, w - 48, 20, F(14), DIM);
  idx.forEach((r, i) => {
    const yy = y + 66 + i * 44; ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(x + 16, yy, w - 32, 38, 8); ctx.fill();
    txt(r.label, x + 30, yy + 17, F(14, true), '#fff'); txt(`${new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${r.laps} laps · ${r.n} cars${r.pos ? ' · you: P' + r.pos : ''} · ${r.kb} KB`, x + 30, yy + 32, F(11.5), DIM);
    button('▶ Watch', x + w - 250, yy + 5, 100, 28, () => watchSaved(r.id), true);
    button('⤓', x + w - 142, yy + 5, 44, 28, () => { let rp = null; try { rp = JSON.parse(localStorage.getItem('miniRacerReplay_' + r.id)); } catch (e) {} if (rp) downloadReplay(rp); });
    button('✕', x + w - 90, yy + 5, 44, 28, () => { if (confirm('Delete this replay?')) deleteSaved(r.id); clearKeys(); });
  });
}]);
// ---- Mods (Records > Mods): a mod file (.mrmod, plain JSON) brings tracks, liveries and helmets: open one there (or drop it
// on the game), and its tracks join your tracks, its liveries and helmets are a click away. Each mod can be switched off
// (its tracks leave the list until it's back on) or removed. Make a mod: your own tracks, livery and helmet in one file,
// to send to friends. The format: { "miniRacerMod": 1, "name", "by", "tracks": [track codes (MT1-...) or { n, s, r, w,
// cn }], "liveries": [{ "n", "colHex", "col2", "livery", "numStyle", "numCol", "decB", "decS" }], "helmets": [{ "n",
// "c1", "c2", "pat", "v" }] }.
const MOD_KEY = 'miniRacerMods', LIV_F = ['colHex', 'col2', 'livery', 'numStyle', 'numCol', 'decB', 'decS'];
let mods = (() => { try { const m = JSON.parse(localStorage.getItem(MOD_KEY)); return Array.isArray(m) ? m : []; } catch (e) { return []; } })(), modScroll = 0;
const saveMods = () => { try { localStorage.setItem(MOD_KEY, JSON.stringify(mods)); } catch (e) {} };
const isHex = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
function modLiv(l) { // (a livery from a file: only what the game knows, in range)
  if (!l || typeof l !== 'object') return null;
  const o = { n: String(l.n || 'Livery').slice(0, 24) };
  if (isHex(l.colHex)) o.colHex = l.colHex.toLowerCase(); if (isHex(l.col2)) o.col2 = l.col2.toLowerCase(); if (isHex(l.numCol)) o.numCol = l.numCol.toLowerCase();
  if (l.livery != null) o.livery = clamp(l.livery | 0, 0, LIVERIES.length - 1); if (l.numStyle != null) o.numStyle = clamp(l.numStyle | 0, 0, 1);
  for (const k of ['decB', 'decS']) if (l[k] != null) o[k] = clamp(l[k] | 0, 0, DECALS.length - 1);
  return o.colHex ? o : null;
}
const modHelm = h => h && typeof h === 'object' && isHex(h.c1) ? { n: String(h.n || 'Helmet').slice(0, 24), c1: h.c1.toLowerCase(), c2: isHex(h.c2) ? h.c2.toLowerCase() : '#ffffff', pat: clamp(h.pat | 0, 0, HELM_PATS.length - 1), v: clamp(h.v | 0, 0, VISORS.length - 1) } : null;
async function addMod(d) { // a parsed mod file → its record (or why not)
  if (!d || typeof d !== 'object' || d.miniRacerMod !== 1) return "That file isn't a Mini Racer mod.";
  const name = String(d.name || 'A mod').slice(0, 30), by = String(d.by || '').slice(0, 24);
  if (mods.some(m => m.name === name && m.by === by)) return `"${name}" is loaded already (remove it first to load it again).`;
  const tr = []; for (const t of (Array.isArray(d.tracks) ? d.tracks : []).slice(0, 40)) { const c = await trackDecode(t); if (c) tr.push({ n: c.n, s: c.s, r: c.r, w: c.w, cn: c.cn || [] }); }
  const liv = (Array.isArray(d.liveries) ? d.liveries : []).slice(0, 40).map(modLiv).filter(Boolean), hel = (Array.isArray(d.helmets) ? d.helmets : []).slice(0, 40).map(modHelm).filter(Boolean);
  if (!tr.length && !liv.length && !hel.length) return `"${name}" has nothing in it the game can use.`;
  const m = { id: Math.random().toString(36).slice(2, 8), name, by, on: true, tracks: tr, liveries: liv, helmets: hel, at: Date.now() };
  mods.push(m); modTracks(m); saveMods();
  toasts.push({ t: `🧩  Mod loaded: ${name}`, sub: [tr.length && `${tr.length} track${tr.length > 1 ? 's' : ''}`, liv.length && `${liv.length} livery${liv.length > 1 ? 'ies' : ''}`.replace('liveryies', 'liveries'), hel.length && `${hel.length} helmet${hel.length > 1 ? 's' : ''}`].filter(Boolean).join(' · '), at: performance.now() });
  return null;
}
function modTracks(m) { // (its tracks in your list while it's on; out while it's off)
  const cur = curCustom();
  for (let i = customs.length - 1; i >= 0; i--) if (customs[i].mod === m.id) { const id = customs[i].id; customs.splice(i, 1); opts.cal = (opts.cal || []).filter(k => k !== 'c:' + id); }
  if (m.on && mods.includes(m)) for (const t of m.tracks) addCustom(t, m.id);
  saveCustoms(); ctCache.clear(); if (!calList().length) opts.cal = [0];
  const k = cur ? customs.indexOf(cur) : -1; if (opts.track >= TRACKS.length + 2) { opts.track = k >= 0 ? TRACKS.length + 2 + k : 0; menuTrack(); } saveOpts();
}
function modToggle(m) { m.on = !m.on; modTracks(m); saveMods(); }
function modRemove(m) { if (!confirm(`Remove the mod "${m.name}"? Its tracks leave your list.`)) { clearKeys(); return; } clearKeys(); mods = mods.filter(x => x !== m); modTracks(m); saveMods(); }
function wearLiv(l) { for (const k of LIV_F) if (l[k] != null) opts[k] = l[k]; if (!livUnlocked(opts.livery)) opts.livery = 0; saveOpts(); flash = `🎨 ${l.n}`; flashT = 90; }
function wearHelm(h) { opts.helm = { ...(opts.helm || {}), c1: h.c1, c2: h.c2, pat: h.pat, v: h.v }; saveOpts(); flash = `⛑ ${h.n}`; flashT = 90; }
async function openModText(text) { let d = null; try { d = JSON.parse(text); } catch (e) {} if (d && d.v === 1 && d.data && Array.isArray(d.cars)) { playReplay(d); return; } const why = await addMod(d); if (why) alert(why); } // (a replay file works too)
function loadModFile() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.mrmod,.json,application/json';
  inp.onchange = async () => { const f = inp.files && inp.files[0]; if (f) openModText(await f.text()); }; inp.click();
}
function makeMod() { // (your own tracks, livery and helmet: a file for friends)
  const n = (prompt('A name for your mod:', `${opts.pname || 'My'} pack`) || '').trim(); clearKeys(); if (!n) return;
  const liv = { n: `${opts.pname || 'My'} livery` }; for (const k of LIV_F) if (opts[k] != null) liv[k] = opts[k]; if (!liv.colHex) liv.colHex = myCol();
  const h = myHelm(), d = { miniRacerMod: 1, name: n.slice(0, 30), by: opts.pname || '', tracks: customs.filter(c => !c.mod).map(c => ({ n: c.n, s: c.s, r: c.r, w: c.w, cn: c.cn || [] })), liveries: [liv], helmets: [{ n: `${opts.pname || 'My'} helmet`, c1: h.col, c2: h.c2, pat: h.pat, v: h.v }] };
  saveBlob(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }), `${n.replace(/[^\w]+/g, '-')}.mrmod`);
  toasts.push({ t: '🧩  Mod saved', sub: `${d.tracks.length} track${d.tracks.length === 1 ? '' : 's'}, your livery and helmet`, at: performance.now() });
}
addEventListener('dragover', e => { if ((opts.modDrop ?? 1) && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', async e => { if (!(opts.modDrop ?? 1) || !e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); if (mode !== 'menu') { flash = '🧩 Drop mods on the menu'; flashT = 120; return; } openModText(await e.dataTransfer.files[0].text()); });
for (const m of mods) if (m.on && !customs.some(c => c.mod === m.id) && m.tracks.length) for (const t of m.tracks) addCustom(t, m.id); // (tracks lost from the list: back)
REC_PAGES.push(['Mods', (x, y, w, h) => {
  txt('MODS', x + 24, y + 36, F(18, true), '#fff');
  button('⤒  Open a mod file', x + w - 400, y + 16, 180, 30, loadModFile, true); button('🧩  Make a mod', x + w - 210, y + 16, 188, 30, makeMod);
  if (!mods.length) { wrap('None yet. A mod file (.mrmod) brings tracks, liveries and helmets: open one here, or drop it on the game. "Make a mod" puts your own tracks, your livery and your helmet in a file to send to friends (they open it here). Options > System > Mods: drag and drop.', x + 24, y + 86, w - 48, 20, F(14), DIM); return; }
  const rows = []; for (const m of mods) { rows.push({ m }); if (m.on) { for (const l of m.liveries) rows.push({ l }); for (const hm of m.helmets) rows.push({ hm }); } }
  const top = y + 60, view = h - 72, RH = 34; modScroll = clamp(modScroll, 0, Math.max(0, rows.length * RH - view));
  ctx.save(); ctx.beginPath(); ctx.rect(x, top, w, view); ctx.clip();
  rows.forEach((r, i) => {
    const yy = top + i * RH - modScroll; if (yy < top - RH || yy > top + view) return;
    if (r.m) { const m = r.m; ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(x + 16, yy + 2, w - 32, RH - 4, 8); ctx.fill();
      txt(`🧩 ${m.name}${m.by ? ' · by ' + m.by : ''}`, x + 30, yy + 18, F(14, true), m.on ? '#fff' : DIM);
      txt([m.tracks.length && `${m.tracks.length} track${m.tracks.length > 1 ? 's' : ''}`, m.liveries.length && `${m.liveries.length} liver${m.liveries.length > 1 ? 'ies' : 'y'}`, m.helmets.length && `${m.helmets.length} helmet${m.helmets.length > 1 ? 's' : ''}`].filter(Boolean).join(' · '), x + 30, yy + 29, F(10.5), DIM);
      button(m.on ? 'On' : 'Off', x + w - 160, yy + 5, 64, 24, () => modToggle(m), m.on); button('✕', x + w - 88, yy + 5, 56, 24, () => modRemove(m)); return; }
    const it = r.l || r.hm; txt(r.l ? '🎨' : '⛑', x + 46, yy + 21, F(14), '#fff'); txt(it.n, x + 72, yy + 21, F(13), '#e6e9ee');
    if (r.l) { const l = r.l; drawCarAt(x + 300, yy + 17, l.colHex, .9, { pat: l.livery | 0, num: opts.num, model: opts.model | 0, c2: l.col2 || null, own: 1, ns: l.numStyle | 0, nc: l.numCol || null, db: l.decB | 0, ds: l.decS | 0 }); }
    else drawHelmet(x + 290, yy + 17, 10, it.c1, it.c2, null, { pat: it.pat, v: it.v });
    button(r.l ? 'Use this livery' : 'Use this helmet', x + w - 200, yy + 5, 168, 24, () => r.l ? wearLiv(r.l) : wearHelm(r.hm));
  });
  ctx.restore();
}]);
// ---- The community gallery (Records > Gallery): tracks, liveries and helmets shared through the league's JSON bin (or a
// bin of its own: Options > Online > Gallery). Publish one of your tracks, your livery or your helmet; everyone with the same
// bin sees it, likes it (♥), and takes it: a track joins your tracks, a livery or a helmet goes on. Top (by likes) or
// newest first. Anyone can write to a bin, so everything coming down is checked as a mod file's would be.
const galUrl = () => { const v = (opts.galBin || '').trim(); return !v ? leagueUrl() : /^https?:\/\//.test(v) ? v : 'https://api.npoint.io/' + encodeURIComponent(v); };
let gal = null, galMsg = '', galBusy = false, galKind = 'track', galSort = 0, galScroll = 0;
try { gal = JSON.parse(localStorage.getItem('miniRacerGallery')) || null; } catch (e) {}
const GAL_K = { track: 'Tracks', livery: 'Liveries', helmet: 'Helmets' }, GAL_MAX = 240, GAL_PER = 20;
const galMe = () => (opts.pname || '').trim();
async function galClean(e) { // (an entry from the bin: sane, or null)
  if (!e || typeof e !== 'object' || !GAL_K[e.k] || typeof e.id !== 'string' || typeof e.by !== 'string') return null;
  const o = { id: e.id.slice(0, 12), k: e.k, n: String(e.n || '').slice(0, 30), by: e.by.slice(0, 24), at: +e.at || 0, likes: Array.isArray(e.likes) ? e.likes.filter(s => typeof s === 'string').slice(0, 200) : [] };
  if (e.k === 'track') { const c = await trackDecode(e.d); if (!c) return null; o.d = { n: c.n, s: c.s, r: c.r, w: c.w, cn: c.cn || [] }; }
  else if (e.k === 'livery') { const l = modLiv(e.d); if (!l) return null; o.d = l; } else { const h = modHelm(e.d); if (!h) return null; o.d = h; }
  return o;
}
async function galLoad(fn) { // download (then fn changes it: upload)
  const url = galUrl(); if (!url) { galMsg = 'No bin yet: set a league ID (or a gallery bin) in Options > Online.'; return; } if (galBusy) return;
  galBusy = true; galMsg = fn ? 'Sending…' : 'Loading…';
  try {
    const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    let d = await r.json(); if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
    d.gallery = (await Promise.all((Array.isArray(d.gallery) ? d.gallery : []).slice(0, GAL_MAX).map(galClean))).filter(Boolean);
    let msg = fn ? fn(d.gallery) : null;
    if (fn && msg !== false) { d.game = 'MiniRacer'; const w = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); if (!w.ok) throw new Error('upload: HTTP ' + w.status); }
    gal = d.gallery; try { localStorage.setItem('miniRacerGallery', JSON.stringify(gal)); } catch (e) {}
    galMsg = typeof msg === 'string' ? msg : `✓ ${gal.length} in the gallery`;
  } catch (e) { galMsg = `✖ Couldn't reach the gallery (${e.message}).`; }
  galBusy = false;
}
function galPublish(k) {
  const me = galMe(); if (!me) { alert('Set your name first (Garage), so friends know whose it is.'); clearKeys(); return; }
  let d, n;
  if (k === 'track') { const c = curCustom(); if (!c) { alert('Pick one of your own tracks first (TRACKS tab), then publish it.'); clearKeys(); return; } d = { n: c.n, s: c.s, r: c.r, w: c.w, cn: c.cn || [] }; n = c.n; }
  else if (k === 'livery') { d = { n: `${me}'s livery` }; for (const f of LIV_F) if (opts[f] != null) d[f] = opts[f]; if (!d.colHex) d.colHex = myCol(); n = d.n; }
  else { const h = myHelm(); d = { n: `${me}'s helmet`, c1: h.col, c2: h.c2, pat: h.pat, v: h.v }; n = d.n; }
  galLoad(g => {
    if (g.filter(e => e.by === me).length >= GAL_PER) return `✖ You have ${GAL_PER} up already: take one down first.`;
    if (g.some(e => e.by === me && e.k === k && JSON.stringify(e.d) === JSON.stringify(d))) return false;
    g.unshift({ id: Math.random().toString(36).slice(2, 10), k, n, by: me, at: Date.now(), likes: [], d }); g.length = Math.min(g.length, GAL_MAX);
    return `✓ "${n}" is in the gallery`;
  });
}
const galLike = e => { const me = galMe(); if (!me) { alert('Set your name first (Garage).'); clearKeys(); return; } galLoad(g => { const x = g.find(o => o.id === e.id); if (!x) return '✖ It has gone from the gallery'; const i = x.likes.indexOf(me); if (i >= 0) x.likes.splice(i, 1); else x.likes.push(me); return i >= 0 ? 'Like taken back' : `♥ You like "${x.n}"`; }); };
const galDrop = e => { if (!confirm(`Take "${e.n}" out of the gallery?`)) { clearKeys(); return; } clearKeys(); galLoad(g => { const i = g.findIndex(o => o.id === e.id && o.by === galMe()); if (i >= 0) g.splice(i, 1); return '✓ Taken down'; }); };
function galTake(e) {
  if (e.k === 'livery') wearLiv(e.d); else if (e.k === 'helmet') wearHelm(e.d);
  else { if (customs.some(c => c.w === e.d.w)) { flash = '🗺 You have that track already'; flashT = 120; return; } const name = addCustom(e.d); saveCustoms(); opts.track = TRACKS.length + 2 + customs.length - 1; saveOpts(); menuTrack(); toasts.push({ t: `🗺  "${name}" added`, sub: `By ${e.by}: it's in your tracks`, at: performance.now() }); }
}
REC_PAGES.push(['Gallery', (x, y, w, h) => {
  txt('GALLERY', x + 24, y + 36, F(18, true), '#fff');
  if (!(opts.gallery ?? 1)) { wrap('The gallery is off (Options > Online > Gallery).', x + 24, y + 80, w - 48, 20, F(14), DIM); return; }
  if (!gal && !galBusy && !galMsg && galUrl()) galLoad();
  button(galBusy ? '…' : '⟳ Refresh', x + w - 120, y + 16, 98, 28, () => galLoad());
  Object.entries(GAL_K).forEach(([k, n], i) => button(n, x + 150 + i * 96, y + 16, 90, 28, () => { galKind = k; galScroll = 0; }, galKind === k));
  button(['♥ Top', '🕑 New'][galSort], x + 444, y + 16, 80, 28, () => galSort = 1 - galSort);
  button(`⤒ Publish ${galKind === 'track' ? 'this track' : galKind === 'livery' ? 'my livery' : 'my helmet'}`, x + 24, y + h - 44, 210, 30, () => galPublish(galKind), true);
  txt(galMsg || (galUrl() ? '' : 'Set a league ID (or a gallery bin) in Options > Online to share with friends.'), x + 250, y + h - 24, F(12), galMsg.startsWith('✖') ? BAD : DIM);
  const me = galMe(), likes = e => e.likes.length;
  let list = (gal || []).filter(e => e.k === galKind && (!(opts.galHide ?? 0) || likes(e) > 0 || e.by === me));
  list = list.sort((a, b) => galSort ? b.at - a.at : likes(b) - likes(a) || b.at - a.at);
  const top = y + 58, view = h - 112, RH = 40; galScroll = clamp(galScroll, 0, Math.max(0, list.length * RH - view));
  if (!list.length) wrap(gal ? `No ${GAL_K[galKind].toLowerCase()} here yet${(opts.galHide ?? 0) ? ' (the ones nobody likes yet are hidden)' : ''}: publish one!` : galUrl() ? 'Loading…' : 'No bin to share through yet.', x + 24, top + 30, w - 48, 20, F(14), DIM);
  ctx.save(); ctx.beginPath(); ctx.rect(x, top, w, view); ctx.clip();
  list.forEach((e, i) => {
    const yy = top + i * RH - galScroll; if (yy < top - RH || yy > top + view) return;
    ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 16, yy + 2, w - 32, RH - 4, 8); ctx.fill();
    if (e.k === 'livery') { const l = e.d; drawCarAt(x + 44, yy + 20, l.colHex, .9, { pat: l.livery | 0, num: opts.num, model: opts.model | 0, c2: l.col2 || null, own: 1, ns: l.numStyle | 0, nc: l.numCol || null, db: l.decB | 0, ds: l.decS | 0 }); }
    else if (e.k === 'helmet') drawHelmet(x + 44, yy + 20, 12, e.d.c1, e.d.c2, null, { pat: e.d.pat, v: e.d.v });
    else txt('🗺', x + 44, yy + 26, F(18), '#fff', 'center');
    txt(e.n, x + 76, yy + 18, F(14, true), '#fff'); txt(`by ${e.by} · ${new Date(e.at).toLocaleDateString()}`, x + 76, yy + 33, F(11), DIM);
    const mine = e.likes.includes(me);
    button(`${mine ? '♥' : '♡'} ${likes(e)}`, x + w - 300, yy + 7, 64, 26, () => galLike(e), mine);
    button(e.k === 'track' ? '⤓ Add' : 'Use', x + w - 228, yy + 7, 90, 26, () => galTake(e), true);
    if (e.by === me) button('✕', x + w - 130, yy + 7, 40, 26, () => galDrop(e));
  });
  ctx.restore();
}]);
defOpts('opts', 'Online', 'Gallery', [
  { id: 'gallery', label: 'Community gallery', vals: OFFON, def: 1, desc: 'Records > Gallery: tracks, liveries and helmets shared with friends (through the league\'s bin, or one of its own below). Publish yours, like theirs, take them.' },
  { id: 'galBin', label: 'Gallery bin', val: () => opts.galBin ? (opts.galBin.length > 18 ? opts.galBin.slice(0, 16) + '…' : opts.galBin) : 'The league\'s', set: () => { const v = prompt('A JSON bin ID (npoint.io) just for the gallery, or empty to use the league\'s:', opts.galBin || ''); clearKeys(); if (v != null) { opts.galBin = v.trim(); gal = null; galMsg = ''; saveOpts(); } }, en: () => (opts.gallery ?? 1) === 1, desc: 'Where the gallery lives: the league\'s bin (Online league, above), or a bin of its own (so a big gallery doesn\'t slow the league down).' },
  { id: 'galHide', label: 'Hide unliked ones', vals: OFFON, def: 0, en: () => (opts.gallery ?? 1) === 1, desc: 'Only what someone has liked (♥) at least once, and your own.' },
]);
defOpts('opts', 'System', 'Mods', [
  { id: 'modDrop', label: 'Drop files on the game', vals: OFFON, def: 1, desc: 'A mod file (or a replay) dropped on the game\'s menu opens it. Mods themselves: Records > Mods.' },
]);
function drawTrophy(x, y, s, gold) { // (a cup: bowl, handles, stem and base)
  const c1 = gold ? '#f5d77a' : '#d9dde3', c2 = gold ? '#b8891a' : '#8d949c';
  ctx.fillStyle = c2; ctx.fillRect(x - 11 * s, y + 14 * s, 22 * s, 5 * s); ctx.fillRect(x - 3 * s, y + 6 * s, 6 * s, 9 * s);
  ctx.strokeStyle = c2; ctx.lineWidth = 2.2 * s; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * 11 * s, y - 4 * s, 5 * s, d > 0 ? -1.6 : 1.6, d > 0 ? 1.6 : 4.7); ctx.stroke(); }
  const g = ctx.createLinearGradient(x - 12 * s, 0, x + 12 * s, 0); g.addColorStop(0, c2); g.addColorStop(.45, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 12 * s, y - 12 * s); ctx.lineTo(x + 12 * s, y - 12 * s); ctx.quadraticCurveTo(x + 11 * s, y + 6 * s, x, y + 7 * s); ctx.quadraticCurveTo(x - 11 * s, y + 6 * s, x - 12 * s, y - 12 * s); ctx.fill();
}
REC_PAGES.push(['Hall of fame', (x, y, w, h) => {
  const H = hof(), d = t => new Date(t).toLocaleDateString([], { dateStyle: 'medium' });
  txt('HALL OF FAME', x + 24, y + 36, F(18, true), ACC);
  txt('TROPHY CABINET', x + 24, y + 66, F(11, true), INFO);
  const shelf = H.titles.slice(-10);
  if (!shelf.length) txt('Empty for now: win a championship, a career title or the teams\' title to put a trophy here.', x + 24, y + 96, F(13), DIM);
  shelf.forEach((t, i) => { const tx = x + 50 + i * 60, ty = y + 100; drawTrophy(tx, ty, 1.1, t.kind !== "Teams' title"); txt(t.kind === 'Career title' ? 'CAREER' : t.kind === "Teams' title" ? 'TEAMS' : 'CHAMP', tx, ty + 38, F(9, true), '#e6e9ee', 'center'); txt(d(t.at), tx, ty + 50, F(8.5), DIM, 'center'); hit(tx - 26, ty - 20, 52, 76, () => toasts.push({ t: `🏆  ${t.kind}`, sub: `${t.detail} · ${d(t.at)}${t.track ? ' · won at ' + t.track : ''}`, at: performance.now() })); });
  if (H.titles.length > 10) txt(`and ${H.titles.length - 10} more`, x + w - 24, y + 160, F(11), DIM, 'right');
  txt('FIRSTS', x + 24, y + 190, F(11, true), INFO);
  [['race', 'First race'], ['win', 'First win'], ['podium', 'First podium'], ['pole', 'First pole'], ['champ', 'First title']].forEach(([k, n], i) => { const yy = y + 212 + i * 20; txt(n, x + 24, yy, F(13), '#c8ced6'); txt(H.firsts[k] ? d(H.firsts[k]) : '—', x + 210, yy, F(13, true), H.firsts[k] ? '#fff' : DIM); });
  txt('BEST', x + 330, y + 190, F(11, true), INFO);
  [['Fans', (stats.fans || 0).toLocaleString()], ['Wins', stats.wins], ['Titles', stats.champs], ['Winning streak', stats.bestStreak || stats.streak || 0], ['Level', `${lvOf(stats.xp || 0)} · ${titleOf(lvOf(stats.xp || 0))}`], ['Achievements', `${ACH.filter(a => stats.ach[a[0]]).length} / ${ACH.length}`]].forEach(([n, v], i) => { const yy = y + 212 + i * 20; txt(n, x + 330, yy, F(13), '#c8ced6'); txt(String(v), x + 520, yy, F(13, true), '#fff'); });
  txt('CAREERS', x + 24, y + 330, F(11, true), INFO);
  const cs = [...H.careers, ...(career ? [{ started: career.started, seasons: career.seasonN, tier: career.tier, races: career.races, wins: career.wins, podiums: career.podiums, titles: career.titles, now: true }] : [])].slice(-6).reverse();
  if (!cs.length) txt('No careers yet (the CAREER tab).', x + 24, y + 354, F(13), DIM);
  cs.forEach((c, i) => { const yy = y + 354 + i * 20; txt(`${d(c.started)}${c.now ? ' → now' : c.ended ? ' → ' + d(c.ended) : ''}`, x + 24, yy, F(12.5), c.now ? ACC : '#c8ced6'); txt(`${c.seasons} season${c.seasons === 1 ? '' : 's'} · reached the ${SERIES[c.tier].n} · ${c.races} races, ${c.wins} wins, ${c.podiums} podiums, ${c.titles} title${c.titles === 1 ? '' : 's'}`, x + 250, yy, F(12.5), '#fff'); });
}]);
// Records > Grudges: who's angry with whom right now (this championship's grudges, and the drivers who remember you), and why;
// and the run-ins behind them. Records > Paddock: the teams as they stand, the last transfer window, the rookies of the year.
REC_PAGES.push(['Grudges', (x, y, w, h) => {
  txt('GRUDGES', x + 24, y + 36, F(18, true), '#fff');
  txt(fitName("Who's angry with whom, and why. They race the one they're angry with harder (Rules > AI drivers > Memory).", w - 48, F(12)), x + 24, y + 56, F(12), DIM);
  const log = stats.grudgeLog || [], S = season || savedSeason(), now = [], dr = stats.drivers || {};
  if (S && S.grudges) for (const a in S.grudges) for (const b in S.grudges[a]) now.push({ a, b, v: S.grudges[a][b] });
  for (const n in dr) if (dr[n].beef > .15 && !now.some(g => g.a === n && g.b === 'You')) now.push({ a: n, b: 'You', v: dr[n].beef, mem: true });
  now.sort((p, q) => q.v - p.v);
  txt('ANGRY NOW', x + 24, y + 86, F(11, true), INFO);
  if (!now.length) txt('Nobody, for now. Run into someone and they will remember it.', x + 24, y + 110, F(13), DIM);
  const shown = now.slice(0, 8);
  shown.forEach((g, i) => {
    const yy = y + 110 + i * 34, ev = log.filter(e => e.a === g.a && e.b === g.b), last = ev[0], first = ev[ev.length - 1];
    txt(g.v >= 1 ? '😡' : g.v >= GRUDGE_ON ? '😠' : '😒', x + 34, yy + 4, F(16), '#fff', 'center');
    ctx.fillStyle = nameCol(g.a); ctx.fillRect(x + 52, yy - 10, 4, 14);
    txt(`${g.a} → ${g.b === 'You' ? meTag() : g.b}`, x + 62, yy, F(14, true), g.b === 'You' ? ACC : '#fff');
    bar(x + w - 150, yy - 7, 120, 5, g.v / 1.5, g.v >= GRUDGE_ON ? BAD : PAL.warm);
    const why = last ? `${last.why} · ${last.t}, lap ${last.lap}${first && first !== last ? ` · first at ${first.t}` : ''}` : g.mem ? `remembers a run-in${dr[g.a].beefAt ? ' at ' + dr[g.a].beefAt : ''}` : 'from earlier in the championship';
    txt(fitName(why, w - 90, F(11)), x + 62, yy + 15, F(11), '#aab2bc');
  });
  const hy = y + 110 + Math.max(1, shown.length) * 34 + 16;
  txt('RECENT RUN-INS', x + 24, hy, F(11, true), INFO);
  if (!log.length) txt('None yet.', x + 24, hy + 22, F(12), DIM);
  log.slice(0, Math.max(0, Math.floor((y + h - hy - 16) / 18))).forEach((e, i) => {
    const yy = hy + 22 + i * 18;
    txt(new Date(e.at).toLocaleDateString(), x + 24, yy, F(11), DIM);
    txt(fitName(`${e.a} angry with ${e.b === 'You' ? 'you' : e.b}: ${e.why} (${e.t}, lap ${e.lap})`, w - 130, F(12)), x + 112, yy, F(12), '#d6dbe0');
  });
}], ['Paddock', (x, y, w, h) => {
  const p = paddock(), on = (opts.transfers ?? 1) > 0, cx = x + Math.round(w / 2) + 6, rw = x + w - cx - 16, rh = 19;
  txt('THE PADDOCK', x + 24, y + 36, F(18, true), '#fff');
  txt(fitName(on ? `${p.y} championship${p.y === 1 ? '' : 's'} so far. The teams, best first: drivers move between them when a championship ends.` : 'Transfers are off (Rules > Championship): the teams are drawn afresh for every championship.', w - 48, F(12)), x + 24, y + 56, F(12), DIM);
  txt('THE TEAMS', x + 24, y + 86, F(11, true), INFO);
  if (on) { padTeams(); p.rank.map(t => [t, padDrivers(t)]).filter(t => t[1].length).slice(0, Math.floor((h - 110) / rh)).forEach(([t, d], i) => {
    const yy = y + 108 + i * rh; txt(`${i + 1}.`, x + 42, yy, F(12, true), DIM, 'right'); txt(fitName(t, 128, F(12, true)), x + 48, yy, F(12, true), '#fff');
    txt(fitName(d.map(n => n + (expOf(n) === 0 ? ' 🔰' : '')).join(' · '), cx - x - 200, F(12)), x + 184, yy, F(12), '#c8ced6'); }); }
  else txt('—', x + 24, y + 108, F(12), DIM);
  let yy = y + 86;
  txt('THE LAST TRANSFER WINDOW', cx, yy, F(11, true), INFO); yy += 22;
  if (!p.moves.length) { txt(p.y ? 'No moves.' : 'After your first championship.', cx, yy, F(12), DIM); yy += 20; }
  for (const m of p.moves.slice(0, 8)) { txt(fitName(m.k === 'ret' ? `👋 ${m.d} retired · 🔰 ${m.r} in at ${m.t}` : `➜ ${m.d} to ${m.to} · ${m.o} to ${m.from}`, rw, F(12)), cx, yy, F(12), '#e6e9ee'); yy += 20; }
  yy += 16; txt('ROOKIES OF THE YEAR', cx, yy, F(11, true), INFO); yy += 22;
  if (!p.roty.length) { txt((opts.rookies ?? 1) ? 'None yet: finish a championship.' : 'Off (Rules > Championship).', cx, yy, F(12), DIM); yy += 20; }
  for (const r of p.roty.slice(0, 6)) { txt(fitName(`Season ${r.y}: ${r.name === 'You' ? meTag() : r.name} · P${r.pos} · ${r.s}`, rw, F(12, r.name === 'You')), cx, yy, F(12, r.name === 'You'), r.name === 'You' ? ACC : '#e6e9ee'); yy += 20; }
  if (p.ret.length) { yy += 16; txt('RETIRED', cx, yy, F(11, true), INFO); txt(fitName(p.ret.slice(-8).join(' · '), rw, F(12)), cx, yy + 22, F(12), '#aab2bc'); }
}]);
// Save slots (Records): the whole game as it is now (settings, career, stats and achievements, lap records and ghosts, your
// tracks, friends' ghosts, seasons in progress) saved into a slot, to load back later (the page reloads with it); or to
// a file (.mrsave) to keep, or to move to another computer. (Saved replays stay where they are: they're big.)
const SLOT_N = 3, SLOT_SKIP = /^miniRacer(Slot|Replay|Race|Reel)/;
const gameKeys = () => Object.keys(localStorage).filter(k => k.startsWith('miniRacer') && !SLOT_SKIP.test(k));
const slotOf = n => { try { return JSON.parse(localStorage.getItem('miniRacerSlot_' + n)); } catch (e) { return null; } };
function gameSnapshot(name) {
  const data = {}; for (const k of gameKeys()) data[k] = localStorage.getItem(k);
  const Lv = lvOf(stats.xp || 0);
  return { v: 1, game: GAME_V, at: Date.now(), name, data, sum: `Level ${Lv} · ${stats.races} races · ${stats.wins} wins${career ? ` · career: ${SERIES[career.tier].n}, season ${career.seasonN}` : ''}` };
}
function saveSlot(n) {
  const old = slotOf(n); if (old && !confirm(`Save over "${old.name}"?`)) { clearKeys(); return; }
  const name = prompt('A name for this save:', old ? old.name : `${opts.pname || 'My'} game ${n + 1}`); clearKeys(); if (name === null) return;
  saveOpts(); saveStats(); saveCareer(); saveCustoms(); // (everything written out first)
  try { localStorage.setItem('miniRacerSlot_' + n, JSON.stringify(gameSnapshot(name.slice(0, 30) || 'Save ' + (n + 1)))); toasts.push({ t: '💾  Saved', sub: `Slot ${n + 1}: ${name}`, at: performance.now() }); }
  catch (e) { alert('There isn\'t room in this browser for another save: delete a slot, or some saved replays.'); }
}
function loadGame(snap) { // (replaces the game with the save, and reloads the page)
  if (!snap || !snap.data) return;
  if (!confirm(`Load "${snap.name}"? The game as it is now will be replaced (save it to a slot first if you want to keep it).`)) { clearKeys(); return; }
  for (const k of gameKeys()) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(snap.data)) if (k.startsWith('miniRacer') && !SLOT_SKIP.test(k)) try { localStorage.setItem(k, v); } catch (e) {}
  location.reload();
}
function exportSave(snap) {
  snap = snap || gameSnapshot('Exported ' + new Date().toLocaleDateString());
  const url = URL.createObjectURL(new Blob([JSON.stringify(snap)], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = `MiniRacer-save-${(snap.name || 'game').replace(/[^\w]+/g, '-')}-${new Date(snap.at).toISOString().slice(0, 10)}.mrsave`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function importSave() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.mrsave,.json,application/json';
  inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; let s = null; try { s = JSON.parse(await f.text()); } catch (e) {} if (!s || s.v !== 1 || !s.data) { alert("That file isn't a Mini Racer save."); return; } loadGame(s); };
  inp.click();
}
REC_PAGES.push(['Save slots', (x, y, w, h) => {
  txt('SAVE SLOTS', x + 24, y + 36, F(18, true), '#fff');
  wrap('Save the whole game (settings, career, stats, records, your tracks, ghosts) into a slot, and load it back later. Or keep it as a file.', x + 24, y + 60, w - 48, 17, F(12.5), DIM);
  for (let n = 0; n < SLOT_N; n++) {
    const s = slotOf(n), yy = y + 100 + n * 84;
    ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 16, yy, w - 32, 74, 10); ctx.fill();
    txt(`SLOT ${n + 1}`, x + 32, yy + 22, F(11, true), INFO);
    if (s) { txt(s.name, x + 32, yy + 44, F(15, true), '#fff'); txt(`${new Date(s.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${s.sum}`, x + 32, yy + 62, F(11.5), '#c8ced6'); }
    else txt('Empty', x + 32, yy + 46, F(14), DIM);
    const bx = x + w - 380;
    button('💾 Save here', bx, yy + 20, 120, 32, () => saveSlot(n), !s);
    if (s) { button('Load', bx + 128, yy + 20, 80, 32, () => loadGame(s), true); button('⤓', bx + 216, yy + 20, 44, 32, () => exportSave(s)); button('✕', bx + 268, yy + 20, 44, 32, () => { if (confirm(`Delete "${s.name}"?`)) localStorage.removeItem('miniRacerSlot_' + n); clearKeys(); }); }
  }
  const by = y + 100 + SLOT_N * 84 + 14;
  button('⤓  Export the game as it is now', x + 16, by, 270, 32, () => exportSave());
  button('⤒  Load a save file', x + 296, by, 200, 32, importSave);
}]);
let drvSel = null, drvPage = 0;
REC_PAGES.push(['Drivers', (x, y, w, h) => {
  const dr = stats.drivers || {}, known = ['You', ...NAMES.filter(n => FRIENDS.includes(n) || dr[n])], per = 24, pages = Math.max(1, Math.ceil(known.length / per)); drvPage = clamp(drvPage, 0, pages - 1);
  if (!drvSel || !known.includes(drvSel)) drvSel = known[0];
  txt('THE DRIVERS', x + 24, y + 36, F(18, true), '#fff'); txt('The ones you\'ve raced (and your friends)', x + 180, y + 36, F(12), DIM);
  known.slice(drvPage * per, drvPage * per + per).forEach((n, i) => { // (the portraits: click one)
    const cx = x + 44 + (i % 6) * 58, cy = y + 80 + ((i / 6) | 0) * 70, on = n === drvSel;
    if (on || hovered(cx - 27, cy - 26, 54, 66)) { ctx.fillStyle = on ? 'rgba(255,216,74,.18)' : 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(cx - 27, cy - 26, 54, 66, 8); ctx.fill(); }
    drawHelmOf(n, cx, cy, 20); txt(fitName(dn(n), 56, F(10.5, on)), cx, cy + 34, F(10.5, on), on ? ACC : n === 'You' ? '#ffe9a0' : '#e6e9ee', 'center');
    hit(cx - 27, cy - 26, 54, 66, () => drvSel = n);
  });
  if (pages > 1) { button('◀', x + 24, y + h - 40, 34, 26, () => drvPage--); txt(`${drvPage + 1} / ${pages}`, x + 90, y + h - 22, F(12, true), '#fff', 'center'); button('▶', x + 122, y + h - 40, 34, 26, () => drvPage++); }
  if (!drvSel) return;
  if (drvSel === 'You') { drawMyBio(x + 390, y, w - 400, h); return; } // (you)
  const b = bioOf(drvSel), d = dr[drvSel], bx = x + 390, bw = w - 400;
  ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(bx, y + 56, bw, h - 72, 12); ctx.fill();
  drawHelmOf(b.name, bx + 60, y + 118, 44);
  txt(b.name, bx + 120, y + 104, F(22, true), '#fff'); txt(`#${b.num} · ${MODELS[b.liv.model].n}`, bx + 120, y + 126, F(12.5), '#c8ced6');
  wrap(b.friend ? 'Your friend: always on the grid' : `${b.nat} · ${b.age}`, bx + 120, y + 146, bw - 130, 15, F(12.5), INFO);
  txt(`${b.p.ic} ${b.p.n}`, bx + 20, y + 196, F(14, true), ACC);
  txt(`Favourite track: ${b.fav}`, bx + 20, y + 220, F(12.5), '#e6e9ee');
  wrap(`"${b.quote}"`, bx + 20, y + 246, bw - 40, 17, 'italic 13px system-ui, sans-serif', '#d6dbe0');
  txt('YOU AND ' + b.name.toUpperCase(), bx + 20, y + 300, F(11, true), INFO);
  if (d) [['Races together', d.r], ['You finished ahead', `${d.ahead} (${Math.round(d.ahead / Math.max(1, d.r) * 100)}%)`], [`${b.name}'s wins`, d.w], ['Remembers your hits', d.beef > .15 ? '😠'.repeat(Math.min(3, Math.ceil(d.beef * 2))) + (d.beefAt ? ` (${d.beefAt})` : '') : 'No']].forEach(([k, v], i) => { txt(k, bx + 20, y + 324 + i * 22, F(13), '#c8ced6'); txt(String(v), bx + bw - 20, y + 324 + i * 22, F(13, true), '#fff', 'right'); });
  else txt('You haven\'t raced each other yet.', bx + 20, y + 324, F(13), DIM);
}]);
REC_PAGES.push(['News', (x, y, w, h) => {
  txt('📰  THE MINI RACER TIMES', x + 24, y + 38, 'bold 22px Georgia, serif', '#fff');
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x + 24, y + 50, w - 48, 1);
  const n = stats.news || [];
  if (!n.length) txt('No news yet: go and make some.', x + 24, y + 84, F(14), DIM);
  n.slice(0, 11).forEach((e, i) => { const yy = y + 80 + i * 38; txt(e.h, x + 24, yy, i ? 'bold 15px Georgia, serif' : 'bold 18px Georgia, serif', i ? '#e6e9ee' : ACC); txt(`${new Date(e.at).toLocaleDateString([], { dateStyle: 'medium' })}${e.sub ? ' · ' + e.sub : ''}`, x + 24, yy + 15, F(11), DIM); });
}]);
let fgPage = 0;
REC_PAGES.push(['Ghosts', (x, y, w, h) => {
  txt("FRIENDS' GHOSTS", x + 24, y + 36, F(18, true), '#fff');
  button('+  Add a ghost code', x + w - 222, y + 16, 200, 30, () => loadGhost(), true);
  const list = friendG.slice().sort((a, b) => a.track - b.track || !!a.rev - !!b.rev || a.time - b.time), per = 12, pages = Math.max(1, Math.ceil(list.length / per));
  fgPage = clamp(fgPage, 0, pages - 1);
  if (!list.length) wrap("No ghosts yet. When a friend sends you their ghost code (they press G after a time trial lap), add it here or press G on the Race tab. In time trial, every ghost on that track races with you at once: up to 8, each in its own colour.", x + 24, y + 86, w - 48, 20, F(14), DIM);
  list.slice(fgPage * per, fgPage * per + per).forEach((g, i) => {
    const yy = y + 70 + i * 32, tn = TRACKS[g.track].name + (g.rev ? ' Reverse' : '');
    ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(x + 16, yy, w - 32, 28, 8); ctx.fill();
    button(g.on ? 'On' : 'Off', x + 24, yy + 3, 50, 22, () => { g.on = !g.on; saveFriends(); }, g.on);
    ctx.globalAlpha = g.on ? 1 : .45;
    txt(g.name.slice(0, 16), x + 88, yy + 19, F(14, true), '#fff'); txt(tn, x + 250, yy + 19, F(13), DIM); txt(g.time.toFixed(2) + 's', x + w - 90, yy + 19, F(14, true), '#fff', 'right');
    ctx.globalAlpha = 1;
    button('✕', x + w - 70, yy + 3, 40, 22, () => { friendG = friendG.filter(o => o !== g); saveFriends(); beep(440, .1, 'triangle', .06); });
  });
  if (pages > 1) { button('◀', x + w / 2 - 80, y + h - 44, 34, 28, () => fgPage--); txt(`${fgPage + 1} / ${pages}`, x + w / 2, y + h - 25, F(13, true), '#fff', 'center'); button('▶', x + w / 2 + 46, y + h - 44, 34, 28, () => fgPage++); }
  txt(`${friendG.length} ghost${friendG.length === 1 ? '' : 's'} · to share yours: a time trial lap, then G`, x + 24, y + h - 20, F(12), DIM);
}]);
