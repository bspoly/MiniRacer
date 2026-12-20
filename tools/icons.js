// node tools/icons.js: draws the app icons (icon-192.png, icon-512.png, icon-maskable-512.png) for the installable app.
// No canvas in node: the icon is drawn pixel by pixel (a red race car from above on a dark track, a yellow kerb) and
// written out as a PNG with zlib.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.join(__dirname, '..');
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(n, px) {
  const raw = Buffer.alloc((n * 4 + 1) * n);
  for (let y = 0; y < n; y++) { raw[y * (n * 4 + 1)] = 0; for (let x = 0; x < n; x++) { const [r, g, b, a] = px(x, y); raw.set([r, g, b, a], y * (n * 4 + 1) + 1 + x * 4); } }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(n, 0); ih.writeUInt32BE(n, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const rr = (u, v, cx, cy, w, h, r) => { const dx = Math.max(Math.abs(u - cx) - w / 2 + r, 0), dy = Math.max(Math.abs(v - cy) - h / 2 + r, 0); return Math.hypot(dx, dy) <= r; }; // (inside a rounded box?)
function icon(n, mask) {
  const S = 4; // (4x4 samples a pixel: smooth edges)
  return png(n, (x, y) => {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      let u = (x + (sx + .5) / S) / n, v = (y + (sy + .5) / S) / n; // (0..1)
      if (mask) { u = .5 + (u - .5) / .8; v = .5 + (v - .5) / .8; } // (maskable: the picture inside the safe zone)
      let c = null;
      const bg = mask || rr(u, v, .5, .5, 1, 1, .2);
      if (bg) c = [24, 26, 32];
      if (bg && Math.abs(u - .5) < .3) c = [62, 64, 72]; // the track
      if (bg && Math.abs(u - .5) >= .3 && Math.abs(u - .5) < .36) c = ((v * 10) | 0) % 2 ? [235, 235, 235] : [229, 48, 48]; // kerbs
      if (bg && Math.abs(u - .5) < .012 && ((v * 8) | 0) % 2) c = [220, 220, 220]; // the centre line
      if (rr(u, v, .5, .52, .3, .62, .1)) c = [229, 48, 48]; // the car
      if (rr(u, v, .5, .2, .38, .08, .03) || rr(u, v, .5, .84, .36, .07, .02)) c = [200, 30, 34]; // wings
      if (rr(u, v, .5, .5, .07, .62, .03) && rr(u, v, .5, .52, .3, .62, .1)) c = [255, 216, 74]; // the stripe
      if (rr(u, v, .5, .44, .16, .14, .06)) c = [20, 22, 28]; // the cockpit
      for (const [wx, wy] of [[.31, .34], [.69, .34], [.31, .7], [.69, .7]]) if (rr(u, v, wx, wy, .09, .14, .03)) c = [16, 16, 18]; // tyres
      if (c) { acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3] += 255; }
    }
    const k = S * S, a = acc[3] / k;
    return a ? [acc[0] / (acc[3] / 255), acc[1] / (acc[3] / 255), acc[2] / (acc[3] / 255), a].map(Math.round) : [0, 0, 0, 0];
  });
}
fs.writeFileSync(path.join(root, 'icon-192.png'), icon(192));
fs.writeFileSync(path.join(root, 'icon-512.png'), icon(512));
fs.writeFileSync(path.join(root, 'icon-maskable-512.png'), icon(512, true));
console.log('icons written');
