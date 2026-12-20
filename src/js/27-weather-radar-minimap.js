// ---- Weather radar (the minimap): the scheduled rain shows up as a radar cloud drifting in on the wind, timed to reach
// the circuit as the shower starts; it sits over the track while it rains, and drifts away as the rain stops.
let radar = null;
function rainEta() { // seconds until the next change in the weather (rain starting or stopping), or null
  if (!wxPlan.length || step <= GO || !cars.length) return null;
  const lead = standings()[0], done = (lead.laps + (lead.cp[2] ? .75 : lead.cp[1] ? .5 : lead.cp[0] ? .25 : 0)) / LAPS, t = (step - GO) / 60;
  const lapT = lead.laps ? t / (lead.laps + .01) : (weekend.ref || 20);
  return Math.max(0, (wxPlan[0] - done) * LAPS * lapT);
}
function radarTick() {
  if (!racing() && mode !== 'spectate') { radar = null; return; }
  if (opts.wx !== WX_RANDOM && opts.weather !== 1) { radar = null; return; }
  if (showers()) { if (!shower) { radar = null; return; } const eta = rainEta(); radar = { x: shower.x, y: shower.y, r: shower.r * .75, k: 1, eta: !rainOn && eta != null && eta < 90 ? eta : null }; return; } // (showers: the cell itself)
  const cx = W / 2, cy = H / 2, R = Math.max(W, H) * .5, dx = Math.cos(windA), dy = Math.sin(windA), eta = rainEta(), sp = 2.2;
  if (!radar) radar = { x: cx - dx * R * 3, y: cy - dy * R * 3, r: R, k: 0 };
  let tx, ty;
  if (rainOn) { const away = eta != null && eta < 60 ? R * 1.8 * (1 - eta / 60) : 0; tx = cx + dx * away; ty = cy + dy * away; }   // (raining: over the track, moving off as it stops)
  else if (eta != null && eta < 90) { const d = R * (.3 + 1.5 * eta / 90); tx = cx - dx * d; ty = cy - dy * d; } // (on its way: arriving as the rain starts)
  else { tx = radar.x + dx * sp; ty = radar.y + dy * sp; }                                                                     // (gone: drifting on)
  radar.x += (tx - radar.x) * .05; radar.y += (ty - radar.y) * .05; radar.k = Math.min(1, radar.k + .01);
  radar.eta = !rainOn && eta != null && eta < 90 ? eta : null;
}
function drawRadar(mx, my, mw, mh, S) {
  if (!radar) return;
  ctx.save(); ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  const t = performance.now() / 4000;
  for (let k = 0; k < 6; k++) { // the cloud: a few lumpy blobs, green at the edges, yellow in the heavy middle
    const ox = Math.cos(k * 1.7 + t) * radar.r * .28, oy = Math.sin(k * 2.3 + t * 1.3) * radar.r * .22, r = radar.r * (.45 + (k % 3) * .12);
    const x = mx + (radar.x + ox) * S, y = my + (radar.y + oy) * S, g = ctx.createRadialGradient(x, y, 0, x, y, r * S);
    g.addColorStop(0, 'rgba(240,210,60,.34)'); g.addColorStop(.35, 'rgba(70,200,90,.3)'); g.addColorStop(1, 'rgba(70,200,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * S, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (radar.eta != null) txt(`🌧 Rain in ${Math.max(1, Math.round(radar.eta))}s`, mx + mw / 2, my + mh - 4, F(11, true), '#9fe', 'center');
}
// ---- Onboard mini-view (Options > HUD > Onboard): a small picture-in-picture camera on the car you're fighting with (the
// closest one within 1.5 seconds, ahead or behind; or always the one ahead, or the one behind), riding along just behind it
// and turned with it. It holds a car for a few seconds before it switches, and hides when nobody is close.
defOpts('opts', 'HUD', 'Onboard', [
  { id: 'pip', label: 'Onboard mini-view', vals: ['Off', 'The closest rival', 'The car ahead', 'The car behind'], def: 1, desc: 'A small onboard camera on the car you are fighting with, while it is within 1.5 seconds of you (watching a race: of the car you follow).' },
  { id: 'pipSize', label: 'Mini-view size', vals: ['Small', 'Medium', 'Large'], def: 1, en: () => (opts.pip ?? 1) > 0 },
  { id: 'pipPos', label: 'Mini-view position', vals: ['Right, under the map', 'Left, above the ticker'], def: 0, en: () => (opts.pip ?? 1) > 0 },
]);
let pip = null, mmBottom = 0; // (pip: { c: the car on the onboard camera, me, until }; mmBottom: the bottom of the minimap)
const PIP_SIZES = [[190, 118], [240, 150], [300, 186]], PIP_GAP = 1.5;
function pipTarget() {
  const k = opts.pip ?? 1, spec = watching(), me = spec ? (specCam === 'free' || specCam === 'overview' ? null : specTarget) : car;
  if (!k || !me || me.out || me.done || !racing() || step < GO + 90 || finished || (sc && !sc.gone) || photo) { pip = null; return null; }
  if (pip && pip.me === me && !pip.c.out && !pip.c.done && !pip.c.gone && step < pip.until) return pip.c;
  const order = standings().filter(c => !c.out && !c.gone && !c.done), i = order.indexOf(me); if (i < 0) return null;
  const a = order[i - 1], b = order[i + 1], ga = a ? me.gap - a.gap : Infinity, gb = b ? b.gap - me.gap : Infinity;
  const c = k === 2 ? (ga < PIP_GAP ? a : null) : k === 3 ? (gb < PIP_GAP ? b : null) : ga <= gb ? (ga < PIP_GAP ? a : null) : (gb < PIP_GAP ? b : null);
  pip = c ? { c, me, until: step + 60 * 4 } : null;
  return c;
}
function drawPip() {
  pipRect = null; const c = pipTarget(); if (!c) return;
  const [w, h] = PIP_SIZES[opts.pipSize ?? 1];
  let left = (opts.pipPos | 0) === 1, x = VW - w - 20, y = Math.max(20, mmBottom + 12);
  if (!left && y + h > VH - 200) left = true; // (no room above the speedometer: the other side)
  if (left) { x = 12; y = VH - 118 - h - (touchDriving() ? 120 : 0); }
  pipRect = { x, y, w, h };
  const z = 1.5, th = -c.a - Math.PI / 2, ca = Math.cos(th) * z, sa = Math.sin(th) * z;
  const lx = c.x + Math.cos(c.a) * 30, ly = c.y + Math.sin(c.a) * 30, cx = x + w / 2, cy = y + h / 2 + 8; // (looking a little ahead of it)
  ctx.save(); setT(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = T.pal.out; ctx.fillRect(x, y, w, h);
  setT(ca, sa, -sa, ca, cx - (ca * lx - sa * ly), cy - (sa * lx + ca * ly));
  const r = Math.hypot(w, h) / 2 / z + 10, x0 = Math.max(0, lx - r), y0 = Math.max(0, ly - r), w0 = Math.min(W - x0, 2 * r), h0 = Math.min(H - y0, 2 * r);
  if (w0 > 0 && h0 > 0) { ctx.drawImage(tc, x0, y0, w0, h0, x0, y0, w0, h0); drawWet(x0, y0, w0, h0); ctx.drawImage(skc, x0, y0, w0, h0, x0, y0, w0, h0); }
  for (const o of cars) if (!o.gone && Math.abs(o.x - lx) < r + 30 && Math.abs(o.y - ly) < r + 30) drawCar(o.x, o.y, o.a, o.steer, o.out ? '#2a2522' : o.col, o.brake, o.out ? { pat: 4 } : o.liv, o.dmg, o.out ? undefined : carLook(o));
  if (sc && !sc.gone && Math.hypot(sc.x - lx, sc.y - ly) < r + 30) drawRoadCar(sc.x, sc.y, sc.a, '#d9dde2', 'sc');
  setT(1, 0, 0, 1, 0, 0);
  if (wet > .3) { ctx.fillStyle = `rgba(150,170,190,${.12 * wet})`; ctx.fillRect(x, y, w, h); } // (the spray)
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x, y, w, 22);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
  const me = pip.me, d = me.gap - c.gap, pos = standings().indexOf(c) + 1;
  txt(`📺 P${pos} ${dn(c.name)}`, x + 10, y + 16, F(11.5, true), '#fff');
  txt(d > 0 ? `▲ ${d.toFixed(2)}s` : `▼ ${(-d).toFixed(2)}s`, x + w - 10, y + 16, F(11.5, true), d > 0 ? '#ffb347' : '#8fd18f', 'right'); // (▲ ahead of you, ▼ behind)
}
function drawMinimap(hc, gs, free, maxH = 999) { // top right; N or a click cycles its size. Numbers on the leaders and the cars round yours
  const mw = Math.min([180, 250, 330][opts.mm], maxH * mm.width / mm.height), k = mw / mm.width, mh = mm.height * k, mx = VW - mw - 20, my = 20, S = MS * k; // (no taller than maxH)
  mmLeft = mx - 8; mmBottom = my + mh + 8;
  panel(mx - 8, my - 8, mw + 16, mh + 16);
  ctx.drawImage(mm, mx, my, mw, mh);
  drawRadar(mx, my, mw, mh, MS * k);
  if (opts.hudTrackT !== 0 && opts.trackTemp !== 0 && (racing() || mode === 'trial' || mode === 'quali')) txt(`🌡 ${Math.round(trackT)}°`, mx + 2, my + mh - 3, F(10.5, true), trackT > 50 ? '#ff9a6a' : trackT < 20 ? '#9fd4ff' : '#dfe6ee');
  if ((opts.hudWind ?? 1) && windS > .02 && (racing() || mode === 'quali')) { // (the wind: which way, how hard; yellow in a gust)
    const w = windNow(), ax = mx + 64, ay = my + mh - 7, ca = Math.cos(windA), sa = Math.sin(windA), L = 7, col = windGust > .5 ? '#ffd27a' : '#dfe6ee';
    ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax - ca * L, ay - sa * L); ctx.lineTo(ax + ca * (L - 2), ay + sa * (L - 2)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax + ca * (L + 2), ay + sa * (L + 2)); ctx.lineTo(ax + ca * (L - 4) - sa * 4, ay + sa * (L - 4) + ca * 4); ctx.lineTo(ax + ca * (L - 4) + sa * 4, ay + sa * (L - 4) - ca * 4); ctx.fill();
    txt('💨 ' + windTxt(w), ax + 12, ay + 4, F(10.5, true), col);
  }
  const dot = (x, y, c, r = 4) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(mx + x * S, my + y * S, r, 0, 7); ctx.fill(); };
  for (const o of gs || []) dot(o.g[0], o.g[1], o.name ? o.col : 'rgba(255,255,255,.6)'); // (the ghosts)
  if (step % 30 < 20) for (const z of yellows) dot(P[z.idx].x, P[z.idx].y, '#ffd400', 6); // flashing incident markers
  const order = standings(), hi = hc ? order.indexOf(hc) : -1;
  order.forEach((c, i) => {
    if (c.gone || c.elim || c === hc) return;
    const near = hi >= 0 && Math.abs(i - hi) <= 2;
    dot(c.x, c.y, c.out ? (step % 30 < 15 ? '#f60' : '#300') : c.col, near ? 5 : opts.mm ? 4 : 3);
    if (opts.mm && (near || i < 3) && !c.out) txt(i + 1, mx + c.x * S + 6, my + c.y * S - 5, F(10, true), '#fff');
  });
  if (sc && !sc.gone) dot(sc.x, sc.y, step % 20 < 10 ? '#ffa500' : '#fff', 5);
  if (pace && !pace.gone) dot(pace.x, pace.y, step % 20 < 10 ? '#ffa500' : '#fff', 5);
  if (free) { // what the free camera is looking at
    ctx.strokeStyle = ACC; ctx.lineWidth = 1.5;
    ctx.strokeRect(mx + (cam.x - VW / zm / 2) * S, my + (cam.y - VH / zm / 2) * S, VW / zm * S, VH / zm * S);
  } else if (hc && !hc.gone) { dot(hc.x, hc.y, '#fff', 7); dot(hc.x, hc.y, hc.col, 5); }
  hit(mx - 8, my - 8, mw + 16, mh + 16, () => opts.mm = (opts.mm + 1) % 3);
}
function drawNotices(spec, race, left) { // everything that needs saying, stacked in one place (top centre)
  const L = [];
  if (spec && specCam === 'tv' && caption && step > GO + 60) L.push([caption, 'rgba(10,12,18,.85)', ACC]);
  if (car && car.wrong && !finished && !car.out) L.push(['⟲  WRONG WAY', '#d8262b', '#fff']);
  if (car && car.jumped && step < GO + 150) L.push(['🚦 JUMP START — held for a second', '#b3261e', '#fff']);
  else if (car && car.react != null && step - car.reactShown < 200) {
    const r = car.react;
    L.push([`⏱ Reaction ${r.toFixed(2)}s${r < .25 ? ' — great start!' : r > .5 ? ' — slow away' : ''}`, 'rgba(10,12,18,.88)', r < .25 ? GOOD : r < .5 ? ACC : '#ff9f43']);
  }
  if (redFlag && !finished) L.push([redFlag.phase === 'slow' ? '🟥 RED FLAG — the race is stopped: slowly back to the grid' : `🟥 SESSION SUSPENDED — the restart in ${Math.max(1, Math.ceil((redFlag.heldAt + 300 - step) / 60))}`, step % 40 < 30 ? '#d8262b' : '#a81c20', '#fff']);
  if (fcy && !finished && !(car && car.out && !spec)) L.push([fcy.ending ? `FULL COURSE YELLOW ENDING — green in ${Math.max(1, Math.ceil((fcy.ending - step) / 60))}` : `FULL COURSE YELLOW — ${spdTxt(fcyV())} limit · no overtaking`, step % 40 < 30 ? '#f2c230' : '#d9a800', '#000']);
  if (sc && !finished && !(car && car.out && !spec)) {
    const msg = sc.gone ? 'SAFETY CAR IN — green flag at the line' : sc.pitting ? 'SAFETY CAR IN THIS LAP'
      : sc.unlap ? (car && mayUnlap(car) ? 'YOU ARE LAPPED — overtake the safety car to unlap' : 'SAFETY CAR — lapped cars overtaking')
      : 'SAFETY CAR — no overtaking';
    L.push([msg, step % 40 < 30 ? '#ffa500' : '#e89400', '#000']);
  }
  if (car && car.tlNote && step < car.tlNote.until && !finished) L.push([car.tlNote.t, car.tlNote.bg, '#fff']); // (track limits, penalties)
  if (car && car.giveBack && !finished && !car.out) L.push([`↩ GIVE THE PLACE BACK to ${car.giveBack.to.name} — gained off the track (${Math.max(0, Math.ceil((car.giveBack.until - step) / 60))}s)`, step % 50 < 36 ? '#8a6d00' : '#6b5500', '#fff']);
  if (car && car.owe && !finished && !car.out && !(car.tlNote && step < car.tlNote.until)) L.push([`⚖ ${car.owe.kind === 'dt' ? 'DRIVE-THROUGH' : 'STOP-GO'} — serve it in the pits · ${Math.max(0, car.owe.by - car.laps)} lap${car.owe.by - car.laps === 1 ? '' : 's'} left`, step % 60 < 44 ? '#c0392b' : '#8e2a20', '#fff']);
  if (car && opts.limiter === 1 && !finished && !car.out && (car.auto || car.inPit || pit.approach.has(car.idx))) L.push([car.limiter ? '🚦 PIT LIMITER ON' : `🚦 PIT LIMITER — press ${keyName(keyOf('limiter') || 'l')} before the line!`, car.limiter ? '#1f7a3a' : '#b3261e', '#fff']);
  if (car && !finished && !car.out) {
    if (car.yellow) L.push(['YELLOW FLAG — incident ahead, slow down', '#ffd400', '#000']);
    else if (car.blue) L.push(['BLUE FLAG — let the leaders through', '#2266ff', '#fff']);
    if (race && LAPS > 1 && lapTimes.length === LAPS - 1 && car.lapStep < 180) L.push(['🏁  FINAL LAP', '#fff', '#000']);
    if (car.service) L.push(['PIT STOP — new tyres going on', 'rgba(10,12,18,.88)', INFO, 1 - car.service / car.serviceMax]);
    else if (car.auto || car.inPit) L.push([`PIT LANE · ${spdTxt(pit.limit)} limit · autopilot ${car.served ? 'to the exit' : 'to your box'}${!car.served && cmpOn() ? ` · tyres: ${car.nextCmp == null ? 'auto' : CMP[car.nextCmp].n} (${keyName(keyOf('tyres') || 't')})` : ''}`, 'rgba(10,12,18,.88)', ACC]);
    else if (car.punct) L.push(['💥 PUNCTURE — get back to the pits', step % 40 < 28 ? '#b3261e' : '#7d1a14', '#fff']);
    else if (wearOn() && car.tyre < .3 && step % 60 < 40) L.push(['BOX BOX — tyres are gone, pit this lap', '#b3261e', '#fff']);
  }
  if (elim && step > GO && !finished) { // elimination: how many go at the end of this lap, and whether you're one of them
    const alive = cars.filter(c => !c.out).length, kp = elimKeep(elim.next);
    if (car && !car.out && car.danger) L.push([`⚠ DROP ZONE — only the top ${kp} survive lap ${elim.next}`, step % 30 < 20 ? '#d8262b' : '#9e1b1f', '#fff']);
    else if (alive > kp) L.push([`❌ ${alive - kp} out at the end of lap ${elim.next}`, 'rgba(10,12,18,.85)', '#ff8a8a']);
  }
  if (racing() && step < GO + 60 && weekend.phase !== 'gp')
    L.push([weekend.phase === 'sprint' ? '🔄 SPRINT — the top 8 start in reverse' : "❌ ELIMINATION — don't be last across the line", 'rgba(10,12,18,.88)', ACC]);
  if (flashT > 0 && !finished) L.push([flash, 'rgba(10,12,18,.88)', '#fff']);
  const cx = (left + mmLeft) / 2; let y = step < GO + 70 ? 128 : 14;
  for (const [t, bg, fg, prog] of L) {
    const w = pill(t, cx, y, bg, fg, 16);
    if (prog != null) bar(cx - w / 2 + 16, y + 25, w - 32, 3, prog, INFO);
    y += 36;
  }
  if (mode === 'quali' && !finished) {
    const ko = weekend.ko, what = !ko ? 'Best lap sets your grid slot' : ko.s < 2 ? `Q${ko.s + 1}: the top ${ko.cut[ko.s]} go through` : 'Q3: the fight for pole';
    txt(`${what} · Enter ends the session`, VW / 2, VH - 16, F(14, true), INFO, 'center');
  }
}
// ---- TV graphics (Options > HUD): before a standing start, an intro card (the round, the track, the laps, the weather)
// and the starting grid read out, the camera running down it (Enter skips); during the race, the interval between two
// cars fighting, and pop-ups for a fastest lap and a pit stop.
const COUNTRY = { 'Monte Carlo': 'Monaco', 'Jeddah Corniche': 'Saudi Arabia', Suzuka: 'Japan', Bahrain: 'Bahrain', 'Spa-Francorchamps': 'Belgium', Monza: 'Italy',
  Silverstone: 'Great Britain', 'Nürburgring': 'Germany', 'Brands Hatch': 'Great Britain', Bathurst: 'Australia', 'Marina Nights': 'The Marina',
  'Bahrain Outer': 'Bahrain', 'Bahrain Endurance': 'Bahrain', 'Brands Hatch Indy': 'Great Britain', 'Silverstone National': 'Great Britain', 'Silverstone International': 'Great Britain' };
let introT = 0, tvPop = null, lightsAt = 0; // (lightsAt: when the start lights begin: the start, or a red-flag restart) // (introT: the intro's length, frames; tvPop: { t, col, until })
const INTRO = 480;
const introOn = () => introT > 0 && step < introT;
function introCar() { // the car the camera shows during the grid rundown (the front of the grid, then you)
  if (!introOn()) return null;
  const k = Math.floor(step / 42); return k < Math.min(8, cars.length) ? cars[k] : car || cars[0];
}
function skipIntro() { const d = introT - step; if (d <= 0) return; introT -= d; GO -= d; for (const c of ais) { c.reactAt -= d; c.spreadAt -= d; } }
function drawIntro() {
  if (!introOn()) return;
  const k = Math.min(1, step / 30, (introT - step) / 30); ctx.globalAlpha = Math.max(0, k);
  const x = 24 - (1 - k) * 60, y = VH - 250, round = season ? `ROUND ${season.round + 1} OF ${season.tracks.length} · ` : '', wk = weekend.phase === 'sprint' ? 'SPRINT' : weekend.phase === 'race2' ? 'RACE 2 · REVERSE GRID' : weekend.two ? 'RACE 1' : elim ? 'ELIMINATION' : endur ? 'ENDURANCE' : 'GRAND PRIX';
  panel(x, y, 430, 120, 12); ctx.fillStyle = ACC; ctx.fillRect(x, y, 6, 120);
  txt(round + wk, x + 22, y + 26, F(12, true), INFO);
  ctx.font = F(26, true); txt(T.label.toUpperCase(), x + 22, y + 58, F(ctx.measureText(T.label.toUpperCase()).width > 390 ? 20 : 26, true), '#fff');
  txt(`${COUNTRY[T.name] ? COUNTRY[T.name] + ' · ' : ''}${distTxt(T.info.km)} · ${endur ? ENDUR_MIN[opts.endIdx ?? 2] + ' minutes' : LAPS + ' lap' + (LAPS > 1 ? 's' : '')} · ${cars.length} cars`, x + 22, y + 82, F(14), '#d6dbe0');
  txt(`${['☀ Sunny', '🌧 Rain', '🌙 Night', '🌇 Sunset', '🌅 Dawn', '🌫 Fog'][opts.weather]} · air ${Math.round(ambientT())}°C${cmpOn() && car ? ' · you start on ' + CMP[car.cmp].n.toLowerCase() + 's' : ''}`, x + 22, y + 104, F(13), '#aeb6c0');
  const gw = 250, gx = VW - gw - 24 + (1 - k) * 60, gy = 70, n = Math.min(cars.length, Math.floor(step / 42) + 1, 12); // the grid, a row at a time
  panel(gx, gy, gw, 44 + Math.min(cars.length, 12) * 22 + (cars.length > 12 ? 22 : 0), 12);
  txt('STARTING GRID', gx + 16, gy + 26, F(12, true), INFO);
  for (let i = 0; i < n; i++) { const c = cars[i], yy = gy + 50 + i * 22;
    ctx.fillStyle = c.col; ctx.fillRect(gx + 40, yy - 11, 4, 14); if (c.team >= 0 && c.team != null && weekend.teams) { ctx.fillStyle = teamCol(c.team); ctx.fillRect(gx + 36, yy - 10, 2, 12); }
    txt(String(i + 1), gx + 28, yy, F(13, true), DIM, 'right'); txt(dn(c.name), gx + 52, yy, F(14, c === car), c === car ? ACC : '#fff');
    if (c.team >= 0 && c.team != null && weekend.teams) txt(weekend.teams[c.team].n, gx + gw - 12, yy, F(10), DIM, 'right'); }
  if (cars.length > 12) { const me = cars.indexOf(car); txt(me >= 12 ? `… ${me + 1}. ${dn('You')}` : `… and ${cars.length - 12} more`, gx + 52, gy + 50 + 12 * 22, F(13, me >= 12), me >= 12 ? ACC : DIM); }
  txt('Enter: skip', gx + gw - 12, gy + 26, F(10), DIM, 'right');
  ctx.globalAlpha = 1;
}
function drawTvGfx(spec) { // the interval between two cars fighting; the pop-ups
  if (tvPop && step < tvPop.until) { const a = Math.min(1, (tvPop.until - step) / 20, (step - tvPop.at) / 12); ctx.globalAlpha = a; pill(tvPop.t, VW / 2, VH - 116, tvPop.col, '#fff', 15); ctx.globalAlpha = 1; }
  if (opts.tvBattle === 0 || !racing() || step < GO + 300 || finished) return;
  const c = spec ? specTarget : null; if (!c || c.out || c.done) return;
  const order = standings(), i = order.indexOf(c), a = order[i - 1]; if (!a || a.out || a.done) return;
  const gap = c.gap - a.gap; if (!(gap > 0 && gap < 1) || c.maxS - a.maxS < -N / 2) return;
  const t = `P${i}  ${dn(a.name).toUpperCase()}     ${gap.toFixed(2)}s     ${dn(c.name).toUpperCase()}  P${i + 1}`;
  ctx.font = F(14, true); const w = ctx.measureText(t).width + 50, x = VW / 2 - w / 2, y = VH - 150;
  panel(x, y, w, 28, 8); ctx.fillStyle = a.col; ctx.fillRect(x + 8, y + 7, 4, 14); ctx.fillStyle = c.col; ctx.fillRect(x + w - 12, y + 7, 4, 14);
  txt(t, VW / 2, y + 19, F(14, true), '#fff', 'center'); txt('INTERVAL', VW / 2, y - 4, F(9, true), INFO, 'center');
}
const tvShow = (t, col) => { if (opts.tvPops !== 0 && racing()) tvPop = { t, col, at: step, until: step + 180 }; };
defOpts('opts', 'HUD', 'TV graphics', [
  { id: 'tvIntro', label: 'Race intro and grid', vals: OFFON, def: 1, desc: 'Before a standing start: the round, the track and the weather, and the starting grid read out while the camera runs down it (Enter skips).' },
  { id: 'tvBattle', label: 'Battle intervals', vals: OFFON, def: 1, desc: 'When you are watching a car right behind another: the gap between them, TV style.' },
  { id: 'tvPops', label: 'Fastest lap and pit stop pop-ups', vals: OFFON, def: 1, desc: 'A banner for each new fastest lap, and the time of each pit stop by the car you are watching (or yours).' },
]);
// ---- Clutch starts (Rules > Starts > Launch): on the grid, hold the brake (the clutch: in) and the throttle together to
// rev the engine; keep the needle in the green band, and let go of the brake as the lights go out. Spot on: a flying
// start; too many revs: wheelspin; too few: it bogs down. Just the throttle after the lights, as before: an ordinary start.
defOpts('rules', 'Starts', 'Launch', [
  { id: 'clutch', label: 'Clutch start', vals: ['Off', 'On: brake + throttle on the grid'], def: 1,
    desc: 'Standing starts: hold the brake and the throttle together on the grid to rev (gamepad: LT + RT); keep the revs in the green band and let go of the brake as the lights go out. Perfect: a flying start. Too many revs: wheelspin. Too few: it bogs down. Or just the throttle after the lights, as before.' },
]);
const LB_LO = .56, LB_HI = .74, LB_SWEET = .65, LB_IDLE = .12;
const clutchOn = () => (opts.clutch ?? 1) === 1;
const clutchIn = () => !!(car && car.lch && car.lch.held && !car.launch); // (on the grid, the clutch in: the car doesn't move)
const launchK = c => c.launch && step < c.launch.until ? c.launch.k : 1;
function clutchTick() { // (from update, every step until you launch: the revs, and the moment you let the clutch out)
  if (!car || !clutchOn() || coDriving() || opts.autoGas === 1 || rollStart || car.launch || car.out || redFlag || mode !== 'race' || step < Math.max(lightsAt, introT)) return;
  const L = car.lch || (car.lch = { rev: LB_IDLE, held: false }), engaged = inp.dn > .5;
  if (engaged) { const tgt = LB_IDLE + .9 * inp.up; L.rev = clamp(L.rev + (tgt - L.rev) * (tgt > L.rev ? .045 : .06) + Math.sin(step * .37) * .004 * inp.up, 0, 1); }
  else L.rev += (LB_IDLE - L.rev) * .06;
  if (step < GO) { L.held = engaged; return; }
  if (!L.held) { car.launch = { k: 1, until: 0, q: 'none' }; return; } // (no clutch start: as usual)
  if (!engaged || step - GO > 240) launchFrom(car, L.rev); // (the clutch out: go!)
}
function launchFrom(c, r) {
  if (r < STALL_R && c === car) { stallCar(c); return; } // (the bottom of the meter: it stalls)
  const d = Math.abs(r - LB_SWEET), sw = rx && rx.lc ? .05 : .025; let k, q, t, bg; // (a rallycross car's launch control: a wider sweet spot)
  if (r >= LB_LO && r <= LB_HI) { k = d < sw ? 1.12 : 1.12 - (d - sw) * 1.2; q = d < sw ? 'perfect' : 'good'; t = d < sw ? (rx && rx.lc ? '🚀 LAUNCH CONTROL: PERFECT' : '🚀 PERFECT LAUNCH') : '👍 Good launch'; bg = d < sw ? '#1f7a3a' : '#2e5f8a'; }
  else if (r > LB_HI) { k = Math.max(.65, 1 - (r - LB_HI) * 1.6); q = 'spin'; t = '💨 WHEELSPIN — too many revs'; bg = '#8a4a1f'; }
  else { k = Math.max(.6, 1 - (LB_LO - r) * 1.5); q = 'bog'; t = '🐌 BOGGED DOWN — too few revs'; bg = '#8a4a1f'; }
  c.launch = { k, q, rev: r, until: step + 75, at: step };
  if (c === car) { c.tlNote = { t, bg, until: step + 150 }; if (q === 'perfect') beep(1320, .08); }
}
function launchFx(c) { // (wheelspin off the line: smoke from the rear tyres)
  if (!c.launch || c.launch.q !== 'spin' || step >= c.launch.until || Math.abs(c.f) < .2) return;
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  for (const s of [-1, 1]) if (Math.random() < .7) parts.push({ x: c.x - fx * 14 - fy * 8 * s, y: c.y - fy * 14 + fx * 8 * s, vx: -fx * rnd(.2, .8) + rnd(-.4, .4), vy: -fy * rnd(.2, .8) + rnd(-.4, .4), life: 40, max: 40, c: smokeOf(c, '225,225,225'), smoke: true });
}
function drawLaunch(cx, y) { // the rev meter under the start lights
  const L = car && car.lch; if (!clutchOn() || !L || car.launch) return;
  const w = 260, x = cx - w / 2;
  panel(x - 12, y - 6, w + 24, 50, 12);
  ctx.fillStyle = '#22262c'; ctx.fillRect(x, y + 4, w, 14);
  ctx.fillStyle = 'rgba(60,200,90,.55)'; ctx.fillRect(x + w * LB_LO, y + 4, w * (LB_HI - LB_LO), 14);
  { const sw = rx && rx.lc ? .05 : .025; ctx.fillStyle = 'rgba(120,255,140,.9)'; ctx.fillRect(x + w * (LB_SWEET - sw), y + 4, w * sw * 2, 14); } // (launch control: wider)
  ctx.fillStyle = 'rgba(230,60,50,.55)'; ctx.fillRect(x + w * .9, y + 4, w * .1, 14);
  const r = L.rev, inB = r >= LB_LO && r <= LB_HI;
  ctx.fillStyle = inB ? '#fff' : r > LB_HI ? '#ff8a5a' : '#9fb4c8'; ctx.fillRect(x + w * r - 2, y, 4, 22);
  txt(L.held ? (inB ? 'In the green: let go of the brake as the lights go out' : r > LB_HI ? 'Too many revs!' : 'More revs') : 'Hold BRAKE + THROTTLE to rev (clutch start)', cx, y + 36, F(11, true), L.held ? (inB ? GOOD : '#ffb347') : '#c8cdd4', 'center');
}
// ---- Anti-stall (Rules > Starts > Launch): let the clutch out with far too few revs and the engine stalls. With the
// anti-stall on it catches it (about a second lost); off, it dies: lift off the throttle and press it again to fire it up.
// The AI drivers have their bad starts too (now and then a bog, rarely a stall; rookies and hotheads most of all).
defOpts('rules', 'Starts', 'Launch', [
  { id: 'antiStall', label: 'Anti-stall', vals: ['Off: you can stall', 'On: it catches the engine'], def: 1, pre: { Realistic: 0 }, en: () => clutchOn(),
    desc: 'A clutch start with far too few revs (the bottom of the meter) stalls the engine. On: the anti-stall catches it, for about a second. Off: it dies; lift off the throttle and press it again to fire it back up.' },
  { id: 'aiBadStarts', label: 'AI bad starts', vals: ['Never', 'Now and then', 'Often'], def: 1, desc: 'At a standing start an AI driver can bog down off the line, or even stall (rookies and hotheads most of all, veterans hardly ever).' },
]);
const STALL_R = .3;
function stallCar(c) { // (your launch, with the revs at the bottom of the meter)
  const anti = (opts.antiStall ?? 1) === 1;
  c.launch = { k: 0, q: 'stall', until: Infinity, at: step }; c.stall = { anti, crank: anti ? step + 55 : null, lift: false };
  c.tlNote = { t: anti ? '⚠ STALL — the anti-stall catches it…' : '⚠ STALLED! Lift off, then press the throttle to restart', bg: '#b3261e', until: step + (anti ? 70 : 600) };
  beep(90, .25, 'sawtooth', .08); talk('youStall', {}, 2);
}
function stallTick() { // (stalled: back into life)
  const c = car, s = c && c.stall; if (!s) return;
  if (!s.anti && s.crank == null) { if (inp.up < .2) s.lift = true; else if (s.lift && inp.up > .5) { s.crank = step + 80; c.tlNote = { t: '🔑 Firing it back up…', bg: '#8a4a1f', until: step + 80 }; } return; }
  if (step >= s.crank) { c.stall = null; c.launch = { k: .7, q: 'bog', until: step + 60, at: step }; c.tlNote = { t: s.anti ? '↻ Anti-stall: going again' : '↻ Going again', bg: '#2e5f8a', until: step + 90 }; }
}
function aiStart(c) { // (a standing start: an AI driver's launch; now and then a bad one)
  c.launch = null; const k = opts.aiBadStarts ?? 1; if (!k || !c.cfg) return;
  const pe = c.cfg.pe && c.cfg.pe.n, m = (k === 2 ? 2.5 : 1) * ({ Rookie: 2.2, Hothead: 1.6, Veteran: .4 }[pe] ?? 1), r = Math.random();
  if (r < .012 * m) { const lost = Math.round(rnd(60, 140)); c.reactAt += lost; c.launch = { k: .7, q: 'stall', until: c.reactAt + 60 }; }
  else if (r < .06 * m) c.launch = { k: rnd(.68, .82), q: 'bog', until: c.reactAt + 70 };
}
function badStartsSay() { // (at the lights going out)
  for (const c of ais) if (c.launch && !c.out) {
    if (c.launch.q === 'stall') { chatter(`😱 ${c.name} has stalled on the grid!`, '#f96'); talk('stall', { a: c.name }, 2); }
    else if (c.launch.q === 'bog') chatter(`${c.name} bogs down off the line`, '#fc6');
  }
}
function drawLights(cx) { // the start: five red lights come on one by one... and go out (a rolling start: the formation, then green)
  if (step >= GO + 70) return;
  if (rollStart) {
    if (rolling) { panel(cx - 170, 26, 340, 60, 18); txt('FORMATION LAP', cx, 52, F(20, true), ACC, 'center'); txt(pace && !pace.gone && !pace.pit ? 'Follow the pace car · hold your position' : 'Pace car in · green flag at the line', cx, 74, F(12), '#c8cdd4', 'center'); }
    else { ctx.globalAlpha = 1 - (step - GO) / 70; panel(cx - 150, 26, 300, 80, 18); ctx.fillStyle = '#1fbf4a'; ctx.fillRect(cx - 120, 40, 240, 52); txt('GREEN FLAG!', cx, 76, F(30, true), '#fff', 'center'); ctx.globalAlpha = 1; }
    return;
  }
  if (step < introT || redFlag) return; // (the TV intro first; not while held on the grid)
  const n = Math.min(5, Math.floor((step - lightsAt) / 30));
  if (step < GO) {
    const hint = mode === 'race' && car; // (a jump start costs you: wait for them to go out)
    panel(cx - 140, 26, 280, hint ? 96 : 84, 18);
    for (let i = 0; i < 5; i++) {
      const x = cx - 104 + i * 52, on = i < n;
      if (on) { ctx.fillStyle = 'rgba(255,40,40,.35)'; ctx.beginPath(); ctx.arc(x, 64, 28, 0, 7); ctx.fill(); }
      ctx.fillStyle = on ? '#ff2a2a' : '#26292f'; ctx.beginPath(); ctx.arc(x, 64, 19, 0, 7); ctx.fill();
    }
    if (hint) txt('Wait for the lights to go out — don\'t jump the start!', cx, 110, F(11, true), '#c8cdd4', 'center');
  } else { ctx.globalAlpha = 1 - (step - GO) / 70; txt('GO!', cx, 100, F(72, true), GOOD, 'center'); ctx.globalAlpha = 1; }
  if (mode === 'race' && car) drawLaunch(cx, 134); // (a clutch start: the rev meter)
}
function drawCamBar() { // spectating: pick a camera (click or C), and how to steer it
  const w = 20 + CAMS.length * 106, x = 12, y = VH - 66;
  panel(x, y, w, 54);
  CAMS.forEach((c, i) => {
    const bx = x + 10 + i * 106, on = specCam === c, hov = hovered(bx, y + 8, 100, 22);
    ctx.fillStyle = on ? ACC : hov ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.roundRect(bx, y + 8, 100, 22, 11); ctx.fill();
    txt(CAM_NAMES[c], bx + 50, y + 23, F(12, true), on ? '#1a1a1a' : '#e6e9ee', 'center');
    hit(bx, y + 8, 100, 22, () => specCam = c);
  });
  txt(specCam === 'free' ? 'Drag / arrows: pan · wheel / + −: zoom · click a car to follow it'
      : `Watching ${specTarget ? dn(specTarget.name) : '—'} · ←→ · 1-9 · click a car · wheel: free camera`, x + 12, y + 46, F(12), '#aab');
}
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, VW, VH);
  const w = 320, ih = 40, h = 96 + PAUSE.length * ih, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(x, y, w, h, 16);
  txt('PAUSED', VW / 2, y + 50, F(30, true), '#fff', 'center');
  PAUSE.forEach((it, i) => {
    const iy = y + 72 + i * ih;
    if (hovered(x + 16, iy, w - 32, ih - 6)) pauseSel = i;
    const on = i === pauseSel;
    ctx.fillStyle = on ? 'rgba(255,216,74,.2)' : 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 16, iy, w - 32, ih - 6, 10); ctx.fill();
    txt(it.t(), VW / 2, iy + 22, F(16, on), on ? ACC : '#e6e9ee', 'center');
    hit(x + 16, iy, w - 32, ih - 6, it.f);
  });
}

// ---- Results ----
const podium = () => (elim ? [...finishers, ...standings().filter(c => !c.done)] : result().filter(c => c.done)).slice(0, 3); // (elimination: the last three left)
function drawPodium(cx, base, top3, s = 1) { // 2nd, 1st, 3rd on their blocks, cars on top
  [[1, 62], [0, 86], [2, 46]].forEach(([p, hgt], k) => {
    const c = top3[p]; if (!c) return;
    const bw = 96 * s, x = cx + (k - 1) * (bw + 12 * s) - bw / 2, hh = hgt * s, top = base - hh;
    ctx.fillStyle = ['#d9b43a', '#b8bec8', '#b87a45'][p]; ctx.beginPath(); ctx.roundRect(x, top, bw, hh, [6, 6, 0, 0]); ctx.fill();
    txt(String(p + 1), x + bw / 2, top + Math.min(hh - 6, 34 * s), F(Math.round(28 * s), true), 'rgba(0,0,0,.45)', 'center');
    txt(dn(c.name), x + bw / 2, top - 6, F(Math.round(14 * s), true), c === car ? ACC : '#fff', 'center');
    drawCarAt(x + bw / 2, top - 40 * s - 8, c.col, 1.6, c.liv);
  });
}
function drawPosChart(x, y, w, h, hist, n) { // your position at the end of every lap (top = P1)
  ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  txt('YOUR POSITION, LAP BY LAP', x + 10, y - 8, F(11, true), INFO);
  if (hist.length < 2) return;
  const X = i => x + 44 + (w - 64) * i / (hist.length - 1), Y = p => y + 14 + (h - 28) * (p - 1) / Math.max(1, n - 1);
  txt('P1', x + 10, Y(1) + 4, F(11, true), DIM); txt(`P${n}`, x + 10, Y(n) + 4, F(11, true), DIM);
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
  for (const p of [1, n]) { ctx.beginPath(); ctx.moveTo(x + 40, Y(p)); ctx.lineTo(x + w - 14, Y(p)); ctx.stroke(); }
  ctx.strokeStyle = ACC; ctx.lineWidth = 2.5; ctx.beginPath();
  hist.forEach((p, i) => i ? ctx.lineTo(X(i), Y(p)) : ctx.moveTo(X(i), Y(p))); ctx.stroke();
  hist.forEach((p, i) => {
    ctx.fillStyle = ACC; ctx.beginPath(); ctx.arc(X(i), Y(p), 3.5, 0, 7); ctx.fill();
    if (hist.length <= 21) txt(i ? `L${i}` : 'Grid', X(i), y + h + 14, F(10), DIM, 'center');
  });
}
