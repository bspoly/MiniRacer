// ---- The option pages (Rules, Options): the pages down the left, their options on the right under headings (the wheel
// scrolls), and the help for the one under the mouse at the bottom. Presets set a whole tab at once.
let optPage = {}, optSel = 0, optScroll = 0, optLay = null, optOverlay = false; // (optOverlay: the Options over a paused race)
const PRESETS = { rules: ['Arcade', 'Standard', 'Realistic'] };
const optCats = tab => [...new Set(OPTS.filter(o => o.tab === tab).map(o => o.cat))];
function optRows(tab) { const cats = optCats(tab), k = clamp(optPage[tab] | 0, 0, cats.length - 1); return OPTS.filter(o => o.tab === tab && o.cat === cats[k]); }
const optOn = o => !o.en || o.en();
const plainOpt = o => o.id && !o.set && !o.act && !o.val && !o.nopre;
function optVal(o) {
  if (o.act) return typeof o.btn === 'function' ? o.btn() : o.btn || '▶';
  if (o.val) return o.val();
  const v = opts[o.id] ?? o.def;
  return o.vals ? o.vals[clamp(v | 0, 0, o.vals.length - 1)] : (o.fmt || String)(v);
}
function optChange(o, d) {
  if (!optOn(o)) return;
  if (o.act) o.act();
  else if (o.set) o.set(d);
  else if (o.vals) opts[o.id] = cyc((opts[o.id] ?? o.def) | 0, d, o.vals.length);
  else if (o.rng) { const [a, b, s] = o.rng; opts[o.id] = clamp(+((opts[o.id] ?? o.def) + d * s).toFixed(4), a, b); }
  if (o.ch) o.ch(d);
  saveOpts();
}
const preVal = (o, name) => o.pre && name in o.pre ? o.pre[name] : o.def;
function applyPreset(tab, name) { for (const o of OPTS) if (o.tab === tab && plainOpt(o)) opts[o.id] = preVal(o, name); saveOpts(); }
const presetOf = tab => (PRESETS[tab] || []).find(name => OPTS.every(o => o.tab !== tab || !plainOpt(o) || (opts[o.id] ?? o.def) === preVal(o, name))) || 'Custom';
function cyclePreset(tab, d) { const P = PRESETS[tab], k = P.indexOf(presetOf(tab)); applyPreset(tab, P[k < 0 ? 1 : cyc(k, d, P.length)]); }
function resetPage(tab) { for (const o of optRows(tab)) if (o.id && !o.act && !o.set && !o.val) opts[o.id] = o.def; saveOpts(); }
function sideList(names, cur, x, y, w, pick, room) { // a column of pages to pick from (the option pages, the records; room: the height there is)
  const st = room ? Math.min(31, room / names.length) : 31, bh = Math.min(27, st - 2);
  names.forEach((n, i) => {
    const ry = y + 10 + i * st, on = i === cur, hov = hovered(x + 8, ry, w - 16, bh);
    if (on || hov) { ctx.fillStyle = on ? 'rgba(255,216,74,.18)' : 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.roundRect(x + 8, ry, w - 16, bh, 8); ctx.fill(); }
    txt(n, x + 20, ry + bh / 2 + 5, F(st < 29 ? 13 : 14, on), on ? ACC : '#d8dde4');
    hit(x + 8, ry, w - 16, bh, () => pick(i));
  });
}
function drawOptPage(tab, x, y, w, h) {
  const cats = optCats(tab), ci = clamp(optPage[tab] | 0, 0, cats.length - 1), rows = optRows(tab), cw = 168, lx = x + cw + 10, lw = w - cw - 10;
  panel(x, y, cw, h, 14);
  sideList(cats, ci, x, y, cw, i => { optPage[tab] = i; optSel = 0; optScroll = 0; }, h - 54 - (PRESETS[tab] ? PRESETS[tab].length * 32 + 22 : 0));
  let by = y + h - 40; // at the bottom of the column: the presets, and a reset for this page
  button('↺  Reset this page', x + 10, by, cw - 20, 28, () => resetPage(tab));
  if (PRESETS[tab]) {
    const cur = presetOf(tab);
    for (const name of [...PRESETS[tab]].reverse()) {
      const on = cur === name; by -= 32;
      ctx.fillStyle = on ? ACC : hovered(x + 10, by, cw - 20, 27) ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.roundRect(x + 10, by, cw - 20, 27, 13.5); ctx.fill();
      txt(name, x + cw / 2, by + 18.5, F(13, true), on ? '#1a1a1a' : '#fff', 'center'); hit(x + 10, by, cw - 20, 27, () => applyPreset(tab, name));
    }
    txt(`PRESET: ${cur.toUpperCase()}`, x + 16, by - 10, F(10, true), INFO);
  }
  panel(lx, y, lw, h, 14); // this page's options
  const top = y + 6, bot = y + h - 52, view = bot - top, RH = 28, SH = 28;
  const items = []; let yy = 0, sec = null;
  rows.forEach((o, i) => { if (o.sec !== sec) { sec = o.sec; if (sec) { items.push({ sec, y: yy }); yy += SH; } } items.push({ o, i, y: yy }); yy += RH; });
  optScroll = clamp(optScroll, 0, Math.max(0, yy - view)); optLay = { items, view, RH };
  ctx.save(); ctx.beginPath(); ctx.rect(lx, top, lw, view); ctx.clip();
  let help = null; const vx = lx + lw - 150, inView = mouse.y >= top && mouse.y < bot;
  for (const it of items) {
    const ry = top + it.y - optScroll + 2;
    if (ry + RH < top || ry > bot) continue;
    if (it.sec) { txt(it.sec.toUpperCase(), lx + 20, ry + 20, F(11, true), INFO); continue; }
    const o = it.o, en = optOn(o), on = it.i === optSel, hov = inView && hovered(lx + 8, ry, lw - 16, RH - 3), whole = ry >= top - 1 && ry + RH <= bot + 3;
    if (on || hov) { ctx.fillStyle = on ? 'rgba(255,216,74,.14)' : 'rgba(255,255,255,.05)'; ctx.beginPath(); ctx.roundRect(lx + 8, ry, lw - 16, RH - 3, 7); ctx.fill(); }
    if (hov) help = o;
    ctx.globalAlpha = en ? 1 : .32;
    txt(o.label, lx + 22, ry + 18, F(14), on ? '#fff' : '#c8ced6');
    if (o.act) { // a button
      const bw = 170; ctx.fillStyle = hov && en ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.roundRect(vx - bw / 2, ry + 1, bw, RH - 5, 11); ctx.fill();
      txt(optVal(o), vx, ry + 17, F(13, true), '#fff', 'center');
    } else {
      ctx.font = F(14, true); const v = optVal(o), vw = ctx.measureText(v).width;
      txt(v, vx, ry + 18, F(vw > 170 ? 12 : 14, true), on ? ACC : '#fff', 'center');
      txt('◀', vx - 104, ry + 17, F(11, true), (on || hov) && en ? ACC : 'rgba(255,255,255,.22)', 'center');
      txt('▶', vx + 104, ry + 17, F(11, true), (on || hov) && en ? ACC : 'rgba(255,255,255,.22)', 'center');
    }
    ctx.globalAlpha = 1;
    if (whole && en) {
      hit(lx + 8, ry, lw - 16, RH - 3, () => { if (optSel === it.i || o.act) optChange(o, 1); optSel = it.i; });
      if (!o.act) { hit(vx - 126, ry, 44, RH - 3, () => { optSel = it.i; optChange(o, -1); }); hit(vx + 82, ry, 44, RH - 3, () => { optSel = it.i; optChange(o, 1); }); }
    }
  }
  ctx.restore();
  if (yy > view) { const k = view / yy; ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.roundRect(lx + lw - 7, top + optScroll * k, 4, view * k, 2); ctx.fill(); }
  const o = help || rows[optSel]; // the help line
  if (o) {
    const d = (typeof o.desc === 'function' ? o.desc() : o.desc || '') + (o.next && mode !== 'menu' ? '  (From the next race.)' : ''), up = Math.max(0, wrapN(d, lw - 40, F(12.5)) - 2) * 16;
    if (up) { ctx.fillStyle = 'rgba(14,17,24,.97)'; ctx.beginPath(); ctx.roundRect(lx + 6, bot - up - 4, lw - 12, y + h - bot + up - 2, 10); ctx.fill(); } // (a long one: up over the list)
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(lx + 12, bot + 2 - up, lw - 24, 1);
    wrap(d, lx + 20, bot + 21 - up, lw - 40, 16, F(12.5), '#b4bcc6');
  }
}
function optKey(tab, e) { // on an option page: ↑↓ pick, ←→ / Enter change, [ ] or PageUp / PageDown: the page
  const rows = optRows(tab), cats = optCats(tab), k = e.key;
  if ((k === 'ArrowDown' || k === 'ArrowUp') && rows.length) {
    let n = 0; do optSel = cyc(optSel, k === 'ArrowDown' ? 1 : -1, rows.length); while (!optOn(rows[optSel]) && ++n < rows.length);
    const it = optLay && optLay.items.find(q => q.o && q.i === optSel); // (keep it in view)
    if (it) { if (it.y - 28 < optScroll) optScroll = Math.max(0, it.y - 28); if (it.y + optLay.RH > optScroll + optLay.view) optScroll = it.y + optLay.RH - optLay.view; }
    beep(520, .04);
  }
  if ((k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Enter' || k === ' ') && rows[optSel]) { optChange(rows[optSel], k === 'ArrowLeft' ? -1 : 1); beep(700, .04); }
  if (k === ']' || k === 'PageDown' || k === '[' || k === 'PageUp') {
    optPage[tab] = cyc(clamp(optPage[tab] | 0, 0, cats.length - 1), k === ']' || k === 'PageDown' ? 1 : -1, cats.length); optSel = 0; optScroll = 0; beep(600, .04);
  }
}
const ovTab = () => optOverlay === 'setup' ? 'setup' : 'opts';
function drawOptOverlay() { // the Options (or the car setup), over a paused race (pause menu)
  ctx.fillStyle = 'rgba(0,0,0,.66)'; ctx.fillRect(0, 0, VW, VH);
  hit(0, 0, VW, VH, () => {});
  const w = Math.min(VW - 24, 850), x = VW / 2 - w / 2, y = 66;
  txt(ovTab() === 'setup' ? `🔧  CAR SETUP · ${setupKey() === '*' ? 'every track' : setupKey()}` : '⚙  OPTIONS', x + 4, 46, F(24, true), '#fff');
  button('Done (Esc)', x + w - 140, 22, 140, 32, () => optOverlay = false, true);
  drawOptPage(ovTab(), x, y, w, VH - y - 16);
}
const chaosField = () => (opts.mode === 0 ? opts.rivals : opts.mode === 2 ? opts.field : 0) >= 40; // 40+ AI cars: warn the player
let mode = 'menu', sel = 0, menuT = 0, paused = false;
const CAMS = ['tv', 'follow', 'overview', 'free'], CAM_NAMES = { tv: 'TV director', follow: 'Follow car', overview: 'Whole track', free: 'Free camera' };
let specCam = 'tv', specTarget = null, tvNext = 0, caption = '', tvEvent = null;
const racing = () => mode === 'race' || mode === 'spectate'; // a proper race (not time trial / qualifying)
const watching = () => mode === 'spectate' || (mode === 'race' && car && car.out); // spectator cameras (spectating, or retired)

// Free camera: pan with the arrows or by dragging, zoom with + / - or the mouse wheel; it can't leave the map
const zoomMin = () => Math.min(VW / W, VH / H) * .95, ZOOM_MAX = 2.5;
function clampCam() {
  zm = clamp(zm, zoomMin(), ZOOM_MAX);
  const hw = VW / zm / 2, hh = VH / zm / 2;
  cam.x = W > 2 * hw ? clamp(cam.x, hw, W - hw) : W / 2;
  cam.y = H > 2 * hh ? clamp(cam.y, hh, H - hh) : H / 2;
}
const freeCam = () => watching() && specCam === 'free';
// ---- Photo mode (O, or the pause menu): the race frozen, the HUD gone, a free camera (drag / arrows, wheel or + -,
// Q/E to turn), a filter (1-5), Enter saves the shot as a PNG, Esc goes back to the race
let photo = null;
const PHOTO_FX = [['Normal', 'none'], ['Vivid', 'saturate(1.45) contrast(1.08)'], ['Black & white', 'grayscale(1) contrast(1.15)'], ['Vintage', 'sepia(.55) saturate(.8) contrast(1.05) brightness(1.03)'], ['Cinematic', 'contrast(1.18) saturate(1.1) brightness(.94)']];
let photoBuf = null;
function enterPhoto() {
  if (!(racing() || mode === 'trial' || mode === 'quali') || photo) return;
  paused = false; photo = { f: 0, hint: true, keep: { x: cam.x, y: cam.y, zm, camA } };
}
function exitPhoto() { if (!photo) return; Object.assign(cam, { x: photo.keep.x, y: photo.keep.y }); zm = photo.keep.zm; camA = photo.keep.camA; photo = null; }
function photoTick() { // the camera, on the keys
  const sp = 10 / zm, c = Math.cos(camA), s = Math.sin(camA), mx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), my = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
  cam.x += (mx * c + my * s) * sp; cam.y += (my * c - mx * s) * sp;
  if (keys['+'] || keys['=']) zm = Math.min(4, zm * 1.02); if (keys['-'] || keys._) zm = Math.max(zoomMin(), zm / 1.02);
  if (keys.q || keys.Q) camA -= .02; if (keys.e || keys.E) camA += .02;
  cam.x = clamp(cam.x, 0, W); cam.y = clamp(cam.y, 0, H);
}
function photoFilter() { // the chosen look, over the whole picture (and a soft vignette)
  if (photo.f) {
    if (!photoBuf || photoBuf.width !== cv.width || photoBuf.height !== cv.height) photoBuf = mk(cv.width, cv.height);
    const b = photoBuf.getContext('2d'); b.clearRect(0, 0, photoBuf.width, photoBuf.height); b.drawImage(cv, 0, 0);
    setT(1, 0, 0, 1, 0, 0); ctx.filter = PHOTO_FX[photo.f][1]; ctx.drawImage(photoBuf, 0, 0, VW, VH); ctx.filter = 'none';
  }
  setT(1, 0, 0, 1, 0, 0); const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * .45, VW / 2, VH / 2, VW * .72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
}
function drawPhotoUI() {
  if ((opts.photoStamp ?? 1) && car && mode !== 'spectate') drawStamp(); // (your helmet and name, in the corner of the photo)
  if (!photo.hint) return;
  const t = `📷  PHOTO MODE  ·  drag / arrows: move  ·  wheel or + −: zoom  ·  Q / E: turn  ·  1-5: ${PHOTO_FX[photo.f][0]}  ·  Enter: save  ·  Esc: back`;
  ctx.font = F(13, true); const w = ctx.measureText(t).width + 30; panel(VW / 2 - w / 2, VH - 48, w, 32); txt(t, VW / 2, VH - 27, F(13, true), '#fff', 'center');
}
function savePhoto() { // the shot, without the hints, as a PNG
  photo.hint = false; draw();
  cv.toBlob(b => {
    if (!b) return;
    const url = URL.createObjectURL(b), a = document.createElement('a');
    a.href = url; a.download = `MiniRacer-photo-${T.label.replace(/[^\w]+/g, '-')}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    flash = '📷 Photo saved'; flashT = 90;
  }, 'image/png');
  photo.hint = true; beep(1400, .05, 'triangle', .05);
}
function canvasPos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * VW / r.width, (e.clientY - r.top) * VH / r.height]; }
cv.addEventListener('contextmenu', e => { if (mode === 'editor') e.preventDefault(); });
cv.addEventListener('wheel', e => {
  if (mode === 'editor') { e.preventDefault(); const [mx, my] = canvasPos(e), { WX, WY } = edScr(), wx = WX(mx), wy = WY(my); ed.z = clamp(ed.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), .04, 1.2); const s = edScr(); ed.cx += wx - s.WX(mx); ed.cy += wy - s.WY(my); return; }
  if (optOverlay || (mode === 'menu' && (menuTab === 'rules' || menuTab === 'opts'))) { e.preventDefault(); optScroll = Math.max(0, optScroll + e.deltaY * .6); return; }
  if (mode === 'menu' && menuTab === 'modes') { e.preventDefault(); modeScroll = Math.max(0, modeScroll + e.deltaY * .6); return; }
  if (mode === 'menu' && menuTab === 'tracks') { e.preventDefault(); trkScroll = Math.max(0, trkScroll + e.deltaY * .6); return; }
  if (hudEd) { e.preventDefault(); hudEdWheel(e); return; } // (arranging the HUD: resize the panel under the mouse)
  if (photo) { e.preventDefault(); zm = clamp(zm * (e.deltaY < 0 ? 1.12 : 1 / 1.12), zoomMin(), 4); return; }
  if (!watching()) return;
  e.preventDefault();
  if (specCam !== 'free') specCam = 'free';
  const [mx, my] = canvasPos(e), wx = cam.x + (mx - VW / 2) / zm, wy = cam.y + (my - VH / 2) / zm; // keep the point under the mouse still
  zm *= e.deltaY < 0 ? 1.12 : 1 / 1.12; zm = clamp(zm, zoomMin(), ZOOM_MAX);
  cam.x = wx - (mx - VW / 2) / zm; cam.y = wy - (my - VH / 2) / zm; clampCam();
}, { passive: false });
// Mouse: a click hits whatever button/row is under it (menus, timing tower...) or, when watching, picks the car you
// clicked on; dragging (when watching) pans the free camera
let press = null, mouse = { x: -1, y: -1 }, uiHits = [];
const hit = (x, y, w, h, fn) => uiHits.push({ x, y, w, h, fn }); // (registered while drawing, used by the next click)
const hovered = (x, y, w, h) => mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;
const ptrDown = e => { const p = canvasPos(e); press = { p, last: p, moved: false }; if (mode === 'editor') edDown(p, e.button | 0); if (hudEd) { hudEd.drag = hudUnder(p[0], p[1]) || null; hudEd.last = p; } };
const ptrUp = () => { if (hudEd) { hudEd.drag = null; press = null; return; } if (mode === 'editor' && press && edUp()) { press = null; return; } if (press && !press.moved) uiClick(press.p); press = null; };
cv.addEventListener('mousedown', ptrDown);
addEventListener('mouseup', ptrUp);
addEventListener('mousemove', ptrMove);
function ptrMove(e) {
  const p = canvasPos(e); mouse.x = p[0]; mouse.y = p[1];
  if (mode === 'editor') { edMove(p); if (press) press.last = p; return; }
  if (hudEd) { hudEdMove(p); return; }
  if (!press) return;
  if (!press.moved && Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) > 5 && (photo || (watching() && !paused))) { press.moved = true; if (!photo) specCam = 'free'; }
  if (press.moved) { const dx = (p[0] - press.last[0]) / zm, dy = (p[1] - press.last[1]) / zm, c = Math.cos(camA), s = Math.sin(camA); cam.x -= dx * c + dy * s; cam.y -= dy * c - dx * s; if (!photo) clampCam(); }
  press.last = p;
}
// Touch: a finger on a driving control drives; anywhere else it's the mouse (tap = click, drag = pan when watching)
cv.addEventListener('touchstart', e => {
  e.preventDefault(); audio(); if (!touchUsed) touchUsed = true;
  for (const t of e.changedTouches) {
    const p = canvasPos(t), id = touchDriving() ? touchCtl(p[0], p[1]) : null;
    touches.set(t.identifier, { id, x: p[0], y: p[1] });
    if (id === 'pause') tapKey(keyOf('pause'));
    if (!id) { mouse.x = p[0]; mouse.y = p[1]; ptrDown(t); }
  }
}, { passive: false });
cv.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) { const s = touches.get(t.identifier), p = canvasPos(t); if (!s) continue; s.x = p[0]; s.y = p[1]; if (!s.id) ptrMove(t); }
}, { passive: false });
const touchEnd = e => {
  e.preventDefault();
  for (const t of e.changedTouches) { const s = touches.get(t.identifier); touches.delete(t.identifier); if (s && !s.id) { ptrUp(); mouse.x = mouse.y = -1; } }
};
cv.addEventListener('touchend', touchEnd, { passive: false }); cv.addEventListener('touchcancel', touchEnd, { passive: false });
function uiClick([x, y]) {
  audio();
  if (tipCard) { tipKey(); return; }
  if (helpOpen) { toggleHelp(); return; }
  for (let i = uiHits.length - 1; i >= 0; i--) { const h = uiHits[i]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) { h.fn(); beep(700, .04); return; } }
  if (watching() && !paused) { // clicked on the track: follow the car there
    const [wx, wy] = worldAt(x, y);
    let best = null, bd = (24 + 12 / zm) ** 2;
    for (const c of cars) { if (c.gone) continue; const d = (c.x - wx) ** 2 + (c.y - wy) ** 2; if (d < bd) { bd = d; best = c; } }
    if (best) { specTarget = best; specCam = 'follow'; }
  }
}
const wearOn = () => racing() && (TYRE_LIFE[opts.wear] > 0 || !!endur) && !elim; // (no tyre wear in an elimination race: the pits are only for repairs)
let weekend = null, grid = null, simulating = false; // qualifying: driver paces, results, and the grid order it sets
const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
let season = null;                               // championship state while one is running
let feed = [], lastOrder = [], passLog = new Map(), finalSaid = false, toGoSaid = 0; // commentary ticker
let yellows = [];                                // yellow-flag zones: { idx, until }
let tape = [], replay = null, wetLog = [], rpTrack = null; // race recording (every 2nd frame: x, y, angle, brake per car) and replay playback state; the wet, every 5 s of tape; a replay's own track (someone else's track)
function tapeCar(t, i) { // car i at (fractional) tape time t, blended between recorded frames so playback is smooth
  const a = tape[t | 0], b = tape[Math.min(tape.length - 1, (t | 0) + 1)], k = t % 1, j = i * 4;
  return { x: a[j] + (b[j] - a[j]) * k, y: a[j + 1] + (b[j + 1] - a[j + 1]) * k,
           a: a[j + 2] + wrapA(b[j + 2] - a[j + 2]) * k, brake: (a[j + 3] & 1) > 0, level: a[j + 3] & 2 ? 1 : a[j + 3] & 4 ? -1 : 0 };
}
function say(t, col = '#fff') { if (!racing() || simulating) return; feed.push({ t, col, at: step }); if (feed.length > 4) feed.shift(); }

// ---- Spoken commentary: a commentator calls the race, a co-host adds colour, and your engineer talks to you on the radio
// (the browser's own speech voices; Settings: Commentary, Voice, Team radio). The best voices are picked first: the
// "Natural" / "Online" ones (Edge), then Google's, then British English. Each line has a priority: 3 = a big moment (cuts
// in), 2 = news (queued briefly, dropped if it goes stale), 1 = chat (only into a silence). Big moments are called faster
// and higher; the co-host and the radio are calmer.
const VOICE_OK = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
let voices = [], talkPri = 0, talkNow = null, lastTalk = -1e9, talkQ = [], paHold = 0; // (paHold: the announcer's chime is playing)
const voiceScore = v => (/natural|neural|online/i.test(v.name) ? 100 : 0) + (/google/i.test(v.name) ? 40 : 0) + (/en-GB/i.test(v.lang) ? 20 : /en-(AU|IE|NZ)/i.test(v.lang) ? 12 : /en-US/i.test(v.lang) ? 8 : 0) + (v.localService ? 0 : 4);
const V_A = /\b(ryan|guy|thomas|george|david|mark|brian|christopher|eric|william|james|daniel|oliver|alfie|ethan|liam|connor|andrew|roger|steffan|noah|elliot|william)\b/i; // (voice names from one set of speakers...)
const V_B = /\b(sonia|libby|maisie|jenny|aria|natasha|hazel|susan|zira|emma|olivia|clara|michelle|ava|catherine|karen|moira|tessa|samantha|serena|kate|mia|abbi|bella|hollie)\b/i; // (...and another: so the two hosts sound different)
function loadVoices() { voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a)); }
if (VOICE_OK) { loadVoices(); speechSynthesis.addEventListener('voiceschanged', loadVoices); }
function castVoices() { // who says what: the commentator (your choice in Settings, or the best), a contrasting co-host, the engineer
  const main = (opts.voiceName && voices.find(v => v.name === opts.voiceName)) || voices.find(v => V_A.test(v.name)) || voices[0] || null;
  const other = main && V_A.test(main.name) ? V_B : V_A;
  const co = voices.find(v => v !== main && other.test(v.name) && voiceScore(v) >= voiceScore(main) - 40) || voices.find(v => v !== main) || main;
  const radio = voices.find(v => v !== main && v !== co && voiceScore(v) >= voiceScore(co) - 40) || co;
  const pa = voices.find(v => v !== main && v !== co && v !== radio && voiceScore(v) >= 40) || voices.find(v => v !== main && v !== co && v !== radio) || radio; // (the circuit's announcer: another voice again)
  const air = voices.find(v => ![main, co, radio, pa].includes(v)) || co; // (the other drivers, overheard on their radios)
  const pw = voices.find(v => ![main, co, radio, pa, air].includes(v)) || radio; // (the other teams' engineers)
  return { main, co, radio, pa, air, pw };
}
const shortVoice = v => v ? v.name.replace(/^(Microsoft|Google)\s+/i, '').replace(/\s*[-(].*$/, '').replace(/\s+Online.*$/i, '') : 'Auto';
function hush() { talkQ = []; paHold = 0; if (VOICE_OK && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel(); talkPri = 0; }
function speak(text, pri, who = 'main', then = null) { // then: a reply, spoken straight after this line (only if this line is spoken)
  if (!VOICE_OK || (!opts.voice && who !== 'radio' && who !== 'pa' && who !== 'air' && who !== 'pw') || (who === 'pa' && !(opts.pa ?? 1)) || muted || paused || simulating || !(racing() || (who === 'pa' && (mode === 'quali' || mode === 'qresult'))) || (finished && pri < 4)) return; // (results up: quiet, bar the champion)
  if (who === 'co' && opts.voice < 2) who = 'main';
  const now = performance.now(), busy = speechSynthesis.speaking || speechSynthesis.pending || now < paHold, item = { text, pri, who, at: now, then, keep: who === 'pa' ? 12000 : 0 }; // (keep: the announcer waits longer for a gap)
  if (pri >= 3 && busy && talkPri < 3) { talkQ = []; talkNow = null; paHold = 0; speechSynthesis.cancel(); setTimeout(() => sayNow(item), 60); return; } // a big moment cuts in
  if (pri <= 1 && (busy || talkQ.length || now - lastTalk < 4000)) return;                                                  // chat: only into a silence
  talkQ = talkQ.filter(q => now - q.at < (q.keep || 3000)).slice(-3); talkQ.push(item); talkQ.sort((a, b) => b.pri - a.pri);
  pumpTalk();
}
function pumpTalk() {
  if (!VOICE_OK || speechSynthesis.speaking || speechSynthesis.pending || performance.now() < paHold) return;
  const now = performance.now(); let it;
  while ((it = talkQ.shift()) && now - it.at > (it.keep || (it.pri >= 2 ? 4000 : 2500))) {} // (anything that's gone stale is dropped)
  if (it) sayNow(it);
}
function sayNow(item) {
  const { text, pri, who } = item;
  if (muted || (!opts.voice && who !== 'radio' && who !== 'pa' && who !== 'air' && who !== 'pw')) return;
  const cast = castVoices(), v = cast[who] || cast.main, u = new SpeechSynthesisUtterance(text);
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
  const hype = who === 'main' ? (pri >= 3 ? 1 : pri >= 2 ? .45 : 0) * (v && voiceScore(v) >= 40 ? 1 : .4) : 0; // (the old desktop voices sound worse pushed around: gentler)
  u.rate = who === 'radio' ? 1.12 : who === 'air' ? 1.15 : who === 'pw' ? 1.08 : who === 'pa' ? .9 : who === 'co' ? 1.02 : 1.05 + .15 * hype;
  u.pitch = who === 'radio' ? .92 : who === 'air' ? 1.06 : who === 'pw' ? .88 : who === 'pa' ? .96 : who === 'co' ? 1 : 1 + .12 * hype;
  u.volume = who === 'radio' || who === 'pw' ? .9 : who === 'pa' ? paVol() : 1;
  const done = finishedOk => {
    const wasCurrent = talkNow === u; if (wasCurrent) { talkPri = 0; talkNow = null; }
    if (finishedOk && (who === 'radio' || who === 'air' || who === 'pw')) radioCrackle(.1, .035); // (the radio's static as it closes)
    if (finishedOk && wasCurrent && item.then && (opts.voice === 2 || item.then.who !== 'co')) talkQ.unshift({ ...item.then, pri: pri - .5, at: performance.now() }); // (the co-host's reply: only after the line was really said)
    setTimeout(pumpTalk, who === 'main' ? 260 : 160);
  };
  u.onend = () => done(true); u.onerror = () => done(false);
  talkNow = u; talkPri = pri; lastTalk = performance.now(); // (holding on to it: some browsers drop an utterance nothing refers to)
  if (who === 'radio' || who === 'air' || who === 'pw') { radioCrackle(); beep(1450, .035, 'square', .03); setTimeout(() => beep(1100, .03, 'square', .025), 60); } // the radio's click
  if (who === 'pa' && (opts.paChime ?? 1)) { paChime(); paHold = performance.now() + 950; setTimeout(() => { paHold = 0; if (talkNow === u && !muted) speechSynthesis.speak(u); else pumpTalk(); }, 950); return; } // (the announcer's "bing-bong" first)
  speechSynthesis.speak(u);
}
// ---- The circuit's PA announcer (Options > Commentary > PA announcer): the voice over the loudspeakers, for the crowd,
// after a "bing-bong" chime (a different voice from the commentators; louder the nearer the camera is to a grandstand):
// the welcome and the grid, the pit lane opening, pole position, the safety car, a red flag, the winner and the podium;
// and, with chatter, the notices in between (lost property, the car park, birthdays).
const PA = {
  welcome: ['Ladies and gentlemen, welcome to {t}!', 'Good afternoon, ladies and gentlemen, and welcome to {t}.', 'A very warm welcome, everybody, to {t}!'],
  evening: ['Good evening, ladies and gentlemen, and welcome to {t}!', 'Good evening, everybody, and welcome to {t}!'],
  grid: ['{n} cars on the grid today, with {a} on pole position.', 'On pole position today, ladies and gentlemen: {a}!', 'Please give a big cheer for today\'s polesitter, {a}!'],
  pitOpen: ['The pit lane is now open. The pit lane is open.', 'Ladies and gentlemen, the pit lane is open, and the session is under way.'],
  pole: ['Pole position goes to {a}!', 'Ladies and gentlemen, {a} takes pole position!'],
  sc: ['Ladies and gentlemen, the safety car is on the circuit.', 'The safety car has been deployed, ladies and gentlemen.'],
  red: ['Ladies and gentlemen, the race has been stopped. Please remain in your seats.'],
  win: ['Ladies and gentlemen, your winner: {a}!', 'And the winner of today\'s race: {a}!', 'What a race! Your winner, {a}!'],
  podium: ['Ladies and gentlemen, your podium! In third place, {c}. In second place, {b}. And your winner, {a}!'],
  chat: ['Would the owner of a {col} hatchback in car park B please return to your vehicle. Your lights are on.',
    'Lost property: a {item} has been handed in at the information point behind the main grandstand.',
    'A big welcome to {f}\'s family, who have come all the way from {town} today!',
    'Happy birthday to {f}\'s grandad, here with us in the main grandstand!',
    'Ladies and gentlemen, please do not climb the fences. Thank you.',
    'The fan zone opens after the race, with autographs from {a}.',
    'Would a little one called {kid} please come to the information point, where your mum is waiting for you.',
    'The burger van by turn one has run out of onions. You have been warned.',
    'Ladies and gentlemen, it is a hot one: please drink plenty of water.'],
};
const PA_BITS = { col: ['blue', 'red', 'silver', 'yellow', 'green', 'white'], item: ['set of car keys', 'pink umbrella', 'teddy bear', 'pair of sunglasses', 'rubber chicken', 'flask of tea'],
  town: ['Little Wittering', 'Bramblebury', 'Oakfield', 'Port Sable', 'Kingsmere', 'Upper Dunstable'], kid: ['Jamie', 'Alfie', 'Poppy', 'Max', 'Rosie'] };
let paNext = 0;
const paName = c => { const n = c && c.name || c; return n === 'You' ? opts.pname || 'our home hero' : n || ''; };
const paLine = (kind, v) => anyOf(PA[kind]).replace(/\{(\w+)\}/g, (m, k) => v[k] ?? (PA_BITS[k] ? anyOf(PA_BITS[k]) : m));
function paSay(kinds, v = {}, pri = 1) { if ((opts.pa ?? 1) && VOICE_OK) speak([].concat(kinds).map(k => paLine(k, v)).join(' '), pri, 'pa'); }
const standNear = (x, y, r = 1500) => { let n = 0; for (const s of stands) n = Math.max(n, clamp(1 - (Math.hypot(s.x - x, s.y - y) - s.L * .6) / r, 0, 1)); return n; }; // (how close to a grandstand: 0 to 1)
const paVol = () => (opts.paLoud ?? 0) === 1 || !stands.length ? .9 : .35 + .6 * standNear(cam.x, cam.y);
function paChime() { // "bing-bong"
  if (!ac || muted) return;
  const t0 = ac.currentTime + .02, v = .03 * volOf('volFx') * paVol();
  for (const [dt, m] of [[0, 76], [.42, 72]]) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
    o.frequency.value = midiHz(m); o2.frequency.value = midiHz(m + 12); g2.gain.value = .25; o2.connect(g2).connect(g); o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(0, t0 + dt); g.gain.linearRampToValueAtTime(v, t0 + dt + .01); g.gain.exponentialRampToValueAtTime(.001, t0 + dt + 1.1);
    o.start(t0 + dt); o2.start(t0 + dt); o.stop(t0 + dt + 1.2); o2.stop(t0 + dt + 1.2);
  }
}
function paTick() { // (every second in a race: the notices between the racing, with chatter on)
  if ((opts.pa ?? 1) !== 2 || !racing() || finished || sc || fcy || redFlag || step < GO + 60 * 30) return;
  if (!paNext) paNext = step + 60 * rnd(20, 60);
  if (step < paNext) return;
  paNext = step + 60 * rnd(70, 140);
  paSay('chat', { f: anyOf(FRIENDS), a: paName(anyOf(cars.filter(c => !c.out))) }, 1);
}
