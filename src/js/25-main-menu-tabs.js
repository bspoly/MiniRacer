// ---- The main menu, in tabs: RACE (set up a race and go), GARAGE (you and your car), RULES (how racing works), OPTIONS
// (how the game looks, sounds and plays), RECORDS (your stats and achievements), and more as they come. Click a tab, or
// Tab / Shift+Tab. (Other parts of the game add their own tabs to TABS: [id, icon, name, draw(L, top)].)
const TABS = [['race', '🏁', 'RACE', (L, top) => drawRaceTab(L, top)], ['career', '🏆', 'CAREER', (L, top) => drawCareer(L, top)], ['modes', '🎯', 'MODES', (L, top) => drawModes(L, top)], ['tracks', '🗺', 'TRACKS', (L, top) => drawTracksTab(L, top)], ['garage', '🚗', 'GARAGE', (L, top) => drawGarage(L, top)],
  ['rules', '📋', 'RULES', (L, top) => drawOptPage('rules', L, top, 850, VH - top - 26)], ['opts', '⚙', 'OPTIONS', (L, top) => drawOptPage('opts', L, top, 850, VH - top - 26)],
  ['records', '📊', 'RECORDS', (L, top) => drawRecords(L, top)]];
let menuTab = 'race', prevTab = 'race';
function setTab(id) { if (menuTab === id) return; prevTab = menuTab; menuTab = id; sel = 0; optSel = 0; optScroll = 0; }
const TAB_KEYS = { tracks: '↑↓ choose · S: ★ favourite · Enter: race here · Tab: next tab · Esc: back', race: '↑↓ choose · ←→ change · Enter start · Q quick race · Tab: next tab · H controls · F fullscreen', garage: '↑↓ choose · ←→ change · Tab: next tab · Esc: back',
  rules: '↑↓ choose · ←→ change · [ ] page · Tab: next tab · Esc: back', opts: '↑↓ choose · ←→ change · [ ] page · Tab: next tab · Esc: back', records: '↑↓ page · Tab: next tab · Esc: back', modes: '↑↓ choose · Enter start · Tab: next tab · Esc: back', career: 'Enter: race · Tab: next tab · Esc: back' };
function drawMenu() {
  ctx.fillStyle = menuTab === 'race' ? 'rgba(0,0,0,.42)' : 'rgba(0,0,0,.64)'; ctx.fillRect(0, 0, VW, VH); // (the other tabs: darker, for reading)
  const L = Math.round(VW / 2 - 425), top = 98;
  txt('MINI RACER', VW / 2, 42, F(34, true), '#fff', 'center');
  if (opts.newsTicker !== 0 && stats.news && stats.news.length) { const k = Math.floor(performance.now() / 6000) % Math.min(5, stats.news.length), t = (performance.now() % 6000) / 6000, e = stats.news[k]; ctx.globalAlpha = Math.min(1, t * 8, (1 - t) * 8) * .85; txt(`📰 ${e.h}`, VW / 2, 16, F(11.5, true), '#cfd5dc', 'center'); ctx.globalAlpha = 1; }
  ctx.font = F(13, true);
  const ws = TABS.map(t => ctx.measureText(t[1] + '  ' + t[2]).width + 26), tw = ws.reduce((a, b) => a + b, 0) + (TABS.length - 1) * 6;
  let x = VW / 2 - tw / 2;
  TABS.forEach(([id, ic, n], i) => { // the tabs
    const w = ws[i], on = menuTab === id, hov = hovered(x, 56, w, 30);
    ctx.fillStyle = on ? ACC : hov ? 'rgba(255,255,255,.2)' : 'rgba(10,12,18,.66)'; ctx.beginPath(); ctx.roundRect(x, 56, w, 30, 15); ctx.fill();
    txt(ic + '  ' + n, x + w / 2, 76, F(13, true), on ? '#1a1a1a' : '#e6e9ee', 'center');
    hit(x, 56, w, 30, () => setTab(id));
    x += w + 6;
  });
  (TABS.find(t => t[0] === menuTab) || TABS[0])[3](L, top);
  txt(TAB_KEYS[menuTab] || '↑↓ choose · Tab: next tab · Esc: back', VW / 2, VH - 10, F(12.5), '#a9b0b8', 'center');
  txt(GAME_V, VW - 8, VH - 8, F(11), '#6d7580', 'right');
}
function drawRowList(list, x, y, w, RH) { // rows of settings (the RACE and GARAGE tabs): click a row to pick it (again to change it), or its arrows
  list.forEach((r, i) => {
    if (r.group) { txt(typeof r.group === 'function' ? r.group() : r.group, x + 22, y - 2, F(11, true), INFO); y += 16; }
    const on = sel === i, en = rowOn(i), ry = y - 16, vx = x + w - 122, hov = en && hovered(x + 8, ry, w - 16, RH);
    if (on || hov) { ctx.fillStyle = on ? 'rgba(255,216,74,.16)' : 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 8, ry, w - 16, RH, 6); ctx.fill(); }
    ctx.globalAlpha = en ? 1 : .28;
    txt(typeof r.label === 'function' ? r.label() : r.label, x + 24, y, F(15), on ? '#fff' : '#c2c8d0');
    const val = r.val ? r.val() : null;
    if (val !== null) txt(en ? val : '—', vx, y, F(15, true), en && r.warn && r.warn() ? BAD : on ? ACC : '#fff', 'center');
    else if (en) { // your car: a small picture (fits inside the row) and the colour's name
      drawCarAt(vx - 34, y - 5, myCol(), 1, myLivery());
      txt(myColName(), vx + 4, y, F(15, true), on ? ACC : '#fff');
    } else txt('—', vx, y, F(15, true), '#fff', 'center');
    if (en) {
      txt('◀', vx - 100, y, F(12, true), on || hov ? ACC : 'rgba(255,255,255,.22)', 'center');
      txt('▶', vx + 100, y, F(12, true), on || hov ? ACC : 'rgba(255,255,255,.22)', 'center');
      hit(x + 8, ry, w - 16, RH, () => { if (sel === i) { r.ch(1); saveOpts(); } sel = i; }); // the row: select it (click again to change it)
      hit(vx - 120, ry, 44, RH, () => { sel = i; r.ch(-1); saveOpts(); });            // its arrows
      hit(vx + 76, ry, 44, RH, () => { sel = i; r.ch(1); saveOpts(); });
    }
    ctx.globalAlpha = 1; y += RH;
  });
}
function drawRaceTab(L, top) {
  const R = L + 460, PH = VH - top - 26;
  panel(L, top, 440, PH, 14);
  drawRowList(ROWS, L, top + 30, 440, 20.5);
  // Track card: a map of the circuit, what kind of track it is, and the lap records
  panel(R, top, 390, 262, 14);
  const rt = RANDOM_TRACK(), gt = GEN_TRACK() && T.gen, I = T.info, tn = rt ? 'RANDOM TRACK' : (T.name + (T.rev ? ' Reverse' : '')).toUpperCase();
  ctx.font = F(20, true); txt(tn, R + 20, top + 32, F(ctx.measureText(tn).width > 350 ? 16 : 20, true), '#fff'); // (a long name: smaller)
  txt(rt ? 'A different circuit every race' : gt ? `Generated · seed ${T.seed} · ${distTxt(I.km)} · ${I.bends} corners`
    : `${COUNTRY[T.name] && T.real ? COUNTRY[T.name] + ' · ' : I.kind + ' · '}${I.fig8 ? 'figure of eight' : I.cw ? 'clockwise' : 'anticlockwise'} · ${distTxt(I.km)} · ${I.bends} corners`, R + 20, top + 52, F(13), INFO);
  const bx = R + 20, by = top + 64, bw = gt ? 262 : 350, bh = 124;
  if (gt) { // a generated track: roll a new one, or type in a friend's seed
    button('🎲  New', R + 294, top + 72, 76, 30, () => { opts.seed = newSeed(); menuTrack(); saveOpts(); });
    button('#  Seed', R + 294, top + 110, 76, 30, askSeed);
    txt('N: new track', R + 332, top + 162, F(11), DIM, 'center');
  }
  if (rt) txt('?', bx + bw / 2, by + bh / 2 + 32, F(90, true), 'rgba(255,255,255,.22)', 'center');
  else { const k = Math.min(bw / mm.width, bh / mm.height); ctx.drawImage(mm, bx + (bw - mm.width * k) / 2, by + (bh - mm.height * k) / 2, mm.width * k, mm.height * k); }
  txt('LAP RECORDS', R + 20, top + 208, F(11, true), INFO);
  for (let i = 0; i < 5; i++) txt(rt ? '—' : `${i + 1}. ${fmt(topLaps[i])}`, R + 20 + i * 72, top + 230, F(14, i === 0), i === 0 && topLaps[0] && !rt ? ACC : '#d0d5db');
  if (opts.mode !== 1 && T.credit && !rt) txt(T.credit, R + 20, top + 250, F(11), DIM); // (where a real circuit's map came from)
  const frH = opts.mode === 1 ? friendsHere() : [];
  if (opts.mode === 1) txt(frH.length ? `👻 ${frH.length === 1 ? frH[0].name + "'s ghost" : frH.length + ' ghosts'} (best ${frH[0].time.toFixed(2)}s) · G: add another` : 'G: add a friend\'s ghost code', R + 20, top + 250, F(12), frH.length ? '#9cf' : DIM);
  // What you're about to do, who you are, a saved championship to resume, and the start button
  const cy = top + 274, champ = opts.event > 0 && opts.mode !== 1, custom = champ && opts.event === 4;
  panel(R, cy, 390, PH - 274, 14);
  const laps = opts.format === 3 ? `${ENDUR_MIN[opts.endIdx ?? 2]} minutes` : `${opts.laps} lap${opts.laps > 1 ? 's' : ''}`, rounds = opts.event === 4 ? calList().length : Math.min(trackPool().length, [0, 3, 5, 99, 0][opts.event]);
  const rv = `${opts.rivals} rival${opts.rivals > 1 ? 's' : ''}`, sl = sprintLaps(), f = opts.format;
  const desc = champ ? (custom ? `Your calendar: ${rounds} round${rounds > 1 ? 's' : ''} of ${laps}, F1 points. Starts at ${calName(calList()[0])}.`
                                : `Championship: ${rounds} rounds of ${laps}, F1 points. ${rt ? 'Tracks in random order.' : GEN_TRACK() ? 'A brand-new track every round.' : 'Starts at ' + menuTrackName() + '.'}`) : [
    [`${laps} against ${rv}.${opts.quali ? '' : ' You start mid-grid.'}`, `A ${sl}-lap sprint, then a ${opts.laps}-lap Grand Prix, against ${rv}.`,
     `Elimination over ${laps} against ${rv}: don't be last across the line!`,
     `A ${laps} endurance race against ${rv}: from day into night, with fuel stops.`, `Two races of ${laps} against ${rv}: the second with race 1's top finishers in reverse on the grid.`][f],
    frH.length ? `Endless laps against ${andList(frH.map(f => f.name))}'s ghost${frH.length > 1 ? 's' : ''}${(opts.ghOwn ?? 1) ? ' and your own' : ''}. (Records > Ghosts to manage them.)` : 'Endless laps against your own ghost. Chase the record.',
    [`Sit back and watch ${opts.field} AI drivers race ${laps}.`, `Watch ${opts.field} AI drivers: a ${sl}-lap sprint, then a ${opts.laps}-lap Grand Prix.`,
     `Watch ${opts.field} AI drivers in a ${opts.laps}-lap elimination.`, `Watch ${opts.field} AI drivers in a ${laps} endurance race.`, `Watch ${opts.field} AI drivers in two races, the second with a reversed grid.`][f]][opts.mode];
  wrap(desc, R + 20, cy + 26, custom ? 250 : 350, 18, F(14), '#d6dbe0');
  if (custom) button('✎ Calendar', R + 278, cy + 10, 92, 26, () => calOpen = true);
  // Then up to three short lines: the START warning, the chaos warning, the weekend's format, tyres
  const sure = performance.now() < replaceAt; // (first press of START over a saved championship: ask again)
  const wk = opts.mode === 1 ? '' : [['', 'Qualifying', 'Knockout qualifying'][opts.quali],
    ['', `Sprint (${sl} lap${sl > 1 ? 's' : ''}, top 8 reversed) + GP`, 'Elimination races'][f]].filter(Boolean).join(' · ');
  const info = [sure && ['Press START again to replace your saved championship', F(13, true), '#ffb03c'],
    chaosField() && ['⚠ 40+ AI cars — expect total chaos!', F(14, true), Math.floor(performance.now() / 400) % 2 ? BAD : '#ffb03c'],
    wk && [wk, F(13), INFO],
    opts.fcShow !== 0 && rollForecast() && [fcText(forecast), F(13), '#9fe'],
    seasonsOn() && [seasonLine(), F(13), '#cfe7c4'],
    opts.mode !== 1 && opts.wear && opts.format !== 2 && [`Tyres last ~${TYRE_LIFE[opts.wear]} laps: stop on a pit box to change them.`, F(13), INFO]].filter(Boolean);
  info.slice(0, 3).forEach(([t, fnt, col], k) => txt(t, R + 20, cy + 70 + k * 18, fnt, col));
  const sr = savedRace();
  if (sr) { // a race you left part-way through: carry on with it (or bin it)
    const lap = Math.min(sr.LAPS, ((sr.cars[sr.carI] || sr.cars[0]).laps || 0) + 1);
    button('', R + 20, cy + 114, 316, 34, resumeRace);
    ctx.strokeStyle = 'rgba(120,255,170,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(R + 20, cy + 114, 316, 34, 17); ctx.stroke();
    txt(`⟳  Resume your race · ${sr.label}`, R + 178, cy + 129, F(14, true), '#fff', 'center');
    txt(`${sr.mode === 'spectate' ? 'Watching' : 'P' + sr.pos} · lap ${lap} of ${sr.LAPS} · ${new Date(sr.at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`, R + 178, cy + 143, F(11), '#b8c0c8', 'center');
    button('✕', R + 342, cy + 114, 28, 34, dropSavedRace);
  } else if (opts.mode !== 2) { // your driver card: your car in its livery, your name and number (click: the garage)
    const hov = hovered(R + 20, cy + 116, 350, 30);
    ctx.fillStyle = hov ? 'rgba(255,255,255,.11)' : 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(R + 20, cy + 116, 350, 30, 8); ctx.fill();
    drawCarAt(R + 52, cy + 131, myCol(), 1.5, myLivery());
    txt(opts.pname || 'You', R + 90, cy + 137, F(16, true), '#fff');
    txt(`#${opts.num} · ${myColName()} · ${LIVERIES[opts.livery]}`, R + 360, cy + 137, F(12), DIM, 'right');
    hit(R + 20, cy + 116, 350, 30, () => setTab('garage'));
  }
  const sv = savedSeason();
  if (sv) { // a championship in progress: carry on where you left off (or bin it)
    const lead = champTable(sv)[0], rnd1 = sv.round + (sv.awarded ? 2 : 1);
    button('', R + 20, cy + 154, 316, 34, () => withTip(resumeSeason));
    ctx.strokeStyle = 'rgba(120,180,255,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(R + 20, cy + 154, 316, 34, 17); ctx.stroke();
    txt(`⟳  Resume championship · round ${rnd1} of ${sv.tracks.length}`, R + 178, cy + 169, F(14, true), '#fff', 'center');
    txt(lead && lead[1] > 0 ? `${dn(lead[0])} leads on ${lead[1]} pts` : 'No points scored yet', R + 178, cy + 183, F(11), '#b8c0c8', 'center');
    button('✕', R + 342, cy + 154, 28, 34, discardSeason);
  }
  button(sure ? '⚠  REPLACE SAVED SEASON?' : netHosting() && opts.mode === 0 ? '▶  START ONLINE' : ['▶  START RACE', '▶  START TIME TRIAL', '▶  START WATCHING'][opts.mode], R + 20, cy + (sv ? 196 : 158), 200, 40, startPressed, true);
  button('⚡ QUICK', R + 226, cy + (sv ? 196 : 158), 86, 40, quickRace); // (a quick race: the dice pick it all)
  button(net ? (net.role === 'host' ? `🌐${net.peers.filter(p => p.open).length}` : '🌐✓') : '🌐', R + 318, cy + (sv ? 196 : 158), 52, 40, netOpen, !!net); // (online: host or join a race)
}
// The livery editor (Garage): your two colours (the palette, or any colour at all), the pattern, the number, sponsor decals
let livOpen = false, colPick = null;
function pickColour(which) { // the system's own colour picker, for any colour you like
  if (!colPick) { colPick = document.createElement('input'); colPick.type = 'color'; colPick.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(colPick);
    colPick.addEventListener('input', () => { opts[colPick.dataset.k] = colPick.value; saveOpts(); }); }
  colPick.dataset.k = which; colPick.value = (which === 'colHex' ? myCol() : opts.col2 || '#ffffff').slice(0, 7); colPick.click();
}
function randomLivery() { const p = () => PALETTE[(Math.random() * PALETTE.length) | 0]; opts.colHex = p(); do opts.col2 = p(); while (opts.col2 === opts.colHex); do opts.livery = (Math.random() * LIVERIES.length) | 0; while (!livUnlocked(opts.livery)); opts.numStyle = (Math.random() * 2) | 0; opts.decB = (Math.random() * (DECALS.length - 1)) | 0; opts.decS = (Math.random() * (DECALS.length - 1)) | 0; saveOpts(); }
function drawLiveryEditor() {
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const w = Math.min(VW - 16, 860), h = 560, x = VW / 2 - w / 2, y = VH / 2 - h / 2 + 6, lw = 500;
  ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); panel(x, y, w, h, 16);
  txt('🎨  LIVERY EDITOR', x + 24, y + 36, F(20, true), '#fff');
  const sw = (list, yy, cur, set, extra) => { // a row of colour swatches
    list.forEach((c, i) => { const sx = x + 24 + (i % 12) * 34, sy = yy + Math.floor(i / 12) * 30, on = cur === c;
      ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(sx, sy, 28, 24, 6); ctx.fill(); ctx.strokeStyle = on ? ACC : 'rgba(255,255,255,.25)'; ctx.lineWidth = on ? 3 : 1; ctx.stroke();
      hit(sx, sy, 28, 24, () => set(c)); });
    if (extra) extra();
  };
  txt('MAIN COLOUR', x + 24, y + 66, F(11, true), INFO); button('Any colour…', x + lw - 120, y + 52, 110, 22, () => pickColour('colHex'));
  sw(PALETTE, y + 74, myCol(), c => { opts.colHex = c; saveOpts(); });
  txt('SECOND COLOUR', x + 24, y + 152, F(11, true), INFO); button('Any colour…', x + lw - 120, y + 138, 110, 22, () => pickColour('col2'));
  button(opts.col2 ? 'Automatic' : '✓ Automatic', x + lw - 240, y + 138, 110, 22, () => { opts.col2 = null; saveOpts(); });
  sw(PALETTE, y + 160, opts.col2, c => { opts.col2 = c; saveOpts(); });
  const got = LIVERIES.filter((_, i) => i >= 14 && livUnlocked(i)).length, cell = i => [x + 22 + (i % 10) * 47.5, y + 246 + Math.floor(i / 10) * 35], hv = LIVERIES.findIndex((_, i) => hovered(...cell(i), 45, 32));
  txt(`PATTERN · ${got} / ${LIVERIES.length - 14} collected`, x + 24, y + 238, F(11, true), INFO); if (!livUnlocked(opts.livery)) opts.livery = 0;
  txt(hv >= 0 ? LIVERIES[hv] + (livUnlocked(hv) ? '' : ' 🔒') : LIVERIES[opts.livery], x + lw - 10, y + 238, F(12, true), hv >= 0 && !livUnlocked(hv) ? DIM : ACC, 'right');
  LIVERIES.forEach((n, i) => { // the patterns, on little cars in your colours (the ones still to earn: locked, with how to get them)
    const [px, py] = cell(i), on = opts.livery === i, ok = livUnlocked(i), a = livAch(i);
    ctx.fillStyle = on ? 'rgba(255,216,74,.2)' : hv === i ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.03)'; ctx.beginPath(); ctx.roundRect(px, py, 45, 32, 7); ctx.fill();
    ctx.globalAlpha = ok ? 1 : .28; drawCarAt(px + 22.5, py + 16, myCol(), .98, { ...myLivery(), pat: i, db: 0, ds: 0 }); ctx.globalAlpha = 1;
    if (!ok) txt(a ? '🔒🏆' : `🔒${livLevel(i)}`, px + 22.5, py + 21, F(10.5, true), '#fff', 'center');
    hit(px, py, 45, 32, () => { if (ok) { opts.livery = i; saveOpts(); } else toasts.push({ t: `🔒  ${n}`, sub: a ? `Collect it with the achievement "${a[1]}": ${a[2].toLowerCase()}` : `Unlocked at level ${livLevel(i)} (you're level ${lvOf(stats.xp || 0)}). Or: Options > Profile > Livery rewards`, at: performance.now() }); });
  });
  const row = (yy, label, val, ch) => { txt(label, x + 24, yy, F(13), '#c8ced6'); txt(val, x + 330, yy, F(13, true), '#fff', 'center');
    button('◀', x + 230, yy - 16, 30, 22, () => { ch(-1); saveOpts(); }); button('▶', x + 400, yy - 16, 30, 22, () => { ch(1); saveOpts(); }); };
  row(y + 368, 'Number style', ['Roundel', 'Big number', 'No number'][opts.numStyle | 0], d => opts.numStyle = cyc(opts.numStyle | 0, d, 3));
  row(y + 398, 'Number / decal colour', opts.numCol ? (PALETTE.indexOf(opts.numCol) >= 0 ? '●' : 'Custom') : 'Automatic', d => { const L2 = [null, ...PALETTE]; opts.numCol = L2[cyc(Math.max(0, L2.indexOf(opts.numCol || null)), d, L2.length)]; });
  if (opts.numCol) { ctx.fillStyle = opts.numCol; ctx.beginPath(); ctx.arc(x + 330, y + 393, 6, 0, 7); ctx.fill(); }
  row(y + 428, 'Sponsor on the nose', DECALS[opts.decB | 0], d => opts.decB = cyc(opts.decB | 0, d, DECALS.length));
  row(y + 458, 'Sponsor on the sides', DECALS[opts.decS | 0], d => opts.decS = cyc(opts.decS | 0, d, DECALS.length));
  button('🎲  Random', x + 24, y + h - 50, 130, 34, randomLivery);
  button('Done', x + w - 160, y + h - 50, 136, 34, () => livOpen = false, true);
  // the preview: your car, big, turning slowly
  const cx = x + lw + (w - lw) / 2, cy = y + 250, a = -Math.PI / 2 + Math.sin(performance.now() / 1400) * .5;
  ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.arc(cx, cy, 150, 0, 7); ctx.fill();
  ctx.save(); setT(6.2, 0, 0, 6.2, cx, cy); drawCar(0, 0, a, 0, myCol(), false, myLivery()); ctx.restore();
  txt(`#${opts.num} · ${opts.pname || 'You'}`, cx, y + 440, F(18, true), '#fff', 'center');
  txt(MODELS[opts.model | 0].n, cx, y + 462, F(13), DIM, 'center');
}
let ttbl = { a: -Math.PI / 2, v: 0, t: 0, lx: null, spin: 0 }; // (the turntable: angle, and a flick's spin)
function drawTurntable(cx, cy, r) {
  const now = performance.now(), dt = Math.min(50, now - (ttbl.t || now)) / 16.7; ttbl.t = now;
  const held = press && Math.hypot(press.p[0] - cx, press.p[1] - cy) < r;
  if (held) { if (ttbl.lx != null) { const d = (mouse.x - ttbl.lx) * .012; ttbl.a += d; ttbl.spin = d; } ttbl.lx = mouse.x; }
  else { ttbl.lx = null; ttbl.spin *= .95; ttbl.a += (ttbl.spin + [0, .004, .012][opts.turntable ?? 1]) * dt; }
  const g = ctx.createRadialGradient(cx, cy - r * .3, r * .1, cx, cy, r); g.addColorStop(0, '#3a414c'); g.addColorStop(1, '#1b1f26'); // (the platform: brushed metal, lit from above)
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx + 6, cy + 8, r + 4, r + 4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,216,74,.35)'; ctx.lineWidth = 1.5;
  for (let k = 0; k < 24; k++) { const a = ttbl.a + k * Math.PI / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10)); ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); ctx.stroke(); } // (marks round the rim, turning with it)
  const sp = ctx.createRadialGradient(cx - r * .3, cy - r * .4, 0, cx - r * .3, cy - r * .4, r * 1.1); sp.addColorStop(0, 'rgba(255,255,255,.12)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sp; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); // (a spotlight)
  const rev = revT != null; // (click the car: rev it)
  ctx.save(); setT(4.2, 0, 0, 4.2, cx, cy); drawCar(0, 0, ttbl.a, 0, myCol(), rev, myLivery()); ctx.restore();
  hit(cx - r, cy - r, r * 2, r * 2, () => { if (Math.abs(ttbl.spin) < .01) revTest(); });
}
function drawGarage(L, top) { // you and your car: the settings on the left, your car on the right
  const R = L + 460, PH = VH - top - 26, M = MODELS[opts.model | 0], b = M.bop;
  panel(L, top, 440, PH, 14);
  drawRowList(GROWS, L, top + 30, 440, 24);
  panel(R, top, 390, PH, 14);
  const cx = R + 195, cy = top + 160;
  drawTurntable(cx, cy, 124);
  txt(`Drag to spin · click to rev ${(opts.engSnd ?? 1) ? 'its ' + ENGINES[opts.model | 0].n : 'it'}`, cx, top + 296, F(10.5), '#6d7580', 'center');
  txt(M.n.toUpperCase(), cx, top + 320, F(20, true), '#fff', 'center');
  txt('BALANCE OF PERFORMANCE', cx, top + 334, F(10, true), INFO, 'center');
  [['Top speed', b.top], ['Acceleration', b.acc], ['Grip', b.grip]].forEach(([k, v], i) => {
    const yy = top + 362 + i * 26; txt(k, R + 30, yy, F(13), DIM); bar(R + 150, yy - 8, 150, 7, (v - .97) / .07, ACC); txt((v * 100).toFixed(1) + '%', R + 360, yy, F(12, true), '#fff', 'right');
  });
  const fx = setupFx(setupOf()), eff = [['top speed', fx.top], ['acceleration', fx.acc], ['grip', fx.grip], ['turn-in', fx.steer], ['braking', fx.brake]].filter(e => Math.abs(e[1] - 1) > 1e-6);
  txt('YOUR SETUP', cx, top + 452, F(10, true), INFO, 'center');
  txt(eff.length ? eff.map(([n, v]) => `${n} ${v > 1 ? '+' : '−'}${Math.abs((v - 1) * 100).toFixed(1)}%`).join(' · ') : 'Balanced: nothing changed', cx, top + 470, F(eff.length > 3 ? 11 : 12), eff.length ? '#e6e9ee' : DIM, 'center');
  txt(`#${opts.num} · ${opts.pname || 'You'} · ${myColName()} · ${LIVERIES[opts.livery]}`, cx, top + PH - 18, F(13), DIM, 'center');
}
function drawCalendar() { // custom championship: tick the tracks to race (in this order)
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, VW, VH);
  hit(0, 0, VW, VH, () => {}); // (clicks outside the editor don't reach the menu behind)
  const ks = calKeys(), per = Math.ceil(ks.length / 2), cw = 430, rh = Math.min(30, (VH - 150) / per), w = cw * 2 + 24, h = 128 + per * rh, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(x, y, w, h, 16);
  txt('CHAMPIONSHIP CALENDAR', VW / 2, y + 38, F(22, true), '#fff', 'center');
  txt('Tick the tracks to race · ↑↓ and Space, or click · T and W (or click): the time of day and the weather of a round', VW / 2, y + 58, F(12), DIM, 'center');
  ks.forEach((key, k) => {
    const rx = x + 12 + ((k / per) | 0) * cw, ry = y + 70 + (k % per) * rh, on = opts.cal.includes(key), bh = rh - 4, my = ry + bh / 2;
    if (hovered(rx + 4, ry, cw - 8, bh)) calSel = k;
    ctx.fillStyle = k === calSel ? 'rgba(255,216,74,.16)' : 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(rx + 4, ry, cw - 8, bh, 8); ctx.fill();
    ctx.strokeStyle = on ? ACC : '#667'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(rx + 16, my - 8, 16, 16, 4); ctx.stroke();
    if (on) { ctx.fillStyle = ACC; ctx.beginPath(); ctx.roundRect(rx + 16, my - 8, 16, 16, 4); ctx.fill(); txt('✓', rx + 24, my + 5, F(13, true), '#1a1a1a', 'center'); }
    txt(fitName((typeof key === 'string' ? '✎ ' : '') + calName(key), on ? cw - 300 : cw - 60, F(14, on)), rx + 42, my + 5, F(14, on), on ? '#fff' : DIM);
    const cwx = calWxOf(key), pill = (px, pw, i) => { const lit = cwx[i] > 0; ctx.fillStyle = lit ? 'rgba(120,200,255,.22)' : 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.roundRect(px, my - 10, pw, 20, 10); ctx.fill(); txt((i ? CAL_W : CAL_T)[cwx[i]], px + pw / 2, my + 4, F(11, lit), lit ? '#fff' : DIM, 'center'); };
    if (on) { txt(`R${calList().indexOf(key) + 1}`, rx + cw - 16, my + 5, F(12, true), INFO, 'right'); pill(rx + cw - 252, 98, 0); pill(rx + cw - 148, 100, 1); } // (the round, its time of day and its weather)
    hit(rx + 4, ry, cw - 8, bh, () => { calSel = k; toggleCal(key); });
    if (on) { hit(rx + cw - 252, my - 10, 98, 20, () => { calSel = k; calCycle(key, 0); }); hit(rx + cw - 148, my - 10, 100, 20, () => { calSel = k; calCycle(key, 1); }); }
  });
  button('Done', VW / 2 - 80, y + h - 48, 160, 36, () => calOpen = false, true);
}
function drawHelp() { // H: every control, from anywhere
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, VW, VH);
  const w = 640, h = 400, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(x, y, w, h, 14);
  txt('CONTROLS', VW / 2, y + 42, F(26, true), '#fff', 'center');
  const col = (cx, title, list) => {
    txt(title, cx, y + 80, F(12, true), INFO);
    list.forEach(([k, d], i) => { txt(k, cx, y + 106 + i * 24, F(14, true), ACC); txt(d, cx + 104, y + 106 + i * 24, F(14), '#e6e9ee'); });
  };
  const kn = a => binds(a).map(keyName).join(' ');
  col(x + 30, 'DRIVING & RACING', [[kn('left') + ' ' + kn('right'), 'Steer'], [kn('up'), 'Accelerate'], [kn('down'), 'Brake / reverse'], [kn('pause'), 'Pause menu'], [kn('restart'), 'Restart'],
    ['Esc', 'Back to the menu'], [kn('replay'), 'Replay (after a race)'], [kn('charts'), 'Charts · ghost codes'], [kn('mute'), 'Mute everything'], [kn('photo'), 'Photo mode']]);
  col(x + 340, 'VIEW & SPECTATING', [[kn('full'), 'Fullscreen'], [kn('tower'), 'Timing tower: compact / full'], [kn('map'), 'Minimap size (or click it)'],
    [kn('camera'), 'Camera: driving fixed/rotating, spectating cycle'], ['← → · 1-9', 'Follow a car'], ['Click', 'Follow the car you click'], ['Drag · arrows', 'Free camera: pan'], ['Wheel · + −', 'Free camera: zoom'], ['H', 'This help']]);
  txt('🎮  Gamepad: RT / A accelerate · LT / B brake · stick / d-pad steer · Start pause · View camera · Y photo', VW / 2, y + h - 44, F(12.5), '#cfd5dc', 'center');
  txt('Click anywhere or press H to close', VW / 2, y + h - 18, F(13), DIM, 'center');
}

const tyreCol = t => { // green = fresh, red = worn (colour-blind modes: its good colour, through grey, to its bad one)
  if (!cbK) return `hsl(${t * 120},80%,50%)`;
  const a = hexRgb(t < .5 ? PAL.bad : '#d8dde4'), b = hexRgb(t < .5 ? '#d8dde4' : PAL.good), k = t < .5 ? t * 2 : t * 2 - 1;
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k))})`;
};
const standW = () => wearOn() ? 262 : 224;
// Long lists (up to 60 cars) are split into columns so they fit on screen
function listLayout(n, maxPer = 20) { // (maxPer: the most rows a column may have)
  const cols = Math.min(3, Math.ceil(n / maxPer)), per = Math.ceil(n / cols), rh = cols > 1 || n > 13 ? 19 : 23;
  const cw = cols === 1 ? 420 : cols === 2 ? 380 : 310;
  return { cols, per, rh, cw, pw: cols * cw + 20, font: cols === 3 ? '13px system-ui' : '15px system-ui' };
}
function drawQuali() { // qualifying result = the grid (a knockout: this session's times with the cut, then the earlier knockouts)
  const pr = weekend.pracShow, res = pr ? weekend.pracRes : weekend.quali, ko = pr ? null : weekend.ko, s = ko ? ko.s : 2, cut = ko && s < 2 ? ko.cut[s] : -1;
  const L = listLayout(res.length), qn = pr ? [] : qNotes(), h = 172 + L.per * L.rh + qn.length * 20, top = VH / 2 - h / 2, best = res[0].t;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, 0, VW, VH);
  panel(VW / 2 - L.pw / 2, top, L.pw, h);
  txt(pr ? 'PRACTICE: THE TIMESHEET' : !ko ? 'QUALIFYING' : s < 2 ? `Q${s + 1} RESULT` : 'Q3 — THE GRID', VW / 2, top + 40, 'bold 24px system-ui', '#ffd84a', 'center');
  txt(`${T.label}${season ? ` · Round ${season.round + 1} of ${season.tracks.length}` : ''}`, VW / 2, top + 62, '14px system-ui', '#9cf', 'center');
  const you = weekend.mode === 'race' ? res.findIndex(r => r.name === 'You') : -1, yr = res[you];
  let note = ko ? (s < 2 ? `The top ${cut} go through to Q${s + 2}` : `Q3 decided the top ${ko.cut[1]}`) : '', nc = DIM;
  if (ko && yr) { // how you got on
    if (yr.s < s) { note = `You were out in Q${yr.s + 1}: you start P${you + 1}`; nc = '#ff9f43'; }
    else if (yr.ko) { note = `You're out in Q${s + 1}: you start P${you + 1}`; nc = BAD; }
    else if (s < 2) { note = `You're through to Q${s + 2}!`; nc = GOOD; }
    else { note = you === 0 ? 'POLE POSITION!' : `You start P${you + 1}`; nc = you === 0 ? ACC : '#fff'; }
  }
  if (pr) { note = 'Practice times: they don\'t set the grid'; nc = DIM; }
  if (note) txt(note, VW / 2, top + 84, 'bold 14px system-ui', nc, 'center');
  const y = top + 112;
  res.forEach((r, i) => {
    const x = VW / 2 - L.pw / 2 + 10 + Math.floor(i / L.per) * L.cw, yy = y + (i % L.per) * L.rh, me = r.name === 'You', old = ko && r.s < s;
    if (i === cut || (ko && s === 2 && i > 0 && (i === ko.cut[1] || i === ko.cut[0]))) { // the cut (on the grid: where each session's knockouts start)
      ctx.fillStyle = i === cut ? BAD : 'rgba(255,255,255,.3)'; ctx.fillRect(x + 6, yy - L.rh + 3, L.cw - 12, i === cut ? 2 : 1);
    }
    if (me || (r.ko && !old)) { ctx.fillStyle = me ? 'rgba(255,216,74,.18)' : 'rgba(255,70,70,.1)'; ctx.fillRect(x + 6, yy - L.rh + 5, L.cw - 12, L.rh); }
    ctx.globalAlpha = old ? .5 : 1;
    ctx.fillStyle = r.col; ctx.fillRect(x + 20, yy - 10, 10, 10);
    txt(`${i + 1}. ${dn(r.name)}`, x + 38, yy, (me ? 'bold ' : '') + L.font, me ? '#ffd84a' : '#fff');
    txt(r.t === Infinity ? 'no time' : r.t.toFixed(2), x + L.cw * .72, yy, L.font, '#fff', 'right');
    const tag = old ? `Q${r.s + 1}` : i === 0 ? (s === 2 ? 'POLE' : 'P1') : r.t === Infinity ? '' : `+${(r.t - best).toFixed(2)}`;
    txt(pr && i === 0 ? 'P1' : tag, x + L.cw - 16, yy, '12px system-ui', r.ko && !old ? BAD : i === 0 ? '#ffd84a' : '#aaa', 'right');
    ctx.globalAlpha = 1;
  });
  qn.forEach((t, k) => txt(fitName(t, L.pw - 30, F(12, true)), VW / 2, top + h - 62 - (qn.length - 1 - k) * 20, F(12, true), t.startsWith('🔒') ? INFO : '#ff9f43', 'center')); // (grid penalties, parc fermé)
  const bw = 210, by = top + h - 50;
  button(pr ? (opts.quali ? 'Qualifying (Enter)' : 'Start the race (Enter)') : ko && s < 2 ? `On to Q${s + 2} (Enter)` : weekend.phase === 'sprint' ? 'Start the sprint (Enter)' : 'Start the race (Enter)', VW / 2 - bw - 6, by, bw, 36, qualiNext, true);
  button('Menu (Esc)', VW / 2 + 6, by, bw, 36, quitToMenu);
}

function drawReplay(tf) {
  const fc = cars[replay.follow], pos = cars.map((_, i) => tapeCar(replay.t, i));
  const order = cars.map((_, i) => i).sort((i, j) => (pos[i].level === 1) - (pos[j].level === 1)); // bridge cars last
  let decked = false;
  order.forEach(i => { // cars from the tape, with name tags (numbered discs when zoomed out)
    const c = cars[i], { x, y } = pos[i];
    if (bridge && !decked && pos[i].level === 1) { decked = true; drawBridge(!replay.over && pos[replay.follow].level === -1); }
    drawCar(x, y, pos[i].a, 0, c.col, pos[i].brake, c.liv);
    const fs = Math.round(12 / zm); ctx.font = `bold ${fs}px system-ui`;
    const label = replay.over ? dn(c.name).slice(0, 3) : dn(c.name), w = ctx.measureText(label).width + 10 / zm;
    ctx.fillStyle = c === fc ? 'rgba(255,216,74,.85)' : 'rgba(0,0,0,.55)';
    ctx.fillRect(x - w / 2, y - 26 / zm - fs, w, fs + 6 / zm);
    txt(label, x, y - 26 / zm, ctx.font, c === fc ? '#000' : '#fff', 'center');
  });
  if (bridge && !decked) drawBridge(!replay.over && pos[replay.follow].level === -1);
  drawLighting(tf, replay.over, pos, pos[replay.follow]);
  setT(1, 0, 0, 1, 0, 0);
  if (reelRun) { drawReelUI(); return; } // (the season reel: its own captions and cards)
  const secs = replay.t / 30, total = tape.length / 30, mmss = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
  panel(VW / 2 - 170, 14, 340, 52);
  txt(`▶ REPLAY  ${replay.pause ? 'PAUSED' : replay.slow ? 'SLOW MOTION' : replay.speed + '×'}${replay.dir ? '  ·  🎬 DIRECTOR' : ''}`, VW / 2, 36, 'bold 17px system-ui', '#ffd84a', 'center');
  for (const hl of highlights) { ctx.fillStyle = hl.w >= 5 ? '#ff5a3a' : hl.w >= 4 ? '#fff' : 'rgba(255,255,255,.4)'; ctx.fillRect(VW / 2 - 150 + 300 * hl.t / (tape.length - 1) - 1, 43, 2, hl.w >= 4 ? 12 : 8); } // (the highlights, along the timeline)
  if (replay.dir && replay.cap && replay.t - replay.cutAt < 150) { ctx.font = 'bold 15px system-ui'; const cw = ctx.measureText(replay.cap).width + 28; panel(VW / 2 - cw / 2, 74, cw, 30); txt(replay.cap, VW / 2, 94, 'bold 15px system-ui', '#fff', 'center'); }
  if (clipRec) { const left = Math.max(0, Math.ceil((clipRec.until - performance.now()) / 1000)); panel(VW - 150, 14, 136, 32); txt(`${Date.now() % 1000 < 600 ? '●' : '○'} REC  ${left}s`, VW - 82, 36, 'bold 15px system-ui', '#ff4a3a', 'center'); }
  ctx.fillStyle = '#333'; ctx.fillRect(VW / 2 - 150, 46, 300, 6);
  ctx.fillStyle = '#ffd84a'; ctx.fillRect(VW / 2 - 150, 46, 300 * replay.t / (tape.length - 1), 6);
  txt(`${mmss(secs)} / ${mmss(total)}`, VW / 2 + 160, 62, '11px system-ui', '#bbb', 'right');
  panel(12, VH - 40, 780, 28);
  if (!replay.loaded) button(replay.saved ? '✓ Kept' : '💾 Keep (K)', VW - 262, 58, 120, 30, saveReplay);
  button('⤓ Download', VW - 134, 58, 120, 30, () => downloadReplay(replay.rp));
  txt(`Watching: ${replay.over ? 'whole track' : dn(fc.name)} · D director · N next highlight · S save a clip · ←→ car · ↑↓ speed · Space pause · C whole track · V back`,
      24, VH - 21, '13px system-ui', '#ddd');
}

// ---- The replay director: cuts to each highlight just before it happens (a crash, a lead change, an overtake, the finish),
// follows the closest battle in between, and slows right down for the finish and the big crashes. N: next highlight.
// S saves a 10-second clip of what's on screen (a .webm video: the browser's own recorder).
function directorTick() {
  const r = replay, t = r.t, pos = cars.map((_, i) => tapeCar(t, i));
  const next = highlights.filter(hl => hl.t >= t - 30 && hl.t - t < 120).sort((a, b) => b.w - a.w)[0]; // (anything in the next 4s: the biggest)
  if (next && next.i >= 0 && (r.follow !== next.i || r.over) && (t - r.cutAt > 60 || next.w >= 4)) { r.follow = next.i; r.over = false; r.cutAt = t; r.cap = next.what; }
  else if (!next && t - r.cutAt > 150) { // nothing big coming: the closest battle
    let best = null, bd = 150;
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const d = Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y); if (d < bd) { bd = d; best = [i, j]; } }
    if (best) { r.follow = best[0]; r.over = false; r.cutAt = t; r.cap = `Battle: ${dn(cars[best[0]].name)} and ${dn(cars[best[1]].name)}`; }
  }
  r.slow = highlights.some(hl => hl.w >= 5 && t > hl.t - 45 && t < hl.t + 30) ? 1 : 0; // (slow motion round the finish and the big crashes)
}
function nextHighlight() { const r = replay, hl = highlights.find(h => h.t > r.t + 100); if (hl) { r.t = Math.max(0, hl.t - 90); r.follow = hl.i; r.over = false; r.cutAt = r.t; r.cap = hl.what; } }
let clipRec = null;
function saveClip() { // record the next 10 seconds of the screen to a video file
  if (clipRec || !cv.captureStream || typeof MediaRecorder === 'undefined') { if (!clipRec) { flash = 'Saving clips needs Chrome or Edge'; flashT = 150; } return; }
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(cv.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : undefined), chunks = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })), a = document.createElement('a');
    a.href = url; a.download = `MiniRacer-${T.label.replace(/[^\w]+/g, '-')}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); clipRec = null;
  };
  rec.start(); clipRec = { rec, until: performance.now() + 10000 };
}
function clipTick() { if (clipRec && performance.now() > clipRec.until && clipRec.rec.state !== 'inactive') clipRec.rec.stop(); }
function drawFeed(x, yBottom) { // commentary ticker: newest at the bottom, fades out after 7s
  const items = feed.filter(m => step - m.at < 420);
  items.forEach((m, i) => {
    const y = yBottom - (items.length - 1 - i) * 24;
    ctx.globalAlpha = Math.min(1, (420 - (step - m.at)) / 60);
    ctx.font = 'bold 14px system-ui'; panel(x, y - 17, ctx.measureText(m.t).width + 16, 22);
    txt(m.t, x + 8, y, 'bold 14px system-ui', m.col);
  });
  ctx.globalAlpha = 1;
}

let seasonView = 0; // (the championship table: 0 drivers, 1 teams)
function drawSeason() { // championship results: this race's points on the left, the table on the right
  // (a big field: the points finishers / top 20, plus you if you're further down)
  const trim = (list, isYou, max) => list.length <= max ? list.map((r, i) => [r, i]) :
    [...list.slice(0, max).map((r, i) => [r, i]), ...list.map((r, i) => [r, i]).filter(([r, i]) => i >= max && isYou(r))];
  const allRows = season.last, allTable = champTable(season);
  const rowsI = trim(allRows, r => r.name === 'You', allRows.length > 20 ? 10 : 20), tableI = trim(allTable, t => t[0] === 'You', 20);
  const rows = rowsI.map(r => r[0]), table = tableI.map(t => t[0]);
  const rh = Math.max(rows.length, table.length) > 13 ? 19 : 22, sn = seasonNotes(), h = 170 + Math.max(rows.length, table.length) * rh + sn.length * 18, x0 = VW / 2 - 360, x1 = VW / 2 + 20;
  panel(VW / 2 - 380, VH / 2 - h / 2, 760, h);
  let y = VH / 2 - h / 2 + 42;
  txt(season.over ? `🏆 CHAMPION: ${table[0][0].toUpperCase()}` : `ROUND ${season.round + 1} OF ${season.tracks.length} — ${T.label.toUpperCase()}`,
      VW / 2, y, 'bold 26px system-ui', '#ffd84a', 'center');
  y += 36;
  const teamsT = season.tpts && Object.keys(season.tpts).length ? Object.entries(season.tpts).sort((a, b) => b[1] - a[1]) : null; if (!teamsT) seasonView = 0;
  txt(season.last.some(r => r.sp) ? 'RACE RESULT (+ SPRINT)' : 'RACE RESULT', x0, y, 'bold 14px system-ui', '#9cf');
  if (teamsT) ['DRIVERS', 'TEAMS'].forEach((l, k) => { const bx = x1 + k * 96, on = seasonView === k; ctx.fillStyle = on ? 'rgba(120,200,255,.25)' : hovered(bx - 6, y - 16, 88, 22) ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(bx - 6, y - 16, 88, 22, 11); ctx.fill(); txt(l, bx + 38, y, 'bold 13px system-ui', on ? '#fff' : '#9cf', 'center'); hit(bx - 6, y - 16, 88, 22, () => seasonView = k); });
  else txt('CHAMPIONSHIP', x1, y, 'bold 14px system-ui', '#9cf');
  if (opts.shareBtns !== 0) button('📸 Picture', VW / 2 + 204, y - 19, 96, 26, () => showShot(seasonCard(), 'championship', season.over ? 'The final standings, on a card' : `The standings after round ${season.round + 1}, on a card`, `${seasonTitle()} in Mini Racer`));
  if (season.over && reelReady() && reel.sid === season.sid) button('🎬 Reel', VW / 2 + 306, y - 19, 72, 26, () => playReel(false)); // (the season's highlights)
  y += 24;
  const line = (x, k, pos, name, col, right, bold) => {
    const yy = y + k * rh;
    ctx.fillStyle = col; ctx.fillRect(x, yy - 10, 10, 10);
    txt(`${pos + 1}. ${name}`, x + 18, yy, (bold ? 'bold ' : '') + '15px system-ui', name === dn('You') || name.startsWith(dn('You') + ' ') ? '#ffd84a' : '#fff');
    txt(right, x + 330, yy, (bold ? 'bold ' : '') + '15px system-ui', '#ddd', 'right');
  };
  rowsI.forEach(([r, i], k) => line(x0, k, i, dn(r.name), r.col, r.pts || r.sp ? `+${r.pts + (r.sp || 0)}${r.fl ? ' ⏱' : ''}` : '—', false)); // (⏱: the fastest lap's point)
  if (seasonView === 1 && teamsT) teamsT.slice(0, 20).forEach(([n, p], i) => { const t = season.teams.findIndex(q => q.n === n), d = season.teams[t] ? season.teams[t].d.map(dn).join(' & ') : ''; line(x1, i, i, fitName(n, 150, '15px system-ui'), teamCol(t), `${p} pts`, i === 0); txt(d, x1 + 196, y + i * rh, '11px system-ui', '#8b95a1'); });
  else tableI.forEach(([[n, p], i], k) => line(x1, k, i, dn(n) + rookieTag(n) + (formTag(n) ? ' ' + formTag(n) : ''), season.cols[n], `${p} pts`, i === 0)); // (with their form)
  const bw = 190, bx = VW / 2 - (bw * 3 + 24) / 2, by = VH / 2 + h / 2 - 50;
  sn.forEach((t, k) => txt(fitName(t, 720, F(12, true)), VW / 2, by - (season.career ? 32 : 12) - (sn.length - 1 - k) * 18, F(12, true), t.startsWith('🔰') ? '#9fe0a0' : '#ff9f43', 'center')); // (Rookie of the Year; grid penalties for the next round)
  if (season.career) { // (a career: back to the career, with what you earned)
    const cl = career && career.last; if (cl) txt(`Prize money: ${money(cl.prize)}${cl.bonus ? ` + ${money(cl.bonus)} bonus` : ''}${cl.sp ? ` · ${cl.sp.n} ${cl.sp.ok ? '✓ +' + money(cl.sp.pay) : '✗'}` : ''}${cl.rep ? ` · repairs −${money(cl.rep)}` : ''}${cl.capPen ? (cl.capPen.fine ? ` · cap fine −${money(cl.capPen.fine)}` : ` · ${cl.capPen.pts} pts docked (budget cap)`) : ''} · you have ${money(career.money)}`, VW / 2, by - 12, F(13, true), GOOD, 'center');
    button('Continue (Enter)', bx, by, bw, 36, careerContinue, true);
  } else button(season.over ? 'Back to menu (Enter)' : 'Next round (Enter)', bx, by, bw, 36, () => { if (season.over) quitToMenu(); else withTip(nextRound); }, true);
  if (xpRace && xpRace.total && opts.xpOn !== 0) txt(`+${xpRace.total} XP`, VW / 2 + 372, by + 23, F(13, true), ACC, 'right'); // (by the buttons)
  if (opts.interviews !== 0 && car) button('🎤', VW / 2 - 372, by, 44, 36, () => { if (!iv) openInterview(); });
  button('Replay (V)', bx + bw + 12, by, bw, 36, startReplay);
  button(season.over || season.career ? 'Menu (Esc)' : 'Save & quit (Esc)', bx + 2 * (bw + 12), by, bw, 36, quitToMenu);
}

// Timing tower. Compact (default when you're driving): the leader, then the cars around the one you're watching.
// Tab: the full order (a big field still shows the top plus a window round your car). Click a row to follow that car.
const TIMES_W = 214, towerW = () => wearOn() ? 226 : 196; // (the panels down the left)
// ---- HUD layout (Options > HUD > Layout): the whole HUD bigger or smaller, and each panel (your times and the tower, the
// minimap, the speedo, the ticker) moved and resized on its own: ARRANGE THE HUD from the pause menu (or Options > HUD in a
// race), then drag a panel, and the mouse wheel (or + and -) to resize it; R puts the one under the mouse back, Esc is done.
const HUD_P = { left: ['Times and tower', 0, 0], map: ['Minimap', 1, 0], speedo: ['Speedo', 1, 1], feed: ['Ticker', 0, 1] }; // [name, anchored to the right?, to the bottom?]
const HUD_K = [.8, .9, 1, 1.15, 1.3];
let hudEd = null, hudRects = {}, leftTh = 0;
const hudLay = id => (opts.hudLay && opts.hudLay[id]) || [0, 0, 1];
const hudK = id => HUD_K[opts.hudScale ?? 2] * hudLay(id)[2];
function hudBox(id, fn, rect) { // draw a panel moved and scaled (its anchor: its corner of the screen); its clicks follow it
  const [dx, dy] = hudLay(id), k = hudK(id), ax = HUD_P[id][1] * VW, ay = HUD_P[id][2] * VH, n0 = uiHits.length;
  const map = (x, y) => [ax + dx + (x - ax) * k, ay + dy + (y - ay) * k];
  if (k === 1 && !dx && !dy) { const r = fn(); if (rect) hudRects[id] = typeof rect === 'function' ? rect() : rect; return r; }
  ctx.save(); ctx.translate(ax + dx, ay + dy); ctx.scale(k, k); ctx.translate(-ax, -ay);
  const r = fn(); ctx.restore();
  for (let i = n0; i < uiHits.length; i++) { const h = uiHits[i], [x, y] = map(h.x, h.y); Object.assign(h, { x, y, w: h.w * k, h: h.h * k }); }
  if (rect) { const q = typeof rect === 'function' ? rect() : rect, [x, y] = map(q[0], q[1]); hudRects[id] = [x, y, q[2] * k, q[3] * k]; }
  return r;
}
function hudSet(id, f) { const L = opts.hudLay = { ...(opts.hudLay || {}) }; L[id] = f([...hudLay(id)]); if (!L[id][0] && !L[id][1] && L[id][2] === 1) delete L[id]; saveOpts(); }
const hudUnder = (x, y) => Object.keys(hudRects).reverse().find(id => { const r = hudRects[id]; return x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3]; });
function hudEdOpen() { optOverlay = null; hudEd = { drag: null, last: null }; flash = '🖐 Drag the panels · wheel or +/− to resize · R: reset one · Esc: done'; flashT = 300; }
function hudEdKey(e) { // (keys while arranging)
  const id = hudUnder(mouse.x, mouse.y);
  if (e.key === 'Escape' || e.key === 'Enter') hudEd = null;
  else if (id && (e.key === '+' || e.key === '=' || e.key === '-')) hudSet(id, l => (l[2] = clamp(+(l[2] * (e.key === '-' ? 1 / 1.08 : 1.08)).toFixed(3), .5, 2), l));
  else if (id && (e.key === 'r' || e.key === 'R')) hudSet(id, () => [0, 0, 1]);
}
function hudEdWheel(e) { const id = hudUnder(mouse.x, mouse.y); if (id) hudSet(id, l => (l[2] = clamp(+(l[2] * (e.deltaY < 0 ? 1.06 : 1 / 1.06)).toFixed(3), .5, 2), l)); }
function hudEdMove(p) { if (!hudEd.drag) return; const [dx, dy] = [p[0] - hudEd.last[0], p[1] - hudEd.last[1]]; hudEd.last = p; hudSet(hudEd.drag, l => (l[0] = Math.round(l[0] + dx), l[1] = Math.round(l[1] + dy), l)); }
defOpts('opts', 'HUD', 'Layout', [
  { id: 'hudScale', label: 'HUD size', vals: ['80%', '90%', '100%', '115%', '130%'], def: 2, desc: 'The whole HUD bigger or smaller: your times and the tower, the minimap, the speedo, the ticker (each panel\'s own size on top).' },
  { label: 'Arrange the HUD', act: () => hudEdOpen(), btn: () => '🖐  Arrange', en: () => racing() || mode === 'trial' || mode === 'quali', desc: 'In a race (or from the pause menu): drag the panels where you want them, the mouse wheel or + / − resizes the one under the mouse, R puts it back, Esc when you\'re done.' },
  { label: 'Layout presets', act: () => { const k = ((opts.hudPre ?? 0) + 1) % 3; opts.hudPre = k; opts.hudLay = [{}, { left: [0, 0, .85], map: [0, 0, .85], speedo: [0, 0, .85], feed: [0, 0, .85] }, { left: [0, 0, 1.2], map: [0, 0, 1.1], speedo: [0, 0, 1.25], feed: [0, 0, 1.1] }][k]; saveOpts(); }, btn: () => ['Default', 'Compact', 'Big'][opts.hudPre ?? 0] + '  ▸', desc: 'Every panel back where it started (Default), smaller (Compact) or larger (Big, the speedo most of all). Your own arrangement is replaced.' },
  { label: 'Reset the layout', act: () => { opts.hudLay = {}; opts.hudPre = 0; saveOpts(); }, btn: () => Object.keys(opts.hudLay || {}).length ? '↺  Reset' : 'As it was', desc: 'Every panel back in its place, at its own size.' },
]);
function drawHudEd() {
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, VW, VH);
  const on = hudEd.drag || hudUnder(mouse.x, mouse.y);
  for (const [id, r] of Object.entries(hudRects)) {
    ctx.setLineDash([6, 4]); ctx.strokeStyle = id === on ? ACC : 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.strokeRect(r[0] - 3, r[1] - 3, r[2] + 6, r[3] + 6); ctx.setLineDash([]);
    const t = `${HUD_P[id][0]} · ${Math.round(hudK(id) * 100)}%`; ctx.font = F(11, true); const w = ctx.measureText(t).width + 14;
    ctx.fillStyle = id === on ? ACC : 'rgba(10,12,18,.85)'; const ly = r[1] < 24 ? r[1] + r[3] + 24 : r[1]; ctx.fillRect(r[0] - 3, ly - 21, w, 18); txt(t, r[0] + 4, ly - 8, F(11, true), id === on ? '#111' : '#fff');
  }
  panel(VW / 2 - 250, VH / 2 - 34, 500, 68, 12);
  txt('ARRANGE THE HUD', VW / 2, VH / 2 - 9, F(16, true), ACC, 'center');
  txt('Drag a panel · wheel or + / − to resize · R: put it back · Esc: done', VW / 2, VH / 2 + 17, F(12), '#dfe3ea', 'center');
}
function fitName(s, maxW, font) { ctx.font = font; if (ctx.measureText(s).width <= maxW) return s; while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }
function drawTower(x0, y0, hl, head, tag, tagCol) {
  const order = standings(), wear = wearOn(), w = towerW(), rh = 19;
  ctx.font = F(17, true); const hw = head ? ctx.measureText(head).width : 0; ctx.font = F(11, true);
  const tagBelow = head && hw + ctx.measureText(tag).width > w - 34, hh = head ? (tagBelow ? 44 : 30) : 0; // (a long tag: on a line of its own)
  const fit = Math.max(8, Math.floor((VH - y0 - hh - 190) / rh)), hi = hl ? order.indexOf(hl) : -1, ek = elim ? elimKeep(elim.next) : -1;
  let rows = order.map((c, i) => [c, i]);
  if (!towerFull && order.length > 7) {
    const s = clamp(hi - 2, 1, order.length - 5);
    rows = [rows[0], ...(s > 1 ? [null] : []), ...rows.slice(s, s + 5), ...(s + 5 < order.length ? [null] : [])];
  } else if (order.length > fit) {
    if (hi < fit - 2) rows = [...rows.slice(0, fit - 1), null];
    else { const win = fit - 10, s = clamp(hi - (win >> 1), 8, order.length - win); rows = [...rows.slice(0, 8), null, ...rows.slice(s, s + win), ...(s + win < order.length ? [null] : [])]; }
  }
  const h = hh + 10 + rows.length * rh + 16;
  panel(x0, y0, w, h);
  if (head) { txt(head, x0 + 14, y0 + 22, F(17, true), '#fff'); txt(tag, tagBelow ? x0 + 14 : x0 + w - 12, tagBelow ? y0 + 38 : y0 + 21, F(11, true), tagCol, tagBelow ? 'left' : 'right'); }
  rows.forEach((row, k) => {
    const y = y0 + hh + 6 + k * rh, ty = y + rh / 2 + 4;
    if (!row) { txt('⋮', x0 + 48, ty, F(13, true), '#777'); return; } // (rows skipped)
    const [c, i] = row, me = c === car;
    if (c === hl) { ctx.fillStyle = 'rgba(255,216,74,.2)'; ctx.beginPath(); ctx.roundRect(x0 + 4, y, w - 8, rh - 1, 4); ctx.fill(); }
    else if (hovered(x0 + 4, y, w - 8, rh)) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x0 + 4, y, w - 8, rh - 1); }
    if (i === ek && i > 0) { ctx.fillStyle = BAD; ctx.fillRect(x0 + 6, y - 1, w - 12, 2); } // (elimination: the drop zone starts here)
    txt(String(i + 1), x0 + 26, ty, F(12, true), c.danger ? BAD : '#aab', 'right');
    if (classesOn()) { ctx.fillStyle = PAL.cls[c.cls | 0]; ctx.fillRect(x0 + 5, y + 3, 3, rh - 7); } // (its class: red GT3, green GT4)
    ctx.fillStyle = c.col; ctx.beginPath(); ctx.roundRect(x0 + 32, y + rh / 2 - 6, 4, 12, 2); ctx.fill();
    if (c.team >= 0 && c.team != null && weekend.teams) { ctx.fillStyle = teamCol(c.team); ctx.fillRect(x0 + 29, y + rh / 2 - 5, 2, 10); } // (the team's colour)
    if (c.name === rivalName() && rivalName()) txt('⚔', x0 + 38, ty - 7, F(8), '#ff9f5a', 'center'); { const bt = betTag(c.name); if (bt) txt(bt, x0 + 8, ty, F(10, true), ACC, 'center'); } /* (your tip) */
    const ic = opts.hudIcons !== 0 && c.cfg && c.cfg.pe && c.cfg.pe.ic, fm = endur && c.fat > .6 && (opts.fatigue ?? 1) ? '😓' : season ? formTag(c.name) : '', sh = (ic ? 13 : 0) + (fm && !ic ? 11 : 0); // (their driving style, and their form, at a glance)
    if (ic) txt(ic, x0 + 42, ty - 1, F(10), '#fff');
    if (fm) txt(fm, x0 + 42 + (ic ? 8 : 0), ty - (ic ? 6 : 1), F(ic ? 7 : 9), '#fff'); // (a badge on the style icon)
    txt(fitName((c.drv && c.co ? '⇄' : '') + dn(drvName(c)), (wear ? (cmpOn() ? 50 : 58) : 84) - sh, F(13, me)), x0 + 42 + sh, ty, F(13, me), c.out ? '#777' : me ? ACC : '#fff');
    if (wear) { // the compound, tyre condition (a puncture: a red X), then one dot per pit stop made
      if (cmpOn()) { const k = cmpOf(c); ctx.fillStyle = k.col; ctx.beginPath(); ctx.arc(x0 + 99, y + rh / 2, 4, 0, 7); ctx.fill(); }
      if (c.punct) txt('✖', x0 + 117, ty, F(11, true), BAD, 'center'); else bar(x0 + 106, y + rh / 2 - 2, 23, 4, c.tyre, tyreCol(c.tyre));
      if (c.manage) txt('🍃', x0 + 127, ty - 5, F(7), '#fff'); // (saving its tyres)
      txt('•'.repeat(Math.min(4, c.stops)), x0 + 134, ty, F(13), INFO);
    } else if (rx && rx.jk) rxTowerTag(c, x0 + 118, ty); // (rallycross: the joker, done or still to do)
    const inPit = !c.done && (c.inPit || c.service), gt = inPit ? 'PIT' : gapText(c, order[0]);
    txt(gt, x0 + w - 10, ty, F(12, inPit), inPit ? INFO : c.out ? BAD : '#bbb', 'right');
    if (penOf(c) && !c.out) { ctx.font = F(12, inPit); txt(`+${penOf(c)}s`, x0 + w - 14 - ctx.measureText(gt).width, ty, F(10, true), '#ff9f43', 'right'); } // (a penalty still to be added)
    if (watching()) hit(x0 + 4, y, w - 8, rh, () => { specTarget = c; if (specCam !== 'tv') specCam = 'follow'; });
  });
  txt(towerFull ? 'Tab: compact' : 'Tab: full order', x0 + w / 2, y0 + h - 5, F(10), '#6d7580', 'center');
  return y0 + h;
}

// Live delta: how far up (−) or down (+) you are on your best lap, at this point of the lap
function lapDelta() { const b = car && car.bestSplit && car.bestSplit[car.idx]; return b == null ? null : (car.lapStep - b) / 60; }
function gapLine(o, me, ahead) { // interval to the car ahead / behind, e.g. "Viper  0.8s"
  if (!o) return null;
  const laps = Math.floor(Math.abs(o.maxS - me.maxS) / N);
  return `${dn(o.name)}  ${o.done ? 'finished' : laps >= 1 ? `${laps} lap${laps > 1 ? 's' : ''}` : Math.abs((ahead ? me.gap - o.gap : o.gap - me.gap)).toFixed(1) + 's'}`;
}
function drawTimes() { // top left when driving: lap, position, lap time and delta, last/best, and the cars either side
  const race = mode === 'race', quali = mode === 'quali', h = race ? 178 : 128, R = 12 + TIMES_W - 12; // (R: the right-hand margin)
  panel(12, 12, TIMES_W, h);
  const ps = race ? (classesOn() ? `P${clsPos(car, standings())} ${CLS_N[car.cls | 0]}` : `P${position(car)}`) : '', lab = race ? lapLabel(lapTimes.length + 1) : `LAP ${lapTimes.length + 1}`;
  ctx.font = F(20, true); const room = TIMES_W - 24 - (race ? ctx.measureText(ps).width + 34 : 0); let fs = endur ? 17 : 20; ctx.font = F(fs, true);
  while (fs > 11 && ctx.measureText(lab).width > room) ctx.font = F(--fs, true); // (a long label: smaller, clear of the position)
  txt(lab, 24, 42, F(fs, true), '#fff');
  if (race) {
    const p = position(car), pf = car.posFlash && step < car.posFlash.until ? car.posFlash.d : 0;
    txt(ps, R - 24, 42, F(20, true), ACC, 'right'); txt(`/${elim ? cars.filter(c => !c.out).length : cars.length}`, R, 42, F(11), DIM, 'right'); // (elimination: out of those still in)
    ctx.font = F(20, true); if (pf) txt(pf > 0 ? `▲${pf}` : `▼${-pf}`, R - 28 - ctx.measureText(ps).width, 40, F(13, true), pf > 0 ? GOOD : BAD, 'right');
    if (season) txt(`ROUND ${season.round + 1}/${season.tracks.length}`, R, 24, F(9, true), INFO, 'right');
  } else if (inPractice()) { const left = Math.max(0, PRAC_MIN[opts.practice | 0] * 60 - Math.max(0, step - GO) / 60); txt(`PRACTICE · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left`, R, 40, F(10, true), INFO, 'right'); }
  else txt(quali ? (car.outLap ? `${weekend.ko ? 'Q' + (weekend.ko.s + 1) + ' · ' : ''}OUT LAP` : `${weekend.ko ? 'Q' + (weekend.ko.s + 1) + ' · LAP' : 'QUALIFYING'} ${Math.min(lapTimes.length + 1, qualiLaps())}/${qualiLaps()}`) : 'TIME TRIAL', R, 40, F(10, true), INFO, 'right');
  txt('TIME', 24, 69, F(9, true), DIM); txt(finished ? '—' : fmt(car.lapStep / 60), 56, 69, F(17, true), '#fff');
  const dl = lapDelta();
  if (dl !== null && !finished && opts.hudDelta !== 0) txt(`${dl < 0 ? '−' : '+'}${Math.abs(dl).toFixed(2)}`, R, 69, F(16, true), dl < 0 ? GOOD : BAD, 'right');
  if (opts.hudSectors !== 0) drawSectors(car, 20, 78, TIMES_W - 16); // this lap's sectors as you complete them (last lap's, dimmed, until then)
  const best = bestValid();
  txt('LAST', 22, 120, F(9, true), DIM); txt(fmt(lapTimes[lapTimes.length - 1]), 46, 120, F(13), lapDel[lapTimes.length - 1] ? BAD : '#fff');
  txt('BEST', 85, 120, F(9, true), DIM); txt(fmt(best), 110, 120, F(13), '#b98cff');
  txt('REC', 150, 120, F(9, true), DIM); txt(fmt(topLaps[0]), R, 120, F(13), ACC, 'right');
  if (race) { // the cars either side of you
    const order = standings(), i = order.indexOf(car), a = gapLine(order[i - 1], car, true), b = gapLine(order[i + 1], car, false);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(20, 132, TIMES_W - 16, 1);
    txt('▲', 24, 152, F(11, true), BAD); txt(a || 'leading', 40, 152, F(12), a ? '#e6e9ee' : ACC);
    txt('▼', 24, 171, F(11, true), GOOD); txt(b || 'last', 40, 171, F(12), '#e6e9ee');
  }
  return h;
}
const SEC_K = { p: 0, g: 1, y: 2 }; // F1 timing colours: purple, green, yellow (see CB_PAL)
function drawSectors(c, x, y, w) { // S1 S2 S3 boxes
  const bw = (w - 8) / 3;
  for (let k = 0; k < 3; k++) {
    const now = c.secT[k] != null, t = now ? c.secT[k] : c.prevT[k], col = now ? c.secCol[k] : c.prevCol[k], bx = x + k * (bw + 4);
    ctx.globalAlpha = now ? 1 : .35;
    ctx.fillStyle = t != null && col ? PAL.sec[SEC_K[col]] : 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.roundRect(bx, y, bw, 22, 5); ctx.fill();
    ctx.globalAlpha = 1;
    const ink = now && t != null && col ? PAL.ink[SEC_K[col]] : '#fff'; // (dark on a light box)
    txt(`S${k + 1}`, bx + 7, y + 15, F(10, true), now ? (ink === '#fff' ? 'rgba(255,255,255,.85)' : ink) : DIM);
    txt(t != null ? t.toFixed(2) : c.sec === k ? '···' : '', bx + bw - 7, y + 16, F(13, true), now ? ink : '#aab', 'right');
  }
}
function drawSpeedo(hc) { // bottom right: rev lights, gear, speed, tyres, damage, surface
  const w = 240, h = 104, x = touchDriving() ? VW / 2 - w / 2 : VW - w - 12, y = VH - h - 12; // (touch controls: in the middle, clear of the pedals)
  if (hc === car && (opts.aidLights ?? 1) && ((opts.tc ?? 2) || (opts.abs ?? 1) || opts.autoBrake)) { // (the aids stepping in: their lights flash)
    const lit = t => t != null && step - t < 8, L2 = [['TC', car.tcOn, (opts.tc ?? 2) > 0], ['ABS', car.absOn, (opts.abs ?? 1) === 1], ['AUTO-BRAKE', car.abOn, !!opts.autoBrake]].filter(a => a[2]);
    let ax = x + 12; for (const [n, t] of L2) { ctx.font = F(10, true); const tw = ctx.measureText(n).width + 12, on = lit(t) && step % 8 < 5; ctx.fillStyle = on ? '#ffb03c' : 'rgba(10,12,18,.6)'; ctx.beginPath(); ctx.roundRect(ax, y - (P2P_K() && racing() ? 56 : 26), tw, 18, 9); ctx.fill(); txt(n, ax + tw / 2, y - (P2P_K() && racing() ? 43 : 13), F(10, true), on ? '#1a1a1a' : '#6d7580', 'center'); ax += tw + 6; }
  }
  if (P2P_K() && racing() && hc && !hc.out) { const left = p2pLeft(hc) / P2P_TOTAL(), on = hc.p2pOn; panel(x, y - 30, w, 24, 8); txt(`⚡ PUSH TO PASS${hc === car ? ` (${keyName(keyOf('boost'))})` : ''}`, x + 10, y - 13, F(10.5, true), on ? '#8cf' : DIM); bar(x + 128, y - 21, 74, 6, left, on ? '#5ac8ff' : '#3a7ca8'); txt(`${Math.ceil(p2pLeft(hc) / 60)}s`, x + w - 8, y - 13, F(11, true), on ? '#fff' : '#c8ced6', 'right'); }
  panel(x, y, w, h);
  const gb = gearbox(hc), g = gb.g, lit = Math.round(gb.s * 14), limiter = gb.s > .96 && step % 8 < 4;
  for (let k = 0; k < 14; k++) { // rev lights (they fill as the revs rise through each gear; flashing on the limiter)
    ctx.fillStyle = limiter ? '#4aa3ff' : k < lit ? (k < 8 ? '#3ddc6a' : k < 11 ? ACC : '#ff4a3a') : 'rgba(255,255,255,.1)';
    ctx.beginPath(); ctx.roundRect(x + 14 + k * 15.5, y + 12, 12, 6, 2); ctx.fill();
  }
  shownSpd += (Math.abs(hc.f) * 22 - shownSpd) * .1; // eased, so the digits don't flicker with every bump
  txt(hc.f < -.3 ? 'R' : Math.abs(hc.f) < .4 ? 'N' : String(g + 1), x + 34, y + 64, F(38, true), '#fff', 'center');
  txt('GEAR', x + 34, y + 80, F(9, true), DIM, 'center');
  txt(Math.round(shownSpd * (opts.mph ? .6214 : 1)), x + 172, y + 64, F(40, true), '#fff', 'right'); txt(opts.mph ? 'mph' : 'km/h', x + 178, y + 64, F(13), '#aab');
  hit(x, y, w, h, () => { opts.mph = opts.mph ? 0 : 1; saveOpts(); }); // (click: km/h / mph)
  if (emOn() && hc && !hc.out) { const m = emOf(hc), el = hc.engL ?? 1; txt(EM_N[m], x + 76, y + 40, F(10, true), m === 2 ? '#ff9f43' : m === 0 ? '#9fe0a0' : DIM, 'center'); if ((opts.engWear ?? 1) && (hc === car || el < .9)) bar(x + 60, y + 46, 32, 4, el, el < .3 ? BAD : el < .6 ? PAL.warm : GOOD); } // (the engine mode, and what's left of the engine)
  const liftK = hc === car && !finished && (opts.liftCue ?? 1) && (opts.liftCue === 2 || emOf(car) === 0 || car.fuelTgt) && liftNow(car);
  const fuelD = hc === car && endur && car.fuelTgt && lapTimes.length ? (car.fuelLap0 - car.fuel) - car.fuelTgt * clamp(car.lapStep / (lapTimes[lapTimes.length - 1] * 60), 0, 1.2) : null; // (this lap's fuel so far, against the target)
  if ((hc.aquaAt ?? -1e9) > step - 40 && !finished) txt('💧 AQUAPLANING', x + w - 12, y + 36, F(10, true), '#9fd4ff', 'right');
  else if (liftK) txt('⤓ LIFT', x + w - 12, y + 36, F(11, true), '#9fe0a0', 'right');
  else if (fuelD != null) txt(`FUEL ${fuelD > 0 ? '+' : '−'}${Math.abs(fuelD * 100).toFixed(1)}`, x + w - 12, y + 36, F(10, true), fuelD > 0 ? PAL.warm : GOOD, 'right');
  else if (hc.tow > .3 && !finished) txt((opts.slip ?? 2) === 2 && hc.trainN >= 3 ? `SLIPSTREAM · TRAIN ×${hc.trainN}` : 'SLIPSTREAM', x + w - 12, y + 36, F(10, true), '#8cf', 'right');
  else if ((hc.dirty || 0) > .25 && !finished) txt('MARBLES', x + w - 12, y + 36, F(10, true), '#ffb03c', 'right');
  else if (opts.hudGrad !== 0 && EK() && grade.length && hc.idx != null) { const g = grade[hc.idx], cr = crest[hc.idx] * (hc.f * 6.1) ** 2 / 9.81; if (opts.elevCrest !== 0 && cr < -.35 && hc.f > 6) txt('CREST', x + w - 12, y + 36, F(10, true), '#ffb03c', 'right'); else if (Math.abs(g) > .025) txt(`${g > 0 ? '▲' : '▼'} ${Math.round(Math.abs(g) * 100)}%`, x + w - 12, y + 36, F(10, true), g > 0 ? '#9fd4ff' : '#ffcf7a', 'right'); }
  let bx = x + 16; const by = y + 96;
  if (wearOn() || cmpOn()) { // your tyres: the compound (its colour and letter), how worn, how hot
    const k = cmpOf(hc); ctx.strokeStyle = cmpOn() ? k.col : tyreCol(hc.tyre); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(bx + 6, by - 4, 6.5, 0, 7); ctx.stroke();
    if (cmpOn()) txt(k.s, bx + 6, by - .5, F(9, true), '#fff', 'center');
    if (wearOn()) { txt(`${Math.round(hc.tyre * 100)}%`, bx + 17, by, F(12, true), tyreCol(hc.tyre)); bx += 52; } else bx += 20;
  }
  if ((opts.brakeFade ?? 1) !== 0 && hc.bt != null && hc.bt > 400) { const t = hc.bt; txt(`◉${Math.round(t)}°`, bx, by, F(11.5, true), t > 800 ? BAD : t > 650 ? PAL.warm : '#dfe6ee'); bx += 46; } // (the brakes: orange as they near fading, red when they do)
  if (opts.tyreTemp !== 0 && hc.tt != null) { const k = cmpOf(hc), t = hc.tt; if (hc.weaveT > step - 20) txt('🔥', bx + 27, by + 3, F(9), '#fff'); txt(`${Math.round(t)}°`, bx, by, F(12, true), t < k.lo - 8 ? PAL.cold[0] : t < k.lo ? PAL.cold[1] : t > k.hi + 8 ? BAD : t > k.hi ? PAL.warm : GOOD); if (pressOn() && hc.p0 != null && Math.abs(pressOf(hc) - P_BEST) > .8) txt(pressOf(hc) > P_BEST ? '▲' : '▼', bx + 30, by - 8, F(8, true), PAL.warm); bx += 34; } // (▲▼: the pressures out of the window) // (blue: cold · green: in the window · red: overheating)
  if (endur) { const fl = hc.fuel ?? 1; txt(`⛽ ${Math.round(fl * 100)}%`, bx, by, F(12, true), hc.dry || fl < 1.7 / fuelLaps() ? BAD : '#fff'); bx += 58; } // (fuel)
  if (racing() && opts.damage && hc.dmg > .02) {
    if (cornerOn() && hc.dmgC) { // (a little car: each corner coloured by its damage; a broken wheel flashes)
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(bx + 2, by - 13, 9, 15, 3); ctx.stroke();
      hc.dmgC.forEach((d, k) => { const lim = hc.limp === k; ctx.fillStyle = lim ? (step % 16 < 8 ? BAD : '#511') : d < .05 ? 'rgba(255,255,255,.25)' : d < .3 ? PAL.warm : BAD; ctx.fillRect(bx + (k % 2 ? 9 : 0), by - (k < 2 ? 14 : 3), 4, 5); });
      txt(`${Math.round(hc.dmg * 100)}%`, bx + 17, by, F(12, true), hc.dmg > .3 ? BAD : '#fa3'); bx += 52;
    } else { txt(`🔧 ${Math.round(hc.dmg * 100)}%`, bx, by, F(12, true), hc.dmg > .3 ? BAD : '#fa3'); bx += 60; }
  }
  const wl = wetAt(hc); txt(`${wl > .6 ? '💧 Wet · ' : wl > .1 ? '💧 Damp · ' : ''}${T.names[hc.s] || 'Wall'}`, x + w - 12, by, F(12), ['#ccc', '#f66', '#7d7', '#dc9'][hc.s] || '#f44', 'right');
}
const CARD_H = 178, cardTop = () => VH - 116 - 8 - CARD_H;
function drawCard(c) { // spectating: who you're watching (above the speedo)
  const w = 240, h = CARD_H, x = VW - w - 12, y = cardTop(), order = standings(), pos = order.indexOf(c) + 1;
  panel(x, y, w, h);
  ctx.fillStyle = c.col; ctx.beginPath(); ctx.roundRect(x + 8, y + 12, 5, h - 24, 2); ctx.fill();
  txt(dn(c.name), x + 22, y + 30, F(19, true), '#fff');
  txt(c.out ? 'OUT' : c.done ? '🏁' : `P${pos}`, x + w - 14, y + 30, F(19, true), c.out ? BAD : ACC, 'right');
  const pe = c.cfg && c.cfg.pe; // what kind of driver they are, and who they've got it in for
  txt(pe ? `#${numOf(c.name)} · ${pe.ic || ''} ${pe.n.toUpperCase()}` : c === car ? `#${opts.num}` : '', x + 22, y + 47, F(11, true), INFO);
  if (c.mad && !c.out) txt(`😠 ${dn(c.mad)}`, x + w - 14, y + 47, F(12, true), '#ff7a5a', 'right');
  const status = c.out ? (c.elim ? `Eliminated after lap ${c.elim}` : c.fire ? 'Wrecked' : 'Engine failure') : c.fail ? 'Engine failing!' : c.service || c.inPit ? 'In the pits'
    : c.mis ? { lock: 'Locked up!', spin: 'Spinning!', crash: 'Out of control!' }[c.mis.t] : c.attack > 0 ? 'Attacking!' : gapText(c, order[0]) || 'Leading';
  txt(status, x + 22, y + 66, F(13), c.out || c.fail || c.mis ? BAD : '#aab');
  const row = (k, label, val) => { txt(label, x + 22, y + 90 + k * 18, F(11, true), DIM); txt(val, x + 110, y + 90 + k * 18, F(13), '#e6e9ee'); };
  row(0, 'BEST LAP', fmt(c.best));
  row(1, 'PIT STOPS', wearOn() ? `${c.stops} · tyres ${Math.round(c.tyre * 100)}%` : String(c.stops));
  if (c.cfg && c.cfg.agg !== undefined) { // this race's aggression and mistake rate
    txt('AGGRESSION', x + 22, y + 126, F(10, true), DIM); bar(x + 110, y + 120, 110, 6, c.cfg.agg, '#ff8a3a');
    txt('MISTAKES', x + 22, y + 140, F(10, true), DIM); bar(x + 110, y + 134, 110, 6, Math.min(1, c.cfg.err / 1.75 * ERRS[opts.errs].m / 2 + (ERRS[opts.errs].m ? .1 : 0)), '#ff5a8a');
  } else row(2, 'DAMAGE', `${Math.round(c.dmg * 100)}%`);
  if (opts.hudSectors !== 0) drawSectors(c, x + 20, y + 148, w - 34); // their sectors this lap
}
let mmLeft = 0; // (where the minimap starts, so the notices can centre in the space left of it)
