// ---- Personal bests (Records): your best lap on every track (and your wins there), and your records: most overtakes in a
// race, the biggest comeback, the biggest winning margin, most laps led, top speed, the biggest field beaten, the most
// points in a championship, the longest race, the quickest reaction, the longest winning streak. A new one gets a toast.
const PB = [ // id, name, how it's shown
  ['ots', 'Most overtakes in a race', v => String(v)], ['gain', 'Biggest comeback', v => `+${v} places`], ['margin', 'Biggest winning margin', v => v.toFixed(2) + 's'],
  ['led', 'Most laps led in a race', v => `${v} lap${v === 1 ? '' : 's'}`], ['vtop', 'Top speed', v => spdTxt(v)], ['field', 'Biggest field beaten', v => `${v} cars`],
  ['pts', 'Most points in a championship', v => `${v} pts`], ['laps', 'Longest race finished', v => `${v} laps`],
];
function pbSet(id, v) { // (a candidate for a record: kept, and toasted, if it beats the old one)
  if (simulating || !(v > 0) || !isFinite(v)) return;
  const d = PB.find(p => p[0] === id), all = stats.pb || (stats.pb = {}), old = all[id];
  if (old && v <= old.v + 1e-9) return;
  all[id] = { v: +(+v).toFixed(3), t: T.label, at: Date.now() };
  if (old) { const last = toasts[toasts.length - 1]; toasts.push({ t: `📈  Personal best: ${d[1].toLowerCase()}`, sub: `${d[2](v)} at ${T.label} (it was ${d[2](old.v)})`, at: Math.max(performance.now() + 800, last ? last.at + 1600 : 0) }); }
}
function pbRace(pos) { // (after a race you finished)
  if (mode !== 'race' || !car || !car.done || !pos) return;
  const res = result(), grid = car.posHist[0] || pos, ct = o => (fT(o) - GO) / 60 + penOf(o);
  pbSet('ots', car.ots | 0); pbSet('gain', grid - pos); pbSet('led', car.posHist.slice(1).filter(p => p === 1).length); pbSet('vtop', car.vtop || 0); pbSet('laps', car.laps);
  if (pos === 1) { pbSet('field', cars.length); const p2 = res[1]; if (p2 && p2.done) pbSet('margin', ct(p2) - ct(car)); }
}
REC_PAGES.splice(1, 0, ['Personal bests', (x, y, w, h) => {
  txt('PERSONAL BESTS', x + 24, y + 36, F(18, true), '#fff');
  const mb = myBests(), lx = x + 16, lw = 372; // best laps, track by track
  txt('TRACK', lx + 8, y + 66, F(10.5, true), INFO); txt('BEST LAP', lx + 220, y + 66, F(10.5, true), INFO, 'right'); txt('REVERSE', lx + 300, y + 66, F(10.5, true), INFO, 'right'); txt('WINS', lx + lw - 8, y + 66, F(10.5, true), INFO, 'right');
  const list = TRACKS.filter(t => mb[t.name] != null || mb[t.name + ' Reverse'] != null || stats.tracks[t.name]), rh = Math.min(22, (h - 104) / Math.max(1, list.length));
  if (!list.length) txt('No laps yet: go and drive one.', lx + 8, y + 92, F(13), DIM);
  list.forEach((t, i) => {
    const yy = y + 88 + i * rh, s = stats.tracks[t.name], f = mb[t.name], r = mb[t.name + ' Reverse'];
    if (i % 2) { ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(lx, yy - rh + 6, lw, rh); }
    txt(fitName(t.name, 160, F(12.5)), lx + 8, yy, F(12.5), '#e6e9ee');
    txt(f != null ? f.toFixed(2) : '—', lx + 220, yy, F(12.5, true), f != null ? '#fff' : DIM, 'right'); txt(r != null ? r.toFixed(2) : '—', lx + 300, yy, F(12.5, true), r != null ? '#fff' : DIM, 'right');
    txt(s ? `${s.w} / ${s.r}` : '—', lx + lw - 8, yy, F(12), s && s.w ? ACC : DIM, 'right');
  });
  const rx = x + 408, rw = w - 428, P = stats.pb || {}; // the records
  txt('RECORDS', rx, y + 66, F(10.5, true), INFO);
  const topT = Object.entries(stats.tracks).sort((a, c) => c[1].w - a[1].w)[0];
  const rows = [...PB.map(([id, n, f]) => [n, P[id] ? f(P[id].v) : null, P[id] ? `${P[id].t} · ${dateTxt(P[id].at)}` : '']),
    ['Quickest reaction', stats.react != null ? stats.react.toFixed(2) + 's' : null, ''], ['Longest winning streak', stats.bestStreak ? `${stats.bestStreak} win${stats.bestStreak === 1 ? '' : 's'}` : null, stats.streak ? `on a run of ${stats.streak} now` : ''],
    ['Most wins at one track', topT && topT[1].w ? String(topT[1].w) : null, topT && topT[1].w ? topT[0] : ''], ['Beat-my-time challenges won', stats.beats ? String(stats.beats) : null, '']];
  rows.forEach(([n, v, sub], i) => { const yy = y + 90 + i * 31; txt(n, rx, yy, F(13), '#c8ced6'); txt(v ?? '—', rx + rw, yy, F(14, true), v ? '#fff' : DIM, 'right'); if (sub) txt(fitName(sub, rw, F(10.5)), rx, yy + 13, F(10.5), DIM); });
  const H = stats.hotseat || [], hy = y + 90 + rows.length * 31 + 4; // the hot seat
  if (H.length && hy < y + h - 40) { txt('🪑 HOT SEAT', rx, hy, F(10.5, true), INFO); H.slice(0, Math.max(1, Math.floor((y + h - hy - 14) / 18))).forEach((s, i) => { const w0 = s.p[0]; txt(fitName(`${dateTxt(s.at)} · ${s.t}: ${w0 && w0[1] != null ? `${w0[0]} ${w0[1].toFixed(2)}` : '—'} (${s.p.length} drivers)`, rw, F(11.5)), rx, hy + 18 + i * 18, F(11.5), '#e6e9ee'); }); }
}]);
// ---- The helmet designer (Garage): your helmet's colours, design, visor and number, seen in Records > Drivers, the
// interviews, on the podium, in your photos (the stamp), on your race card, and through your windscreen.
const HELM_PATS = ['Stripe', 'Plain', 'Halves', 'Stars', 'Flames', 'Chequers', 'Ring', 'Lightning', 'Arrow', 'Dots'];
const VISORS = [['Dark smoke', '#131a22'], ['Clear', '#4e6577'], ['Gold', '#c9a227'], ['Blue iridium', '#1f5fd9'], ['Red iridium', '#c8262b'], ['Rainbow', null]];
const myHelm = () => { const h = opts.helm || {}; return { col: h.c1 || myCol(), c2: h.c2 || opts.col2 || '#ffffff', num: h.num === 0 ? null : opts.num, pat: clamp(h.pat | 0, 0, HELM_PATS.length - 1), v: clamp(h.v | 0, 0, VISORS.length - 1) }; };
const setHelm = (k, v) => { opts.helm = { ...(opts.helm || {}), [k]: v }; saveOpts(); };
let helmOpen = false;
function visorFill(k, x, w) { // (visor k's colour, across x to x + w: a rainbow is a gradient)
  const c = VISORS[k] || VISORS[0]; if (c[1]) return c[1];
  const g = ctx.createLinearGradient(x, 0, x + w, 0); ['#ff4d4d', '#ffb300', '#f5e642', '#2fb24a', '#1f9fe0', '#8a4dff'].forEach((s, i) => g.addColorStop(i / 5, s)); return g;
}
function drawHelmTop(x, y, r, h, a = -Math.PI / 2) { // a helmet from above, facing a: on the podium, and through the windscreen
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = h.col; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip(); ctx.fillStyle = h.c2 || '#fff';
  const p = h.pat | 0;
  if (p === 0) ctx.fillRect(-r, -r * .17, r * 2, r * .34); // (the stripe, front to back)
  else if (p === 2) ctx.fillRect(-r, 0, r * 2, r);
  else if (p === 3 || p === 9) for (const [u, v] of [[.25, -.5], [-.35, .05], [.3, .45], [-.55, -.5], [-.5, .55]]) { ctx.beginPath(); ctx.arc(u * r, v * r, r * .16, 0, 7); ctx.fill(); }
  else if (p === 4 || p === 7) { ctx.beginPath(); ctx.moveTo(r, -r * .15); ctx.lineTo(-r * .1, -r * .6); ctx.lineTo(0, -r * .15); ctx.lineTo(-r, -r * .45); ctx.lineTo(-r, r * .45); ctx.lineTo(0, r * .15); ctx.lineTo(-r * .1, r * .6); ctx.lineTo(r, r * .15); ctx.fill(); }
  else if (p === 5) for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) if ((i + j) & 1) ctx.fillRect(i * r * .5, j * r * .5, r * .5, r * .5);
  else if (p === 6) { ctx.lineWidth = r * .24; ctx.strokeStyle = h.c2 || '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * .64, 0, 7); ctx.stroke(); }
  else if (p === 8) { ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * .25, -r * .62); ctx.lineTo(-r * .25, r * .62); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = visorFill(h.v | 0, -r, r * 2); ctx.beginPath(); ctx.arc(0, 0, r * .94, -.8, .8); ctx.arc(0, 0, r * .5, .8, -.8, true); ctx.closePath(); ctx.fill(); // (the visor, at the front)
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = Math.max(.25, r * .08); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  ctx.restore();
}
function drawStamp() { // (photo mode: your helmet, your name, where and when, bottom left: Options > Graphics > Photo stamp)
  const h = myHelm(), x = 18, y = VH - 132, t = `${T.label} · ${dateTxt()}`;
  ctx.font = F(12); const w = Math.max(220, ctx.measureText(t).width + 92);
  ctx.fillStyle = 'rgba(10,12,18,.62)'; ctx.beginPath(); ctx.roundRect(x, y, w, 62, 12); ctx.fill();
  drawHelmet(x + 34, y + 31, 22, h.col, h.c2, h.num, h);
  txt(dn('You'), x + 66, y + 27, F(16, true), '#fff'); txt(t, x + 66, y + 46, F(12), '#c8ced6');
}
function randomHelm() { const p = () => PALETTE[(Math.random() * PALETTE.length) | 0], c1 = p(); let c2; do c2 = p(); while (c2 === c1); opts.helm = { c1, c2, pat: (Math.random() * HELM_PATS.length) | 0, v: (Math.random() * VISORS.length) | 0, num: (opts.helm || {}).num }; saveOpts(); }
function drawHelmEditor() {
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const w = Math.min(VW - 16, 860), h = 560, x = VW / 2 - w / 2, y = VH / 2 - h / 2 + 6, lw = 500, H = myHelm(), o = opts.helm || {};
  ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); panel(x, y, w, h, 16);
  txt('⛑  HELMET DESIGNER', x + 24, y + 36, F(20, true), '#fff');
  const sw = (yy, cur, set) => PALETTE.forEach((c, i) => { const sx = x + 24 + (i % 12) * 34, sy = yy + Math.floor(i / 12) * 30, on = cur === c;
    ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(sx, sy, 28, 24, 6); ctx.fill(); ctx.strokeStyle = on ? ACC : 'rgba(255,255,255,.25)'; ctx.lineWidth = on ? 3 : 1; ctx.stroke(); hit(sx, sy, 28, 24, () => set(c)); });
  txt('SHELL', x + 24, y + 66, F(11, true), INFO); button(o.c1 ? 'Like my car' : '✓ Like my car', x + lw - 130, y + 52, 120, 22, () => setHelm('c1', null));
  sw(y + 74, o.c1, c => setHelm('c1', c));
  txt('DESIGN COLOUR', x + 24, y + 152, F(11, true), INFO); button(o.c2 ? 'Like my car' : '✓ Like my car', x + lw - 130, y + 138, 120, 22, () => setHelm('c2', null));
  sw(y + 160, o.c2, c => setHelm('c2', c));
  txt('DESIGN', x + 24, y + 238, F(11, true), INFO); txt(HELM_PATS[H.pat], x + lw - 10, y + 238, F(12, true), ACC, 'right');
  HELM_PATS.forEach((n, i) => { const px = x + 24 + i * 47, py = y + 248, on = H.pat === i, hov = hovered(px, py, 44, 44);
    ctx.fillStyle = on ? 'rgba(255,216,74,.2)' : hov ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.03)'; ctx.beginPath(); ctx.roundRect(px, py, 44, 44, 8); ctx.fill();
    drawHelmet(px + 22, py + 23, 15, H.col, H.c2, null, { ...H, pat: i }); hit(px, py, 44, 44, () => setHelm('pat', i)); });
  txt('VISOR', x + 24, y + 324, F(11, true), INFO); txt(VISORS[H.v][0], x + lw - 10, y + 324, F(12, true), ACC, 'right');
  VISORS.forEach((v, i) => { const px = x + 24 + i * 79, py = y + 334, on = H.v === i;
    ctx.fillStyle = visorFill(i, px, 72); ctx.beginPath(); ctx.roundRect(px, py, 72, 24, 8); ctx.fill(); ctx.strokeStyle = on ? ACC : 'rgba(255,255,255,.25)'; ctx.lineWidth = on ? 3 : 1; ctx.stroke(); hit(px, py, 72, 24, () => setHelm('v', i)); });
  txt('Number on the helmet', x + 24, y + 398, F(13), '#c8ced6'); button('◀', x + 230, y + 382, 30, 22, () => setHelm('num', o.num === 0 ? 1 : 0)); txt(o.num === 0 ? 'No' : `Yes (#${opts.num})`, x + 330, y + 398, F(13, true), '#fff', 'center'); button('▶', x + 400, y + 382, 30, 22, () => setHelm('num', o.num === 0 ? 1 : 0));
  wrap('Seen in Records > Drivers, the interviews, on the podium, on your race card and photos, and through your windscreen.', x + 24, y + 432, lw - 40, 16, F(12), DIM);
  button('🎲  Random', x + 24, y + h - 50, 130, 34, randomHelm);
  button('Done', x + w - 160, y + h - 50, 136, 34, () => helmOpen = false, true);
  const cx = x + lw + (w - lw) / 2; // the preview: from the front, from above, and on your car
  ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.arc(cx, y + 186, 118, 0, 7); ctx.fill();
  drawHelmet(cx, y + 186, 92, H.col, H.c2, H.num, H);
  drawHelmTop(cx - 80, y + 382, 28, H); txt('From above', cx - 80, y + 432, F(11), DIM, 'center');
  ctx.save(); setT(3, 0, 0, 3, cx + 60, y + 382); drawCar(0, 0, -Math.PI / 2, 0, myCol(), false, myLivery(), 0, { helm: H }); ctx.restore();
  txt(`#${opts.num} · ${opts.pname || 'You'}`, cx, y + 480, F(18, true), '#fff', 'center');
}
function drawMyBio(bx, y, bw, h) { // (Records > Drivers: you, your helmet, your career in numbers)
  const H = myHelm(), Lv = lvOf(stats.xp || 0), got = LIVERIES.filter((_, i) => i >= 14 && livUnlocked(i)).length;
  ctx.fillStyle = 'rgba(255,216,74,.05)'; ctx.beginPath(); ctx.roundRect(bx, y + 56, bw, h - 72, 12); ctx.fill();
  drawHelmet(bx + 60, y + 118, 44, H.col, H.c2, H.num, H);
  txt(dn('You'), bx + 120, y + 104, F(22, true), ACC); txt(`#${opts.num} · ${MODELS[opts.model | 0].n}`, bx + 120, y + 126, F(12.5), '#c8ced6');
  txt(fitName(`${HELM_PATS[H.pat]} helmet, ${VISORS[H.v][0].toLowerCase()} visor`, bw - 136, F(12.5)), bx + 120, y + 146, F(12.5), INFO);
  button('⛑  Design your helmet', bx + 20, y + 178, 210, 30, () => helmOpen = true);
  [['Races', stats.races], ['Wins', stats.wins], ['Podiums', stats.podiums], ['Titles', stats.champs], ['Fans', (stats.fans || 0).toLocaleString()], ['Level', `${Lv} · ${titleOf(Lv)}`], ['Liveries collected', `${got} / ${LIVERIES.length - 14}`]]
    .forEach(([k, v], i) => { txt(k, bx + 20, y + 246 + i * 24, F(13), '#c8ced6'); txt(String(v), bx + bw - 20, y + 246 + i * 24, F(13, true), '#fff', 'right'); });
}
function drawRecords(L, top) {
  const h = VH - top - 26, cw = 168; recPage = clamp(recPage, 0, REC_PAGES.length - 1);
  panel(L, top, cw, h, 14);
  sideList(REC_PAGES.map(p => p[0]), recPage, L, top, cw, i => recPage = i);
  panel(L + cw + 10, top, 850 - cw - 10, h, 14);
  REC_PAGES[recPage][1](L + cw + 10, top, 850 - cw - 10, h);
}
// ---- Teams: drivers race in teams of two (you and an AI teammate too), sharing a pit box. Teammates don't dive up the
// inside of each other or block each other, and team orders (Rules > Teams) can swap them round: the faster one ahead,
// you as the team leader (your teammate lets you by), or your teammate. In a championship the teams stay all season.
const TEAM_NAMES = ['Apex Racing', 'Blue Comet', 'Crimson Arrow', 'Delta Motorsport', 'Eclipse GT', 'Falcon Works', 'Granite Racing', 'Horizon GT', 'Ironclad',
  'Jetstream', 'Kestrel', 'Lightning Works', 'Meridian', 'Nightfall', 'Orbit Racing', 'Phoenix GT', 'Quicksilver', 'Redline', 'Silverline', 'Tempest',
  'Union Motorsport', 'Vortex', 'Wildfire', 'Xenon Racing', 'Yellowjacket', 'Zenith', 'Atlas GT', 'Bolt Brothers', 'Cobalt', 'Dynamo'];
const teamCol = k => `hsl(${(k * 137.5) % 360},72%,58%)`;
function makeTeams(lineup, withYou) { // pairs: you and a teammate (a friend, if one's racing), then everyone else two by two
  const yours = (opts.teamName || '').trim() || `${opts.pname ? opts.pname + ' ' : 'Your '}Racing`;
  if ((opts.transfers ?? 1) > 0) return paddockTeams(lineup, withYou, yours); // (transfers on: the paddock's teams, from one championship to the next)
  const rest = shuffled(lineup), teams = [], names = shuffled(TEAM_NAMES);
  if (withYou) { const k = rest.findIndex(n => FRIENDS.includes(n)), mate = rest.splice(k < 0 ? 0 : k, 1)[0]; teams.push({ n: yours, d: ['You', mate].filter(Boolean) }); }
  while (rest.length) teams.push({ n: names[teams.length % names.length] + (teams.length >= names.length ? ' II' : ''), d: rest.splice(0, 2) });
  return teams;
}
const teamOfName = name => weekend && weekend.teams ? weekend.teams.findIndex(t => t.d.includes(name)) : -1;
const mates = (a, b) => a !== b && a.team != null && a.team >= 0 && a.team === b.team;
const mateOf = c => cars.find(o => mates(c, o));
function teamOrdersTick() { // twice a second: should teammates swap round?
  if (!weekend.teams || !opts.teamOrders || !racing() || sc || rolling || finished || step < GO + 600) return;
  const order = standings();
  for (let i = 0; i < order.length - 1; i++) {
    const a = order[i], b = order[i + 1];
    if (!mates(a, b) || a.out || b.out || a.done || b.done || a.inPit || b.inPit || a.pitting || b.pitting || a.yield) continue;
    if (!endur && LAPS - Math.max(a.laps, b.laps) <= 1) continue; // (not on the last lap)
    if (b.gap - a.gap > 1.2 || b.maxS - a.maxS < -N / 2) continue;
    const quicker = b.best < a.best - .15 || b.tyre > a.tyre + .25;
    const swap = opts.teamOrders === 1 ? quicker : opts.teamOrders === 2 ? b === car : a === car;
    if (!swap) continue;
    if (a === car) { // you're asked to let your teammate by
      if (step - (car.askedAt ?? -1e9) > 60 * 25 && (car.asked || 0) < 3) { car.askedAt = step; car.asked = (car.asked || 0) + 1; radio(`Team orders: let ${b.name} through, please.`); }
    } else { a.yield = { to: b, until: step + 60 * 10 }; say(`🔄 Team orders: ${a.name} lets ${b === car ? 'you' : b.name} through`, '#9cf'); if (b === car) radio(`${a.name} has been told to let you through.`); else talk('teamOrder', { a: a.name, b: b.name }, 1); }
  }
}
// ---- Your season rival (Rules > Rivals): in a championship or a career, one driver (a friend, when they're racing) is your
// rival for the season: about as quick as you, pushing harder whenever they're near you, and with plenty to say before and
// after the races. The head-to-head (who finished ahead) is kept all season.
function pickRival(drivers) {
  const tm = weekend && weekend.teams && weekend.teams.find(t => t.d.includes('You')), mate = tm && tm.d.find(d => d !== 'You'); // (not your own teammate)
  const { pace } = drivers, lineup = drivers.lineup.filter(n => n !== mate), sorted = [...lineup].sort((a, b) => pace[b] - pace[a]), pool = sorted.slice(1, Math.max(3, Math.ceil(sorted.length * .5)));
  const fr = pool.filter(n => FRIENDS.includes(n)); return (fr.length ? fr : pool.length ? pool : sorted)[(Math.random() * (fr.length || pool.length || sorted.length)) | 0];
}
const RIVAL_Q = {
  pre: ["I've been waiting for this one.", 'You got lucky last time.', "Let's see what you've really got.", 'Stay out of my way today.', "Today's my day.", 'May the best driver win. That will be me.'],
  first: ["So you're the one everyone's talking about. We'll see.", "I'll be watching you all season."],
  beatYou: ['Told you.', 'Better luck next time.', 'Too easy.', 'Maybe next time you can keep up.'],
  lostToYou: ['Enjoy it while it lasts.', 'Lucky day for you.', 'Next time.', "I'll have you at the next one."],
  contact: ['You took me out!', 'Watch where you are going.', 'That was out of order, and you know it.'],
};
const rivalName = () => opts.rival === 0 ? null : season && season.rival ? season.rival : weekend && weekend.rival || null;
const rivalCar = () => { const n = rivalName(); return n ? cars.find(c => c.name === n) : null; };
function rivalTick() { // the rival pushes when they're near you
  const r = rivalCar(); if (!r || !car) return;
  r.rivalPush = !r.out && !car.out && Math.abs(position(r) - position(car)) <= 2;
}
function rivalAfter() { // the race is over: who beat whom, and what they have to say about it
  const r = rivalCar(); if (!r || !car || mode !== 'race') return;
  const res = result(), ahead = res.indexOf(car) < res.indexOf(r) && !car.out, touched = (passLog.get('hit' + [r.name, 'You'].sort().join()) ?? -1e9) > 0;
  if (season && season.rival) { const h = season.h2h || (season.h2h = { you: 0, rival: 0 }); if (ahead) h.you++; else h.rival++; saveSeason(); }
  const q = touched && !ahead ? RIVAL_Q.contact : ahead ? RIVAL_Q.lostToYou : RIVAL_Q.beatYou;
  weekend.rivalQuote = `${r.name}: "${q[(Math.random() * q.length) | 0]}"`; say('💬 ' + weekend.rivalQuote, '#ff9f5a');
}
defOpts('rules', 'Teams & rivals', 'Teams', [
  { id: 'teams', label: 'Teams', vals: ['Off: everyone for themselves', 'On: teams of two'], def: 1, desc: "Drivers race in teams of two, and you have an AI teammate. Teammates share a pit box and don't dive up the inside of each other or block each other." },
  { id: 'teamChamp', label: "Teams' championship", vals: OFFON, def: 1, en: () => opts.teams !== 0, desc: "In a championship: a teams' table too (both drivers' points), and a teams' champion at the end. On the results, click TEAMS." },
  { id: 'teamOrders', label: 'Team orders', vals: ['Off', 'The faster one goes ahead', 'You lead the team', 'Your teammate leads'], def: 2, en: () => opts.teams !== 0,
    desc: 'When two teammates are nose to tail, the team can swap them round. You lead: your teammate lets you by. The faster one / your teammate leads: you may be asked on the radio to let them by (it\'s up to you).' },
  { label: 'Your team name', val: () => (opts.teamName || '').trim() || `${opts.pname ? opts.pname + ' ' : 'Your '}Racing`, set: () => { const n = prompt('Your team name:', opts.teamName || ''); clearKeys(); if (n !== null) { opts.teamName = n.trim().slice(0, 22); saveOpts(); } }, en: () => opts.teams !== 0 },
]);
defOpts('rules', 'Teams & rivals', 'Rivals', [
  { id: 'rival', label: 'Your rival', vals: ['Off', 'In championships and careers', 'In every race'], def: 1,
    desc: 'A driver about as quick as you (a friend, when one is racing) is your rival: they push harder when they are near you, talk about you before and after the races, and a championship keeps the head-to-head score.' },
]);
// ---- Points (Rules > Championship): the points system for a championship (fixed when it starts), and how a tie on points is
// broken in the table: countback (the most wins, then the most second places...), the best recent result, or head to head.
const PTS_SYS = [['F1: 25-18-15...', [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]], ['F1 2003-09: 10-8-6...', [10, 8, 6, 5, 4, 3, 2, 1]], ['F1 1991-2002: 10-6-4...', [10, 6, 4, 3, 2, 1]],
  ['IndyCar: 50-40-35...', [50, 40, 35, 32, 30, 28, 26, 24, 22, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5]], ['MotoGP: 25-20-16...', [25, 20, 16, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]],
  ['Everyone scores', null], ['Custom', null]];
const customPts = () => String(opts.ptsCustom || '25, 18, 15, 12, 10, 8, 6, 4, 2, 1').split(/[^\d.]+/).filter(Boolean).map(Number).filter(v => isFinite(v) && v >= 0).slice(0, 60);
const champRules = () => ({ ptsSys: opts.ptsSys ?? 0, ptsCustom: customPts(), tie: opts.tieBreak ?? 0 }); // (kept with a new championship)
function ptsTable(n) { // the points for each place (n: how many are racing)
  const k = season && season.ptsSys != null ? season.ptsSys : opts.ptsSys ?? 0;
  if (k === 5) return Array.from({ length: n }, (_, i) => n - i); // (everyone scores: one a car, down to 1 for last)
  if (k === 6) return season && season.ptsCustom || customPts();
  return (PTS_SYS[k] || PTS_SYS[0])[1];
}
const ptsFor = (i, n) => ptsTable(n)[i] || 0;
function champTable(S) { // the drivers' table: [name, points], the leader first, ties broken by the championship's tie-breaker
  const fin = S.fin || {}, tie = S.tie ?? opts.tieBreak ?? 0, res = n => fin[n] || [];
  return Object.entries(S.pts).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    const ra = res(a[0]), rb = res(b[0]), len = Math.max(ra.length, rb.length);
    if (tie === 0) { for (let p = 1; p <= 60; p++) { const d = rb.filter(x => x === p).length - ra.filter(x => x === p).length; if (d) return d; } return 0; } // (countback)
    if (tie === 1) { for (let r = len - 1; r >= 0; r--) { const x = ra[r] || 99, y = rb[r] || 99; if (x !== y) return x - y; } return 0; } // (the latest race where they finished apart)
    let h = 0; for (let r = 0; r < len; r++) if (ra[r] != null && rb[r] != null) h += Math.sign((ra[r] || 99) - (rb[r] || 99)); return h; // (head to head: who finished ahead more often)
  });
}
defOpts('rules', 'Championship', 'Points', [
  { id: 'ptsSys', label: 'Points system', vals: PTS_SYS.map(p => p[0]), def: 0, desc: 'The points for each place (a championship keeps the system it started with). Everyone scores: one point a car for the winner, down to 1 for last. Custom: your own, below. (A sprint still pays 8 to 1.)' },
  { label: 'Custom points', val: () => { const c = customPts(); return c.slice(0, 6).join('-') + (c.length > 6 ? '...' : ''); }, en: () => opts.ptsSys === 6,
    set: () => { const v = prompt('Points for each place, from the winner down (with commas):', customPts().join(', ')); clearKeys(); if (v !== null) { opts.ptsCustom = v; saveOpts(); } }, desc: 'Your own points system: click and type the points for each place, from the winner down.' },
  { id: 'tieBreak', label: 'Tie-breaker', vals: ['Countback', 'The best recent result', 'Head to head'], def: 0, desc: 'Level on points: who goes ahead in the table. Countback: the most wins, then the most second places, and so on. The best recent result: whoever finished higher in the latest race where they finished apart. Head to head: whoever finished ahead of the other more often.' },
]);
// ---- Grid penalties (Rules > Championship): in a championship, places dropped on the next round's grid: for causing a crash
// that put someone out, or for a penalty a car retired before serving. And engine changes: your engine lasts from round to
// round (its wear: Rules > Cars > Engine); when one lets go (anyone's), or yours is worn out at the start of a weekend, a new
// one goes in, and that costs places too. The AI get them as well; the qualifying sheet and the results show what's coming.
const gpOn = () => (opts.gridPen ?? 1) === 1 && !!season && !season.chal;
const gpEng = () => gpOn() && (opts.gridPenEng ?? 1) > 0 && emOn() && (opts.engWear ?? 1) > 0;
const GP_N = () => [3, 5, 10][opts.gridPenN ?? 0], GP_ENG = () => [0, 5, 10][opts.gridPenEng ?? 1];
function gridPen(name, n, why, now) { // a grid drop for the next round (now: this weekend's race)
  if (!gpOn() || !n || !name) return;
  const r = season.round + (now ? 0 : 1); if (r >= season.tracks.length) return; // (the last round: nothing to carry it over to)
  (season.gpq || (season.gpq = [])).push({ r, name, n, why });
  if (now) return;
  say(`⬇ ${name === 'You' ? 'You get' : name + ' gets'} a ${n}-place grid penalty for the next round (${why})`, '#ff9f43');
  if (name === 'You' && car && !car.out) radio(`We have a ${n} place grid penalty for the next race: ${why}.`);
}
const gridPensFor = r => season && season.gpq ? season.gpq.filter(p => p.r === r) : [];
function applyGridPens(entries) { // (the grid for the main race: the drops, the front of the grid first)
  if ((opts.gridPen ?? 1) !== 1 || !season) return [];
  const list = gridPensFor(season.round).filter(p => entries.some(e => e.name === p.name)), tot = {};
  for (const p of list) tot[p.name] = (tot[p.name] || 0) + p.n;
  const pen = entries.map((e, i) => [e, i + (tot[e.name] || 0)]).filter(([e]) => tot[e.name]).sort((a, b) => a[1] - b[1] || entries.indexOf(a[0]) - entries.indexOf(b[0]));
  for (const [e] of pen) entries.splice(entries.indexOf(e), 1);
  for (const [e, j] of pen) entries.splice(Math.min(entries.length, j), 0, e); // (each from its own slot: the others move up)
  return list;
}
defOpts('rules', 'Championship', 'Grid penalties', [
  { id: 'gridPen', label: 'Grid penalties', vals: OFFON, def: 1, desc: "In a championship, places dropped on the next round's grid: for causing a crash that put someone out of the race, or for a penalty a car retired before serving it. The AI drivers get them too." },
  { id: 'gridPenN', label: 'Places dropped', vals: ['3 places', '5 places', '10 places'], def: 0, en: () => opts.gridPen !== 0, desc: 'How far back a grid penalty puts a driver (two of them add up).' },
  { id: 'gridPenEng', label: 'Engine changes', vals: ['Off', '5 places', '10 places'], def: 1, en: () => opts.gridPen !== 0, desc: 'Your engine lasts from round to round of a championship (its wear: Rules > Cars > Engine). When an engine lets go, or yours is worn out at the start of a weekend, a new one goes in, and that costs places on the grid.' },
]);
// ---- Parc fermé (Rules > Championship): once qualifying is over, the setup is frozen for the race (the brake bias and the
// tyre pressures can still be changed). Locked: changes are refused; or change it anyway, for a drive-through in the race.
const PF_FREE = ['bias', 'press'];
const pfOn = () => (opts.parcFerme ?? 1) > 0 && !!weekend && !!weekend.pf && weekend.mode === 'race' && (mode === 'qresult' || (mode === 'race' && !finished));
function pfCheck(v) { // (a setup change: allowed?)
  if (!pfOn()) return true;
  const cur = setupOf(); if (!Object.keys(v).some(k => !PF_FREE.includes(k) && v[k] !== cur[k])) return true;
  if ((opts.parcFerme ?? 1) === 1) { toasts.push({ t: '🔒  Parc fermé', sub: 'The setup is locked until after the race (the brake bias and tyre pressures excepted)', at: performance.now() }); beep(200, .1); return false; }
  if (!weekend.pfBroke && car && mode === 'race' && step < GO) { weekend.pfBroke = true; penalise(car, 0, 'changing the setup in parc fermé', 'dt'); }
  return true;
}
defOpts('rules', 'Championship', 'Parc fermé', [
  { id: 'parcFerme', label: 'Parc fermé', vals: ['Off', 'Locked after qualifying', 'Changes cost a drive-through'], def: 1, desc: 'Once qualifying is over, the car setup is frozen for the race (the brake bias and the tyre pressures can still be changed). Changes cost a drive-through: change it on the grid anyway, and serve a drive-through penalty in the race.' },
]);
// ---- The paddock (Rules > Championship): the drivers' careers beyond your races. Every driver has some seasons behind them
// (the young ones none: the rookies, 🔰), and in a championship the rookies race for Rookie of the Year (you too, in your first).
// With transfers on, the teams last from one championship to the next, and when one ends the transfer window opens: drivers
// who did better than their car move up to a better team (swapping seats with someone who did worse), a veteran or two
// retires and a rookie gets the seat. The friends never retire. (Records > Paddock; the silly season, over the menu.)
let silly = null; // (the transfer window just gone: shown over the menu)
function paddock() { return stats.paddock || (stats.paddock = { y: 0, you: stats.races >= 20 ? 1 : 0, exp: {}, team: {}, rank: [], mate: null, moves: [], roty: [], ret: [], deb: [] }); }
function inPaddock(n) { const p = stats.paddock; return ROOKIE_NAMES.includes(n) ? !!(p && p.deb.includes(n)) : !(p && p.ret.includes(n)); } // (racing these days: debuted, and not retired)
function expOf(n) { // the seasons behind them (before this one)
  const p = paddock(); if (n === 'You') return p.you;
  if (p.exp[n] != null) return p.exp[n];
  if (ROOKIE_NAMES.includes(n)) return 0;
  if (FRIENDS.includes(n)) return 2 + nameHash(n) % 4;
  return persona(n).n === 'Rookie' ? 0 : clamp(bioOf(n).age - 21, 0, 15);
}
const rookiesOf = lineup => (opts.rookies ?? 1) ? [...lineup, 'You'].filter(n => expOf(n) === 0) : [];
const rookieTag = n => (opts.rookies ?? 1) && season && season.rookies && season.rookies.includes(n) ? ' 🔰' : '';
function padTeams() { // the paddock's teams (made the first time they're needed: everyone two by two, at random)
  const p = paddock();
  if (!p.rank.length) {
    const pool = shuffled(NAMES.filter(inPaddock)), names = shuffled(TEAM_NAMES);
    for (let k = 0; k * 2 < pool.length; k++) { const t = names[k % names.length] + (k >= names.length ? ' II' : ''); p.rank.push(t); for (const d of pool.slice(k * 2, k * 2 + 2)) p.team[d] = t; }
    saveStats();
  }
  return p;
}
const padDrivers = t => { const p = paddock(); return Object.keys(p.team).filter(d => p.team[d] === t && inPaddock(d)); };
function paddockTeams(lineup, withYou, yours) { // (makeTeams, with transfers on: the teams as the paddock has them)
  const p = padTeams(), rest = [...lineup], teams = [];
  if (withYou) { let k = p.mate ? rest.indexOf(p.mate) : -1; if (k < 0) k = rest.findIndex(n => FRIENDS.includes(n)); const mate = rest.splice(k < 0 ? 0 : k, 1)[0]; teams.push({ n: yours, d: ['You', mate].filter(Boolean) }); } // (your teammate: the same one as last time, if they're racing)
  const by = {}, singles = [];
  for (const n of rest) { const t = p.team[n] || '?'; (by[t] || (by[t] = [])).push(n); }
  for (const t of p.rank) { const d = by[t]; if (!d) continue; if (d.length >= 2) teams.push({ n: t, d: d.slice(0, 2) }); else singles.push([t, d[0]]); for (const x of d.slice(2)) singles.push(['?', x]); }
  for (const x of by['?'] || []) singles.push(['?', x]);
  for (let i = 0; i < singles.length; i += 2) { const a = singles[i], b = singles[i + 1]; teams.push({ n: a[0] !== '?' ? a[0] : b && b[0] !== '?' ? b[0] : TEAM_NAMES[(teams.length * 7) % TEAM_NAMES.length] + ' II', d: [a[1], ...(b ? [b[1]] : [])] }); } // (a driver whose teammate isn't racing: paired with another)
  return teams;
}
function seasonEndPaddock() { // (the last round's points are in: Rookie of the Year, a season more for everyone, the transfer window)
  const p = paddock(), names = champTable(season).map(t => t[0]), out = { y: p.y + 1, roty: null, moves: [] };
  const rk = (season.rookies || []).filter(n => names.includes(n));
  if ((opts.rookies ?? 1) && rk.length) {
    const r = names.find(n => rk.includes(n)), pos = names.indexOf(r) + 1;
    out.roty = season.roty = { name: r, pos }; p.roty.unshift({ y: out.y, name: r, pos, of: names.length, at: Date.now(), s: season.career ? SERIES[career.tier].n : `${season.tracks.length} rounds` }); p.roty.length = Math.min(p.roty.length, 12);
    say(`🔰 Rookie of the year: ${r === 'You' ? 'you' : r}, P${pos} in the championship`, '#9fe0a0'); news(r === 'You' ? `${meName()} is the rookie of the year` : `${r} is the rookie of the year`, `P${pos} in the championship`);
    if (r === 'You' && car) { unlock('roty'); hofTitle('Rookie of the year', `P${pos} of ${names.length}`); }
  }
  for (const n of names) { if (n === 'You') p.you++; else p.exp[n] = expOf(n) + 1; } // (a season more under their belts)
  p.y++;
  const my = season.teams && season.teams.find(t => t.d.includes('You')); if (my) p.mate = my.d.find(d => d !== 'You') || p.mate; // (your teammate stays with you)
  if ((opts.transfers ?? 1) > 0) transferWindow(p, names, out);
  p.moves = out.moves; saveStats();
  if (out.moves.length || out.roty) silly = out;
}
function transferWindow(p, names, out) {
  padTeams();
  const many = opts.transfers === 2, n = names.length, perf = {}, tp = season.tpts || {};
  names.forEach((d, i) => perf[d] = 1 - i / Math.max(1, n - 1)); // (1: the champion, 0: last)
  p.rank = [...p.rank].sort((a, b) => (tp[b] ?? -1) - (tp[a] ?? -1) || p.rank.indexOf(a) - p.rank.indexOf(b)); // (next year's pecking order: this year's teams' table, then the rest as they were)
  const rk = p.rank, moved = new Set([p.mate]), tr = t => rk.indexOf(t) / Math.max(1, rk.length - 1);
  const vets = shuffled(Object.keys(p.team).filter(d => inPaddock(d) && !FRIENDS.includes(d) && d !== p.mate && expOf(d) >= 12 && Math.random() < .6)); // (a veteran or two hangs up the helmet: never a friend)
  for (const d of vets.slice(0, many ? 2 : 1)) {
    const r = ROOKIE_NAMES.find(x => !p.deb.includes(x)); if (!r) break;
    const t = p.team[d]; delete p.team[d]; p.ret.push(d); p.deb.push(r); p.team[r] = t; p.exp[r] = 0; moved.add(r);
    out.moves.push({ k: 'ret', d, r, t });
  }
  const want = many ? 4 + ((Math.random() * 4) | 0) : 1 + ((Math.random() * 3) | 0); // (the ones who did better than their car: up to a better team, swapping seats with someone who did worse)
  const under = names.filter(d => d !== 'You' && p.team[d] && !moved.has(d)).map(d => [d, perf[d] - (1 - tr(p.team[d]))]).filter(x => x[1] > .12).sort((a, b) => b[1] - a[1]);
  for (const [d] of under) {
    if (out.moves.filter(m => m.k === 'swap').length >= want) break;
    if (moved.has(d)) continue;
    const from = p.team[d], fi = rk.indexOf(from), ideal = (1 - perf[d]) * (rk.length - 1);
    for (const t of rk.filter((_, i) => i < fi).sort((a, b) => Math.abs(rk.indexOf(a) - ideal) - Math.abs(rk.indexOf(b) - ideal))) {
      const o = padDrivers(t).filter(x => !moved.has(x)).sort((a, b) => (perf[a] ?? .5) - (perf[b] ?? .5))[0];
      if (!o || (perf[o] ?? .5) > perf[d] - .1) continue;
      p.team[d] = t; p.team[o] = from; moved.add(d); moved.add(o); out.moves.push({ k: 'swap', d, o, from, to: t }); break;
    }
  }
  if (many) for (let k = 0; k < 2; k++) { // (and a surprise or two: a swap out of the blue)
    const free = Object.keys(p.team).filter(d => inPaddock(d) && !moved.has(d)), a = anyOf(free), b = a && anyOf(free.filter(d => p.team[d] !== p.team[a]));
    if (!a || !b) break;
    const ta = p.team[a]; p.team[a] = p.team[b]; p.team[b] = ta; moved.add(a); moved.add(b); out.moves.push({ k: 'swap', d: a, o: b, from: ta, to: p.team[a] });
  }
  out.moves.slice(0, 5).forEach(m => m.k === 'ret' ? news(`${m.d} retires`, `Rookie ${m.r} takes the seat at ${m.t}`) : news(`${m.d} joins ${m.to}`, `From ${m.from}, swapping seats with ${m.o}`));
}
function drawSilly() { // (over the menu, after a championship: Rookie of the Year, and the transfer window)
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const s = silly, mv = s.moves.slice(0, 10), w = 680, h = 150 + Math.max(1, mv.length) * 26 + (s.roty ? 40 : 0), x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  panel(x, y, w, h, 16);
  txt('🔁  THE SILLY SEASON', VW / 2, y + 40, F(22, true), '#fff', 'center');
  txt(`The championship is over: who's going where for season ${s.y + 1}`, VW / 2, y + 62, F(12.5), DIM, 'center');
  let yy = y + 98;
  if (s.roty) { txt(`🔰 Rookie of the year: ${s.roty.name === 'You' ? meTag() : s.roty.name}, P${s.roty.pos} in the championship`, VW / 2, yy, F(14, true), '#9fe0a0', 'center'); yy += 40; }
  if (!mv.length) txt((opts.transfers ?? 1) ? 'No moves: every team keeps its drivers.' : 'Transfers are off (Rules > Championship).', VW / 2, yy, F(13), '#c8ced6', 'center');
  for (const m of mv) {
    ctx.fillStyle = nameCol(m.d); ctx.fillRect(x + 30, yy - 11, 4, 14);
    txt(fitName(m.k === 'ret' ? `👋 ${m.d} retires · 🔰 ${m.r}, a rookie, takes the seat at ${m.t}` : `➜ ${m.d} moves to ${m.to} (from ${m.from}); ${m.o} goes the other way`, w - 70, F(13.5)), x + 42, yy, F(13.5), '#e6e9ee');
    yy += 26;
  }
  button('Continue (Enter)', VW / 2 - 90, y + h - 52, 180, 36, () => silly = null, true);
}
defOpts('rules', 'Championship', 'The paddock', [
  { id: 'transfers', label: 'Transfers', vals: ['Off: new teams every championship', 'A few moves', 'Lots of moves'], def: 1, desc: 'On: the teams last from one championship to the next (and your teammate stays with you). When a championship ends, drivers who did better than their car move up to a better team, swapping seats with someone who did worse; a veteran or two retires, and a rookie takes the seat (never one of the friends). The silly season shows who went where; Records > Paddock has the teams.' },
  { id: 'rookies', label: 'Rookie of the year', vals: OFFON, def: 1, desc: 'Drivers in their first championship are rookies (🔰 in the table: you too, in your first). When a championship ends, the best of them is the rookie of the year.' },
]);
// Grudges (Records > Grudges): every run-in that leaves a driver properly angry is noted: who, with whom, why, and where.
const meTag = () => opts.pname ? opts.pname + ' (you)' : 'You';
function grudgeNote(c, o, v, why) {
  if (simulating || !racing() || !why || v < .25) return;
  const g = c.gNote || (c.gNote = {}); if (step - (g[o.name] ?? -1e9) < 600) return; g[o.name] = step; // (once in ten seconds, per pair)
  const L = stats.grudgeLog || (stats.grudgeLog = []);
  L.unshift({ at: Date.now(), a: c.name, b: o.name, v: +v.toFixed(2), why, t: T.label, lap: Math.min(LAPS, (c.laps || 0) + 1) }); if (L.length > 80) L.length = 80;
}
// The calendar's sky (Championship · custom: the calendar): each round can have its own time of day and weather.
const CAL_T = ['Any time', '☀ Day', '🌄 Dawn', '🌇 Sunset', '🌙 Night'], CAL_W = ['Any weather', 'Dry', '🌧 Rain', '⛅ Changeable', '🌫 Fog'];
const calWxOf = k => (opts.calWx || {})[String(k)] || [0, 0];
function calCycle(k, i) { const v = [...calWxOf(k)]; v[i] = (v[i] + 1) % (i ? CAL_W.length : CAL_T.length); opts.calWx = { ...(opts.calWx || {}), [String(k)]: v }; saveOpts(); }
let wxForce = null; // (this weekend: rain from the start, whatever the time of day; or changeable weather)
function calSky(cw) { // (beginWeekend: the round's sky, over the Weather setting)
  const base = opts.weather, [t, w] = cw, tod = t ? [0, 0, 4, 3, 2][t] : [2, 3, 4].includes(base) ? base : 0, wx = w || (base === 1 ? 2 : base === 5 ? 4 : 1);
  if (wx === 4) opts.weather = tod ? tod : 5; // (fog: a daytime thing; at dawn, the mist)
  else if (wx === 2) { opts.weather = tod ? tod : 1; if (tod) wxForce = { rain: true }; }
  else { opts.weather = tod; if (wx === 3) wxForce = { chg: true }; }
}
function gpLines(g, when) { // (a line for each, up to three; then the rest by name)
  const out = g.slice(0, 3).map(p => `⬇ ${dn(p.name)}: ${p.n} places back${when} (${p.why})`);
  if (g.length > 3) out.push('⬇ Grid penalties too for ' + andList(g.slice(3).map(p => dn(p.name))));
  return out;
}
function qNotes() { // (under the qualifying sheet: the grid penalties to come, parc fermé)
  const out = season && (opts.gridPen ?? 1) ? gpLines(gridPensFor(season.round), ' on the grid') : [];
  if (pfOn()) out.push(`🔒 Parc fermé: the setup is ${(opts.parcFerme ?? 1) === 1 ? 'locked' : 'frozen'} for the race`);
  return out;
}
function seasonNotes() { // (under the championship table: Rookie of the Year, the grid penalties for the next round)
  const out = [];
  if (season.over && season.roty) out.push(`🔰 Rookie of the year: ${dn(season.roty.name)}, P${season.roty.pos}`);
  if (!season.over) out.push(...gpLines(gridPensFor(season.round + 1), ' on the next grid'));
  return out;
}
function beginWeekend() { // one race meeting: qualifying (none, one session, or a knockout), a sprint maybe, then the race
  trk = { rub: [0, .35, 1][opts.rubStart ?? 1], mar: 0 }; // (the track: as green or rubbered-in as the rules say; no marbles yet)
  weekend = { mode, two: opts.format === 4 && mode !== 'trial', phase: mode === 'trial' ? 'gp' : ['gp', 'sprint', 'elim'][opts.format] || 'gp',
              ...(season ? season.drivers : pickDrivers(mode === 'race' ? opts.rivals : mode === 'spectate' ? opts.field : 0, mode === 'race')) };
  weekend.teams = opts.teams === 0 ? null : season ? season.teams || (season.teams = makeTeams(season.drivers.lineup, season.mode === 'race')) : makeTeams(weekend.lineup, mode === 'race');
  if (season && gpEng() && season.mode === 'race') { weekend.engL = season.engL ?? 1; if (weekend.engL < .25) { weekend.engL = season.engL = 1; gridPen('You', GP_ENG(), 'a new engine', true); } } // (your engine, from the last round: worn out, a new one)
  if (!season && opts.rival === 2 && mode === 'race') weekend.rival = pickRival(weekend);
  if (season && opts.rival !== 0 && !season.rival && season.mode === 'race') season.rival = pickRival(season.drivers);
  if (season) saveSeason(); // (so it can be resumed from this round)
  const fc = forecast && forecast.key === fcKey() && !forecast.used ? forecast : null; // (the forecast's weekend: the weather it gave)
  opts.weather = opts.wx === WX_RANDOM ? (fc ? fc.weather : rollWx()) : opts.wx; // Random weather is rolled per race weekend
  wxForce = null; { const cw = season && season.calWx && season.calWx[season.round]; if (cw && (cw[0] || cw[1])) calSky(cw); } // (a calendar round's own sky)
  if (chal && rxIds.includes(chal.def.id)) rxSky(); // (rallycross: the snow and the rain, rolled for the meeting)
  weekend.fc = fc; if (fc) { fc.used = true; forecast = null; } // (a new forecast for the next race)
  if (T.nightRace && [0, 3, 4].includes(opts.weather)) opts.weather = 2; // (a night race: always under the lights)
  todRoll(); // (Rules > Weather > Time of day: random, maybe)
  if (T.look !== lookKey(opts.weather)) { const g = [ghost, ghostTime, cam]; lookWx = opts.weather; loadTrack(tRef(T), T.rev); lookWx = null; [ghost, ghostTime, cam] = g; } // (a sunset or a dawn, or another day: the scenery painted again for it)
  initWeather();
  grid = null;
  const n = weekend.lineup.length + (mode === 'race' ? 1 : 0);
  if (opts.quali === 2 && n >= 4) { // knockout: Q1 everyone, Q2 the quickest ~3/4 (at most 15), Q3 the top half (at most 10)
    const q3 = clamp(Math.round(n / 2), 2, 10), q2 = clamp(Math.round(n * .75), q3 + 1, Math.min(n - 1, q3 + 5));
    weekend.ko = { s: 0, cut: [q2, q3], field: [[...weekend.lineup, ...(mode === 'race' ? ['You'] : [])]], out: [] };
  }
  if ((opts.practice | 0) && mode === 'race' && !season?.career) { weekend.prac = true; mode = 'quali'; reset(); } // practice first
  else if (opts.quali && mode === 'race') { mode = 'quali'; reset(); } // you drive a qualifying session first
  else if (opts.quali && mode === 'spectate') finishQuali(null);   // spectators just see the result
  else reset();
}
const qualiLaps = () => weekend && weekend.ko ? 2 : opts.qLaps ?? QUALI_LAPS; // (a knockout session is shorter: 2 laps)
// Practice (the Race tab): a timed session before qualifying (or the race): try the track, your setup (Pause > Setup) and the
// tyres; at the end, the timesheet (the others' times worked out like qualifying's, a little slower: more fuel, less rubber).
const PRAC_MIN = [0, 3, 5, 10];
const inPractice = () => mode === 'quali' && weekend && weekend.prac;
function finishPractice() {
  const ref = weekend.ref ?? (weekend.ref = refLap()), best = bestValid();
  weekend.pracRes = [...weekend.lineup.map(name => ({ name, s: 0, col: nameCol(name), t: ref * 1.012 / weekend.pace[name] * rnd(.996, 1.02) })), { name: 'You', s: 0, col: myCol(), t: best ?? Infinity }].sort((a, b) => a.t - b.t);
  weekend.pracShow = true; mode = 'qresult';
  const p = weekend.pracRes.findIndex(r => r.name === 'You') + 1; if (best) radio(`End of practice. Your best: ${best.toFixed(2)}, P${p} on the timesheet.`);
}
function finishQuali(yourTime) { // AI laps are a simulated reference lap scaled by each driver's pace
  const race = weekend.mode === 'race', ko = weekend.ko, s = ko ? ko.s : 0, ref = weekend.ref ?? (weekend.ref = refLap());
  const field = ko ? ko.field[s] : [...weekend.lineup, ...(race ? ['You'] : [])]; // (who's in this session)
  const res = field.map(name => ({ name, s, col: name === 'You' ? myCol() : nameCol(name), t: name === 'You' ? yourTime ?? Infinity
    : ref * [1, .997, .994][s] / (weekend.pace[name] * formK(name)) / (persona(name).quali || 1) * rnd(.995, 1.012) })); // (the track gets quicker each session)
  res.sort((a, b) => a.t - b.t);
  if (ko) { // knockout: the slowest are out, and their grid slots are settled
    const cut = s < 2 ? ko.cut[s] : res.length;
    res.forEach((r, i) => r.ko = i >= cut);
    if (s < 2) ko.field[s + 1] = res.slice(0, cut).map(r => r.name);
    ko.out[s] = res.slice(cut);
    weekend.quali = [...res, ...ko.out.slice(0, s).reverse().flat()]; // this session, then the earlier knockouts (Q2's, then Q1's)
  } else weekend.quali = res;
  grid = weekend.quali.map(r => r.name);
  if (race && (!ko || s === 2) && !weekend.prac) weekend.pf = true; // (parc fermé, from now on: see pfOn)
  if (race && (!ko || s === 2) && grid[0] === 'You') { weekend.pole = true; stats.poles++; unlock('pole'); if (ko) unlock('q3'); saveStats(); }
  mode = 'qresult';
  if (race && (!ko || s === 2) && !weekend.prac) paSay('pole', { a: paName(grid[0]) }, 4); // (over the loudspeakers)
}
function qualiNext() { // from a qualifying result: the next knockout session (you drive it if you're still in), or the race
  if (weekend.pracShow) { weekend.pracShow = false; weekend.prac = false; if (opts.quali) { mode = 'quali'; reset(); } else { mode = weekend.mode; reset(); } return; } // (after practice: qualifying, or the race)
  const ko = weekend.ko;
  if (ko && ko.s < 2) { ko.s++; if (ko.field[ko.s].includes('You')) { mode = 'quali'; reset(); } else finishQuali(null); return; }
  mode = weekend.mode; reset();
}
// Two races (Format): race 1 from the qualifying grid, then race 2 with race 1's top finishers in reverse order on the grid
// (Rules > Race weekend: how many are reversed, and race 2's length). Both races score full points.
const twoRaces = () => weekend && weekend.two && racing();
// Driver swaps (Rules > Race weekend): in an endurance race every car has two drivers, who swap at the pit stops (every
// stop, or every other one); a swap adds a few seconds to the stop. The timing tower shows who's driving. Optionally, each
// driver has to drive a minimum share of the race, or it's a penalty at the finish. (Your stints: you drive them all,
// under both names.)
const SWAP_T = () => [120, 180, 300][opts.swapT ?? 1];
const swapsOn = () => endur && (opts.swaps ?? 1) !== 0;
const drvName = c => c.drv && c.co ? c.co : c.name; // (who's driving this car now)
function giveCoDrivers() { // (at the start of an endurance race: a co-driver for every car, from drivers who aren't racing)
  const pool = shuffled(NAMES.filter(n => !cars.some(c => c.name === n)));
  let k = 0; cars.forEach(c => { c.co = c === car && (opts.coName || '').trim() ? opts.coName.trim() : pool[k++ % Math.max(1, pool.length)] || 'Co-driver'; c.drv = 0; c.dt = [0, 0]; });
}
const swapDue = c => swapsOn() && !(c.owe && c.owe.kind === 'sg') && ((opts.swaps ?? 1) === 1 || c.stops % 2 === 0);
function startRace2() { weekend.r1Res = result().map(c => ({ name: c.name, out: c.out })); weekend.phase = 'race2'; paused = false; reset(); }
function startGP() { // after the sprint: the Grand Prix, from the qualifying grid (the sprint's points count with the GP's)
  weekend.sprintRes = result().map(c => ({ name: c.name, out: c.out }));
  weekend.phase = 'gp'; paused = false; reset();
}
function trackIdx(c) { // nearest centreline sample, looking near where the car already was so a crossing can't swap roads
  let bi = c.idx, bd = Infinity;
  for (let k = -40; k <= 40; k++) { const i = (c.idx + k + N) % N, d = (P[i].x - c.x) ** 2 + (P[i].y - c.y) ** 2; if (d < bd) { bd = d; bi = i; } }
  return bd < 260 * 260 ? bi : nearestIdx(c.x, c.y); // (miles away, e.g. after a big shortcut: search everywhere)
}
const freshCp = () => [0, 0, 0, bridge ? 0 : 1]; // quarter-lap checkpoints, plus the loop on a track with a bridge
const levelOf = c => !bridge ? 0 : bridge.upper.has(c.idx) ? 1 : bridge.under.has(c.idx) ? -1 : 0; // on the bridge / under it
const apart = (a, b) => a.level * b.level === -1; // one on the bridge, one underneath: they can't touch
function nearestIdx(x, y) {
  let bi = 0, bd = Infinity;
  for (let i = 0; i < N; i++) { const d = (P[i].x - x) ** 2 + (P[i].y - y) ** 2; if (d < bd) { bd = d; bi = i; } }
  return bi;
}
function refLap(dry) { // one lone full-pace AI flying lap (current track, weather and difficulty), run off-screen (dry: ignore the weather)
  const keep = { cars, ais, car, parts, wet, wx: opts.weather }, c = newCar(backIdx(55), 0, '#000', '');
  c.cfg = { skill: 1, off: 0 }; cars = [c]; ais = [c]; car = null; simulating = true;
  if (dry) { wet = 0; opts.weather = 0; }
  let crossings = 0, t0 = 0, lap = 60;
  for (let s = 0; s < 60 * 150; s++) {
    c.tyre = 1; aiDrive(c);
    const bi = trackIdx(c), wrapped = bi - c.idx < -N / 2; c.idx = bi;
    if (wrapped && ++crossings === 2) t0 = s;                     // 1st crossing = standing start, 2nd starts the flying lap
    if (wrapped && crossings === 3) { lap = (s - t0) / 60; break; }
  }
  ({ cars, ais, car, parts, wet } = keep); opts.weather = keep.wx; simulating = false; sk.clearRect(0, 0, W, H);
  return lap;
}
