// ---- Playing with friends online. Hosted (GitHub Pages), the game has a link to share. The online league (optional) is a
// leaderboard shared through a JSON bin on the web: make a free bin at npoint.io, paste its ID in Options > Online, and
// give your friends the same ID. Everyone's best lap on every track goes up (when a race ends, or Sync now), and the
// Records tab shows the board. Without a league, the board is just your own records.
const hosted = () => /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const gameLink = () => location.origin + location.pathname.replace(/index\.html$/, '');
function shareGame() {
  if (!hosted()) { alert('Put Mini Racer on GitHub Pages first (see README.md in the game\'s folder), then this copies the link your friends can play from.'); clearKeys(); return; }
  const url = gameLink(), fallback = () => { prompt('Copy the link and send it to your friends:', url); clearKeys(); };
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { flash = '🔗 Link copied — send it to your friends!'; flashT = 200; toasts.push({ t: '🔗  Link copied', sub: url, at: performance.now() }); }).catch(fallback); else fallback();
}
const leagueUrl = () => { const v = (opts.league || '').trim(); return !v ? null : /^https?:\/\//.test(v) ? v : 'https://api.npoint.io/' + encodeURIComponent(v); };
let league = null, leagueMsg = '', leagueBusy = false, leagueDirty = false; // (the board as last downloaded; a new best lap not sent yet)
try { league = JSON.parse(localStorage.getItem('miniRacerLeague')) || null; } catch (e) {}
const lbLabels = () => TRACKS.flatMap(t => [t.name, t.name + ' Reverse']);
function myBests() { // your best lap on every track and layout (the lap records kept in this browser)
  const out = {};
  for (const label of lbLabels()) try { const top = JSON.parse(localStorage.getItem('miniRacerTop_' + label)); if (top && top.length && isFinite(top[0])) out[label] = top[0]; } catch (e) {}
  return out;
}
async function leagueSync() { // download the board, put up any of your laps that beat what's there, upload it
  const url = leagueUrl(); if (!url || leagueBusy) return;
  leagueBusy = true; leagueMsg = 'Syncing…';
  try {
    const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    let d = await r.json(); if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
    d.game = 'MiniRacer'; if (!d.laps || typeof d.laps !== 'object') d.laps = {};
    const me = (opts.pname || '').trim(); let changed = false;
    for (const label of Object.keys(d.laps)) { const l = d.laps[label]; d.laps[label] = Array.isArray(l) ? l.filter(e => e && typeof e.n === 'string' && e.n && isFinite(e.t) && e.t > 5) : []; } // (anyone can write to a bin: keep only sane entries)
    if (me) for (const [label, t] of Object.entries(myBests())) {
      const list = d.laps[label] || (d.laps[label] = []), mine = list.find(e => e.n === me);
      if (!mine || t < mine.t - 1e-4) { if (mine) Object.assign(mine, { t: +t.toFixed(3), car: opts.model | 0, at: Date.now() }); else list.push({ n: me, t: +t.toFixed(3), car: opts.model | 0, at: Date.now() }); changed = true; }
      list.sort((a, b) => a.t - b.t); d.laps[label] = list.slice(0, 30);
    }
    if (me && stats.daily && stats.daily.key === dayKey() && stats.daily.score != null) { // (today's daily challenge)
      const dd = d.daily && typeof d.daily === 'object' ? d.daily : (d.daily = {}), k = stats.daily.key, list = Array.isArray(dd[k]) ? dd[k].filter(e => e && typeof e.n === 'string' && isFinite(e.s)) : [];
      const mine = list.find(e => e.n === me);
      if (!mine || stats.daily.score < mine.s) { if (mine) mine.s = stats.daily.score; else list.push({ n: me, s: stats.daily.score }); changed = true; }
      dd[k] = list.sort((a, b) => a.s - b.s).slice(0, 30); for (const old of Object.keys(dd).sort().slice(0, -7)) delete dd[old]; // (a week of dailies)
    }
    if (me && stats.weekly && stats.weekly.key === weekKey() && stats.weekly.score != null) { // (this week's hot lap)
      const wd = d.weekly && typeof d.weekly === 'object' ? d.weekly : (d.weekly = {}), k = stats.weekly.key, list = Array.isArray(wd[k]) ? wd[k].filter(e => e && typeof e.n === 'string' && isFinite(e.s)) : [];
      const mine = list.find(e => e.n === me);
      if (!mine || stats.weekly.score < mine.s) { if (mine) mine.s = stats.weekly.score; else list.push({ n: me, s: stats.weekly.score }); changed = true; }
      wd[k] = list.sort((a, b) => a.s - b.s).slice(0, 30); for (const old of Object.keys(wd).sort().slice(0, -4)) delete wd[old]; // (a month of weeklies)
    }
    if (changed) { const w = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); if (!w.ok) throw new Error('upload: HTTP ' + w.status); }
    league = d; leagueDirty = false; try { localStorage.setItem('miniRacerLeague', JSON.stringify(d)); } catch (e) {}
    leagueMsg = !me ? '✓ Downloaded. Set your name (Garage) to put your laps up too' : changed ? '✓ Synced: your best laps are on the board' : '✓ Up to date';
  } catch (e) { leagueMsg = `✖ Couldn't reach the league (${e.message}). Check the ID in Options > Online.`; }
  leagueBusy = false;
}
function askLeague() {
  const v = prompt('Online league ID (from npoint.io: the letters at the end of your bin\'s address), or a full URL.\nLeave it empty to leave the league:', opts.league || '');
  clearKeys(); if (v === null) return;
  opts.league = v.trim(); saveOpts(); league = null; leagueMsg = '';
  try { localStorage.removeItem('miniRacerLeague'); } catch (e) {}
  if (opts.league) leagueSync();
}
defOpts('opts', 'Online', 'Share the game', [
  { label: 'Game link', act: () => shareGame(), btn: () => hosted() ? '🔗  Copy link' : 'Not online yet', desc: 'Once the game is on GitHub Pages, this copies its link for your friends. (How: see README.md in the game\'s folder.)' },
]);
defOpts('opts', 'Online', 'Online league', [
  { id: 'league', label: 'League ID', val: () => opts.league ? (opts.league.length > 18 ? opts.league.slice(0, 16) + '…' : opts.league) : 'None', set: () => askLeague(),
    desc: "A leaderboard shared with friends: make a free JSON bin at npoint.io (save it with {} in it), paste its ID here, and give your friends the same ID. Empty: no league." },
  { id: 'leagueAuto', label: 'Send my best laps', vals: ['Only when I say', 'After each race'], def: 1, en: () => !!opts.league, desc: 'After each race (and back at the menu), any new best laps go up to the league.' },
  { label: 'Sync now', act: () => leagueSync(), btn: () => leagueBusy ? 'Syncing…' : '⟳  Sync now', en: () => !!opts.league, desc: () => leagueMsg || 'Download the board and put up your best laps.' },
]);
// ---- Challenges: a race or a session with its own settings (yours are put back afterwards), an objective checked as it
// goes, and a medal at the end (🥇 🥈 🥉). The driving school, the daily challenge and the rest are built on this; the
// MODES tab lists them. A challenge: { id, sec, n, ic, desc, goal, tips, opts() (its settings), setup(st), tick(st),
// lap(st, time, deleted), finish(st) } - tick / lap / finish return { medal: 0-3 (0: failed), text } when it's decided.
let chal = null; // { def, prev (your settings it changed), st (its own state), res (the outcome) }
const CHALS = [], MEDAL_IC = ['✖', '🥉', '🥈', '🥇'], MEDAL_N = ['Not this time', 'Bronze', 'Silver', 'Gold'];
function startChal(def) {
  if (def.hot) { hsSetup(); return; } // (the hot seat: its own screens)
  if (def.story && storyStart(def)) return; // (a story chapter: locked, or its story card first)
  if (chal) endChal(); // (one after another: yours back first)
  if (def === DAILY) dailyRoll(); if (def === WEEKLY) weeklyRoll();
  useOpts(def.opts()); chal = { def, st: {}, res: null };
  setTab('race'); if (def.arena) loadTrack({ a: def.arena }); else menuTrack(); start(); hush();
}
function endChal() { if (!chal) return; chal = null; restoreOpts(); }
function chalDone(r) { // the medal's decided: keep your best, and say so
  if (!chal || chal.res || !r) return;
  if (r.keep) { // (an endless challenge, like a hot lap: keep the best medal, carry on)
    const id = chal.def.id, best = (stats.medals || (stats.medals = {}))[id] ?? -1;
    if (r.times) (stats.medalT || (stats.medalT = {}))[id] = r.times.map(t => +t.toFixed(2));
    if (r.medal > best) { addXp(MEDAL_XP[r.medal] - MEDAL_XP[Math.max(0, best)], 'Medal'); stats.medals[id] = r.medal; saveStats(); if (r.medal > 0) { toasts.push({ t: `${MEDAL_IC[r.medal]}  ${MEDAL_N[r.medal]} at ${chal.def.n}!`, sub: r.text, at: performance.now() }); if (r.medal === 3) celebrate(); } }
    else if (best < 0) { stats.medals[id] = r.medal; saveStats(); }
    if (CHALS.filter(c => c.sec === 'Hot laps').every(c => (stats.medals[c.id] || 0) === 3)) unlock('allGold');
    return;
  }
  chal.res = r; const id = chal.def.id, best = (stats.medals || (stats.medals = {}))[id] ?? -1;
  if (r.times) (stats.medalT || (stats.medalT = {}))[id] = r.times.map(t => +t.toFixed(2));
  if (r.medal > best) { addXp(MEDAL_XP[r.medal] - MEDAL_XP[Math.max(0, best)], 'Medal'); stats.medals[id] = r.medal; saveStats(); }
  chal.res.best = Math.max(r.medal, best); chal.res.newBest = r.medal > best && r.medal > 0;
  if (car) { car.done = car.done || mode === 'trial'; } // (a session: the car rolls to a stop)
  beep(r.medal ? 988 : 220, .25, 'triangle', .07); if (r.medal) setTimeout(() => beep(1318, .3, 'triangle', .07), 160);
  if (r.medal === 3) celebrate();
  if (CHALS.filter(c => c.sec === 'Driving school').every(c => (stats.medals[c.id] || 0) > 0)) unlock('school');
  if (chal.def === DAILY) dailyDone(r);
}
function chalTick() { if (chal && !chal.res && chal.def.tick) chalDone(chal.def.tick(chal.st)); }
const chalNext = () => { const k = CHALS.indexOf(chal.def), n = CHALS[k + 1]; return n && n.sec === chal.def.sec ? n : null; };
function drawChalHud() { // the objective, top centre (under the notices)
  if (!chal || chal.res || photo) return;
  const t = `${chal.def.ic}  ${chal.def.n.toUpperCase()} · ${typeof chal.def.goal === 'function' ? chal.def.goal(chal.st) : chal.def.goal}`;
  ctx.font = F(13, true); const w = ctx.measureText(t).width + 30, x = (VW - w) / 2, y = VH - 40 - (touchDriving() ? 116 : 0); // (clear of the speedometer, when the touch controls move it)
  panel(x, y, w, 28, 14); txt(t, VW / 2, y + 19, F(13, true), ACC, 'center');
}
function drawChalResult() { // the medal
  const r = chal.res, w = 520, h = 300, x = VW / 2 - w / 2, sl = chal.def.story && (opts.storyCards ?? 1) ? (r.medal ? chal.def.story.win : chal.def.story.lose) : null, sh = sl ? 24 + sl.length * 62 : 0, y = VH / 2 - (h + sh) / 2 + sh, nx = chalNext();
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, VW, VH);
  if (sl) { panel(x, y - sh - 10, w, sh, 18); drawStoryLines(sl, x + 20, y - sh + 2, w - 40); } // (the story: how it went)
  panel(x, y, w, h, 18); ctx.fillStyle = '#10131a'; ctx.globalAlpha = .6; ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.globalAlpha = 1;
  txt(`${chal.def.ic}  ${chal.def.n.toUpperCase()}`, VW / 2, y + 40, F(16, true), INFO, 'center');
  txt(MEDAL_IC[r.medal], VW / 2, y + 112, F(60), '#fff', 'center');
  txt(r.medal ? `${MEDAL_N[r.medal].toUpperCase()}!` : 'NOT THIS TIME', VW / 2, y + 150, F(26, true), r.medal ? ACC : BAD, 'center');
  wrap(r.text || '', x + 40, y + 180, w - 80, 18, F(14), '#d6dbe0');
  if (r.newBest) txt('New best medal!', VW / 2, y + 222, F(12, true), GOOD, 'center');
  const bw = 150, bx = VW / 2 - (bw * 3 + 20) / 2, by = y + h - 56;
  button('Try again (R)', bx, by, bw, 38, () => { paused = false; if (chal.def.rounds) startChal(chal.def); else reset(); }, !nx || !r.medal); // (a series: from round 1)
  if (nx) button('Next (Enter)', bx + bw + 10, by, bw, 38, () => startChal(nx), !!r.medal); else button('Modes', bx + bw + 10, by, bw, 38, () => { quitToMenu(); setTab('modes'); });
  button('Menu (Esc)', bx + 2 * (bw + 10), by, bw, 38, quitToMenu);
  if (chal.def.share) button('📋 Share', x + w - 112, y + 16, 96, 30, () => shareText(chal.def.share(r)));
}
// The MODES tab: every challenge, by section, and the one you pick: what to do, the medals, a start button
let modeSel = 0;
let modeScroll = 0;
function drawModes(L, top) {
  dailyRoll(); weeklyRoll(); // (a new day, a new challenge; a new week, a new hot lap)
  const h = VH - top - 26, lw = 300;
  panel(L, top, lw, h, 14);
  let yy0 = 0, sec0 = null; const rowY = CHALS.map(c => { if (c.sec !== sec0) { sec0 = c.sec; yy0 += 20; } const r = yy0; yy0 += 29; return r; }); // (where each row sits, before scrolling)
  const view = h - 24; modeScroll = clamp(modeScroll, 0, Math.max(0, yy0 - view));
  ctx.save(); ctx.beginPath(); ctx.rect(L, top + 8, lw, view + 4); ctx.clip();
  let y = top + 14 - modeScroll, sec = null;
  CHALS.forEach((c, i) => {
    if (c.sec !== sec) { sec = c.sec; txt(sec.toUpperCase(), L + 18, y + 12, F(11, true), INFO); y += 20; }
    if (y < top - 20 || y > top + h) { y += 29; return; }
    const on = i === modeSel, hov = hovered(L + 8, y, lw - 16, 27), m = (stats.medals || {})[c.id];
    if (on || hov) { ctx.fillStyle = on ? 'rgba(255,216,74,.16)' : 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(L + 8, y, lw - 16, 27, 8); ctx.fill(); }
    txt(c.ic, L + 26, y + 19, F(14), '#fff', 'center'); txt(c.n, L + 44, y + 18.5, F(14, on), on ? ACC : '#e6e9ee');
    txt(m > 0 ? MEDAL_IC[m] : m === 0 ? '·' : '', L + lw - 22, y + 19, F(14), DIM, 'right');
    if (y > top + 4 && y + 27 < top + h - 4) hit(L + 8, y, lw - 16, 27, () => { if (modeSel === i) startChal(c); modeSel = i; });
    y += 29;
  });
  ctx.restore();
  if (yy0 > view) { const k = view / yy0; ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.roundRect(L + lw - 7, top + 10 + modeScroll * k, 4, view * k, 2); ctx.fill(); }
  modeLay = { rowY, view };
  const c = CHALS[modeSel], x = L + lw + 10, w = 850 - lw - 10;
  panel(x, top, w, h, 14);
  if (!c) return;
  txt(`${c.ic}  ${c.n.toUpperCase()}`, x + 24, top + 40, F(22, true), '#fff');
  let yy = wrap(typeof c.desc === 'function' ? c.desc() : c.desc, x + 24, top + 72, w - 48, 19, F(14), '#d6dbe0') + 8;
  txt('THE GOAL', x + 24, yy, F(11, true), INFO); yy = wrap(c.goalText || c.goal, x + 24, yy + 20, w - 48, 19, F(14, true), ACC) + 8;
  if (c.medals) { const mt = (stats.medalT || {})[c.id]; txt('MEDALS', x + 24, yy, F(11, true), INFO); c.medals.forEach((t, k) => txt(`${MEDAL_IC[3 - k]}  ${t}${mt && mt[k] != null ? `: under ${mt[k].toFixed(2)}s` : ''}`, x + 24, yy + 22 + k * 20, F(13), '#e6e9ee')); yy += 22 + c.medals.length * 20 + 6; }
  if (c.tips) { txt('TIPS', x + 24, yy, F(11, true), INFO); yy = wrap(c.tips, x + 24, yy + 20, w - 48, 18, F(13), '#aeb6c0'); }
  const m = (stats.medals || {})[c.id], hl = c.hot && stats.hotseat && stats.hotseat[0], hw = hl && hl.p[0];
  txt(c.hot ? (hw && hw[1] != null ? `Last time: ${hw[0]} won at ${hl.t} (${hw[1].toFixed(2)})` : 'Two to eight drivers, one computer') : m > 0 ? `Your best: ${MEDAL_IC[m]} ${MEDAL_N[m]}` : m === 0 ? 'Tried: no medal yet' : 'Not tried yet', x + 24, top + h - 34, F(13, true), m > 0 || hw ? ACC : DIM);
  if (c === DAILY) { // the daily: today's best, the streak, friends' results today (a league), and when the next one comes
    const d = stats.daily && stats.daily.key === DAILY.key ? stats.daily : null, run = stats.dailyRun, mid = new Date(); mid.setHours(24, 0, 0, 0);
    const left = Math.max(0, mid - Date.now()), hm = `${Math.floor(left / 3.6e6)}h ${Math.floor(left / 6e4) % 60}m`;
    txt(d && d.score != null ? `Today: ${DAILY.race ? 'P' + d.score : d.score.toFixed(2) + 's'} ${MEDAL_IC[d.medal] || ''}` : 'Today: not done yet', x + 24, top + h - 90, F(13, true), '#fff');
    txt(`${run && run.n ? '🔥 ' + run.n + '-day streak · ' : ''}next challenge in ${hm}`, x + 24, top + h - 70, F(12), DIM);
    const fr = league && league.daily && league.daily[DAILY.key];
    if (fr && fr.length) txt('Friends today: ' + fr.slice(0, 4).map(e => `${String(e.n).slice(0, 10)} ${DAILY.race ? 'P' + e.s : (+e.s).toFixed(2)}`).join(' · '), x + 24, top + h - 112, F(12), INFO);
    if (d) button('📋 Share', x + w - 300, top + h - 56, 100, 40, () => shareText(DAILY.share(d)));
  }
  if (c === WEEKLY) { // the weekly: your best this week, the board (a league), and when the next one comes
    const wk = stats.weekly && stats.weekly.key === WEEKLY.key ? stats.weekly : null, mon = new Date(); mon.setHours(24, 0, 0, 0); while (mon.getDay() !== 1) mon.setDate(mon.getDate() + 1);
    const left = Math.max(0, mon - Date.now()), dh = `${Math.floor(left / 864e5)}d ${Math.floor(left / 3.6e6) % 24}h`;
    txt(wk ? `This week: ${wk.score.toFixed(2)}s` : 'This week: no time yet', x + 24, top + h - 90, F(13, true), '#fff');
    txt(`A new one on Monday (in ${dh})`, x + 24, top + h - 70, F(12), DIM);
    const fr = league && league.weekly && league.weekly[WEEKLY.key];
    if (fr && fr.length) txt('The board: ' + fr.slice(0, 5).map((e, i) => `${i + 1}. ${String(e.n).slice(0, 10)} ${(+e.s).toFixed(2)}`).join(' · '), x + 24, top + h - 112, F(12), INFO);
    else if (!opts.league) txt('Join an online league (Options > Online) to race your friends for the week.', x + 24, top + h - 112, F(12), DIM);
  }
  button('▶  START', x + w - 190, top + h - 56, 170, 40, () => startChal(c), true);
}
let modeLay = null;
MENU_KEYS.modes = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { modeSel = cyc(modeSel, e.key === 'ArrowDown' ? 1 : -1, CHALS.length); beep(520, .04); if (modeLay) { const y = modeLay.rowY[modeSel]; if (y - 24 < modeScroll) modeScroll = Math.max(0, y - 24); if (y + 29 > modeScroll + modeLay.view) modeScroll = y + 29 - modeLay.view; } }
  if ((e.key === 'Enter' || e.key === ' ') && CHALS[modeSel]) startChal(CHALS[modeSel]);
};
// ---- The daily challenge: a new one every day, the same for everyone (made up from the date): a track and layout, the
// weather, a car, and either a hot lap (your best of three laps) or a short race. Your best today is kept; a medal on days
// in a row builds a streak; Share copies your result as a line of text (and in an online league it goes up there too).
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const DAILY = { sec: 'Daily', ic: '📅', n: "Today's challenge" };
function dailyRoll() { // (rolled from the date: everyone gets the same one; a new one at midnight)
  const key = dayKey(); if (DAILY.key === key) return DAILY;
  const R = rng(nameHash('MiniRacer daily ' + key)), pick = a => a[(R() * a.length) | 0];
  const track = (R() * TRACKS.length) | 0, rev = R() < .35, wx = pick([0, 0, 0, 1, 1, 2, 3, 4, 5]), model = (R() * GT_N) | 0, race = R() < .4, rivals = 5 + ((R() * 8) | 0);
  const tn = TRACKS[track].name + (rev ? ' Reverse' : ''), where = `${tn}, ${WEATHER[wx].toLowerCase()}, in the ${MODELS[model].n} car`;
  Object.assign(DAILY, { key, id: 'daily-' + key, race, where: `${tn} (${WEATHER[wx].toLowerCase()})`,
    desc: race ? `${key}: a 3-lap race at ${where}, against ${rivals} rivals. The same challenge for everyone today.` : `${key}: a hot lap at ${where}: your best of three laps counts. The same challenge for everyone today.`,
    goal: race ? 'Win the race' : s => `Lap ${Math.min(3, (s.n || 0) + 1)} of 3 · best ${s.best ? s.best.toFixed(2) + 's' : '—'}`, goalText: race ? 'Win the race' : 'Your best of three laps',
    medals: race ? ['Win', 'A podium', 'The top half'] : ['A gold lap time', 'A silver lap time', 'A clean lap'],
    tips: 'A new challenge every day at midnight. Track limits are on: a lap with a strike is deleted.',
    opts: () => ({ mode: race ? 0 : 1, event: 0, track, layout: rev ? 1 : 0, wx, model, laps: 3, rivals, diff: race ? 1 : 2, quali: 0, practice: 0, classes: 0, format: 0, start: 0, trackLim: 2, tlDelete: 1, tlRaceDel: 0, wear: 1, damage: 1, pdmg: 1, rlAssist: 0, autoGas: 0 }),
    setup: race ? null : needRef,
    lap: race ? null : (st, lt, del) => {
      st.n = (st.n || 0) + 1; if (!del) st.best = Math.min(st.best ?? Infinity, lt);
      if (st.n < 3) return null;
      if (st.best == null) return { medal: 0, text: 'No clean laps: all three were deleted for track limits.' };
      const r = lapMedal(st, st.best, 1.18, 1.34); r.score = st.best; r.text = `Your best: ${st.best.toFixed(2)}s. ` + r.text.replace(/^A lap of [\d.]+s\. /, ''); return r;
    },
    finish: race ? () => { const p = result().indexOf(car) + 1, n = cars.length; return { medal: p === 1 ? 3 : p <= 3 ? 2 : p <= n / 2 ? 1 : 0, text: `You finished P${p} of ${n}.`, score: p }; } : null,
    share: r => `🏁 Mini Racer daily ${key} · ${MEDAL_IC[r.medal]} ${race ? 'P' + r.score : r.score ? r.score.toFixed(2) + 's' : 'no time'} · ${DAILY.where}` + (stats.dailyRun && stats.dailyRun.n > 1 ? ` · 🔥 ${stats.dailyRun.n}-day streak` : ''),
  });
  return DAILY;
}
// ---- The weekly league (MODES): a new hot lap every Monday, the same for everyone (made up from the week): a track, a
// layout, the weather and a car. As many tries as you like all week: your best counts, and in an online league everyone's
// best this week goes up on the board.
const weekKey = (d = new Date()) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, '0')}`; }; // (the ISO week)
const WEEKLY = { sec: 'Weekly league', ic: '🗓', n: "This week's hot lap", endless: true };
function weeklyRoll() {
  const key = weekKey(); if (WEEKLY.key === key) return WEEKLY;
  const R = rng(nameHash('MiniRacer weekly ' + key)), pick = a => a[(R() * a.length) | 0];
  const track = (R() * TRACKS.length) | 0, rev = R() < .3, wx = pick([0, 0, 0, 0, 1, 3, 4]), model = (R() * GT_N) | 0, tn = TRACKS[track].name + (rev ? ' Reverse' : '');
  Object.assign(WEEKLY, { key, id: 'weekly-' + key, where: `${tn} (${WEATHER[wx].toLowerCase()}, the ${MODELS[model].n} car)`,
    desc: `${key}: a hot lap at ${tn}, ${WEATHER[wx].toLowerCase()}, in the ${MODELS[model].n} car. As many tries as you like until Monday: your best counts, and in an online league (Options > Online) it goes up on the board against your friends'.`,
    goal: s => s.best ? `Your best this week: ${s.best.toFixed(2)}s` : 'Set a time', goalText: 'Your best lap of the week', medals: ['Gold', 'Silver', 'Bronze'],
    tips: 'Track limits are on: a lap with a strike is deleted. Esc when you are done, and come back any time this week.',
    opts: () => ({ mode: 1, event: 0, track, layout: rev ? 1 : 0, wx, model, diff: 2, trackLim: 2, tlDelete: 1, rlAssist: 0, autoGas: 0, wear: 1, damage: 1, pdmg: 1 }),
    setup: st => { st.ref = weekend.ref ?? (weekend.ref = refLap()); const w = stats.weekly; if (w && w.key === key) st.best = w.score; },
    lap: (st, lt, del) => { if (del) return null; st.best = Math.min(st.best ?? Infinity, lt); weeklyDone(lt); return hotMedal(st, lt); },
  });
  return WEEKLY;
}
function weeklyDone(lt) { const w = stats.weekly && stats.weekly.key === WEEKLY.key ? stats.weekly : null; if (!w || lt < w.score) { stats.weekly = { key: WEEKLY.key, score: +lt.toFixed(3), where: WEEKLY.where }; saveStats(); leagueDirty = true; } }
function dailyDone(r) { // today's best, and the streak (a medal on days in a row)
  const key = DAILY.key, b = stats.daily && stats.daily.key === key ? stats.daily : null;
  const better = !b || (r.score != null && (b.score == null || r.score < b.score));
  if (better) stats.daily = { key, medal: Math.max(r.medal, b ? b.medal : 0), score: r.score ?? (b && b.score), race: DAILY.race, where: DAILY.where };
  else stats.daily.medal = Math.max(stats.daily.medal, r.medal);
  if (r.medal > 0) {
    const run = stats.dailyRun || { last: null, n: 0 }, y = new Date(); y.setDate(y.getDate() - 1);
    if (run.last !== key) { run.n = run.last === dayKey(y) ? run.n + 1 : 1; run.last = key; }
    stats.dailyRun = run; if (run.n >= 7) unlock('week');
  }
  saveStats(); if (leagueUrl()) leagueDirty = true;
}
function shareText(t) { const ok = () => toasts.push({ t: '📋  Copied', sub: t.length > 60 ? t.slice(0, 58) + '…' : t, at: performance.now() }); if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok).catch(() => prompt('Copy this:', t)); else prompt('Copy this:', t); clearKeys(); }
defOpts('rules', 'Race weekend', 'Classes', [
  { id: 'classes', label: 'Classes', vals: ['One class (GT3)', 'Two classes (GT3 and GT4)'], def: 0, desc: 'Two classes racing together: the GT4s have less power and grip. Each class has its own positions and points (and champion); a GT4 gets the blue flag when a GT3 catches it. (Races and watching.)' },
  { id: 'gt4N', label: 'GT4s in the field', vals: ['A third', 'Half', 'Two thirds'], def: 0, en: () => opts.classes === 1, desc: 'How much of the field races in GT4 (the slower drivers).' },
  { id: 'myClass', label: 'Your class', vals: ['GT3', 'GT4'], def: 0, en: () => opts.classes === 1, desc: 'Race for the GT3 win, or the GT4 one.' },
]);
defOpts('rules', 'Race weekend', 'Two races', [
  { id: 'revN', label: 'Reversed for race 2', vals: ['The top 6', 'The top 8', 'The top 10', 'Everyone'], def: 1, desc: "With the Two races format: race 2's grid is race 1's result, with this many at the front in reverse order." },
  { id: 'r2Len', label: 'Race 2 length', vals: ['The same as race 1', 'Two thirds', 'Half'], def: 0, desc: 'How long race 2 is, against race 1.' },
]);
defOpts('rules', 'Race weekend', 'Endurance', [
  { id: 'fuelThr', label: 'Fuel use', vals: ['With distance', 'With distance and throttle'], def: 1, desc: 'With the throttle too: lifting and coasting into the braking zones saves fuel (LIFT on the speedometer, if the cue is on: Options > Assists).' },
  { id: 'fuelTarget', label: "Engineer's fuel target", vals: OFFON, def: 1, desc: 'When the flag is within reach on this tank with some saving, your engineer gives you a target each lap ("save 0.8 this lap"), and the speedometer shows how this lap is going against it.' },
  { id: 'fatigue', label: 'AI fatigue', vals: ['Off', 'On', 'Strong'], def: 1, desc: 'A long stint wears an AI driver out: a little slower, and more mistakes (😓 on the timing tower). A driver change brings in a fresh one; a pit stop is a short breather.' },
  { id: 'swaps', label: 'Driver swaps', vals: ['Off', 'At every stop', 'Every other stop'], def: 1, desc: 'In an endurance race, every car has two drivers who swap at the pit stops (a few seconds more at the stop). The timing tower shows who is driving (⇄: the co-driver). You drive both stints, under both names.' },
  { id: 'swapT', label: 'A driver change takes', vals: ['2 seconds', '3 seconds', '5 seconds'], def: 1, en: () => opts.swaps !== 0, desc: 'Added to the pit stop when the drivers swap.' },
  { id: 'swapMin', label: 'Minimum drive time', vals: ['None', 'A quarter of the race', 'A third of the race'], def: 0, en: () => opts.swaps !== 0, desc: 'Each driver has to drive at least this much of the race, or it is a 60-second penalty at the finish.' },
]);
defOpts('rules', 'Career', 'Money', [
  { id: 'sponsors', label: 'Sponsors', vals: OFFON, def: 1, desc: 'Each season, pick one of three sponsors: their name on your car, a signing fee, and a bonus every race you meet their goal (a top 5, a clean race, beating your teammate...).' },
  { id: 'careerPay', label: 'Prize money', vals: ['Low', 'Normal', 'High'], def: 1, desc: 'How much the races, bonuses and sponsors pay: Low makes the upgrades a slow grind, High a quick climb.' },
  { id: 'contracts', label: 'Contracts', vals: OFFON, def: 1, desc: "At the end of a season, teams can offer you a drive: their car, a salary and a share of the prize money, with a target for the championship. Or stay independent in your own car." },
  { id: 'careerPromo', label: 'Promotion', vals: ['The champion only', 'The top 3', 'The top 5'], def: 1, desc: 'Who is offered a move up to the next series at the end of a season.' },
]);
defOpts('rules', 'Career', 'Budget', [
  { id: 'budgetCap', label: 'Budget cap', vals: ['Off', 'Tight', 'Normal', 'Generous'], def: 2, desc: "A spending limit for each season, for the upgrades and the crash repairs together (the cap grows as you move up the series). Once it's spent, no more upgrades until next season." },
  { id: 'repairs', label: 'Repair bills', vals: OFFON, def: 1, desc: "After every career race the crash damage is repaired, and you pay for it: a dented nose is cheap, a wreck is not. (In a team's car, the team pays.)" },
  { id: 'budgetPen', label: 'Over the cap', vals: ['A fine (twice the overspend)', 'Points docked'], def: 0, en: () => opts.budgetCap !== 0, desc: 'Repair bills can still take you over the cap: the penalty when they do. Points docked: one championship point for every $2,000 over.' },
]);
defOpts('rules', 'Career', 'Testing', [
  { id: 'testDays', label: 'Test days', vals: ['Off', 'One, halfway through a season', 'Before every round'], def: 1, desc: "A day at the next round's circuit on your own (the CAREER tab: TEST DAY): drive your car as it is, or with one more level of an upgrade you haven't bought, and compare the laps before you spend the money." },
  { id: 'testLen', label: 'A test day lasts', vals: ['Until you stop (Esc)', '5 laps', '10 laps'], def: 0, en: () => opts.testDays !== 0, desc: 'How many laps you get.' },
]);
defOpts('rules', 'Weather', 'Track temperature', [
  { id: 'trackTemp', label: 'Track temperature', vals: OFFON, def: 1, desc: 'The sun heats the track and a cloud, the rain or the sun going down cools it. On a hot track the tyres run hotter and wear faster; a cold one has less grip. (In the corner of the minimap.)' },
  { id: 'clouds', label: 'Clouds', vals: ['Clear skies', 'Some clouds', 'Changeable'], def: 1, en: () => opts.trackTemp !== 0, desc: 'How much cloud comes and goes over the sun, cooling the track as it does.' },
]);
defOpts('rules', 'Weather', 'Forecast', [
  { id: 'fcShow', label: 'Weekend forecast', vals: HIDESHOW, def: 1, desc: 'With the weather on Random: the forecast on the Race tab (the sky, and the chance of rain in the race), and your engineer reminds you at the start.' },
  { id: 'fcAcc', label: 'Forecasters', vals: ['Spot on', 'Good', 'Unreliable'], def: 1, en: () => opts.fcShow !== 0, desc: 'How far to trust them: Spot on is always right; Unreliable is little better than a guess.' },
]);
defOpts('rules', 'Weather', 'Rain', [
  { id: 'rainLocal', label: 'Rain', vals: ['The whole track at once', 'Showers'], def: 1, desc: 'With the weather on Random: rain comes as a shower drifting across on the wind (watch the radar on the minimap). Part of the lap can be soaking while the rest is dry, and it dries out behind the shower.' },
  { id: 'rainSize', label: 'Shower size', vals: ['Small', 'Medium', 'Large'], def: 1, en: () => opts.rainLocal !== 0, desc: 'How much of the circuit a shower covers at once.' },
]);
defOpts('rules', 'Weather', 'Storms', [
  { id: 'storms', label: 'Thunderstorms', vals: ['Off', 'Thunder and lightning', 'With red flags'], def: 1, desc: 'A race with rain in it can bring a storm (more often in summer): lightning flashes, and the thunder after it, later and quieter the further away the strike (count the seconds: three to a kilometre). With red flags: a strike right by the circuit stops the race (if Rules > Flags & safety > Red flags is on).' },
]);
defOpts('rules', 'Weather', 'Mist', [
  { id: 'mist', label: 'Morning mist', vals: ['Off', 'Light', 'Thick'], def: 1, desc: 'A dawn race starts with mist lying in the low ground and over the water, in banks that drift on the breeze and burn off as the sun climbs (gone by about half distance). In a bank the world goes milky, and the AI drivers ease off a touch.' },
]);
defOpts('rules', 'Weather', 'Standing water', [
  { id: 'puddles', label: 'Puddles', vals: ['Off', 'Some', 'Lots'], def: 1, pre: { Arcade: 0 }, ch: () => puddlesInit(), desc: 'In the rain, water collects in the dips and along the edges here and there: dark, shiny patches that grow while it rains and shrink as it dries. Hit one at speed and you aquaplane: the grip goes for a moment and the steering goes light (AQUAPLANING on the speedometer). Wet tyres cope best, slicks worst. The AI drivers lift through the deep ones.' },
]);
defOpts('rules', 'Weather', 'Wind', [
  { id: 'wind', label: 'Wind', vals: ['Off', 'Light', 'Normal', 'Strong'], def: 2, pre: { Arcade: 0 }, desc: 'Every race has its own wind, from calm to blustery (the arrow on the minimap, and the windsocks by the marshal posts). Into a headwind the cars top out lower but stop sooner; with the wind behind them they are quicker down the straight and need to brake earlier; a tow is worth more into the wind. Not in time trials.' },
  { id: 'windGust', label: 'Gusts', vals: OFFON, def: 1, en: () => opts.wind !== 0, desc: 'Now and then a gust: stronger for a few seconds, and a nudge sideways at speed when it blows across the track.' },
]);
defOpts('rules', 'Weather', 'Seasons', [
  { id: 'seasons', label: 'Seasons', vals: OFFON, def: 1, ch: () => reloadLook(), desc: 'Every race has a date. The scenery changes through the year (blossom and fresh grass in spring, dry summer grass, autumn colours, bare trees in winter: never snow), and so do the air and track temperatures, the sun (low in winter, the shadows long) and the chance of rain (wetter in spring and autumn, fewer showers in summer). In the tropics, only the heat.' },
  { id: 'seasonWhen', label: 'Time of year', vals: ['Through the year', 'Random', 'Spring', 'Summer', 'Autumn', 'Winter'], def: 0, en: () => opts.seasons !== 0, ch: () => reloadLook(), desc: "Through the year: a championship's rounds run from March to November; a single race is on today's date. Random: any day of the year. Or always the one season (at Bathurst too: the seasons there are the other way round)." },
]);
defOpts('opts', 'Graphics', 'Sun', [
  { id: 'sunReal', label: 'Sun', vals: ['Classic (top left)', 'Where it really is'], def: 1, ch: () => reloadLook(), desc: "Where it really is: each circuit at its own latitude (north is up the map), on the race's date and time of day. The sun sets in the west (further north in summer), it is low in winter with long shadows, and at Bathurst the midday sun is in the north. Every shadow falls away from it, the hills are lit from its side, and a sunset glows from where the sun really is. Classic: always from the top left." },
  { id: 'glare', label: 'Low sun glare', vals: OFFON, def: 1, desc: 'Heading straight into a low sun (dawn, dusk): a dazzle of light from that side of the screen.' },
]);
defOpts('rules', 'Tracks', 'Hills', [
  { id: 'elev', label: 'Hills', vals: ['Flat', 'Normal', 'Strong'], def: 1, pre: { Arcade: 0 }, ch: () => applyHillsToAI(), desc: () => `Uphill the cars slow down and stop sooner; downhill they run faster and need longer to brake. The real circuits have their real hills (Bathurst climbs 170 m), the others the lie of their land.${T && elevRange ? ` This track: ${Math.round(elevRange)} m from top to bottom.` : ''}` },
  { id: 'elevCrest', label: 'Crests and dips', vals: OFFON, def: 1, en: () => opts.elev !== 0, ch: () => applyHillsToAI(), desc: 'Over a crest at speed the car goes light (less grip, and it slides); in a dip it is pressed down (more grip). Eau Rouge!' },
]);
defOpts('rules', 'Tracks', 'Kerbs', [
  { id: 'kerbs', label: 'Kerbs', vals: ['All flat', 'Rumble strips and sausage kerbs', 'Rumble strips only'], def: 1, desc: 'Rumble strips (ridged) shake the car and cost a little grip. Sausage kerbs (yellow humps behind the apex of each chicane) throw the car sideways if you cut across them: they can spin you, or do some damage. (From the next track loaded.)' },
  { id: 'kerbDmg', label: 'Sausage kerb damage', vals: OFFON, def: 1, en: () => opts.kerbs === 1, desc: 'Hitting one hard dents the car a little.' },
]);
defOpts('rules', 'Tracks', 'Track evolution', [
  { id: 'rubber', label: 'Rubbering in', vals: ['Off', 'Normal', 'Fast'], def: 1, pre: { Arcade: 0 }, desc: 'Rubber goes down on the racing line as the cars lap, so the grip there gets better through qualifying and the race (off the line, not so much). Rain washes it away.' },
  { id: 'rubStart', label: 'The track at the start', vals: ['Green', 'Some rubber', 'Rubbered in'], def: 1, en: () => opts.rubber !== 0, desc: 'Green: slippery at first, and the grip comes as you go. Rubbered in: plenty from the first lap.' },
  { id: 'marbles', label: 'Marbles', vals: ['Off', 'Normal', 'Lots'], def: 1, pre: { Arcade: 0 }, desc: 'Worn-off bits of rubber collect off the line in the corners. Drive through them and there is less grip, and your tyres pick some up for a few seconds (MARBLES on the speedometer). Rain washes them away.' },
]);
defOpts('rules', 'Tracks', 'Layouts', [
  { id: 'alts', label: 'Alternate layouts', vals: OFFON, def: 1, ch: () => { const t = TRACKS[opts.track]; if (!opts.alts && t && t.alt) { opts.track = TRACKS.findIndex(b => b.name === t.alt); menuTrack(); } },
    desc: () => `The other circuits at the same tracks, in the track list, Random, championships and careers: ${TRACKS.filter(t => t.alt).map(t => t.name).join(', ')}. (Off: just the main circuits.)` },
  { id: 'mirror', label: 'Mirror mode', vals: OFFON, def: 0, ch: () => menuTrack(), desc: 'Every circuit flipped left to right: the left-handers become right-handers, and the pits change sides. Lap records and ghosts are kept apart ("Mirror"). Not in challenges, and not at Bahrain or Monte Carlo.' },
]);
defOpts('rules', 'Tracks', 'Pit lanes', [
  { id: 'pitVar', label: 'Pit lanes', vals: ['All the same', 'Per circuit'], def: 1, ch: () => reloadLook(), desc: 'Per circuit: every pit lane has its own speed limit (60 km/h on the street circuits and at Brands Hatch and Bathurst, 100 on the long fast ones, 80 elsewhere), narrow single-file lanes on the street circuits, and on the made-up circuits a lane of its own length (an early way in, or a long way out), where the track allows. All the same: 110 km/h, and the standard lane everywhere. (From the next track loaded.)' },
]);
defOpts('rules', 'Tracks', 'Hazards', [
  { id: 'hazards', label: 'Trackside hazards', vals: ['Off', 'Now and then', 'Often'], def: 1, pre: { Arcade: 0 }, desc: 'Now and then something strays onto the circuit, to suit the place: ducks waddling across, a deer bounding over in the autumn woods, a hare, seagulls landing by the sea, a tumbleweed rolling over the desert, a plastic bag blowing across a street circuit, a dog on the loose. The marshals wave a yellow flag; slow down and go round. (A bag can catch on your nose: a little less top speed until it blows off. Pull out of the tow.)' },
  { id: 'hazAnimals', label: 'Animals', vals: OFFON, def: 1, en: () => opts.hazards !== 0, desc: 'Off: just the tumbleweed and the litter. (The animals always get away.)' },
]);
defOpts('opts', 'Profile', 'Levels', [
  { id: 'newsTicker', label: 'News ticker', vals: HIDESHOW, def: 1, desc: 'The latest headlines, across the top of the menu (all of them: Records > News).' },
  { id: 'xpOn', label: 'XP and levels', vals: HIDESHOW, def: 1, desc: 'XP for everything you do (laps, overtakes, finishing, wins, poles, clean races, medals, achievements), and levels with titles from Rookie to Legend.' },
  { id: 'unlockAll', label: 'Livery rewards', vals: ['Earn them', 'Everything unlocked now'], def: 0, desc: 'Five livery patterns (Flames, Lightning, Carbon fibre, Gold leaf, Camo) come at levels 3, 6, 10, 15 and 20, and ten more are collected with achievements (Starry night, Laurels, Shark and the rest: see Records > Achievements). Or have them all now.' },
  { label: 'Your level', val: () => `${lvOf(stats.xp || 0)} · ${titleOf(lvOf(stats.xp || 0))} (${(stats.xp || 0).toLocaleString()} XP)`, set: () => {}, desc: () => `${(xpFor(lvOf(stats.xp || 0)) - (stats.xp || 0)).toLocaleString()} XP to the next level.` },
]);
defOpts('opts', 'Time trial', 'Ghosts', [
  { id: 'ghOwn', label: 'Your ghost', vals: ['Off', "This session's best", 'Your best ever'], def: 1, ch: () => { ghost = null; ghostTime = Infinity; if (opts.ghOwn === 2) loadBestGhost(); },
    desc: 'The see-through car you chase in time trial: your best lap since you started, or your best-ever lap here (kept in this browser).' },
  { id: 'ghFriends', label: "Friends' ghosts", vals: OFFON, def: 1, desc: 'Race the ghosts your friends sent you (Records > Ghosts): all of them on the track at once.' },
  { id: 'ghMax', label: 'Ghosts at once', rng: [1, FG_MAX, 1], def: FG_MAX, en: () => opts.ghFriends !== 0, desc: "How many of your friends' ghosts race with you on one track (the quickest)." },
  { id: 'ghAlpha', label: 'See-through', rng: [15, 80, 5], def: 35, fmt: v => v + '%', desc: 'How solid the ghosts are drawn.' },
  { id: 'ghTags', label: 'Ghost names', vals: HIDESHOW, def: 1, desc: "Your friends' names over their ghosts." },
  { id: 'ghBoard', label: 'Ghost leaderboard', vals: HIDESHOW, def: 1, desc: "Top left in time trial: your best lap among your friends' ghosts' times." },
  { label: 'Manage ghosts', en: () => mode === 'menu', act: () => { setTab('records'); recPage = REC_PAGES.findIndex(p => p[0] === 'Ghosts'); }, btn: () => 'Records › Ghosts', desc: 'Switch ghosts on and off, remove them, or add a friend\'s code.' },
]);
defOpts('opts', 'Time trial', 'The learner', [
  { id: 'ttLearn', label: 'The learner', vals: OFFON, def: 1, ch: () => { learn = null; }, desc: 'A ghost that learns your line (🧠): from your second lap it drives the quickest bits of all your clean laps so far, stitched into one lap. A little slower than that at first, a little quicker with every lap you do, until it is just ahead of your best possible lap: there is always a target.' },
  { id: 'ttLearnRate', label: 'How fast it learns', vals: ['Slowly', 'Normally', 'Quickly'], def: 1, en: () => opts.ttLearn !== 0, desc: 'Slowly: about ten laps to learn all it can; Normally: about six; Quickly: four.' },
  { id: 'ttLearnCol', label: 'Its colour', vals: ['Orange', 'Cyan', 'Green', 'Pink'], def: 0, en: () => opts.ttLearn !== 0, desc: 'The colour of the learner ghost (and its time, top left).' },
]);
// ---- Online races (Options > Online > Online race, or the 🌐 button on the RACE tab): race your friends, each on their own
// computer, straight from browser to browser (WebRTC; no game server). One of you hosts: the race runs on the host's
// computer, with the host's settings and track, and your friends' cars take the places of AI drivers (their own names: a
// friend called Cody takes Cody's car). Each guest sends their steering and pedals; the host sends back where every car is,
// 30 times a second, and the guest's game draws the race from that (lap times, positions and the HUD worked out as usual).
// Connecting: with an online league (or gallery) bin, a room code of four letters; without one, two long codes to swap
// (the host's invitation, then the guest's answer) by chat or email. Built-in and generated tracks only (yours aren't on
// your friends' computers). Online, guests' tyres don't wear (no pit stops for them yet).
let net = null; // { role: 'host' | 'guest', peers: [{ pc, dc, name, inp, car, open, code }], ... } or null
let netUI = null; // (the online race window: { tab: 'host' | 'join', code, msg, ... })
const NET_ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const NET_MAX = () => (opts.netMax ?? 1) + 1;
const netGuest = () => !!net && net.role === 'guest' && !!net.live && mode === 'race';
const netHosting = () => !!net && net.role === 'host' && net.peers.some(p => p.open);
async function sdpCode(desc) { const bytes = [...new TextEncoder().encode(JSON.stringify({ t: desc.type, s: desc.sdp }))]; try { return 'MRN1-' + b64(await squeeze(bytes)); } catch (e) { return 'MRN1~' + b64(bytes); } }
async function sdpOf(code) { const s = String(code || '').replace(/\s/g, ''); if (!/^MRN1[-~]/.test(s)) throw new Error('not a code'); const b = s[4] === '~' ? unb64(s.slice(5)) : await squeeze(unb64(s.slice(5)), true); const d = JSON.parse(new TextDecoder().decode(new Uint8Array(b))); if (!d || (d.t !== 'offer' && d.t !== 'answer') || typeof d.s !== 'string') throw new Error('bad code'); return { type: d.t, sdp: d.s }; }
const iceDone = pc => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
const netSay = m => { if (netUI) netUI.msg = m; flash = m; flashT = 180; };
const netName = () => (opts.pname || '').trim().slice(0, 14) || 'Guest';
const roomCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[(Math.random() * 24) | 0]).join('');
async function binRooms(fn) { // (signalling through the league's / gallery's bin: d.rooms { CODE: { o, a, at } })
  const url = galUrl(); if (!url) throw new Error('no bin');
  const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  let d = await r.json(); if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
  const rooms = d.rooms && typeof d.rooms === 'object' && !Array.isArray(d.rooms) ? d.rooms : {}; for (const k of Object.keys(rooms)) if (!rooms[k] || Date.now() - (rooms[k].at || 0) > 15 * 60e3) delete rooms[k]; d.rooms = rooms;
  const out = fn(rooms); if (out === false) return rooms;
  const w = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); if (!w.ok) throw new Error('upload: HTTP ' + w.status);
  return rooms;
}
function netPeer(p) { // (a data channel's messages)
  p.dc.onopen = () => { p.open = true; if (net.role === 'host') { netSay(`🌐 ${p.name || 'A friend'} is in`); } else { netSay('🌐 Connected: waiting for the host to start'); p.dc.send(JSON.stringify({ k: 'hi', n: netName(), col: myCol(), liv: myLivery() })); } };
  p.dc.onclose = () => { p.open = false; if (!net) return; if (net.role === 'guest') { const was = net.live; netClose(); if (was && mode === 'race') { quitToMenu(); } netSay('🌐 The host has gone'); } else { if (p.car) { delete p.car.net; say(`🌐 ${p.name} has left: an AI driver takes over`, '#9cf'); } netSay(`🌐 ${p.name || 'A friend'} left`); } };
  p.dc.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (er) { return; } if (m && typeof m.k === 'string') (net.role === 'host' ? netHostMsg : netGuestMsg)(p, m); };
}
async function netHost() { // open a seat: a new invitation
  if (!net || net.role !== 'host') { netClose(); net = { role: 'host', peers: [] }; }
  if (net.peers.filter(p => p.open || p.wait).length >= NET_MAX()) { netSay(`🌐 The room is full (${NET_MAX()} friends: Options > Online)`); return; }
  const pc = new RTCPeerConnection({ iceServers: NET_ICE }), dc = pc.createDataChannel('race', { ordered: false, maxRetransmits: 0 }), p = { pc, dc, name: '', inp: { up: 0, dn: 0, st: 0 }, open: false, wait: true };
  net.peers.push(p); netPeer(p);
  await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc);
  const code = await sdpCode(pc.localDescription);
  if (galUrl() && (opts.netSig ?? 0) === 0) { // (a room code, through the bin)
    const room = roomCode(); p.room = room;
    try { await binRooms(rs => { rs[room] = { o: code, a: null, at: Date.now() }; }); netUI = { ...(netUI || {}), tab: 'host', room, code: null, msg: `Room ${room}: tell your friend the code` }; netPoll(p); }
    catch (e) { netUI = { ...(netUI || {}), tab: 'host', code, msg: `The bin didn't answer (${e.message}): send this code instead` }; }
  } else netUI = { ...(netUI || {}), tab: 'host', code, room: null, msg: 'Send this invitation to your friend; paste their answer below' };
}
async function netPoll(p) { // (the host: the guest's answer, from the bin)
  for (let k = 0; k < 150 && net && net.peers.includes(p) && !p.open && !p.answered; k++) {
    await new Promise(r => setTimeout(r, 2000));
    try { const rs = await binRooms(() => false), r = rs[p.room]; if (r && r.a) { await netAnswer(p, r.a); binRooms(rs2 => { delete rs2[p.room]; }).catch(() => {}); return; } } catch (e) {}
  }
}
async function netAnswer(p, code) { try { await p.pc.setRemoteDescription(await sdpOf(code)); p.answered = true; netSay('🌐 Connecting…'); } catch (e) { netSay("🌐 That answer didn't work: check it was copied in full"); } }
async function netJoin(codeOrRoom) { // a guest: the host's invitation (or a room code) → our answer
  netClose(); const pc = new RTCPeerConnection({ iceServers: NET_ICE }), p = { pc, dc: null, open: false };
  net = { role: 'guest', peers: [p], live: false };
  pc.ondatachannel = e => { p.dc = e.channel; netPeer(p); };
  let s = String(codeOrRoom || '').trim(), room = null;
  if (/^[A-Za-z]{4}$/.test(s)) { room = s.toUpperCase(); try { const rs = await binRooms(() => false); if (!rs[room]) { netSay(`🌐 No room ${room} (check the code, and that you're in the same league)`); netClose(); return; } s = rs[room].o; } catch (e) { netSay(`🌐 Couldn't reach the bin (${e.message})`); netClose(); return; } }
  try { await pc.setRemoteDescription(await sdpOf(s)); } catch (e) { netSay("🌐 That invitation didn't work: check it was copied in full"); netClose(); return; }
  await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc);
  const ans = await sdpCode(pc.localDescription);
  if (room) { try { await binRooms(rs => { if (rs[room]) rs[room].a = ans; }); netUI = { ...(netUI || {}), tab: 'join', ans: null, msg: '🌐 Answer sent: connecting…' }; } catch (e) { netUI = { ...(netUI || {}), tab: 'join', ans, msg: 'The bin didn\'t take the answer: send this to the host instead' }; } }
  else netUI = { ...(netUI || {}), tab: 'join', ans, msg: 'Send this answer back to the host' };
}
function netClose() { if (!net) return; for (const p of net.peers) { try { p.dc && p.dc.close(); } catch (e) {} try { p.pc.close(); } catch (e) {} } const was = net; net = null; if (was.role === 'guest' && was.live) restoreOpts(); }
function netHostMsg(p, m) {
  if (m.k === 'hi') { p.name = String(m.n || 'Guest').replace(/[^\w .'-]/g, '').slice(0, 14) || 'Guest'; if (p.name === 'You' || net.peers.some(o => o !== p && o.name === p.name)) p.name += ' ' + (net.peers.indexOf(p) + 1); p.col = isHex(m.col) ? m.col : '#2b6fe0'; p.liv = m.liv && typeof m.liv === 'object' ? { pat: clamp(m.liv.pat | 0, 0, LIVERIES.length - 1), num: clamp(m.liv.num | 0, 1, 99), model: 0, c2: isHex(m.liv.c2) ? m.liv.c2 : null, own: 1, ns: m.liv.ns ? 1 : 0, nc: isHex(m.liv.nc) ? m.liv.nc : null, db: clamp(m.liv.db | 0, 0, DECALS.length - 1), ds: clamp(m.liv.ds | 0, 0, DECALS.length - 1) } : null; p.wait = false; netSay(`🌐 ${p.name} is in the room`); }
  else if (m.k === 'in' && Array.isArray(m.v)) { const [u, d, s] = m.v.map(Number); p.inp = { up: clamp(u || 0, 0, 1), dn: clamp(d || 0, 0, 1), st: clamp(s || 0, -1, 1) }; }
}
function netHostReset() { // (the host's reset: friends into AI drivers' cars, then the race goes out to them)
  if (!netHosting() || mode !== 'race') { if (net && net.role === 'host') for (const p of net.peers) p.car = null; return; }
  const ref = tRef(T); if (!(typeof ref === 'number' || (ref && ref.g != null))) { netSay('🌐 Online races: a built-in or generated track only'); return; }
  const free = [...ais].reverse();
  for (const p of net.peers.filter(p => p.open && p.name)) {
    let c = ais.find(o => o.name === p.name && !o.net) || free.find(o => !o.net); if (!c) continue;
    if (c.name !== p.name) { if (weekend.pace) weekend.pace[p.name] = weekend.pace[c.name]; c.name = p.name; c.cfg.name = p.name; }
    c.col = p.col || c.col; if (p.liv) c.liv = p.liv; c.net = p; p.car = c;
  }
  const init = { k: 'init', ref, rev: T.rev ? 1 : 0, laps: LAPS, w: opts.weather, GO, st: step, rain: rainOn ? 1 : 0, cars: cars.map(c => ({ n: c === car ? (opts.pname || 'Host').slice(0, 14) : c.name, col: c.col, liv: c.liv })) };
  for (const p of net.peers) if (p.open && p.car) p.dc.send(JSON.stringify({ ...init, you: cars.indexOf(p.car) }));
}
function netDrive(c, go) { // (the host: a friend's car, on their inputs)
  const i = c.net.inp, run = (go || rolling) && !c.done && step >= (c.reactAt || 0);
  c.pitPlan = c.pitting = false; c.tyre = c.lapTyre = 1; if (c.fuel != null) c.fuel = Math.max(c.fuel, 1);
  physics(c, run ? i.up : 0, run ? i.dn : 0, i.st);
}
function netHostTick() { // (every other step: where everyone is)
  if (!netHosting() || step % 2 || mode !== 'race') return;
  const r = v => Math.round(v * 10) / 10, s = JSON.stringify({ k: 's', s: step, rain: rainOn ? 1 : 0, fin: finished ? 1 : 0, c: cars.map(c => [r(c.x), r(c.y), +c.a.toFixed(3), +c.f.toFixed(3), c.out ? 1 : 0, c.brake ? 1 : 0]) });
  for (const p of net.peers) if (p.open && p.car && p.dc.readyState === 'open' && p.dc.bufferedAmount < 64e3) p.dc.send(s);
}
function netGuestMsg(p, m) {
  if (m.k === 'init' && Array.isArray(m.cars) && m.cars.length >= 2 && m.cars.length <= 40) { net.init = m; net.snaps = []; netGuestStart(m); }
  else if (m.k === 's' && Array.isArray(m.c) && net.live) { net.snaps.push(m); if (net.snaps.length > 12) net.snaps.shift(); }
}
function netGuestStart(m) {
  const gen = m.ref && typeof m.ref === 'object' && m.ref.g != null, tk = gen ? TRACKS.length + 1 : clamp(m.ref | 0, 0, TRACKS.length - 1);
  if (mode !== 'menu') { const keep = net; net = null; quitToMenu(); net = keep; }
  useOpts({ ...CHAL_RACE, track: tk, seed: gen ? m.ref.g : opts.seed, layout: m.rev ? 1 : 0, wx: clamp(m.w | 0, 0, WEATHER.length - 1), rivals: m.cars.length - 1, laps: clamp(m.laps | 0, 1, 99), wear: 0, teams: 0, rival: 0, p2p: 0, tvIntro: 0, autosave: 0, sc: 0, bets: 0 });
  net.live = true; setTab('race'); menuTrack(); start();
  net.map = []; const others = [...ais]; m.cars.forEach((e, j) => { const c = j === m.you ? car : others.shift(); if (!c) return; net.map[j] = c; if (c !== car) { c.name = String(e.n || '?').slice(0, 14); c.col = isHex(e.col) ? e.col : c.col; if (e.liv && typeof e.liv === 'object') c.liv = { ...c.liv, ...e.liv }; } });
  GO = m.GO; step = m.st; rainOn = !!m.rain; netSay('🌐 Online race: go!'); netUI = null;
}
function netGuestApply() { // (the guest's update, in place of the physics: every car where the host says, a little behind)
  const S = net.snaps; if (!S.length) return;
  const last = S[S.length - 1], want = last.s - 3; if (Math.abs(step - want) > 12) step = want; // (keep pace with the host)
  let a = S[0], b = S[0]; for (const q of S) { if (q.s <= step) a = q; if (q.s >= step) { b = q; break; } } if (b.s < a.s) b = a;
  const t = b.s > a.s ? clamp((step - a.s) / (b.s - a.s), 0, 1) : 0, lerpA = (x, y) => x + wrapA(y - x) * t;
  net.map.forEach((c, j) => { const p = a.c[j], q = b.c[j]; if (!c || !p || !q) return; const ox = c.x, oy = c.y; c.x = p[0] + (q[0] - p[0]) * t; c.y = p[1] + (q[1] - p[1]) * t; c.a = lerpA(p[2], q[2]); c.f = p[3] + (q[3] - p[3]) * t; c.vx = c.x - ox; c.vy = c.y - oy; c.brake = !!q[5]; if (q[4] && !c.out) c.out = true; });
  rainOn = !!last.rain; sc = null; fcy = null; redFlag = null;
}
function netGuestSend() { const p = net && net.peers[0]; if (p && p.open && p.dc.readyState === 'open') p.dc.send(JSON.stringify({ k: 'in', v: [+inp.up.toFixed(2), +inp.dn.toFixed(2), +inp.st.toFixed(2)] })); }
function drawNetUI() { // the online race window (menu)
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const w = Math.min(700, VW - 32), h = 420, x = VW / 2 - w / 2, y = VH / 2 - h / 2, u = netUI;
  panel(x, y, w, h, 18); txt('🌐  ONLINE RACE', x + 24, y + 38, F(18, true), ACC);
  button('Host', x + w - 260, y + 18, 110, 30, () => { u.tab = 'host'; }, u.tab === 'host'); button('Join', x + w - 140, y + 18, 110, 30, () => { u.tab = 'join'; }, u.tab === 'join');
  const ok = typeof RTCPeerConnection === 'function'; if (!ok) { wrap('This browser can\'t do online races (no WebRTC).', x + 24, y + 90, w - 48, 20, F(14), BAD); }
  else if (u.tab === 'host') {
    wrap(`You host: your track and settings (the RACE tab), your friends in the AI drivers' cars. ${galUrl() && (opts.netSig ?? 0) === 0 ? 'Open a seat, and tell your friend the room code (you\'re in the same league).' : 'Open a seat, send the invitation code to your friend, and paste their answer here.'} Then press START on the RACE tab.`, x + 24, y + 72, w - 48, 19, F(13.5), '#d6dbe0');
    button('➕  Open a seat', x + 24, y + 140, 170, 34, netHost, true);
    if (u.room) txt(`ROOM  ${u.room}`, x + 220, y + 165, F(26, true), '#fff');
    if (u.code) { button('📋  Copy the invitation', x + 210, y + 140, 210, 34, () => shareText(u.code)); button('⤓  Paste their answer', x + 430, y + 140, 200, 34, () => { const a = prompt('Paste your friend\'s answer code:'); clearKeys(); const p = net && net.peers.filter(p => !p.open).pop(); if (a && p) netAnswer(p, a); }); }
    const ps = net && net.role === 'host' ? net.peers : [];
    txt('IN THE ROOM', x + 24, y + 210, F(11, true), INFO);
    txt(`🏠 ${opts.pname || 'You'} (host)`, x + 24, y + 234, F(14, true), '#fff');
    ps.forEach((p, i) => txt(`${p.open ? '🟢' : '⏳'} ${p.name || (p.open ? 'Connecting…' : 'Waiting for a friend…')}`, x + 24, y + 258 + i * 22, F(14), p.open ? '#fff' : DIM));
  } else {
    wrap(`Your friend hosts: their track, their settings. ${galUrl() ? 'Type their room code (4 letters), or paste the invitation they sent.' : 'Paste the invitation they sent, then send them your answer.'} The race starts when they press START. Set your name (Garage) first, so they know who you are.`, x + 24, y + 72, w - 48, 19, F(13.5), '#d6dbe0');
    button(galUrl() ? '⌨  Room code or invitation' : '⤓  Paste the invitation', x + 24, y + 140, 250, 34, () => { const c = prompt(galUrl() ? 'The room code (4 letters), or the invitation code:' : 'Paste the invitation code:'); clearKeys(); if (c) netJoin(c); }, true);
    if (u.ans) button('📋  Copy your answer', x + 290, y + 140, 200, 34, () => shareText(u.ans));
    const p = net && net.role === 'guest' && net.peers[0]; txt(p ? (p.open ? '🟢 Connected: waiting for the host to start' : '⏳ Connecting…') : 'Not connected', x + 24, y + 220, F(14, true), p && p.open ? GOOD : DIM);
  }
  if (u.msg) wrap(u.msg, x + 24, y + h - 92, w - 48, 18, F(13), INFO);
  button(net ? '✕  Leave' : 'Close', x + 24, y + h - 54, 120, 36, () => { if (net) { netClose(); netSay('🌐 Left'); } else netUI = null; });
  button('Done (Esc)', x + w - 154, y + h - 54, 130, 36, () => { netUI = null; }, true);
}
function netOpen() { netUI = { tab: net && net.role === 'guest' ? 'join' : 'host', msg: '' }; if (mode !== 'menu') quitToMenu(); }
defOpts('opts', 'Online', 'Online race', [
  { label: 'Race friends online', act: () => netOpen(), btn: () => net ? (net.role === 'host' ? `🌐  Hosting (${net.peers.filter(p => p.open).length})` : '🌐  Joined') : '🌐  Host or join', desc: 'Each on your own computer, straight from browser to browser: one hosts (their track and settings), the others take AI drivers\' places. Also the 🌐 button on the RACE tab.' },
  { id: 'netMax', label: 'Friends in a room', vals: ['1', '2', '3', '4'], def: 1, desc: 'How many friends can join your room (each one takes an AI driver\'s car).' },
  { id: 'netSig', label: 'Connect with', vals: ['A room code (needs a league bin)', 'Codes to swap by chat'], def: 0, desc: 'A room code of four letters, through your online league\'s bin (or the gallery\'s); or a long invitation and answer to send each other.' },
]);
