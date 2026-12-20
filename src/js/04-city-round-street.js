// ---- A city round a street circuit (the new look): a grid of streets lined up with the start straight, with lane
// markings and zebra crossings; blocks with kerbed pavements and street trees, split into lots of buildings (roofs with
// plant, water tanks, gardens, helipads, pools), and the odd park or car park. Downtown: offices; Monte Carlo: stucco
// and terracotta between palms; the Corniche: glass towers.
const NEON = ['255,64,170', '64,220,255', '170,96,255', '255,210,60', '80,255,160', '255,110,60']; // (neon: pink, cyan, violet, gold, green, orange)
let neonLights = [];
const CITY = {
  neon: { cs: 300, st: 58, ground: [26, 27, 33], walk: '#343640', kerb: '#50535c', walls: ['#1e2230', '#252a3a', '#2b2f40', '#1a1d28', '#303548', '#23283a'], turn: 0 },
  city: { cs: 300, st: 58, ground: [52, 53, 58], walk: '#8d9096', kerb: '#b9bcc2', walls: ['#8a8f99', '#9b8c7a', '#6f7d8c', '#a0a4a8', '#7b6f6a', '#5d6b5d', '#8c6d6d', '#b0a590', '#606773'], turn: 0 },
  monaco: { cs: 250, st: 58, ground: [70, 70, 75], walk: '#cfc4b0', kerb: '#e6dfd0', walls: ['#e8c9a0', '#f0dcc0', '#d9a07a', '#e6b8a0', '#f3e6cf', '#d4b08c', '#c98f6a', '#efd7b8'], turn: .38 },
  corniche: { cs: 360, st: 76, ground: [64, 65, 70], walk: '#d6d0c2', kerb: '#eeeae0', walls: ['#eef1f4', '#d7dee6', '#c5d0db', '#f6f5f0', '#b3c3d3', '#e2e8ec'], turn: 0 },
};
function cityScape(v, style, water = () => false, placed = []) {
  const S = CITY[style], { cs, st } = S, th = ang[0] + S.turn, c = Math.cos(th), s = Math.sin(th), ox = P[0].x, oy = P[0].y;
  const toW = (u, w) => [ox + u * c - w * s, oy + u * s + w * c];
  const taken = (x, y) => placed.some(b => x > b[0] - 8 && x < b[0] + b[2] + 8 && y > b[1] - 8 && y < b[1] + b[3] + 8);
  const ok = (u, w) => { const [x, y] = toW(u, w); return surf(x, y) === 4 && !inStand(x, y) && !water(x, y) && !nearPit(x, y, 75) && !taken(x, y); };
  const clear = (u0, w0, lw, lh) => { for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) if (!ok(u0 + lw * a / 4, w0 + lh * b / 4)) return false; return true; };
  // The streets: every open pixel of ground (not the circuit, not water) becomes tarmac
  const bmc = mk(W, H), bmx = bmc.getContext('2d', { willReadFrequently: true }); bmx.lineCap = bmx.lineJoin = 'round'; // (a mask of the barriers, which stay as they are)
  segs(bmx, i => ro[i] * 2 + 18, '#fff'); bmx.lineWidth = PIT_W + 18; polyline(bmx, pit.path);
  const bm = bmx.getImageData(0, 0, W, H).data;
  const img = v.getImageData(0, 0, W, H), d = img.data, [gr, gg, gb] = S.ground;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y * W + x) * 4; if (md[k >> 2] < 215 || bm[k + 3] || water(x, y)) continue;
    const j = (Math.random() - .5) * 7; d[k] = gr + j; d[k + 1] = gg + j; d[k + 2] = gb + j;
  }
  v.putImageData(img, 0, 0);
  let u0 = Infinity, u1 = -Infinity, w0 = Infinity, w1 = -Infinity; // (the grid's extent, in its own turned coordinates)
  for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) { const u = (x - ox) * c + (y - oy) * s, w = -(x - ox) * s + (y - oy) * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  u0 = Math.floor(u0 / cs) * cs; w0 = Math.floor(w0 / cs) * cs;
  v.save(); v.translate(ox, oy); v.rotate(th); // (from here on, draw in grid coordinates)
  // Lane markings down the middle of every street, and zebra crossings at the junctions
  v.fillStyle = 'rgba(235,235,225,.5)';
  for (let g = u0; g <= u1; g += cs) for (let t = w0; t < w1; t += 34) if (ok(g, t) && ok(g, t + 16) && ok(g - st / 2 + 4, t + 8) && ok(g + st / 2 - 4, t + 8)) v.fillRect(g - 1, t, 2, 16);
  for (let g = w0; g <= w1; g += cs) for (let t = u0; t < u1; t += 34) if (ok(t, g) && ok(t + 16, g) && ok(t + 8, g - st / 2 + 4) && ok(t + 8, g + st / 2 - 4)) v.fillRect(t, g - 1, 16, 2);
  v.fillStyle = 'rgba(240,240,235,.6)';
  for (let gu = u0; gu <= u1; gu += cs) for (let gw = w0; gw <= w1; gw += cs) for (const [du, dw] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const cu = gu + du * (st / 2 + 9), cw = gw + dw * (st / 2 + 9); // (a crossing just beyond each corner of the junction)
    if (!ok(cu + dw * st / 2, cw + du * st / 2) || !ok(cu - dw * st / 2, cw - du * st / 2) || !ok(gu, gw)) continue;
    for (let k = -st / 2 + 6; k < st / 2 - 6; k += 7) du ? v.fillRect(cu - 6, cw + k, 12, 4) : v.fillRect(cu + k, cw - 6, 4, 12);
  }
  const roofDetail = (x, y, w, h) => { // plant and features on a flat roof
    const r = Math.random();
    if (style === 'corniche' && r < .5) { v.fillStyle = 'rgba(111,159,196,.85)'; for (let gx = x + 10; gx < x + w - 14; gx += 16) for (let gy = y + 10; gy < y + h - 12; gy += 14) v.fillRect(gx, gy, 12, 10); return; } // glass
    if (r < .12 && w > 110 && h > 110) { // a helipad
      const hx = x + w / 2, hy = y + h / 2; v.fillStyle = '#4a4d55'; v.beginPath(); v.arc(hx, hy, 30, 0, 7); v.fill();
      v.strokeStyle = '#f2c230'; v.lineWidth = 2; v.beginPath(); v.arc(hx, hy, 26, 0, 7); v.stroke();
      v.fillStyle = '#fff'; v.fillRect(hx - 9, hy - 11, 4, 22); v.fillRect(hx + 5, hy - 11, 4, 22); v.fillRect(hx - 5, hy - 2, 10, 4); return;
    }
    if (r < (style === 'monaco' ? .3 : .19) && w > 80 && h > 70) { // a garden (or, in Monte Carlo, a pool on a terrace)
      if (style === 'monaco') { v.fillStyle = '#f4f0e8'; v.fillRect(x + w * .2 - 3, y + h * .28 - 3, w * .6 + 6, h * .34 + 6); v.fillStyle = '#4fb8d8'; v.fillRect(x + w * .2, y + h * .28, w * .6, h * .34); v.fillStyle = 'rgba(255,255,255,.35)'; v.fillRect(x + w * .2 + 4, y + h * .28 + 4, w * .6 - 8, 2); }
      else { v.fillStyle = '#5c8f47'; v.fillRect(x + 10, y + 10, w - 20, h * .45); for (let k = 0; k < 3; k++) tree(v, x + rnd(22, w - 22), y + rnd(20, h * .45), rnd(6, 9), '#2f6a26', '#4a8a3a'); }
      return;
    }
    for (let k = 0, n = 2 + (Math.random() * 3 | 0); k < n; k++) { // air-conditioning plant with fans
      const ax = x + rnd(10, w - 32), ay = y + rnd(10, h - 26);
      v.fillStyle = 'rgba(0,0,0,.25)'; v.fillRect(ax + 3, ay + 3, 22, 16); v.fillStyle = '#c9ccd1'; v.fillRect(ax, ay, 22, 16);
      v.fillStyle = '#6d7178'; v.beginPath(); v.arc(ax + 6, ay + 8, 4.5, 0, 7); v.arc(ax + 16, ay + 8, 4.5, 0, 7); v.fill();
    }
    if (Math.random() < .5) { const tx = x + rnd(18, w - 18), ty = y + rnd(18, h - 18); v.fillStyle = 'rgba(0,0,0,.3)'; v.beginPath(); v.arc(tx + 5, ty + 5, 9, 0, 7); v.fill(); v.fillStyle = '#8a6a4a'; v.beginPath(); v.arc(tx, ty, 9, 0, 7); v.fill(); v.strokeStyle = 'rgba(0,0,0,.3)'; v.lineWidth = 1; v.beginPath(); v.arc(tx, ty, 6, 0, 7); v.stroke(); } // a water tank
  };
  const tiled = (x, y, w, h, col) => { // a terracotta hip roof: four sloping faces meeting at a ridge
    const sx = Math.min(w, h) * .22 + 10, ddx = sx * (Math.cos(th) + Math.sin(th)), ddy = sx * (Math.cos(th) - Math.sin(th));
    v.fillStyle = 'rgba(0,0,0,.3)'; v.beginPath(); hull([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x + ddx, y + ddy], [x + w + ddx, y + ddy], [x + w + ddx, y + h + ddy], [x + ddx, y + h + ddy]]).forEach(([px, py], k) => k ? v.lineTo(px, py) : v.moveTo(px, py)); v.fill();
    const r = Math.min(w, h) / 2, a = [x, y], b = [x + w, y], cc = [x + w, y + h], dd = [x, y + h], p = w > h ? [[x + r, y + r], [x + w - r, y + r]] : [[x + r, y + r], [x + r, y + h - r]];
    const face = (pts, f) => { v.fillStyle = shade(col, f); v.beginPath(); pts.forEach(([px, py], k) => k ? v.lineTo(px, py) : v.moveTo(px, py)); v.closePath(); v.fill(); };
    const [p1, p2] = p;
    if (w > h) { face([a, b, p2, p1], .12); face([b, cc, p2], -.05); face([cc, dd, p1, p2], -.2); face([dd, a, p1], .02); }
    else { face([a, b, p1], .12); face([b, cc, p2, p1], -.05); face([cc, dd, p2], -.2); face([dd, a, p1, p2], .02); }
    v.strokeStyle = 'rgba(0,0,0,.12)'; v.lineWidth = 1; for (let t = 4; t < Math.max(w, h); t += 5) { v.beginPath(); if (w > h) { v.moveTo(x, y + t); v.lineTo(x + w, y + t); } else { v.moveTo(x + t, y); v.lineTo(x + t, y + h); } v.stroke(); }
    v.strokeStyle = shade(col, .3); v.lineWidth = 1.5; v.beginPath(); v.moveTo(...p1); v.lineTo(...p2); v.stroke();
  };
  const building = (x, y, w, h) => {
    const col = S.walls[(Math.random() * S.walls.length) | 0];
    { const [cx, cy] = toW(x + w / 2, y + h / 2); roofs.push([cx, cy, w, h]); } // (for the city's lights at night)
    if (style === 'monaco' && Math.random() < .45) tiled(x, y, w, h, ['#c8643c', '#b85a36', '#d27a4a', '#a9532f'][(Math.random() * 4) | 0]);
    else if (style === 'neon') { // a dark glass tower with neon round the roof, and a glowing sign
      block(v, x, y, w, h, col, th);
      const nc = NEON[(Math.random() * NEON.length) | 0], [wx, wy] = toW(x + w / 2, y + h / 2);
      v.strokeStyle = `rgb(${nc})`; v.lineWidth = 2.2; v.strokeRect(x + 5, y + 5, w - 10, h - 10);
      if (w > 60 && Math.random() < .6) { const sw = w * rnd(.35, .6); v.fillStyle = `rgb(${nc})`; v.fillRect(x + (w - sw) / 2, y + h * .3, sw, 5); v.fillRect(x + (w - sw) / 2, y + h * .3 + 9, sw * .7, 3); } // (a sign)
      neonLights.push({ x: wx, y: wy, rgb: nc, r: Math.min(170, 60 + Math.max(w, h) * .6) });
    }
    else { block(v, x, y, w, h, col, th); roofDetail(x, y, w, h); }
  };
  const lot = (x, y, w, h) => { // a lot: one building, or split in two if it's big
    if (w > 150 && Math.random() < .6) { const k = w * rnd(.4, .6); lot(x, y, k - 5, h); lot(x + k + 5, y, w - k - 5, h); return; }
    if (h > 150 && Math.random() < .6) { const k = h * rnd(.4, .6); lot(x, y, w, k - 5); lot(x, y + k + 5, w, h - k - 5); return; }
    building(x, y, w, h);
  };
  const pavement = (x, y, w, h) => { v.fillStyle = S.kerb; v.fillRect(x - 2, y - 2, w + 4, h + 4); v.fillStyle = S.walk; v.fillRect(x, y, w, h); };
  const streetTrees = (x, y, w, h) => {
    for (let t = 16; t < w - 10; t += 44) for (const yy of [y + 7, y + h - 7]) style === 'city' ? tree(v, x + t, yy, 7, '#2a5a22', '#3f7a33') : palm(v, x + t, yy, .7);
    for (let t = 38; t < h - 30; t += 44) for (const xx of [x + 7, x + w - 7]) style === 'city' ? tree(v, xx, y + t, 7, '#2a5a22', '#3f7a33') : palm(v, xx, y + t, .7);
  };
  for (let gu = u0; gu < u1; gu += cs) for (let gw = w0; gw < w1; gw += cs) {
    const bx = gu + st / 2, by = gw + st / 2, bs = cs - st, r = Math.random();
    if (clear(bx - 4, by - 4, bs + 8, bs + 8)) { // a whole block
      pavement(bx, by, bs, bs);
      const ix = bx + 14, iy = by + 14, is = bs - 28;
      if (r < .1) { // a park: lawns, crossing paths, a fountain, trees
        v.fillStyle = '#5f9a45'; v.fillRect(ix, iy, is, is);
        v.fillStyle = '#d9cfb4'; v.fillRect(ix + is / 2 - 5, iy, 10, is); v.fillRect(ix, iy + is / 2 - 5, is, 10);
        v.beginPath(); v.arc(ix + is / 2, iy + is / 2, 24, 0, 7); v.fill(); v.fillStyle = '#6fb7d8'; v.beginPath(); v.arc(ix + is / 2, iy + is / 2, 15, 0, 7); v.fill();
        for (let k = 0; k < 14; k++) { const tx = ix + rnd(14, is - 14), ty = iy + rnd(14, is - 14); if (Math.abs(tx - ix - is / 2) > 20 && Math.abs(ty - iy - is / 2) > 20) tree(v, tx, ty, rnd(10, 18), '#2a5a22', '#3f7a33'); }
      } else if (r < .2) { // a car park: bays and parked cars
        v.fillStyle = '#4a4b51'; v.fillRect(ix, iy, is, is);
        v.strokeStyle = 'rgba(255,255,255,.55)'; v.lineWidth = 1.2;
        for (let row = iy + 10; row + 36 < iy + is; row += 76) for (let t = ix + 8; t + 20 < ix + is - 8; t += 22) {
          for (const [ry, dir] of [[row, 1], [row + 36, -1]]) {
            v.beginPath(); v.moveTo(t, ry); v.lineTo(t, ry + 32); v.stroke();
            if (Math.random() < .65) { v.fillStyle = ['#c33', '#2b6fe0', '#eee', '#222', '#9aa', '#e8a020', '#2fa05a'][(Math.random() * 7) | 0]; v.beginPath(); v.roundRect(t + 4, ry + 3, 14, 26, 4); v.fill(); v.fillStyle = 'rgba(20,30,40,.8)'; v.fillRect(t + 5.5, ry + (dir > 0 ? 18 : 7), 11, 5); }
          }
        }
      } else lot(ix, iy, is, is);
      streetTrees(bx, by, bs, bs);
    } else { // cut by the circuit: build on whichever ninths are free (pavements first, so neighbouring lots join up)
      const ls = bs / 3, free9 = [];
      for (let qx = 0; qx < 3; qx++) for (let qy = 0; qy < 3; qy++) { const lx = bx + qx * ls, ly = by + qy * ls; if (clear(lx - 3, ly - 3, ls + 6, ls + 6)) free9.push([lx, ly]); }
      for (const [lx, ly] of free9) pavement(lx, ly, ls, ls);
      for (const [lx, ly] of free9) Math.random() < .12 ? (v.fillStyle = '#5f9a45', v.fillRect(lx + 8, ly + 8, ls - 16, ls - 16), tree(v, lx + ls / 2, ly + ls / 2, 14, '#2a5a22', '#3f7a33')) : building(lx + 9, ly + 9, ls - 18, ls - 18);
    }
  }
  v.restore();
  const [ax, ay] = toW(u0, w0); placed.push([Math.min(ax, 0), Math.min(ay, 0), W * 2, H * 2]); // (nothing else goes in the city now)
}
function palm(v, x, y, s = 1) { // a palm from above: fronds round a trunk, with a shadow
  spots.push(x, y, 16 * s);
  v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.arc(x + 6 * s, y + 6 * s, 13 * s, 0, 7); v.fill();
  v.fillStyle = '#3f8a3a';
  for (let k = 0; k < 7; k++) { v.beginPath(); v.ellipse(x + Math.cos(k * .9) * 9 * s, y + Math.sin(k * .9) * 9 * s, 10 * s, 3.5 * s, k * .9, 0, 7); v.fill(); }
  v.fillStyle = '#7a5a30'; v.beginPath(); v.arc(x, y, 3.5 * s, 0, 7); v.fill();
}
// ---- Bahrain (the new look): sand, beige paved run-off with the name painted on it, the blue mosaic in the infield,
// the old outer circuit and the endurance loop as disused roads, rows of planted trees, the Sakhir tower and the paddock.
// Map features are given in the reference map's own pixels (BH_K game px each), like the waypoints were traced from.
const BH_K = 347 / 356 / .5;
function openMask() { // pixels of open ground: off the circuit, and clear of the barriers and the pit lane
  const c = mk(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = g.lineJoin = 'round';
  segs(g, i => ro[i] * 2 + 18, '#fff'); g.lineWidth = PIT_W + 18; polyline(g, pit.path);
  const b = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = md[i] >= 215 && !b[i * 4 + 3] ? 1 : 0;
  return m;
}
function paintWhere(v, ok, draw) { // draw on a scratch layer, then copy it across only where ok(pixel index) says so
  const c = mk(W, H), g = c.getContext('2d'); draw(g);
  const src = g.getImageData(0, 0, W, H).data, img = v.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < W * H; i++) { const a = src[i * 4 + 3] / 255; if (!a || !ok(i)) continue; const k = i * 4; d[k] += (src[k] - d[k]) * a; d[k + 1] += (src[k + 1] - d[k + 1]) * a; d[k + 2] += (src[k + 2] - d[k + 2]) * a; }
  v.putImageData(img, 0, 0);
}
function bahrainScenery(v) {
  const [sx, sy] = T.shift, X = x => x * BH_K + sx, Y = y => y * BH_K + sy, open = openMask();
  const pts = s => (s.match(/.{4}/g) || []).map(t => [X(parseInt(t.slice(0, 2), 36) * 4), Y(parseInt(t.slice(2), 36) * 4)]);
  // the old outer circuit and endurance loop (light) and the road across the infield (dark), as tarmac beyond the barriers
  paintWhere(v, i => open[i], g => {
    for (const [s, col, w] of [[T.roads[0], '#6a6660', 13], [T.roads[1], '#4a494c', 16]]) { // (each point joined to its neighbours, so the roads come out as smooth bands)
      const q = pts(s), step = 4 * BH_K, grid = new Map(), key = (x, y) => Math.round(x / step) + ',' + Math.round(y / step);
      q.forEach(p => grid.set(key(...p), p)); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath();
      for (const [x, y] of q) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const o = grid.get(key(x + dx * step, y + dy * step)); if (o) { g.moveTo(x, y); g.lineTo(o[0], o[1]); } }
      g.stroke();
    }
  });
  // the blue mosaic: a field of triangles in teal and blue in the infield
  const tri = T.mosaic.map(([x, y]) => [X(x), Y(y)]), inTri = (x, y) => { let s = 0; for (let k = 0; k < 3; k++) { const [ax, ay] = tri[k], [bx, by] = tri[(k + 1) % 3]; s += Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax)); } return Math.abs(s) === 3; };
  const BLUES = ['#1f8fb3', '#27a3c4', '#4cc0d8', '#1b6f9e', '#6fd3e0', '#2e86c8', '#15628c'];
  paintWhere(v, i => open[i], g => {
    const S = 34, xs = tri.map(p => p[0]), ys = tri.map(p => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y += S) for (let x = Math.min(...xs); x < Math.max(...xs); x += S) for (const up of [0, 1]) {
      const p = up ? [[x, y], [x + S, y], [x, y + S]] : [[x + S, y], [x + S, y + S], [x, y + S]];
      if (!p.every(([px, py]) => inTri(px, py))) continue;
      g.fillStyle = BLUES[(Math.random() * BLUES.length) | 0]; g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p[1]); g.lineTo(...p[2]); g.closePath(); g.fill();
    }
  });
  // paint on the run-off: "Bahrain" in big red script, with orange and gold sweeps, round the outside of the big corners
  const runs = cornerRuns().filter(r => r.len > 6), paintAt = T.painted.map(k => runs[k]).filter(Boolean);
  paintWhere(v, i => md[i] >= 90 && md[i] < 150, g => {
    paintAt.forEach((r, n) => {
      const i = (r.a + (r.len >> 1)) % N, sd = -r.s, p = offset({ x: P[i].x, y: P[i].y, a: ang[i] }, sd * (TW / 2 + (ro[i] - TW / 2) * .55));
      g.save(); g.translate(p.x, p.y); g.rotate(ang[i] + (sd > 0 ? 0 : Math.PI));
      for (const [col, o, w] of [['#f29a1d', 24, 16], ['#f5c52e', 44, 9], ['#d42a2a', -26, 10]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-190, o); g.bezierCurveTo(-60, o - 30, 60, o + 30, 190, o); g.stroke(); }
      if (n === 0) { g.font = 'italic bold 64px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#d42a2a'; g.fillText('Bahrain', 0, 8); }
      g.restore();
    });
  });
  // rows of planted trees across the open ground (the infield is laid out in lines)
  const snap = v.getImageData(0, 0, W, H).data;
  for (let y = 30; y < H; y += 58) for (let x = 30 + ((y / 58) & 1) * 29; x < W; x += 58) {
    if (Math.random() < .45) continue;
    const tx = x + rnd(-4, 4), ty = y + rnd(-4, 4), k = (ty | 0) * W + (tx | 0);
    if (!open[k] || !allOut([[tx - 14, ty], [tx + 14, ty], [tx, ty - 14], [tx, ty + 14]]) || nearPit(tx, ty, 150) || inTri(tx, ty)) continue;
    if (Math.abs(snap[k * 4] - snap[k * 4 + 2]) < 20) continue; // (not on the old roads, which are grey)
    tree(v, tx, ty, rnd(6, 10), '#5a6f33', '#7f9748');
  }
  // the paddock behind the garages: rows of white hospitality tents, and the Sakhir tower at the far end
  const s = pit.side, tent = (c, w, h) => { v.save(); v.translate(c.x, c.y); v.rotate(c.a);
    v.fillStyle = 'rgba(0,0,0,.25)'; sweptShadow(v, -w / 2, -h / 2, w, h, ...shOff(6, c.a));
    v.fillStyle = '#f5f5f2'; v.fillRect(-w / 2, -h / 2, w, h); v.fillStyle = '#dcdcd6'; for (let t = -w / 2 + 10; t < w / 2; t += 20) v.fillRect(t, -h / 2, 1.5, h);
    v.fillStyle = 'rgba(0,0,0,.06)'; v.fillRect(-w / 2, 0, w, h / 2); v.restore(); };
  for (let d = pit.inIdx * PIT_STEP + 40; d < pit.len - 200; d += 130) for (const [o, w, h] of [[PIT_OFF + PIT_W / 2 + 120, 110, 60], [PIT_OFF + PIT_W / 2 + 200, 110, 60]]) {
    const c = offset(along(pit.entry, d), s * o); if (allOut([[c.x, c.y]]) && open[(c.y | 0) * W + (c.x | 0)]) tent(c, w, h);
  }
  const tw = offset(along(pit.entry, pit.len - 150), s * (PIT_OFF + PIT_W / 2 + 170));
  if (open[(tw.y | 0) * W + (tw.x | 0)]) { // the tower: a white drum banded in dark glass, seen from above
    v.fillStyle = 'rgba(0,0,0,.3)'; v.beginPath(); v.ellipse(tw.x + shOff(42)[0], tw.y + shOff(42)[1], 52, 50, 0, 0, 7); v.fill();
    for (const [r, c] of [[50, '#e9eaec'], [44, '#2b2e34'], [37, '#dfe1e4'], [31, '#3a3e45'], [24, '#c9ccd1'], [12, '#9aa0a8']]) { v.fillStyle = c; v.beginPath(); v.arc(tw.x, tw.y, r, 0, 7); v.fill(); }
    v.fillStyle = 'rgba(255,255,255,.25)'; v.beginPath(); v.arc(tw.x - 14, tw.y - 14, 16, 0, 7); v.fill();
  }
}
function scenery(v) {
  const inLagoon = T.lagoon ? paintLagoon(v) : () => 9;
  const n = W * H / 4000;
  const sl = seasonLook();
  if (sl != null && ['trees', 'hoops', 'suzuka', 'vineyard'].includes(T.scenery)) { // the time of year on the ground: petals, dry patches, fallen leaves
    const cols = [['#f4c6d6', '#fbe8ef', '#f1e28a'], ['#b9ad6a', '#a89c5a', '#c2b57a'], AUTUMN_LEAVES, ['#6b5236', '#7a5e3c', '#5a4632']][sl], k = [1, .8, 3, 1.4][sl];
    for (let i = 0; i < n * k; i++) { const x = Math.random() * W, y = Math.random() * H; if (surf(x, y) === 4 && inLagoon(x, y) > 1.25) { v.fillStyle = cols[(Math.random() * cols.length) | 0]; v.fillRect(x, y, sl === 1 ? 6 : 3, sl === 1 ? 4 : 3); } }
  }
  if (T.scenery === 'trees') {
    for (let i = 0; i < n; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = rnd(12, 28);
      if (!allOut([[x, y], [x + 40, y], [x - 40, y], [x, y + 40], [x, y - 40]]) || nearPit(x, y, 130)) continue;
      tree(v, x, y, r, '#1b4416', '#2f6a26');
    }
  } else if (T.scenery === 'city' && !opts.classic) cityScape(v, 'city');
  else if (T.scenery === 'neon' && !opts.classic) { neonLights = []; cityScape(v, 'neon', (x, y) => inLagoon(x, y) < 1.3, []); }
  else if (T.scenery === 'city' || T.scenery === 'neon') {
    const roofs = ['#8a8f99', '#9b8c7a', '#6f7d8c', '#a0a4a8', '#7b6f6a', '#5d6b5d', '#8c6d6d'], placed = [];
    for (let i = 0; i < n * 2; i++) {
      const w = rnd(60, 220), h = rnd(60, 220), x = Math.random() * W, y = Math.random() * H, g = 25;
      if (!allOut([[x - g, y - g], [x + w + g, y - g], [x - g, y + h + g], [x + w + g, y + h + g], [x + w / 2, y + h / 2],
                   [x + w / 2, y - g], [x + w / 2, y + h + g], [x - g, y + h / 2], [x + w + g, y + h / 2]])) continue;
      if (nearPit(x + w / 2, y + h / 2, 100 + Math.hypot(w, h) / 2)) continue;
      if (placed.some(b => x < b[0] + b[2] + 12 && x + w + 12 > b[0] && y < b[1] + b[3] + 12 && y + h + 12 > b[1])) continue;
      placed.push([x, y, w, h]);
      block(v, x, y, w, h, roofs[(Math.random() * roofs.length) | 0]);
      v.fillStyle = 'rgba(255,255,255,.18)';
      for (let k = 0; k < 3; k++) v.fillRect(x + rnd(10, w - 30), y + rnd(10, h - 30), 16, 12); // rooftop AC units
    }
  } else if (T.scenery === 'autumn') {
    const leaves = ['#d2691e', '#e8a33c', '#b8401f', '#c9a227', '#8b3a1a', '#e07b28'];
    for (let i = 0, nl = [0, 0, 4, 1.5][seasonLook() ?? 2] * n; i < nl; i++) { // fallen leaves on the forest floor (in autumn and winter)
      const x = Math.random() * W, y = Math.random() * H;
      if (surf(x, y) === 4 && inLagoon(x, y) > 1.25) { v.fillStyle = leaves[(Math.random() * 6) | 0]; v.fillRect(x, y, 3, 3); }
    }
    for (let i = 0; i < n * 1.2; i++) { // autumn trees, with the odd dark pine
      const x = Math.random() * W, y = Math.random() * H, r = rnd(12, 26);
      if (inLagoon(x, y) < 1.35 || !allOut([[x, y], [x + 36, y], [x - 36, y], [x, y + 36], [x, y - 36]]) || nearPit(x, y, 130)) continue;
      const pine = Math.random() < .2, col = pine ? '#24421f' : leaves[(Math.random() * 6) | 0];
      tree(v, x, y, r, col, opts.classic ? 'rgba(255,255,255,.15)' : shade(col, .22));
    }
  } else if (T.scenery === 'coast') {
    for (let i = 0; i < n * .7; i++) { // palms and olive trees on dry ground
      const x = Math.random() * W, y = Math.random() * H;
      if (inLagoon(x, y) < 1.35 || !allOut([[x, y], [x + 30, y], [x - 30, y], [x, y + 30], [x, y - 30]]) || nearPit(x, y, 130)) continue;
      if (Math.random() < .6) { // palm from above: a star of fronds
        spots.push(x, y, 18);
        { const [ox, oy] = shOff(6); v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.arc(x + ox, y + oy, 14, 0, 7); v.fill(); }
        v.fillStyle = '#3f8a3a';
        for (let k = 0; k < 7; k++) { v.beginPath(); v.ellipse(x + Math.cos(k * .9) * 9, y + Math.sin(k * .9) * 9, 10, 3.5, k * .9, 0, 7); v.fill(); }
        v.fillStyle = '#7a5a30'; v.beginPath(); v.arc(x, y, 3.5, 0, 7); v.fill();
      } else { // olive tree
        tree(v, x, y, rnd(9, 16), '#6f7f55', '#8a9a6c'); // (an olive tree)
      }
    }
  } else if (T.scenery === 'vineyard') {
    const plots = [], roofs = ['#b5553a', '#c4673f', '#a44a33', '#c97b4c'];
    const house = (x, y, a, w, h, col) => { // terracotta roof with a ridge, seen from above
      v.save(); v.translate(x, y); v.rotate(a);
      v.fillStyle = 'rgba(0,0,0,.3)'; sweptShadow(v, -w / 2, -h / 2, w, h, ...shOff(8, a));
      v.fillStyle = col; v.fillRect(-w / 2, -h / 2, w, h);
      v.fillStyle = 'rgba(0,0,0,.18)'; v.fillRect(-w / 2, 0, w, h / 2);
      if (!opts.classic) { // (the new look: rows of tiles, and the lit slope a touch brighter)
        v.fillStyle = 'rgba(255,255,255,.1)'; v.fillRect(-w / 2, -h / 2, w, h / 2);
        v.fillStyle = 'rgba(0,0,0,.14)'; for (let t = -h / 2 + 4; t < h / 2; t += 5) v.fillRect(-w / 2, t, w, 1);
      }
      v.fillStyle = '#8a3a26'; v.fillRect(-w / 2, -2, w, 4);
      v.restore();
    };
    for (let i = 0; i < N; i += 3) if (street[i] && !pit.set.has(i)) for (const s of [-1, 1]) { // the village lines its walled street
      const w = rnd(50, 80), d = ro[i] + 12 + 30, x = P[i].x - Math.sin(ang[i]) * s * d, y = P[i].y + Math.cos(ang[i]) * s * d;
      if (allOut([[x, y], [x + 30, y], [x - 30, y], [x, y + 30], [x, y - 30]]) && !plots.some(p => Math.hypot(p[0] - x, p[1] - y) < 45)) {
        plots.push([x, y, 40]); house(x, y, ang[i], w, 50, roofs[(Math.random() * 4) | 0]);
      }
    }
    for (let i = 0; i < n * .6; i++) { // vineyard plots: rows of vines on ploughed soil, each at its own slant
      const w = rnd(180, 360), h = rnd(130, 260), a = rnd(-.5, .5), x = Math.random() * W, y = Math.random() * H;
      const c = Math.cos(a), s = Math.sin(a), pt = (u, t) => [x + u * c - t * s, y + u * s + t * c], g = 30;
      const test = []; for (let u = -g; u <= w + g; u += (w + 2 * g) / 4) for (let t = -g; t <= h + g; t += (h + 2 * g) / 4) test.push(pt(u, t));
      const [mx, my] = pt(w / 2, h / 2), r = Math.hypot(w, h) / 2;
      if (!allOut(test) || nearPit(mx, my, 100 + r) || plots.some(p => Math.hypot(p[0] - mx, p[1] - my) < p[2] + r + 20)) continue;
      plots.push([mx, my, r]);
      v.save(); v.translate(x, y); v.rotate(a);
      v.fillStyle = '#7c5e3c'; v.fillRect(0, 0, w, h); const vs = shOff(2.5, a), vc = vineCols(); // (the vines through the year)
      for (let t = 8; t < h - 4; t += 15) for (let u = 6; u < w - 4; u += 8) {
        v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.arc(u + vs[0], t + vs[1], 4.5, 0, 7); v.fill();
        v.fillStyle = Math.random() < .12 ? vc[0] : vc[1]; v.beginPath(); v.arc(u, t, 4.5, 0, 7); v.fill();
      }
      v.restore();
    }
    for (let i = 0, b = 0; i < 400 && b < 12; i++) { // farmhouses out among the vines
      const x = Math.random() * W, y = Math.random() * H;
      if (!allOut([[x, y], [x + 80, y], [x - 80, y], [x, y + 80], [x, y - 80]]) || nearPit(x, y, 160) ||
          plots.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + 70)) continue;
      b++; plots.push([x, y, 70]); house(x, y, rnd(0, 3), rnd(60, 110), rnd(45, 70), roofs[b % 4]);
    }
    for (let i = 0; i < n * .9; i++) { // tall cypresses (dark, narrow) and round olive trees
      const x = Math.random() * W, y = Math.random() * H;
      if (!allOut([[x, y], [x + 30, y], [x - 30, y], [x, y + 30], [x, y - 30]]) || nearPit(x, y, 130) ||
          plots.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + 12)) continue;
      if (Math.random() < .55) {
        { const [ox, oy] = shOff(8); v.fillStyle = 'rgba(0,0,0,.3)'; v.beginPath(); v.ellipse(x + ox, y + oy, 7 + 7 * SUNB.len, 6, Math.atan2(SUNB.y, SUNB.x), 0, 7); v.fill(); } // long shadow
        v.fillStyle = '#1f3d1c'; v.beginPath(); v.arc(x, y, 7, 0, 7); v.fill();
        v.fillStyle = '#2f5a28'; v.beginPath(); v.arc(x - 2, y - 2, 3.5, 0, 7); v.fill();
      } else {
        tree(v, x, y, rnd(9, 15), '#6f7f55', '#8a9a6c'); // (an olive tree)
      }
    }
  } else if (T.scenery === 'hoops') {
    const placed = [], free = (x, y, w, h, g) => { // clear of the track, the pits and anything already placed
      const pts = []; for (let u = -g; u <= w + g; u += (w + 2 * g) / 3) for (let t = -g; t <= h + g; t += (h + 2 * g) / 3) pts.push([x + u, y + t]);
      return allOut(pts) && !nearPit(x + w / 2, y + h / 2, 80 + Math.hypot(w, h) / 2) &&
             !placed.some(b => x < b[0] + b[2] + 30 && x + w + 30 > b[0] && y < b[1] + b[3] + 30 && y + h + 30 > b[1]);
    };
    const courts = [['#d9722e', '#2d5fa8'], ['#2d5fa8', '#d9722e'], ['#3a9a5b', '#e8e0c8'], ['#8a3fbf', '#f2c230']];
    for (let i = 0, b = 0; i < 3000 && b < 14; i++) { // outdoor basketball courts: markings, hoops, and "67" on some
      const vert = Math.random() < .5, w = vert ? 110 : 200, h = vert ? 200 : 110, x = rnd(0, W - w), y = rnd(0, H - h);
      if (!free(x, y, w, h, 20)) continue;
      placed.push([x, y, w, h]); const [floor, key] = courts[b++ % 4];
      v.save(); v.translate(x + w / 2, y + h / 2); if (vert) v.rotate(Math.PI / 2);
      v.fillStyle = 'rgba(0,0,0,.25)'; v.fillRect(-94, -49, 200, 110);
      v.fillStyle = floor; v.fillRect(-100, -55, 200, 110);
      v.fillStyle = key; v.fillRect(-92, -14, 36, 28); v.fillRect(56, -14, 36, 28);     // the keys
      v.strokeStyle = '#fff'; v.lineWidth = 2; v.strokeRect(-92, -47, 184, 94);
      v.beginPath(); v.moveTo(0, -47); v.lineTo(0, 47); v.stroke();
      v.beginPath(); v.arc(0, 0, 15, 0, 7); v.stroke();
      v.beginPath(); v.arc(-92, 0, 40, -1.3, 1.3); v.stroke(); v.beginPath(); v.arc(92, 0, 40, Math.PI - 1.3, Math.PI + 1.3); v.stroke(); // 3-pt lines
      v.strokeRect(-92, -14, 36, 28); v.strokeRect(56, -14, 36, 28);
      for (const s of [-1, 1]) { // backboards and rims
        v.fillStyle = '#fff'; v.fillRect(s * 88 - 1.5, -9, 3, 18);
        v.strokeStyle = '#ff6a00'; v.lineWidth = 2; v.beginPath(); v.arc(s * 82, 0, 5, 0, 7); v.stroke();
      }
      if (b % 2) { v.rotate(vert ? -Math.PI / 2 : 0); v.font = 'bold 18px system-ui'; v.textAlign = 'center'; v.fillStyle = '#fff'; v.fillText('67', 0, 6); }
      v.restore();
    }
    for (let i = 0; i < n; i++) { // park trees, kept off the courts
      const x = Math.random() * W, y = Math.random() * H, r = rnd(12, 26);
      if (!allOut([[x, y], [x + 36, y], [x - 36, y], [x, y + 36], [x, y - 36]]) || nearPit(x, y, 130) ||
          placed.some(b => x > b[0] - 30 && x < b[0] + b[2] + 30 && y > b[1] - 30 && y < b[1] + b[3] + 30)) continue;
      tree(v, x, y, r, '#23561d', '#34752b');
    }
  } else if (T.scenery === 'suzuka') { // Japanese parkland: pines, maples and cherry blossom round a little funfair
    const [sx, sy] = T.shift, [wx, wy, wr] = T.wheel, X = wx + sx, Y = wy + sy;
    const inFair = (x, y) => x > X - wr - 80 && x < X + wr + 230 && y > Y - 90 && y < Y + 200; // (the wheel, and room for its shadow)
    v.fillStyle = '#b8b0a0'; v.beginPath(); v.roundRect(X - wr - 50, Y - 70, wr * 2 + 240, 250, 30); v.fill(); // the fairground's paving
    v.fillStyle = 'rgba(255,255,255,.08)'; for (let k = 0; k < 90; k++) v.fillRect(X - wr - 40 + Math.random() * (wr * 2 + 220), Y - 60 + Math.random() * 230, 6, 6);
    const cx = X - wr + 20, cy = Y + 138, seg = ['#e63946', '#f1faee', '#457b9d', '#e9c46a']; // a carousel: a striped round roof
    v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.arc(cx + 5, cy + 5, 32, 0, 7); v.fill();
    for (let k = 0; k < 12; k++) { v.fillStyle = seg[k % 4]; v.beginPath(); v.moveTo(cx, cy); v.arc(cx, cy, 32, k * Math.PI / 6, (k + 1) * Math.PI / 6); v.fill(); }
    v.fillStyle = '#ffd84a'; v.beginPath(); v.arc(cx, cy, 6, 0, 7); v.fill();
    for (let k = 0; k < 5; k++) { // food stalls with striped awnings
      const sx0 = X - wr + 90 + k * 62, sy0 = Y + 128;
      v.fillStyle = 'rgba(0,0,0,.25)'; v.fillRect(sx0 + 4, sy0 + 4, 40, 26);
      for (let j = 0; j < 5; j++) { v.fillStyle = j % 2 ? '#fff' : ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#8338ec'][k]; v.fillRect(sx0 + j * 8, sy0, 8, 26); }
    }
    const trees = [['#1f4a2a', '#2c6038'], ['#1f4a2a', '#2c6038'], ['#b8412c', '#d9602e'], ['#f2a7c3', '#fbd0df'], ['#e88fb2', '#f6bdd1'], ['#2f6a26', '#3e8132']];
    for (let i = 0; i < n * 1.1; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = rnd(11, 24), [c0, c1] = trees[(Math.random() * trees.length) | 0];
      if (inFair(x, y) || !allOut([[x, y], [x + 34, y], [x - 34, y], [x, y + 34], [x, y - 34]]) || nearPit(x, y, 130)) continue;
      tree(v, x, y, r, c0, c1);
    }
  } else if (T.scenery === 'monaco' || T.scenery === 'corniche') {
    // Open sea on every off-track pixel beyond the sea line (Monte Carlo: east and south of T.sea; the Corniche:
    // north of T.seaN), with a stone quay along its edge
    const [sx, sy] = T.shift, mon = T.scenery === 'monaco';
    const seaX = mon ? T.sea[0] + sx : 0, seaY = mon ? T.sea[1] + sy : T.seaN + sy;
    const seaE = mon ? (x, y) => Math.max(x - seaX, y - seaY) : (x, y) => seaY - y; // > 0 = sea, -24..0 = quay
    const img = v.getImageData(0, 0, W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = mon ? Math.max(0, seaX - 24 - (y > seaY - 24 ? W : 0)) : y < seaY + 24 ? 0 : W; x < W; x++) {
      const e = seaE(x, y);
      if (e < -24 || surf(x, y) !== 4) continue;
      const k = (y * W + x) * 4, j = Math.random() * 12;
      if (e > 0) { if (opts.classic) { d[k] = 28 + j; d[k + 1] = 96 + j; d[k + 2] = 150 + j * 1.5; } else { const t = Math.min(1, e / 180), fo = e < 7 ? (1 - e / 7) * .7 : 0, r0 = 64 - 44 * t + j, g0 = 152 - 72 * t + j, b0 = 176 - 44 * t + j * 1.5; d[k] = r0 + (240 - r0) * fo; d[k + 1] = g0 + (248 - g0) * fo; d[k + 2] = b0 + (250 - b0) * fo; } } // (the new look: shallows, deep water and foam)
      else { d[k] = 170 + j; d[k + 1] = 166 + j; d[k + 2] = 156 + j; }
    }
    v.putImageData(img, 0, 0);
    const water = (x, y) => inLagoon(x, y) < 1.25 || seaE(x, y) > -40;
    v.strokeStyle = 'rgba(255,255,255,.3)'; v.lineWidth = 2; // swell on the open sea
    for (let i = 0; i < 400; i++) {
      const x = rnd(0, W), y = rnd(0, H);
      if (seaE(x, y) > 20 && surf(x, y) === 4) { v.beginPath(); v.moveTo(x, y); v.quadraticCurveTo(x + 10, y - 5, x + 20, y); v.stroke(); }
    }
    const yacht = (x, y, a, L) => { // white hull with a pointed bow, teak deck and a cabin
      v.save(); v.translate(x, y); v.rotate(a);
      const hull = () => { v.beginPath(); v.moveTo(-L / 2, -L / 7); v.lineTo(L * .25, -L / 7); v.quadraticCurveTo(L / 2, 0, L * .25, L / 7); v.lineTo(-L / 2, L / 7); v.closePath(); };
      v.translate(5, 5); v.fillStyle = 'rgba(0,0,0,.25)'; hull(); v.fill(); v.translate(-5, -5);
      v.fillStyle = '#fafafa'; hull(); v.fill();
      v.fillStyle = '#b98b5a'; v.fillRect(-L * .44, -L / 11, L * .6, L * .18);
      v.fillStyle = '#eef3f6'; v.fillRect(-L * .3, -L / 13, L * .32, L * .15);
      v.fillStyle = '#35546e'; v.fillRect(-L * .02, -L / 13, L * .05, L * .15); // windscreen
      v.restore();
    };
    for (let i = 0, b = 0; i < 600 && b < 26; i++) { // superyachts moored in the harbour, more at anchor offshore
      const inHarbour = i % 2, x = rnd(0, W), y = rnd(0, H), L = rnd(50, 110);
      if (inHarbour ? inLagoon(x, y) > .7 : seaE(x, y) < 70) continue;
      if (!allOut([[x, y], [x + L * .6, y], [x - L * .6, y], [x, y + 20], [x, y - 20]])) continue;
      b++; yacht(x, y, inHarbour ? (Math.random() < .5 ? 0 : Math.PI) + rnd(-.15, .15) : rnd(0, 7), L);
    }
    const placed = [];
    const free = (x, y, w, h, g) => { // on dry land, clear of the track and of anything already built
      const pts = [];
      for (let u = -g; u <= w + g; u += (w + 2 * g) / 3) for (let t = -g; t <= h + g; t += (h + 2 * g) / 3) pts.push([x + u, y + t]);
      return allOut(pts) && !pts.some(([px, py]) => water(px, py)) && !nearPit(x + w / 2, y + h / 2, 90 + Math.hypot(w, h) / 2) &&
             !placed.some(b => x < b[0] + b[2] + 10 && x + w + 10 > b[0] && y < b[1] + b[3] + 10 && y + h + 10 > b[1]);
    };
    // The Casino: on the inside of Casino Square, with its gardens in front
    const ci = P.findIndex(p => p.wp === 8), cw = 240, ch = 130;
    if (mon) for (let o = ro[ci] + 40; o < ro[ci] + 260; o += 20) {
      const c = offset({ x: P[ci].x, y: P[ci].y, a: ang[ci] }, pit.side * (o + ch / 2 + 70));
      if (!free(c.x - cw / 2, c.y - ch / 2 - 70, cw, ch + 140, 10)) continue;
      placed.push([c.x - cw / 2, c.y - ch / 2 - 70, cw, ch + 140]);
      v.fillStyle = '#5f9a45'; v.fillRect(c.x - cw / 2, c.y - ch / 2 - 70, cw, 62);                 // gardens
      v.fillStyle = '#e9e4d4'; v.beginPath(); v.arc(c.x, c.y - ch / 2 - 39, 18, 0, 7); v.fill();       // fountain
      v.fillStyle = '#6fb7d8'; v.beginPath(); v.arc(c.x, c.y - ch / 2 - 39, 12, 0, 7); v.fill();
      v.fillStyle = 'rgba(0,0,0,.35)'; v.fillRect(c.x - cw / 2 + 10, c.y - ch / 2 + 10, cw, ch);
      v.fillStyle = '#efe3c4'; v.fillRect(c.x - cw / 2, c.y - ch / 2, cw, ch);                      // the building
      v.strokeStyle = '#c9b88e'; v.lineWidth = 4; v.strokeRect(c.x - cw / 2 + 6, c.y - ch / 2 + 6, cw - 12, ch - 12);
      for (const dx of [-cw / 2 + 28, cw / 2 - 28]) {                                            // green copper towers
        v.fillStyle = '#6f9f8c'; v.beginPath(); v.arc(c.x + dx, c.y - ch / 2 + 26, 20, 0, 7); v.fill();
        v.fillStyle = '#8fc0ab'; v.beginPath(); v.arc(c.x + dx - 5, c.y - ch / 2 + 21, 8, 0, 7); v.fill();
      }
      v.fillStyle = '#b8a26a'; v.beginPath(); v.arc(c.x, c.y + 5, 26, 0, 7); v.fill();          // central dome
      v.fillStyle = '#d8c48c'; v.beginPath(); v.arc(c.x - 7, c.y - 2, 11, 0, 7); v.fill();
      break;
    }
    if (!mon) { // the Corniche: a round plaza with a giant flagpole (and its long shadow)
      for (let i = 0; i < 400; i++) {
        const x = rnd(0, W - 160), y = rnd(0, H - 160);
        if (!free(x, y, 160, 160, 10)) continue;
        placed.push([x, y, 160, 160]); const cx = x + 80, cy = y + 80;
        v.fillStyle = '#d9d2c3'; v.beginPath(); v.arc(cx, cy, 78, 0, 7); v.fill();
        v.fillStyle = '#6aa65a'; v.beginPath(); v.arc(cx, cy, 58, 0, 7); v.fill();
        v.strokeStyle = 'rgba(0,0,0,.3)'; v.lineWidth = 5; v.beginPath(); v.moveTo(cx, cy); v.lineTo(cx + 150, cy + 60); v.stroke();
        v.fillStyle = '#1f7a3a'; v.fillRect(cx + 2, cy - 30, 52, 32); v.fillStyle = '#fff'; v.fillRect(cx + 12, cy - 18, 30, 3); // the flag
        v.fillStyle = '#ddd'; v.beginPath(); v.arc(cx, cy, 6, 0, 7); v.fill();
        break;
      }
    }
    // Monte Carlo: apartment blocks and hotels climbing the hillside, warm stucco with terraces and pools.
    // The Corniche: modern towers in white and glass, some with helipads.
    const walls = mon ? ['#e8c9a0', '#f0dcc0', '#d9a07a', '#e6b8a0', '#f3e6cf', '#d4b08c', '#c98f6a', '#efd7b8']
                      : ['#eef1f4', '#d7dee6', '#c5d0db', '#f6f5f0', '#b3c3d3', '#e2e8ec'];
    if (!opts.classic) cityScape(v, mon ? 'monaco' : 'corniche', water, placed); // (the new look: a proper city)
    else for (let i = 0; i < n * 2.5; i++) {
      const w = rnd(60, 190), h = rnd(60, 170), x = rnd(0, W), y = rnd(0, H);
      if (!free(x, y, w, h, 22)) continue;
      placed.push([x, y, w, h]);
      block(v, x, y, w, h, walls[(Math.random() * walls.length) | 0]);
      if (!mon) { // glass roof panels, or a helipad
        if (Math.random() < .2 && w > 80 && h > 80) {
          v.fillStyle = '#556'; v.beginPath(); v.arc(x + w / 2, y + h / 2, 28, 0, 7); v.fill();
          v.strokeStyle = '#fff'; v.lineWidth = 2; v.beginPath(); v.arc(x + w / 2, y + h / 2, 24, 0, 7); v.stroke();
          v.font = 'bold 20px system-ui'; v.textAlign = 'center'; v.fillStyle = '#fff'; v.fillText('H', x + w / 2, y + h / 2 + 7);
        } else {
          v.fillStyle = '#6f9fc4';
          for (let gx = x + 10; gx < x + w - 14; gx += 16) for (let gy = y + 10; gy < y + h - 12; gy += 14) v.fillRect(gx, gy, 12, 10);
        }
      } else if (Math.random() < .25 && w > 90 && h > 80) { // rooftop pool
        v.fillStyle = '#fff'; v.fillRect(x + w * .25 - 3, y + h * .3 - 3, w * .5 + 6, h * .3 + 6);
        v.fillStyle = '#4fb8d8'; v.fillRect(x + w * .25, y + h * .3, w * .5, h * .3);
      } else {
        v.fillStyle = 'rgba(255,255,255,.2)';
        for (let k = 0; k < 3; k++) v.fillRect(x + rnd(8, w - 24), y + rnd(8, h - 20), 14, 10); // AC units
      }
    }
    for (let i = 0; i < n * .8; i++) { // palms along the boulevards and quays
      const x = rnd(0, W), y = rnd(0, H);
      if (water(x, y) || !allOut([[x, y], [x + 22, y], [x - 22, y], [x, y + 22], [x, y - 22]]) || nearPit(x, y, 110) ||
          placed.some(b => x > b[0] - 16 && x < b[0] + b[2] + 16 && y > b[1] - 16 && y < b[1] + b[3] + 16)) continue;
      v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.arc(x + 6, y + 6, 13, 0, 7); v.fill();
      v.fillStyle = '#3f8a3a';
      for (let k = 0; k < 7; k++) { v.beginPath(); v.ellipse(x + Math.cos(k * .9) * 9, y + Math.sin(k * .9) * 9, 10, 3.5, k * .9, 0, 7); v.fill(); }
      v.fillStyle = '#7a5a30'; v.beginPath(); v.arc(x, y, 3.5, 0, 7); v.fill();
    }
  } else if (T.scenery === 'bahrain' && !opts.classic) bahrainScenery(v);
  else { // the desert (and Bahrain in the classic look)
    for (let i = 0; i < n * .6; i++) {
      const x = Math.random() * W, y = Math.random() * H;
      if (!allOut([[x, y], [x + 30, y], [x - 30, y], [x, y + 30], [x, y - 30]]) || nearPit(x, y, 130)) continue;
      if (Math.random() < .5) { // rock
        const r = rnd(8, 26);
        if (!opts.classic) { // (the new look: a craggy outline, a shadow thrown the same way as the trees', a sunlit face)
          const pts = [], k = 7 + (Math.random() * 3 | 0);
          for (let j = 0; j < k; j++) { const a = j / k * 6.283 + rnd(-.25, .25), rr = r * rnd(.72, 1.05); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * .8]); }
          const poly = (dx, dy, s) => { v.beginPath(); pts.forEach(([px, py], j) => j ? v.lineTo(x + dx + px * s, y + dy + py * s) : v.moveTo(x + dx + px * s, y + dy + py * s)); v.closePath(); v.fill(); };
          v.fillStyle = 'rgba(0,0,0,.3)'; poly(r * .4, r * .45, 1);
          v.fillStyle = '#6f4f31'; poly(0, 0, 1);
          v.fillStyle = '#9a7449'; poly(-r * .16, -r * .18, .72);
          v.fillStyle = '#b89160'; poly(-r * .3, -r * .3, .34);
          continue;
        }
        v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.ellipse(x + 4, y + 4, r, r * .7, 0, 0, 7); v.fill();
        v.fillStyle = '#8d6a45'; v.beginPath(); v.ellipse(x, y, r, r * .7, 0, 0, 7); v.fill();
        v.fillStyle = '#a8845a'; v.beginPath(); v.ellipse(x - r * .25, y - r * .2, r * .5, r * .3, 0, 0, 7); v.fill();
      } else { // cactus from above
        v.fillStyle = 'rgba(0,0,0,.25)'; v.beginPath(); v.arc(x + 4, y + 4, 9, 0, 7); v.fill();
        v.fillStyle = '#3f7f3a'; v.beginPath(); v.arc(x, y, 9, 0, 7); v.fill();
        v.beginPath(); v.arc(x - 12, y - 3, 5, 0, 7); v.arc(x + 12, y + 3, 5, 0, 7); v.fill();
        v.fillStyle = '#5aa352'; v.beginPath(); v.arc(x - 2, y - 2, 4, 0, 7); v.fill();
      }
    }
  }
}
function pitDecor(v) {
  v.strokeStyle = '#d22'; v.lineWidth = 7; v.setLineDash([12, 12]); v.beginPath(); let on = false;
  for (const p of pit.wall) { if (surf(p.x, p.y) === 4) { on ? v.lineTo(p.x, p.y) : v.moveTo(p.x, p.y); on = true; } else on = false; }
  v.stroke(); v.setLineDash([]);
  const s = pit.side;
  pit.boxes.forEach((b, k) => { // painted pit boxes, one per team
    v.save(); v.translate(b.x, b.y); v.rotate(b.a);
    v.strokeStyle = 'rgba(255,255,255,.8)'; v.lineWidth = 2; v.strokeRect(-20, -11, 40, 22);
    v.fillStyle = '#5a5e66'; v.fillRect(-20, s > 0 ? 9 : -11, 40, 3); // (painted in its drivers' colours during a race: drawBoxes)
    v.restore();
  });
  pit.garages.forEach((g, k) => {
    if (surf(g.x, g.y) !== 4) return; // (another stretch of track runs here)
    v.save(); v.translate(g.x, g.y); v.rotate(g.a);
    if (opts.classic) {
      v.fillStyle = 'rgba(0,0,0,.35)'; v.fillRect(-22, -17, 50, 44);
      v.fillStyle = '#9a9ea6'; v.fillRect(-25, -20, 50, 40);
      v.fillStyle = '#7d8189'; v.fillRect(-25, -2, 50, 4);
    } else { // a shadow that falls the same way as the buildings', a ribbed roof lit from the top left, a parapet
      const c = Math.cos(g.a), sn = Math.sin(g.a), ox = 9 * c + 11 * sn, oy = -9 * sn + 11 * c;
      v.fillStyle = 'rgba(0,0,0,.3)'; v.fillRect(-25 + ox, -20 + oy, 50, 40);
      const rf = v.createLinearGradient(-25 * c - 20 * sn, -20 * c + 25 * sn, 25 * c + 20 * sn, 20 * c - 25 * sn); rf.addColorStop(0, '#c2c6cd'); rf.addColorStop(1, '#8b9098');
      v.fillStyle = rf; v.fillRect(-25, -20, 50, 40);
      v.fillStyle = 'rgba(0,0,0,.09)'; for (let x = -23; x < 25; x += 4) v.fillRect(x, -20, 1.2, 40);
      v.fillStyle = 'rgba(0,0,0,.18)'; v.fillRect(-25, -1.5, 50, 3);
      v.strokeStyle = 'rgba(0,0,0,.35)'; v.lineWidth = 1.5; v.strokeRect(-24.25, -19.25, 48.5, 38.5);
    }
    v.fillStyle = '#5a5e66'; v.fillRect(-25, s > 0 ? -20 : 14, 50, 6); // (a strip over the door, facing the lane: team colours go on it)
    v.restore();
  });
  for (const [p, label] of [[pit.lineIn, 'PIT'], [pit.lineOut, null]]) { // speed-limit lines
    v.save(); v.translate(p.x, p.y); v.rotate(p.a);
    v.fillStyle = '#fff'; v.fillRect(-3, -PIT_W / 2, 6, PIT_W);
    if (label) { v.font = 'bold 22px system-ui'; v.textAlign = 'center'; v.fillText(label, 40, 8); }
    v.restore();
  }
}
