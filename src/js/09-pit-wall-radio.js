// ---- Pit wall radio (Options > Commentary > AI radio): the other teams' radio as the TV feed plays it, both sides: the
// engineer and the driver. "Box, box." "Copy." The pit calls (the moment a team decides to bring its car in: tyres, the
// undercut, the safety car, the rain, repairs, a penalty to serve), push and defend in a close fight, staying out on old
// tyres, saving fuel, penalties, the win, a failure. In the ticker, or a TEAM RADIO box (bottom left), read out if you like.
// The TV feed picks the interesting ones: the front of the field, the cars around you or the camera, your rival, your teammate.
defOpts('opts', 'Commentary', 'AI radio', [
  { id: 'pitRadio', label: 'Pit wall radio', vals: ['Off', 'In the ticker', 'On screen', 'On screen and voice'], def: 2, desc: 'The other teams\' radio as on the TV feed, both sides: the engineer and the driver ("Box, box." "Copy."). Pit calls, push and defend in a close fight, penalties, the safety car, the rain, the win. On screen: a TEAM RADIO box, bottom left. Voice: read out too.' },
  { id: 'pitRadioN', label: 'Pit wall: how often', vals: ['Now and then', 'Often'], def: 0, en: () => (opts.pitRadio ?? 2) > 0, desc: 'At most one exchange a minute, or one every 25 seconds (a win and a failure always get through).' },
  { id: 'radioFx', label: 'Radio crackle', vals: OFFON, def: 1, desc: 'A burst of static at the start and the end of every radio message: your engineer, the other drivers, the pit walls.' },
]);
const PWR = { // [who, alternatives] per line: e = the engineer, d = the driver. {b} another driver, {g} a gap, {n} {w} a penalty, {p} a place, {cmp} tyres
  box: [[['e', ['Box, box. Box this lap.', 'Box this lap, box this lap.', 'Box, box, box.']], ['d', ['Copy.', 'Copy, boxing.', 'Understood.', 'Finally!']]],
    [['e', ['Box this lap. {cmp} ready.', 'OK, box this lap. We go {cmp}.']], ['d', ['Copy that.', 'OK, coming in.', 'Copy. Make it a quick one.']]],
    [['d', ['These tyres are done. Box?', 'I have no grip left. Can we box?']], ['e', ['Copy. Box this lap.', 'Understood. Box, box.']]]],
  under: [[['e', ['Box now. We go for the undercut on {b}.', 'Box this lap. Undercut on {b}.']], ['d', ['Copy. Let us do it.', 'Copy. Have the tyres ready.']]]],
  scBox: [[['e', ['Safety car! Box, box, box!', 'Safety car. Box this lap, cheap stop.']], ['d', ['Copy, boxing!', 'Copy. Good call.']]]],
  wets: [[['e', ['It is getting wetter. Box for {cmp}.', 'Box this lap for {cmp}.']], ['d', ['Copy. About time!', 'Yes, box. I am sliding everywhere.']]]],
  slicks: [[['e', ['The track is drying. Box for slicks.', 'Box, box. Slicks this time.']], ['d', ['Copy, finally!', 'Are you sure? Turn one is still wet.']]]],
  repair: [[['e', ['Box this lap. We will change the nose.', 'Box, box. We need to look at the damage.']], ['d', ['Copy. Sorry, guys.', 'Copy. The car is pulling left.']]]],
  serve: [[['e', ['Box this lap to serve the penalty.', 'Penalty: box this lap to serve it.']], ['d', ['Copy.', 'Unbelievable. Copy.']]]],
  push: [[['e', ['{b} is {g} ahead. Push now, this is the moment.', 'Gap to {b}, {g}. You have the pace.', '{b} is struggling. {g} ahead. Go!']], ['d', ['Copy, pushing.', 'I am pushing!', 'I know, I know.', 'Copy.']]]],
  defend: [[['e', ['{b} is {g} behind and closing. Defend.', '{b} behind, {g}. Protect the inside.']], ['d', ['I can see them. I am on it.', 'Copy.', 'Tell me something I do not know.']]]],
  fresher: [[['e', ['{b} is on fresher tyres. Do not fight too hard.', '{b} is on much newer tyres. Let them go, we race the others.']], ['d', ['Copy.', 'No way. I am keeping this place.']]]],
  stay: [[['e', ['Stay out, stay out. We go to the end.', 'Stay out. Two laps, you can do it.']], ['d', ['The tyres are finished!', 'Copy. Easy on the rears.', 'Are you sure about this?']]]],
  fuel: [[['e', ['We need to save fuel. Lift and coast.', 'Fuel target minus one. Lift and coast, please.']], ['d', ['Copy, lifting.', 'How much do we need to save?', 'Copy.']]]],
  sc: [[['e', ['Safety car, safety car. Stay above the delta.', 'Safety car deployed. Keep the tyres warm.']], ['d', ['Copy.', 'Copy. Are we boxing?']]]],
  rain: [[['e', ['Rain expected in a lap or so.', 'Rain is coming. Stay out on these for now.']], ['d', ['It is already spitting at turn one.', 'Copy.']]],
    [['d', ['It is raining here! Box?', 'It is getting slippery out here.']], ['e', ['Stay out for now. Stay out.', 'Copy. We are watching the radar.']]]],
  penalty: [[['e', ['We have a {n} second penalty. For {w}.', '{n} second penalty, for {w}.']], ['d', ['What?! That is ridiculous!', 'Copy.', 'Are you serious? He moved!']]]],
  fastest: [[['e', ['Purple sector, purple sector! Fastest lap!', 'Fastest lap. Great job.']], ['d', ['Copy. The car feels great.', 'Copy.']]]],
  win: [[['e', ['P1! P1! You have won it!', 'Yes! You are the winner! Fantastic job!']], ['d', ['Yes! Yes! Thank you, guys!', 'Get in there! What a car!', 'We did it! Thank you!']]]],
  podium: [[['e', ['P{p}, great job. Great points.', 'P{p}. Well done today.']], ['d', ['Thanks, guys. Good points.', 'I wanted more today.', 'Copy. Thank you all.']]]],
  engine: [[['e', ['Stop the car, stop the car. We have a problem.', 'Retire the car, retire the car.']], ['d', ['No! No, no, no.', 'Copy. I am so sorry, guys.']]]],
};
let pw = null, pwAt = -1e9, pwQ = [], pwRainOn = false, pwFastN = '', pwScOn = false; // (pw: the exchange on air { c, lines: [{ who, t, at, len }], until })
let pipRect = null, crackleBuf = null; // (pipRect: where the onboard mini-view is, this frame)
const pwK = () => opts.pitRadio ?? 2;
function radioCrackle(dur = .16, vol = .05) { // a burst of radio static
  if (!ac || muted || !(opts.radioFx ?? 1)) return;
  if (!crackleBuf) { const n = ac.sampleRate; crackleBuf = ac.createBuffer(1, n, n); const d = crackleBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .07 ? 1 : .3); }
  const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = crackleBuf; bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = .9;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * volOf('volFx'), t + .015); g.gain.setTargetAtTime(0, t + dur * .7, .03);
  s.connect(bp).connect(g).connect(ac.destination); s.start(t, Math.random() * .6); s.stop(t + dur + .25);
}
function pwInterest(c) { // (how likely the TV feed is to play this car's radio: 0 to 1)
  const order = standings(), i = order.indexOf(c), me = car && !car.out ? order.indexOf(car) : -1, eye = watching() ? specTarget : car;
  let k = i < 3 ? 1 : i < 6 ? .6 : .3;
  if (me >= 0 && Math.abs(i - me) <= 2) k += .5;
  if (eye && Math.hypot(c.x - eye.x, c.y - eye.y) < 900) k += .4;
  if (c === specTarget && watching()) k += 1;
  if (car && (mates(c, car) || rivalCar() === c)) k += .6;
  return Math.min(1, k);
}
function pwRadio(c, kind, v = {}, force = false) { // play an exchange (or queue it, if forced while another is on air); false if it isn't played
  const k = pwK();
  if (!k || !c || c === car || !c.cfg || !racing() || simulating || !PWR[kind]) return false;
  if (!force && (step - pwAt < 60 * [60, 25][opts.pitRadioN ?? 0] || (pw && step < pw.until))) return false;
  if (force && pw && step < pw.until && pw.force) { if (pwQ.length < 2) pwQ.push([c, kind, v]); return true; }
  pwAt = step; aiRadioAt = step; // (the drivers' own radio waits its turn)
  const sub = s => s.replace(/\{(\w+)\}/g, (m, key) => v[key] == null ? m : typeof v[key] === 'object' ? (v[key] === car ? opts.pname || `the number ${opts.num} car` : v[key].name) : v[key]);
  const ex = anyOf(PWR[kind]), lines = []; let at = step + 20;
  for (const [who, alts] of ex) { const t = sub(anyOf(alts)), len = Math.round(50 + t.length * 3.4); lines.push({ who, t, at, len }); at += len + 12; }
  if (k === 1) { for (const L of lines) say(`📻 ${L.who === 'e' ? c.name + "'s engineer" : c.name}: "${L.t}"`, '#b8e0ff'); pw = null; return true; }
  pw = { c, lines, until: at + 150, force, kind };
  if (k === 3 && VOICE_OK) { const [a, b] = lines, vo = L => L.who === 'e' ? 'pw' : 'air'; speak(a.t, force ? 2.2 : 1.3, vo(a), b ? { text: b.t, who: vo(b) } : null); }
  else radioCrackle();
  return true;
}
function pwTick() { // (twice a second in a race) what the pit walls are saying
  const k = pwK(); if (!k || !racing() || simulating || finished) return;
  if (pwQ.length && !(pw && step < pw.until)) { const [c, kind, v] = pwQ.shift(); if (!c.out || kind === 'engine') pwRadio(c, kind, v, true); }
  if (step < GO + 60 * 8 || redFlag) return;
  for (const c of ais) { // the pit calls: the moment a team decides to bring its car in
    const plan = !!c.pitPlan && !c.pitting && !c.inPit && !c.out && !c.done;
    if (plan && !c.pwPlan && Math.random() < pwInterest(c)) {
      const order = standings(), a = order[order.indexOf(c) - 1], under = a && !a.pitting && Math.abs(a.maxS - c.maxS) < N / 2 && c.gap - a.gap < 2 && c.gap - a.gap > 0 && c.tyre > .3;
      const kind = c.owe ? 'serve' : sc ? 'scBox' : wrongTyres(c) ? (cmpOf(c).rain ? 'slicks' : 'wets') : c.dmg > .35 ? 'repair' : under ? 'under' : 'box';
      pwRadio(c, kind, { b: a, cmp: cmpOn() ? CMP[pickCmp(c)].n.toLowerCase() + 's' : 'the new set' });
    }
    c.pwPlan = plan;
  }
  if (sc && !pwScOn) { pwScOn = true; const c = standings().find(o => o.cfg && !o.out && !o.done && !o.pitPlan); if (c) pwRadio(c, 'sc'); } else if (!sc) pwScOn = false;
  if (rainOn !== pwRainOn) { pwRainOn = rainOn; if (rainOn) { const c = standings().find(o => o.cfg && !o.out && !o.done); if (c && Math.random() < .7) pwRadio(c, 'rain'); } }
  if (raceFast.name && raceFast.name !== pwFastN) { const c = cars.find(o => o.name === raceFast.name); pwFastN = raceFast.name; if (c && c.cfg && c.laps > 1 && Math.random() < .4 * pwInterest(c)) pwRadio(c, 'fastest'); }
  if (step - pwAt < 60 * [60, 25][opts.pitRadioN ?? 0] || (pw && step < pw.until) || sc || fcy || Math.random() > .25) return;
  const order = standings().filter(c => !c.out && !c.done), same = (a, b) => Math.abs(a.maxS - b.maxS) < N / 2, left = c => LAPS - c.laps;
  const fights = [];
  for (let i = 1; i < order.length; i++) {
    const a = order[i - 1], b = order[i], g = b.gap - a.gap;
    if (!same(a, b) || a.pitting || b.pitting || a.inPit || b.inPit || g < .25) continue;
    if (b.cfg && g < 1 && (left(b) <= 5 || Math.random() < .3)) fights.push([b, 'push', { b: a, g: g.toFixed(1) }, g]);
    if (a.cfg && g < .7) fights.push([a, b.tyre > a.tyre + .25 && wearOn() ? 'fresher' : 'defend', { b, g: g.toFixed(1) }, g]);
  }
  for (const c of order) {
    if (c.cfg && wearOn() && !endur && c.tyre < .3 && !c.pitPlan && left(c) <= 2 && left(c) > 0) fights.push([c, 'stay', {}, .5]);
    if (c.cfg && endur && c.fuelSave && !c.pwFuel) { c.pwFuel = true; fights.push([c, 'fuel', {}, .5]); }
  }
  fights.sort((p, q) => p[3] - q[3]);
  for (const [c, kind, v] of fights) if (Math.random() < pwInterest(c)) { pwRadio(c, kind, v); break; }
}
function pwReset() { pw = null; pwAt = -1e9; pwQ = []; pwRainOn = rainOn; pwFastN = ''; pwScOn = false; for (const c of cars) { c.pwPlan = false; c.pwFuel = false; } }
function drawPitRadio(spec) { // the TEAM RADIO box: bottom left, above the ticker (or above the onboard mini-view, if that's on the left)
  if (!pw || step >= pw.until || pwK() < 2) return;
  const c = pw.c, lines = pw.lines.filter(L => step >= L.at); if (!lines.length) return;
  const w = 372, h = 34 + pw.lines.length * 21, x = 12;
  const base = (spec ? VH - 78 : touchDriving() ? touchLayout().top - 8 : VH - 16) - (opts.hudFeed !== 0 ? 108 : 8);
  const bottom = pipRect && pipRect.x < VW / 2 ? Math.min(base, pipRect.y - 10) : base, y = bottom - h;
  const a = clamp(Math.min((step - pw.lines[0].at) / 12, (pw.until - step) / 25), 0, 1);
  ctx.globalAlpha = a;
  panel(x, y, w, h, 10); ctx.fillStyle = weekend && weekend.teams && c.team >= 0 && c.team != null ? teamCol(c.team) : c.col; ctx.fillRect(x, y, 5, h);
  txt('📻 TEAM RADIO', x + 16, y + 20, F(11, true), INFO);
  const pos = standings().indexOf(c) + 1;
  txt(`${dn(c.name).toUpperCase()}${pos ? ' · P' + pos : ''}`, x + 120, y + 20, F(12, true), '#fff');
  const on = lines.find(L => step < L.at + L.len); // (on air: the waveform moves)
  for (let i = 0; i < 9; i++) { const bh = on ? 3 + Math.abs(Math.sin(step * .31 + i * 1.7) * Math.sin(step * .13 + i)) * 13 : 2; ctx.fillStyle = on ? (on.who === 'e' ? '#8fb8de' : '#fff') : 'rgba(255,255,255,.35)'; ctx.fillRect(x + w - 70 + i * 6, y + 14 - bh / 2, 3, bh); }
  lines.forEach((L, i) => {
    const yy = y + 42 + i * 21, k = clamp((step - L.at) / 10, 0, 1); ctx.globalAlpha = a * k;
    txt(L.who === 'e' ? 'ENGINEER' : dn(c.name).toUpperCase().slice(0, 10), x + 16, yy, F(10, true), L.who === 'e' ? '#8fb8de' : c.col === '#000' ? '#ddd' : '#e9eef3');
    txt(fitName(L.t, w - 112, F(13)), x + 96, yy, F(13), L.who === 'e' ? '#cfe2f5' : '#fff');
  });
  ctx.globalAlpha = 1;
}
// ---- Ghost codes: your best time-trial lap as a short text code a friend can paste in and race ----
// Bytes: version, track-name hash, lap time (1/100 s), frame count, start x/y, then every GHOST_STEP frames the
// car's movement (2 signed bytes) and heading (1 byte), then the driver's name and its length. URL-safe base64.
const GHOST_STEP = 4;
// Friends' ghosts: every code you add is kept (in this browser); in time trial all of them on this track and layout (up to 8,
// the quickest) race with you at once, each in its own colour and with its name over it. Records > Ghosts manages them.
const FG_KEY = 'miniRacerFriendGhosts', FG_MAX = 8, FG_COLS = ['#9cf', '#ff9ec4', '#a8f08a', '#ffd76a', '#c9a0ff', '#7fe8e0', '#ffb07a', '#e8e8e8'];
let friendG = []; // (decoded: { code, track, rev, name, time, frames, on, beaten })
const friendsHere = () => (opts.ghFriends ?? 1) ? friendG.filter(g => g.on && TRACKS[g.track] === T && !!g.rev === !!T.rev).sort((a, b) => a.time - b.time).slice(0, opts.ghMax ?? FG_MAX) : [];
const ghostCol = g => FG_COLS[friendsHere().indexOf(g) % FG_COLS.length] || FG_COLS[0];
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function saveFriends() { try { localStorage.setItem(FG_KEY, JSON.stringify(friendG.map(g => ({ c: g.code, on: g.on ? 1 : 0 })))); } catch (e) {} }
const nameHash = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) & 0xffff, 7);
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => [...atob(s.replace(/-/g, '+').replace(/_/g, '/'))].map(ch => ch.charCodeAt(0));
function ghostBody(frames, time) { // everything but the name (added when the code is shared)
  const b = [1], u16 = v => b.push(v >> 8 & 255, v & 255);
  let px = Math.round(frames[0][0]), py = Math.round(frames[0][1]);
  const hd = a => Math.round((wrapA(a) + Math.PI) / (2 * Math.PI) * 256) & 255;
  u16(nameHash(T.label)); u16(Math.round(time * 100)); u16(frames.length); u16(px); u16(py); b.push(hd(frames[0][2]));
  for (let i = GHOST_STEP; i < frames.length; i += GHOST_STEP) { // running totals, so rounding never drifts
    const dx = clamp(Math.round(frames[i][0]) - px, -127, 127), dy = clamp(Math.round(frames[i][1]) - py, -127, 127);
    px += dx; py += dy; b.push(dx & 255, dy & 255, hd(frames[i][2]));
  }
  return b;
}
// Version 2 codes ("MR2-", about a quarter the length): a point every 6 frames, storing only how the car's movement
// and heading CHANGE from one point to the next (tiny numbers), grouped by kind and squeezed with the browser's
// built-in compression. Played back along a smooth curve through the points. (Old "MR1-" codes still load.)
const GHOST_STEP2 = 10, GHOST_HQ = 128; // a point every 10 frames, heading in 128 steps (tested: under 1px off on average)
function ghostBody2(frames, time) { // everything but the name (added when the code is shared), uncompressed
  const hd = a => Math.round((wrapA(a) + Math.PI) / (2 * Math.PI) * GHOST_HQ) % GHOST_HQ;
  const head = [2], u16 = v => head.push(v >> 8 & 255, v & 255), DX = [], DY = [], DH = [];
  let px = Math.round(frames[0][0]), py = Math.round(frames[0][1]), vx = 0, vy = 0, ph = hd(frames[0][2]);
  u16(nameHash(T.label)); u16(Math.round(time * 100)); u16(frames.length); u16(px); u16(py); head.push(ph);
  for (let i = GHOST_STEP2; i < frames.length; i += GHOST_STEP2) { // (running totals, so rounding never drifts)
    const ddx = clamp(Math.round(frames[i][0]) - px - vx, -127, 127), ddy = clamp(Math.round(frames[i][1]) - py - vy, -127, 127);
    vx += ddx; vy += ddy; px += vx; py += vy;
    const dh = ((hd(frames[i][2]) - ph + GHOST_HQ * 1.5) % GHOST_HQ) - GHOST_HQ / 2; ph = (ph + dh + GHOST_HQ) % GHOST_HQ;
    DX.push(ddx & 255); DY.push(ddy & 255); DH.push(dh & 255);
  }
  return [...head, ...DX, ...DY, ...DH];
}
async function squeeze(bytes, undo) { // deflate / inflate with the browser's CompressionStream
  const s = undo ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw'), w = s.writable.getWriter();
  w.write(new Uint8Array(bytes)); w.close();
  return [...new Uint8Array(await new Response(s.readable).arrayBuffer())];
}
async function ghostDecode(code) {
  const s = code.replace(/\s/g, '');
  if (s.startsWith('MR2-')) {
    let b; try { b = s[4] === '~' ? unb64(s.slice(5)) : await squeeze(unb64(s.slice(4)), true); } catch (e) { return null; }
    const nl = b[b.length - 1], end = b.length - 1 - nl;
    if (b[0] !== 2 || end < 12) return null;
    let p = 1; const u16 = () => (b[p++] << 8) | b[p++], s8 = v => v > 127 ? v - 256 : v;
    const hash = u16(), time = u16() / 100, len = u16(), x0 = u16(), y0 = u16(), h0 = b[p++];
    let track = TRACKS.findIndex(t => nameHash(t.name) === hash), rev = false;
    if (track < 0) { track = TRACKS.findIndex(t => nameHash(t.name + ' Reverse') === hash); rev = true; }
    const S = (end - p) / 3;
    if (track < 0 || !len || S !== Math.floor(S)) return null;
    const pts = [[x0, y0, h0]]; let x = x0, y = y0, vx = 0, vy = 0, h = h0;
    for (let k = 0; k < S; k++) { vx += s8(b[p + k]); vy += s8(b[p + S + k]); x += vx; y += vy; h = (h + s8(b[p + 2 * S + k]) + GHOST_HQ) % GHOST_HQ; pts.push([x, y, h]); }
    const name = new TextDecoder().decode(new Uint8Array(b.slice(end, end + nl))) || 'Friend';
    const ang = hh => hh / GHOST_HQ * 2 * Math.PI - Math.PI, P2 = i => pts[clamp(i, 0, pts.length - 1)], frames = [];
    for (let f = 0; f < len; f++) { // a smooth (Catmull-Rom) curve through the points, heading blended between them
      const k = Math.min(pts.length - 1, f / GHOST_STEP2), i = Math.floor(k), t = k - i, t2 = t * t, t3 = t2 * t;
      const [a, b1, c, d] = [P2(i - 1), P2(i), P2(i + 1), P2(i + 2)];
      const cr = (q0, q1, q2, q3) => .5 * (2 * q1 + (-q0 + q2) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * t2 + (-q0 + 3 * q1 - 3 * q2 + q3) * t3);
      frames.push([cr(a[0], b1[0], c[0], d[0]), cr(a[1], b1[1], c[1], d[1]), ang(b1[2]) + wrapA(ang(c[2]) - ang(b1[2])) * t]);
    }
    return { track, rev, name, time, frames };
  }
  let b;
  if (!s.startsWith('MR1-')) return null;
  try { b = unb64(s.slice(4)); } catch (e) { return null; }
  const nl = b[b.length - 1], end = b.length - 1 - nl;
  if (b[0] !== 1 || end < 11) return null;
  let p = 1; const u16 = () => (b[p++] << 8) | b[p++], s8 = () => { const v = b[p++]; return v > 127 ? v - 256 : v; };
  const hd = () => b[p++] / 256 * 2 * Math.PI - Math.PI;
  const hash = u16(), time = u16() / 100, len = u16(), pts = [[u16(), u16(), hd()]]; // (the hash says which track, and which way round)
  let track = TRACKS.findIndex(t => nameHash(t.name) === hash), rev = false;
  if (track < 0) { track = TRACKS.findIndex(t => nameHash(t.name + ' Reverse') === hash); rev = true; }
  if (track < 0 || !len) return null;
  while (p + 2 < end) { const [x, y] = pts[pts.length - 1]; pts.push([x + s8(), y + s8(), hd()]); }
  const name = new TextDecoder().decode(new Uint8Array(b.slice(end, end + nl))) || 'Friend';
  const frames = []; // one point per frame again, blended between the samples
  for (let f = 0; f < len; f++) {
    const k = Math.min(pts.length - 1, f / GHOST_STEP), i = Math.floor(k), t = k - i, a = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
    frames.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + wrapA(c[2] - a[2]) * t]);
  }
  return { track, rev, name, time, frames };
}
function saveBestGhost(lt, frames) { // keep your best-ever time-trial lap on this track, ready to share
  const key = 'miniRacerGhost_' + T.label;
  try {
    const best = JSON.parse(localStorage.getItem(key));
    if (!best || lt < best.t) localStorage.setItem(key, JSON.stringify({ t: lt, v: 2, body: b64(ghostBody2(frames, lt)) }));
  } catch (e) {}
}
function clearKeys() { for (const k in keys) keys[k] = false; } // a prompt swallows the key-up events
function askName() { // your driver name (shown in the timing tower, results, and on your ghost)
  const n = prompt('Your driver name (up to 12 letters):', opts.pname || '');
  clearKeys();
  if (n !== null && n.trim()) { opts.pname = n.trim().slice(0, 12); saveOpts(); }
  return opts.pname;
}
// Borrowed settings: a challenge or a career race races with its own settings, and yours are put back afterwards (while
// they're borrowed, saving writes yours, not the borrowed ones)
let tmpPrev = null;
const saveOpts = () => { try { localStorage.setItem('miniRacerOpts4', JSON.stringify(tmpPrev ? { ...opts, ...tmpPrev } : opts)); } catch (e) {} };
function useOpts(over) { restoreOpts(); tmpPrev = {}; for (const k in over) { tmpPrev[k] = opts[k]; opts[k] = over[k]; } }
function restoreOpts() { if (!tmpPrev) return; const p = tmpPrev; tmpPrev = null; Object.assign(opts, p); saveOpts(); }
let typed = ''; // (the last few keys typed on the menu, for the secret code)
function toggleClassic() { // Classic art: the original flat look for the track, scenery and cars
  opts.classic = opts.classic ? 0 : 1; saveOpts();
  if (menuTab === 'records') setTab(prevTab); carSprites.clear(); // (typing it presses A, which opens the records)
  loadTrack(tRef(T), T.rev);
  toasts.push({ t: opts.classic ? '🕹  Classic art' : '🎨  New art', sub: opts.classic ? 'The original look (change it back in Options: Graphics)' : 'The new look', at: performance.now() });
}
async function shareGhost() {
  if (T.mir) { flash = 'Ghost codes are for the normal layouts: switch Mirror mode off (Rules > Tracks)'; flashT = 200; return; }
  if (T.gen || T.custom) { flash = T.gen ? `Ghost codes are for the built-in tracks: share the seed (${T.seed}) instead` : 'Ghost codes are for the built-in tracks: share the track itself (TRACKS tab)'; flashT = 200; return; }
  await shareBeat(T.label); // (a beat-my-time message: the link, with your ghost code in it)
  clearKeys();
}
async function loadGhost(given) { // G: add a friend's ghost from their code (a newer lap from the same friend here replaces the old one), or their times code
  const raw = given || prompt("Paste a friend's code: a ghost code (it joins your other ghosts: Records > Ghosts), or a times code (Records > Friends):");
  clearKeys();
  if (!raw || !raw.trim()) return;
  const m = raw.replace(/\s/g, '').match(/MR(?:T1|1|2)-~?[\w-]+/), code = m ? m[0] : raw.trim(); // (the code, out of a message or a link)
  if (code.startsWith('MRT1-')) { addTimesCode(code); return; }
  const g = await ghostDecode(code);
  if (!g) { alert("That code didn't work. Check it was copied in full."); return; }
  friendG = friendG.filter(o => !(o.name === g.name && o.track === g.track && !!o.rev === !!g.rev));
  friendG.push({ ...g, code: code.replace(/\s/g, ''), on: true });
  const here = friendG.filter(o => o.track === g.track && !!o.rev === !!g.rev).sort((a, b) => a.time - b.time); // (8 a track at most: the slowest goes)
  if (here.length > FG_MAX) friendG = friendG.filter(o => o !== here[here.length - 1]);
  saveFriends();
  if (menuTab !== 'records') { opts.track = g.track; opts.layout = g.rev ? 1 : 0; opts.mode = 1; menuTrack(); sel = 0; }
  beep(990, .2, 'triangle', .07);
  toasts.push({ t: `👻  ${g.name}'s ghost`, sub: `${TRACKS[g.track].name}${g.rev ? ' Reverse' : ''} · ${g.time.toFixed(2)}s · time trial`, at: performance.now() });
}
(async () => { // (your friends' ghosts, back from last time)
  let l = []; try { l = JSON.parse(localStorage.getItem(FG_KEY)) || []; } catch (e) {}
  for (const e of l) { const g = await ghostDecode(e.c).catch(() => null); if (g) friendG.push({ ...g, code: e.c, on: e.on !== 0 }); }
})();
async function loadBestGhost() { // Options > Time trial: race your best-ever lap here, not just this session's
  const label = T.label; let best = null; try { best = JSON.parse(localStorage.getItem('miniRacerGhost_' + label)); } catch (e) {}
  if (!best) return;
  const g = await ghostDecode((best.v === 2 ? 'MR2-~' : 'MR1-') + b64([...unb64(best.body), 0])).catch(() => null);
  if (g && T.label === label && best.t < ghostTime) { ghost = g.frames; ghostTime = best.t; }
}

// ---- Controls: the keyboard, a gamepad and touch controls all feed one set of driving inputs (inp). The gamepad (Xbox /
// PlayStation layout): RT or A accelerates, LT or B brakes, the left stick or the d-pad steers, Start pauses, View / Select
// changes the camera, Y takes a photo; in the menus the d-pad / stick moves, A picks, B goes back, LB / RB switch tabs.
// Touch (phones, tablets): steering buttons, a slider or tilting the device, and pedals; a tap works like a click. The
// gamepad's and touch's steering are analogue: a little movement is a little steering.
const inp = { up: 0, dn: 0, st: 0 }; // this step's throttle 0-1, brake 0-1, steering -1..1
// Key bindings (Options > Controls > Keyboard): every key used while driving or watching can be changed, two keys each (a main
// and a spare). The menus always use the arrows, Enter, Esc and Tab.
const BIND_DEF = { up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'], left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], pause: ['p'], restart: ['r'], camera: ['c'], photo: ['o'],
  mute: ['m'], map: ['n'], tower: ['Tab'], replay: ['v'], charts: ['g'], full: ['f'], help: ['h'], tyres: ['t'], limiter: ['l'], boost: ['b'], emode: ['e'], change: ['y'], pitgame: [' '], fps: ['F3'], hbrake: ['Shift'] };
const BIND_ACTS = [['up', 'Accelerate'], ['down', 'Brake / reverse'], ['left', 'Steer left'], ['right', 'Steer right'], ['pause', 'Pause'], ['restart', 'Restart the race'],
  ['camera', 'Change camera'], ['photo', 'Photo mode'], ['mute', 'Mute'], ['map', 'Minimap size'], ['tower', 'Timing tower'], ['replay', 'Replay (after a race)'],
  ['charts', 'Charts / ghost code'], ['full', 'Fullscreen'], ['help', 'Controls help'], ['tyres', 'Next tyres (pit stop)'], ['limiter', 'Pit limiter'], ['boost', 'Push to pass'], ['emode', 'Engine mode'], ['change', 'Tyre change (pit stop)'], ['pitgame', 'Pit crew (mini-game)'], ['fps', 'Frame rate overlay'], ['hbrake', 'Handbrake']];
const binds = a => (opts.binds && opts.binds[a]) || BIND_DEF[a] || [];
const keyOf = a => binds(a)[0];
const sameKey = (k, key) => k === key || (k.length === 1 && key.length === 1 && k.toLowerCase() === key.toLowerCase());
const isKey = (e, a) => binds(a).some(k => sameKey(k, e.key));
const held = a => binds(a).some(k => keys[k] || (k.length === 1 && (keys[k.toLowerCase()] || keys[k.toUpperCase()])));
const KEY_NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ' ': 'Space', Escape: 'Esc', Control: 'Ctrl', Delete: 'Del', PageUp: 'PgUp', PageDown: 'PgDn' };
const keyName = k => KEY_NAMES[k] || (k.length === 1 ? k.toUpperCase() : k);
const keyNames = a => binds(a).map(keyName).join('  ·  ') || '—';
let bindCap = null; // (the action waiting for a key to be pressed)
function bindKey(e) { // the key pressed while an action waits for one: it becomes that action's main key (the old one its spare)
  const a = bindCap, k = e.key; bindCap = null; e.preventDefault();
  if (k === 'Escape' || k === 'Enter') return; // (cancel)
  const b = { ...(opts.binds || {}) }, now = binds(a);
  if (k === 'Backspace' || k === 'Delete') { b[a] = now.slice(0, 1); }
  else {
    for (const [o] of BIND_ACTS) if (o !== a && binds(o).some(x => sameKey(x, k))) { // (taken: it moves over from that action)
      b[o] = binds(o).filter(x => !sameKey(x, k)); if (!b[o].length) b[o] = [...BIND_DEF[o]].filter(x => !sameKey(x, k)).slice(0, 1);
      toasts.push({ t: `⌨  ${keyName(k)} moved`, sub: `It was on "${BIND_ACTS.find(x => x[0] === o)[1]}"`, at: performance.now() });
    }
    b[a] = [k, ...now.filter(x => !sameKey(x, k))].slice(0, 2);
  }
  opts.binds = b; saveOpts(); beep(880, .06);
}
let padSeen = false, padPrev = [], padRep = {}, lastPad = null;
function tapKey(k, shift) { onkeydown({ key: k, shiftKey: !!shift, preventDefault() {} }); keys[k] = false; } // (a gamepad button standing in for a key)
const drivingNow = () => car && !paused && !photo && !finished && !car.out && (mode === 'race' || mode === 'trial' || mode === 'quali');
function pollPad() {
  let gp = null;
  try { gp = opts.padOn !== 0 && navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) || null : null; } catch (e) {}
  lastPad = gp;
  if (!gp) { padPrev = []; padRep = {}; return null; }
  if (!padSeen) { padSeen = true; toasts.push({ t: '🎮  Gamepad connected', sub: 'RT / A accelerate · LT / B brake · stick steers · Start pauses', at: performance.now() }); }
  const pr = i => !!gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > .5), edge = i => pr(i) && !padPrev[i], drive = drivingNow() && !watching();
  if (!drive) { // menus, the pause menu, results, replays, watching: the d-pad / stick are the arrow keys (held: they repeat)
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, now = performance.now();
    for (const [k, on] of [['ArrowUp', pr(12) || ay < -.6], ['ArrowDown', pr(13) || ay > .6], ['ArrowLeft', pr(14) || ax < -.6], ['ArrowRight', pr(15) || ax > .6]]) {
      if (!on) { delete padRep[k]; continue; }
      if (!padRep[k]) { padRep[k] = now + 380; tapKey(k); } else if (now >= padRep[k]) { padRep[k] = now + 110; tapKey(k); }
    }
    if (edge(0)) tapKey('Enter'); if (edge(1)) tapKey('Escape');
    if (mode === 'menu') { if (edge(4)) tapKey('Tab', true); if (edge(5)) tapKey('Tab'); }
  } else padRep = {};
  if (edge(9)) tapKey(mode === 'menu' || finished || mode === 'qresult' ? 'Enter' : keyOf('pause')); // Start: pause (the menu, a result: go on)
  if (edge(8) && mode !== 'menu') tapKey(keyOf('camera'));  // View / Select: the camera
  if (edge(3) && drive) tapKey(keyOf('photo'));            // Y: photo mode
  if (edge(2) && drive && ((pg && car && car.service) || !hbNow())) tapKey(keyOf(pg && car && car.service ? 'pitgame' : 'boost')); // X: push to pass (in your pit box: the pit crew game; with the handbrake on: that, held)
  if (edge(5) && drive) tapKey(keyOf('emode'));            // RB: the engine mode
  if (edge(4) && drive) tapKey(keyOf('change'));           // LB: the tyre change at your stop
  padPrev = gp.buttons.map((b, i) => pr(i));
  return gp;
}
function rumble(k, ms = 120) { // a jolt through the gamepad (or the phone) on a hit
  if (opts.rumble === 0) return;
  if (lastPad && lastPad.vibrationActuator) try { lastPad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(k, 0, 1), weakMagnitude: clamp(k * .7, 0, 1) }); } catch (e) {}
  else if (touchUsed && k > .3 && navigator.vibrate) try { navigator.vibrate(Math.round(ms * k)); } catch (e) {}
}
function readInputs() { // this step's driving inputs, from whatever is being used
  const gp = pollPad();
  let up = held('up') ? 1 : 0, dn = held('down') ? 1 : 0, st = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), hb = held('hbrake') ? 1 : 0;
  if (gp) {
    const b = i => gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0;
    up = Math.max(up, b(7), b(0)); dn = Math.max(dn, b(6), b(1)); if (hbNow()) hb = Math.max(hb, b(2) > .5 ? 1 : 0); // (X: the handbrake)
    const dz = opts.padDead ?? .12, x = gp.axes[0] || 0, m = Math.abs(x) < dz ? 0 : (Math.abs(x) - dz) / (1 - dz);
    let s = Math.sign(x) * Math.min(1, m) ** [1, 1.5, 2.2][opts.padCurve ?? 1];
    if (b(14) > .5) s = -1; if (b(15) > .5) s = 1;
    if (Math.abs(s) > Math.abs(st)) st = s;
  }
  const t = touchIn();
  if (t) { up = Math.max(up, t.up); dn = Math.max(dn, t.dn); hb = Math.max(hb, t.hb || 0); if (Math.abs(t.st) > Math.abs(st)) st = t.st; }
  if (opts.autoGas === 1 && dn < .1) up = 1; // (assist: the car accelerates by itself; brake to slow down)
  inp.up = clamp(up, 0, 1); inp.dn = clamp(dn, 0, 1); inp.st = clamp(st, -1, 1); inp.hb = hbNow() ? hb : 0;
  if (car) car.hb = inp.hb && drivingNow() && !car.auto && !car.service && !coDriving() ? 1 : 0; // (the handbrake: see physics)
}
// Touch controls: shown on a touch screen (or always / never: Options > Controls)
let touchUsed = false, tiltA = null, tiltZero = null;
const touches = new Map(); // (each finger: the control it's on, and where it is)
const touchOn = () => opts.touch === 2 ? false : opts.touch === 1 || touchUsed;
const touchDriving = () => touchOn() && drivingNow();
function touchLayout() { // where the controls sit: steering bottom left, pedals bottom right (swapped for left-handed), pause on the right
  const r = 44 * [.8, 1, 1.25][opts.touchSize ?? 1], lh = opts.touchLeft === 1, y = VH - 18 - r;
  const S0 = lh ? VW - 18 - r : 18 + r, P0 = lh ? 18 + r : VW - 18 - r, pd = lh ? 1 : -1, sd = lh ? -1 : 1;
  const btns = [{ id: 'gas', x: P0, y: y - r * .45, r: r * 1.08, ic: '▲', col: '#2fb24a' }, { id: 'brake', x: P0 + pd * r * 2.4, y: y + r * .12, r: r * .92, ic: '▼', col: '#d8262b' },
                { id: 'pause', x: lh ? 34 : VW - 34, y: VH * .5, r: 22, ic: '❚❚', col: '#3a3f48' }];
  if (hbNow()) btns.push({ id: 'hb', x: P0 + pd * r * 1.25, y: y - r * 1.75, r: r * .62, ic: 'HB', col: '#c77a1a' }); // (the handbrake, above the pedals)
  let slider = null;
  if ((opts.touchSteer | 0) === 0) btns.push({ id: 'left', x: S0 + (lh ? -r * 2.4 : 0), y, r, ic: '◀', col: '#4a505a' }, { id: 'right', x: S0 + (lh ? 0 : r * 2.4), y, r, ic: '▶', col: '#4a505a' });
  else if (opts.touchSteer === 1) { const w = r * 5.2; slider = { x: lh ? VW - 18 - w : 18, y, w, r }; }
  return { btns, slider, r, top: y - r * 1.7, sd };
}
function touchCtl(x, y) { // the control a finger at (x, y) is on
  const T = touchLayout();
  for (const c of T.btns) if (Math.hypot(x - c.x, y - c.y) < c.r * 1.2) return c.id;
  if (T.slider && x > T.slider.x - 24 && x < T.slider.x + T.slider.w + 24 && Math.abs(y - T.slider.y) < T.r * 1.1) return 'slider';
  return null;
}
function touchIn() { // the touch controls' (and tilt's) inputs
  if (!touchDriving()) return null;
  let up = 0, dn = 0, st = 0, hb = 0; const T = touchLayout();
  for (const t of touches.values()) {
    if (t.id === 'gas') up = 1; else if (t.id === 'brake') dn = 1; else if (t.id === 'hb') hb = 1; else if (t.id === 'left') st -= 1; else if (t.id === 'right') st += 1;
    else if (t.id === 'slider' && T.slider) st = clamp((t.x - (T.slider.x + T.slider.w / 2)) / (T.slider.w * .42), -1, 1);
  }
  if (opts.touchSteer === 2 && tiltA != null) { // tilt: turn the device like a steering wheel (from how you held it at the start)
    const d = wrapA(tiltA - tiltZero) * (opts.tiltInv ? 1 : -1), full = [.5, .36, .24][opts.tiltSens ?? 1];
    st = clamp(Math.abs(d) < .035 ? 0 : (d - Math.sign(d) * .035) / full, -1, 1);
  }
  return { up, dn, st, hb };
}
addEventListener('devicemotion', e => { const g = e.accelerationIncludingGravity; if (!g || g.x == null || g.y == null) return; tiltA = Math.atan2(g.x, g.y); if (tiltZero == null) tiltZero = tiltA; });
function calibrateTilt() { tiltZero = tiltA; }
function askMotion() { try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) DeviceMotionEvent.requestPermission().catch(() => {}); } catch (e) {} } // (iPhones ask first)
function drawTouch() { // the touch controls, see-through, lit while pressed
  if (!touchDriving()) return;
  const T = touchLayout(), on = new Set([...touches.values()].map(t => t.id));
  for (const c of T.btns) {
    const lit = on.has(c.id) || (c.id === 'gas' && opts.autoGas === 1 && !on.has('brake'));
    ctx.globalAlpha = lit ? .6 : .3; ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
    ctx.globalAlpha = lit ? 1 : .7; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    txt(c.ic, c.x, c.y + c.r * .3, F(Math.round(c.r * (c.id === 'pause' ? .7 : .85)), true), '#fff', 'center');
  }
  if (T.slider) { // the steering slider, and where your thumb has it
    const S = T.slider; ctx.globalAlpha = .32; ctx.fillStyle = '#4a505a'; ctx.beginPath(); ctx.roundRect(S.x, S.y - S.r * .55, S.w, S.r * 1.1, S.r * .55); ctx.fill();
    ctx.globalAlpha = .8; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    const kx = S.x + S.w / 2 + inp.st * S.w * .42; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(kx, S.y, S.r * .45, 0, 7); ctx.fill();
  }
  if (opts.touchSteer === 2) { ctx.globalAlpha = .7; txt(`📱 Tilt ${inp.st > .05 ? '▶' : inp.st < -.05 ? '◀' : '•'}`, T.sd > 0 ? 24 : VW - 24, VH - 24, F(14, true), '#fff', T.sd > 0 ? 'left' : 'right'); }
  ctx.globalAlpha = 1;
}
defOpts('opts', 'Controls', 'Keyboard', [
  ...BIND_ACTS.map(([a, n]) => ({ label: n, val: () => bindCap === a ? 'Press a key…' : keyNames(a), set: () => { bindCap = a; },
    desc: 'Click, then press a key: it becomes the main key, and the old main key the spare. Backspace clears the spare; Esc cancels.' })),
  { label: 'Keys', act: () => { opts.binds = {}; saveOpts(); }, btn: '↺  Back to the defaults', desc: 'The arrows (with W A S D as spares) and the usual letters.' },
]);
defOpts('opts', 'Controls', 'Gamepad', [
  { id: 'padOn', label: 'Gamepad', vals: OFFON, def: 1, desc: 'Xbox / PlayStation pads: RT or A accelerate, LT or B brake, the left stick or d-pad steers, Start pauses, View changes the camera, Y takes a photo. Menus: d-pad, A, B, LB / RB for tabs.' },
  { id: 'padDead', label: 'Stick deadzone', rng: [0, .3, .02], def: .12, fmt: v => Math.round(v * 100) + '%', en: () => opts.padOn !== 0, desc: 'How far the stick moves before the car starts to steer (more if your stick drifts).' },
  { id: 'padCurve', label: 'Steering response', vals: ['Linear', 'Gentle', 'Very gentle'], def: 1, en: () => opts.padOn !== 0, desc: 'Gentle: small stick movements steer less, for fine control; full lock is the same.' },
  { id: 'rumble', label: 'Vibration', vals: OFFON, def: 1, desc: 'The gamepad (or your phone) jolts when you hit something, and buzzes over the kerbs.' },
]);
defOpts('opts', 'Controls', 'Touch screen', [
  { id: 'touch', label: 'Touch controls', vals: ['Auto', 'Always', 'Never'], def: 0, desc: 'Auto: they appear once you touch the screen.' },
  { id: 'touchSteer', label: 'Touch steering', vals: ['Buttons', 'Slider', 'Tilt the device'], def: 0, ch: () => { if (opts.touchSteer === 2) { askMotion(); calibrateTilt(); } }, en: () => opts.touch !== 2,
    desc: 'Buttons: left and right. Slider: slide your thumb, further for more lock. Tilt: turn the phone like a steering wheel (straight is how you held it when the race started).' },
  { id: 'tiltSens', label: 'Tilt sensitivity', vals: ['Low', 'Medium', 'High'], def: 1, en: () => opts.touchSteer === 2 && opts.touch !== 2, desc: 'How far you turn the device for full lock.' },
  { id: 'tiltInv', label: 'Reverse tilt', vals: OFFON, def: 0, en: () => opts.touchSteer === 2 && opts.touch !== 2, desc: 'If tilting steers the wrong way on your device.' },
  { label: 'Straighten tilt', act: () => { askMotion(); calibrateTilt(); }, btn: '⟲  Now', en: () => opts.touchSteer === 2 && opts.touch !== 2, desc: 'Treat the way you are holding the device now as straight ahead.' },
  { id: 'touchSize', label: 'Button size', vals: ['Small', 'Medium', 'Large'], def: 1, en: () => opts.touch !== 2 },
  { id: 'touchLeft', label: 'Left-handed', vals: OFFON, def: 0, en: () => opts.touch !== 2, desc: 'The pedals on the left, the steering on the right.' },
]);
defOpts('opts', 'Assists', 'Racing line', [
  { id: 'rlAssist', label: 'Racing line', vals: ['Off', 'Braking zones', 'Full line', 'Coloured for your speed'], def: 0,
    desc: 'The line to take, painted on the track ahead: wide into a corner, clip the apex, wide out. Braking zones: just where to brake. Full line: green flat out, yellow corners, red braking. Coloured for your speed: it turns red where you need to brake, now, at the speed you are doing.' },
]);
defOpts('opts', 'Assists', 'Driving', [
  { id: 'autoGas', label: 'Auto-accelerate', vals: OFFON, def: 0, desc: 'The car accelerates by itself: you just steer and brake. Handy on a phone.' },
  { id: 'tc', label: 'Traction control', vals: ['Off', 'Low', 'High'], def: 2, desc: 'Too much throttle at low speed spins the rear wheels (more in the wet, on cold tyres, while turning). High cuts the power and the car stays straight; Low lets it slide a little; Off: it steps out, and you catch it.' },
  { id: 'abs', label: 'ABS', vals: OFFON, def: 1, desc: 'Brake hard at speed and the front wheels lock (more while turning, and in the wet). ABS stops that. Without it, the car will not turn while they are locked, and the tyres flat-spot: brake in a straight line, then turn.' },
  { id: 'autoBrake', label: 'Auto-brake', vals: ['Off', 'When needed', 'Always'], def: 0, desc: 'Brakes for the corners when you come in too fast for the racing line. When needed: only when you would clearly miss the corner. Always: it does all the braking.' },
  { id: 'steerAssist', label: 'Steering assist', vals: ['Off', 'Gentle', 'Strong'], def: 0, desc: 'Steers you towards the racing line: Gentle helps mostly as you near the edge of the track; Strong all the time (you still steer).' },
  { id: 'liftCue', label: 'Lift-and-coast cue', vals: ['Off', 'When saving fuel', 'Always'], def: 1, desc: 'LIFT on the speedometer a moment before each braking zone: lift off and coast into it, to save fuel (in Save mode, or with a fuel target).' },
  { id: 'aidLights', label: 'Aid lights', vals: HIDESHOW, def: 1, desc: 'TC, ABS and AUTO-BRAKE by the speedometer, flashing when they step in.' },
]);
const keys = {};
// Screen/UI state: help overlay, timing tower size, pause menu
let helpOpen = false, towerFull = false, pauseSel = 0, calOpen = false, calSel = 0; // (calOpen: custom calendar editor)
let helpPaused = false;
function toggleHelp() { // the controls screen; opening it mid-race pauses the game (and closing it carries on)
  helpOpen = !helpOpen;
  const live = mode === 'race' || mode === 'spectate' || mode === 'trial' || mode === 'quali';
  if (helpOpen && live && !paused) { paused = true; helpPaused = true; }
  else if (!helpOpen && helpPaused) { paused = false; helpPaused = false; }
}
const calKeys = () => [...TRACKS.map((_, k) => k), ...customs.map(c => 'c:' + c.id)]; // (the calendar's tracks: the built-in ones, then yours)
const calName = k => typeof k === 'string' ? (customs.find(c => 'c:' + c.id === k) || { n: '?' }).n : (TRACKS[k] || { name: '?' }).name;
const calList = () => { const ks = calKeys(); return opts.cal.filter(k => ks.includes(k)); };
function toggleCal(k) { // tick / untick a track in the custom calendar (at least one stays); rounds go in list order
  const i = opts.cal.indexOf(k), ks = calKeys();
  if (i >= 0) { if (calList().length > 1) opts.cal.splice(i, 1); } else { opts.cal.push(k); opts.cal.sort((a, b) => ks.indexOf(a) - ks.indexOf(b)); }
}
function quitToMenu() { if (hsOn()) { hsNext(); return; } if (net && net.role === 'guest' && net.live) netClose(); /* (an online guest: leaving the race leaves the room) */ /* (the hot seat: that's the end of your turn) */ const td = testDay; testDay = null; endChal(); restoreOpts(); qr = null; cere = null; if (leagueDirty && opts.leagueAuto !== 0 && leagueUrl()) setTimeout(leagueSync, 500); mode = 'menu'; paused = false; optOverlay = false; season = null; menuTrack(); if (edReturn && ed) { edReturn = false; mode = 'editor'; } if (td) testDone(td); /* (a test day: back to the career) */ }
// Saved replays: the tape squeezed down (each car's position to a quarter pixel and heading, as changes from frame to frame)
// with what's needed to show it again: the track (your own track travels with it), the cars' names and liveries, the
// highlights, the weather. Kept in this browser (Records > Replays: up to 8), or downloaded as a .mrr file.
const RP_KEY = 'miniRacerReplays', RP_MAX = 8;
const replayIndex = () => { try { return JSON.parse(localStorage.getItem(RP_KEY)) || []; } catch (e) { return []; } };
async function packTape(tp, n) { // (a tape squeezed down: each car's position to a quarter pixel and its heading, as changes from frame to frame)
  const F = tp.length, q = new Uint16Array(n * 3 * F), fl = new Uint8Array(n * F);
  for (let i = 0; i < n; i++) { let px = 0, py = 0, pa = 0; for (let f = 0; f < F; f++) {
    const fr = tp[f], j = i * 4, x = Math.round(clamp(fr[j], 0, 16383) * 4), y = Math.round(clamp(fr[j + 1], 0, 16383) * 4), a = Math.round((wrapA(fr[j + 2]) + Math.PI) * 5000);
    q[(i * 3) * F + f] = (x - px) & 65535; q[(i * 3 + 1) * F + f] = (y - py) & 65535; q[(i * 3 + 2) * F + f] = (a - pa) & 65535; fl[i * F + f] = fr[j + 3]; px = x; py = y; pa = a;
  } }
  const raw = new Uint8Array(q.byteLength + fl.byteLength); raw.set(new Uint8Array(q.buffer)); raw.set(fl, q.byteLength);
  const b64big = a => { let s = ''; for (let i = 0; i < a.length; i += 16384) s += String.fromCharCode.apply(null, a.slice(i, i + 16384)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }; // (b64() in pieces: it's a big one)
  try { return b64big(await squeeze([...raw])); } catch (e) { return '~' + b64big([...raw]); }
}
async function buildReplay() {
  if (replay && replay.rp) return replay.rp;
  if (!tape.length || !cars.length) return null;
  const n = cars.length, F = tape.length, data = await packTape(tape, n);
  const cc = T.custom ? customs.find(c => c.id === T.cid) || (T.cid === '__rp' ? rpTrack : null) : null, res = (finished ? result() : standings()).map(c => cars.indexOf(c));
  const rp = { v: 1, game: GAME_V, at: Date.now(), label: T.label, name: T.name, track: tRef(T), rev: !!T.rev, custom: cc ? { n: cc.n, s: cc.s, r: cc.r, w: cc.w, cn: cc.cn || [] } : null,
    wx: opts.weather, laps: LAPS, frames: F, me: car ? cars.indexOf(car) : -1, res, hl: highlights, wet: wetLog, cars: cars.map(c => ({ n: dn(c.name), col: c.col, liv: c.liv })), data };
  if (replay) replay.rp = rp;
  return rp;
}
async function unpackTape(rp) {
  const s = rp.data, raw = s[0] === '~' ? unb64(s.slice(1)) : await squeeze(unb64(s), true), n = rp.cars.length, F = rp.frames;
  const u8 = new Uint8Array(raw), q = new Uint16Array(u8.buffer.slice(0, n * 3 * F * 2)), fl = u8.subarray(n * 3 * F * 2), out = Array.from({ length: F }, () => new Float32Array(n * 4));
  for (let i = 0; i < n; i++) { let x = 0, y = 0, a = 0; for (let f = 0; f < F; f++) {
    x = (x + q[(i * 3) * F + f]) & 65535; y = (y + q[(i * 3 + 1) * F + f]) & 65535; a = (a + q[(i * 3 + 2) * F + f]) & 65535;
    const o = out[f], j = i * 4; o[j] = x / 4; o[j + 1] = y / 4; o[j + 2] = a / 5000 - Math.PI; o[j + 3] = fl[i * F + f];
  } }
  return out;
}
async function saveReplay() {
  const rp = await buildReplay(); if (!rp) return;
  if (replay && replay.saved) return;
  const idx = replayIndex(); if (idx.length >= RP_MAX) { flash = `You have ${RP_MAX} saved replays: delete one first (Records > Replays), or Download this one`; flashT = 240; return; }
  const id = Date.now().toString(36), s = JSON.stringify(rp);
  try { localStorage.setItem('miniRacerReplay_' + id, s); } catch (e) { flash = 'Not enough room to keep it in this browser: use Download instead'; flashT = 240; return; }
  idx.push({ id, at: rp.at, label: rp.label, laps: rp.laps, n: rp.cars.length, pos: rp.me >= 0 ? rp.res.indexOf(rp.me) + 1 : 0, kb: Math.round(s.length / 1024) });
  try { localStorage.setItem(RP_KEY, JSON.stringify(idx)); } catch (e) {}
  if (replay) replay.saved = true;
  toasts.push({ t: '💾  Replay saved', sub: `${rp.label} · Records > Replays`, at: performance.now() }); beep(990, .12, 'triangle', .06);
}
async function downloadReplay(rp) {
  rp = rp || await buildReplay(); if (!rp) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(rp)], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = `MiniRacer-replay-${rp.label.replace(/[^\w]+/g, '-')}-${new Date(rp.at).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.mrr`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function loadReplayFile() { // (a .mrr file: yours, or a friend's)
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.mrr,.json,application/json';
  inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; let rp = null; try { rp = JSON.parse(await f.text()); } catch (e) {} if (!rp || rp.v !== 1 || !rp.data || !Array.isArray(rp.cars)) { alert("That file isn't a Mini Racer replay."); return; } playReplay(rp); };
  inp.click();
}
function watchSaved(id) { let rp = null; try { rp = JSON.parse(localStorage.getItem('miniRacerReplay_' + id)); } catch (e) {} if (rp) playReplay(rp); else alert("That replay couldn't be found."); }
function deleteSaved(id) { try { localStorage.removeItem('miniRacerReplay_' + id); localStorage.setItem(RP_KEY, JSON.stringify(replayIndex().filter(r => r.id !== id))); } catch (e) {} }
async function playReplay(rp) {
  let tp; try { tp = await unpackTape(rp); } catch (e) { alert("That replay couldn't be read."); return; }
  let ref = rp.track;
  if (rp.custom) { const have = customs.find(c => c.w === rp.custom.w); if (have) ref = { c: have.id }; else { rpTrack = { ...rp.custom }; ref = { c: '__rp' }; ctCache.clear(); } }
  else if (typeof ref === 'number' && (!TRACKS[ref] || TRACKS[ref].name !== rp.name)) ref = Math.max(0, TRACKS.findIndex(t => t.name === rp.name)); // (saved by another version: find the track by name)
  useOpts({ weather: rp.wx | 0 }); loadTrack(ref, rp.rev);
  cars = rp.cars.map(c => ({ name: c.n, col: c.col, liv: c.liv, x: 0, y: 0, a: 0, f: 0, dmg: 0, steer: 0 })); car = null; ais = []; finished = true;
  tape = tp; highlights = rp.hl || []; rainNow = 0; wet = (rp.wet && rp.wet[0]) || 0; sk.clearRect(0, 0, W, H);
  replay = { t: 0, speed: 1, pause: false, over: false, follow: Math.max(0, rp.me), back: 'menu', dir: true, cutAt: -1e9, cap: '', slow: 0, loaded: true, saved: true, rp, wet: rp.wet };
  mode = 'replay'; paused = false; beep(700, .05);
}
function startReplay() { // watch the race back (from the results)
  if (!(finished && racing() && tape.length)) return;
  replay = { t: 0, speed: 1, pause: false, over: false, follow: Math.max(0, cars.indexOf(car || finishers[0])), back: mode, dir: true, cutAt: -1e9, cap: '', slow: 0 };
  mode = 'replay';
}
const PAUSE = [
  { t: () => 'Resume', f: () => paused = false },
  { t: () => 'Restart race', f: () => { if (!(season && season.awarded) && !hsOn()) { paused = false; reset(); } } },
  { t: () => '⚙ Options', f: () => { optOverlay = 'opts'; optSel = 0; optScroll = 0; } },
  { t: () => '🔧 Car setup', f: () => { optOverlay = 'setup'; optSel = 0; optScroll = 0; } },
  { t: () => '🖐 Arrange the HUD', f: () => hudEdOpen() },
  { t: () => `Sound: ${muted ? 'Off' : 'On'}`, f: () => { muted = !muted; hush(); } },
  { t: () => `Commentary: ${['Text only', 'One voice', 'With co-host'][opts.voice]}`, f: () => { opts.voice = cyc(opts.voice, 1, 3); hush(); saveOpts(); } },
  { t: () => `Music: ${opts.music === 2 ? 'On' : opts.music ? 'Menu only' : 'Off'}`, f: () => opts.music = opts.music === 2 ? 0 : 2 },
  { t: () => `Camera: ${opts.rot ? 'Rotating' : 'Fixed'}`, f: () => opts.rot = opts.rot ? 0 : 1 },
  { t: () => `Speed: ${opts.mph ? 'mph' : 'km/h'}`, f: () => opts.mph = opts.mph ? 0 : 1 },
  { t: () => `Minimap: ${['Small', 'Medium', 'Large'][opts.mm]}`, f: () => opts.mm = (opts.mm + 1) % 3 },
  { t: () => `Timing tower: ${towerFull ? 'Full' : 'Compact'}`, f: () => towerFull = !towerFull },
  { t: () => '📷 Photo mode', f: enterPhoto },
  { t: () => 'Fullscreen', f: toggleFullscreen },
  { t: () => 'Controls', f: () => helpOpen = true },
  { t: () => 'Quit to menu', f: quitToMenu },
];

const MENU_KEYS = {}; // (tabs added later: their own key handling, by tab id)
onkeydown = e => {
  if (tipCard) { tipKey(); return; } // (a loading tip: any key goes on, once the track is ready)
  if (bindCap) { bindKey(e); return; } // (Options: waiting for a key to bind)
  if (isKey(e, 'fps')) { if (e.preventDefault) e.preventDefault(); opts.fpsHud = ((opts.fpsHud | 0) + 1) % 3; saveOpts(); toasts.push({ t: '📊  Frame rate overlay', sub: `${['Off', 'The frame rate', 'Full'][opts.fpsHud]} (${keyName(keyOf('fps'))} switches it)`, at: performance.now() }); return; } // (F3: the frame rate overlay, anywhere)
  if (cere) { if (['Enter', 'Escape', ' '].includes(e.key) && performance.now() - cere.t0 > 1500) cere = null; return; } // (the podium ceremony)
  if (hudEd) { hudEdKey(e); return; } // (arranging the HUD)
  if (story && story.def && mode === 'menu') { storyKey(e); return; } // (a story card)
  if (netUI && mode === 'menu') { if (e.key === 'Escape' || e.key === 'Enter') netUI = null; return; } // (the online race window)
  if (setIO) { if (e.key === 'Escape') setIO = null; else if (e.key === 'Enter' && setIO.kind === 'import') applySet(); return; } // (export / import settings)
  if (shot) { if (e.key === 'Escape' || e.key === 'Enter') shot = null; return; } // (a picture to share)
  keys[e.key] = true; audio();
  if (mode === 'editor') { edKey(e); return; }
  if (photo) { // photo mode: its own keys (the camera reads the arrows / + - / Q E itself)
    if (e.key === 'Escape' || isKey(e, 'photo')) exitPhoto();
    else if (e.key >= '1' && e.key <= '5') photo.f = +e.key - 1;
    else if (e.key === 'Enter' || e.key === ' ') savePhoto();
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
    return;
  }
  if (e.key.startsWith('Arrow') || e.key === ' ' || e.key === 'Tab') e.preventDefault();
  if (mode === 'menu' && e.key.length === 1) { // the secret setting: type "classic" on the menu for the original art (and again to go back)
    typed = (typed + e.key.toLowerCase()).slice(-7);
    if (typed === 'classic') { typed = ''; toggleClassic(); return; }
  }
  // Anywhere: fullscreen, help, timing tower, minimap size
  if (isKey(e, 'full')) { toggleFullscreen(); return; }
  if (isKey(e, 'help') || (helpOpen && e.key === 'Escape')) { toggleHelp(); return; }
  if (isKey(e, 'tower') && mode !== 'menu' && !optOverlay) { towerFull = !towerFull; return; }
  if (isKey(e, 'map') && mode !== 'menu' && !optOverlay) { opts.mm = (opts.mm + 1) % 3; return; }
  if (optOverlay) { if (e.key === 'Escape' || isKey(e, 'pause')) optOverlay = false; else optKey(ovTab(), e); return; } // (the Options over a paused race)
  if (paused && mode !== 'menu' && mode !== 'replay') { // the pause menu
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { pauseSel = cyc(pauseSel, e.key === 'ArrowDown' ? 1 : -1, PAUSE.length); beep(520, .04); return; }
    if (e.key === 'Enter' || e.key === ' ') { PAUSE[pauseSel].f(); beep(700, .04); return; }
  }
  if (mode === 'menu' && silly) { if (['Enter', 'Escape', ' '].includes(e.key)) silly = null; return; } // (the silly season)
  if (testDay && mode === 'trial' && !paused && /^[1-5]$/.test(e.key)) { testPick(+e.key); return; } // (a test day: the car to drive)
  if (mode === 'menu' && livOpen) { if (e.key === 'Escape' || e.key === 'Enter') livOpen = false; return; } // (the livery editor: mouse only)
  if (mode === 'menu' && helmOpen) { if (e.key === 'Escape' || e.key === 'Enter') helmOpen = false; return; } // (the helmet designer: mouse only)
  if (mode === 'menu' && beat && beat.open) { if (e.key === 'Enter') acceptBeat(); else if (e.key === 'Escape') beat.open = false; return; } // (a beat-my-time challenge)
  if (mode === 'menu' && hs) { hsKey(e); return; } // (the hot seat's screens)
  if (mode === 'menu' && calOpen) { // the calendar editor: ↑↓ choose, Space / ←→ tick, Enter / Esc done
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { calSel = cyc(calSel, e.key === 'ArrowDown' ? 1 : -1, calKeys().length); beep(520, .04); }
    if (e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') { toggleCal(calKeys()[calSel]); beep(700, .04); }
    const ck = calKeys()[calSel]; if ((e.key === 't' || e.key === 'w') && opts.cal.includes(ck)) { calCycle(ck, e.key === 't' ? 0 : 1); beep(700, .04); } // (the round's time of day, and its weather)
    if (e.key === 'Enter' || e.key === 'Escape') calOpen = false;
    return;
  }
  if (mode === 'menu') {
    if (e.key === 'Tab') { const k = TABS.findIndex(t => t[0] === menuTab); setTab(TABS[cyc(k, e.shiftKey ? -1 : 1, TABS.length)][0]); beep(600, .04); return; }
    if (e.key === 'Escape' && menuTab !== 'race') { setTab('race'); return; }
    if (menuTab === 'rules' || menuTab === 'opts') { optKey(menuTab, e); return; }
    if (menuTab === 'records') { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { recPage = cyc(recPage, e.key === 'ArrowDown' ? 1 : -1, REC_PAGES.length); beep(520, .04); } return; }
    if (menuTab !== 'race' && menuTab !== 'garage') { if (MENU_KEYS[menuTab]) MENU_KEYS[menuTab](e); return; } // (other tabs handle their own keys)
    const rows = curRows();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const d = e.key === 'ArrowDown' ? 1 : -1; let n = 0;
      do sel = cyc(sel, d, rows.length); while (!rowOn(sel) && ++n < rows.length);
      beep(520, .04);
    }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && rowOn(sel)) { rows[sel].ch(e.key === 'ArrowRight' ? 1 : -1); saveOpts(); beep(700, .04); }
    if (menuTab === 'garage') { if ((e.key === 'Enter' || e.key === ' ') && rowOn(sel)) { rows[sel].ch(1); saveOpts(); } return; }
    if (e.key === 'Enter' || e.key === ' ') startPressed();
    if (e.key === 'g' || e.key === 'G') loadGhost();
    if (e.key === 'q' || e.key === 'Q') quickRace();
    if (e.key === 'a' || e.key === 'A') setTab('records');
    if ((e.key === 'n' || e.key === 'N') && GEN_TRACK()) { opts.seed = newSeed(); menuTrack(); } // a new generated track
    return;
  }
  if ((e.key === 'q' || e.key === 'Q') && qr && finished && mode === 'race') { quickRace(); return; } // (a quick race over: another)
  if (isKey(e, 'charts') && mode === 'trial') { shareGhost(); return; }
  if (mode === 'replay') { // ←→ follow car · ↑↓ speed · Space pause · C whole track · Home restart · V/Esc back
    const k = e.key.toLowerCase();
    if (reelRun) { if (k === 'escape' || k === 'v') { endReel(); return; } if (k === 'n') { reelNext(); return; } if (['arrowup', 'arrowdown', 'home', 'k', 's', 'd'].includes(k)) return; } // (the season reel)
    if (k === 'arrowleft' || k === 'arrowright') { replay.follow = cyc(replay.follow, k === 'arrowright' ? 1 : -1, cars.length); replay.over = false; replay.dir = false; } // (picking a car: the director stops)
    if (k === 'd') { replay.dir = !replay.dir; replay.cutAt = -1e9; }
    if (k === 'n') nextHighlight();
    if (k === 's') saveClip();
    if (k === 'arrowup') replay.speed = Math.min(8, replay.speed * 2);
    if (k === 'arrowdown') replay.speed = Math.max(.25, replay.speed / 2);
    if (k === ' ') replay.pause = !replay.pause;
    if (k === 'c') { replay.over = !replay.over; replay.dir = false; }
    if (k === 'home') replay.t = 0;
    if (k === 'k') saveReplay();
    if (k === 'v' || k === 'escape') { if (replay.loaded) { replay = null; cars = []; finished = false; quitToMenu(); } else { mode = replay.back; replay = null; } }
    return;
  }
  if (bet && bet.open && mode === 'spectate') { betKey(e); return; } // (calling the podium)
  if (finished && racing() && chartsOpen && (isKey(e, 'charts') || e.key === 'Escape')) { chartsOpen = false; return; }
  if (isKey(e, 'charts') && finished && racing() && mode !== 'trial') { chartsOpen = true; return; } // the race charts
  if (isKey(e, 'replay') && finished && racing() && tape.length) { startReplay(); return; } // watch the race back
  if (mode === 'qresult' && (e.key === 'Enter' || e.key === ' ')) { qualiNext(); return; } // qualifying done: the next session, or race!
  if (mode === 'qresult' && e.key !== 'Escape') return;
  if (introOn() && (e.key === 'Enter' || e.key === ' ')) { skipIntro(); return; }
  if (chal && chal.res && e.key === 'Enter') { const nx = chalNext(); if (nx) startChal(nx); else { quitToMenu(); setTab('modes'); } return; }
  if (mode === 'quali' && e.key === 'Enter') { finishQuali(bestValid()); return; } // end session early
  if (e.key === 'Escape') quitToMenu(); // back to the menu (a championship stays saved, to resume from there)
  if (e.key === 'Enter' && finished && racing() && weekend.phase === 'sprint') { startGP(); return; } // sprint done: the Grand Prix
  if (e.key === 'Enter' && finished && twoRaces() && weekend.phase === 'gp') { startRace2(); return; } // race 1 done: race 2
  if (e.key === 'Enter' && season && season.awarded && season.career) { careerContinue(); return; }
  if (e.key === 'Enter' && season && season.awarded) { // championship: on to the next round, or done
    if (season.over) { mode = 'menu'; season = null; menuTrack(); } else withTip(nextRound);
    return;
  }
  if (isKey(e, 'restart') && hsOn()) { flash = '🪑 No restarts in the hot seat: Esc ends your turn'; flashT = 120; }
  else if (isKey(e, 'restart') && netGuest()) { flash = '🌐 Only the host can restart an online race'; flashT = 120; }
  else if (isKey(e, 'restart') && !(season && season.awarded)) { paused = false; reset(); } // no re-runs once points are in
  if (isKey(e, 'pause')) { paused = !paused; pauseSel = 0; }
  if (isKey(e, 'photo') && !finished) enterPhoto(); // photo mode
  if (isKey(e, 'mute')) { muted = !muted; hush(); }
  if (isKey(e, 'boost') && car && !car.out && P2P_K() && drivingNow()) { if (car.p2pOn) { car.p2pOn = false; beep(440, .06); } else if (p2pOk(car)) { car.p2pOn = true; beep(1318, .08, 'sawtooth', .05); } else { flash = p2pLeft(car) <= 0 ? '⚡ Push to pass: all used' : '⚡ Push to pass: not now'; flashT = 60; } }
  if (isKey(e, 'limiter') && car && !car.out && opts.limiter === 1) { car.limiter = !car.limiter; beep(car.limiter ? 990 : 440, .08); flash = car.limiter ? '🚦 Pit limiter ON' : 'Pit limiter off'; flashT = 90; }
  if (isKey(e, 'emode') && car && !car.out && emOn() && (racing() || mode === 'quali')) { car.emode = ((car.emode ?? 1) + 1) % 3; beep([440, 660, 990][car.emode], .08); flash = `⚙ Engine: ${EM_N[car.emode]}${['  (less power, 20% less fuel)', '', '  (more power; wears the engine)'][car.emode]}`; flashT = 120; }
  if (isKey(e, 'change') && car && !car.out && !finished && (opts.tyreChange ?? 1) && racing()) { car.change = ((car.change | 0) + 1) % 3; flash = `🛞 At your stop: ${CHG_N[car.change]}`; flashT = 120; }
  if (isKey(e, 'pitgame') && pg) pitGamePress(); else if (isKey(e, 'pitgame') && coDriving()) { car.coFast = !car.coFast; beep(car.coFast ? 990 : 440, .06); }
  if (isKey(e, 'tyres') && car && !car.out && !finished && cmpOn() && racing()) { const L = cmpList(), k = car.nextCmp == null ? -1 : L.indexOf(car.nextCmp); car.nextCmp = k + 1 >= L.length ? null : L[k + 1]; flash = `🛞 Next tyres: ${car.nextCmp == null ? 'your engineer\'s pick' : CMP[car.nextCmp].n}`; flashT = 120; }
  if (isKey(e, 'camera') && !watching() && car) { // driving: C swaps fixed / rotating camera
    opts.rot = opts.rot ? 0 : 1; flash = opts.rot ? 'Camera: rotating (chase)' : 'Camera: fixed (north up)'; flashT = 90;
  }
  if (watching()) { // spectating (or watching the rest of the race after retiring)
    if (isKey(e, 'camera')) specCam = CAMS[cyc(CAMS.indexOf(specCam), 1, CAMS.length)];
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && specCam !== 'free') { // (in the free camera the arrows pan)
      const order = standings();
      specTarget = order[cyc(order.indexOf(specTarget), e.key === 'ArrowRight' ? 1 : -1, order.length)]; specCam = 'follow';
    }
    if (/^[1-9]$/.test(e.key)) { const o = standings()[+e.key - 1]; if (o) { specTarget = o; specCam = 'follow'; } }
  }
};
onkeyup = e => keys[e.key] = false;

let replaceAt = 0;
function startPressed() { // START: a new championship would overwrite the saved one, so that takes a second press
  if (opts.event > 0 && opts.mode !== 1 && savedSeason() && performance.now() > replaceAt) { replaceAt = performance.now() + 5000; beep(300, .08); return; }
  replaceAt = 0; withTip(start);
}
function start() {
  saveOpts(); dropSavedRace(); dayRoll = null; // (Random time of year: a new day)
  mode = MODE_IDS[opts.mode];
  season = null; towerFull = mode === 'spectate' || opts.hudTower === 1; // (spectators get the full timing tower, drivers the compact one)
  if (opts.event > 0 && mode !== 'trial') { // a championship: 3 / 5 / every track from the selected one on (or random order), or your own calendar
    const all = trackPool(), from = Math.max(0, all.findIndex(k => k >= opts.track));
    const n = chal && chal.def.rounds || [3, 5, all.length][opts.event - 1];
    const order = chal && chal.def.order ? chal.def.order(n) : opts.event === 4 ? calList().map(k => typeof k === 'string' ? { c: k.slice(2) } : k)
      : GEN_TRACK() ? [{ g: opts.seed }, ...Array.from({ length: n - 1 }, () => ({ g: newSeed() }))] // (a brand-new track every round, kept by its seed)
      : curCustom() ? [curRef(), ...shuffled(all)].slice(0, n) // (one of yours first, then the others)
      : (RANDOM_TRACK() ? shuffled(randPool()) : all.map((_, j) => all[(from + j) % all.length])).slice(0, n);
    season = { round: 0, tracks: order, revs: order.map(pickRev), pts: {}, cols: {}, awarded: false, over: false, mode,
               drivers: pickDrivers(mode === 'race' ? opts.rivals : opts.field, mode === 'race'), // same drivers and paces all season
               opts: { ...opts }, chal: !!chal, sid: Date.now(), ...champRules(), calWx: opts.event === 4 ? calList().map(calWxOf) : null }; season.rookies = chal ? [] : rookiesOf(season.drivers.lineup).filter(n => n !== 'You' || mode === 'race');                                                            // (the settings, for resuming)
    loadTrack(season.tracks[0], season.revs[0]);
  } else if (RANDOM_TRACK()) loadTrack(anyOf(randPool()), pickRev());
  else if (opts.layout === 2) loadTrack(curRef(), pickRev()); // Mixed: a coin toss for which way round
  beginWeekend();
}
function nextRound() {
  season.round++; season.awarded = false; dayRoll = null;
  loadTrack(season.tracks[season.round], season.revs[season.round]);
  beginWeekend();
}
// Championships are saved as they go (at the start of each round, and when its points are in), so closing the
// browser mid-season doesn't lose it: the menu offers to resume. A finished season is cleared.
const SEASON_KEY = 'miniRacerSeason';
function saveSeason() {
  if (season && season.career) { saveCareer(); return; }
  if (season && season.chal) return; // (a challenge's series: not over your championship) // (a career season lives in the career's save)
  try { season.over ? localStorage.removeItem(SEASON_KEY) : localStorage.setItem(SEASON_KEY, JSON.stringify(season)); } catch (e) {}
}
function savedSeason() { try { const s = JSON.parse(localStorage.getItem(SEASON_KEY)); return s && !s.over ? s : null; } catch (e) { return null; } }
function resumeSeason() {
  const s = savedSeason(); if (!s) return;
  const me = { pname: opts.pname, num: opts.num, livery: opts.livery, col: opts.col, rot: opts.rot, mm: opts.mm }; // (keep your current identity/view)
  Object.assign(opts, { format: 0 }, s.opts, me); // (a season saved before race formats: Grand Prix)
  season = s; mode = s.mode || MODE_IDS[opts.mode]; towerFull = mode === 'spectate' || opts.hudTower === 1;
  if (season.awarded) { season.round++; season.awarded = false; } // (that round's points were in: on to the next)
  loadTrack(season.tracks[season.round], season.revs[season.round]);
  beginWeekend();
}
function discardSeason() { try { localStorage.removeItem(SEASON_KEY); } catch (e) {} }

