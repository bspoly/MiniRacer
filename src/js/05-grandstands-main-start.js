// ---- Grandstands: the main one on the start/finish straight, more round the outside of the big corners and
// along the straights. The stands are painted into the track image; the crowd is drawn live every frame so it
// can fidget, get excited as cars go by, and do the odd Mexican wave.
let stands = [];
const CROWD = ['#e33', '#fd3', '#3af', '#fff', '#f8a', '#6d6', '#f93', '#a6f'], ROOFS = ['#c33', '#2b6fe0', '#e8a020', '#2fa05a', '#8a4dff'];
const inStand = (x, y) => stands.some(s => { // (with a margin, so nothing is built right up against one)
  const dx = x - s.x, dy = y - s.y, u = dx * s.c + dy * s.s, w = dy * s.c - dx * s.s;
  return Math.abs(u) < s.L + 20 && w > -20 && w < s.D + 20;
});
function isWater(x, y) { // the harbour / lagoon, and Monte Carlo's open sea
  const [sx, sy] = T.shift;
  if (T.lagoon) { const [lx, ly, rx, ry] = T.lagoon; if (((x - lx - sx) / rx) ** 2 + ((y - ly - sy) / ry) ** 2 < 1.3) return true; }
  if (T.seaN != null && y < T.seaN + sy + 60) return true;
  return !!T.sea && (x > T.sea[0] + sx - 60 || y > T.sea[1] + sy - 60);
}
function placeStands() {
  stands = [];
  const tryStand = (i, side, L, D, gap) => { // a stand facing the track at sample i, on the given side
    const a = ang[i], r = a + (side < 0 ? Math.PI : 0), c = Math.cos(r), s = Math.sin(r);
    const x = P[i].x - Math.sin(a) * side * (ro[i] + gap), y = P[i].y + Math.cos(a) * side * (ro[i] + gap), pts = [];
    for (let u = -L - 15; u <= L + 15; u += 40) for (let w = -5; w <= D + 15; w += D / 4) pts.push([x + u * c - w * s, y + u * s + w * c]);
    if (!allOut(pts) || pts.some(([px, py]) => isWater(px, py) || nearPit(px, py, 70))) return false;
    const seats = CROWD.map(() => []); // x, y, phase of each spectator, grouped by shirt colour
    for (let u = -L + 6; u < L - 4; u += 7) for (let w = 14; w < D - 12; w += 8)
      if (Math.random() < .88) seats[(Math.random() * CROWD.length) | 0].push(u, w, Math.random() * 7);
    // A few pre-drawn frames of the crowd fidgeting (calm), and of it jumping about (a car going by)
    const frames = (amp, K) => Array.from({ length: K }, (_, f) => {
      const cv = mk(2 * L + 8, D), g = cv.getContext('2d'), ph0 = f / K * 2 * Math.PI;
      seats.forEach((list, k) => { g.fillStyle = CROWD[k];
        for (let j = 0; j < list.length; j += 3) {
          const ph = list[j + 2];
          g.fillRect(list[j] + L + 4 + Math.sin(ph0 + ph) * amp * .5, list[j + 1] + Math.sin(2 * ph0 + ph * 1.7) * amp * .7, 4, 4);
        }
      });
      return cv;
    });
    stands.push({ x, y, a: r, c, s, L, D, seats, seed: rnd(0, 50), roof: ROOFS[stands.length % ROOFS.length],
                  calm: frames(.8, 4), hype: frames(2, 4) });
    return true;
  };
  tryStand(0, -pit.side, 560, 75, 30) || tryStand(0, pit.side, 560, 75, 30); // main stand, opposite the pits if there's room
  const far = i => stands.every(s => Math.hypot(P[i].x - s.x, P[i].y - s.y) > s.L + 420);
  const apex = []; // the outside of the tightest corners, tightest first
  for (let i = 0; i < N; i++) { const t = Math.abs(turn[i]); if (t > .5 && t >= Math.abs(turn[(i + 1) % N]) && t >= Math.abs(turn[(i - 1 + N) % N])) apex.push(i); }
  apex.sort((a, b) => Math.abs(turn[b]) - Math.abs(turn[a]));
  for (const i of apex) if (stands.length < 7 && far(i)) tryStand(i, -Math.sign(turn[i]), rnd(260, 400), 60, 45);
  for (let k = 0; k < 80 && stands.length < 9; k++) { // and a few along the straights
    const i = (Math.random() * N) | 0;
    if (!corner[i] && far(i)) tryStand(i, Math.random() < .5 ? 1 : -1, rnd(220, 360), 55, 40);
  }
}
function paintStands(v) { // the stand itself: concrete terraces, a front wall, and a coloured roof edge at the back
  for (const s of stands) {
    v.save(); v.translate(s.x, s.y); v.rotate(s.a);
    if (opts.classic) {
      v.fillStyle = 'rgba(0,0,0,.35)'; v.fillRect(-s.L + 10, 10, 2 * s.L, s.D);
      for (let w = 0; w < s.D; w += 8) { v.fillStyle = (w / 8) & 1 ? '#6a6a70' : '#5f5f65'; v.fillRect(-s.L, w, 2 * s.L, 8); }
      v.fillStyle = '#a4a4aa'; v.fillRect(-s.L, 0, 2 * s.L, 6);
      v.fillStyle = s.roof; v.fillRect(-s.L, s.D - 9, 2 * s.L, 9);
    } else { // the new look: a long shadow, terraces rising (lighter) to the back with a step shadow on each, a roof with ribs
      v.fillStyle = 'rgba(0,0,0,.3)'; sweptShadow(v, -s.L, 0, 2 * s.L, s.D, ...shOff(16, s.a));
      for (let w = 0; w < s.D; w += 8) { const k = w / s.D; v.fillStyle = `rgb(${84 + k * 34 | 0},${87 + k * 34 | 0},${96 + k * 34 | 0})`; v.fillRect(-s.L, w, 2 * s.L, 8); v.fillStyle = 'rgba(0,0,0,.2)'; v.fillRect(-s.L, w + 6, 2 * s.L, 2); }
      v.fillStyle = '#d3d6dc'; v.fillRect(-s.L, 0, 2 * s.L, 5); v.fillStyle = '#7d8088'; v.fillRect(-s.L, 5, 2 * s.L, 1.5); // the front wall
      const g = v.createLinearGradient(0, s.D - 13, 0, s.D); g.addColorStop(0, shade(s.roof, .25)); g.addColorStop(1, shade(s.roof, -.25));
      v.fillStyle = g; v.fillRect(-s.L, s.D - 13, 2 * s.L, 13);
      v.fillStyle = 'rgba(0,0,0,.18)'; for (let u = -s.L + 12; u < s.L; u += 24) v.fillRect(u, s.D - 13, 2, 13);
    }
    v.restore();
  }
}
// ---- The crowd cheers an overtake in front of their stand (on their feet, flags out, and you hear it if you're near);
// fireworks over the line for the winner; and marshal posts round the circuit, waving the right flag at the right time.
let fireworks = [], fwUntil = 0, fwNext = 0, posts = [], debris = [];
function drawDebris() { debris = debris.filter(d => d.until > step); for (const d of debris) { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.globalAlpha = Math.min(1, (d.until - step) / 120); ctx.fillStyle = d.col; ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h); ctx.restore(); } ctx.globalAlpha = 1; }
// The crowd's hum (Options > Sound > Crowd): voices all race, louder the nearer the camera is to a grandstand, and following
// the race: rising as the start lights come on, a roar at the start and for the winner, up for close fights and the final
// lap, quiet behind a safety car or a red flag. A gasp at a big crash.
let crowd = null;
function crowdInit() {
  const buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
  const b1 = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(), mg = ac.createGain(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  b1.type = b2.type = 'bandpass'; b1.frequency.value = 1000; b1.Q.value = .7; b2.frequency.value = 420; b2.Q.value = .9; // (the voices, and the chest-deep bit)
  lfo.frequency.value = .23; lg.gain.value = .25; lfo.connect(lg).connect(mg.gain); // (the murmur swelling and falling)
  g.gain.value = 0; src.connect(b1).connect(mg); src.connect(b2).connect(mg); mg.connect(g).connect(ac.destination); src.start(); lfo.start();
  crowd = { g, b1, buf, roar: 0 };
}
function crowdTick() {
  if (!crowd) return;
  const hum = opts.crowdHum ?? 1, v = volOf('volCrowd'), on = (racing() || mode === 'quali') && hum > 0 && v > 0 && !muted && !paused && !document.hidden;
  let ex = .4; // (how excited: 0 to 1)
  if (racing() && (opts.crowdFollow ?? 1)) {
    if (step < GO) ex = .45 + .45 * clamp(1 - (GO - step) / 360, 0, 1); // (on the grid: rising as the lights come on)
    else if (step - GO < 360) ex = 1 - .55 * (step - GO) / 360;          // (the roar at the start)
    else ex = .42 + .4 * (mus ? mus.tense : 0);                         // (up for a close fight, and the final lap)
    if (sc || fcy || redFlag) ex = .16;                                  // (hushed behind a safety car)
    crowd.roar *= .985; ex = Math.max(ex, crowd.roar);                   // (a roar: the winner, a crash)
  }
  let near = hum === 2 ? 1 : 0; // (Everywhere: as loud all round the track)
  for (const s of stands) near = Math.max(near, clamp(1 - (Math.hypot(s.x - cam.x, s.y - cam.y) - s.L * .6) / 1500, 0, 1));
  const hc = watching() ? specTarget : car; if (hc && tunnel && tunnel.has(hc.idx)) near *= .25; // (in the tunnel: hardly heard)
  crowd.g.gain.setTargetAtTime(on ? (.15 + .85 * near) * (.15 + .85 * ex ** 1.5) * .04 * v : 0, ac.currentTime, .35); // (by a grandstand: about 8 dB under your engine; the start's roar about as loud)
  crowd.b1.frequency.setTargetAtTime(700 + 700 * Math.min(1, ex), ac.currentTime, .5); // (excited voices: higher)
}
// Chants (Options > Sound > Crowd): now and then a grandstand near the camera chants for its favourite, in its track's own
// style (a name chant, clapping, air horns or drums); the favourite is one of the friends (each track its own), and
// often you, if you're leading. Shouted syllables are noise through the vowel's two formants, as from thousands of voices.
let chantNext = 0;
const VOWEL_F = { a: [750, 1200], e: [500, 1900], i: [320, 2300], y: [320, 2300], o: [480, 850], u: [350, 900] };
function syllables(name) { // "Julian" -> Ju-lian, "Billy" -> Bil-ly, "Tia" -> Ti-a
  const w = name.replace(/[^A-Za-z]/g, ''), isV = ch => /[aeiouy]/i.test(ch), parts = []; if (!w) return [name];
  let i = 0, cur = '';
  while (i < w.length && !isV(w[i])) cur += w[i++];
  while (i < w.length) {
    while (i < w.length && isV(w[i])) cur += w[i++];
    let j = i; while (j < w.length && !isV(w[j])) j++;
    const cons = w.slice(i, j);
    if (j >= w.length) { cur += cons; i = j; break; }
    if (cons.length >= 2) { parts.push(cur + cons[0]); cur = cons.slice(1); } else { parts.push(cur); cur = cons; }
    i = j;
  }
  if (cur) parts.push(cur);
  if (parts.length === 1) { const m = parts[0].match(/^([^aeiouy]*[aeiouy])([aeiouy].*)$/i); if (m) return [m[1], m[2]]; }
  return parts;
}
function crowdFav() { // the grandstands' favourite at this track (you, often, if you're leading)
  const lead = standings()[0], names = cars.filter(c => !c.out).map(c => c.name), fr = names.filter(n => FRIENDS.includes(n) || n === 'You');
  if (lead === car && car && Math.random() < .6) return 'You';
  const pool = fr.length ? fr : names; return pool[nameHash(T.label) % pool.length] || 'You';
}
function chantTick() {
  if (!(opts.crowdChant ?? 1) || !racing() || !crowd || finished || sc || fcy || redFlag || step < GO + 600) return;
  if (!chantNext) chantNext = step + 60 * rnd(15, 45);
  if (step < chantNext) return;
  chantNext = step + 60 * (car && standings()[0] === car ? rnd(25, 50) : rnd(40, 80));
  chant();
}
function chant() {
  if (!ac || muted || !crowd || !stands.length) return;
  const near = standNear(cam.x, cam.y, 1300); if (near < .15) return;
  const style = nameHash(T.label + '#') % 4, fav = crowdFav(), nm = dn(fav), syl = syllables(nm), vol = .12 * near * volOf('volCrowd'), t0 = ac.currentTime + .05;
  let st = null, sd = Infinity; for (const s of stands) { const d = Math.hypot(s.x - cam.x, s.y - cam.y); if (d < sd) { sd = d; st = s; } } if (st) st.cheer = step + 240; // (on their feet)
  const voice = (t, s, len, v) => { const [f1, f2] = VOWEL_F[(s.match(/[aeiouy]/i) || ['a'])[0].toLowerCase()], src = ac.createBufferSource(), a = ac.createBiquadFilter(), b = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = crowd.buf; a.type = b.type = 'bandpass'; a.frequency.value = f1; a.Q.value = 4; b.frequency.value = f2; b.Q.value = 5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .04); g.gain.setValueAtTime(v, t + len * .6); g.gain.exponentialRampToValueAtTime(.001, t + len);
    src.connect(a).connect(g); src.connect(b).connect(g); g.connect(ac.destination); src.start(t, Math.random() * 3); src.stop(t + len + .05); };
  const clap = (t, v) => { for (let k = 0; k < 3; k++) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), tk = t + k * .013; // (thousands of hands: a smear of claps)
    s.buffer = crowd.buf; f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 1; g.gain.setValueAtTime(v, tk); g.gain.exponentialRampToValueAtTime(.001, tk + .08);
    s.connect(f).connect(g).connect(ac.destination); s.start(tk, Math.random() * 3); s.stop(tk + .1); } };
  const horn = (t, len, v) => { const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.setValueAtTime(v, t + len); g.gain.linearRampToValueAtTime(0, t + len + .08);
    for (const fq of [415, 523]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fq; o.connect(f); o.start(t); o.stop(t + len + .1); } f.connect(g).connect(ac.destination); };
  const drum = (t, low, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(low ? 110 : 190, t); o.frequency.exponentialRampToValueAtTime(low ? 55 : 120, t + .15);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .32); };
  const shout = (t, v) => syl.forEach((s, k) => voice(t + k * .22, s, k === syl.length - 1 ? .34 : .2, v)); // (the name, once)
  if (style === 0) { for (let r = 0; r < 4; r++) shout(t0 + r * .95, vol); [0, .18, .36].forEach(d => clap(t0 + 3.9 + d, vol * .8)); say(`🎶 The crowd chants "${syl.join('-')}! ${syl.join('-')}!"`, '#ffd08a'); }
  else if (style === 1) { for (let r = 0; r < 3; r++) [0, .25, .75, 1, 1.25].forEach(d => clap(t0 + r * 1.6 + d, vol * .8)); shout(t0 + 4.9, vol); say(`👏 The grandstand claps for ${nm}!`, '#ffd08a'); }
  else if (style === 2) { [[0, .22], [.36, .22], [.72, .7], [2, .22], [2.36, .22], [2.72, .9]].forEach(([d, l]) => horn(t0 + d, l, vol * .35)); shout(t0 + 3.9, vol); say(`📯 Air horns in the grandstand for ${nm}!`, '#ffd08a'); }
  else { for (let r = 0; r < 4; r++) [[0, 1], [.3, 1], [.6, 0], [.9, 0], [1.05, 1]].forEach(([d, lo]) => drum(t0 + r * 1.2 + d, lo, vol * .5)); shout(t0 + 4.9, vol); say(`🥁 Drums in the grandstand for ${nm}!`, '#ffd08a'); }
}
function crowdGasp(c, k = 1) { // a big crash: "ooh!", louder the nearer a grandstand and the camera
  if (!ac || muted || !crowd || opts.crowdGasp === 0 || !stands.length) return;
  let near = 0; for (const s of stands) near = Math.max(near, clamp(1 - (Math.hypot(s.x - c.x, s.y - c.y) - s.L) / 900, 0, 1));
  const vol = k * (.25 + .75 * near) * clamp(1 - Math.hypot(c.x - cam.x, c.y - cam.y) / 1600, .2, 1) * .13 * volOf('volCrowd');
  if (vol < .01 || performance.now() - (crowdGasp.last || 0) < 2500) return;
  crowdGasp.last = performance.now();
  const t0 = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = crowd.buf; f.type = f2.type = 'bandpass'; f.Q.value = 3; f2.Q.value = 2;
  f.frequency.setValueAtTime(700, t0); f.frequency.exponentialRampToValueAtTime(380, t0 + 1.4);   // (an "ooh": the vowel falling)
  f2.frequency.setValueAtTime(1300, t0); f2.frequency.exponentialRampToValueAtTime(800, t0 + 1.4);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .18); g.gain.exponentialRampToValueAtTime(.001, t0 + 1.8);
  src.connect(f).connect(g); src.connect(f2).connect(g); g.connect(ac.destination); src.start(t0, Math.random() * 2); src.stop(t0 + 1.9);
  crowd.roar = Math.max(crowd.roar, .7 * k); // (and a buzz after it)
}
function crowdCheer(s, k) { // the stand goes wild; and a cheer, louder the closer the camera is
  s.cheer = step + 150;
  const d = Math.hypot(s.x - cam.x, s.y - cam.y), vol = k * clamp(1 - d / 1400, 0, 1);
  if (!ac || muted || vol < .05 || performance.now() - (crowdCheer.last || 0) < 3000) return; // (one cheer at a time)
  crowdCheer.last = performance.now();
  const t0 = ac.currentTime, src = ac.createBufferSource(), n = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), dd = n.getChannelData(0);
  for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1;
  src.buffer = n;
  const b1 = ac.createBiquadFilter(), b2 = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  b1.type = b2.type = 'bandpass'; b1.frequency.value = 1150; b1.Q.value = .6; b2.frequency.value = 480; b2.Q.value = .9; // (the roar of voices, and the chest-deep bit)
  lfo.frequency.value = 6.5; lg.gain.value = .25 * vol * volOf('volCrowd'); lfo.connect(lg).connect(g.gain); // (the flutter of lots of people shouting)
  const v = .5 * vol * volOf('volCrowd');
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .3); g.gain.setValueAtTime(v, t0 + 1.1); g.gain.exponentialRampToValueAtTime(.001, t0 + 2.6);
  src.connect(b1).connect(g); src.connect(b2).connect(g); g.connect(ac.destination);
  src.start(t0); src.stop(t0 + 2.8); lfo.start(t0); lfo.stop(t0 + 2.8);
}
function cheerNear(c, k) { // an overtake: the nearest stand, if it's close enough to see it
  let best = null, bd = Infinity;
  for (const s of stands) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (d < s.L + 320 && d < bd) { bd = d; best = s; } }
  if (best) crowdCheer(best, k);
}
function launchFireworks() { fwUntil = step + 540; fwNext = step; const main = stands[0]; if (main) crowdCheer(main, 1.2); if (crowd) crowd.roar = 1.2; } // (and the whole crowd roars)
function fireworksTick() {
  if (step < fwUntil && step >= fwNext) { // a burst over the start line (or the main stand)
    fwNext = step + Math.round(rnd(14, 32));
    const main = stands[0], cx = main ? main.x + Math.cos(main.a + Math.PI / 2) * (main.D + 60) : P[0].x, cy = main ? main.y + Math.sin(main.a + Math.PI / 2) * (main.D + 60) : P[0].y;
    const x = cx + rnd(-420, 420), y = cy + rnd(-200, 200), hue = rnd(0, 360), n = Math.round(rnd(36, 60)), sp = rnd(2.2, 4.2);
    for (let k = 0; k < n; k++) { const a = k / n * 6.283 + rnd(-.1, .1), v = sp * rnd(.75, 1.05); fireworks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(60, 95), max: 95, col: `hsl(${(hue + rnd(-20, 20)) | 0},95%,65%)` }); }
    if (ac && !muted && eng) { engineBang(.18 * volOf('volFx') / Math.max(.01, volOf('volEng')), 160, 0, .35); for (let k = 0; k < 4; k++) engineBang(.05 * volOf('volFx') / Math.max(.01, volOf('volEng')), rnd(2500, 4200), .35 + k * .07, .05); } // (the boom, and the crackle)
  }
  for (const p of fireworks) { p.x += p.vx; p.y += p.vy; p.vx *= .975; p.vy = p.vy * .975 + .035; p.life--; }
  fireworks = fireworks.filter(p => p.life > 0);
}
function drawFireworks(tf) {
  if (!fireworks.length || opts.gfxFx === 0) return;
  setT(...tf); ctx.globalCompositeOperation = 'lighter';
  for (const p of fireworks) { ctx.globalAlpha = Math.min(1, p.life / 40); ctx.fillStyle = p.col; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); ctx.globalAlpha *= .35; ctx.fillRect(p.x - p.vx * 3 - 1.5, p.y - p.vy * 3 - 1.5, 3, 3); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function placePosts() { // marshal posts: every ~700px, alternating sides, just behind the barrier
  posts = [];
  for (let d = 350, k = 0; d < trackLen; d += 700, k++) {
    const p = atDist(d), s = k & 1 ? 1 : -1;
    if (s === pit.side && pit.set.has(p.i)) continue;
    const q = offset(p, s * (ro[p.i] + 16));
    if (surf(q.x, q.y) !== 4 || inStand(q.x, q.y) || isWater(q.x, q.y)) continue;
    posts.push({ x: q.x, y: q.y, a: p.a, i: p.i, s, sock: posts.length % 3 === 1 }); // (every third: a windsock)
  }
}
// The white flag (Rules > Flags & safety > Flags): F1 style, a slow vehicle ahead (the medical car or a recovery truck out
// on the circuit, a car limping round on a broken wheel, a failing engine, a puncture): the marshals before it wave white,
// and you're told as you come up to it. US style: the final lap instead.
let slowC = { step: -1, L: [] };
function slowOnes() { // (sample indexes of whatever's crawling round, worked out once a frame)
  if (slowC.step === step) return slowC.L;
  const L = []; for (const r of recov) if (r.s != null && r.state !== 'done') L.push(atDist(r.s).i);
  for (const c of cars) if (!c.out && !c.done && !c.inPit && !c.pitting && c.idx != null && (c.limp != null || c.fail || (c.punct && Math.abs(c.f) < 5))) L.push(c.idx);
  slowC = { step, L }; return L;
}
function whiteTick() { // (every 10 frames: your warning as you come up to a slow vehicle)
  if ((opts.whiteFlag ?? 1) !== 1 || !car || car.out || car.done || !racing() || step < GO) return;
  for (const i of slowOnes()) { const d = (cum[i] - cum[car.idx] + trackLen) % trackLen; if (d > 30 && d < 600 && step - (car.whiteAt ?? -1e9) > 60 * 8) { car.whiteAt = step; car.tlNote = { t: '⬜  WHITE FLAG — slow vehicle ahead', bg: '#4a4f57', until: step + 150 }; beep(660, .06, 'square', .03); break; } }
}
function postFlag(p) { // what this post is waving right now (null: nothing)
  if (!racing() && mode !== 'spectate') return null;
  if (finishers.length || finished) return Math.min(p.i, N - p.i) < N / 12 ? 'cheq' : null;
  if (step >= GO && step < GO + 180) return 'green';
  if (sc && !sc.gone) return 'yellow';
  for (const z of yellows) { const d = (z.idx - p.i + N) % N; if (d < 70 || d > N - 12) return 'yellow'; if (d > N - 80) return 'green'; } // (the posts before an incident: yellow; the one just after it: green)
  for (const o of oils) if (step - o.at < 600 && step < o.until) { const d = (o.idx - p.i + N) % N; if (d < 90) return 'oil'; } // (oil ahead: the slippery-surface flag)
  for (const i of spillHot) { const d = (i - p.i + N) % N; if (d < 90) return 'oil'; } // (gravel on the track ahead: the same flag)
  const wf = opts.whiteFlag ?? 1; if (wf === 1) for (const i of slowOnes()) { const d = (cum[i] - cum[p.i] + trackLen) % trackLen; if (d < 1100) return 'white'; } // (a slow vehicle ahead: the posts before it)
  if (wf === 2 && finalSaid && !finishers.length && Math.min(p.i, N - p.i) < N / 12) return 'white'; // (US style: the final lap)
  for (const c of cars) if (c.blue && !c.out) { const d = (p.i - c.idx + N) % N; if (d < 40) return 'blue'; }
  return null;
}
function drawTunnel(focus) { // the tunnel's roof: a slab of concrete over the track, see-through while your car's inside it
  if (!tunnel) return;
  const ids = [...tunnel].sort((a, b) => a - b), inside = focus && tunnel.has(focus.idx), o = TW / 2 + 26;
  const side = s => ids.map(i => offset({ x: P[i].x, y: P[i].y, a: ang[i] }, s * o));
  const L = side(-1), R2 = side(1).reverse();
  ctx.fillStyle = `rgba(58,60,68,${inside ? .3 : .96})`; ctx.beginPath(); [...L, ...R2].forEach((p, k) => k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
  if (!inside) { // vents and joints on the roof, and the portals at each end
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3;
    for (let k = 0; k < ids.length; k += 6) { const a = L[k], b = side(1)[k]; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.fillStyle = '#2a2b31'; for (const k of [0, ids.length - 1]) { const a = L[k], b = side(1)[k]; ctx.save(); ctx.lineWidth = 10; ctx.strokeStyle = '#26272d'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore(); }
  }
}
function drawPosts() {
  const vr = Math.hypot(VW, VH) / zm / 2 + 100;
  for (const p of posts) {
    if (Math.abs(p.x - cam.x) > vr || Math.abs(p.y - cam.y) > vr) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-6, -4 + 3, 14, 11);
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(-8, -5, 14, 10); ctx.fillStyle = '#f07a12'; ctx.fillRect(-8, p.s > 0 ? 3 : -5, 14, 2); // the post
    const flag = postFlag(p), wave = Math.sin(step * .35 + p.i) * (flag ? 5 : 0);
    for (const [mx, my] of [[-12, 0], [9, 0]]) { ctx.fillStyle = '#f07a12'; ctx.beginPath(); ctx.arc(mx, my, 3.2, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, 7); ctx.fill(); } // two marshals in orange
    if (flag) { // the flag, waved over the barrier towards the track
      ctx.translate(9, 0); ctx.rotate(-p.s * (Math.PI / 2) + wave * .06);
      ctx.fillStyle = '#333'; ctx.fillRect(0, -1, 18, 2);
      if (flag === 'cheq') for (let u = 0; u < 3; u++) for (let v = 0; v < 2; v++) { ctx.fillStyle = (u + v) & 1 ? '#111' : '#fff'; ctx.fillRect(8 + u * 4, -1 + v * 4 + wave * .3, 4, 4); }
      else if (flag === 'oil') for (let u = 0; u < 4; u++) { ctx.fillStyle = u % 2 ? '#e53030' : '#ffd400'; ctx.fillRect(8 + u * 3, -1 + wave * .3, 3, 10); } // (yellow and red stripes: a slippery surface)
      else { ctx.fillStyle = { yellow: '#ffd400', green: '#1fbf4a', blue: '#2b6fe0', white: '#f4f4f4' }[flag]; ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(20, 1 + wave * .4); ctx.lineTo(8, 9 + wave * .2); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
    if (p.sock) drawSock(p);
  }
}
function drawCrowds() {
  const t = performance.now() / 1000, vr = Math.hypot(VW, VH) / zm / 2 + 700;
  for (const s of stands) {
    if (Math.hypot(s.x - cam.x, s.y - cam.y) > vr) continue;
    if (opts.gfxCrowd === 0) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.drawImage(s.calm[0], -s.L - 4, 0); ctx.restore(); continue; } // (still crowds: one picture)
    const cheering = s.cheer > step, excited = cheering || ((racing() || mode === 'trial' || mode === 'quali') && cars.some(c => Math.hypot(c.x - s.x, c.y - s.y) < s.L + 250)); // a car going by (or an overtake!): on their feet
    const set = excited ? s.hype : s.calm, img = set[Math.floor(t * (cheering ? 14 : excited ? 9 : 4) + s.seed) % set.length];
    const wave = (t * 260 + s.seed * 100) % (2 * s.L + 2600) - s.L - 300; // Mexican wave: runs along the stand every so often
    const x0 = -s.L - 4, a = clamp(wave - 50 - x0, 0, img.width), b = clamp(wave + 50 - x0, 0, img.width);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    if (a === b) ctx.drawImage(img, x0, 0); // (no wave on this stand right now)
    if (cheering) for (let k = 0; k < 8; k++) { const u = -s.L + (k + .5) * 2 * s.L / 8, w = 18 + (k * 23) % (s.D - 30), sw = Math.sin(t * 9 + k) * 4; ctx.fillStyle = '#333'; ctx.fillRect(u, w - 8, 1, 8); ctx.fillStyle = CROWD[(k * 3) % CROWD.length]; ctx.fillRect(u + 1, w - 8 + sw * .2, 7, 5); } // (flags out)
    else { // the pre-drawn crowd either side of the wave, and the fans in it drawn standing up
      if (a > 0) ctx.drawImage(img, 0, 0, a, img.height, x0, 0, a, img.height);
      if (b < img.width) ctx.drawImage(img, b, 0, img.width - b, img.height, x0 + b, 0, img.width - b, img.height);
      s.seats.forEach((g, k) => {
        ctx.fillStyle = CROWD[k];
        for (let j = 0; j < g.length; j += 3) {
          const u = g[j]; if (u - x0 < a || u - x0 >= b) continue;
          const up = Math.max(0, 1 - Math.abs(u - wave) / 45);
          ctx.fillRect(u, g[j + 1] - up * 4, 4 + up, 4 + up);
        }
      });
    }
    ctx.restore();
  }
}

// ---- Audio ----
let ac, eng, gain, squeal, squealBp = null, sfx = null, muted = false;
function audio() {
  if (ac) return;
  try {
    ac = new AudioContext();
    eng = engineInit(); gain = eng.out; othersInit();
    // Tyre squeal: looped white noise through a narrow band-pass
    const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 8; squealBp = bp;
    squeal = ac.createGain(); squeal.gain.value = 0;
    noise.connect(bp).connect(squeal).connect(ac.destination); noise.start(); squeal.connect(eng.revG); squeal.connect(eng.slapG);
    musicInit(); crowdInit(); surfInit();
  } catch (e) {}
}
function silence() { hush(); if (gain) { gain.gain.setTargetAtTime(0, ac.currentTime, .05); squeal.gain.setTargetAtTime(0, ac.currentTime, .05); } if (sfx) for (const g of [sfx.gravel.g, sfx.grass.g, sfx.wet.g, sfx.rg, sfx.rain.g, sfx.roof.g]) g.gain.setTargetAtTime(0, ac.currentTime, .05); if (eng && eng.nb) eng.nb.g.gain.setTargetAtTime(0, ac.currentTime, .05); }
// The gearbox (for the gear display, rev lights and engine note): 6 gears. The cars accelerate far faster than real ones,
// so on full throttle the revs climb through each gear at their own pace (longer in the higher gears) and then it
// changes up: a clean "waaah... waaaah... waaaaah" instead of a gear every quarter of a second. Lifting and braking
// follow the speed, changing down (with a blip) as it falls. gb.s: how far through this gear's revs (0 to 1).
const GEAR_TOP = [.3, .45, .59, .72, .86, 1]; // (the share of top speed each gear runs out at)
function gearbox(c, clock) { return gearboxAt(c, clock ?? step); } // (clock: the game's frame counter, or the Settings rev test's own)
function gearboxAt(c, step) {
  const gb = c.gb || (c.gb = { g: 0, s: 0, at: -1, rpm: 0 });
  if (c === car && c.lch && !c.launch && Math.abs(c.f || 0) < .5) { gb.g = 0; gb.s = gb.rpm = c.lch.rev; gb.at = step; return gb; } // (revving on the grid: a clutch start)
  if (gb.at === step) return gb;
  const v = Math.min(1.08, Math.abs(c.f || 0) / 11); let want = GEAR_TOP.findIndex(t => v < t * .97); if (want < 0) want = 5;
  const sv = g => { const lo = g ? GEAR_TOP[g - 1] * .97 : 0, hi = g === 5 ? 1.12 : GEAR_TOP[g]; return clamp((v - lo) / (hi - lo), 0, 1); }; // (where the speed puts the revs in gear g)
  if (step - gb.at > 3) { gb.g = want; gb.s = sv(want); } // (not heard for a while, e.g. the camera just moved to this car: straight into the right gear)
  gb.at = step;
  if (want > gb.g) { // pulling through this gear: the revs rise at their own pace, then it changes up
    gb.s = Math.min(1, gb.s + 1 / (20 + 6 * gb.g));
    if (gb.s >= 1) { gb.g++; gb.shiftAt = step; gb.up = true; gb.s = Math.min(sv(gb.g), .12); }
  } else if (want < gb.g && step - (gb.shiftAt ?? -99) > 6) { gb.g--; gb.shiftAt = step; gb.up = false; gb.s = sv(gb.g); } // changing down
  else { const t = sv(gb.g); gb.s += t > gb.s ? Math.min(t - gb.s, 1 / (14 + 4 * gb.g)) : (t - gb.s) * .15; }
  gb.rpm = gb.s;
  return gb;
}
