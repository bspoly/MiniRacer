// ---- Error reports: if something goes wrong the game says so, instead of freezing: carry on, go back to the menu, or copy a
// report to send (Options > System)
let crashN = 0, crashBox = null;
function crashed(e, where) {
  if (++crashN <= 5) console.error(e);
  if (opts.crashRep === 0 || crashBox || !document.body) return;
  const msg = String((e && (e.stack || e.message)) || e).slice(0, 1600), report = `Mini Racer ${GAME_V}: error report (${new Date().toISOString()})\nWhere: ${where || '?'}\n${msg}\n\nmode: ${mode} · track: ${T && T.label} · step: ${step} · cars: ${cars.length} · errors so far: ${crashN}\n${navigator.userAgent}`;
  const d = crashBox = document.createElement('div');
  d.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(640px,92vw);background:#14171f;color:#e8ecf2;font:14px system-ui,sans-serif;border:1px solid #ff5a4a;border-radius:14px;padding:18px 22px;z-index:9;box-shadow:0 10px 40px rgba(0,0,0,.6)';
  d.innerHTML = '<div style="font:bold 19px system-ui;color:#ff8a7a;margin-bottom:6px">⚠ Something went wrong</div><div style="color:#c8ced6;margin-bottom:10px">The game hit an error, but it hasn\'t frozen: carry on, or go back to the menu. If it keeps happening, copy the report and send it over.</div><pre style="background:#0b0d12;padding:10px;border-radius:8px;max-height:170px;overflow:auto;white-space:pre-wrap;font:12px monospace;color:#ffb3a8;margin:0"></pre><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"></div>';
  d.querySelector('pre').textContent = msg;
  const close = () => { d.remove(); crashBox = null; }, row = d.lastChild;
  const btn = (t, f, main) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'font:bold 14px system-ui;padding:8px 15px;border-radius:18px;border:0;cursor:pointer;background:' + (main ? '#ffd84a;color:#1a1a1a' : '#2a2f3a;color:#fff'); b.onclick = f; row.appendChild(b); return b; };
  btn('Carry on', close, true);
  btn('Back to the menu', () => { close(); try { paused = false; quitToMenu(); } catch (x) {} });
  const cb = btn('Copy the report', () => { const ok = () => cb.textContent = '✓ Copied'; if (navigator.clipboard) navigator.clipboard.writeText(report).then(ok).catch(() => prompt('Copy the report:', report)); else prompt('Copy the report:', report); });
  btn('Reload the game', () => location.reload());
  document.body.appendChild(d);
}
addEventListener('error', e => crashed(e.error || e.message, 'page'));
addEventListener('unhandledrejection', e => crashed(e.reason, 'promise'));

// ---- Autosave: a race in progress is saved every few seconds (and when the page is hidden or closed), so closing the
// browser mid-race doesn't lose it: the RACE tab offers to resume it. The cars refer to each other (who's lapping whom,
// the safety car's leader...), so those links are saved as numbers and put back on loading.
const RACE_KEY = 'miniRacerRace';
const savable = () => (mode === 'race' || mode === 'spectate') && !chal && !finished && !simulating && cars.length && step > 60 && opts.autosave !== 0;
function autosave() {
  if (!savable() || T.cid === '__test') return; // (not a test drive from the track editor)
  const st = { tmpPrev, v: GAME_V, at: Date.now(), track: tRef(T), rev: T.rev, label: T.label, opts: { ...opts },
    mode, weekend, season, grid, GO, LAPS, step, rollStart, rolling, pace, endur, elim, bestSec, aiQ,
    cars, carI: cars.indexOf(car), finishers, passT, raceFast, feed, lastOrder, passLog, finalSaid, toGoSaid, yellows,
    sc, chatterAt, recov, walkers, debris, rainOn, rainNow, wet, wxPlan, windA, windA0, windS, storm, dayRoll, radar, shower, wz, zk, trk, trackT, cloud, lapTimes, lapDel, hits,
    cam: { x: cam.x, y: cam.y }, zm, camA, specTarget, specCam, towerFull, pos: car ? position(car) : 0 };
  try {
    localStorage.setItem(RACE_KEY, JSON.stringify(st, function (k, v) {
      if (v && typeof v === 'object' && k !== '') {
        if (this !== st.cars) { const i = cars.indexOf(v); if (i >= 0) return { $c: i }; } // (a car, anywhere but the list of cars itself: its number)
        if (this !== st.recov) { const i = recov.indexOf(v); if (i >= 0) return { $r: i }; }
        if (v instanceof Map) return { $map: [...v] };
        if (ArrayBuffer.isView(v)) return null;
      }
      return v;
    }));
  } catch (e) {}
}
function savedRace() { try { const s = JSON.parse(localStorage.getItem(RACE_KEY)); return s && s.v === GAME_V && s.cars ? s : null; } catch (e) { return null; } }
function dropSavedRace() { try { localStorage.removeItem(RACE_KEY); } catch (e) {} }
function resumeRace() {
  const st = savedRace(); if (!st) return;
  const fix = o => { for (const k in o) { const v = o[k]; if (v && typeof v === 'object') { if ('$c' in v) o[k] = st.cars[v.$c]; else if ('$r' in v) o[k] = st.recov[v.$r]; else if (v.$map) o[k] = new Map(v.$map); else fix(v); } } };
  fix(st);
  const keep = {}; for (const o of OPTS) if (o.tab === 'opts' && o.id) keep[o.id] = opts[o.id]; // (your Options stay as they are now; the race's rules come back)
  for (const k of ['pname', 'num', 'col', 'livery', 'rot', 'mm', 'helm']) keep[k] = opts[k];
  Object.assign(opts, st.opts, keep); tmpPrev = st.tmpPrev || null; // (a career race: the series' settings, with yours to put back)
  dayRoll = st.dayRoll ?? null; season = st.season; lookWx = opts.weather; loadTrack(st.track, st.rev); lookWx = null; // (painted for the race's own weather and day)
  weekend = st.weekend; season = st.season; grid = st.grid; mode = st.mode;
  if (season && season.career && career) career.season = season; // (the same season the career has)
  reset(); hush(); // (everything set up for this track and field... then the saved race put back over it)
  ({ GO, LAPS, step, rollStart, rolling, pace, endur, elim, bestSec, aiQ, cars, finishers, raceFast, feed, lastOrder, passLog, finalSaid, toGoSaid, yellows,
     sc, chatterAt, recov, walkers, debris, rainOn, rainNow, wet, wxPlan, windA, radar, shower, wz, zk, trk, trackT, cloud, lapTimes, lapDel, hits, zm, camA, specCam, towerFull } = st);
  windA0 = st.windA0 ?? windA; windS = st.windS ?? 0; storm = !!st.storm;
  passT = st.passT.map(v => v == null ? undefined : v);
  for (const c of cars) { if (c.split) c.split = c.split.map(v => v == null ? undefined : v); if (c.cfg && c.cfg.pe) c.cfg.pe = PERSONAS.find(p => p.n === c.cfg.pe.n) || c.cfg.pe; }
  car = st.carI >= 0 ? cars[st.carI] : null; ais = cars.filter(c => c.cfg); AI = ais.map(c => c.cfg);
  cam = { x: st.cam.x, y: st.cam.y }; specTarget = st.specTarget || cars[0];
  tape = []; highlights = []; sk.clearRect(0, 0, W, H);
  paused = true; pauseSel = 0; flash = '⟳ Race resumed: press P (or Resume) when you\'re ready'; flashT = 400;
  toasts.push({ t: '⟳  Race resumed', sub: `${T.label} · lap ${Math.min(LAPS, (car || standings()[0]).laps + 1)} of ${LAPS}`, at: performance.now() });
}
addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });
addEventListener('pagehide', autosave);
defOpts('opts', 'System', 'Saving', [
  { id: 'autosave', label: 'Autosave races', vals: ['Off', 'Every 10 seconds', 'Every 30 seconds'], def: 1, desc: 'A race in progress is saved as you go (and whenever you switch away or close the page): the RACE tab offers to resume it.' },
]);
// ---- The app (Options > System > App): Mini Racer installs like an app (from GitHub Pages: a phone's home screen, or the
// computer's start menu), full screen with its own icon, and keeps a copy of itself (sw.js) so it plays with no
// connection; a new version is picked up the next time it's online. (Not from a file opened on the computer: that already
// works offline, and browsers don't let a file install.)
let installEv = null, appState = '';
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; });
addEventListener('appinstalled', () => { installEv = null; appState = 'installed'; flash = '📲 Mini Racer is installed'; flashT = 180; });
const appWeb = () => /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator;
const appMode = () => { try { return matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!navigator.standalone; } catch (e) { return false; } };
function swSync() { // (the offline copy: on, or gone)
  if (!appWeb()) return;
  try {
    if (opts.offline ?? 1) navigator.serviceWorker.register('sw.js').then(() => { appState = appState || 'ready'; }).catch(() => { appState = 'failed'; });
    else navigator.serviceWorker.getRegistrations().then(rs => { rs.forEach(r => r.unregister()); if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))); appState = ''; });
  } catch (e) {}
}
function appInstall() {
  if (installEv) { installEv.prompt(); installEv.userChoice.then(r => { if (r.outcome === 'accepted') installEv = null; }).catch(() => {}); return; }
  flash = appMode() ? '📲 You are playing the app already' : !appWeb() ? '📲 Open Mini Racer from its web link (GitHub Pages) to install it' : /iPhone|iPad/.test(navigator.userAgent) ? '📲 Safari: Share, then Add to Home Screen' : '📲 Your browser\'s menu: Install app (or Add to Home screen)'; flashT = 300;
}
swSync();
defOpts('opts', 'System', 'App', [
  { label: 'Install Mini Racer', act: () => appInstall(), btn: () => appMode() ? '✓ Installed' : installEv ? '📲  Install' : '📲  How?', desc: 'As an app: its own icon on your phone\'s home screen or the computer\'s start menu, full screen, no browser tab. Only from the web link (GitHub Pages).' },
  { id: 'offline', label: 'Play offline', vals: OFFON, def: 1, ch: () => setTimeout(swSync), desc: 'Keep a copy of the game on this device, so it plays with no connection (the online league, the gallery and online races need one). A new version arrives next time you\'re online. Off: the copy is deleted.' },
]);
defOpts('opts', 'System', 'Errors', [
  { id: 'crashRep', label: 'Error reports', vals: HIDESHOW, def: 1, desc: 'If something goes wrong, a message says so (and you can copy a report to send). Hidden: the game just carries on.' },
]);
// ---- Loading tips (Options > System > Loading): pressing START (or Next round, a career race, resuming a championship), a
// tip comes up straight away and the track loads behind it (instead of the screen freezing for a second). The tip suits
// what's coming: the rain, the night, an endurance race, a standing or rolling start, qualifying, a championship; key tips
// name your own keys. It stays a couple of seconds at least (any key or a click skips it once the track is ready), or until
// you press a key. The last 20 shown are kept, so they don't come round again too soon.
defOpts('opts', 'System', 'Loading', [
  { id: 'tips', label: 'Loading tips', vals: ['Off', 'While it loads', 'Until you press a key'], def: 1, desc: 'A tip while the next track loads, to suit what is coming (the rain, the night, an endurance race, the start, qualifying...). While it loads: a couple of seconds at least, and any key or a click skips it once the track is ready. Until you press a key: it waits for you.' },
]);
const TIPS = [ // [what it needs (all of it), the heading, the tip]: race, drive, trial, spec, rain, night, endur, wear, cmp, quali, champ, career, start, roll, keys, pit, p2p
  [['drive'], 'Driving', 'Brake in a straight line, then turn in: braking hard while turning locks the inside wheels and pushes you wide.'],
  [['drive'], 'Driving', 'Slow in, fast out: a corner taken a touch slower on the way in is quicker on the way out, and the straight after it is where the time is.'],
  [['drive'], 'Driving', 'Use all of the track: turn in from the outside edge, clip the apex, and let the car run out to the edge again on the exit.'],
  [['drive'], 'Driving', 'Grass and gravel have hardly any grip. Two wheels off at speed and you will spin: lift, straighten up, and rejoin gently.'],
  [['drive'], 'Driving', 'Cold tyres have little grip: take the first lap, and the lap out of the pits, gently until they warm up.'],
  [['drive'], 'Driving', 'Brakes fade if you lean on them lap after lap. Give them a breather on the straights, or open the brake ducts in the setup.'],
  [['drive'], 'Driving', 'Over a crest the car goes light: brake before the top of the hill, not on it.'],
  [['drive'], 'Driving', 'Wind: a headwind down the straight costs top speed, a tailwind adds some, and a gust can push you wide in a fast corner.'],
  [['race'], 'Racecraft', 'Get a good run out of the corner before a straight: the car that exits faster stays ahead all the way down it.'],
  [['race'], 'Racecraft', 'Sit in the slipstream on a long straight and pull out late: the tow brings you right up to the car ahead.'],
  [['race'], 'Racecraft', 'The easiest pass is up the inside into a slow corner: brake later than them, but not so late you miss the apex.'],
  [['race'], 'Racecraft', 'Hit someone from behind or move across on them, and the stewards may well give you a penalty.'],
  [['race'], 'Racecraft', 'Blue flags: a faster car is about to lap you. Let it through, or you will be warned, and then penalised.'],
  [['race'], 'Racecraft', 'Pass a car with your wheels off the track and you have to give the place back.'],
  [['race'], 'Racecraft', 'Under the safety car there is no overtaking: catch the queue and wait for the green flag. A pit stop costs less time behind it.'],
  [['race'], 'Racecraft', 'Some of the AI drivers hold grudges: bang wheels with them and they will remember it, this race and the next.'],
  [['rain'], 'Rain', 'In the rain, brake earlier and be gentle with the throttle out of the slow corners: the rear steps out easily.'],
  [['rain'], 'Rain', 'Standing water: hit a puddle fast and the car aquaplanes. Lift, and keep the wheel straight until it grips again.'],
  [['rain'], 'Rain', 'Following closely in the wet, the spray hides everything. Pull out to one side to see past.'],
  [['rain', 'cmp'], 'Tyres', 'Intermediates for a damp track, full wets for heavy rain; slicks as soon as a dry line appears.'],
  [['night'], 'Night', 'At night your lights only reach so far: learn the braking points by the marker boards and the kerbs.'],
  [['night', 'keys'], 'Night', 'At night the minimap shows the corners before your lights do. {k:map} changes its size.'],
  [['wear'], 'Tyres', 'Tyres wear faster when you slide: smooth driving makes a set last longer, and might save you a stop.'],
  [['wear', 'race'], 'Pit stops', 'The undercut: pit a lap before the car ahead, and use the fresh tyres to jump it while it does its slow in-lap.'],
  [['wear', 'race'], 'Pit stops', 'Never mind what the others do: when your tyres drop under about 30%, it is time to box.'],
  [['race', 'keys'], 'Pit stops', 'In your pit box, press {k:pitgame} in time with the crew for a quicker stop.'],
  [['race', 'keys'], 'Pit stops', 'Press {k:change} to choose what the crew does at your stop: all four tyres, just two, or none.'],
  [['cmp', 'keys'], 'Tyres', 'Press {k:tyres} to pick your next set of tyres before you come in.'],
  [['race'], 'Pit stops', 'Mind the pit lane speed limit. Too fast between the lines and it is a penalty.'],
  [['endur'], 'Endurance', 'An endurance race needs fuel as well as tyres. Lifting before the braking zones saves fuel.'],
  [['endur'], 'Endurance', 'In an endurance race the light changes as you go: lights come on in the dusk, and the track cools at night.'],
  [['endur', 'keys'], 'Endurance', 'Press {k:emode} for the engine mode: lean saves fuel, push gives power (and wears the engine).'],
  [['start'], 'Starts', 'Clutch starts: hold the brake and the throttle together on the grid, keep the revs in the green band, and let go of the brake as the lights go out.'],
  [['start'], 'Starts', 'Go before the lights are out and it is a jump start: held for a second, and maybe a penalty.'],
  [['roll'], 'Starts', 'Rolling start: keep your place behind the pace car, steer side to side to warm the tyres, and go when the green flag waves.'],
  [['quali'], 'Qualifying', 'In qualifying, the lap out of the pits warms the tyres: your fast lap is the one after it.'],
  [['quali'], 'Qualifying', 'Run wide in qualifying and that lap is deleted: track limits count.'],
  [['champ'], 'Championship', 'Every point counts: a safe fourth beats a crash while chasing third.'],
  [['champ'], 'Championship', 'Grid penalties: a new engine, or a crash you caused, can cost you places on the next grid.'],
  [['career'], 'Career', 'Sponsors pay for their goals, and the budget cap means every upgrade has to be worth it.'],
  [['p2p', 'keys'], 'Push to pass', 'Press {k:boost} for push to pass: extra power, from a few seconds for the whole race.'],
  [['keys', 'drive'], 'Controls', 'Press {k:camera} to swap the fixed camera for the rotating one (chase).'],
  [['keys'], 'Controls', 'Press {k:photo} for photo mode: freeze the race and take a picture.'],
  [['keys', 'race'], 'Controls', 'Press {k:tower} for the full timing tower.'],
  [['keys', 'drive'], 'Controls', 'Press {k:restart} to start again, {k:pause} to pause.'],
  [['drive'], 'Controls', 'With a gamepad: RT or A accelerates, LT or B brakes, and the stick steers.'],
  [['drive'], 'Assists', 'Options > Assists has a racing line, traction control, ABS and more, if you want a hand.'],
  [['drive'], 'Setup', 'Pause > Setup: more wing for the twisty tracks, less for the fast ones.'],
  [['trial'], 'Time trial', 'Share your best lap as a ghost code, and a friend can race it.'],
  [['trial'], 'Time trial', 'The live delta shows how far up or down you are on your best lap as you go: green is good.'],
  [['spec', 'keys'], 'Watching', 'Click a car to follow it. {k:camera} changes the camera, 1 to 9 jump to that place.'],
  [[], 'The game', 'Your engineer talks to you on the radio: the gaps, the tyres, rain on the way, when to box.'],
  [[], 'The game', 'Listen to the pit wall radio: "Box, box" means that car is coming in this lap.'],
  [[], 'The game', 'Records > Personal bests keeps your best laps, races and streaks.'],
  [[], 'The game', 'The track gets grippier as the rubber goes down, but the marbles off the racing line are slippery.'],
  [['keys'], 'The game', 'Press {k:help} any time to see all the controls.'],
];
let tipCard = null; // { fn: what loads, tip, at, drawn, ran }
const TIP_MIN = 2600;
function tipNeeds() { // what's coming (from the settings; a championship's next round)
  const s = new Set(), m = season ? season.mode : MODE_IDS[opts.mode];
  if (m === 'race') s.add('race'); if (m !== 'spectate') s.add('drive'); else s.add('spec'); if (m === 'trial') s.add('trial');
  if (opts.wx === 1 || raceWet) s.add('rain'); if (opts.wx === 2 || T && T.nightRace) s.add('night');
  if (opts.format === 3 && m !== 'trial') s.add('endur');
  if (m !== 'trial' && (opts.wear | 0) > 0) s.add('wear');
  if (m !== 'trial' && opts.cmps === 2) s.add('cmp');
  if (m === 'race' && opts.quali) s.add('quali');
  if (season || (opts.event > 0 && m !== 'trial')) s.add('champ');
  if (season && season.career) s.add('career');
  if (m === 'race') s.add(opts.start ? 'roll' : 'start');
  if (m === 'race' && P2P_K()) s.add('p2p');
  if (!touchUsed) s.add('keys');
  return s;
}
function pickTip() {
  const has = tipNeeds(), seen = stats.tipLast || [], ok = TIPS.map((t, i) => i).filter(i => TIPS[i][0].every(n => has.has(n)));
  const fresh = ok.filter(i => !seen.includes(i)), pool = fresh.length ? fresh : ok, wts = pool.map(i => TIPS[i][0].some(n => !['drive', 'race', 'keys'].includes(n)) ? 3 : 1); // (the ones that suit what's coming: 3 times as often)
  let r = Math.random() * wts.reduce((a, b) => a + b, 0), k = 0; while (k < pool.length - 1 && (r -= wts[k]) > 0) k++;
  const i = pool[k] ?? 0; stats.tipLast = [i, ...seen.filter(j => j !== i)].slice(0, 20); saveStats();
  return { cat: TIPS[i][1], t: TIPS[i][2].replace(/\{k:(\w+)\}/g, (m, a) => keyName(keyOf(a) || '?')) };
}
function withTip(fn) { // (START, Next round...) the tip card first, then the loading behind it
  if (!(opts.tips ?? 1) || tipCard) return fn();
  tipCard = { fn, tip: pickTip(), at: performance.now(), drawn: false, ran: false };
}
function tipFrame() { // (the game loop, while the card is up) true: the card is this frame
  const t = tipCard;
  if (t.drawn && !t.ran) { t.ran = true; try { t.fn(); } catch (e) { tipCard = null; throw e; } } // (the card is on the screen: now the loading)
  if (t.ran && (opts.tips ?? 1) !== 2 && performance.now() - t.at > TIP_MIN) { tipCard = null; return false; }
  pollPad(); // (a gamepad button skips it too)
  drawTipCard(); t.drawn = true;
  return true;
}
function tipKey() { if (tipCard && tipCard.ran) tipCard = null; } // (a key or a click, once the track is ready)
function drawTipCard() {
  const t = tipCard, now = performance.now();
  setT(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#111b28'); g.addColorStop(1, '#05080d'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = .03; for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(VW / 2 - 300 + i * 50, VH - 200 + j * 50, 50, 50); } ctx.globalAlpha = 1; // (a chequered flag, faintly)
  const w = Math.min(640, VW - 48), x = VW / 2 - w / 2, lines = wrapN(t.tip.t, w - 64, F(20)), h = 104 + lines * 28, y = VH / 2 - h / 2 - 30;
  if (t.ran && T) { txt(`${season ? `ROUND ${season.round + 1} OF ${season.tracks.length} · ` : ''}${T.label.toUpperCase()}`, VW / 2, y - 46, F(22, true), '#fff', 'center');
    txt(`${['☀ Sunny', '🌧 Rain', '🌙 Night', '🌇 Sunset', '🌅 Dawn', '🌫 Fog'][opts.weather] || ''}${mode === 'trial' ? ' · time trial' : endur ? ' · endurance' : LAPS ? ` · ${LAPS} lap${LAPS > 1 ? 's' : ''}` : ''}`, VW / 2, y - 20, F(14), '#aeb6c0', 'center'); }
  else txt('LOADING THE TRACK', VW / 2, y - 24, F(15, true), DIM, 'center');
  panel(x, y, w, h, 16); ctx.fillStyle = ACC; ctx.fillRect(x, y + 18, 5, h - 36);
  txt('💡  TIP', x + 32, y + 40, F(14, true), ACC); txt(t.tip.cat.toUpperCase(), x + w - 28, y + 40, F(12, true), INFO, 'right');
  wrap(t.tip.t, x + 32, y + 78, w - 64, 28, F(20), '#fff');
  const k = opts.tips ?? 1;
  if (!t.ran) txt(`Loading${'.'.repeat(1 + ((now / 300) | 0) % 3)}`, VW / 2, y + h + 40, F(15, true), DIM, 'center');
  else if (k === 2) txt('Ready: press any key, or click, to go', VW / 2, y + h + 40, F(15, true), now % 1200 < 800 ? GOOD : '#2c8a4c', 'center');
  else { bar(x + 32, y + h - 18, w - 64, 3, clamp((now - t.at) / TIP_MIN, 0, 1), ACC); txt('Ready (any key skips)', VW / 2, y + h + 40, F(13), DIM, 'center'); }
}
// ---- Export / import settings (Options > System > Settings): your settings as a code (MRS1-…: paste it into Mini Racer in
// another browser, or send it to a friend to race with your rules) or a file (.mrset); and back in again. Both ways you pick
// the parts: you and your car, the rules, the race setup, car setups, graphics, sound and commentary, HUD and camera,
// controls and assists, everything else. The import shows what would change, part by part, before anything does.
defOpts('opts', 'System', 'Settings', [
  { label: 'Export settings', act: () => openExport(), btn: '⬆  Export…', en: () => mode === 'menu', desc: 'Your settings as a code (MRS1-…) to paste into Mini Racer in another browser, or to send to a friend so they can race with your rules; or as a file (.mrset) to keep. You pick which parts go in.' },
  { label: 'Import from a code', act: () => importSetCode(), btn: '⬇  Paste a code…', en: () => mode === 'menu', desc: 'Paste a settings code: you see what would change, part by part, and pick the parts to take.' },
  { label: 'Import from a file', act: () => importSetFile(), btn: '⬇  Open a file…', en: () => mode === 'menu', desc: 'Open a settings file (.mrset): you see what would change, part by part, and pick the parts to take.' },
]);
const optIds = f => OPTS.filter(o => o.tab === 'opts' && o.id && f(o.cat)).map(o => o.id);
const SET_PARTS = [ // [id, name, its settings] (a setting goes in the first part that lists it)
  ['garage', '🧑 You and your car', () => ['pname', 'coName', 'num', 'model', 'col', 'colHex', 'col2', 'livery', 'numStyle', 'numCol', 'decB', 'decS', 'helm']],
  ['rules', '📜 Rules', () => OPTS.filter(o => o.tab === 'rules' && o.id).map(o => o.id)],
  ['race', '🏁 Race setup', () => ['track', 'layout', 'mode', 'event', 'cal', 'practice', 'quali', 'format', 'start', 'laps', 'endIdx', 'rivals', 'field', 'wx', 'diff', 'aggr', 'errs', 'favs']],
  ['setups', '🔧 Car setups', () => ['setups']],
  ['gfx', '🎨 Graphics', () => [...optIds(c => c === 'Graphics'), ...QUAL.map(q => q[0])]],
  ['sound', '🔊 Sound and commentary', () => optIds(c => c === 'Sound' || c === 'Commentary')],
  ['hud', '🖥 HUD and camera', () => optIds(c => c === 'HUD' || c === 'Camera')],
  ['controls', '🎮 Controls and assists', () => ['binds', ...optIds(c => c === 'Controls' || c === 'Assists')]],
  ['other', '⚙ Everything else', () => optIds(() => true)],
];
const SET_NAMES = { pname: 'Your name', coName: 'Co-driver', num: 'Car number', model: 'Car', col: 'Car colour', colHex: 'Your own colour', col2: 'Second colour', livery: 'Livery', numStyle: 'Number style', numCol: 'Number colour',
  decB: 'Decal', decS: 'Sponsor decal', helm: 'Helmet', track: 'Track', layout: 'Layout', mode: 'Mode', event: 'Event', cal: 'Calendar', practice: 'Practice', quali: 'Qualifying', format: 'Format', start: 'Start',
  laps: 'Laps', endIdx: 'Endurance length', rivals: 'Rivals', field: 'AI cars', wx: 'Weather', diff: 'Difficulty', aggr: 'AI aggression', errs: 'AI mistakes', setups: 'Car setups', binds: 'Keys', favs: 'Favourite tracks' };
let setIO = null; // (the overlay: { kind: 'export' | 'import', on: { part: true }, data (an import), sel, code })
const setBase = () => tmpPrev ? { ...opts, ...tmpPrev } : opts; // (your own settings, not a challenge's borrowed ones)
function partKeys() { const out = {}, taken = new Set(); for (const [id, , f] of SET_PARTS) { out[id] = f().filter(k => !taken.has(k)); out[id].forEach(k => taken.add(k)); } return out; }
const setLabel = k => { const o = OPTS.find(o => o.id === k); return o && typeof o.label === 'string' ? o.label : SET_NAMES[k] || k; };
function setVal(k, v) { // a setting's value, as words
  if (v == null) return '—';
  if (v === '') return '(none)';
  const o = OPTS.find(o => o.id === k), n = typeof v === 'number' ? v : null;
  if (o && o.vals && n != null) return o.vals[n] ?? String(v);
  if (o && o.fmt) try { return o.fmt(v); } catch (e) {}
  if (n != null) {
    const L = { track: () => TRACKS[n] ? TRACKS[n].name : n === TRACKS.length ? 'Random' : n === TRACKS.length + 1 ? 'Generated' : 'One of your tracks', layout: () => ['Normal', 'Reverse', 'Mixed'][n], mode: () => MODES[n], event: () => EVENTS[n],
      quali: () => QUALIS[n], format: () => FORMATS[n], start: () => ['Standing', 'Rolling'][n], wx: () => n === WX_RANDOM ? 'Random' : WEATHER[n], diff: () => DIFF[n] && DIFF[n].n, aggr: () => AGGR[n] && AGGR[n].n,
      errs: () => ERRS[n] && ERRS[n].n, model: () => MODELS[n] && MODELS[n].n, livery: () => LIVERIES[n], practice: () => n ? PRAC_MIN[n] + ' min' : 'Off', endIdx: () => ENDUR_MIN[n] + ' min' }[k];
    const s = L && L(); if (s != null) return String(s);
  }
  if (typeof v === 'object') return Array.isArray(v) ? `${v.length} item${v.length === 1 ? '' : 's'}` : 'changed';
  return String(v).slice(0, 24);
}
function setOk(k, v) { // (an imported value: only sane ones get in)
  const o = OPTS.find(o => o.id === k), cur = setBase()[k];
  if (v == null) return false;
  if (o && o.vals) return Number.isInteger(v) && v >= 0 && v < o.vals.length;
  if (o && o.rng) return typeof v === 'number' && isFinite(v) && v >= o.rng[0] - 1e-9 && v <= o.rng[1] + 1e-9;
  if (k === 'binds') return typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(a => Array.isArray(a) && a.every(s => typeof s === 'string' && s.length < 20));
  if (k === 'track') return Number.isInteger(v) && v >= 0 && v < TRACKS.length + 2 + customs.length;
  if (typeof v === 'string') return v.length <= 40 && (cur == null || typeof cur === 'string');
  if (typeof v === 'number') return isFinite(v) && (cur == null || typeof cur === 'number');
  if (typeof v === 'object') return JSON.stringify(v).length < 20000 && (cur == null || typeof cur === 'object');
  return typeof v === 'boolean';
}
function setPack(on) { // the chosen parts, as data
  const b = setBase(), pk = partKeys(), parts = {};
  for (const [id] of SET_PARTS) { if (!on[id]) continue; const p = {}; for (const k of pk[id]) if (b[k] !== undefined) p[k] = b[k]; if (Object.keys(p).length) parts[id] = p; }
  return { mrset: 1, game: GAME_V, at: Date.now(), by: (opts.pname || '').trim(), parts };
}
async function setCode(d) { // MRS1-: deflated and URL-safe base64 (MRS1~: not deflated, where the browser can't)
  const bytes = [...new TextEncoder().encode(JSON.stringify(d))];
  if (typeof CompressionStream === 'undefined') return 'MRS1~' + b64(bytes);
  return 'MRS1-' + b64(await squeeze(bytes));
}
async function setDecode(text) {
  const s = String(text || '').trim();
  try {
    let d = null;
    if (s.startsWith('{')) d = JSON.parse(s);
    else { const m = s.match(/MRS1([-~])([A-Za-z0-9_-]+)/); if (!m) return null; const bytes = m[1] === '~' ? unb64(m[2]) : await squeeze(unb64(m[2]), true); d = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes))); }
    return d && d.mrset === 1 && d.parts && typeof d.parts === 'object' ? d : null;
  } catch (e) { return null; }
}
function setChanges(id) { // (an import) what this part would change: [setting, now, after]
  const p = setIO && setIO.data && setIO.data.parts[id], b = setBase(), keys = partKeys()[id] || []; if (!p) return [];
  return Object.entries(p).filter(([k, v]) => keys.includes(k) && setOk(k, v) && JSON.stringify(b[k]) !== JSON.stringify(v)).map(([k, v]) => [setLabel(k), setVal(k, b[k]), setVal(k, v)]);
}
function openExport() { setIO = { kind: 'export', on: Object.fromEntries(SET_PARTS.map(p => [p[0], true])), sel: null, code: null }; }
function openImport(d) { setIO = { kind: 'import', data: d, on: {}, sel: null }; for (const [id] of SET_PARTS) setIO.on[id] = setChanges(id).length > 0; setIO.sel = SET_PARTS.map(p => p[0]).find(id => setIO.on[id]) || null; }
function importSetCode() {
  const t = prompt('Paste a Mini Racer settings code (it starts MRS1-):', ''); clearKeys(); if (!t) return;
  setDecode(t).then(d => d ? openImport(d) : alert("That isn't a Mini Racer settings code."));
}
function importSetFile() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.mrset,.json,.txt';
  inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; const d = await setDecode(await f.text()); if (d) openImport(d); else alert("That file isn't a Mini Racer settings file."); };
  inp.click();
}
async function exportCopy() {
  const code = await setCode(setPack(setIO.on)), fall = () => { prompt('Copy your settings code:', code); clearKeys(); };
  if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => toasts.push({ t: '📋  Settings code copied', sub: `${code.length.toLocaleString()} characters: paste it into Mini Racer (Options > System)`, at: performance.now() })).catch(fall); else fall();
}
function exportFile() { const d = setPack(setIO.on); saveBlob(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }), `MiniRacer-settings-${new Date().toISOString().slice(0, 10)}.mrset`); }
function applySet() {
  if (tmpPrev) { alert('Finish the challenge first: its own settings are in use.'); clearKeys(); return; }
  const d = setIO.data, pk = partKeys(), was = { classic: opts.classic | 0 }; let n = 0;
  for (const [id] of SET_PARTS) { if (!setIO.on[id] || !d.parts[id]) continue;
    for (const [k, v] of Object.entries(d.parts[id])) if (pk[id].includes(k) && setOk(k, v) && JSON.stringify(opts[k]) !== JSON.stringify(v)) { opts[k] = v; n++; } }
  saveOpts(); setIO = null; towerFull = opts.hudTower === 1;
  if ((opts.classic | 0) !== was.classic) carSprites.clear();
  menuTrack(); if ((opts.classic | 0) !== was.classic && !RANDOM_TRACK()) loadTrack(tRef(T), T.rev);
  toasts.push({ t: '⬇  Settings imported', sub: n ? `${n} setting${n === 1 ? '' : 's'} changed` : 'Nothing needed changing', at: performance.now() });
}
function drawSetIO() {
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const s = setIO, imp = s.kind === 'import', w = Math.min(780, VW - 32), h = 500, x = VW / 2 - w / 2, y = VH / 2 - h / 2, pk = partKeys(), b = setBase();
  ctx.fillStyle = '#0e131b'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); panel(x, y, w, h, 16);
  txt(imp ? '⬇  IMPORT SETTINGS' : '⬆  EXPORT SETTINGS', x + 28, y + 40, F(20, true), '#fff');
  txt(imp ? `${s.data.by ? s.data.by + "'s settings" : 'Settings'}${s.data.game ? ' from Mini Racer ' + s.data.game : ''}${s.data.at ? ', ' + new Date(s.data.at).toLocaleDateString() : ''}: tick the parts to take` : 'Tick the parts to put in the code, or the file', x + 28, y + 62, F(12.5), DIM);
  const lx = x + 20, lw = Math.min(310, w * .42);
  SET_PARTS.forEach(([id, name], i) => {
    const yy = y + 80 + i * 40, n = imp ? setChanges(id).length : pk[id].filter(k => b[k] !== undefined).length, have = imp ? !!s.data.parts[id] && n > 0 : n > 0, on = have && !!s.on[id], hov = hovered(lx, yy, lw, 34);
    if (hov && have) s.sel = id;
    ctx.fillStyle = s.sel === id && imp ? 'rgba(120,200,255,.14)' : hov ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.035)'; ctx.beginPath(); ctx.roundRect(lx, yy, lw, 34, 8); ctx.fill();
    ctx.globalAlpha = have ? 1 : .38;
    ctx.strokeStyle = on ? ACC : 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(lx + 10, yy + 9, 16, 16, 4); ctx.stroke();
    if (on) txt('✓', lx + 18, yy + 23, F(14, true), ACC, 'center');
    txt(name, lx + 36, yy + 22, F(13.5, on), '#fff');
    txt(imp ? (s.data.parts[id] ? (n ? `${n} change${n > 1 ? 's' : ''}` : 'no changes') : 'not in it') : `${n} setting${n === 1 ? '' : 's'}`, lx + lw - 12, yy + 22, F(11.5), on ? INFO : DIM, 'right');
    ctx.globalAlpha = 1;
    if (have) hit(lx, yy, lw, 34, () => { s.on[id] = !s.on[id]; s.code = null; s.busy = false; s.gen = (s.gen | 0) + 1; });
  });
  const rx = lx + lw + 24, rw = x + w - 24 - rx;
  if (imp) {
    const ch = s.sel ? setChanges(s.sel) : [], part = SET_PARTS.find(p => p[0] === s.sel);
    txt(part ? part[1].toUpperCase() : '', rx, y + 98, F(12, true), INFO);
    if (!ch.length) txt('Nothing here would change.', rx, y + 124, F(13), DIM);
    ch.slice(0, 14).forEach(([l, a, c], i) => { const yy = y + 124 + i * 23; txt(fitName(l, rw * .5 - 8, F(12.5)), rx, yy, F(12.5), '#cfd5dc'); txt(fitName(`${a}  →  ${c}`, rw * .5, F(12.5, true)), rx + rw, yy, F(12.5, true), '#fff', 'right'); });
    if (ch.length > 14) txt(`…and ${ch.length - 14} more`, rx, y + 124 + 14 * 23, F(12), DIM);
    const total = SET_PARTS.reduce((a, [id]) => a + (s.on[id] ? setChanges(id).length : 0), 0);
    button(`✔  Apply ${total} change${total === 1 ? '' : 's'} (Enter)`, x + w - 470, y + h - 56, 260, 38, applySet, true);
    button('Cancel (Esc)', x + w - 196, y + h - 56, 172, 38, () => setIO = null);
  } else {
    wrap('A code to paste into Mini Racer in another browser (Options > System > Import from a code), or to send to a friend so they can race with your rules and your car. Or a file (.mrset) to keep. Only the parts you tick go in.', rx, y + 102, rw, 19, F(13), '#cfd5dc');
    const any = SET_PARTS.some(([id]) => s.on[id]);
    if (any && !s.code && !s.busy) { s.busy = true; const g = s.gen | 0; setCode(setPack(s.on)).then(c => { if (setIO === s && (s.gen | 0) === g) { s.code = c; s.busy = false; } }); }
    if (s.code) { txt(`The code: ${s.code.length.toLocaleString()} characters`, rx, y + 230, F(12, true), INFO); txt(fitName(s.code, rw, F(12)), rx, y + 252, F(12), '#9aa3ad'); }
    button('📋  Copy the code', x + w - 560, y + h - 56, 190, 38, () => { if (any) exportCopy(); }, any);
    button('⤓  Save a file', x + w - 360, y + h - 56, 160, 38, () => { if (any) exportFile(); });
    button('Close (Esc)', x + w - 190, y + h - 56, 166, 38, () => setIO = null);
  }
}
// ---- Quick race (the ⚡ by START on the Race tab, or Q): the dice pick the track, the weather and the time of day, the car,
// the length, the field and the start, within the ranges in Options > Quick race, and it's straight to the grid (no
// practice, no qualifying). Your own race settings are only borrowed: they're back when you return to the menu. On the
// results, ⚡ Another (Q) rolls again.
defOpts('opts', 'Quick race', 'The dice', [
  { id: 'qrPool', label: 'Tracks', vals: ['Any track', 'Your favourites', 'The real circuits', 'The made-up circuits', 'Your own tracks'], def: 0, desc: 'Where the track comes from. Your favourites: the ones you have starred (★) on the Tracks tab. (Any track, if there are none.)' },
  { id: 'qrLen', label: 'Length', vals: ['Sprint: 2 or 3 laps', 'Short: 3 to 5 laps', 'Medium: 5 to 8 laps', 'Anything: 2 to 10 laps'], def: 1 },
  { id: 'qrField', label: 'Rivals', vals: ['A few: 3 to 6', 'Some: 6 to 12', 'Lots: 12 to 20', 'Anything: 3 to 20'], def: 1 },
  { id: 'qrRain', label: 'Rain', vals: ['Never', 'Now and then', 'Often'], def: 1 },
  { id: 'qrTime', label: 'Time of day', vals: ['Daytime', 'Any time', 'Night, often'], def: 1, desc: 'Any time: now and then a sunset, a dawn, the night or fog.' },
  { id: 'qrCar', label: 'Car', vals: ['Yours', 'Any car'], def: 1 },
  { id: 'qrRev', label: 'Reverse layouts', vals: ['Never', 'Now and then'], def: 1 },
  { id: 'qrStart', label: 'Start', vals: ['Standing', 'Rolling', 'Either'], def: 2 },
  { id: 'qrDiff', label: 'AI difficulty', vals: ['Yours', 'Any'], def: 0 },
  { label: 'Quick race', act: () => quickRace(), btn: '⚡  Go', en: () => mode === 'menu', desc: 'Roll the dice and race (also: the ⚡ by START on the Race tab, or Q there).' },
]);
let qr = null, qrLast = null; // (qr: this is a quick race: what was rolled)
function qrPool() { // (refs: a track number, or { c: id } for one of yours)
  const all = trackPool(), k = opts.qrPool | 0, or = l => l.length ? l : all;
  if (k === 1) return or(favRefs().filter(r => typeof r === 'object' || inPool(r)));
  if (k === 2) return or(all.filter(i => TRACKS[i].real));
  if (k === 3) return or(all.filter(i => !TRACKS[i].real));
  if (k === 4) return or(customs.map(c => ({ c: c.id })));
  return all;
}
function quickRace() {
  if (mode !== 'menu') { if (!qr || !finished) return; restoreOpts(); cere = null; paused = false; optOverlay = false; season = null; mode = 'menu'; } // (from a quick race's results: another)
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pool = qrPool();
  let ref = anyOf(pool); if (pool.length > 1 && JSON.stringify(ref) === qrLast) ref = anyOf(pool.filter(r => JSON.stringify(r) !== qrLast)); qrLast = JSON.stringify(ref);
  const track = typeof ref === 'object' ? TRACKS.length + 2 + customs.findIndex(c => c.id === ref.c) : ref;
  const laps = ri(...[[2, 3], [3, 5], [5, 8], [2, 10]][opts.qrLen ?? 1]), rivals = Math.min(MAX_CARS - 1, ri(...[[3, 6], [6, 12], [12, 20], [3, 20]][opts.qrField ?? 1]));
  const tm = opts.qrTime ?? 1, wx = Math.random() < [0, .2, .45][opts.qrRain ?? 1] ? 1 : anyOf(tm === 0 ? [0, 0, 0, 0, 0, 5] : tm === 1 ? [0, 0, 0, 0, 0, 3, 4, 2, 5] : [2, 2, 2, 3, 4, 0]);
  const model = (opts.qrCar ?? 1) ? ri(0, GT_N - 1) : opts.model | 0, layout = (opts.qrRev ?? 1) && Math.random() < .3 ? 1 : 0;
  const st = opts.qrStart ?? 2, rolling = st === 2 ? (Math.random() < .35 ? 1 : 0) : st, diff = (opts.qrDiff | 0) ? ri(0, DIFF.length - 1) : opts.diff;
  useOpts({ mode: 0, event: 0, practice: 0, quali: 0, format: 0, track, layout, laps, rivals, wx, model, start: rolling, diff });
  qr = { track, laps, rivals, wx, model };
  setTab('race');
  withTip(() => { menuTrack(); start(); qr = { track, laps, rivals, wx, model }; toasts.push({ t: '⚡  Quick race', sub: `${T.label} · ${WEATHER[opts.weather]} · ${laps} lap${laps > 1 ? 's' : ''} · ${rivals} rivals · ${MODELS[model].n}`, at: performance.now() }); });
}
// ---- Frame rate overlay (Options > System > Performance, or F3): a corner panel with the frame rate; Full adds a graph of
// the last 120 frames' times (lines at 60 and 30 fps), how long the game's steps and the drawing take, the steps a frame,
// the cars, the quality, the resolution and the canvas size. (Measured always, for the Auto resolution too.)
defOpts('opts', 'System', 'Performance', [
  { id: 'fpsHud', label: 'Frame rate overlay', vals: ['Off', 'The frame rate', 'Full'], def: 0, desc: 'A corner panel with the frame rate (F3 switches it, anywhere). Full: a graph of the last two seconds\' frame times, how long the game\'s steps and the drawing take, the cars, the quality, the resolution.' },
  { id: 'fpsPos', label: 'Overlay corner', vals: ['Top left', 'Top right', 'Bottom left', 'Bottom right'], def: 1, en: () => (opts.fpsHud | 0) > 0 },
]);
// ---- Resolution (Options > Graphics > Quality): the track and the cars drawn at fewer pixels (into a canvas of their own) and
// scaled up to the screen, with the HUD and the menus drawn over them at full resolution, so they stay sharp. Auto: full
// resolution until the frames start coming late, then down a step at a time (to 50%), and back up when there's room.
OPTS.splice(OPTS.map(o => o.tab === 'opts' && o.cat === 'Graphics' && o.sec === 'Quality').lastIndexOf(true) + 1, 0,
  { tab: 'opts', cat: 'Graphics', sec: 'Quality', id: 'resScale', label: 'Resolution', vals: ['100%', '85%', '70%', '50%', 'Auto'], def: 0, desc: 'Draw the track and the cars with fewer pixels and scale them up: much quicker on a slow computer or a phone, a little softer. The HUD and the menus stay sharp. Auto: full resolution until the frame rate drops, then down a step at a time (as far as 50%), and back up when there is room.' });
const PERF_N = 120;
const perf = { fr: new Float32Array(PERF_N), up: new Float32Array(PERF_N), dr: new Float32Array(PERF_N), ns: new Float32Array(PERF_N), i: 0, n: 0, last: 0, best: 0 };
let resAuto = 1, resSlow = 0, lowC = null, lowX = null, lowKeep = null;
const resK = () => (opts.resScale | 0) === 4 ? resAuto : [1, .85, .7, .5][opts.resScale | 0] || 1;
function perfAvg(a, m) { const n = Math.min(m, perf.n, PERF_N); let s = 0; for (let j = 1; j <= n; j++) s += a[(perf.i - j + PERF_N) % PERF_N]; return n ? s / n : 0; }
function perfMax(a, m) { const n = Math.min(m, perf.n, PERF_N); let s = 0; for (let j = 1; j <= n; j++) s = Math.max(s, a[(perf.i - j + PERF_N) % PERF_N]); return s; }
function perfTick(now, up, dr, ns) { // (the game loop, every frame: how long it all took)
  if (dr < 0) return; // (a frame that wasn't drawn: the frame rate limit)
  const p = perf, i = p.i; p.fr[i] = p.last ? Math.min(250, now - p.last) : 16.7; p.last = now; p.up[i] = up; p.dr[i] = dr; p.ns[i] = ns; p.i = (i + 1) % PERF_N; p.n++;
  resAutoTick();
  if (opts.fpsHud | 0) drawFps();
}
function resAutoTick() { // (Auto resolution) frames coming late for a while: a step down; on time for a good while: a step up
  if ((opts.resScale | 0) !== 4 || !(racing() || mode === 'trial' || mode === 'quali') || paused || document.hidden || perf.n < 60) { resSlow = 0; return; }
  const ft = perfAvg(perf.fr, 30); perf.best = Math.min((perf.best || ft) * 1.002, ft); // (the screen's own frame time, more or less)
  resSlow = ft > perf.best * 1.4 && ft > 18 ? resSlow + 1 : ft < perf.best * 1.12 ? resSlow - 1 : resSlow * .99;
  if (resSlow > 90 && resAuto > .5) { resAuto = Math.max(.5, Math.round((resAuto - .1) * 10) / 10); resSlow = 0; }
  else if (resSlow < -600 && resAuto < 1) { resAuto = Math.min(1, Math.round((resAuto + .1) * 10) / 10); resSlow = 0; }
}
function lowResBegin() { // (the world at a lower resolution: drawn into a canvas of its own)
  if (lowKeep) { [ctx, PX] = lowKeep; lowKeep = null; } // (a frame that went wrong half-way: back to the screen first)
  const k = resK(); if (k >= .999 || photo) return;
  const w = Math.max(1, Math.round(cv.width * k)), h = Math.max(1, Math.round(cv.height * k));
  if (!lowC) { lowC = document.createElement('canvas'); lowX = lowC.getContext('2d', { alpha: false }); }
  if (lowC.width !== w || lowC.height !== h) { lowC.width = w; lowC.height = h; }
  lowKeep = [ctx, PX]; ctx = lowX; PX = PX * w / cv.width; setT(1, 0, 0, 1, 0, 0);
}
function lowResEnd() { // (and then onto the screen, scaled up: the HUD goes over it at full resolution)
  if (!lowKeep) return;
  [ctx, PX] = lowKeep; lowKeep = null;
  const sm = ctx.imageSmoothingEnabled; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(lowC, 0, 0, lowC.width, lowC.height, 0, 0, cv.width, cv.height); ctx.imageSmoothingEnabled = sm;
  setT(1, 0, 0, 1, 0, 0);
}
function drawFps() {
  const full = (opts.fpsHud | 0) === 2, p = perf, ft = perfAvg(p.fr, 60), fps = ft ? 1000 / ft : 0;
  const w = full ? 256 : 92, h = full ? 160 : 28, pos = opts.fpsPos ?? 1, x = pos % 2 ? VW - w - 8 : 8, y = pos < 2 ? 8 : VH - h - 8;
  setT(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(6,8,12,.84)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  txt(`${Math.round(fps)} fps`, x + 10, y + 19, F(14, true), fps >= 55 ? GOOD : fps >= 30 ? ACC : BAD);
  if (!full) return;
  txt(`${ft.toFixed(1)} ms · worst ${perfMax(p.fr, PERF_N).toFixed(0)} ms`, x + w - 10, y + 19, F(11), '#cfd5dc', 'right');
  const gx = x + 10, gy = y + 28, gw = w - 20, gh = 44, sc = gh / 50; // (the graph: 50 ms tall)
  ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(gx, gy, gw, gh);
  for (let j = 0; j < PERF_N; j++) { const v = p.fr[(p.i + j) % PERF_N]; if (!v) continue; const bh = Math.min(gh, v * sc); ctx.fillStyle = v <= 18 ? GOOD : v <= 34 ? ACC : BAD; ctx.fillRect(gx + j * gw / PERF_N, gy + gh - bh, Math.max(1, gw / PERF_N - .4), bh); }
  ctx.fillStyle = 'rgba(255,255,255,.35)'; for (const ms of [16.7, 33.3]) ctx.fillRect(gx, gy + gh - ms * sc, gw, 1);
  [`game ${perfAvg(p.up, 60).toFixed(2)} ms · drawing ${perfAvg(p.dr, 60).toFixed(2)} ms`, `${perfAvg(p.ns, 60).toFixed(2)} steps a frame · ${cars.length} cars`,
   `quality ${qualityOf()} · resolution ${Math.round(resK() * 100)}%${(opts.resScale | 0) === 4 ? ' (auto)' : ''}`, `${cv.width} × ${cv.height} px${opts.fpsCap ? ' · limit ' + [0, 60, 30][opts.fpsCap] + ' fps' : ''}`]
    .forEach((t, j) => txt(t, x + 10, gy + gh + 18 + j * 16, F(11), '#cfd5dc'));
}
defOpts('opts', 'System', 'Performance', [
  { id: 'trackCache', label: 'Keep tracks in memory', vals: ['Off', 'The last 2', 'The last 4'], def: 1, ch: () => tcTrim(), desc: 'Tracks you have loaded stay in memory, so going back to one (the menu after a race, browsing the Tracks tab, the next round on a track you have just raced) takes no time at all instead of a second or so. Each one takes some memory (a big circuit, about 80 MB): Off on a phone with little to spare.' },
]);
if (opts.trackCache == null) try { if (matchMedia('(pointer: coarse)').matches) opts.trackCache = 0; } catch (e) {} // (a phone or a tablet: off, to start with)
fitScreen();
loadTrack(RANDOM_TRACK() ? 0 : curRef(), opts.layout === 1);
// The game runs 60 steps a second, but screens refresh at 60, 120, 144 Hz... so each frame is drawn part-way between the
// last two steps (the cars, the safety car, the recovery vehicles and the camera), which keeps the motion smooth
// whatever the refresh rate, instead of moving on some frames and not others.
const STEP_MS = 1000 / 60, movers = () => [...cars, ...(sc ? [sc] : []), ...(pace ? [pace] : []), ...recov];
function snapshot() { for (const o of movers()) { o.ix = o.x; o.iy = o.y; o.ia = o.a; } if (cam) { cam.ix = cam.x; cam.iy = cam.y; } camIa = camA; }
let camIa = 0;
function drawAt(al) {
  if (mode === 'menu' || mode === 'editor' || paused || helpPaused || photo || !cars.length) { draw(); return; }
  const saved = [], lerp = (o, a) => { // (not across a jump: a respawn, the grid, a teleport)
    if (o.ix == null || !isFinite(o.x) || Math.hypot(o.x - o.ix, o.y - o.iy) > 60) return;
    saved.push([o, o.x, o.y, o.a]); o.x = o.ix + (o.x - o.ix) * al; o.y = o.iy + (o.y - o.iy) * al; if (a && o.ia != null) o.a = o.ia + wrapA(o.a - o.ia) * al;
  };
  for (const o of movers()) lerp(o, true);
  if (cam) lerp(cam, false);
  const ca = camA; camA = camIa + wrapA(camA - camIa) * al;
  try { draw(); } finally { for (const [o, x, y, a] of saved) { o.x = x; o.y = y; o.a = a; } camA = ca; }
}
// Auto quality: in a race, if frames take too long for a few seconds running, turn the effects down a notch
let ftAvg = 16, slowT = 0, lastDraw = 0;
function autoQuality(dt) {
  ftAvg += (dt - ftAvg) * .05;
  if (opts.autoQ === 0 || opts.fpsCap === 2 || paused || photo || document.hidden || !(racing() || mode === 'trial' || mode === 'quali') || step < 120) { slowT = 0; return; }
  slowT = ftAvg > 26 ? slowT + dt : Math.max(0, slowT - dt);
  if (slowT > 5000) {
    slowT = 0; ftAvg = 16; const k = QNAMES.indexOf(qualityOf()), cur = k < 0 ? 2 : k;
    if (cur > 0) { setQuality(cur - 1); toasts.push({ t: '⚙  Effects turned down', sub: `Quality: ${QNAMES[cur - 1]}, to keep it smooth (Options > Graphics)`, at: performance.now() }); }
  }
}
if (opts.gfxInit == null) { opts.gfxInit = 1; try { if (matchMedia('(pointer: coarse)').matches) setQuality(1); } catch (e) {} } // (first time on a phone or tablet: Medium)
if (/beat=/.test(location.hash)) setTimeout(() => openBeat(location.hash), 200); // (opened from a beat-my-time link)
window.__loaded = true;
let acc = 0, last = performance.now();
(function loop(now) {
  requestAnimationFrame(loop); // (first: whatever happens below, the game keeps going)
  const dt = Math.min(100, now - last); acc += dt; last = now;
  const cap = [0, 60, 30][opts.fpsCap | 0], drawNow = !cap || now - lastDraw >= 1000 / cap - 3; // (the frame-rate limit: skip drawing some frames)
  try { if (tipCard && tipFrame()) { acc = 0; lastDraw = now; return; } // (a loading tip: the card, with the track loading behind it)
    const t0 = performance.now(); let ns = 0;
    while (acc >= STEP_MS) { snapshot(); update(); for (let k = 0; k < 3 && coFast(); k++) update(); acc -= STEP_MS; ns++; } // (co-op: your co-driver's stint, sped up)
    const t1 = performance.now();
    if (drawNow) { lastDraw = now; drawAt(acc / STEP_MS); autoQuality(dt); }
    perfTick(now, t1 - t0, drawNow ? performance.now() - t1 : -1, ns); } // (the frame rate overlay; Auto resolution)
  catch (e) { acc = 0; crashed(e, 'game loop'); }
})(last);
