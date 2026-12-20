// ---- The season highlights reel: after every round of a championship, the replay director's best moments of the race (the
// finish, the big crashes, lead changes, your overtakes: Options > Replays) are cut from the tape and kept, with the cars
// near the action. Watch them back to back (on the championship's results, or Records > Replays): a title card, each
// round in turn, then the standings. The season recap video: the same, recorded to a video file, with the music.
const REEL_KEY = 'miniRacerReel';
let reel = null, reelRun = null; // (the reel: { sid, at, title, n, over, table, clips }; reelRun: it's playing { list, k, card, rec, busy, lower })
try { reel = JSON.parse(localStorage.getItem(REEL_KEY)) || null; } catch (e) {}
function saveReel() { try { localStorage.setItem(REEL_KEY, JSON.stringify(reel)); } catch (e) {} } // (no room: kept until the page closes)
function reelPick() { // the race's best moments, as [from, to, highlight] on the tape: the finish, then the biggest, yours first
  const me = car ? cars.indexOf(car) : -1, F = tape.length, out = [], score = h => h.w * 10 + (h.i === me && me >= 0 ? 25 : 0) + (h.w >= 6 ? 100 : 0);
  for (const h of highlights.filter(h => h.w >= 2 && h.i >= 0 && h.t > 20 && h.t < F && !/^Penalty/.test(h.what)).sort((a, b) => score(b) - score(a))) {
    if (out.length >= (opts.reelN ?? 2) + 1) break;
    if (out.some(o => Math.abs(o[2].t - h.t) < 160)) continue; // (not the same moment twice)
    out.push([Math.max(0, h.t - 105), Math.min(F, h.t + (h.w >= 5 ? 75 : 50)), h]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
function reelGrab() { // (a round's points are in: its moments go in the reel)
  if (!season || opts.reel === 0 || !tape.length || simulating) return;
  if (!season.sid) season.sid = Date.now();
  if (!reel || reel.sid !== season.sid) reel = { sid: season.sid, at: Date.now(), clips: [] };
  const round = season.round + 1, label = T.label, name = T.name, ref = tRef(T), rev = !!T.rev, wx = opts.weather, laps = LAPS;
  const cc = T.custom ? customs.find(c => c.id === T.cid) : null, custom = cc ? { n: cc.n, s: cc.s, r: cc.r, w: cc.w, cn: cc.cn || [] } : null;
  const jobs = reelPick().map(([f0, f1, h]) => { // (the cars that come near the action: copied now, squeezed in a moment)
    const fr = tape.slice(f0, f1), i = h.i, near = j => j === i || fr.some((f, k) => k % 5 === 0 && Math.hypot(f[j * 4] - f[i * 4], f[j * 4 + 1] - f[i * 4 + 1]) < 900);
    const keep = cars.map((c, j) => j).filter(near);
    const sub = fr.map(f => { const o = new Float32Array(keep.length * 4); keep.forEach((j, k) => o.set(f.subarray(j * 4, j * 4 + 4), k * 4)); return o; });
    return { sub, n: keep.length, me: keep.indexOf(cars.indexOf(car)), hl: { t: h.t - f0, i: keep.indexOf(i), w: h.w, what: h.what }, wet: wetLog[Math.min(wetLog.length - 1, (h.t / 150) | 0)] || 0,
             cars: keep.map(j => ({ n: dn(cars[j].name), col: cars[j].col, liv: cars[j].liv })) };
  });
  reel.clips = reel.clips.filter(c => c.round !== round); // (a round run again: its new moments instead)
  reel.title = seasonTitle(); reel.n = season.tracks.length; reel.over = season.over;
  reel.table = champTable(season).slice(0, 6).map(([n, p]) => [dn(n), p, season.cols[n], n === 'You' ? 1 : 0]);
  const R = reel;
  (async () => {
    for (const j of jobs) R.clips.push({ v: 1, game: GAME_V, at: Date.now(), label, name, track: ref, rev, custom, wx, laps, frames: j.sub.length, me: j.me, res: [], hl: [j.hl], wet: [j.wet], cars: j.cars, data: await packTape(j.sub, j.n), round, cap: j.hl.what });
    if (reel === R) saveReel();
  })();
}
const reelReady = () => !!(reel && reel.clips && reel.clips.length);
function playReel(rec) { // watch the reel (rec: and record it to a video)
  if (!reelReady() || reelRun) return;
  restoreOpts(); cere = null; iv = null; chartsOpen = false; shot = null; audio();
  reelRun = { list: reel.clips.slice().sort((a, b) => a.round - b.round), k: -1, card: { kind: 'intro', t: 0, n: 170 }, wantRec: !!rec, rec: null, busy: false, lower: 0 };
  reelClip(0);
}
async function reelClip(k) {
  const R = reelRun; if (!R) return;
  R.k = k; R.busy = true;
  await playReplay(R.list[k]);
  if (reelRun !== R) { if (mode === 'replay') { replay = null; cars = []; finished = false; quitToMenu(); } return; } // (stopped while it loaded)
  R.busy = false; R.lower = 0; replay.dir = true;
  if (R.wantRec && !R.rec) { R.wantRec = false; R.rec = reelRec(); }
}
function reelTick() { // (each step of the reel: the cards, then on to the next moment)
  const R = reelRun; if (R.busy) return;
  R.lower++;
  if (R.card) { replay.pause = true; if (++R.card.t >= R.card.n) { const k = R.card.kind; R.card = null; replay.pause = false; R.lower = 0; if (k === 'end') endReel(); } return; }
  if (replay.t >= tape.length - 1) reelNext();
}
function reelNext() { // N: the next moment (or past the card)
  const R = reelRun; if (!R || R.busy) return;
  if (R.card) { if (R.card.kind === 'end') endReel(); else R.card.t = R.card.n; return; }
  if (R.k + 1 < R.list.length) reelClip(R.k + 1); else R.card = { kind: 'end', t: 0, n: 330 };
}
function endReel() {
  const R = reelRun; reelRun = null;
  if (R && R.rec && R.rec.state !== 'inactive') R.rec.stop();
  if (mode === 'replay') { replay = null; cars = []; finished = false; quitToMenu(); setTab('records'); recPage = Math.max(0, REC_PAGES.findIndex(p => p[0] === 'Season reel')); }
}
function reelRec() { // the season recap video: the screen (and the music) into a .webm, saved when the reel ends
  if (!cv.captureStream || typeof MediaRecorder === 'undefined') { toasts.push({ t: '🎬  Recording needs Chrome or Edge', sub: 'Watching the reel instead', at: performance.now() }); return null; }
  const st = cv.captureStream(30); let dest = null;
  if (ac && mus && !muted && opts.music !== 0) try { dest = ac.createMediaStreamDestination(); mus.lp.connect(dest); for (const t of dest.stream.getAudioTracks()) st.addTrack(t); } catch (e) { dest = null; }
  const mime = (dest ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'] : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8']).concat('video/webm').find(m => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(st, mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : undefined), chunks = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    if (dest) try { mus.lp.disconnect(dest); } catch (e) {}
    if (!chunks.length) return;
    const f = `MiniRacer-season-recap-${(reel && reel.title || 'season').replace(/[^\w]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.webm`;
    saveBlob(new Blob(chunks, { type: 'video/webm' }), f); toasts.push({ t: '🎬  Season recap saved', sub: f, at: performance.now() });
  };
  rec.start(1000); return rec;
}
function drawReelUI() { // (over the reel: the lower third, the cards; watching, not recording: where we are, and the keys)
  const R = reelRun, clip = R.list[Math.max(0, R.k)];
  if (!R.card && clip && !R.busy) { // the lower third, for the first few seconds of each moment: the round, the track, what happens
    const t = R.lower, a = clamp(Math.min(t / 18, (250 - t) / 30), 0, 1);
    if (a > 0) {
      const x = 28 - (1 - Math.min(1, t / 18)) * 50, y = VH - 150;
      ctx.globalAlpha = a; panel(x, y, 440, 84, 12); ctx.fillStyle = ACC; ctx.fillRect(x, y + 8, 5, 68);
      txt(`ROUND ${clip.round}${reel && reel.n ? ' OF ' + reel.n : ''}`, x + 22, y + 25, F(13, true), INFO);
      txt(fitName(clip.label, 400, F(24, true)), x + 22, y + 53, F(24, true), '#fff');
      txt(fitName(clip.cap || '', 400, F(14)), x + 22, y + 74, F(14), '#d6dbe0');
      ctx.globalAlpha = 1;
    }
  }
  if (!R.rec) {
    panel(VW / 2 - 180, 14, 360, 34); txt(`🎬 SEASON HIGHLIGHTS  ·  ${Math.max(1, R.k + 1)} / ${R.list.length}`, VW / 2, 37, F(15, true), ACC, 'center');
    panel(12, VH - 40, 560, 28); txt('N next moment · Space pause · ←→ another car · C whole track · Esc stop', 24, VH - 21, F(13), '#ddd');
    if (!R.wantRec) { panel(VW - 198, 10, 188, 40, 20); button('● Record a video', VW - 194, 14, 180, 32, () => { reelRun = null; playReel(true); }); }
  }
  if (R.card) drawReelCard(R.card);
}
function drawReelCard(C) { // the title card at the start, the standings at the end
  const rl = reel || {}, a = C.kind === 'intro' ? clamp(Math.min(1, (C.n - C.t) / 25), 0, 1) : clamp(C.t / 25, 0, 1);
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, 0, VW, VH); g.addColorStop(0, '#172030'); g.addColorStop(1, '#0a0c12'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let x = 0; x < VW; x += 16) for (let r = 0; r < 2; r++) { ctx.fillStyle = (x / 16 + r) % 2 ? '#e8ecf2' : '#151821'; ctx.fillRect(x, r * 16, 16, 16); ctx.fillRect(x, VH - 32 + r * 16, 16, 16); }
  if (C.kind === 'intro') {
    txt('SEASON HIGHLIGHTS', VW / 2, VH / 2 - 64, F(22, true), INFO, 'center');
    txt(fitName((rl.title || 'The championship').toUpperCase(), VW - 80, F(46, true)), VW / 2, VH / 2, F(46, true), '#fff', 'center');
    txt(`${rl.n || '?'} rounds · ${dateTxt(rl.at)}${rl.over && rl.table && rl.table[0] ? ' · champion: ' + rl.table[0][0] : ''}`, VW / 2, VH / 2 + 42, F(17), '#c8ced6', 'center');
    txt('🏁 MINI RACER', VW / 2, VH - 66, F(16, true), ACC, 'center');
  } else {
    const tb = rl.table || [];
    txt(rl.over ? 'FINAL STANDINGS' : 'THE STANDINGS SO FAR', VW / 2, 96, F(20, true), INFO, 'center');
    if (tb[0]) { txt(`${rl.over ? '🏆 ' : ''}${tb[0][0]}`, VW / 2, 156, F(46, true), ACC, 'center'); txt(rl.over ? 'CHAMPION' : 'LEADS THE WAY', VW / 2, 184, F(15, true), '#c8ced6', 'center'); }
    tb.forEach(([n, p, col, you], i) => {
      const y = 246 + i * 46, x = VW / 2 - 230;
      ctx.fillStyle = you ? 'rgba(255,216,74,.14)' : 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(x, y - 29, 460, 40, 10); ctx.fill();
      txt(String(i + 1), x + 32, y, F(20, true), i < 3 ? ['#e8c547', '#c9ced6', '#cf8a52'][i] : DIM, 'right'); ctx.fillStyle = col || '#888'; ctx.fillRect(x + 46, y - 19, 8, 24);
      txt(n, x + 68, y, F(20, true), you ? ACC : '#fff'); txt(`${p} pts`, x + 440, y, F(20, true), '#fff', 'right');
    });
    txt(`${rl.title || ''}  ·  🏁 MINI RACER`, VW / 2, VH - 60, F(15, true), DIM, 'center');
  }
  ctx.globalAlpha = 1;
}
REC_PAGES.splice(REC_PAGES.findIndex(p => p[0] === 'Replays') + 1, 0, ['Season reel', (x, y, w, h) => {
  txt('🎬  SEASON HIGHLIGHTS', x + 24, y + 36, F(18, true), '#fff');
  wrap('After every round of a championship (or a career season), the best moments of the race go into the reel: the finish, the big crashes, the lead changes and your overtakes. Watch them back to back, or record the whole thing as a video (with the music) to send to your friends.', x + 24, y + 62, w - 48, 18, F(13), DIM);
  if (!reelReady()) { wrap(opts.reel === 0 ? 'The reel is switched off (Options > Replays).' : 'Nothing yet: race a round of a championship.', x + 24, y + 150, w - 48, 20, F(14), '#c8ced6'); return; }
  const r = reel, rounds = new Set(r.clips.map(c => c.round)).size;
  ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 16, y + 130, w - 32, 90, 12); ctx.fill();
  txt(fitName(r.title || 'Championship', w - 380, F(18, true)), x + 32, y + 160, F(18, true), '#fff');
  txt(fitName(`${r.clips.length} moments from ${rounds} round${rounds === 1 ? '' : 's'}${r.n ? ' of ' + r.n : ''} · ${r.over ? 'finished' : 'in progress'} · started ${dateTxt(r.at)}`, w - 380, F(12.5)), x + 32, y + 184, F(12.5), '#c8ced6');
  if (r.table && r.table[0]) txt(`${r.over ? '🏆 Champion' : 'Leader'}: ${r.table[0][0]} (${r.table[0][1]} pts)`, x + 32, y + 206, F(12.5, true), ACC);
  button('▶  Watch', x + w - 330, y + 148, 140, 36, () => playReel(false), true);
  button('●  Record a video', x + w - 182, y + 148, 150, 36, () => playReel(true));
  txt('ROUND BY ROUND', x + 24, y + 252, F(11, true), INFO);
  const byR = {}; for (const c of r.clips) (byR[c.round] || (byR[c.round] = [])).push(c);
  Object.keys(byR).map(Number).sort((a, b) => a - b).slice(0, 12).forEach((k, i) => { const yy = y + 276 + i * 22; txt(`R${k}  ${byR[k][0].label}`, x + 24, yy, F(13, true), '#e6e9ee'); txt(fitName(byR[k].map(c => c.cap).join(' · '), w - 290, F(12)), x + 250, yy, F(12), DIM); });
  wrap('The recap video saves as a .webm file (Chrome or Edge). It plays in a browser, and most chat apps take it.', x + 24, y + h - 34, w - 48, 16, F(12), DIM);
}]);
// ---- Friends' leaderboard (Records > Friends): you against your friends, from the codes they send you: every ghost code
// carries their lap on one track, and a times code ("📋 Share my times") carries their best on every track at once. Who
// holds the most tracks, and the order on each one; click a friend's ghost to race it.
const FT_KEY = 'miniRacerFriendTimes';
let friendT = {}; // (from times codes: { name: { at, t: { label: time } } })
try { friendT = JSON.parse(localStorage.getItem(FT_KEY)) || {}; } catch (e) {}
const saveFriendT = () => { try { localStorage.setItem(FT_KEY, JSON.stringify(friendT)); } catch (e) {} };
function friendBoard() { // everyone's best on every track: { label: { name: time } }
  const me = dn('You'), b = {}, put = (label, n, t) => { if (!(t > 0) || !isFinite(t)) return; const L = b[label] || (b[label] = {}); if (L[n] == null || t < L[n]) L[n] = t; };
  for (const [label, t] of Object.entries(myBests())) put(label, me, t);
  for (const g of friendG) if (TRACKS[g.track]) put(TRACKS[g.track].name + (g.rev ? ' Reverse' : ''), g.name, g.time);
  for (const [n, e] of Object.entries(friendT)) if (n !== me) for (const [label, t] of Object.entries(e.t || {})) put(label, n, +t);
  return b;
}
function friendTable(b) { // who holds the most tracks (only tracks where at least two of you have a time), then the smallest gap to the best
  const P = {};
  for (const L of Object.values(b)) {
    const e = Object.entries(L); if (e.length < 2) continue;
    const best = Math.min(...e.map(x => x[1]));
    for (const [n, t] of e) { const p = P[n] || (P[n] = { n, rec: 0, laps: 0, gap: 0 }); p.laps++; p.gap += (t / best - 1) * 100; if (t === best) p.rec++; }
  }
  return Object.values(P).sort((a, c) => c.rec - a.rec || a.gap / a.laps - c.gap / c.laps);
}
async function shareTimes() { // a code with your best lap on every track (no ghosts: short)
  const t = {}; for (const [label, v] of Object.entries(myBests())) t[label] = +v.toFixed(3);
  if (!Object.keys(t).length) { toasts.push({ t: '📋  No lap times yet', sub: 'Drive a lap on any track first', at: performance.now() }); return; }
  const name = opts.pname || askName() || 'Player', body = [...new TextEncoder().encode(JSON.stringify({ n: name, at: Date.now(), t }))];
  let code; try { code = 'MRT1-' + b64(await squeeze(body)); } catch (e) { code = 'MRT1-~' + b64(body); }
  shareText(`My Mini Racer lap times (${Object.keys(t).length} tracks). Add them in Records > Friends: ${code}`);
}
async function addTimesCode(code) { // (a friend's times code: their best on every track goes on the board)
  let d = null; try { const s = code.slice(5), raw = s[0] === '~' ? unb64(s.slice(1)) : await squeeze(unb64(s), true); d = JSON.parse(new TextDecoder().decode(new Uint8Array(raw))); } catch (e) {}
  if (!d || typeof d.n !== 'string' || !d.t || typeof d.t !== 'object') { alert("That code didn't work. Check it was copied in full."); return; }
  const n = d.n.slice(0, 16), t = {}; for (const [k, v] of Object.entries(d.t)) if (lbLabels().includes(k) && +v > 0) t[k] = +v;
  friendT[n] = { at: d.at || Date.now(), t }; saveFriendT();
  beep(990, .2, 'triangle', .07); toasts.push({ t: `📋  ${n}'s lap times`, sub: `${Object.keys(t).length} tracks · Records > Friends`, at: performance.now() });
}
let fbTrack = 0;
REC_PAGES.splice(Math.max(0, REC_PAGES.findIndex(p => p[0] === 'Leaderboard')) + 1, 0, ['Friends', (x, y, w, h) => {
  txt("FRIENDS' LEADERBOARD", x + 24, y + 36, F(18, true), '#fff');
  button('📋 Share my times', x + w - 372, y + 16, 168, 30, shareTimes);
  button('+  Add a code', x + w - 196, y + 16, 176, 30, () => loadGhost(), true);
  const b = friendBoard(), tbl = friendTable(b), me = dn('You'), people = new Set(Object.values(b).flatMap(L => Object.keys(L)));
  if (people.size < 2) { wrap("Just you so far. Your friends send you their codes: a ghost code (a time trial lap, then G) for one track, or a times code (📋 Share my times, on this page) for every track at once. Add them here (+ Add a code), and send them yours: whoever holds the most tracks tops the board.", x + 24, y + 86, w - 48, 20, F(14), DIM); return; }
  // the overall table
  const lx = x + 16, lw = w / 2 - 24;
  txt('OVERALL', lx + 8, y + 72, F(11, true), INFO); txt('🏆 tracks held · gap to the best', lx + lw - 6, y + 72, F(10.5), DIM, 'right');
  tbl.slice(0, 12).forEach((p, i) => {
    const yy = y + 100 + i * 30, you = p.n === me;
    ctx.fillStyle = you ? 'rgba(255,216,74,.13)' : 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(lx, yy - 20, lw, 27, 7); ctx.fill();
    txt(String(i + 1), lx + 22, yy, F(14, true), i < 3 ? ['#e8c547', '#c9ced6', '#cf8a52'][i] : DIM, 'right');
    txt(p.n.slice(0, 14), lx + 34, yy, F(14, you), you ? ACC : '#fff');
    txt(`🏆 ${p.rec}`, lx + lw - 118, yy, F(13, true), p.rec ? '#fff' : DIM, 'right');
    txt(`+${(p.gap / p.laps).toFixed(1)}%`, lx + lw - 10, yy, F(12), DIM, 'right');
  });
  if (!tbl.length) wrap('No track has two of you on it yet: the overall table starts when you share one.', lx + 8, y + 100, lw - 16, 18, F(12.5), DIM);
  // one track
  const labels = lbLabels().filter(l => b[l] && Object.keys(b[l]).length); if (!labels.length) return;
  fbTrack = cyc(fbTrack, 0, labels.length); const label = labels[fbTrack], rx = x + w / 2 + 8, rw = w / 2 - 24;
  button('◀', rx, y + 56, 30, 24, () => fbTrack = cyc(fbTrack, -1, labels.length));
  txt(fitName(label, rw - 80, F(14, true)), rx + rw / 2, y + 74, F(14, true), ACC, 'center');
  button('▶', rx + rw - 30, y + 56, 30, 24, () => fbTrack = cyc(fbTrack, 1, labels.length));
  const rows = Object.entries(b[label]).sort((a, c) => a[1] - c[1]), best = rows[0][1];
  rows.slice(0, 13).forEach(([n, t], i) => {
    const yy = y + 100 + i * 30, you = n === me, g = friendG.find(o => o.name === n && TRACKS[o.track] && TRACKS[o.track].name + (o.rev ? ' Reverse' : '') === label), hov = g && hovered(rx, yy - 20, rw, 27);
    ctx.fillStyle = you ? 'rgba(255,216,74,.13)' : hov ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.04)'; ctx.beginPath(); ctx.roundRect(rx, yy - 20, rw, 27, 7); ctx.fill();
    txt(String(i + 1), rx + 20, yy, F(14, true), i === 0 ? '#b98cff' : DIM, 'right');
    txt(`${n.slice(0, 13)}${g ? ' 👻' : ''}`, rx + 30, yy, F(14, you), you ? ACC : '#fff');
    txt(t.toFixed(3), rx + rw - 64, yy, F(14, true), i === 0 ? '#b98cff' : '#fff', 'right');
    if (i) txt('+' + (t - best).toFixed(2), rx + rw - 8, yy, F(11.5), DIM, 'right');
    if (g) hit(rx, yy - 20, rw, 27, () => raceGhost(g));
  });
  txt('👻: click to race their ghost (time trial)', rx + rw, y + h - 20, F(11), DIM, 'right');
  let mine = null; try { mine = localStorage.getItem('miniRacerGhost_' + label); } catch (e) {}
  if (mine) button('🔗 Beat-my-time link', rx + rw - 200, y + h - 58, 200, 28, () => shareBeat(label)); // (your time trial lap here, for a friend to beat)
  txt(`${people.size} of you · ${Object.keys(friendT).length} times code${Object.keys(friendT).length === 1 ? '' : 's'} · ${friendG.length} ghost${friendG.length === 1 ? '' : 's'}`, x + 24, y + h - 20, F(11.5), DIM);
}]);
function raceGhost(g) { // (a friend's ghost: off to a time trial against it)
  g.on = true; saveFriends(); opts.track = g.track; opts.layout = g.rev ? 1 : 0; opts.mode = 1; opts.mirror = 0; saveOpts(); menuTrack(); setTab('race'); sel = 0;
  toasts.push({ t: `👻  ${g.name}'s ghost`, sub: `${TRACKS[g.track].name}${g.rev ? ' Reverse' : ''} · ${g.time.toFixed(2)}s · press START`, at: performance.now() });
}
// ---- "Beat my time" links: a time trial lap, then G copies a message with a link to the game carrying your ghost (online,
// it's the GitHub Pages link). A friend who opens it gets the challenge: your ghost on the track, your time to beat. Beat
// it, and G sends theirs back. (Not online yet: the code in the message works in Records > Friends > Add a code.)
let beat = null; // (a challenge from a link: { name, time, track, rev, label, open, won })
const beatBase = () => hosted() ? gameLink() : location.href.split('#')[0].split('?')[0];
async function ghostCodeFor(label) { // your best time trial lap here, as a ghost code ({ code, t }; null: none saved)
  let best = null; try { best = JSON.parse(localStorage.getItem('miniRacerGhost_' + label)); } catch (e) {}
  if (!best) return null;
  const name = opts.pname || askName() || 'Player', nm = [...new TextEncoder().encode(name)];
  let body = best.v === 2 ? unb64(best.body) : null;
  if (!body) { const old = await ghostDecode('MR1-' + b64([...unb64(best.body), 0])); if (old) body = ghostBody2(old.frames, best.t); } // (a lap saved before v2 codes)
  if (!body) return null;
  let code; try { code = 'MR2-' + b64(await squeeze([...body, ...nm, nm.length])); } catch (e) { code = 'MR2-~' + b64([...body, ...nm, nm.length]); } // (no compression here: the same code, just longer)
  return { code, t: best.t };
}
async function shareBeat(label) { // copy a beat-my-time message: the link, with your ghost in it
  const g = await ghostCodeFor(label);
  if (!g) { flash = 'Finish a time trial lap first, then press G to share it'; flashT = 150; toasts.push({ t: '🔗  No lap to share here yet', sub: `Drive a time trial lap at ${label} first`, at: performance.now() }); return; }
  shareText(`⚔ Beat my ${g.t.toFixed(2)}s at ${label} in Mini Racer! ${beatBase()}#beat=${g.code}`);
  flash = `🔗 Beat-my-time link copied (${g.t.toFixed(2)}s at ${label}): send it to a friend!${hosted() ? '' : ' (Not online yet: they paste it into Records > Friends > Add a code)'}`; flashT = 260; beep(880, .15, 'triangle', .07);
}
async function openBeat(hash) { // (the game was opened from a beat-my-time link)
  const m = String(hash).match(/beat=(MR2-~?[\w-]+)/);
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} // (not again on a reload)
  if (!m) return;
  const g = await ghostDecode(m[1]).catch(() => null);
  if (!g) { toasts.push({ t: "⚔  That link didn't work", sub: 'Ask your friend for a new one', at: performance.now() }); return; }
  friendG = friendG.filter(o => !(o.name === g.name && o.track === g.track && !!o.rev === !!g.rev));
  friendG.push({ ...g, code: m[1], on: true }); saveFriends();
  beat = { name: g.name, time: g.time, track: g.track, rev: !!g.rev, label: TRACKS[g.track].name + (g.rev ? ' Reverse' : ''), open: true };
  beep(990, .2, 'triangle', .07);
}
function acceptBeat() { // off to the time trial, their ghost on the track
  const b = beat; b.open = false; hs = null;
  Object.assign(opts, { mode: 1, event: 0, track: b.track, layout: b.rev ? 1 : 0, mirror: 0, ghFriends: 1 }); saveOpts();
  setTab('race'); menuTrack(); sel = 0; start(); hush();
}
function beatLap(lt) { // (a time trial lap: did it beat the challenge?)
  const b = beat; if (!b || b.won || (T.base || T) !== TRACKS[b.track] || !!T.rev !== b.rev || T.mir || lt >= b.time) return;
  b.won = lt; stats.beats = (stats.beats || 0) + 1; saveStats(); celebrate(); beep(1318, .3, 'triangle', .08);
  toasts.push({ t: `⚔  You beat ${b.name}'s time!`, sub: `${lt.toFixed(2)}s against ${b.time.toFixed(2)}s · press G to send yours back`, at: performance.now() });
  flash = `⚔ You beat ${b.name}! ${lt.toFixed(2)} against ${b.time.toFixed(2)}: press G to send yours back`; return true;
}
function drawBeat() { // the challenge, over the menu
  const b = beat, w = 580, h = 310, x = VW / 2 - w / 2, y = VH / 2 - h / 2;
  ctx.fillStyle = 'rgba(0,0,0,.66)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); panel(x, y, w, h, 18);
  txt('⚔  BEAT MY TIME', VW / 2, y + 44, F(24, true), ACC, 'center');
  drawHelmet(VW / 2, y + 104, 34, FG_COLS[nameHash(b.name) % FG_COLS.length], '#ffffff', null);
  txt(`${b.name} challenges you`, VW / 2, y + 168, F(21, true), '#fff', 'center');
  txt(`${b.time.toFixed(2)}s at ${b.label} · time trial`, VW / 2, y + 196, F(16, true), INFO, 'center');
  txt('Their ghost races with you. Beat the time, then press G to send yours back.', VW / 2, y + 222, F(13), DIM, 'center');
  button('⚔  Accept (Enter)', VW / 2 - 200, y + h - 60, 210, 40, acceptBeat, true);
  button('Later (Esc)', VW / 2 + 22, y + h - 60, 170, 40, () => b.open = false);
}
// ---- Hot seat (MODES > Party): friends take turns on this computer, one at a time: a few laps of time trial each on the
// same track in the same car, and the best lap wins. Between turns the game says whose go it is; the leader's ghost races
// with each driver (if you like). No restarts: Esc ends your turn. The last ten go in Records > Personal bests.
const HS_COLS = ['#e0262b', '#2b6fe0', '#2fb24a', '#ffb300', '#c040e0', '#18c0c0', '#ff7a1a', '#f0f0f0'];
let hs = null; // { phase: 'setup' | 'pass' | 'drive' | 'over', players: [{ n, col, best, laps, ghost }], k, round, rounds, laps, track, rev, wx, model, ghost, turnLaps, endAt }
const hsOn = () => !!(hs && hs.phase === 'drive' && mode === 'trial');
const hsLeader = () => hs.players.filter(p => isFinite(p.best)).sort((a, b) => a.best - b.best)[0] || null;
const hsResults = () => hs.players.slice().sort((a, b) => (isFinite(a.best) ? a.best : 1e9) - (isFinite(b.best) ? b.best : 1e9));
const hsTrack = () => TRACKS[hs.track].name + (hs.rev ? ' Reverse' : '');
function hsSetup() {
  const last = stats.hsLast, pool = trackPool();
  hs = { phase: 'setup', players: (Array.isArray(last) && last.length >= 2 ? last : [opts.pname || 'Player 1', 'Player 2']).map((n, i) => ({ n: String(n).slice(0, 12), col: HS_COLS[i % HS_COLS.length] })),
         track: pool.includes(opts.track) ? opts.track : pool[0], rev: opts.layout === 1, laps: 2, rounds: 1, wx: 0, model: opts.model | 0, ghost: 1 };
  setTab('modes'); beep(700, .05);
}
function hsRename(p) { const n = prompt('Driver name (up to 12 letters):', p.n); clearKeys(); if (n !== null && n.trim()) p.n = n.trim().slice(0, 12); }
function hsBegin() { // (from the top: everyone's times cleared)
  for (const p of hs.players) { p.best = Infinity; p.laps = []; p.ghost = null; }
  stats.hsLast = hs.players.map(p => p.n); saveStats();
  hs.k = 0; hs.round = 1; hs.phase = 'pass'; beep(880, .1);
}
function hsGo() { // the next driver's turn: their name, colour and number on the car, everyone else's settings borrowed
  const p = hs.players[hs.k];
  useOpts({ mode: 1, event: 0, track: hs.track, layout: hs.rev ? 1 : 0, wx: hs.wx, weather: hs.wx, model: hs.model, pname: p.n, colHex: p.col, col2: null, livery: 0, num: hs.k + 1,
            numStyle: 0, decB: 0, decS: 0, mirror: 0, ghOwn: hs.ghost ? 1 : 0, ghFriends: 0, helm: null });
  hs.phase = 'drive'; hs.turnLaps = 0; hs.endAt = 0;
  setTab('race'); menuTrack(); start(); hush();
  const lead = hsLeader(); if (hs.ghost && lead && lead.ghost) { ghost = lead.ghost; ghostTime = lead.best; } // (the time to beat, on the track)
  flash = `🪑 ${p.n}: ${hs.laps} lap${hs.laps > 1 ? 's' : ''}, your best counts${lead ? ` · beat ${lead.best.toFixed(3)} (${lead.n})` : ''}`; flashT = 240;
}
function hsLap(lt, del) { // (a lap in someone's turn)
  const p = hs.players[hs.k]; p.laps.push(del ? -lt : lt);
  if (!del && lt < p.best) { p.best = lt; p.ghost = rec; }
  if (++hs.turnLaps < hs.laps || hs.endAt) return;
  hs.endAt = step + 170; car.done = true; // (that's the turn: the car rolls to a stop)
  const lead = hsLeader();
  flash = `🪑 ${p.n}: ${isFinite(p.best) ? p.best.toFixed(3) + 's' : 'no time'}${!isFinite(p.best) ? '' : lead === p ? ' · fastest so far!' : ` · ${(p.best - lead.best).toFixed(3)} off ${lead.n}`}`;
  if (lead === p && isFinite(p.best)) beep(1175, .2, 'triangle', .07);
}
function hsTick() { if (hs && hs.endAt && step >= hs.endAt) hsNext(); }
function hsNext() { // (a turn's over: the next driver, the next round, or the results)
  hs.endAt = 0; hs.phase = 'pass';
  if (++hs.k >= hs.players.length) { hs.k = 0; hs.round++; }
  if (hs.round > hs.rounds) hsEnd();
  if (mode !== 'menu') quitToMenu();
  setTab('modes');
}
function hsEnd() { // the results (and into the records)
  hs.phase = 'over'; const res = hsResults();
  if (res.some(p => isFinite(p.best))) {
    const H = stats.hotseat || (stats.hotseat = []);
    H.unshift({ at: Date.now(), t: hsTrack(), p: res.map(p => [p.n, isFinite(p.best) ? +p.best.toFixed(3) : null]) }); H.length = Math.min(H.length, 10); saveStats(); celebrate();
  }
}
function drawHotSeat() { // (over the menu: the setup, whose go it is, the results)
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  if (hs.phase === 'setup') hsDrawSetup(); else if (hs.phase === 'pass') hsDrawPass(); else if (hs.phase === 'over') hsDrawOver();
}
function hsBox(w, h) { const x = VW / 2 - w / 2, y = VH / 2 - h / 2; ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); panel(x, y, w, h, 16); return [x, y]; }
function hsDrawSetup() {
  const w = 780, h = 540, [x, y] = hsBox(w, h);
  txt('🪑  HOT SEAT', x + 24, y + 38, F(22, true), '#fff'); txt('Take turns on this computer: the best lap wins', x + 188, y + 38, F(13), DIM);
  txt('DRIVERS (click a name to change it, the helmet for a colour)', x + 24, y + 74, F(11, true), INFO);
  hs.players.forEach((p, i) => {
    const yy = y + 86 + i * 40;
    ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 20, yy, 350, 34, 8); ctx.fill();
    drawHelmet(x + 42, yy + 17, 13, p.col, '#ffffff', i + 1); hit(x + 24, yy + 1, 36, 32, () => { p.col = HS_COLS[(HS_COLS.indexOf(p.col) + 1) % HS_COLS.length]; });
    txt(p.n, x + 66, yy + 23, F(15, true), '#fff'); txt('✎', x + 300, yy + 23, F(14), DIM); hit(x + 62, yy, 250, 34, () => hsRename(p));
    if (hs.players.length > 2) button('✕', x + 326, yy + 5, 36, 24, () => hs.players.splice(i, 1));
  });
  if (hs.players.length < 8) button('+  Add a driver', x + 20, y + 90 + hs.players.length * 40, 190, 30, () => { const p = { n: `Player ${hs.players.length + 1}`, col: HS_COLS.find(c => !hs.players.some(q => q.col === c)) || HS_COLS[0] }; hs.players.push(p); hsRename(p); });
  const rx = x + 400, row = (k, label, val, ch) => { const yy = y + 104 + k * 42; txt(label, rx, yy, F(13), '#c8ced6'); button('◀', rx + 150, yy - 18, 30, 24, () => ch(-1)); txt(val, rx + 255, yy, F(14, true), '#fff', 'center'); button('▶', rx + 330, yy - 18, 30, 24, () => ch(1)); };
  txt('THE RULES', rx, y + 74, F(11, true), INFO);
  row(0, 'Track', fitName(TRACKS[hs.track].name, 140, F(14, true)), d => { const pool = trackPool(); hs.track = pool[cyc(Math.max(0, pool.indexOf(hs.track)), d, pool.length)]; });
  row(1, 'Layout', hs.rev ? 'Reverse' : 'Normal', () => hs.rev = !hs.rev);
  row(2, 'Laps a turn', String(hs.laps), d => hs.laps = cyc(hs.laps - 1, d, 5) + 1);
  row(3, 'Turns each', String(hs.rounds), d => hs.rounds = cyc(hs.rounds - 1, d, 3) + 1);
  row(4, 'Car (everyone)', MODELS[hs.model].n, d => hs.model = cyc(hs.model, d, GT_N));
  row(5, 'Weather', WEATHER[hs.wx], d => hs.wx = cyc(hs.wx, d, WEATHER.length));
  row(6, "Leader's ghost", hs.ghost ? 'On' : 'Off', () => hs.ghost = hs.ghost ? 0 : 1);
  wrap("Each driver drives their laps in turn and the best one counts (a lap over the track limits doesn't). No restarts: Esc ends your turn early. The leader's ghost shows the time to beat.", rx, y + 410, 350, 16, F(12), DIM);
  button('Cancel (Esc)', x + w - 340, y + h - 54, 150, 38, () => hs = null);
  button('▶  START (Enter)', x + w - 180, y + h - 54, 160, 38, hsBegin, true);
}
function hsDrawPass() {
  const p = hs.players[hs.k], lead = hsLeader(), w = 600, h = 350, [x, y] = hsBox(w, h);
  txt(`🪑  HOT SEAT · ${hs.rounds > 1 ? `TURN ${hs.round} OF ${hs.rounds} · ` : ''}${hsTrack().toUpperCase()}`, VW / 2, y + 36, F(14, true), INFO, 'center');
  txt('PASS TO', VW / 2, y + 78, F(16, true), DIM, 'center');
  drawHelmet(VW / 2, y + 134, 40, p.col, '#ffffff', hs.k + 1);
  txt(p.n, VW / 2, y + 212, F(36, true), '#fff', 'center');
  txt(lead ? `Time to beat: ${lead.best.toFixed(3)}s (${lead.n})` : 'First to go: set the time to beat!', VW / 2, y + 246, F(16, true), lead ? ACC : GOOD, 'center');
  if (isFinite(p.best)) txt(`Your best so far: ${p.best.toFixed(3)}s`, VW / 2, y + 270, F(13), '#c8ced6', 'center');
  button(`▶  ${p.n}, GO! (Enter)`, VW / 2 - 160, y + h - 60, 320, 42, hsGo, true);
  button('End', x + w - 92, y + 14, 76, 28, hsEnd);
}
function hsDrawOver() {
  const res = hsResults(), w = 660, h = 150 + res.length * 40 + 80, [x, y] = hsBox(w, h), win = res[0], ok = isFinite(win.best);
  txt(`🪑  HOT SEAT · ${hsTrack().toUpperCase()}`, VW / 2, y + 36, F(14, true), INFO, 'center');
  txt(ok ? `🏆  ${win.n.toUpperCase()} WINS!` : 'No times set', VW / 2, y + 80, F(32, true), ACC, 'center');
  txt(`${MODELS[hs.model].n} · ${hs.laps} lap${hs.laps > 1 ? 's' : ''} a turn${hs.rounds > 1 ? ` · ${hs.rounds} turns each` : ''} · ${WEATHER[hs.wx]}`, VW / 2, y + 106, F(13), DIM, 'center');
  res.forEach((p, i) => {
    const yy = y + 140 + i * 40, has = isFinite(p.best);
    ctx.fillStyle = i === 0 && has ? 'rgba(255,216,74,.13)' : 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(x + 20, yy, w - 40, 34, 8); ctx.fill();
    txt(String(i + 1), x + 46, yy + 23, F(16, true), i < 3 && has ? ['#e8c547', '#c9ced6', '#cf8a52'][i] : DIM, 'right');
    drawHelmet(x + 74, yy + 17, 13, p.col, '#ffffff', hs.players.indexOf(p) + 1);
    txt(p.n, x + 96, yy + 23, F(15, true), '#fff');
    txt(fitName(p.laps.map(t => t < 0 ? '✖' : t.toFixed(2)).join('  '), 220, F(11.5)), x + 250, yy + 22, F(11.5), DIM);
    txt(has ? p.best.toFixed(3) : 'no time', x + w - 110, yy + 23, F(16, true), has ? (i === 0 ? '#b98cff' : '#fff') : DIM, 'right');
    if (i && has && ok) txt(`+${(p.best - win.best).toFixed(3)}`, x + w - 34, yy + 23, F(12), DIM, 'right');
  });
  const by = y + h - 56;
  button('Play again (Enter)', x + 20, by, 186, 38, hsBegin, true);
  if (opts.shareBtns !== 0 && ok) button('📸 Picture', x + 214, by, 122, 38, () => showShot(hsCard(), 'hot-seat', 'The hot seat, on a card', `${win.n} wins the hot seat at ${hsTrack()} in Mini Racer`));
  button('Change the rules', x + 344, by, 152, 38, () => hs.phase = 'setup');
  button('Done (Esc)', x + 504, by, 136, 38, () => hs = null);
}
function hsCard() { // (the hot seat's results, on a picture)
  const res = hsResults(), win = res[0];
  return renderOff(1200, 675, 1.5, (w, h) => {
    cardBg(w, h);
    txt('HOT SEAT', 40, 66, F(17, true), INFO); txt(hsTrack().toUpperCase(), 40, 104, F(36, true), '#fff'); txt(dateTxt(), w - 40, 66, F(16), DIM, 'right');
    txt(`${MODELS[hs.model].n} · ${hs.laps} lap${hs.laps > 1 ? 's' : ''} a turn · ${WEATHER[hs.wx]}`, 42, 132, F(16), '#c8ced6');
    ctx.fillStyle = 'rgba(255,216,74,.07)'; ctx.beginPath(); ctx.roundRect(40, 160, 400, 400, 16); ctx.fill();
    txt('🏆 WINNER', 64, 200, F(16, true), ACC); drawHelmet(240, 320, 90, win.col, '#ffffff', hs.players.indexOf(win) + 1);
    txt(win.n, 240, 470, F(38, true), '#fff', 'center'); txt(`${win.best.toFixed(3)}s`, 240, 510, F(24, true), '#b98cff', 'center');
    res.forEach((p, i) => {
      const y = 196 + i * 48, has = isFinite(p.best);
      ctx.fillStyle = i ? 'rgba(255,255,255,.05)' : 'rgba(255,216,74,.12)'; ctx.beginPath(); ctx.roundRect(470, y - 32, 690, 42, 10); ctx.fill();
      txt(String(i + 1), 500, y, F(20, true), i < 3 && has ? ['#e8c547', '#c9ced6', '#cf8a52'][i] : DIM, 'right');
      drawHelmet(530, y - 11, 15, p.col, '#ffffff', null); txt(p.n, 556, y, F(20, true), '#fff');
      txt(has ? p.best.toFixed(3) + 's' : 'no time', 1040, y, F(20, true), has ? '#fff' : DIM, 'right');
      if (i && has) txt(`+${(p.best - win.best).toFixed(3)}`, 1140, y, F(15), DIM, 'right');
    });
  });
}
function hsKey(e) { // (the hot seat's screens: Enter goes on, Esc goes back)
  const k = e.key;
  if (hs.phase === 'setup') { if (k === 'Enter') hsBegin(); else if (k === 'Escape') hs = null; }
  else if (hs.phase === 'pass') { if (k === 'Enter' || k === ' ') hsGo(); else if (k === 'Escape') hsEnd(); }
  else if (hs.phase === 'over') { if (k === 'Enter') hsBegin(); else if (k === 'Escape') hs = null; }
}
function drawHsHud() { // (while you drive: whose turn, which lap, the time to beat)
  const p = hs.players[hs.k], lead = hsLeader(), t = `🪑 ${p.n} · lap ${Math.min(hs.turnLaps + 1, hs.laps)} of ${hs.laps} · best ${isFinite(p.best) ? p.best.toFixed(3) : '—'}${lead && lead !== p ? ` · to beat: ${lead.best.toFixed(3)} (${lead.n})` : ''}`;
  ctx.font = F(13, true); const w = ctx.measureText(t).width + 34, x = (VW - w) / 2, y = VH - 40 - (touchDriving() ? 116 : 0);
  panel(x, y, w, 28, 14); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(x + 14, y + 14, 5, 0, 7); ctx.fill(); txt(t, VW / 2 + 6, y + 19, F(13, true), ACC, 'center');
}
