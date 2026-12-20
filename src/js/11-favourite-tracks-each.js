// ---- Favourite tracks: a ★ on each track in the TRACKS tab (click it, or S), and on the right; your favourites listed first
// (or just them: "Show favourites only"); a ★ by the name on the Race tab; and a Random track (Rules > Tracks > Random track)
// or a quick race can come from your favourites only. (opts.favs: built-in tracks by name, yours as 'c:' + id.)
const favKey = k => k < TRACKS.length ? (TRACKS[k] ? TRACKS[k].name : null) : k >= TRACKS.length + 2 && customs[k - TRACKS.length - 2] ? 'c:' + customs[k - TRACKS.length - 2].id : null;
const isFav = k => { const f = favKey(k); return !!f && (opts.favs || []).includes(f); };
function toggleFav(k) {
  const f = favKey(k); if (!f) return;
  const was = (opts.favs || []).includes(f); opts.favs = was ? opts.favs.filter(x => x !== f) : [...(opts.favs || []), f]; saveOpts();
  beep(was ? 520 : 1046, .05); flash = was ? '☆ Not a favourite any more' : '★ A favourite'; flashT = 60;
}
const favRefs = () => (opts.favs || []).map(f => f.startsWith('c:') ? (customs.some(c => c.id === f.slice(2)) ? { c: f.slice(2) } : null) : (k => k >= 0 ? k : null)(TRACKS.findIndex(t => t.name === f))).filter(r => r != null);
defOpts('rules', 'Tracks', 'Random track', [
  { id: 'randPool', label: 'Random track picks from', vals: ['Every track', 'Your favourites', 'The real circuits', 'The made-up circuits'], def: 0, desc: 'Random (on the Race tab, or a championship in random order): where the track comes from. Your favourites: the tracks you have starred (★) on the Tracks tab, your own tracks included (every track, if you have none yet).' },
]);
function randPool() { // (a Random track) the tracks it can be: numbers, or { c: id } for yours
  const all = trackPool(), k = opts.randPool | 0, or = l => l.length ? l : all;
  if (k === 1) return or(favRefs().filter(r => typeof r === 'object' || inPool(r)));
  if (k === 2) return or(all.filter(i => TRACKS[i].real));
  if (k === 3) return or(all.filter(i => !TRACKS[i].real));
  return all;
}
let trkRow = -1; // (the row of the list picked last: a favourite is in the list twice)
// ---- The TRACKS tab: every track and what it's like (length, its corners by name, your best lap), and your own: make a
// new one in the track editor, edit, share or delete them, or add one a friend sent you (a track code)
let trkScroll = 0, trkLay = null;
function trackRows() { // the list: headings, and tracks (k: the Track row's value); your favourites first
  const only = !!opts.favOnly, favs = [...TRACKS.map((t, k) => k), ...customs.map((c, i) => TRACKS.length + 2 + i)].filter(isFav);
  const rows = [{ act: 'favOnly', name: only ? '★  Favourites only: show all' : '☆  Show favourites only' }];
  if (favs.length) rows.push({ h: '★ FAVOURITES' }, ...favs.map(k => ({ k, name: k >= TRACKS.length ? '✎  ' + customs[k - TRACKS.length - 2].n : TRACKS[k].name })));
  else if (only) rows.push({ h: '★ FAVOURITES' }, { act: 'none', name: 'None yet: click a ☆' });
  rows.push({ h: 'YOUR TRACKS' }, { act: 'new', name: '+  Make a new track' }, { act: 'code', name: '⤓  Add a track code' }, ...(only ? [] : customs.map((c, i) => ({ k: TRACKS.length + 2 + i, name: '✎  ' + c.n }))));
  const grp = (h, f) => { const ks = TRACKS.map((t, k) => f(t) ? k : -1).filter(k => k >= 0); if (ks.length) rows.push({ h }, ...ks.map(k => ({ k, name: TRACKS[k].name }))); };
  if (!only) { grp('CIRCUITS', t => !t.real && !t.alt); grp('REAL CIRCUITS', t => t.real && !t.alt); grp('ALTERNATE LAYOUTS', t => t.alt); }
  rows.push({ h: 'SURPRISE ME' }, { k: TRACKS.length, name: '🎲  Random' }, { k: TRACKS.length + 1, name: '✨  Generated' });
  return rows;
}
function trkPick(r, i) {
  if (r.act === 'new') { openEditor(null); return; }
  if (r.act === 'code') { loadTrackCode(); return; }
  if (r.act === 'favOnly') { opts.favOnly = opts.favOnly ? 0 : 1; trkScroll = 0; saveOpts(); return; }
  if (r.act) return;
  if (i != null) trkRow = i;
  opts.track = r.k; menuTrack(); saveOpts();
}
function deleteCustom(id) {
  const i = customs.findIndex(c => c.id === id); if (i < 0) return;
  const ok = confirm(`Delete your track "${customs[i].n}"? This can't be undone.`); clearKeys(); if (!ok) return;
  const cur = curCustom(); customs.splice(i, 1); saveCustoms(); ctCache.clear();
  opts.cal = opts.cal.filter(k => k !== 'c:' + id); if (!calList().length) opts.cal = [0];
  opts.track = !cur || cur.id === id ? 0 : TRACKS.length + 2 + customs.indexOf(cur); saveOpts(); menuTrack();
}
function drawTracksTab(L, top) {
  const h = VH - top - 26, lw = 262; panel(L, top, lw, h, 14);
  const rows = trackRows(), RH = 26; let yy = 0;
  const rowY = rows.map(r => { const y = yy; yy += r.h ? 24 : RH; return y; }), view = h - 20;
  trkScroll = clamp(trkScroll, 0, Math.max(0, yy - view));
  ctx.save(); ctx.beginPath(); ctx.rect(L, top + 8, lw, view + 4); ctx.clip();
  rows.forEach((r, i) => {
    const y = top + 12 + rowY[i] - trkScroll; if (y < top - 30 || y > top + h) return;
    if (r.h) { txt(r.h, L + 18, y + 17, F(11, true), INFO); return; }
    const on = r.k != null && r.k === opts.track, vis = y > top + 4 && y + RH < top + h, hov = vis && hovered(L + 8, y, lw - 16, RH - 2);
    if (on || hov) { ctx.fillStyle = on ? 'rgba(255,216,74,.18)' : 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(L + 8, y, lw - 16, RH - 2, 7); ctx.fill(); }
    const off = r.k != null && r.k < TRACKS.length && !inPool(r.k); // (an alternate layout, with them turned off)
    txt(r.name, L + 20, y + 17, F(13.5, on), r.act ? ACC : on ? '#fff' : off ? '#6d7580' : '#c8ced6');
    if (vis) hit(L + 8, y, lw - 16, RH - 2, () => trkPick(r, i));
    if (r.k != null && favKey(r.k)) { const f = isFav(r.k), sh = vis && hovered(L + lw - 40, y, 26, RH - 2); txt(f ? '★' : '☆', L + lw - 27, y + 18, F(15, f), f ? ACC : sh || hov ? '#c8ced6' : 'rgba(255,255,255,.22)', 'center'); if (vis) hit(L + lw - 40, y, 26, RH - 2, () => toggleFav(r.k)); } // (the star: a favourite)
  });
  ctx.restore();
  if (yy > view) { const k = view / yy; ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.roundRect(L + lw - 7, top + 10 + trkScroll * k, 4, view * k, 2); ctx.fill(); }
  trkLay = { rows, rowY, view };
  // the track: its map (with the corner numbers), the facts, its corners, your best, and what you can do with it
  const x = L + lw + 10, w = 850 - lw - 10, bot = top + h - 48; panel(x, top, w, h, 14);
  if (RANDOM_TRACK()) {
    txt('RANDOM', x + 24, top + 42, F(22, true), '#fff');
    { const k = opts.randPool | 0, n = randPool().length; wrap(`A different track every race, picked at random from ${k === 1 && favRefs().length ? `your ${n} favourite${n === 1 ? '' : 's'} (★)` : k === 2 ? `the ${n} real circuits` : k === 3 ? `the ${n} made-up circuits` : `the ${n} in the list`}${(opts.alts ?? 1) ? '' : ' (the alternate layouts are turned off: Rules > Tracks)'}. Rules > Tracks > Random track: every track, your favourites, the real circuits or the made-up ones.`, x + 24, top + 76, w - 48, 20, F(14), '#d6dbe0'); }
    button('🏁  Race', x + 24, bot, 150, 34, () => setTab('race'), true); return;
  }
  const I = T.info, cc = T.custom ? customs.find(c => c.id === T.cid) : null;
  txt((T.name + (T.gen ? '  #' + T.seed : '')).toUpperCase(), x + 24, top + 40, F(21, true), '#fff');
  txt(`${COUNTRY[T.name] ? COUNTRY[T.name] + ' · ' : ''}${I.kind} · ${I.cw ? 'clockwise' : 'anticlockwise'} · ${distTxt(I.km)} · ${cnRuns.length} corners · pit lane ${spdTxt(pit.limit)}`, x + 24, top + 62, F(13), INFO);
  const bx = x + 24, by = top + 78, bw = 244, bh = 196;
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill();
  const k = Math.min((bw - 24) / mm.width, (bh - 24) / mm.height), mx = bx + (bw - mm.width * k) / 2, my = by + (bh - mm.height * k) / 2, S = MS * k;
  ctx.drawImage(mm, mx, my, mm.width * k, mm.height * k);
  cnRuns.forEach(r => { const p = P[(r.a + ((((r.b - r.a) + N) % N) >> 1)) % N], cx = mx + p.x * S, cy = my + p.y * S; ctx.fillStyle = 'rgba(10,12,18,.8)'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); ctx.fill(); txt(String(r.t), cx, cy + 3.5, F(9, true), ACC, 'center'); });
  // the corners, by name (corners sharing a name together: T8–9 Michael-Schumacher-S)
  const cx0 = bx + bw + 18, colW = (x + w - 20 - cx0) / 2, list = [];
  cnRuns.forEach(r => { const last = list[list.length - 1]; if (last && r.n && last.n === r.n) last.t2 = r.t; else list.push({ t: r.t, n: r.n }); });
  txt('CORNERS', cx0, by + 10, F(11, true), INFO);
  const per = Math.max(1, Math.ceil(list.length / 2)), lh = Math.min(18, (bh - 84) / per);
  list.forEach((e, i) => {
    const ex = cx0 + ((i / per) | 0) * colW, ey = by + 30 + (i % per) * lh;
    txt(e.t2 ? `${e.t}–${e.t2}` : String(e.t), ex, ey, F(11.5, true), ACC);
    ctx.font = F(12); let s = e.n || '—'; while (s.length > 3 && ctx.measureText(s).width > colW - 40) s = s.slice(0, -2) + '…';
    txt(s, ex + 34, ey, F(12), e.n ? '#e6e9ee' : DIM);
  });
  if (!list.length) txt('—', cx0, by + 30, F(12), DIM);
  { const gx = cx0, gw = x + w - 20 - cx0, gh = 40, gy = by + bh - 30; // (the profile: from the start line round to it again)
    txt(elevRange > 2 ? `HILLS · ${Math.round(elevRange)} m from top to bottom` : 'FLAT', gx, gy - 8, F(11, true), INFO);
    if (elevRange > 2) {
      const at = d => { let lo = 0, hi = N - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= d) lo = m; else hi = m - 1; } return elev[lo]; };
      ctx.beginPath(); for (let i = 0; i <= 120; i++) { const px = gx + i / 120 * gw, py = gy + gh - at(i / 120 * trackLen * .9999) / elevRange * gh; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.lineTo(gx + gw, gy + gh); ctx.lineTo(gx, gy + gh); ctx.closePath(); ctx.fillStyle = 'rgba(120,200,255,.16)'; ctx.fill(); ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 1.5; ctx.stroke();
    } else { ctx.fillStyle = 'rgba(120,200,255,.3)'; ctx.fillRect(gx, gy + gh - 2, gw, 2); }
  }
  // lap records, where the map came from, the corner names' source
  const ry = by + bh + 26;
  txt('LAP RECORDS', bx, ry, F(11, true), INFO);
  for (let i = 0; i < 5; i++) txt(`${i + 1}. ${fmt(topLaps[i])}`, bx + i * 90, ry + 22, F(13.5, i === 0), i === 0 && topLaps[0] ? ACC : '#d0d5db');
  const note = T.custom ? 'One of your tracks: made in the track editor.' : T.gen ? 'Generated from its seed: the same seed always gives the same track.' : T.credit ? T.credit + (T.cn ? ' · corner names from OpenStreetMap' : '') : '';
  if (note) txt(note, bx, ry + 46, F(11.5), DIM);
  // what you can do with it
  let bx2 = x + 24;
  const btn = (label, fn, bw2, primary) => { button(label, bx2, bot, bw2, 34, fn, primary); bx2 += bw2 + 10; };
  btn('🏁  Race here', () => setTab('race'), 150, true);
  if (favKey(opts.track)) btn(isFav(opts.track) ? '★  Favourite' : '☆  Favourite', () => toggleFav(opts.track), 132);
  const hot = !T.custom && !T.gen && CHALS.find(c => c.id === 'hot-' + T.name);
  if (hot) btn('⏱  Hot lap', () => startChal(hot), 122);
  if (cc) { btn('✎  Edit', () => openEditor(cc.id), 96); btn('⤴  Share', () => shareTrack(cc), 104); btn('🗑', () => deleteCustom(cc.id), 48); }
  else btn('✎  Edit a copy', () => { openEditor(null, T); ed.n = 'My ' + T.name; }, 150);
  if (T.gen) btn('🎲  New', () => { opts.seed = newSeed(); menuTrack(); saveOpts(); }, 100);
}
MENU_KEYS.tracks = e => { // ↑↓ choose a track · Enter: race there
  const rows = (trkLay && trkLay.rows) || trackRows(), picks = rows.map((r, i) => r.k != null ? i : -1).filter(i => i >= 0);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    let at = rows[trkRow] && rows[trkRow].k === opts.track ? picks.indexOf(trkRow) : picks.findIndex(i => rows[i].k === opts.track); at = cyc(at < 0 ? 0 : at, e.key === 'ArrowDown' ? 1 : -1, picks.length);
    trkPick(rows[picks[at]], picks[at]); beep(520, .04);
    if (trkLay) { const y = trkLay.rowY[picks[at]]; if (y - 30 < trkScroll) trkScroll = Math.max(0, y - 30); if (y + 56 > trkScroll + trkLay.view) trkScroll = y + 56 - trkLay.view; }
  }
  if (e.key === 'Enter' || e.key === ' ') setTab('race');
  if (e.key === 's' || e.key === 'S') toggleFav(opts.track); // (S: star it)
};
// ---- The track editor: draw your own circuit. Click to add a point (the track is a smooth curve through the points),
// drag a point or the track itself to reshape it, right-click a point to delete it; the wheel zooms, dragging empty
// ground pans. It checks as you go (stretches too close together in red, corners too tight in orange, too short, too
// big), and can fix most problems itself. Test drive it, save it (it joins the track list and the custom calendar), and
// share it as a code. Starting points: a random layout, or a copy of any built-in track.
let ed = null, edReturn = false; // (the editor's state; edReturn: a test drive goes back to the editor)
const ED_W = 236, ED_SCN = ['Forest', 'City streets', 'Desert', 'Coast', 'Autumn woods', 'Vineyards', 'Basketball courts']; // (GEN_LOOKS, in order)
const ED_MIN = 2000, ED_MAX = 24000, ED_BOX = [4200, 3400], ED_GAP = 178, ED_RMIN = 40; // (px: 1 km, 12 km, the biggest area, the closest two stretches can be, the tightest corner)
const edData = () => ({ id: ed.id || '__test', n: ed.n, s: ed.s, r: ed.r, w: ctPack(ed.pts), cn: ed.pts.map((p, k) => p.n ? [k, p.n] : null).filter(Boolean) });
function edMsg(t, good) { ed.msg = t; ed.msgGood = !!good; ed.msgT = performance.now(); }
function openEditor(id, src) { // (id: one of your tracks; src: a track to start from a copy of)
  const c = id && customs.find(t => t.id === id);
  ed = { id: c ? c.id : null, n: c ? c.n : 'My track', s: c ? c.s | 0 : 0, r: c ? c.r ?? 1 : 1, pts: [], sel: -1, hov: -1, undo: [], redo: [], dirty: false, msg: '', msgT: 0, copyK: -1, cx: 0, cy: 0, z: .2 };
  if (c) { const cn = new Map(c.cn || []); ed.pts = unpackWp(c.w).map(([x, y], k) => ({ x, y, n: cn.get(k) })); }
  else { if (src) { ed.pts = [{ x: 0, y: 0 }]; edCopyTrack(src); ed.copyK = TRACKS.indexOf(src); } else edRandom(); ed.undo = []; ed.dirty = !!src; }
  edFit(); edCheck(); mode = 'editor'; paused = false; beep(700, .05);
}
function edSnap() { ed.undo.push(JSON.stringify({ pts: ed.pts, n: ed.n, s: ed.s, r: ed.r })); if (ed.undo.length > 80) ed.undo.shift(); ed.redo = []; ed.dirty = true; }
function edUndo(back = true) {
  const from = back ? ed.undo : ed.redo, to = back ? ed.redo : ed.undo;
  if (!from.length) return;
  to.push(JSON.stringify({ pts: ed.pts, n: ed.n, s: ed.s, r: ed.r })); Object.assign(ed, JSON.parse(from.pop())); ed.sel = -1; ed.dirty = true; edCheck();
}
function edThin(wp, gap = 150) { // (a built-in track's points are close together: keep one every 150px or so, to edit)
  const out = [wp[0]];
  for (const p of wp.slice(1)) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= Math.max(gap, 1)) out.push(p); }
  if (out.length > 4 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < gap * .6) out.pop();
  return out;
}
function edRandom() { // a new random layout to start from (a generated track's shape)
  const g = genTrack(newSeed()); if (ed.pts.length) edSnap();
  ed.pts = [...g.wp.slice(1), g.wp[0]].map(([x, y]) => ({ x, y })); // (the start line in the middle of its straight)
  ed.s = Math.max(0, GEN_LOOKS.findIndex(l => l[0] === g.scenery)); if (!ed.named) ed.n = g.name;
  genCache = null; edFit(); edCheck();
}
function edCopy() { ed.copyK = (ed.copyK + 1) % TRACKS.length; edCopyTrack(TRACKS[ed.copyK]); } // (the next built-in track)
function edCopyTrack(t) { // a copy of a track, to change as you like
  edSnap();
  const s0 = Math.floor((t.start || 12) / (t.per || 24)) % t.wp.length, wp = [...t.wp.slice(s0), ...t.wp.slice(0, s0)];
  ed.pts = edThin(wp, t.per === 3 ? 150 : 0).map(([x, y]) => ({ x, y }));
  const look = { monaco: 'city', corniche: 'city', neon: 'city', bahrain: 'desert', suzuka: 'trees' }[t.scenery] || t.scenery;
  ed.s = Math.max(0, GEN_LOOKS.findIndex(l => l[0] === look)); if (!ed.named) ed.n = 'My ' + t.name;
  edFit(); edCheck(); edMsg(`A copy of ${t.name}${t.fig8 || t.bridge ? ' (its bridge is gone: fix the crossing)' : ''}${t.gen || t.custom ? '' : '. Copy again for the next track'}`, true);
}
function edFit() { // the whole track in view
  const xs = ed.pts.map(p => p.x), ys = ed.pts.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  ed.cx = (x0 + x1) / 2; ed.cy = (y0 + y1) / 2; ed.z = clamp(Math.min((VW - ED_W - 60) / (x1 - x0 + 500), (VH - 80) / (y1 - y0 + 500)), .04, 1.2);
}
function edSamples(pts, step = 24) { // evenly spaced points along the curve: { x, y, k: the point its stretch starts from }
  const S = spline(pts, 32), n = S.length, cu = [0];
  for (let i = 1; i <= n; i++) cu[i] = cu[i - 1] + Math.hypot(S[i % n].x - S[i - 1].x, S[i % n].y - S[i - 1].y);
  const L = cu[n], m = Math.max(12, Math.round(L / step)), out = [];
  for (let q = 0, i = 0; q < m; q++) { const d = q * L / m; while (cu[i + 1] < d) i++; const t = (d - cu[i]) / Math.max(1e-6, cu[i + 1] - cu[i]), a = S[i], b = S[(i + 1) % n]; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: a.wp }); }
  return { S: out, L, step: L / m };
}
function edScan(pts) { // the checks: { S, L, pairs (too close), tight, ... }
  const { S, L, step } = edSamples(pts), n = S.length, pairs = [], tight = [];
  const cell = ED_GAP, grid = new Map(), key = (x, y) => x + ',' + y;
  S.forEach((p, i) => { const k = key((p.x / cell) | 0, (p.y / cell) | 0); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const gapN = Math.ceil(450 / step);
  for (let i = 0; i < n; i++) {
    const p = S[i], gx = (p.x / cell) | 0, gy = (p.y / cell) | 0; let best = -1, bd = ED_GAP;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of grid.get(key(gx + dx, gy + dy)) || []) {
      const al = Math.abs(i - j); if (Math.min(al, n - al) < gapN) continue;
      const d = Math.hypot(S[j].x - p.x, S[j].y - p.y); if (d < bd) { bd = d; best = j; }
    }
    if (best >= 0 && best > i) pairs.push([i, best]);
  }
  const hd = i => { const a = S[(i + n) % n], b = S[(i + 1 + n) % n]; return Math.atan2(b.y - a.y, b.x - a.x); };
  let turnSum = 0, bends = 0, was = false;
  for (let i = 0; i < n; i++) {
    const dh = Math.abs(wrapA(hd(i + 2) - hd(i - 2))); if (4 * step / Math.max(dh, 1e-4) < ED_RMIN) tight.push(i);
    turnSum += wrapA(hd(i + 1) - hd(i)); const c = Math.abs(wrapA(hd(i + 4) - hd(i - 4))) > .45; if (c && !was) bends++; was = c;
  }
  const cw = turnSum > 0, { wp } = ctDense(pts), [bf, af] = ctStraight(wp), pitIn = clamp(bf - 30, 240, 660), pitOut = clamp(af - 30, 200, 560);
  const pa = Math.round(pitIn / step), pb = Math.round(pitOut / step), side = cw ? 1 : -1, pitPts = [], pitHits = [];
  for (let q = -pa; q <= pb; q++) { // (as buildPit lays it out: a smooth S out from the track edge, along, and back in)
    const i = (q + n) % n, a = hd(i), r = clamp(Math.min((q + pa) / (pa * .35), (pb - q) / (pb * .3)), 0, 1), o = side * (TW / 2 - PIT_W0 / 2 + (PIT_OFF - TW / 2 + PIT_W0 / 2) * r * r * (3 - 2 * r));
    pitPts.push({ x: S[i].x - Math.sin(a) * o, y: S[i].y + Math.cos(a) * o, full: r >= 1 });
  }
  pitPts.forEach((p, j) => { if (!p.full) return; for (let i = 0; i < n; i++) { const al = Math.min(i, n - i); if (al <= Math.max(pa, pb) + 8) continue; if (Math.hypot(S[i].x - p.x, S[i].y - p.y) < 140) { pitHits.push([i, j]); break; } } });
  return { S, L, step, pairs, tight, cw, bends, bf, af, pitIn, pitOut, pitPts, pitHits };
}
function edCheck() {
  const pts = ed.pts.map(p => [p.x, p.y]), c = edScan(pts), probs = [], warns = [];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  if (pts.length < 4) probs.push('At least 4 points');
  if (c.L < ED_MIN) probs.push(`Too short: ${distTxt((c.L / 2000).toFixed(1))} (1 km at least)`);
  if (c.L > ED_MAX) probs.push('Too long: 12 km at most');
  if (bw > ED_BOX[0] || bh > ED_BOX[1]) probs.push(`Too big: fit it in ${(ED_BOX[0] / 2000).toFixed(1)} × ${(ED_BOX[1] / 2000).toFixed(1)} km`);
  if (c.pairs.length) probs.push('Too close to itself (red)');
  if (c.tight.length) probs.push('A corner too tight (orange)');
  if (c.pitHits.length) probs.push('The pit lane runs into another stretch');
  if (c.bf < 270 || c.af < 230) warns.push('Short start straight: a cramped pit lane');
  Object.assign(c, { probs, warns, ok: !probs.length, bw, bh, bad: new Set([...c.pairs.flat(), ...c.pitHits.map(h => h[0])]), tset: new Set(c.tight) });
  ed.chk = c;
}
const edNear = s => { const n = ed.pts.length, a = ed.pts[s.k % n], b = ed.pts[(s.k + 1) % n]; return Math.hypot(a.x - s.x, a.y - s.y) <= Math.hypot(b.x - s.x, b.y - s.y) ? s.k % n : (s.k + 1) % n; };
function edFix() { // push the stretches that are too close apart, and open out corners that are too tight, a little at a time
  edSnap(); let it = 0;
  for (; it < 300; it++) {
    const c = edScan(ed.pts.map(p => [p.x, p.y])), n = ed.pts.length;
    if (!c.pairs.length && !c.tight.length && !c.pitHits.length) break;
    const mv = new Map(), nudge = (k, dx, dy) => { const m = mv.get(k) || [0, 0, 0]; m[0] += dx; m[1] += dy; m[2]++; mv.set(k, m); };
    for (const [i, j] of c.pairs) {
      const a = c.S[i], b = c.S[j], d = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), f = (ED_GAP + 8 - d) / d * .5;
      const ka = [a.k % n, (a.k + 1) % n], kb = [b.k % n, (b.k + 1) % n], near = (s, ks) => ks.sort((p, q) => Math.hypot(ed.pts[p].x - s.x, ed.pts[p].y - s.y) - Math.hypot(ed.pts[q].x - s.x, ed.pts[q].y - s.y));
      let pa = near(a, ka.filter(k => !kb.includes(k)))[0], pb = near(b, kb.filter(k => !ka.includes(k)))[0]; // (a hairpin: the points either side of the apex)
      if (pa == null || pb == null) { pa = edNear(a); pb = edNear(b); }
      nudge(pa, -(b.x - a.x) * f, -(b.y - a.y) * f); nudge(pb, (b.x - a.x) * f, (b.y - a.y) * f);
    }
    for (const [i, j] of c.pitHits) { const s = c.S[i], p = c.pitPts[j], d = Math.max(1, Math.hypot(s.x - p.x, s.y - p.y)), f = (150 - d) / d; nudge(edNear(s), (s.x - p.x) * f, (s.y - p.y) * f); }
    for (const i of c.tight) { const k = edNear(c.S[i]), p = ed.pts[k], a = ed.pts[(k - 1 + n) % n], b = ed.pts[(k + 1) % n]; nudge(k, ((a.x + b.x) / 2 - p.x) * .12, ((a.y + b.y) / 2 - p.y) * .12); }
    for (const [k, [dx, dy, m]] of mv) { ed.pts[k].x += clamp(dx / m, -30, 30); ed.pts[k].y += clamp(dy / m, -30, 30); }
  }
  edCheck();
  const left = ed.chk.pairs.length + ed.chk.tight.length + ed.chk.pitHits.length; edMsg(left ? 'Fixed what it could: move the rest apart by hand' : 'All fixed!', !left);
}
function edReverse() { edSnap(); ed.pts = [ed.pts[0], ...ed.pts.slice(1).reverse()]; ed.sel = -1; edCheck(); edMsg('Now it goes the other way round', true); }
function edStartHere() { if (ed.sel < 1) return; edSnap(); ed.pts = [...ed.pts.slice(ed.sel), ...ed.pts.slice(0, ed.sel)]; ed.sel = 0; edCheck(); edMsg('The start line is at this point now', true); }
function edDelete(k = ed.sel) { if (k < 0 || ed.pts.length <= 4) { if (k >= 0) edMsg('A track needs 4 points at least'); return; } edSnap(); ed.pts.splice(k, 1); ed.sel = -1; ed.hov = -1; edCheck(); }
function edRename() { const n = prompt('Your track\'s name:', ed.n); clearKeys(); if (n && n.trim()) { edSnap(); ed.n = n.trim().slice(0, 24); ed.named = true; } }
function edNameCorner() {
  if (ed.sel < 0) return; const p = ed.pts[ed.sel];
  const n = prompt('Name this corner (the commentators and the corner names use it). Leave it empty for no name:', p.n || ''); clearKeys();
  if (n === null) return; edSnap(); p.n = n.trim().slice(0, 22) || undefined;
}
function edSave() {
  edCheck(); if (!ed.chk.ok) { edMsg('It has to pass the checks to be saved: see the list'); return false; }
  let name = ed.n.trim() || 'My track'; const taken = s => TRACKS.some(t => t.name === s) || customs.some(c => c.n === s && c.id !== ed.id);
  if (taken(name)) { let k = 2; while (taken(name + ' ' + k)) k++; name += ' ' + k; }
  ed.n = name; const d = edData(), old = ed.id && customs.find(c => c.id === ed.id);
  if (old) {
    for (const s of ['', ' Reverse']) try { // (a changed track: its old lap records and ghosts go; renamed: they come along)
      if (old.w !== d.w) { localStorage.removeItem('miniRacerTop_' + old.n + s); localStorage.removeItem('miniRacerGhost_' + old.n + s); }
      else if (old.n !== d.n) for (const k of ['miniRacerTop_', 'miniRacerGhost_']) { const v = localStorage.getItem(k + old.n + s); if (v) { localStorage.setItem(k + d.n + s, v); localStorage.removeItem(k + old.n + s); } }
    } catch (e) {}
    Object.assign(old, { n: d.n, s: d.s, r: d.r, w: d.w, cn: d.cn, v: (old.v || 0) + 1 });
  } else { ed.id = Math.random().toString(36).slice(2, 8); customs.push({ id: ed.id, n: d.n, s: d.s, r: d.r, w: d.w, cn: d.cn, v: 1 }); }
  saveCustoms(); ctCache.clear(); ed.dirty = false;
  opts.track = TRACKS.length + 2 + customs.findIndex(c => c.id === ed.id); saveOpts();
  edMsg(`Saved! "${name}" is in the track list now`, true); beep(990, .15, 'triangle', .07);
  return true;
}
function edTest() { // a time trial on it, straight away (Esc comes back here)
  edCheck(); if (!ed.chk.ok) { edMsg('Fix the problems in the list first'); return; }
  ctCache.clear(); edReturn = true;
  useOpts({ mode: 1, event: 0, layout: 0, track: 0 });
  loadTrack({ c: '__test' }, false); start();
}
function edClose() {
  if (ed.dirty && !confirm('Close the track editor? Your changes since the last save will be lost.')) { clearKeys(); return; }
  clearKeys(); ed = null; mode = 'menu'; setTab('tracks'); ctCache.clear(); menuTrack();
}
async function shareTrack(c) { // a track as a code a friend can paste into their game (TRACKS tab: Load a track code)
  const bytes = [...new TextEncoder().encode(JSON.stringify({ n: c.n, s: c.s, r: c.r, w: c.w, cn: c.cn || [] }))];
  let code; try { code = 'MT1-' + b64(await squeeze(bytes)); } catch (e) { code = 'MT1-~' + b64(bytes); }
  const fallback = () => prompt('Copy your track code and send it to a friend:', code);
  if (navigator.clipboard) navigator.clipboard.writeText(code).catch(fallback); else fallback();
  toasts.push({ t: '🗺  Track code copied', sub: `"${c.n}" · ${code.length} characters: send it to a friend`, at: performance.now() }); clearKeys();
}
async function loadTrackCode() {
  const code = prompt("Paste a friend's track code:"); clearKeys();
  if (!code || !code.trim()) return;
  const c = await trackDecode(code);
  if (!c) { alert("That code didn't work. Check it was copied in full."); return; }
  const name = addCustom(c);
  saveCustoms(); opts.track = TRACKS.length + 2 + customs.length - 1; saveOpts(); menuTrack();
  toasts.push({ t: `🗺  "${name}" added`, sub: 'It\'s in your tracks (and the track list)', at: performance.now() });
}
const trackOk = c => !!c && typeof c.w === 'string' && /^([0-9a-z]{6}){4,}$/.test(c.w) && c.w.length < 60000 && typeof c.n === 'string';
async function trackDecode(code) { // a track code (or the track itself, from a mod file) → { n, s, r, w, cn }, or null
  if (code && typeof code === 'object') return trackOk(code) ? code : null;
  let c = null;
  try { const s = String(code).replace(/\s/g, ''); if (!s.startsWith('MT1-')) throw 0; const b = s[4] === '~' ? unb64(s.slice(5)) : await squeeze(unb64(s.slice(4)), true); c = JSON.parse(new TextDecoder().decode(new Uint8Array(b))); } catch (e) {}
  return trackOk(c) ? c : null;
}
function addCustom(c, mod) { // (into your tracks, under a name no other track has) → its name
  let name = c.n.slice(0, 24); const taken = s => TRACKS.some(t => t.name === s) || customs.some(o => o.n === s);
  if (taken(name)) { let k = 2; while (taken(name + ' ' + k)) k++; name += ' ' + k; }
  const id = Math.random().toString(36).slice(2, 8);
  customs.push({ id, n: name, s: clamp(c.s | 0, 0, GEN_LOOKS.length - 1), r: clamp(c.r ?? 1, 0, 2), w: c.w, cn: Array.isArray(c.cn) ? c.cn.filter(e => Array.isArray(e) && typeof e[1] === 'string').map(([k, n]) => [k | 0, n.slice(0, 22)]) : [], v: 1, ...(mod ? { mod } : {}) });
  return name;
}
// the editor on screen
const edScr = () => { const ox = ED_W + 12 + (VW - ED_W - 12) / 2, oy = VH / 2; return { X: x => (x - ed.cx) * ed.z + ox, Y: y => (y - ed.cy) * ed.z + oy, WX: sx => (sx - ox) / ed.z + ed.cx, WY: sy => (sy - oy) / ed.z + ed.cy }; };
function edBtn(label, x, y, w, h, fn, on = true, primary = false, tip = '') {
  const hov = on && hovered(x, y, w, h);
  ctx.globalAlpha = on ? 1 : .35;
  ctx.fillStyle = primary ? (hov ? '#ffe57a' : ACC) : hov ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.09)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  txt(label, x + w / 2, y + h / 2 + 5, F(primary ? 14 : 12.5, true), primary ? '#1a1a1a' : '#fff', 'center');
  ctx.globalAlpha = 1;
  if (on) hit(x, y, w, h, fn);
  if (hov && tip) ed.tip = tip;
}
function drawEditor() {
  ed.tip = '';
  const { X, Y, WX, WY } = edScr(), z = ed.z, c = ed.chk, S = c.S, n = S.length;
  ctx.fillStyle = '#161a20'; ctx.fillRect(0, 0, VW, VH);
  // the grid: 100 m squares, a stronger line every 500 m
  const x0 = WX(ED_W), x1 = WX(VW), y0 = WY(0), y1 = WY(VH), G = z < .09 ? 1000 : 200;
  ctx.lineWidth = 1;
  for (let gx = Math.floor(x0 / G) * G; gx < x1; gx += G) { ctx.strokeStyle = gx % 1000 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.09)'; ctx.beginPath(); ctx.moveTo(X(gx), 0); ctx.lineTo(X(gx), VH); ctx.stroke(); }
  for (let gy = Math.floor(y0 / G) * G; gy < y1; gy += G) { ctx.strokeStyle = gy % 1000 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.09)'; ctx.beginPath(); ctx.moveTo(ED_W, Y(gy)); ctx.lineTo(VW, Y(gy)); ctx.stroke(); }
  // the run-off, the track and its edges
  const [scn, like, ro0] = GEN_LOOKS[ed.s] || GEN_LOOKS[0], pal = TRACKS[like].pal, ro = scn === 'city' ? 38 : ro0 * CT_RUNOFF[ed.r];
  const loop = () => { ctx.beginPath(); S.forEach((p, i) => i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))); ctx.closePath(); };
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.globalAlpha = .55; ctx.strokeStyle = pal.run; ctx.lineWidth = (TW + 2 * ro) * z; loop(); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = (TW + 8) * z; loop(); ctx.stroke();
  ctx.strokeStyle = pal.asph; ctx.lineWidth = TW * z; loop(); ctx.stroke();
  // problems: too close (red), too tight (orange)
  for (const [set, col] of [[c.bad, 'rgba(255,60,50,.55)'], [c.tset, 'rgba(255,160,40,.6)']]) { ctx.fillStyle = col; for (const i of set) { ctx.beginPath(); ctx.arc(X(S[i].x), Y(S[i].y), Math.max(3, TW / 2 * z), 0, 7); ctx.fill(); } }
  // the pit lane (on the infield side of the start straight), the start line, arrows showing the way round
  const side = c.cw ? 1 : -1, off = (p, a, o) => [p.x - Math.sin(a) * o, p.y + Math.cos(a) * o], aAt = i => { const p = S[(i + n) % n], q = S[(i + 1 + n) % n]; return Math.atan2(q.y - p.y, q.x - p.x); };
  ctx.setLineDash([6, 5]); ctx.strokeStyle = c.pitHits.length ? 'rgba(255,90,80,.9)' : 'rgba(120,210,255,.8)'; ctx.lineWidth = Math.max(1.5, PIT_W0 * z * .6); ctx.beginPath();
  c.pitPts.forEach((p, k) => k ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))); ctx.stroke(); ctx.setLineDash([]);
  { const a = aAt(0), [ax, ay] = off(S[0], a, -TW / 2), [bx, by] = off(S[0], a, TW / 2); ctx.lineCap = 'butt'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(3, 10 * z); ctx.beginPath(); ctx.moveTo(X(ax), Y(ay)); ctx.lineTo(X(bx), Y(by)); ctx.stroke();
    ctx.strokeStyle = '#111'; ctx.setLineDash([Math.max(2, 10 * z), Math.max(2, 10 * z)]); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'round'; }
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = Math.round(300 / c.step); i < n; i += Math.max(1, Math.round(700 / c.step))) { const a = aAt(i), x = X(S[i].x), y = Y(S[i].y), s = Math.max(4, 22 * z); ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * .6, -s * .7); ctx.lineTo(-s * .2, 0); ctx.lineTo(-s * .6, s * .7); ctx.closePath(); ctx.fill(); ctx.restore(); }
  // the points (the start's in green), with any corner names
  ed.pts.forEach((p, k) => {
    const x = X(p.x), y = Y(p.y), on = k === ed.sel, hv = k === ed.hov;
    ctx.fillStyle = k === 0 ? '#3ddc6a' : on ? ACC : '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, on || hv ? 8 : 6, 0, 7); ctx.fill(); ctx.stroke();
    if (k === 0) txt('S', x, y + 4, F(9, true), '#111', 'center');
    if (p.n) { ctx.font = F(11, true); const w = ctx.measureText(p.n).width + 10; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x + 10, y - 20, w, 16); txt(p.n, x + 15, y - 8, F(11, true), '#ffd84a'); }
  });
  // the scale
  { const m100 = 200 * z, bx = VW - 30 - m100, by = VH - 44; ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(bx, by, m100, 3); txt('100 m', bx + m100 / 2, by - 6, F(11), DIM, 'center'); }
  // the panel
  const px = 12, pw = ED_W - 12, bw = (pw - 30) / 2; panel(px, 12, pw, VH - 24, 14);
  txt('TRACK EDITOR', px + 14, 40, F(17, true), '#fff');
  edBtn('✎  ' + ed.n, px + 10, 52, pw - 20, 28, edRename, true, false, 'Rename your track');
  const row = (label, val, y, f) => { txt(label, px + 14, y + 17, F(12, true), INFO); edBtn('◀', px + pw - 132, y, 26, 24, () => f(-1)); txt(val, px + pw - 69, y + 17, F(12.5, true), '#fff', 'center'); edBtn('▶', px + pw - 36, y, 26, 24, () => f(1)); };
  row('SCENERY', ED_SCN[ed.s], 88, d => { edSnap(); ed.s = cyc(ed.s, d, GEN_LOOKS.length); });
  row('RUN-OFF', GEN_LOOKS[ed.s][0] === 'city' ? 'Walls' : CT_RO_N[ed.r], 116, d => { edSnap(); ed.r = cyc(ed.r, d, 3); edCheck(); });
  txt(`${distTxt((c.L / 2000).toFixed(1))} · ${c.bends} corners · ${c.cw ? 'clockwise' : 'anticlockwise'}`, px + 14, 162, F(12.5, true), '#fff');
  txt(`${ed.pts.length} points · ${(c.bw / 2000).toFixed(1)} × ${(c.bh / 2000).toFixed(1)} km`, px + 14, 180, F(11.5), DIM);
  let y = 204;
  if (c.ok) { txt('✔  Ready to race', px + 14, y, F(12.5, true), GOOD); y += 18; }
  for (const p of c.probs.slice(0, 4)) { txt('✖  ' + p, px + 14, y, F(11.5, true), BAD); y += 17; }
  for (const w of c.warns) { txt('⚠  ' + w, px + 14, y, F(11.5, true), '#ffb03c'); y += 17; }
  const by = 282, B = (k, label, fn, on, tip) => edBtn(label, px + 10 + (k % 2) * (bw + 10), by + ((k / 2) | 0) * 32, bw, 26, fn, on, false, tip);
  B(0, '🔧 Fix', edFix, c.pairs.length + c.tight.length + c.pitHits.length > 0, 'Push apart the stretches that are too close, and open out corners that are too tight');
  B(1, '⇄ Reverse', edReverse, true, 'Run it the other way round');
  B(2, '⚑ Start here', edStartHere, ed.sel > 0, 'Put the start line (and the pits) at the point you picked');
  B(3, '🏷 Name corner', edNameCorner, ed.sel >= 0, 'Give the corner at the point you picked a name');
  B(4, '✕ Delete', () => edDelete(), ed.sel >= 0 && ed.pts.length > 4, 'Delete the point you picked (or right-click a point)');
  B(5, '↶ Undo', () => edUndo(true), ed.undo.length > 0, 'Undo (Ctrl+Z); Ctrl+Y redoes');
  B(6, '🎲 Random', edRandom, true, 'Start again from a random layout');
  B(7, '⧉ Copy', edCopy, true, 'Start from a copy of a built-in track (click again for the next one)');
  edBtn('▶  Test drive', px + 10, VH - 124, pw - 20, 32, edTest, c.ok, true, 'A time trial on it now (Esc comes back here)');
  edBtn('💾 Save', px + 10, VH - 84, bw, 28, edSave, c.ok, false, 'Keep it: it joins the track list (and the custom championship calendar)');
  edBtn('⤴ Share', px + 20 + bw, VH - 84, bw, 28, () => { if (edSave()) shareTrack(customs.find(t => t.id === ed.id)); }, c.ok, false, 'Save it, and copy a code a friend can paste in');
  edBtn('Close', px + 10, VH - 50, pw - 20, 26, edClose, true, false, 'Back to the menu (Esc)');
  // hints, and the last message
  const hint = ed.tip || 'Click: add a point · Drag a point, or the track, to reshape it · Right-click a point: delete · Drag empty ground: move · Wheel: zoom';
  txt(hint, ED_W + 12 + (VW - ED_W - 12) / 2, VH - 14, F(12), '#a9b0b8', 'center');
  if (ed.msg && performance.now() - ed.msgT < 4000) { ctx.font = F(14, true); const w = ctx.measureText(ed.msg).width + 30, cx = ED_W + 12 + (VW - ED_W - 12) / 2; panel(cx - w / 2, 16, w, 32, 16); txt(ed.msg, cx, 37, F(14, true), ed.msgGood ? GOOD : '#ffb03c', 'center'); }
}
// the editor's mouse and keys
function edPick(p) { const { X, Y } = edScr(); let best = -1, bd = 12; ed.pts.forEach((q, k) => { const d = Math.hypot(X(q.x) - p[0], Y(q.y) - p[1]); if (d < bd) { bd = d; best = k; } }); return best; }
function edInsert(wx, wy) { // a new point where you clicked, in the stretch nearest to it
  const S = ed.chk.S; let bi = 0, bd = Infinity; S.forEach((s, i) => { const d = (s.x - wx) ** 2 + (s.y - wy) ** 2; if (d < bd) { bd = d; bi = i; } });
  const k = (S[bi].k + 1) % ed.pts.length; edSnap(); ed.pts.splice(k || ed.pts.length, 0, { x: wx, y: wy }); return k || ed.pts.length - 1;
}
function edDown(p, btn) {
  if (p[0] < ED_W + 4) return; // (the panel: its buttons work as usual)
  const { WX, WY } = edScr(), k = edPick(p), wx = WX(p[0]), wy = WY(p[1]);
  if (btn === 2) { if (k >= 0) edDelete(k); press.ed = 'done'; return; }
  if (k >= 0) { ed.sel = k; press.ed = { drag: k, snap: false }; return; }
  const S = ed.chk.S; let near = Infinity; for (const s of S) near = Math.min(near, Math.hypot(s.x - wx, s.y - wy));
  if (near < TW / 2 + 8 / ed.z) { const j = edInsert(wx, wy); ed.sel = j; press.ed = { drag: j, snap: true }; edCheck(); return; } // (grabbed the track: bend it there)
  press.ed = { pan: true };
}
function edMove(p) {
  if (!press || !press.ed) { ed.hov = p[0] > ED_W ? edPick(p) : -1; return; }
  if (!press.moved && Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) > 4) press.moved = true;
  const e = press.ed; if (!press.moved || e === 'done') return;
  if (e.drag != null) { if (!e.snap) { edSnap(); e.snap = true; } const { WX, WY } = edScr(); ed.pts[e.drag].x = WX(p[0]); ed.pts[e.drag].y = WY(p[1]); edCheck(); }
  else if (e.pan) { ed.cx -= (p[0] - press.last[0]) / ed.z; ed.cy -= (p[1] - press.last[1]) / ed.z; }
}
function edUp() { // (true: the editor used it)
  const e = press && press.ed; if (!e) return false;
  if (e.pan && !press.moved) { const { WX, WY } = edScr(); ed.sel = edInsert(WX(press.p[0]), WY(press.p[1])); edCheck(); }
  return true;
}
function edKey(e) {
  const k = e.key, ctl = e.ctrlKey || e.metaKey;
  if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
  if (k === 'Escape') edClose();
  else if ((k === 'Delete' || k === 'Backspace') && ed.sel >= 0) edDelete();
  else if (ctl && (k === 'z' || k === 'Z')) edUndo(!e.shiftKey);
  else if (ctl && (k === 'y' || k === 'Y')) edUndo(false);
  else if (k === 'ArrowLeft' || k === 'ArrowRight') ed.cx += (k === 'ArrowRight' ? 80 : -80) / ed.z;
  else if (k === 'ArrowUp' || k === 'ArrowDown') ed.cy += (k === 'ArrowDown' ? 80 : -80) / ed.z;
  else if (k === '+' || k === '=') ed.z = Math.min(1.2, ed.z * 1.2);
  else if (k === '-' || k === '_') ed.z = Math.max(.04, ed.z / 1.2);
  else if (k === 'Home') edFit();
}
