// ---- Charts after the race (G, or the button on the results): lap times (yours, the winner's), and everyone's position
// lap by lap (yours highlighted)
let chartsOpen = false;
function drawCharts() {
  ctx.fillStyle = 'rgba(0,0,0,.66)'; ctx.fillRect(0, 0, VW, VH);
  hit(0, 0, VW, VH, () => chartsOpen = false);
  const w = Math.min(VW - 24, 920), h = 560, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); panel(x, y, w, h, 16); hit(x, y, w, h, () => {});
  txt('📈  RACE CHARTS', x + 26, y + 38, F(20, true), '#fff'); txt(`${T.label} · ${cars.length} cars`, x + w - 26, y + 38, F(12), INFO, 'right');
  const me = car && !car.gone ? car : null, win = finishers[0] || standings()[0];
  // Lap times: you and the winner
  const cx = x + 60, cw = w - 90, cy = y + 64, ch = 170;
  const series = [...new Set([win, me].filter(Boolean))].map(c => ({ c, v: c.lapHist || [] })).filter(s => s.v.length);
  txt('LAP TIMES', x + 26, cy - 6, F(11, true), INFO);
  if (series.length) {
    const all = series.flatMap(s => s.v), lo = Math.min(...all), hi = Math.max(...all), span = Math.max(.5, hi - lo), laps = Math.max(...series.map(s => s.v.length));
    const X = i => cx + (laps > 1 ? i / (laps - 1) : .5) * cw, Y = v => cy + 10 + (v - lo) / span * (ch - 20);
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; for (let k = 0; k <= 4; k++) { const v = lo + span * k / 4, yy = Y(v); ctx.beginPath(); ctx.moveTo(cx, yy); ctx.lineTo(cx + cw, yy); ctx.stroke(); txt(v.toFixed(2), cx - 8, yy + 4, F(10), DIM, 'right'); }
    for (let i = 0; i < laps; i++) txt(String(i + 1), X(i), cy + ch + 14, F(10), DIM, 'center');
    for (const s of series) {
      const col = s.c === me ? ACC : '#e8ecf2'; ctx.strokeStyle = col; ctx.lineWidth = s.c === me ? 2.5 : 1.8; ctx.beginPath(); s.v.forEach((v, i) => i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))); ctx.stroke();
      s.v.forEach((v, i) => { ctx.fillStyle = v === Math.min(...s.v) ? '#b98cff' : col; ctx.beginPath(); ctx.arc(X(i), Y(v), v === Math.min(...s.v) ? 4.5 : 2.5, 0, 7); ctx.fill(); });
    }
    let lx = cx + cw; for (const s of series.slice().reverse()) { const t = s.c === me ? 'You' : dn(s.c.name) + ' (winner)'; ctx.font = F(12, true); lx -= ctx.measureText(t).width + 26; ctx.fillStyle = s.c === me ? ACC : '#e8ecf2'; ctx.fillRect(lx, cy - 14, 14, 3); txt(t, lx + 18, cy - 9, F(12, true), '#fff'); }
    txt('(lower is quicker · purple: best lap)', cx + cw, cy + ch + 30, F(10), DIM, 'right');
  }
  // Position by lap: everyone
  const py = cy + ch + 56, ph = h - (py - y) - 40, n = cars.length, laps = Math.max(1, ...cars.map(c => (c.posLaps || []).length - 1));
  txt('POSITION BY LAP', x + 26, py - 6, F(11, true), INFO);
  const PX_ = i => cx + i / laps * cw, PY = p => py + 8 + (p - 1) / Math.max(1, n - 1) * (ph - 16);
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; for (let i = 0; i <= laps; i++) { ctx.beginPath(); ctx.moveTo(PX_(i), py + 4); ctx.lineTo(PX_(i), py + ph - 4); ctx.stroke(); txt(i ? String(i) : 'Grid', PX_(i), py + ph + 12, F(10), DIM, 'center'); }
  for (const p of [1, Math.ceil(n / 2), n]) txt('P' + p, cx - 8, PY(p) + 4, F(10), DIM, 'right');
  for (const c of [...cars].sort((a, b) => (a === me) - (b === me))) { // (yours drawn last, on top)
    const v = c.posLaps || []; if (v.length < 2) continue;
    ctx.strokeStyle = c === me ? ACC : c.col; ctx.globalAlpha = c === me ? 1 : .55; ctx.lineWidth = c === me ? 3.5 : 1.6; ctx.beginPath(); v.forEach((p, i) => i ? ctx.lineTo(PX_(i), PY(p)) : ctx.moveTo(PX_(i), PY(p))); ctx.stroke();
    ctx.globalAlpha = 1; const lp = v[v.length - 1]; txt(`${lp}. ${c === me ? 'You' : dn(c.name)}`, PX_(v.length - 1) + 6, PY(lp) + 4, F(c === me ? 11 : 9, c === me), c === me ? ACC : '#c8ced6');
  }
  txt('Click or G / Esc to close', VW / 2, y + h - 12, F(11), DIM, 'center');
}
// ---- The podium ceremony (🏆 on the results, or by itself: Options > HUD): the top three's cars parked in front of the
// podium, the drivers walking up onto it, the trophies and a fanfare, then champagne everywhere, confetti and camera flashes
let cere = null, cereDone = false; // (cereDone: this race's has played)
// Victory sting (Options > Sound > Music): a few triumphant bars as you take the chequered flag first (and, if you like, a
// shorter "ta-da" for a podium), in the key the track's music is in; the music ducks under it. Brass, synth or 8-bit.
function sting(win) {
  const st = opts.sting ?? 1; if (!ac || muted || !st || (!win && st < 2)) return;
  const style = opts.stingStyle ?? 0, t0 = ac.currentTime + .05, v = .05 * volOf('volMus'), key = mus && mus.song ? 48 + ((mus.song.root + (mus.liftNow | 0)) % 12) : 58;
  if (mus) mus.duck = t0 + (win ? 3.4 : 1.8);
  const note = (t, m, d, vol) => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), chip = style === 2;
    o.type = chip ? 'square' : 'sawtooth'; o.frequency.value = midiHz(m); f.type = 'lowpass';
    f.frequency.setValueAtTime(style === 0 ? 700 : 3200, t); f.frequency.linearRampToValueAtTime(style === 0 ? 2600 : 3200, t + .1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * (chip ? .6 : 1), t + (chip ? .005 : .04)); g.gain.setTargetAtTime(0, t + d * .8, chip ? .04 : .15);
    o.connect(f).connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .8); };
  const chord = (t, ns, d, vol) => ns.forEach(n => note(t, key + n, d, vol));
  const cymbal = t => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = mus ? mus.noise : null; if (!s.buffer) return; s.loop = true; f.type = 'highpass'; f.frequency.value = 6000;
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.05 * volOf('volMus'), t + .05); g.gain.exponentialRampToValueAtTime(.001, t + 1.6); s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + 1.7); };
  if (!win) { note(t0, key + 19, .16, v * 1.1); note(t0 + .17, key + 24, .7, v * 1.2); chord(t0 + .17, [0, 4, 7, 12], .8, v * .45); return; } // (a podium: "ta-da")
  if (style === 2) { // 8-bit: arpeggios up two octaves, then the top note held
    [0, 4, 7, 12, 16, 19, 24, 28].forEach((n, i) => note(t0 + i * .07, key + 12 + n, .1, v));
    [5, 9, 12, 17].forEach((n, i) => note(t0 + .62 + i * .07, key + 12 + n, .1, v)); [7, 11, 14, 19].forEach((n, i) => note(t0 + .95 + i * .07, key + 12 + n, .1, v));
    note(t0 + 1.3, key + 36, .9, v * 1.1); chord(t0 + 1.3, [0, 4, 7], 1, v * .5); return;
  }
  [[0, 7, .14], [.15, 7, .14], [.3, 7, .14], [.45, 12, .5], [1, 9, .2], [1.2, 11, .2], [1.4, 12, 1.2]].forEach(([dt, n, d]) => note(t0 + dt, key + 12 + n, d, v * 1.2)); // (the tune)
  [[0, [0, 4, 7], .45], [.45, [5, 9, 12], .5], [1, [7, 11, 14], .4], [1.4, [0, 4, 7, 12], 1.4]].forEach(([dt, ns, d]) => chord(t0 + dt, ns, d, v * .5)); // (the chords)
  for (let k = 0; k < 8; k++) { const t = t0 + 1 + k * .05, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(55, t + .2); // (a drum roll into the last chord)
    g.gain.setValueAtTime(.12 * volOf('volMus') * (k + 1) / 8, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .3); }
  cymbal(t0 + 1.4);
}
function startCeremony() { const top3 = podium(); if (top3.length < 3) return; cere = { t0: performance.now(), top3, drops: [], conf: [], flashes: [], played: false }; cereDone = true; }
function fanfare() { // a short brass fanfare, a timpani roll into the last chord
  if (!ac || muted || opts.music === 0) return;
  const t0 = ac.currentTime + .05, v = .045 * volOf('volMus'), key = 58;
  const brass = (t, m, d, vol) => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = midiHz(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(2400, t + .12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .06); g.gain.setTargetAtTime(0, t + d * .85, .15);
    o.connect(f).connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .8); };
  [[0, 0, .22], [.24, 7, .22], [.48, 12, .45], [1, 11, .22], [1.24, 7, .22], [1.48, 9, .45], [2, 12, 1.2]].forEach(([dt, n, d]) => brass(t0 + dt, key + 12 + n, d, v * 1.2));
  [[0, 0, .95], [1, 5, .45], [1.5, 7, .45], [2, 0, 1.5]].forEach(([dt, n, d]) => [0, 4, 7, 12].forEach(k => brass(t0 + dt, key + n + k, d, v * .55)));
  for (let k = 0; k < 10; k++) { const t = t0 + 1.5 + k * .05, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(55, t + .2);
    g.gain.setValueAtTime(.14 * volOf('volMus') * (k + 1) / 10, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .3); }
}
function drawCeremony() {
  const C = cere, t = (performance.now() - C.t0) / 1000, cx = VW / 2, sy = VH * .42, W3 = 150;
  if (t > .8 && !C.pa) { C.pa = true; paSay('podium', { a: paName(C.top3[0]), b: paName(C.top3[1]), c: paName(C.top3[2]) }, 4); } // (the announcer presents them)
  if (t > 2.4 && !C.played) { C.played = true; fanfare(); }
  ctx.fillStyle = '#0c0e14'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => { if (t > 2) cere = null; });
  for (let k = 0; k < 3; k++) { const x = cx + Math.sin(t * .6 + k * 2.1) * VW * .32, g = ctx.createRadialGradient(x, sy, 0, x, sy, 280); g.addColorStop(0, 'rgba(255,238,200,.12)'); g.addColorStop(1, 'rgba(255,238,200,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
  ctx.fillStyle = '#7a1f25'; ctx.fillRect(cx - 40, sy + 60, 80, VH); // (the red carpet up to the podium)
  const slot = [[-1, 1, 62], [0, 0, 86], [1, 2, 44]], at = s => cx + s * (W3 + 14); // [where, which car, height]
  for (const [s, k, hgt] of slot) { // the platforms, seen from above: the higher, the bigger its shadow
    const x = at(s) - W3 / 2, y = sy - 40;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x + hgt * .18, y + hgt * .22, W3, 80);
    ctx.fillStyle = ['#d9b43a', '#b8bec8', '#b87a45'][k]; ctx.fillRect(x, y, W3, 80);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, W3, 6);
    txt(String(k + 1), x + 14, y + 72, F(22, true), 'rgba(0,0,0,.35)');
  }
  const walk = clamp((t - .6) / 1.6, 0, 1), ease = walk * walk * (3 - 2 * walk);
  for (const [s, k] of slot) { // the cars, parked nose-in below the podium; the drivers walking from them up onto it
    const c = C.top3[k]; if (!c) continue;
    const px = at(s), py = sy + 150, dx = px, dy = sy;
    ctx.save(); setT(2.2, 0, 0, 2.2, px, py); drawCar(0, 0, -Math.PI / 2, 0, c.col, false, c.liv); ctx.restore();
    const x = px + (dx - px) * ease + (walk < 1 ? Math.sin(t * 14) * 1.5 : 0), y = py - 30 + (dy - (py - 30)) * ease, arms = t > 2.4 ? 1 : 0;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 5, 15, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c.col; ctx.beginPath(); ctx.ellipse(x, y, 15, 9, 0, 0, 7); ctx.fill(); // (shoulders, in their race suit)
    if (arms) for (const sd of [-1, 1]) { ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(x + sd * 17, y - 8 - Math.sin(t * 3 + sd) * 3, 4.5, 0, 7); ctx.fill(); }
    drawHelmTop(x, y, 8, c === car ? myHelm() : { ...helmOf(c.name), col: c.liv && c.liv.c2 || '#f4f4f4', c2: c.col }); // (their helmet, from above, facing the podium)
    if (t > 2.4) txt('🏆', x - 17, y - 14 - (k === 0 ? Math.sin(t * 4) * 3 : 0), F(k === 0 ? 20 : 15), '#fff', 'center');
    txt(dn(c.name), px, sy + 62, F(15, true), c === car ? ACC : '#fff', 'center');
    const tt = c.finishStep ? (k === 0 ? `${((c.finishStep - GO) / 60 + penOf(c)).toFixed(2)}s` : `+${((c.finishStep - GO) / 60 + penOf(c) - (C.top3[0].finishStep - GO) / 60 - penOf(C.top3[0])).toFixed(2)}`) : '';
    txt(tt, px, sy + 80, F(12), DIM, 'center');
    if (t > 4.6 && t < 12) for (let j = 0; j < 6; j++) { // champagne!
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.2 + (s ? -s * .5 : 0), v = rnd(4, 9);
      C.drops.push({ x: x + 16, y: y - 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(30, 60) });
    }
  }
  for (const d of C.drops) { d.x += d.vx; d.y += d.vy; d.vx *= .97; d.vy = d.vy * .97 + .12; d.life--; ctx.fillStyle = `rgba(255,240,190,${Math.min(.85, d.life / 30)})`; ctx.fillRect(d.x - 1, d.y - 1, 4, 4); }
  C.drops = C.drops.filter(d => d.life > 0);
  if (t > 2.4 && C.conf.length < 260) for (let j = 0; j < 4; j++) C.conf.push({ x: rnd(0, VW), y: -10, vy: rnd(1.5, 3.5), r: rnd(0, 6), c: `hsl(${rnd(0, 360)},90%,62%)` });
  for (const q of C.conf) { q.y += q.vy; q.x += Math.sin(q.y * .03 + q.r) * .8; q.r += .08; if (q.y > VH + 10) q.y = -10; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.fillStyle = q.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore(); }
  if (Math.random() < .08) C.flashes.push({ x: Math.random() < .5 ? rnd(0, VW * .2) : rnd(VW * .8, VW), y: rnd(VH * .2, VH * .9), life: 8 }); // (the photographers)
  for (const f of C.flashes) { f.life--; ctx.fillStyle = `rgba(255,255,255,${f.life / 10})`; ctx.beginPath(); ctx.arc(f.x, f.y, 10 + (8 - f.life) * 3, 0, 7); ctx.fill(); }
  C.flashes = C.flashes.filter(f => f.life > 0);
  txt('🏆  PODIUM', cx, 54, F(30, true), ACC, 'center');
  txt(`${T.label}${season ? ` · round ${season.round + 1} of ${season.tracks.length}` : ''}`, cx, 80, F(15), INFO, 'center');
  if (t > 2) txt('Click, or Enter, to carry on', cx, VH - 18, F(13), DIM, 'center');
}
defOpts('opts', 'HUD', 'Podium', [
  { id: 'cere', label: 'Podium ceremony', vals: ['Off', 'From the results (🏆)', 'When you finish in the top 3', 'After every race'], def: 2, desc: 'The top three up on the podium: trophies, a fanfare, champagne and confetti. It can play by itself, or from a button on the results.' },
]);
// ---- Post-race interviews (Options > Commentary): after a race, a reporter has a question for you, about how it went.
// Answer humbly, confidently, or with some fire: the fans like all of it (some more than others), and a fiery answer
// about another driver makes them want to get you back (in a championship, next round). The winner's word first.
const IV_Q = {
  win: ['What a race! How does it feel to win today?', 'That was a brilliant drive. Where did the pace come from?'],
  podium: ['A podium! Happy with that?', 'Up on the podium today. Could you have won it?'],
  back: ['You came through the field today. How did you do it?', 'Great recovery drive. What was the key?'],
  out: ["A tough day: you didn't make it to the end. What happened?"],
  pen: ['The stewards had words with you today. Fair?'],
  lost: ['You lost places today. What went wrong?'],
  mid: ['A solid race. What did you learn out there?', 'Not the result you wanted? Or about right?'],
};
const IV_A = { // [humble, confident, fiery] ({r}: a driver to have a go at)
  win: [['The team gave me a great car. It is all down to them.', 2], ['I knew we had the pace. Nobody was touching us today.', 1], ['{r} made it hard work, but the best driver won.', 3]],
  podium: [["A podium's a great result. We'll keep building.", 2], ['We were close. Next time, the top step.', 1], ['If {r} had raced fair, I would have won that.', 3]],
  back: [['I just kept my head down and kept pushing.', 2], ['The car was mega. I could pass anyone today.', 1], ["{r} was holding everyone up. I'm glad I got past.", 3]],
  out: [["My fault. I'll learn from it.", 2], ['These things happen. We go again.', 1], ['{r} knows what they did. Ask them.', 3]],
  pen: [['The stewards are right. Lesson learned.', 2], ["It's racing. I'll take it and move on.", 1], ["Harsh. {r} got away with far worse.", 3]],
  lost: [["Not our day. We'll work out why.", 2], ["The pace was there, the result wasn't.", 1], ['{r} ruined my race today.', 3]],
  mid: [['Every race you learn something. Good points.', 2], ['A decent haul. Watch this space.', 1], ["{r} was lucky today. Won't happen again.", 3]],
};
const IV_REACT = [['A gracious answer. The fans will like that.', 'Humble'], ['Confident! That will get people talking.', 'Confident'], ['Ooh! Fighting talk. {r} will have heard that.', 'Fiery']];
let iv = null; // (the interview on screen: { k, q, r, pick, win })
function openInterview() {
  if (!car || opts.interviews === 0) return;
  const res = result(), pos = res.indexOf(car) + 1, grid = car.posHist[0] || pos, k = car.out ? 'out' : pos === 1 ? 'win' : pos <= 3 ? 'podium' : penOf(car) || car.pens ? 'pen' : grid - pos >= 3 ? 'back' : pos - grid >= 3 ? 'lost' : 'mid';
  const near = res.filter(c => c !== car && !c.out).sort((a, b) => Math.abs(res.indexOf(a) - pos) - Math.abs(res.indexOf(b) - pos)), rv = rivalCar(), r = (rv && rv !== car ? rv : near[0] || res[0]).name;
  const w = res[0], wq = w !== car ? bioOf(w.name).quote : null;
  iv = { k, q: anyOf(IV_Q[k]), r, pick: -1, win: w !== car ? { name: w.name, quote: wq } : null };
}
function answerInterview(i) {
  if (!iv || iv.pick >= 0) return;
  iv.pick = i; const fans = IV_A[iv.k][i][1]; stats.fans = (stats.fans || 0) + fans; saveStats(); addXp(10, 'Interview');
  if (i === 2 && season) { const g = season.grudges || (season.grudges = {}); g[iv.r] = g[iv.r] || {}; g[iv.r].You = Math.min(1, (g[iv.r].You || 0) + .5); } // (a fiery answer: they'll remember it next round)
  say(`🎤 You: "${IV_A[iv.k][i][0].replace('{r}', dn(iv.r))}"`, '#9cf'); if (i === 2) news(`${meName()} hits out at ${iv.r}`, `"${IV_A[iv.k][i][0].replace('{r}', iv.r)}"`);
}
function drawInterview() { // (over the results)
  if (!iv) return;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const w = 620, h = iv.win ? 380 : 320, x = VW / 2 - w / 2, y = VH / 2 - h / 2; panel(x, y, w, h, 16);
  txt('🎤  POST-RACE INTERVIEW', x + 24, y + 36, F(18, true), ACC); drawHelmOf('You', x + w - 40, y + 32, 18); // (you, in your helmet)
  let yy = y + 62;
  if (iv.win) { drawHelmOf(iv.win.name, x + 44, yy + 22, 20); txt(`${iv.win.name}, the winner:`, x + 76, yy + 16, F(13, true), '#fff'); wrap(`"${iv.win.quote}"`, x + 76, yy + 36, w - 100, 16, 'italic 13px system-ui, sans-serif', '#d6dbe0'); yy += 64; }
  txt('Reporter:', x + 24, yy + 18, F(12, true), INFO); wrap(iv.q, x + 104, yy + 18, w - 128, 18, F(15, true), '#fff');
  yy += 50;
  IV_A[iv.k].forEach(([a], i) => {
    const t = a.replace('{r}', dn(iv.r)), on = iv.pick === i, by = yy + i * 44, dim = iv.pick >= 0 && !on, hov = iv.pick < 0 && hovered(x + 24, by, w - 48, 38);
    ctx.fillStyle = on ? 'rgba(255,216,74,.2)' : hov ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 24, by, w - 48, 38, 10); ctx.fill();
    ctx.globalAlpha = dim ? .35 : 1; txt(['🙂', '😎', '🔥'][i], x + 42, by + 25, F(16), '#fff', 'center'); txt(`"${t}"`, x + 62, by + 24, F(13.5, on), '#fff'); ctx.globalAlpha = 1;
    if (iv.pick < 0) hit(x + 24, by, w - 48, 38, () => answerInterview(i));
  });
  if (iv.pick >= 0) { const [r, kind] = IV_REACT[iv.pick]; txt(`${r.replace('{r}', dn(iv.r))}  (${kind}: +${IV_A[iv.k][iv.pick][1]} fans)`, VW / 2, y + h - 52, F(13, true), GOOD, 'center'); }
  button(iv.pick >= 0 ? 'Done' : 'No comment', VW / 2 - 70, y + h - 40, 140, 30, () => iv = null, iv.pick >= 0);
}
function drawRaceResult() { // you finished: podium, your race in numbers, and how your position went
  const w = 800, h = 500, x = VW / 2 - w / 2, y = VH / 2 - h / 2, pos = result().indexOf(car) + 1, n = cars.length;
  panel(x, y, w, h, 16);
  const sprint = weekend.phase === 'sprint', kind = sprint ? 'Sprint · ' : elim ? 'Elimination · ' : weekend.two ? (weekend.phase === 'race2' ? 'Race 2 · ' : 'Race 1 · ') : '';
  const cp = classesOn() ? clsPos(car, result()) : pos, cn = classesOn() ? ` IN ${CLS_N[car.cls | 0]}` : '';
  txt(cp === 1 ? (elim ? '🏆  LAST ONE STANDING!' : sprint ? '🏆  SPRINT WIN!' : `🏆  YOU WIN${cn}!`) : `${sprint ? 'SPRINT: ' : ''}FINISHED P${cp}${cn}`, VW / 2, y + 46, F(34, true), cp === 1 ? ACC : '#fff', 'center');
  txt(`${T.label} · ${kind}${LAPS} lap${LAPS > 1 ? 's' : ''} · ${n} cars${classesOn() ? ` · P${pos} overall` : ''}`, VW / 2, y + 70, F(14), INFO, 'center');
  drawPodium(x + 200, y + 250, podium());
  const grid = car.posHist[0] || pos, gained = grid - pos, sx = x + 430;
  const stat = (k, label, val, col = '#fff') => { txt(label, sx, y + 112 + k * 26, F(11, true), DIM); txt(val, sx + 150, y + 112 + k * 26, F(16, true), col); };
  stat(0, 'GRID → FINISH', `P${grid} → P${pos}`);
  txt(gained > 0 ? `▲ ${gained}` : gained < 0 ? `▼ ${-gained}` : '=', sx + 330, y + 112, F(16, true), gained > 0 ? GOOD : gained < 0 ? BAD : DIM, 'right');
  stat(1, 'TOTAL TIME', `${(lapTimes.reduce((a, b) => a + b, 0) + penOf(car)).toFixed(2)}s${penOf(car) ? ` (+${penOf(car)}s)` : ''}`, penOf(car) ? '#ff9f43' : '#fff');
  stat(2, 'YOUR BEST LAP', fmt(car.best), '#b98cff');
  stat(3, 'FASTEST LAP', `${dn(raceFast.name)} ${fmt(raceFast.t)}`, raceFast.name === 'You' ? '#b98cff' : '#fff');
  if (wearOn()) stat(4, 'PIT STOPS', String(car.stops));
  stat(wearOn() ? 5 : 4, 'WALL HITS', String(hits));
  if (penOf(car) || car.strikes) stat(wearOn() ? 6 : 5, 'TRACK LIMITS', `${car.strikes || 0} strike${car.strikes === 1 ? '' : 's'}${penOf(car) ? ` · ${penOf(car)}s penalty` : ''}`, penOf(car) ? '#ff9f43' : '#fff');
  if (weekend.rivalQuote) txt(`💬 ${weekend.rivalQuote}${season && season.h2h ? ` · head-to-head: you ${season.h2h.you}, ${rivalName()} ${season.h2h.rival}` : ''}`, x + w / 2, y + 282, F(13, true), '#ff9f5a', 'center');
  drawPosChart(x + 30, y + 296, w - 60, 120, car.posHist, n);
  const nb = qr ? 4 : 3, bw = qr ? 150 : 170, bx = VW / 2 - (bw * nb + 12 * (nb - 1)) / 2, byy = y + h - 54;
  const r1 = twoRaces() && weekend.phase === 'gp';
  button(sprint ? 'Grand Prix (Enter)' : r1 ? 'Race 2 (Enter)' : 'Race again (R)', bx, byy, bw, 38, sprint ? startGP : r1 ? startRace2 : () => reset(), true);
  button('Replay (V)', bx + bw + 12, byy, bw, 38, startReplay);
  button('Menu (Esc)', bx + 2 * (bw + 12), byy, bw, 38, quitToMenu);
  if (qr) button('⚡ Another (Q)', bx + 3 * (bw + 12), byy, bw, 38, quickRace); // (a quick race: roll again)
  button('📈 Charts (G)', x + w - 150, y + 16, 134, 30, () => chartsOpen = true);
  if (opts.shareBtns !== 0) button('📸 Card', x + w - 262, y + 16, 104, 30, () => showShot(raceCard(), 'race-' + T.label, 'Your race, on a card', `${dn('You')}: ${car.out ? 'out' : 'P' + pos} at ${T.label} in Mini Racer`));
  if (xpRace && xpRace.total && opts.xpOn !== 0) { txt(`+${xpRace.total} XP  ·  ${xpRace.items.map(([k, v]) => `${k} ${v}`).join(' · ')}`, VW / 2, y + h - 66, F(12, true), ACC, 'center'); }
  if (opts.cere !== 0 && podium().length === 3) button('🏆 Podium', x + 16, y + 16, 110, 30, startCeremony);
  if (opts.interviews !== 0) button(iv && iv.pick >= 0 ? '🎤 Done' : '🎤 Interview', x + 134, y + 16, 130, 30, () => { if (!iv || iv.pick < 0) openInterview(); });
}
function drawSpecResult() { // the full result: podium on top, then everyone (in columns for a big field)
  const res = result(), L = listLayout(res.length, 16), w = Math.max(L.pw, 560); // (16 a column, so it fits under the podium)
  const rh = Math.min(L.rh, Math.floor((VH - 16 - 276) / L.per)); // (a 41-60 car field: tighter rows, so it all fits)
  const h = 60 + 126 + L.per * rh + 90, x = VW / 2 - w / 2, y = Math.max(8, VH / 2 - h / 2);
  panel(x, y, w, h, 16);
  const sprint = weekend.phase === 'sprint', what = sprint ? 'SPRINT RESULT' : elim ? 'ELIMINATION RESULT' : weekend.two ? (weekend.phase === 'race2' ? 'RACE 2 RESULT' : 'RACE 1 RESULT') : 'RACE RESULT';
  txt(car && car.out ? (car.elim ? `ELIMINATED AFTER LAP ${car.elim}` : `${what} — you retired`) : what, VW / 2, y + 38, F(26, true), ACC, 'center');
  drawPodium(VW / 2, y + 174, podium(), .8);
  let ly = y + 206;
  res.forEach((c, i) => {
    const cx = VW / 2 - L.pw / 2 + 10 + Math.floor(i / L.per) * L.cw, yy = ly + (i % L.per) * rh, me = c === car;
    ctx.fillStyle = c.col; ctx.fillRect(cx + 20, yy - 10, 10, 10);
    const dh = c.dhWith && res[i - 1] === c.dhWith, pn = dh ? i : i + 1; // (a dead heat: the same place)
    txt(`${pn}${c.dhWith ? '=' : ''}. ${dn(c.name)}`, cx + 38, yy, (me ? 'bold ' : '') + L.font, me ? ACC : '#fff');
    if (wearOn()) txt(`${c.stops} stop${c.stops === 1 ? '' : 's'}`, cx + L.cw * .62, yy, F(12), INFO, 'right');
    const ct = o => (fT(o) - GO) / 60 + penOf(o), t = !c.done ? (c.elim ? `Out L${c.elim}` : c.out ? 'DNF' : '—') : i === 0 ? `${ct(c).toFixed(3)}s` : res[0].done ? `+${(ct(c) - ct(res[0])).toFixed(3)}` : '—'; // (to the thousandth)
    if (penOf(c)) txt(`⚖ +${penOf(c)}s`, cx + L.cw * .62 + 8, yy, F(11, true), '#ff9f43');
    txt(t, cx + L.cw - 20, yy, L.font, c.out ? BAD : '#ddd', 'right');
  });
  ly += L.per * rh + 6;
  txt(`Fastest lap: ${dn(raceFast.name)} ${fmt(raceFast.t)}`, VW / 2, ly + 8, F(14), '#b98cff', 'center');
  const bw = 150, bx = VW / 2 - (bw * 3 + 24) / 2;
  button(sprint ? 'Grand Prix (Enter)' : mode === 'race' ? 'Race again (R)' : 'Rerun (R)', bx, ly + 24, bw, 36, sprint ? startGP : () => reset(), true);
  button('Replay (V)', bx + bw + 12, ly + 24, bw, 36, startReplay);
  button('Menu (Esc)', bx + 2 * (bw + 12), ly + 24, bw, 36, quitToMenu);
  button('📈 Charts (G)', bx + 3 * (bw + 12), ly + 24, 130, 36, () => chartsOpen = true);
  if (opts.cere !== 0 && podium().length === 3) button('🏆 Podium', x + 16, y + 16, 110, 30, startCeremony);
}

// ---- Pictures to share (📸 on the results, and the championship's): a card drawn with the game's own UI kit onto a canvas
// of its own, then shown over the game: save it as a PNG, copy it (to paste into a chat), or share it (on a phone: straight
// to an app). #83: your race in numbers. #178: the championship's standings, the champion and every round's winner.
function renderOff(w, h, k, fn) { // (w × h in logical units, k real pixels each: everything draws there for a moment)
  const c = mk(Math.round(w * k), Math.round(h * k)), keep = [ctx, PX, VW, VH, uiHits];
  ctx = c.getContext('2d'); PX = k; VW = w; VH = h; uiHits = [];
  try { setT(1, 0, 0, 1, 0, 0); fn(w, h); } finally { [ctx, PX, VW, VH, uiHits] = keep; }
  return c;
}
let shot = null, canSF = null; // (a picture ready to share: { c: canvas, name, title, text }; can this browser share files?)
function showShot(c, name, title, text) { shot = { c, name, title, text: text || title }; beep(990, .1, 'triangle', .06); }
function saveBlob(b, file) { const url = URL.createObjectURL(b), a = document.createElement('a'); a.href = url; a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
const shotFile = () => `MiniRacer-${shot.name.replace(/[^\w]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.png`;
const shotBlob = () => new Promise(r => shot.c.toBlob(r, 'image/png'));
async function shotSave() { if (!shot) return; const f = shotFile(), b = await shotBlob(); if (b) { saveBlob(b, f); toasts.push({ t: '⤓  Picture saved', sub: f, at: performance.now() }); } }
async function shotCopy() {
  if (!shot) return;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': shotBlob() })]); toasts.push({ t: '📋  Picture copied', sub: 'Paste it into a chat', at: performance.now() }); }
  catch (e) { toasts.push({ t: '📋  Couldn\'t copy the picture here', sub: 'Use Save picture instead', at: performance.now() }); } // (no clipboard for pictures in this browser)
}
async function shotShare() {
  if (!shot) return; const f = shotFile(), b = await shotBlob(); if (!b) return;
  try { const file = new File([b], f, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: shot.title, text: shot.text }); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  saveBlob(b, f);
}
const canShareFiles = () => canSF ?? (canSF = (() => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })); } catch (e) { return false; } })());
function drawShot() {
  ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const s = shot, k = Math.min((VW - 80) / s.c.width, (VH - 130) / s.c.height), w = s.c.width * k, h = s.c.height * k, x = VW / 2 - w / 2, y = 44;
  txt(`📸  ${s.title}`, VW / 2, 30, F(16, true), ACC, 'center');
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24; ctx.drawImage(s.c, x, y, w, h); ctx.restore();
  const bs = [['⤓  Save picture', shotSave, true], ...(navigator.clipboard && typeof ClipboardItem !== 'undefined' ? [['📋  Copy', shotCopy]] : []), ...(canShareFiles() ? [['📤  Share', shotShare]] : []), ['Close (Esc)', () => shot = null]];
  const bw = 170, gx = VW / 2 - (bs.length * bw + (bs.length - 1) * 12) / 2, by = Math.min(VH - 50, y + h + 16);
  bs.forEach(([l, f, p], i) => button(l, gx + i * (bw + 12), by, bw, 38, f, p));
}
function cardBg(w, h) { // (a card's background: dark, a chequered strip across the top, the game's name and where to play it)
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#172030'); g.addColorStop(1, '#0a0c12'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 12) for (let r = 0; r < 2; r++) { ctx.fillStyle = (x / 12 + r) % 2 ? '#e8ecf2' : '#151821'; ctx.fillRect(x, r * 12, 12, 12); }
  ctx.fillStyle = ACC; ctx.fillRect(0, 24, w, 4);
  ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(0, h - 44, w, 44);
  txt('🏁 MINI RACER', 30, h - 16, F(15, true), ACC); txt(hosted() ? gameLink().replace(/^https?:\/\//, '') : GAME_V, w - 30, h - 16, F(13), DIM, 'right');
}
function tile(x, y, w, h, label, val, col = '#fff', sub = '') { // (a number on a card)
  ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  txt(label, x + 16, y + 24, F(13, true), DIM); txt(val, x + 16, y + h - 16, F(27, true), col);
  if (sub) txt(sub, x + w - 14, y + h - 18, F(14, true), sub[0] === '▼' ? BAD : sub[0] === '▲' ? GOOD : DIM, 'right');
}
// A driver's helmet: yours (Garage > Helmet designer), or theirs (their colours and number)
const helmOf = name => name === 'You' ? myHelm() : { col: nameCol(name), c2: aiLivery(name, nameCol(name)).c2, num: numOf(name), pat: [0, 2, 6, 8, 0, 3, 9, 5][nameHash(name) % 8], v: 0 }; // (the AI: a design each)
const drawHelmOf = (name, x, y, r) => { const h = helmOf(name); drawHelmet(x, y, r, h.col, h.c2, h.num, h); };
const refName = r => typeof r === 'number' ? (TRACKS[r] || { name: '?' }).name : r && r.c ? (customs.find(c => c.id === r.c) || { n: 'Your track' }).n : 'Generated track';
const seasonTitle = () => season.career && career ? `${SERIES[career.tier].n} · season ${career.seasonN}` : chal ? chal.def.n : `${season.tracks.length}-round championship`;
const dateTxt = (t = Date.now()) =>new Date(t).toLocaleDateString([], { dateStyle: 'medium' });
function raceCard() { // #83: your race, on a card
  const res = result(), pos = res.indexOf(car) + 1, n = cars.length, grid = car.posHist[0] || pos, cp = classesOn() ? clsPos(car, res) : pos;
  const total = lapTimes.reduce((a, b) => a + b, 0) + penOf(car), fast = raceFast && raceFast.name === 'You', kind = weekend.phase === 'sprint' ? 'Sprint · ' : elim ? 'Elimination · ' : '';
  return renderOff(1200, 675, 1.5, (w, h) => {
    cardBg(w, h);
    const head = car.out ? 'RETIRED' : cp === 1 ? '🏆 WINNER' : cp <= 3 ? `P${cp} · PODIUM` : `P${cp}`;
    txt(head, 40, 92, F(58, true), cp === 1 && !car.out ? ACC : '#fff');
    txt(`${T.label} · ${kind}${endur ? endur.total / 60 + ' minutes' : LAPS + ' lap' + (LAPS > 1 ? 's' : '')} · ${n} cars · ${WEATHER[opts.weather] || ''}${season ? ` · round ${season.round + 1} of ${season.tracks.length}` : ''}`, 42, 126, F(17), INFO);
    txt(dateTxt(), w - 40, 92, F(16), DIM, 'right');
    // you: your car, big, and your helmet
    ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(40, 150, 480, 430, 16); ctx.fill();
    drawCarAt(280, 300, car.col, 8.5, car.liv);
    drawHelmOf('You', 108, 482, 48);
    txt(dn('You'), 172, 476, F(30, true), '#fff'); txt(`#${opts.num} · ${MODELS[car.liv && car.liv.model || 0].n}`, 174, 504, F(16), '#c8ced6');
    if (classesOn()) txt(`${CLS_N[car.cls | 0]} · P${pos} overall`, 174, 528, F(15), INFO);
    // the numbers
    const d = grid - pos, T2 = (k, label, val, col, sub) => tile(548 + (k % 3) * 206, 150 + ((k / 3) | 0) * 98, 196, 86, label, val, col, sub);
    T2(0, 'GRID → FINISH', car.out ? `P${grid} → —` : `P${grid} → P${pos}`, '#fff', car.out ? '' : d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : '=');
    T2(1, 'BEST LAP', fmt(car.best), fast ? '#b98cff' : '#fff', fast ? 'fastest' : '');
    T2(2, 'RACE TIME', car.out ? 'DNF' : total.toFixed(2) + 's', '#fff', penOf(car) ? `+${penOf(car)}s pen` : '');
    T2(3, 'OVERTAKES', String(car.ots | 0));
    T2(4, 'TOP SPEED', spdTxt(car.vtop || 0));
    T2(5, 'REACTION', car.jumped ? 'Jumped!' : car.react != null ? car.react.toFixed(2) + 's' : '—', car.jumped ? BAD : car.react != null && car.react < .2 ? GOOD : '#fff');
    T2(6, 'PIT STOPS', String(car.stops | 0));
    T2(7, 'CONTACT', !hits && !car.touched ? 'Clean ✓' : `${hits} wall hit${hits === 1 ? '' : 's'}`, !hits && !car.touched ? GOOD : '#fff');
    T2(8, 'LAPS', `${car.laps}${car.laps !== LAPS && !endur ? ' / ' + LAPS : ''}`);
    drawPosChart(548, 470, 608, 110, car.posHist, n);
  });
}
function seasonCard() { // #178: the championship standings (and every round's winner), on a card
  const S = season, tbl = champTable(S), hist = S.hist || [], wins = {}, rounds = S.tracks.length, done = S.round + 1;
  for (const r of hist) wins[r.w] = (wins[r.w] || 0) + 1;
  const title = seasonTitle();
  return renderOff(1200, 675, 1.5, (w, h) => {
    cardBg(w, h);
    txt(S.over ? 'FINAL STANDINGS' : `STANDINGS AFTER ROUND ${done} OF ${rounds}`, 40, 66, F(17, true), INFO);
    txt(title.toUpperCase(), 40, 102, F(34, true), '#fff'); txt(dateTxt(), w - 40, 66, F(16), DIM, 'right');
    const [cn, cpts] = tbl[0] || ['?', 0], col = S.cols[cn] || nameCol(cn), liv = cn === 'You' ? (car && car.liv) || myLivery() : aiLivery(cn, col);
    ctx.fillStyle = 'rgba(255,216,74,.07)'; ctx.beginPath(); ctx.roundRect(40, 126, 420, 370, 16); ctx.fill();
    txt(S.over ? '🏆 CHAMPION' : 'LEADER', 60, 158, F(15, true), ACC);
    drawHelmOf(cn, 112, 222, 46); txt(dn(cn), 172, 218, F(cn.length > 10 ? 26 : 32, true), cn === 'You' ? ACC : '#fff');
    txt(`${cpts} points · ${wins[cn] || 0} win${wins[cn] === 1 ? '' : 's'}`, 174, 246, F(16), '#c8ced6');
    drawCarAt(250, 380, cn === 'You' ? myCol() : col, 7.5, liv);
    if (S.tpts && Object.keys(S.tpts).length) { const tc = Object.entries(S.tpts).sort((a, b) => b[1] - a[1])[0]; txt(`Teams: ${tc[0]} (${tc[1]} pts)`, 60, 480, F(14, true), INFO); }
    // the table
    const me = tbl.findIndex(t => t[0] === 'You'), rows = tbl.slice(0, 12).map((t, i) => [t, i]);
    if (me >= 12) rows[11] = [tbl[me], me];
    const rh = Math.min(30, 360 / Math.max(1, rows.length)), x = 490, top = 140, best = Math.max(1, cpts);
    rows.forEach(([[n, p], i], k) => {
      const y = top + k * rh, you = n === 'You';
      if (you) { ctx.fillStyle = 'rgba(255,216,74,.13)'; ctx.fillRect(x - 8, y - rh * .66, 680, rh - 2); }
      txt(String(i + 1), x + 22, y, F(17, true), i < 3 ? ['#e8c547', '#c9ced6', '#cf8a52'][i] : DIM, 'right');
      ctx.fillStyle = S.cols[n] || nameCol(n); ctx.fillRect(x + 32, y - 13, 6, 16);
      txt(dn(n).slice(0, 16), x + 48, y, F(17, you || i === 0), you ? ACC : '#fff');
      if (wins[n]) txt('🏆'.repeat(Math.min(5, wins[n])) + (wins[n] > 5 ? '×' + wins[n] : ''), x + 250, y, F(13), '#fff');
      bar(x + 380, y - 9, 200, 6, p / best, you ? ACC : 'rgba(255,255,255,.55)'); txt(`${p} pts`, x + 668, y, F(17, true), '#fff', 'right');
    });
    // round by round: where, and who won
    const rowsN = Math.ceil(rounds / 12), per = Math.ceil(rounds / rowsN), cw = (w - 80) / per, ch = rowsN > 2 ? 26 : 44, ry = 520 + (rowsN === 1 ? 14 : 0);
    txt('ROUND BY ROUND', 40, ry - 10, F(12, true), INFO);
    for (let i = 0; i < rounds; i++) {
      const cx = 40 + (i % per) * cw, cy = ry + ((i / per) | 0) * (ch + 5), r = hist[i], ok = !!r, one = ch < 40;
      ctx.fillStyle = ok ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.025)'; ctx.beginPath(); ctx.roundRect(cx, cy, cw - 6, ch, 7); ctx.fill();
      txt(fitName(`R${i + 1} ${ok ? r.t : refName(S.tracks[i])}${one && ok ? ': ' + dn(r.w) : ''}`, cw - 18, F(12, true)), cx + 8, cy + (one ? 17 : 18), F(12, true), ok ? (one && r.w === 'You' ? ACC : '#e6e9ee') : '#5d6570');
      if (ok && !one) txt(fitName(`${r.w === 'You' ? '★ ' : ''}${dn(r.w)}${r.me > 1 ? ` · you P${r.me}` : ''}`, cw - 18, F(12)), cx + 8, cy + 36, F(12), r.w === 'You' ? ACC : '#aeb6c0');
    }
  });
}
let deckA = 1; // bridge deck opacity: fades out while the car we're watching drives underneath
let shownSpd = 0; // speedometer reading, eased towards the real speed
function drawBridge(hide) {
  deckA += ((hide ? 0 : 1) - deckA) * .2;
  if (deckA < .02) return;
  const pts = bridge.deck.map(i => P[i]);
  ctx.save(); ctx.globalAlpha = deckA; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  ctx.translate(16, 16); ctx.lineWidth = TW + 30; ctx.strokeStyle = 'rgba(0,0,0,.35)'; polyline(ctx, pts); ctx.translate(-16, -16); // shadow
  ctx.lineWidth = TW + 30; ctx.strokeStyle = '#8d8d94'; polyline(ctx, pts);   // concrete sides
  ctx.lineWidth = TW + 18; ctx.strokeStyle = '#d6d6dc'; polyline(ctx, pts);   // parapets
  ctx.lineWidth = TW + 4; ctx.strokeStyle = '#eee'; polyline(ctx, pts);       // white edge lines
  ctx.lineWidth = TW; ctx.strokeStyle = T.pal.asph; polyline(ctx, pts);       // tarmac
  ctx.restore();
}
function draw() {
  uiHits = []; // (buttons and rows register themselves as they're drawn)
  carSh = carShadow(); // (where the sun throws the cars' shadows this frame)
  if (cbK !== (opts.cbMode | 0)) applyCB(); // (a colour-blind mode switched on or off: its colours)
  setT(1, 0, 0, 1, 0, 0);
  if (mode === 'editor') { drawEditor(); drawToasts(); if (helpOpen) drawHelp(); return; }
  if (mode !== 'replay') lowResBegin(); // (Graphics > Resolution: the world at fewer pixels; the HUD sharp over it)
  ctx.fillStyle = T.pal.out; ctx.fillRect(0, 0, VW, VH);
  const shk = shake * [0, .5, 1, 1.6][opts.camShake ?? 2], sx = (Math.random() - .5) * shk, sy = (Math.random() - .5) * shk;
  // World view: zoom, and (rotating camera) turned by camA so the car you're watching points up the screen
  const ca = Math.cos(camA) * zm, sa = Math.sin(camA) * zm;
  const tf = [ca, sa, -sa, ca, VW / 2 - (ca * cam.x - sa * cam.y) + sx, VH / 2 - (sa * cam.x + ca * cam.y) + sy];
  if (!camA) { tf[4] = Math.round(tf[4]); tf[5] = Math.round(tf[5]); } // (whole pixels when upright: crisper)
  viewTf = tf; setT(...tf);
  const vr = camA ? Math.hypot(VW, VH) / zm / 2 + 20 : 0; // (turned: draw the whole circle the screen could show)
  const x0 = Math.max(0, cam.x - (vr || VW / zm / 2 + 20)), y0 = Math.max(0, cam.y - (vr || VH / zm / 2 + 20));
  const w0 = Math.min(W - x0, vr ? 2 * vr : VW / zm + 40), h0 = Math.min(H - y0, vr ? 2 * vr : VH / zm + 40);
  if (w0 > 0 && h0 > 0) { drawGround(x0, y0, w0, h0); drawWet(x0, y0, w0, h0); drawTrackEvo(x0, y0, w0, h0); drawSpill(x0, y0, w0, h0); drawRx(x0, y0, w0, h0); drawPuddles(); ctx.drawImage(skc, x0, y0, w0, h0, x0, y0, w0, h0); }
  if (opts.rlAssist && !rl && N) buildRacingLine();
  drawRaceLine();
  drawCrowds(); drawDeco(); // (the paddock, the campsites, decorations, boats, the railway...)
  drawBlow(tf); setT(...tf); drawHaz(); // (leaves, dust, litter; wildlife)
  if (T.wheel) drawWheel();
  if (racing() && cars.length) drawBoxes();
  if (bridge && (mode === 'menu' || mode === 'qresult')) drawBridge(false);
  if (mode === 'menu' || mode === 'qresult') { lowResEnd(); setT(1, 0, 0, 1, 0, 0); mode === 'menu' ? drawMenu() : drawQuali(); if (calOpen && mode === 'menu') drawCalendar(); if (livOpen && mode === 'menu') drawLiveryEditor(); if (helmOpen && mode === 'menu') drawHelmEditor(); if (hs && mode === 'menu') drawHotSeat(); if (beat && beat.open && mode === 'menu') drawBeat(); if (silly && mode === 'menu') drawSilly(); if (setIO && mode === 'menu') drawSetIO(); if (story && story.def && mode === 'menu') drawStory(); if (netUI && mode === 'menu') drawNetUI(); if (shot) drawShot(); drawToasts(); if (helpOpen) drawHelp(); return; }
  if (mode === 'replay') { drawReplay(tf); drawToasts(); if (helpOpen) drawHelp(); return; }

  const spec = watching(), race = mode === 'race', free = spec && specCam === 'free';
  const over = spec && (specCam === 'overview' || (free && zm < .45)); // zoomed right out: numbered discs instead of name tags
  for (const p of parts) {
    ctx.fillStyle = `rgba(${p.c},${(p.life / p.max) * .6})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3 + (p.max - p.life) * .2, 0, 7); ctx.fill();
  }
  const ghosts = []; // (time trial: your ghost and your friends', where each was this far into its lap)
  if (mode === 'trial' && car) {
    const own = ghost && (opts.ghOwn ?? 1) && ghost[car.lapStep]; if (own) ghosts.push({ g: own, col: '#fff', name: null });
    if (learnShown()) { const g = learn.frames[car.lapStep]; if (g) ghosts.push({ g, col: learnCol(), name: '🧠' }); } // (the learner)
    for (const f of friendsHere()) { const g = f.frames[car.lapStep]; if (g) ghosts.push({ g, col: ghostCol(f), name: f.name }); }
    ctx.globalAlpha = (opts.ghAlpha ?? 35) / 100;
    for (const { g, col } of ghosts) drawCar(g[0], g[1], g[2], 0, col, false);
    ctx.globalAlpha = 1;
  }
  const drawRacer = c => {
    if (c.gone) return;
    if (c.elim) { ctx.globalAlpha = Math.max(0, c.fade / 60); drawCar(c.x, c.y, c.a, 0, c.col, false, c.liv); ctx.globalAlpha = 1; return; } // eliminated: fading away
    if (!c.out || !c.fire) { drawBlur(c); if (c.air > 0) rxLift(c, () => drawCar(c.x, c.y, c.a, c.steer, c.col, false, c.liv, c.dmg, carLook(c))); /* (off a jump: up in the air) */ else drawCar(c.x, c.y, c.a + (c.limp != null ? (c.limp % 2 ? .06 : -.06) : 0), c.steer, c.col, c.brake || c.hb > 0 || c.hbV > step, c.liv, c.dmg, carLook(c)); if (c.bag > step) drawBag(c); if (c.limp != null) drawLimp(c); if (c.done && c === finishers[0] && (opts.victoryFlag ?? 1)) drawWinFlag(c); return; } // (a dead engine just sits there; a broken wheel: down on that corner)
    const fl = .5 + Math.random() * .5, lit = step < c.fireOut; // a wreck: charred, with the fire glowing under it (until it's put out)
    if (lit) { ctx.fillStyle = `rgba(255,110,20,${.35 * fl})`; ctx.beginPath(); ctx.arc(c.x, c.y, 30 + fl * 10, 0, 7); ctx.fill(); }
    drawCar(c.x, c.y, c.a, 0, '#2a2522', false, { pat: 4 }); // (charred: no livery left)
    if (!lit) return;
    for (let k = 0; k < 5; k++) { // flames licking up off the wreck
      const fx = c.x + rnd(-12, 12), fy = c.y + rnd(-7, 7), r = rnd(4, 9);
      ctx.fillStyle = k % 2 ? 'rgba(255,90,10,.85)' : 'rgba(255,200,40,.9)';
      ctx.beginPath(); ctx.moveTo(fx - r, fy); ctx.quadraticCurveTo(fx, fy - r * 2.6, fx + r, fy); ctx.arc(fx, fy, r, 0, Math.PI); ctx.fill();
    }
  };
  if (chal && chal.def.world) chal.def.world(chal.st); // (a mode's own things on the ground: the gymkhana's cones)
  drawRecov(0); // (service vehicles go under the cars: they keep off the track, and the race goes by)
  for (const c of cars) if (c.level !== 1) drawRacer(c);
  drawCrews(); // (the pit crews at work)
  if (wconf.length) drawWConf(); // (ticker tape)
  drawScreens(); // (the big screens)
  drawPitScreens(); // (the timing screens on the pit wall)
  if (classesOn()) for (const c of cars) if (c.cls && !c.gone && !c.out) { ctx.fillStyle = PAL.cls[1]; ctx.beginPath(); ctx.arc(c.x - Math.cos(c.a) * 2, c.y - Math.sin(c.a) * 2, 2.6, 0, 7); ctx.fill(); } // (a green light on each GT4's roof)
  if ((opts.brakeFade ?? 1) !== 0) for (const c of cars) if (c.bt > 520 && !c.gone && !c.out) { const k = Math.min(1, (c.bt - 520) / 400), fx = Math.cos(c.a), fy = Math.sin(c.a); ctx.fillStyle = `rgba(255,${120 - 60 * k | 0},30,${.18 + .4 * k})`; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(c.x + fx * 11 - fy * s * 8, c.y + fy * 11 + fx * s * 8, 3 + 2 * k, 0, 7); ctx.fill(); } } // (glowing brake discs)
  for (const c of cars) if (c.p2pOn && !c.gone) { const fl = .6 + .4 * Math.sin(step * .6); ctx.fillStyle = `rgba(90,200,255,${.35 * fl})`; ctx.beginPath(); ctx.arc(c.x, c.y, 16, 0, 7); ctx.fill(); ctx.fillStyle = '#bff0ff'; ctx.beginPath(); ctx.arc(c.x - Math.cos(c.a) * 3, c.y - Math.sin(c.a) * 3, 2.4, 0, 7); ctx.fill(); } // (push to pass: a blue light)
  if (bridge) { // the bridge deck goes over the cars below it (unless we're watching one of them), then the cars on it
    const v = spec ? specTarget : car;
    drawBridge(!over && !free && v && v.level === -1);
    drawRecov(1);
    for (const c of cars) if (c.level === 1) drawRacer(c);
  }
  for (const c of cars) if (c.tow > .2 && !c.gone) { // slipstream: air streaming past a car tucked in behind another
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    ctx.strokeStyle = `rgba(255,255,255,${(c.tow - .2) * .5})`; ctx.lineWidth = 1.5; ctx.beginPath();
    for (const k of [-12, -4, 4, 12]) { const o = (step * 5 + k * 7 + 400) % 44; ctx.moveTo(24 - o, k); ctx.lineTo(8 - o, k); }
    ctx.stroke(); ctx.restore();
  }
  if (pace && !pace.gone) drawRoadCar(pace.x, pace.y, pace.a, '#d9dde2', 'sc'); // the pace car (a rolling start)
  if (sc && !sc.gone) { // the safety car, light bar flashing
    drawRoadCar(sc.x, sc.y, sc.a, '#d9dde2', 'sc');
    if (opts.classic) { ctx.save(); ctx.translate(sc.x, sc.y); ctx.rotate(sc.a); // (the new look has its light bar built in)
    ctx.fillStyle = '#222'; ctx.fillRect(-3, -7, 5, 14);
    ctx.fillStyle = step % 20 < 10 ? '#ffa500' : '#5a3a00'; ctx.fillRect(-2, -6, 3, 5);
    ctx.fillStyle = step % 20 < 10 ? '#5a3a00' : '#ffa500'; ctx.fillRect(-2, 1, 3, 5);
    ctx.restore(); }
  }
  for (const c of cars) if (c.service) { // pit crew swarming the car, plus a progress bar
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    for (const [x, y] of [[-10, -16], [10, -16], [-10, 16], [10, 16], [24, 0], [-24, 0]]) {
      const j = Math.sin(step * .4 + x + y) * 1.5;
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + j, y, 5, 0, 7); ctx.fill();
      ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(x + j, y, 3.5, 0, 7); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(c.x - 22, c.y + 24, 44, 6);
    ctx.fillStyle = '#9cf'; ctx.fillRect(c.x - 22, c.y + 24, 44 * (1 - c.service / c.serviceMax), 6);
  }
  drawPosts(); // marshal posts
  drawTunnel(spec ? specTarget : car);
  drawDecoHigh(); // (camera drones, a plane coming in, balloons)
  if (oils.length) drawOil(); // (oil, or cement dust)
  if (!opts.classic && opts.gfxFx !== 0) drawDebris(); // (carbon on the track)
  for (const z of yellows) for (const s of [-1, 1]) { // marshals waving yellow flags on both sides of the incident
    const p = offset({ x: P[z.idx].x, y: P[z.idx].y, a: ang[z.idx] }, s * (ro[z.idx] + 4)), wave = Math.sin(step * .3) * 5;
    ctx.fillStyle = '#222'; ctx.fillRect(p.x - 1.5, p.y - 22, 3, 22);
    ctx.fillStyle = '#ffd400'; ctx.beginPath(); ctx.moveTo(p.x, p.y - 22); ctx.lineTo(p.x + 16, p.y - 17 + wave); ctx.lineTo(p.x, p.y - 11); ctx.fill();
  }
  drawRxDust(); drawRxSnow(); // (rallycross: dust clouds over the cars behind; falling snow)
  drawMist(tf, free ? cam : spec ? specTarget : car); // (morning mist: over the cars, under the light)
  drawLighting(tf, over, [...cars.filter(c => !c.out), ...(sc && !sc.gone ? [sc] : []), ...(pace && !pace.gone ? [pace] : []), ...recov], free ? cam : spec ? specTarget : car);
  drawDecoGlow(tf); // (the night's lights: campfires, lit billboards, the big wheel, stars on the water, fireworks over the city...)
  drawSand(tf); // (sand on the wind: the desert tracks)
  drawFireworks(tf); // (after the lighting: they light up the night)

  setT(1, 0, 0, 1, 0, 0); // (labels over the track are drawn upright on the screen, whichever way the camera has turned)
  if (spec) { // markers: numbered discs when zoomed out, name tags when following
    const order = standings();
    for (const c of cars) {
      const pos = order.indexOf(c) + 1;
      if (c.gone || c.elim) continue;
      const [x, y] = toScreen(c.x, c.y);
      if (over) {
        ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
        ctx.lineWidth = c === specTarget ? 3 : 1.5; ctx.strokeStyle = c === specTarget ? '#fff' : '#000'; ctx.stroke();
        ctx.font = F(11, true); ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(pos, x, y + 4);
        ctx.fillStyle = '#fff'; ctx.fillText(pos, x, y + 4);
      } else if (opts.hudTags !== 0) {
        const label = `${betTag(c.name)}${pos} ${dn(c.name)}`;
        ctx.font = F(12, true); const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = c === specTarget ? 'rgba(255,216,74,.85)' : 'rgba(0,0,0,.55)';
        ctx.fillRect(x - w / 2, y - 26 * zm - 12, w, 18);
        txt(label, x, y - 26 * zm + 1, F(12, true), c === specTarget ? '#000' : '#fff', 'center');
      }
    }
  }
  if (sc && !sc.gone && !over) { const [x, y] = toScreen(sc.x, sc.y); txt('SAFETY CAR', x, y - 22 * zm, F(11, true), '#ffa500', 'center'); }
  if (pace && !pace.gone && !over) { const [x, y] = toScreen(pace.x, pace.y); txt('PACE CAR', x, y - 22 * zm, F(11, true), '#ffa500', 'center'); }
  if (opts.ghTags ?? 1) for (const { g, col, name } of ghosts) if (name) { const [x, y] = toScreen(g[0], g[1]); ctx.globalAlpha = .9; txt(name, x, y - 22 * zm, F(12, true), col, 'center'); ctx.globalAlpha = 1; }
  const fcw = spec ? specTarget : car, rHere = fcw ? rainAt(fcw.x, fcw.y) : rainAt(cam.x, cam.y), wHere = fcw && fcw.idx != null ? wetAt(fcw) : wet; // (showers: the rain where the camera is)
  if (wHere > .01 || rHere > .01) { // rain (heavier as a shower builds), and a darker sheen while the track is wet
    ctx.fillStyle = `rgba(30,40,65,${.25 * Math.max(rHere, wHere * .5)})`; ctx.fillRect(0, 0, VW, VH);
    ctx.strokeStyle = 'rgba(190,205,255,.35)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let k = 0, n = drops.length * rHere * (opts.gfxRain === 0 ? .35 : 1); k < n; k++) { const d = drops[k]; ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 5 * d.s, d.y - 18 * d.s); }
    ctx.stroke();
  }
  drawStorm(); drawGlare(fcw); // (lightning; a low sun ahead: dazzle)

  if (photo) { photoFilter(); drawPhotoUI(); drawToasts(); return; } // (photo mode: no HUD)
  lowResEnd(); // (the world, scaled up to the screen: the HUD goes over it at full resolution)
  // ---- HUD ----
  hudRects = {}; let leftEdge = 12; // (right edge of the panels on the left, so the notices can centre between them and the minimap)
  if (spec) { // timing tower (with the lap), camera buttons
    const lead = standings()[0], ph = { sprint: 'SPRINT', elim: 'ELIMINATION' }[weekend.phase], rtag = season && `ROUND ${season.round + 1}/${season.tracks.length}`;
    const tag = race ? (car.elim ? 'ELIMINATED · WATCHING' : 'RETIRED · WATCHING') : rtag && ph ? `R${season.round + 1}/${season.tracks.length} · ${ph}` : rtag || ph || 'SPECTATING';
    if (opts.hudTower !== 2) { hudBox('left', () => drawTower(12, 12, free ? null : specTarget, lapLabel(lead.laps + 1), tag, race ? '#f96' : INFO), () => [12, 12, towerW(), 60 + cars.length * 19]); leftEdge = 12 + towerW() * hudK('left') + hudLay('left')[0]; }
    drawCamBar();
  } else hudBox('left', () => { // your times, then the timing tower (race) or your recent laps (time trial / qualifying)
    const th = chal && chal.def.hud ? chal.def.hud(chal.st) : drawTimes(); // (a mode with its own panel: the drift score...)
    leftTh = th;
    leftEdge = 12 + Math.max(TIMES_W, race && opts.hudTower !== 2 ? towerW() : 0);
    if (race && opts.hudTower !== 2) drawTower(12, 12 + th + 8, car);
    else if (lapTimes.length) {
      const recent = lapTimes.slice(-5), best = bestValid(), k0 = lapTimes.length - recent.length;
      panel(12, 12 + th + 8, 170, 16 + recent.length * 22);
      recent.forEach((lt, i) => { const d = lapDel[k0 + i]; txt(`Lap ${k0 + i + 1}   ${lt.toFixed(2)}${d ? '  ✖' : ''}`, 26, 12 + th + 30 + i * 22, F(14), d ? BAD : lt === best ? '#b98cff' : '#ddd'); });
    }
    const fr = mode === 'trial' ? friendsHere() : [];
    if (fr.length && (opts.ghBoard ?? 1)) { // (you among your friends' ghosts)
      const my = bestValid(), rows = [...fr.map(f => ({ n: f.name, t: f.time, col: ghostCol(f) })), { n: dn('You'), t: my ?? Infinity, col: ACC, you: true }].sort((a, b) => a.t - b.t);
      const y0 = 12 + th + 8 + (lapTimes.length ? 16 + Math.min(5, lapTimes.length) * 22 + 8 : 0);
      panel(12, y0, 170, 30 + rows.length * 20);
      txt('👻 GHOSTS', 24, y0 + 19, F(10, true), INFO);
      rows.forEach((r, i) => { const yy = y0 + 40 + i * 20; if (r.you) { ctx.fillStyle = 'rgba(255,216,74,.12)'; ctx.fillRect(16, yy - 14, 162, 19); }
        txt(`${i + 1}`, 30, yy, F(12, true), DIM, 'right'); ctx.fillStyle = r.col; ctx.beginPath(); ctx.arc(40, yy - 4, 4, 0, 7); ctx.fill();
        txt(r.n.slice(0, 11), 50, yy, F(12, r.you), r.you ? ACC : '#e6e9ee'); txt(isFinite(r.t) ? r.t.toFixed(2) : '—', 170, yy, F(12, true), '#fff', 'right'); });
    }
    if (mode === 'trial' && learnShown()) { // (the learner: its lap, and how much it has learnt)
      const y1 = 12 + th + 8 + (lapTimes.length ? 16 + Math.min(5, lapTimes.length) * 22 + 8 : 0) + (fr.length && (opts.ghBoard ?? 1) ? 30 + (fr.length + 1) * 20 + 8 : 0), my = bestValid();
      panel(12, y1, 170, 50); txt('🧠 THE LEARNER', 24, y1 + 18, F(10, true), learnCol());
      txt(`${learn.t.toFixed(2)}s`, 24, y1 + 39, F(15, true), my != null && learn.t < my ? learnCol() : '#fff'); txt(`${Math.round(learn.lv * 100)}% learnt`, 170, y1 + 39, F(11), DIM, 'right');
    }
  }, () => [12, 12, leftEdge - 12, leftTh + 8 + (race && opts.hudTower !== 2 ? 40 + cars.length * 19 : 0)]);
  if (!spec) leftEdge = 12 + (leftEdge - 12) * hudK('left') + hudLay('left')[0];
  const hc = spec ? specTarget : car; // (you, or the car being watched)
  mmLeft = VW; mmBottom = 0;
  if (!over) {
    const card = !free && hc && (hc !== car || car.out);
    if (!free && hc) { if (card) drawCard(hc); if (opts.hudSpeedo !== 0) hudBox('speedo', () => drawSpeedo(hc), () => [touchDriving() ? VW / 2 - 120 : VW - 252, VH - 116, 240, 104]); } // (no speedo in the free camera)
    if (opts.hudMap !== 0 && !introOn()) hudBox('map', () => drawMinimap(hc, ghosts, free, card ? cardTop() - 44 : 999), () => [mmLeft, 12, VW - 12 - mmLeft, mmBottom - 12]); // (not during the TV intro: the grid goes there) // (clear of the driver card)
    if (hudRects.map) { mmLeft = hudRects.map[0]; mmBottom = hudRects.map[1] + hudRects.map[3]; }
  }
  drawLights((leftEdge + mmLeft) / 2); drawIntro(); drawTvGfx(spec); if (!spec) drawUc(); if (!spec && pg) drawPitGame(); if (pfin) drawPhoto(); if (!spec && car && car.board) drawPitBoard();
  drawNotices(spec, race, leftEdge);
  if (!spec && car && coDriving() && !finished) drawCoop(); // (endurance co-op: your teammate's driving)
  if (!over && !finished) { drawPip(); drawPitRadio(spec); } // (the onboard mini-view: the car you're fighting with; the other teams' radio)
  if (testDay && mode === 'trial' && !finished) drawTestDay(); // (a test day: the cars to try)
  if (!over) drawCornerTag(spec ? (free ? null : specTarget) : car, spec);
  if (racing() && !(finished && season) && opts.hudFeed !== 0) { const fy = spec ? VH - 78 : touchDriving() ? touchLayout().top - 8 : VH - 16; hudBox('feed', () => drawFeed(12, fy), [12, fy - 112, 380, 120]); }
  if (finished && (!season || season.awarded)) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, VW, VH); } // (results: dim the HUD behind)
  if (finished && season && season.awarded) drawSeason();
  else if (finished && !spec) chal && chal.res ? drawChalResult() : drawRaceResult();
  else if (finished && spec) drawSpecResult();
  if (iv && finished && !cere) drawInterview();
  if (finished && chartsOpen) drawCharts();
  if (finished && racing() && !cereDone && !cere && podium().length === 3 && !(season && season.awarded && season.over && false) && (opts.cere === 3 || (opts.cere === 2 && podium().includes(car)))) startCeremony();
  if (cere) drawCeremony();
  for (const q of confetti) {
    if (q.y > VH) continue;
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.fillStyle = q.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
  }
  if (chal && chal.res && !finished) drawChalResult(); else drawChalHud();
  if (hsOn() && !photo) drawHsHud(); // (the hot seat: whose turn)
  if (bet && bet.open && mode === 'spectate') drawBet(); // (call the podium)
  drawTouch();
  if (hudEd) drawHudEd(); else if (paused) drawPause(); // (arranging the HUD: the game waits)
  if (optOverlay) drawOptOverlay();
  if (shot) drawShot();
  drawToasts();
  if (helpOpen) drawHelp();
}

defOpts('opts', 'HUD', 'Results', [
  { id: 'shareBtns', label: 'Picture buttons', vals: HIDESHOW, def: 1, desc: '📸 on the results: your race in numbers on a card, and the championship standings (with every round\'s winner), to save, copy or share.' },
]);
defOpts('opts', 'Replays', 'Season reel', [
  { id: 'reel', label: 'Season highlights reel', vals: OFFON, def: 1, desc: 'After every round of a championship, its best moments are kept (Records > Season reel): watch them back to back, or record them as a video.' },
  { id: 'reelN', label: 'Moments per round', vals: ['1', '2', '3', '4'], def: 2, en: () => opts.reel !== 0, desc: 'How many moments from each race go into the reel: the finish first, then the biggest (crashes, lead changes, your overtakes).' },
]);
defOpts('opts', 'Online', 'Friends', [
  { id: 'lbFriends', label: "Friends' times on the Leaderboard", vals: OFFON, def: 1, desc: "Your friends' best laps (from their ghost codes and times codes) on Records > Leaderboard too, not just Records > Friends." },
]);
defOpts('opts', 'Graphics', 'Photos', [
  { id: 'photoStamp', label: 'Photo stamp', vals: OFFON, def: 1, desc: 'Your helmet, your name, the track and the date in the corner of your photos (photo mode: O).' },
]);
for (const o of OPTS) if (o.id && o.def != null && opts[o.id] == null) opts[o.id] = o.def; // (options new since your settings were saved: their defaults)
