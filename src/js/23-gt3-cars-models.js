// ---- The GT3 cars: five models, each its own shape from above (outline, cabin, lights, grille), and each with its own
// Balance of Performance (top speed, acceleration, grip) so they lap within a few tenths of each other.
// side: half the outline, nose to tail; cab: windscreen front and back, roof back, rear window back (x, car units)
const MODELS = [
  { n: 'Ferrari-style', side: [[19, 0], [18.6, 3.6], [17.2, 6.4], [14.5, 7.6], [11.5, 8.3], [8.2, 8], [5.5, 7.1], [-3, 7], [-6.5, 8], [-10.5, 8.8], [-15, 8.6], [-17.6, 7.6], [-18.6, 5], [-18.8, 0]],
    cab: [4.6, .6, -8.4, -12.2], lights: 'slim', intakes: true, bop: { top: 1.01, acc: 1, grip: .998 } },       // (balanced)
  { n: 'Porsche-style', side: [[18.2, 0], [18, 3.2], [17, 5.8], [14.8, 7.5], [11.5, 8.2], [7.5, 7.6], [3.5, 7.1], [-4, 7.3], [-8, 8.6], [-12, 9.3], [-16, 9], [-18, 7.6], [-18.9, 4.4], [-19, 0]],
    cab: [6.2, 2.4, -6.8, -10.2], lights: 'round', vents: true, bop: { top: 1, acc: 1.006, grip: 1 } },          // (traction off the corners)
  { n: 'Bentley-style', side: [[19.4, 0], [19.4, 4.4], [18.6, 6.9], [15.5, 8], [11.5, 8.5], [7.5, 8.3], [3.5, 7.7], [-4, 7.7], [-8, 8.5], [-12, 8.9], [-16, 8.7], [-18.5, 7.6], [-19.1, 4.6], [-19.1, 0]],
    cab: [3.8, -.2, -9.2, -12.6], lights: 'quad', grille: 'mesh', bop: { top: 1.035, acc: .995, grip: .995 } }, // (a rocket on the straights, heavy in the bends)
  { n: 'Mercedes-style', side: [[19.6, 0], [19.3, 3.2], [18.2, 5.9], [15.8, 7.5], [12, 8.3], [7.5, 8.1], [2.5, 7.3], [-5, 7.1], [-9, 8.2], [-12.5, 8.8], [-16, 8.4], [-18.3, 6.8], [-18.9, 3.9], [-18.9, 0]],
    cab: [2.6, -1.6, -10, -13.2], lights: 'slim', grille: 'bars', bop: { top: 1.018, acc: 1, grip: .995 } },    // (quick on the straights)
  { n: 'BMW-style', side: [[19.1, 0], [19.1, 4.6], [18.3, 7.3], [14.8, 8.5], [11, 8.7], [7, 8.4], [3, 7.9], [-4, 7.9], [-8, 8.7], [-12, 9], [-16, 8.9], [-18.5, 8.1], [-19.1, 5.2], [-19.1, 0]],
    cab: [5, 1, -8.6, -12.4], lights: 'square', grille: 'kidney', bop: { top: .99, acc: 1.01, grip: 1.013 } }, // (the best in the corners)
  // (v103) the rallycross cars, only in the rallycross modes: a short, wide hatchback with a roof scoop, mud flaps and a big
  // wing. The Supercar: four-wheel drive, ~600 hp, short gearing (a huge launch, a lower top speed); the Lites: slower.
  { n: 'RX Supercar', rx: 1, side: [[16.4, 0], [16.2, 4.4], [15.2, 7.2], [12.6, 8.9], [9.4, 9.5], [6, 9.3], [2, 8.9], [-4, 8.9], [-8, 9.6], [-12, 9.8], [-15.2, 9.4], [-16.6, 8], [-17, 4.8], [-17, 0]],
    cab: [7.6, 3.6, -9.6, -13.6], lights: 'square', grille: 'bars', bop: { top: .9, acc: 1.3, grip: 1.05 } },
  { n: 'RX Lites', rx: 2, side: [[16, 0], [15.8, 4], [14.9, 6.8], [12.4, 8.4], [9.2, 8.9], [6, 8.8], [2, 8.5], [-4, 8.5], [-8, 9.1], [-12, 9.3], [-15, 8.9], [-16.3, 7.6], [-16.6, 4.6], [-16.6, 0]],
    cab: [7.2, 3.2, -9.4, -13.2], lights: 'round', grille: 'mesh', bop: { top: .86, acc: 1.14, grip: 1.02 } },
];
const GT_N = 5; // (the GT3 models: what you and the AI drive everywhere but the rallycross)
const bopOf = c => (c && c.bop) || MODELS[c && c.liv && c.liv.model || 0].bop; // (c.bop: this race's, when a career or a setup changes it: see carPerf)
const modelOf = name => { let h = 17; for (const ch of name) h = (h * 131 + ch.charCodeAt(0)) >>> 0; return h % GT_N; }; // (every AI driver keeps their car)
const SPR_S = 4, SPR_W = 40, SPR_H = 20, carSprites = new Map(); // (sprite scale, and its size in car units)
function carSprite(col, pat = 0, num = 0, c2 = null, model = 0, x = null) { // c2: the livery's second colour; x: your livery's extras (number style, decals)
  const key = col + '|' + pat + '|' + num + '|' + c2 + '|' + model + (x ? '|' + [x.ns, x.nc, x.db, x.ds, x.db === DECALS.length - 1 || x.ds === DECALS.length - 1 ? opts.pname : ''].join(',') : ''), M = MODELS[model] || MODELS[0], [wsF, wsB, roofB, rwB] = M.cab, roofX = (wsB + roofB) / 2;
  let c = carSprites.get(key);
  if (c) return c;
  c = mk(SPR_W * SPR_S, SPR_H * SPR_S); const g = c.getContext('2d');
  g.scale(SPR_S, SPR_S); g.translate(SPR_W / 2, SPR_H / 2); g.lineJoin = 'round';
  const light = ['#f0f0f0', '#9be7ff', '#eef0f2', '#f2c230'].includes(col), trim = light ? '#1d1f24' : '#ffffff', glass = '#16212c';
  const body = () => { // the outline (one side, mirrored): a rounded nose, swollen front and rear arches, a pinched waist, a squared tail
    const side = M.side;
    g.beginPath(); g.moveTo(side[0][0], 0);
    const pts = [...side, ...side.slice(0, -1).reverse().map(([x, y]) => [x, -y])];
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; g.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2); }
    g.closePath();
  };
  g.fillStyle = col; body(); g.fill();
  g.save(); body(); g.clip();
  g.fillStyle = x && c2 ? c2 : trim; // the livery (yours: your second colour on the stripes too)
  if (pat === 0) g.fillRect(-20, -1.3, 40, 2.6);                                          // centre stripe
  else if (pat === 1) { g.fillRect(-20, -3.4, 40, 1.4); g.fillRect(-20, 2, 40, 1.4); }    // twin stripes
  else if (pat === 2) { g.fillStyle = x && c2 ? c2 : 'rgba(0,0,0,.42)'; g.fillRect(-20, -10, 17, 20); }  // two-tone
  else if (pat === 3) g.fillRect(6.5, -10, 3, 20);                                         // racing band (across the bonnet)
  else if (pat > 4) aiDesign(g, pat, c2 || trim, trim);                                    // (the AI's own designs)
  const sh = g.createLinearGradient(0, -8.8, 0, 8.8); // rounded bodywork: dark flanks, a sheen along the spine
  sh.addColorStop(0, 'rgba(0,0,0,.4)'); sh.addColorStop(.26, 'rgba(0,0,0,0)'); sh.addColorStop(.5, 'rgba(255,255,255,.18)'); sh.addColorStop(.74, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.4)');
  g.fillStyle = sh; g.fillRect(-20, -10, 40, 20);
  g.fillStyle = 'rgba(255,255,255,.1)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(11.5, s * 6.2, 4.2, 1.3, 0, 0, 7); g.ellipse(-10.5, s * 6.6, 4.4, 1.4, 0, 0, 7); g.fill(); } // (light on the arches)
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .5; body(); g.stroke();
  g.strokeStyle = '#141519'; g.lineWidth = 1; g.beginPath(); g.moveTo(18.2, -4.6); g.quadraticCurveTo(19.9, 0, 18.2, 4.6); g.stroke(); // front splitter
  g.fillStyle = 'rgba(0,0,0,.5)'; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) g.fillRect(wsF + 5.8 + k * 1.3, s * 2.4 - (s < 0 ? 2.2 : 0), .7, 2.2); // bonnet louvres
  modelDetails(g, M);
  // the cabin, set well back: windscreen, roof (body colour, with the race number), side glass, rear window
  g.fillStyle = glass;
  g.beginPath(); g.moveTo(wsF, -5.4); g.quadraticCurveTo(wsF + 1, 0, wsF, 5.4); g.lineTo(wsB, 5.9); g.quadraticCurveTo(wsB - .6, 0, wsB, -5.9); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(roofB, -5.2); g.lineTo(rwB, -4.2); g.quadraticCurveTo(rwB - .4, 0, rwB, 4.2); g.lineTo(roofB, 5.2); g.closePath(); g.fill();
  g.fillRect(roofB, -6.1, wsB - roofB + .4, .9); g.fillRect(roofB, 5.2, wsB - roofB + .4, .9);
  g.fillStyle = 'rgba(170,215,255,.28)'; g.beginPath(); g.moveTo(wsF - .3, -4.4); g.lineTo(wsF - 1.3, -1.6); g.lineTo(wsB + .6, -2.2); g.lineTo(wsB + .9, -5); g.closePath(); g.fill(); // (a glint)
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .4; g.strokeRect(roofB + .2, -5.1, wsB - roofB, 10.2);
  if (x && (x.db || x.ds)) { // sponsor decals: across the nose, and down both flanks
    const name = k => k === DECALS.length - 1 ? (opts.pname || 'YOU').toUpperCase() : DECALS[k], ink = x.nc || trim;
    g.save(); g.textAlign = 'center'; g.fillStyle = ink;
    if (x.db) { g.font = 'bold 1.9px system-ui'; g.save(); g.translate(15.2, 0); g.rotate(Math.PI / 2); g.fillText(name(x.db), 0, .7); g.restore(); }
    if (x.ds) { g.font = 'bold 1.5px system-ui'; for (const s of [-1, 1]) g.fillText(name(x.ds), -2, s * 6.5 + .5); }
    g.restore();
  }
  if (num && x && x.ns === 2) num = 0; // (no number)
  if (num && x && x.ns === 1) { // a big number on the roof, in your number colour
    g.save(); g.translate(roofX, 0); g.rotate(Math.PI / 2); g.font = 'bold 6.5px system-ui'; g.textAlign = 'center'; g.lineWidth = .7; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(num, 0, 2.3); g.fillStyle = x.nc || '#fff'; g.fillText(num, 0, 2.3); g.restore(); num = 0;
  }
  if (num) { // on a white roundel on the roof
    g.fillStyle = '#fff'; g.beginPath(); g.arc(roofX, 0, 3.2, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .4; g.stroke();
    g.save(); g.translate(roofX, 0); g.rotate(Math.PI / 2); g.font = 'bold 4.2px system-ui'; g.textAlign = 'center'; g.fillStyle = '#111'; g.fillText(num, 0, 1.5); g.restore();
  }
  g.fillStyle = '#1b1d22'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(wsB + 1.8, s * 7.6, 1.3, .75, 0, 0, 7); g.fill(); } // door mirrors
  if (M.rx) rxKit(g, M); // (a rallycross car: the roof scoop, the bonnet vents, the mud flaps)
  // the rear wing, in carbon, with endplates; tail lights across the back; the diffuser
  g.fillStyle = '#202227'; g.fillRect(-17.4, -8.3, 2.8, 16.6);
  g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(-15.3, -8.3, .6, 16.6);
  g.fillStyle = '#101114'; g.fillRect(-18, -8.9, 4, 1); g.fillRect(-18, 7.9, 4, 1);
  g.fillStyle = '#5a0c0c'; g.fillRect(-18.9, -7, .9, 3.4); g.fillRect(-18.9, 3.6, .9, 3.4);
  g.fillStyle = '#141519'; g.fillRect(-19.3, -3, .8, 6);
  carSprites.set(key, c);
  return c;
}
function modelDetails(g, M) { // what tells the models apart from above: headlights, grille, intakes, engine vents
  const nose = M.side[0][0];
  for (const s of [-1, 1]) {
    if (M.lights === 'slim') { // swept into the front corners
      g.fillStyle = '#1b1d22'; g.beginPath(); g.moveTo(nose - .4, s * 3.2); g.lineTo(nose - 1.7, s * 6.6); g.lineTo(nose - 3.8, s * 7); g.lineTo(nose - 2.4, s * 3.4); g.closePath(); g.fill();
      g.fillStyle = '#eaf4ff'; g.beginPath(); g.moveTo(nose - .9, s * 3.6); g.lineTo(nose - 2, s * 6.1); g.lineTo(nose - 3, s * 6.3); g.lineTo(nose - 1.9, s * 3.7); g.closePath(); g.fill();
    } else if (M.lights === 'round') { // frog-eye lamps on the tops of the front wings
      g.fillStyle = '#1b1d22'; g.beginPath(); g.ellipse(nose - 3, s * 5.3, 1.9, 1.7, 0, 0, 7); g.fill();
      g.fillStyle = '#eaf4ff'; g.beginPath(); g.ellipse(nose - 2.8, s * 5.3, 1.3, 1.15, 0, 0, 7); g.fill();
    } else if (M.lights === 'quad') { // twin round lamps each side
      for (const [dx, dy] of [[-1.6, 4.4], [-2.6, 6.3]]) { g.fillStyle = '#1b1d22'; g.beginPath(); g.arc(nose + dx, s * dy, 1.2, 0, 7); g.fill(); g.fillStyle = '#eaf4ff'; g.beginPath(); g.arc(nose + dx, s * dy, .75, 0, 7); g.fill(); }
    } else if (M.lights === 'square') { // square-cut lamps
      g.fillStyle = '#1b1d22'; g.fillRect(nose - 3.6, s > 0 ? 4.6 : -7.2, 2.8, 2.6);
      g.fillStyle = '#eaf4ff'; g.fillRect(nose - 3.2, s > 0 ? 5 : -6.8, 2, 1.8);
    }
  }
  if (M.grille === 'mesh') { g.fillStyle = '#16171b'; g.fillRect(nose - 1.5, -3.4, 1.4, 6.8); g.strokeStyle = 'rgba(200,200,210,.35)'; g.lineWidth = .25; for (let y = -3; y < 3.4; y += .9) { g.beginPath(); g.moveTo(nose - 1.5, y); g.lineTo(nose - .1, y); g.stroke(); } }
  if (M.grille === 'bars') { g.fillStyle = '#16171b'; g.fillRect(nose - 1.3, -2.8, 1.2, 5.6); g.fillStyle = 'rgba(210,210,220,.6)'; for (let y = -2.4; y < 2.8; y += 1.1) g.fillRect(nose - 1.3, y, 1.2, .35); }
  if (M.grille === 'kidney') { g.fillStyle = '#141519'; for (const y of [-3.7, .5]) { g.beginPath(); g.roundRect(nose - 1.6, y, 1.5, 3.2, .5); g.fill(); } g.fillStyle = 'rgba(210,210,220,.45)'; for (const y of [-3.7, .5]) for (let k = .5; k < 3; k += .8) g.fillRect(nose - 1.6, y + k, 1.5, .2); }
  if (M.intakes) { g.fillStyle = 'rgba(0,0,0,.55)'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-3, s * 6.4); g.lineTo(-6.2, s * 6.9); g.lineTo(-6.2, s * 7.6); g.lineTo(-3.4, s * 7.1); g.closePath(); g.fill(); } }
  if (M.vents) { g.fillStyle = 'rgba(0,0,0,.45)'; for (let k = 0; k < 4; k++) g.fillRect(-11 - k * 1.1, -3, .55, 6); } // (the engine's out the back)
}
function drawCarClassic(x, y, a, steer, col, brake, liv) { // the original flat car (Classic art)
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-13, -6, 30, 16);
  ctx.fillStyle = '#111';
  for (const [wx, wy, r] of [[-9, -9, 0], [-9, 9, 0], [9, -9, steer * .5], [9, 9, steer * .5]]) {
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(r); ctx.fillRect(-4, -2, 8, 4); ctx.restore();
  }
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(-15, -7, 30, 14, 4); ctx.fill();
  ctx.fillRect(-18, -9, 4, 18); ctx.fillRect(14, -8, 3, 16); // wings
  const trim = col === '#f0f0f0' || col === '#9be7ff' ? '#222' : '#fff', pat = liv ? (liv.pat > 4 ? liv.pat % 4 : liv.pat) : 0; // (the AI's newer designs fall back to the four originals)
  ctx.fillStyle = trim;
  if (pat === 0) ctx.fillRect(-12, -1.5, 24, 3);                                           // centre stripe
  else if (pat === 1) { ctx.fillRect(-12, -4.5, 24, 2); ctx.fillRect(-12, 2.5, 24, 2); }   // twin stripes
  else if (pat === 2) { ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.roundRect(-15, -7, 13, 14, [4, 0, 0, 4]); ctx.fill(); } // two-tone
  else if (pat === 3) ctx.fillRect(-3, -7, 4, 14);                                          // racing band
  ctx.fillStyle = '#8cd3ff'; ctx.fillRect(1, -5, 6, 10);    // windshield
  if (liv && liv.num) { // race number on a white roundel
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-8, 0, 4.6, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(-8, 0); ctx.rotate(Math.PI / 2); ctx.font = 'bold 5.5px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#111';
    ctx.fillText(liv.num, 0, 2); ctx.restore();
  }
  ctx.fillStyle = brake ? '#ff3030' : '#600'; ctx.fillRect(-15, -6, 2, 3); ctx.fillRect(-15, 3, 2, 3);
  ctx.restore();
}
function drawCar(x, y, a, steer, col, brake, liv, dmg = 0, tw = null) { // tw: the tyres' look (see tyreLook) // liv: { pat: livery pattern, num: race number }; dmg: how damaged (0-1)
  if (opts.classic) return drawCarClassic(x, y, a, steer, col, brake, liv);
  const [shx, shy, shl] = carSh; ctx.fillStyle = 'rgba(0,0,0,.28)'; // a soft shadow on the ground, away from the sun (a low sun: a long one)
  for (const t of shl > 1.3 ? [.55, 1] : [1]) { ctx.save(); ctx.translate(x + shx * t, y + shy * t); ctx.rotate(a); if (t < 1) ctx.globalAlpha *= .6; ctx.beginPath(); ctx.roundRect(-18.8, -8.6, 37.8, 17.2, 7); ctx.fill(); ctx.restore(); }
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  for (const [wx, wy, w, r] of [[-10.5, -7.4, 7.6, 0], [-10.5, 7.4, 7.6, 0], [11.5, -6.8, 7, steer * .5], [11.5, 6.8, 7, steer * .5]]) { // tyres (peeking out of the arches)
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(r); ctx.fillStyle = tw && tw.fill || '#111113'; ctx.beginPath(); ctx.roundRect(-w / 2, -1.9, w, 3.8, 1.2); ctx.fill(); if (tw && tw.band) { ctx.fillStyle = tw.band; ctx.fillRect(-w / 2 + .6, wy > 0 ? 1.1 : -1.9, w - 1.2, .8); } ctx.restore();
  }
  ctx.drawImage(carSprite(col, liv ? liv.pat : 0, liv ? liv.num : 0, liv && liv.c2, liv && liv.model || 0, liv && liv.own ? liv : null), -SPR_W / 2, -SPR_H / 2, SPR_W, SPR_H);
  if (brake) { // tail lights, bright, with a glow
    ctx.fillStyle = '#ff2a2a'; ctx.fillRect(-18.9, -7, .9, 3.4); ctx.fillRect(-18.9, 3.6, .9, 3.4);
    ctx.fillStyle = 'rgba(255,40,40,.3)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(-19, s * 5.3, 2.6, 0, 7); ctx.fill(); }
  }
  if (tw && tw.helm) drawDriver(tw.helm, liv);
  if (tw && tw.dust) drawDust(tw.dust, liv && liv.model || 0);
  if (tw && tw.dirt) drawDirt(tw.dirt);
  if (tw && tw.bead) drawBeads(tw.bead, tw.bv || 0);
  if (dmg > .12) drawDamage(col, dmg, liv);
  ctx.restore();
}
// Tyre wear you can see (Options > Graphics > Tyre wear): the tyres go from glossy black to a worn grey, with the
// compound's colour on the sidewall (when there are compounds)
const mixHex = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k))})`; };
const tyreLook = c => (opts.tyreLook ?? 1) && (wearOn() || cmpOn()) ? { fill: wearOn() ? mixHex('#111113', '#72757a', clamp(1 - c.tyre, 0, 1) * .9) : '#111113', band: cmpOn() ? cmpOf(c).col : null } : null;
// Dirt (Options > Graphics > Dirt on the cars): trips over the grass and the gravel, and following in the spray, leave the
// car grubby (brown from the back and down the sides), a little more with every lap. The drivers' helmets (Options >
// Graphics > Helmets): seen through the windscreen, in their colours.
const carLook = c => { const t = tyreLook(c) || {}; if ((opts.dirt ?? 1) && c.dirt > .04) t.dirt = c.dirt; if (dustOn() && c.dust > .04) t.dust = c.dust; if (beadsOn() && c.bead > .03) { t.bead = c.bead; t.bv = Math.min(1, Math.abs(c.f || 0) / 8); } if ((opts.helmets ?? 1) && !c.out) t.helm = c.liv && c.liv.own ? myHelm() : c.liv && c.liv.c2 || '#f2f2f2'; return t; };
function drawDirt(k) { // (in car space, over the paint)
  ctx.save(); ctx.globalAlpha = Math.min(.6, k * .65);
  const g = ctx.createLinearGradient(-19, 0, 19, 0); g.addColorStop(0, 'rgba(96,74,48,.95)'); g.addColorStop(.55, 'rgba(96,74,48,.35)'); g.addColorStop(1, 'rgba(96,74,48,.12)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-18.6, -8, 37.2, 16, 6); ctx.fill();
  ctx.fillStyle = 'rgba(70,52,34,.9)'; for (let j = 0; j < Math.round(k * 26); j++) { const r = Math.sin(j * 12.9898) * 43758.5453, u = r - Math.floor(r), s = j % 2 ? 1 : -1; ctx.fillRect(-18 + u * 30, s * (6.4 + (j % 3) * .5), .9, .9); } // (flecks down the sides)
  ctx.restore();
}
function drawDriver(h, liv) { // the top of a helmet, just visible through the windscreen, on the driver's side (yours: from the helmet designer)
  const M = MODELS[liv && liv.model || 0] || MODELS[0], x = M.cab[1] + 1.8;
  ctx.globalAlpha = .75; drawHelmTop(x, -2.3, 2.2, typeof h === 'string' ? { col: h, c2: '#fff', pat: 1 } : h, 0); ctx.globalAlpha = 1;
}
// The winner's lap after the flag (Options > Graphics > Victory lap): a chequered flag waving from the cockpit, and the
// grandstands on their feet as they go by
function drawWinFlag(c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(-1, -5); ctx.lineTo(-9, -15); ctx.stroke(); // (the pole, out of the cockpit)
  for (let u = 0; u < 4; u++) for (let v = 0; v < 3; v++) { const wv = Math.sin(step * .3 - u * .9) * 1.6; ctx.fillStyle = (u + v) % 2 ? '#111' : '#fafafa'; ctx.fillRect(-9 - (u + 1) * 2.4, -15 - v * 2.2 + wv, 2.4, 2.2); }
  ctx.restore();
}
function winnerCheer() { const w = finishers[0]; if (!(opts.victoryFlag ?? 1) || !w || w.gone) return; for (const s of stands) if (Math.hypot(s.x - w.x, s.y - w.y) < s.L + 320) s.cheer = step + 90; }
function drawLimp(c) { // a broken wheel: the bare hub where the wheel was
  const [ox, oy] = CORNER_XY[c.limp], ca = Math.cos(c.a), sa = Math.sin(c.a), x = c.x + ox * ca - oy * sa, y = c.y + ox * sa + oy * ca;
  ctx.fillStyle = '#1b1b1d'; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, 7); ctx.fill(); ctx.fillStyle = '#8a8f96'; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
}
function drawDamage(col, dmg, liv) { // (in car space) scuffs, then a crumpled nose and a cracked screen, then the rear wing gone
  const seed = ((liv && liv.num) || 3) * 7.3, rr = k => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; // (the same dents every frame)
  ctx.strokeStyle = 'rgba(20,20,24,.55)'; ctx.lineWidth = .5; // scuffs and scratches down the sides
  for (let k = 0; k < Math.round(dmg * 10); k++) { const x = -14 + rr(k) * 28, s = rr(k + 9) < .5 ? -1 : 1; ctx.beginPath(); ctx.moveTo(x, s * (5.5 + rr(k + 3) * 2)); ctx.lineTo(x + 2 + rr(k + 5) * 4, s * (5 + rr(k + 7) * 2.5)); ctx.stroke(); }
  if (dmg > .3) { // a crumpled nose and a cracked windscreen
    ctx.fillStyle = 'rgba(15,15,18,.55)'; const s = rr(20) < .5 ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(18.5, s * 1); ctx.lineTo(16.2, s * 3.2); ctx.lineTo(17.4, s * 5); ctx.lineTo(15, s * 6.6); ctx.lineTo(18, s * 6.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = .35; ctx.beginPath(); ctx.moveTo(3.2, -1); ctx.lineTo(1.2, -3.6); ctx.moveTo(3.2, -1); ctx.lineTo(4, 2.8); ctx.moveTo(3.2, -1); ctx.lineTo(1.4, 1.6); ctx.stroke();
  }
  if (dmg > .6) { // the rear wing torn off: the bodywork there, and the stubs of its pylons
    ctx.fillStyle = col; ctx.fillRect(-17.6, -8.6, 3.2, 17.2);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-17.6, -8.6, 3.2, 17.2);
    ctx.fillStyle = '#111'; ctx.fillRect(-16.4, -3.6, 1.2, 1.4); ctx.fillRect(-16.4, 2.2, 1.2, 1.4);
    ctx.fillStyle = 'rgba(15,15,18,.6)'; ctx.beginPath(); ctx.moveTo(-18.8, -2); ctx.lineTo(-16, 0); ctx.lineTo(-18.8, 3); ctx.closePath(); ctx.fill(); // (the diffuser, smashed)
  }
}
function drawRoadCar(x, y, a, col, kind) { // the safety car ('sc': a silver coupé, amber light bar) and the medical car ('med': an estate in battenburg, blue lights)
  if (opts.classic) return drawCarClassic(x, y, a, 0, col, false);
  const med = kind === 'med', flash = step % 16 < 8, R = med ? [3, 6, 6, 3] : [4, 7.5, 7.5, 4];
  ctx.save(); ctx.translate(x + 2.5, y + 3.5); ctx.rotate(a); ctx.fillStyle = 'rgba(0,0,0,.27)'; ctx.beginPath(); ctx.roundRect(-17.5, -8.4, 35, 16.8, 6); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = '#121214'; for (const [wx, wy] of [[-10.5, -7.5], [-10.5, 7.5], [10.5, -7.5], [10.5, 7.5]]) ctx.fillRect(wx - 3.3, wy - 1.7, 6.6, 3.4); // tyres
  const shape = () => { ctx.beginPath(); ctx.roundRect(-17.5, -8, 35, 16, R); };
  ctx.fillStyle = col; shape(); ctx.fill();
  ctx.save(); shape(); ctx.clip();
  if (med) for (let k = -17; k < 18; k += 3) for (const s of [-1, 1]) { ctx.fillStyle = ((k + 17) / 3 + (s > 0 ? 1 : 0)) & 1 ? '#1f9d55' : '#f5d000'; ctx.fillRect(k, s > 0 ? 5.6 : -8, 3, 2.4); } // battenburg flanks
  else { ctx.fillStyle = '#d8262b'; ctx.fillRect(-18, -8, 36, 1.4); ctx.fillRect(-18, 6.6, 36, 1.4); } // red sills on the safety car
  const sh = ctx.createLinearGradient(0, -8, 0, 8); sh.addColorStop(0, 'rgba(0,0,0,.3)'); sh.addColorStop(.3, 'rgba(0,0,0,0)'); sh.addColorStop(.5, 'rgba(255,255,255,.2)'); sh.addColorStop(.7, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.3)');
  ctx.fillStyle = sh; ctx.fillRect(-18, -8, 36, 16);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = .5; shape(); ctx.stroke();
  // glass: windscreen, side windows, rear window (the estate's roof runs right back)
  const w0 = med ? 6.5 : 4.5, r0 = med ? -14 : -9.5;
  ctx.fillStyle = '#18222d'; ctx.beginPath(); ctx.moveTo(w0 + 4.5, -6); ctx.quadraticCurveTo(w0 + 5.3, 0, w0 + 4.5, 6); ctx.lineTo(w0, 5.4); ctx.lineTo(w0, -5.4); ctx.closePath(); ctx.fill();
  ctx.fillRect(r0, -6.3, w0 - r0, .9); ctx.fillRect(r0, 5.4, w0 - r0, .9);
  ctx.beginPath(); ctx.moveTo(r0, -5.2); ctx.lineTo(r0 - (med ? 2 : 3.5), -4.4); ctx.lineTo(r0 - (med ? 2 : 3.5), 4.4); ctx.lineTo(r0, 5.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(r0, -5.2, w0 - r0, 10.4); // (the roof, catching the light)
  ctx.fillStyle = '#fff6d8'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(17.2, s * 3.4); ctx.lineTo(16.2, s * 6.4); ctx.lineTo(15.2, s * 6.2); ctx.lineTo(16.2, s * 3.4); ctx.closePath(); ctx.fill(); } // headlights
  ctx.fillStyle = '#7a1010'; ctx.fillRect(-17.6, -6.8, 1, 2.8); ctx.fillRect(-17.6, 4, 1, 2.8);                                                       // tail lights
  if (med) { ctx.fillStyle = '#1f9d55'; ctx.fillRect(-9.8, -1, 6, 2); ctx.fillRect(-7.8, -3, 2, 6); } // a green cross on the roof
  // the light bar across the roof, flashing (blue on the medical car, amber on the safety car), with a glow
  const bx = med ? 3.2 : 0.6, cA = med ? '#3b82ff' : '#ffb000', cB = med ? '#eaf2ff' : '#ffb000';
  ctx.fillStyle = '#202227'; ctx.fillRect(bx - 1.4, -6, 2.8, 12);
  const lamp = (yy, on, c) => { ctx.fillStyle = on ? c : 'rgba(90,90,100,.9)'; ctx.fillRect(bx - 1, yy - 2.4, 2, 4.8);
    if (on) { const gl = ctx.createRadialGradient(bx, yy, 0, bx, yy, 9); const [r, g, b] = hexRgb(c); gl.addColorStop(0, `rgba(${r},${g},${b},.45)`); gl.addColorStop(1, `rgba(${r},${g},${b},0)`); ctx.fillStyle = gl; ctx.fillRect(bx - 9, yy - 9, 18, 18); } };
  lamp(-3.2, flash, cA); lamp(3.2, !flash, med ? cA : cB);
  if (med) { ctx.fillStyle = flash ? '#eaf2ff' : '#3b82ff'; ctx.fillRect(bx - .6, -.8, 1.2, 1.6); }
  ctx.restore();
}
function drawTruck(v) { // the recovery truck: a cab-over flatbed with a winch, an amber light bar, and the wreck strapped on the back
  const flash = step % 20 < 10;
  ctx.save(); ctx.translate(v.x + 3, v.y + 4); ctx.rotate(v.a); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.roundRect(-34, -11, 65, 22, 4); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.a);
  ctx.fillStyle = '#111113'; for (const [wx, w] of [[22, 7], [-12, 7], [-20.5, 7]]) for (const s of [-1, 1]) ctx.fillRect(wx - w / 2, s * 10.3 - 2, w, 4); // tyres (twin rear axles)
  ctx.fillStyle = '#2b2d31'; ctx.fillRect(-32, -8.5, 62, 17);                                                     // chassis
  // the flatbed: steel deck with slats, raised side rails, a chevroned tail
  const deck = ctx.createLinearGradient(0, -10.5, 0, 10.5); deck.addColorStop(0, '#7c838d'); deck.addColorStop(.5, '#a3aab3'); deck.addColorStop(1, '#7c838d');
  ctx.fillStyle = deck; ctx.fillRect(-34, -10.5, 40, 21);
  ctx.fillStyle = 'rgba(0,0,0,.16)'; for (let k = -32; k < 6; k += 4) ctx.fillRect(k, -10.5, .8, 21);
  ctx.fillStyle = '#5b616a'; ctx.fillRect(-34, -10.5, 40, 1.4); ctx.fillRect(-34, 9.1, 40, 1.4);
  for (let k = 0; k < 6; k++) { ctx.fillStyle = k & 1 ? '#f2f2f2' : '#d8262b'; ctx.fillRect(-34.5, -10.5 + k * 3.5, 1.8, 3.5); }
  // the winch behind the cab, its boom laid back along the deck
  ctx.fillStyle = '#1d1f23'; ctx.fillRect(3, -6, 5, 12);
  ctx.fillStyle = '#f2a900'; ctx.fillRect(-6, -1.6, 12, 3.2); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-6, .8, 12, .8);
  if (v.load) { // the wreck on the back, strapped down
    drawCar(-14, 0, 0, 0, v.c.fire ? '#2a2522' : v.c.col, false, v.c.fire ? { pat: 4 } : v.c.liv);
    ctx.fillStyle = '#f2a900'; ctx.fillRect(-25.5, -10.5, 1.4, 21); ctx.fillRect(-2.5, -10.5, 1.4, 21);
  }
  // the cab: orange, a lit roof, the windscreen at the front, mirrors, an amber light bar
  ctx.fillStyle = '#e8900c'; ctx.beginPath(); ctx.roundRect(8, -10.5, 22.5, 21, [2, 5, 5, 2]); ctx.fill();
  const cab = ctx.createLinearGradient(0, -10.5, 0, 10.5); cab.addColorStop(0, 'rgba(0,0,0,.25)'); cab.addColorStop(.5, 'rgba(255,255,255,.2)'); cab.addColorStop(1, 'rgba(0,0,0,.25)');
  ctx.fillStyle = cab; ctx.beginPath(); ctx.roundRect(8, -10.5, 22.5, 21, [2, 5, 5, 2]); ctx.fill();
  ctx.fillStyle = '#18222d'; ctx.beginPath(); ctx.moveTo(29.8, -8.6); ctx.quadraticCurveTo(31.2, 0, 29.8, 8.6); ctx.lineTo(26.2, 8.2); ctx.lineTo(26.2, -8.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1b1d22'; ctx.fillRect(24, -12.8, 2.2, 2.4); ctx.fillRect(24, 10.4, 2.2, 2.4);
  ctx.fillStyle = '#202227'; ctx.fillRect(11, -8, 2.6, 16);
  for (const [yy, on] of [[-5, flash], [0, !flash], [5, flash]]) {
    ctx.fillStyle = on ? '#ffb000' : '#5a3a00'; ctx.fillRect(11.4, yy - 1.8, 1.8, 3.6);
    if (on) { const gl = ctx.createRadialGradient(12.3, yy, 0, 12.3, yy, 11); gl.addColorStop(0, 'rgba(255,176,0,.4)'); gl.addColorStop(1, 'rgba(255,176,0,0)'); ctx.fillStyle = gl; ctx.fillRect(1, yy - 11, 23, 22); }
  }
  ctx.fillStyle = '#fff3cc'; ctx.fillRect(30.4, -8.6, 1, 2.6); ctx.fillRect(30.4, 6, 1, 2.6);
  ctx.restore();
}
function drawCarAt(x, y, col, s = 1.6, liv) { ctx.save(); setT(s, 0, 0, s, x, y); drawCar(0, 0, 0, 0, col, false, liv); ctx.restore(); }
const myLivery = () => ({ pat: opts.livery, num: opts.num, model: opts.model | 0, c2: opts.col2 || null, own: 1, ns: opts.numStyle | 0, nc: opts.numCol || null, db: opts.decB | 0, ds: opts.decS | 0 }); // your car's livery (the livery editor)

const fmt = v => v == null || v === Infinity ? '--.--' : v.toFixed(2);
const spdTxt = f => opts.mph ? Math.round(f * 22 * .6214) + ' mph' : Math.round(f * 22) + ' km/h'; // (1 unit per frame = 22 km/h)
const distTxt = km => opts.mph ? (km * .6214).toFixed(1) + ' mi' : km + ' km';
// ---- UI kit: one look for every panel, label, button and notice ----
const F = (px, bold) => `${bold ? 'bold ' : ''}${px}px system-ui, sans-serif`;
const ACC = '#ffd84a', INFO = '#9cf', DIM = '#8a93a0';
let GOOD = '#4fe07a', BAD = '#ff5a4a'; // (see the colour-blind modes)
// Colour-blind modes (Options > Graphics > Colours): everything whose colour means something (up or down, faster or slower,
// the sectors, tyre wear and temperature, the racing line, the classes) in colours that stay apart for red-green
// (protanopia, deuteranopia: by far the most common) or blue-yellow (tritanopia) colour blindness, after Okabe and Ito's
// palette. good / bad: ahead, faster, in the window / behind, slower, overheating; warm: nearly too hot; cold: too cold,
// a little cold; sec: the sector boxes (fastest of anyone, your best, slower) and ink: the times on them; line: the racing
// line (full throttle, lift, brake); cls: GT3, GT4.
const CB_PAL = [
  { good: '#4fe07a', bad: '#ff5a4a', warm: '#ffb03c', cold: ['#6fb6ff', '#9fd4ff'], sec: ['#9b4dff', '#22b455', '#d4a017'], ink: ['#fff', '#fff', '#fff'], line: ['70,225,110', '255,205,50', '255,60,50'], cls: ['#e2433b', '#3fbf5f'] },
  { good: '#3fa4ff', bad: '#f26b1d', warm: '#f0e442', cold: ['#eef1f5', '#b9c2ce'], sec: ['#8e6bff', '#e6d23c', '#6f7884'], ink: ['#fff', '#1a1a1a', '#fff'], line: ['63,164,255', '240,228,66', '242,107,29'], cls: ['#f26b1d', '#3fa4ff'] },
  { good: '#26c9a0', bad: '#ff4060', warm: '#ff9ec0', cold: ['#eef1f5', '#b9c2ce'], sec: ['#e0306a', '#1fb89a', '#6f7884'], ink: ['#fff', '#fff', '#fff'], line: ['38,201,160', '240,240,240', '255,64,96'], cls: ['#ff4060', '#26c9a0'] },
];
let PAL = CB_PAL[0], cbK = 0;
function applyCB() { cbK = opts.cbMode | 0; PAL = CB_PAL[cbK] || CB_PAL[0]; GOOD = PAL.good; BAD = PAL.bad; }
function panel(x, y, w, h, r = 10) {
  ctx.fillStyle = 'rgba(10,12,18,.74)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1; ctx.stroke();
}
function txt(s, x, y, font, col, align = 'left') { ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align; ctx.fillText(s, x, y); }
function pill(text, cx, y, bg, fg, px = 17) { // a rounded notice; returns its width
  ctx.font = F(px, true); const w = ctx.measureText(text).width + 34;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(cx - w / 2, y, w, 30, 15); ctx.fill();
  txt(text, cx, y + 21, F(px, true), fg, 'center'); return w;
}
function bar(x, y, w, h, frac, col) { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(frac, 0, 1), h); }
function button(label, x, y, w, h, fn, primary) {
  const on = hovered(x, y, w, h);
  ctx.fillStyle = primary ? (on ? '#ffe57a' : ACC) : on ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.09)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  txt(label, x + w / 2, y + h / 2 + 6, F(primary ? 18 : 15, true), primary ? '#1a1a1a' : '#fff', 'center');
  hit(x, y, w, h, fn);
}
function wrapN(text, maxW, font) { ctx.font = font; let line = '', n = 0; for (const word of text.split(' ')) { const t = line ? line + ' ' + word : word; if (ctx.measureText(t).width > maxW && line) { n++; line = word; } else line = t; } return n + (line ? 1 : 0); } // (how many lines wrap() would take)
function wrap(text, x, y, maxW, lh, font, col) { // word-wrapped text; returns the y after it
  ctx.font = font; let line = '';
  for (const word of text.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (ctx.measureText(t).width > maxW && line) { txt(line, x, y, font, col); y += lh; line = word; } else line = t;
  }
  if (line) { txt(line, x, y, font, col); y += lh; }
  return y;
}

lc = mk(VW, VH); lx = lc.getContext('2d'); // night lighting layer
// ---- Light: night, sunset and dawn. The light pools and headlight beams are pre-drawn once and stamped (much cheaper
// than building gradients for every lamp every frame). Night: darkness with the lights cut out of it, then coloured light
// added on top (warm sodium lamps; bright white LED floodlights at a floodlit track like Bahrain). Sunset and dawn: no
// darkness, a colour grade instead, a low sun glowing in from one side (the side the shadows point away from), and the
// lamps and headlights just coming on.
const lightSprite = (() => { const cache = {}; return (rgb = '255,255,255') => {
  if (cache[rgb]) return cache[rgb];
  const c = mk(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.35, `rgba(${rgb},.62)`); gr.addColorStop(.7, `rgba(${rgb},.18)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return cache[rgb] = c;
}; })();
const beamSprite = (() => { const cache = {}; return (rgb = '255,255,255') => { // a headlight beam: from the car's nose (left edge, middle) forwards
  if (cache[rgb]) return cache[rgb];
  const c = mk(320, 240), g = c.getContext('2d'), gr = g.createRadialGradient(0, 120, 0, 0, 120, 320);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.5, `rgba(${rgb},.45)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 112); g.lineTo(320, 0); g.lineTo(320, 240); g.lineTo(0, 128); g.closePath(); g.fill();
  return cache[rgb] = c;
}; })();
// ---- Headlights at night (Rules > Race weekend > At night): limited headlights (a shorter beam: you only see the road a
// little way ahead; in an endurance race's night, or every night), and lamps that fade with damage: a knock to a front
// corner dims that side's lamp, a harder one sets it flickering, a big one puts it out (the beam swings over to the lamp
// that's left). The pit crew fixes them with the rest of the damage. In the dark, the AI ease off on one lamp, or none.
const HL_SIDE = ['left', 'right'];
const hlDmgOn = () => (opts.hlDmg ?? 1) === 1;
const hlShort = () => { const k = opts.hlRange ?? 1; return k === 2 || (k === 1 && !!endur); };
function hlOf(c, steady) { // each headlamp's strength (left, right), 0-1 (steady: without the flicker)
  if (!hlDmgOn() || !c || !c.dmg) return [1, 1];
  return [0, 1].map(k => {
    const d = c.dmgC ? c.dmgC[k] : c.dmg * .6; if (d < .2) return 1; if (d >= .85) return 0;
    const s = d < .6 ? 1 - (d - .2) * 1.4 : .3;
    return !steady && d > .4 && ((step + k * 13 + (c.liv && c.liv.num || 0) * 5) >> 3) % 5 === 0 ? s * .15 : s; // (a loose connection: it flickers)
  });
}
function hlBeam(L, R) { // the beam for these lamps: how far (rk), how wide (wk), pushed to the side that's working (sh), how bright (s)
  return { rk: hlShort() ? .62 : 1, wk: .65 + .35 * Math.min(L, R) / Math.max(.01, L, R), sh: (R - L) * 22, s: (L + R) / 2 };
}
function hlWarn(L) { // (each frame at night) your engineer: a headlight damaged, or gone
  if (!car || !hlDmgOn() || L < .5 || car.out || !(racing() || mode === 'quali')) return;
  const h = hlOf(car, true), said = car.hlSaid || (car.hlSaid = [0, 0]);
  h.forEach((q, k) => { const lv = q <= 0 ? 2 : q < .7 ? 1 : 0;
    if (lv > said[k]) { said[k] = lv; radio(lv === 2 ? `You've lost the ${HL_SIDE[k]} headlight! The crew can fix it at your next stop.` : `The ${HL_SIDE[k]} headlight took a knock: it's dim.`); flash = lv === 2 ? `💡 ${HL_SIDE[k].toUpperCase()} HEADLIGHT OUT` : `💡 ${HL_SIDE[k]} headlight damaged`; flashT = 120; }
    else if (lv < said[k]) said[k] = lv; });
}
defOpts('rules', 'Race weekend', 'At night', [
  { id: 'hlRange', label: 'Headlight range', vals: ['Long', 'Short in endurance races', 'Short every night'], def: 1, desc: 'Short: the beam only lights the road a little way ahead, so you have to know where the corners are (the lamp posts and the minimap help).' },
  { id: 'hlDmg', label: 'Damaged headlights', vals: OFFON, def: 1, desc: 'A knock to a front corner dims that side\'s headlight, a harder one sets it flickering, a big one puts it out (the beam swings to the lamp that\'s left). Fixed at the next stop. The AI ease off a little in the dark on one lamp, or none.' },
]);
const lampRgb = () => decoSeason() === 2 ? (T.floodlit ? '214,176,255' : '255,140,50') : T.floodlit ? '232,240,255' : '255,186,104'; // (Halloween: orange lamps, violet floodlights) // (LED floodlights, or sodium street lamps)
function lightGlows(tf, list, k) {
  if (opts.gfxLight === 0) return; // (Simple lighting: no coloured light) // the coloured light itself, added on top: lamp pools, headlight beams and lamps, tail lights
  const vr = Math.hypot(VW, VH) / zm / 2 + 300, R = T.floodlit ? 190 : 210, ls = lightSprite(lampRgb()), bs = beamSprite('255,244,214');
  setT(...tf); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = (T.floodlit ? .06 : .16) * k * (1 + .9 * wet); // (a wet track: the light reflects off it) // (floodlights overlap a lot: each adds only a little)
  for (const l of lampsNow()) if (Math.abs(l.x - cam.x) < vr && Math.abs(l.y - cam.y) < vr) { const r = l.r || R; if (l.rgb) { const a = ctx.globalAlpha; ctx.globalAlpha = Math.min(1, a * 2.2); ctx.drawImage(lightSprite(l.rgb), l.x - r, l.y - r, r * 2, r * 2); ctx.globalAlpha = a; } else ctx.drawImage(ls, l.x - r, l.y - r, r * 2, r * 2); } // (coloured: neon and tunnel lights, stronger)
  for (const c of list) {
    if (c.gone || Math.abs(c.x - cam.x) > vr || Math.abs(c.y - cam.y) > vr) continue;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    const hl = hlOf(c), hb = hlBeam(...hl); ctx.globalAlpha = .13 * k * (1 + .6 * wet) * hb.s; if (hb.s > .02) ctx.drawImage(bs, 17, -120 * hb.wk + hb.sh, 300 * hb.rk, 240 * hb.wk);                              // the beam on the road
    ctx.globalAlpha = Math.min(1, .9 * k); ctx.fillStyle = '#fff6dc';                               // the headlamps themselves
    for (const s of [-1, 1]) { const q = hl[s < 0 ? 0 : 1]; if (q < .02) continue; ctx.globalAlpha = Math.min(1, .9 * k * q); ctx.drawImage(lightSprite('255,246,220'), 13, s * 5 - 6, 12, 12); }
    ctx.globalAlpha = Math.min(1, (c.brake ? .75 : .32) * k);                                         // tail lights
    const tr = c.brake ? 13 : 8; ctx.drawImage(lightSprite('255,40,40'), -19 - tr / 2, -tr / 2, tr, tr);
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function drawNight(tf, dark, list = cars, fill = '6,10,30', k = 1) { // darkness, with the lamps and headlights cut out of it, then their light
  lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'copy';
  lx.fillStyle = `rgba(${fill},${dark})`; lx.fillRect(0, 0, VW, VH);
  lx.globalCompositeOperation = 'destination-out'; lx.setTransform(...tf);
  const vr = Math.hypot(VW, VH) / zm / 2 + 300, R = T.floodlit ? 205 : 240, hole = lightSprite(), beam = beamSprite();
  lx.globalAlpha = T.floodlit ? .9 : .85;
  for (const l of lampsNow()) if (Math.abs(l.x - cam.x) < vr && Math.abs(l.y - cam.y) < vr) { const r = l.r || R; lx.drawImage(hole, l.x - r, l.y - r, r * 2, r * 2); }
  lx.globalAlpha = 1;
  for (const c of list) {
    if (c.gone || Math.abs(c.x - cam.x) > vr || Math.abs(c.y - cam.y) > vr) continue;
    lx.save(); lx.translate(c.x, c.y); lx.rotate(c.a);
    const [hL, hR] = hlOf(c), hb = hlBeam(hL, hR); if (hb.s > .02) { lx.globalAlpha = Math.min(1, hb.s * 1.3); lx.drawImage(beam, 12, -150 * hb.wk + hb.sh, 320 * hb.rk, 300 * hb.wk); lx.globalAlpha = 1; } lx.drawImage(hole, -45, -45, 90, 90); /* (the beam: its range, and its damage) */
    lx.restore();
  }
  lx.globalCompositeOperation = 'source-over';
  setT(1, 0, 0, 1, 0, 0); ctx.drawImage(lc, 0, 0, VW, VH);
  lightGlows(tf, list, k);
}
function drawGolden(tf, over, list, sunset, k) { // sunset (or dawn) light at strength k (0-1): a colour grade, a low sun from one side, the lights coming on
  const sun = sunShadow(endur ? opts.weather : sunset ? 3 : 4) || (() => { const s = SUN[sunset ? 3 : 4], L = Math.hypot(s[0], s[1]); return { x: s[0] / L, y: s[1] / L }; })(); // (where the sun really is, or the classic one)
  setT(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = k; // the colour grade: warm and golden, or cool and pale
  ctx.fillStyle = sunset ? 'rgb(255,219,178)' : 'rgb(206,210,236)'; ctx.fillRect(0, 0, VW, VH);
  // the low sun: glowing in from the side the shadows point away from (turning with the rotating camera)
  const sa = Math.atan2(-sun.y, -sun.x) + camA, sx = VW / 2 + Math.cos(sa) * VW * .8, sy = VH / 2 + Math.sin(sa) * VH * .8;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, VW * 1.15);
  g.addColorStop(0, sunset ? 'rgba(255,176,84,.42)' : 'rgba(255,178,190,.3)');
  g.addColorStop(.5, sunset ? 'rgba(255,128,48,.12)' : 'rgba(214,196,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  const fx = VW / 2 - Math.cos(sa) * VW * .8, fy = VH / 2 - Math.sin(sa) * VH * .8; // (the far side, away from the sun: a touch dimmer and bluer)
  const g2 = ctx.createRadialGradient(fx, fy, 0, fx, fy, VW);
  g2.addColorStop(0, sunset ? 'rgba(128,112,168,1)' : 'rgba(150,160,200,1)'); g2.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = (sunset ? .32 : .22) * k; ctx.fillStyle = g2; ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = k; ctx.globalCompositeOperation = 'source-over';
  if (!sunset) { ctx.fillStyle = 'rgba(226,232,250,.05)'; ctx.fillRect(0, 0, VW, VH); } // a little morning haze
  ctx.globalAlpha = 1;
  lightGlows(tf, list, (over ? .25 : sunset ? .5 : .35) * k); // (the lights coming on)
}
// Headlights (Options > Graphics > Headlights): each driver switches theirs on at their own moment as the light fades
// (at dusk, through an endurance race's sunset, in the rain), with a flick or two, and off again as it lightens. The
// safety car, the pace car and the service vehicles always have theirs on.
function lightLevel(w) { // how dark it is, 0 broad daylight to 1 night
  if (w === 2) return 1;
  if (endur) { const t = step > GO ? (step - GO) / 60 / endur.total : 0, ramp = (a, b) => clamp((t - a) / (b - a), 0, 1); return Math.min(1, Math.max(ramp(.64, .84), .55 * ramp(.38, .6)) + (w === 1 ? .3 : 0)); }
  return w === 3 || w === 4 ? .55 : w === 5 ? .5 : w === 1 ? .3 + .4 * rainNow : 0;
}
function lightsTick(L) {
  for (const c of cars) {
    if (c.lightT == null) c.lightT = rnd(.1, .42);
    const want = L > c.lightT + (c.lightsOn ? -.04 : 0);
    if (want !== !!c.lightsOn) { c.lightsOn = want; c.flickUntil = want && step > GO ? step + 16 : 0; }
  }
}
const litNow = c => c.lightT == null || (!!c.lightsOn && !(c.flickUntil > step && (step >> 2) % 2 === 1)); // (flicking on: on, off, on)
function drawLighting(tf, over, list, focus) {
  const w = T.nightRace && opts.weather === 1 ? 2 : opts.weather; // (a night race in the rain: still dark)
  hlWarn(lightLevel(w)); // (a headlight damaged, or out: your engineer says)
  if ((opts.autoLights ?? 1) === 1) {
    lightsTick(lightLevel(w)); list = list.filter(litNow);
    if (w === 1 && !endur && list.length) { lightGlows(tf, list, .38); return; } // (rain in the day: lights on, no darkness)
  }
  if (w === 2) { drawNight(tf, over ? .5 : .82, list); return; }
  if (endur) { // an endurance race: day, then a golden sunset, then night, as the clock runs down
    const t = step > GO ? (step - GO) / 60 / endur.total : 0, ramp = (a, b) => clamp((t - a) / (b - a), 0, 1);
    const sK = ramp(.38, .6) * (1 - ramp(.66, .82)), nK = ramp(.64, .84);
    if (nK > 0) drawNight(tf, (over ? .5 : .82) * nK, list, '6,10,30', nK);
    if (sK > 0) drawGolden(tf, over, list, true, sK);
    if (w !== 5) return;
  } else if (w === 3 || w === 4) { drawGolden(tf, over, list, w === 3, 1); return; }
  if (w === 5) { // fog: you can only see what's near you
    lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'source-over';
    lx.fillStyle = `rgba(206,210,216,${over ? .45 : .86})`; lx.fillRect(0, 0, VW, VH);
    if (focus && !over) {
      lx.globalCompositeOperation = 'destination-out'; lx.setTransform(...tf);
      const r = 430, g = lx.createRadialGradient(focus.x, focus.y, 60, focus.x, focus.y, r);
      g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.6, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lx.fillStyle = g; lx.beginPath(); lx.arc(focus.x, focus.y, r, 0, 7); lx.fill();
    }
    lx.globalCompositeOperation = 'source-over';
    setT(1, 0, 0, 1, 0, 0); ctx.drawImage(lc, 0, 0, VW, VH);
  }
}

