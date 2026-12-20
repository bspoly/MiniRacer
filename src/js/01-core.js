window.__loaded = false; // (a load failure shows a message instead of a blank screen)
addEventListener('error', function early(e) { if (window.__loaded) { removeEventListener('error', early); return; } const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:auto 0 0 0;padding:14px;background:#b3261e;color:#fff;font:14px system-ui,sans-serif;z-index:9'; d.textContent = 'Mini Racer failed to load: ' + e.message + ' (line ' + e.lineno + '). Try reloading, or an older version from the versions folder.'; document.body.appendChild(d); });
const cv = document.getElementById('c'); let ctx = cv.getContext('2d'); // (let: a picture to share is drawn with the same kit, onto a canvas of its own)
// The game draws in logical units: always 640 high, and as wide as the window's shape allows (so a wide screen
// shows more track). PX = real pixels per unit, so everything is drawn sharp at any size. F toggles fullscreen.
let VW = 1000, VH = 640, PX = 1, lc = null, lx = null; // (lc: the night-lighting layer, sized to match)
function fitScreen() {
  if (!(innerWidth > 0 && innerHeight > 0)) return; // (a hidden or minimised window: keep the size we had)
  const ww = innerWidth, wh = innerHeight, asp = Math.max(1.35, Math.min(2.4, ww / wh));
  VW = Math.round(640 * asp);
  const cssH = Math.min(wh, ww / asp), dpr = devicePixelRatio || 1;
  cv.style.width = cssH * asp + 'px'; cv.style.height = cssH + 'px';
  PX = cssH * dpr / 640; cv.width = Math.round(VW * PX); cv.height = Math.round(VH * PX);
  if (lc) { lc.width = VW; lc.height = VH; }
}
addEventListener('resize', fitScreen);
const setT = (a, b, c, d, e, f) => ctx.setTransform(a * PX, b * PX, c * PX, d * PX, e * PX, f * PX); // (in logical units)
function toggleFullscreen() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} }
const GAME_V = 'v103'; // (the version: on the menu, in error reports and saves)
const TW = 130;                          // track width
let PIT_W = 60; const PIT_W0 = 60, PIT_OFF = TW / 2 + 64; // pit lane width (this track's: see pitPlan; the standard one), and its centre offset from the track centreline
const AI_CORNER = .065, AI_DECEL = .22;   // AI corner speed per px of turn radius, and the braking it plans for
const AI_FOLLOW = 18;                        // how much further back the AI starts backing off, per unit of closing speed
const TYRE_LIFE = [0, 6, 3.5], WEAR_NAMES = ['Off', 'Normal', 'High']; // laps of clean driving until tyres are ~30%
const PIT_STEP = 12, PIT_TIME = 180;      // spacing of pit-lane path points (px), and pit stop length (frames)
const QUALI_LAPS = 3;                     // laps in your qualifying session (best one counts)
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---- Options: everything you can adjust, in one list. The menu's Rules and Options tabs are drawn from it, and each part
// of the game adds its own (defOpts). An option: id (its key in opts), label, desc (a line of help), then either vals (named
// choices: the index is stored) or rng [min, max, step] with fmt (a number), and def (the default). Optional: en() (greyed
// out when it doesn't apply), ch(d) (runs after a change), val() + set(d) (the few that aren't a plain value), act() + btn
// (a button), pre { preset name: value } (for the tab's presets; otherwise the default), next (takes effect next race).
const OPTS = [], OFFON = ['Off', 'On'], HIDESHOW = ['Hidden', 'Shown'];
function defOpts(tab, cat, sec, list) { for (const o of list) OPTS.push({ tab, cat, sec, ...o }); }

// ---- Track definitions ----
const unpackWp = s => s.match(/.{6}/g).map(t => [parseInt(t.slice(0, 3), 36), parseInt(t.slice(3), 36)]); // (a long traced track, packed)
const TRACKS = [
  { name: 'Green Valley', scenery: 'trees', street: [9, 11], runoff: 170,
    wp: [[300,1300],[1100,1300],[1800,1300],[2100,1150],[2150,900],[2100,550],[1900,320],[1700,420],[1650,700],[1450,820],
         [1300,700],[1150,820],[900,700],[800,450],[600,300],[350,350],[200,600],[250,900],[200,1150]].map(([x, y]) => [x * 1.5, y * 1.5]),
    pal: { asph: '#46464b', run: '#3f8f35', runSp: '#48a03c', grav: '#cbb27f', out: '#24521f', outSp: '#2a5a24', wall: '#d8d8d8' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Downtown', scenery: 'city', street: 'all', runoff: 40,
    wp: [[400,1700],[1600,1700],[2600,1700],[2800,1500],[2800,1100],[2600,900],[2000,900],[1800,700],[1800,400],[1600,250],
         [1000,250],[800,450],[800,800],[600,1000],[400,1000],[250,1200],[250,1500]],
    pal: { asph: '#3a3a40', run: '#77777c', runSp: '#6e6e73', grav: '#cbb27f', out: '#2b2b31', outSp: '#323238', wall: '#e6e6e6' },
    names: ['Asphalt', 'Kerb', 'Pavement', 'Gravel'] },
  { name: 'Desert Loop', scenery: 'desert', street: null, runoff: 210, start: 24, // start further along so the pit lane is on the straight
    wp: [[400,1500],[1400,1600],[2400,1500],[3000,1100],[2900,600],[2400,400],[1900,700],[1500,500],[1000,300],[500,500],[300,900],[250,1200]],
    pal: { asph: '#4a4644', run: '#d2ad6e', runSp: '#c49c5c', grav: '#efd9a4', out: '#b07d44', outSp: '#a37240', wall: '#2a2a2a' },
    names: ['Asphalt', 'Kerb', 'Dirt', 'Sand'] },
  { name: 'Harbour Point', scenery: 'coast', street: [5, 6], runoff: 150, start: 24, // walled esses up the hillside
    wp: [[400,1650],[1500,1650],[2500,1650],[2950,1500],[3050,1150],[2800,900],[3000,650],[2850,420],[2650,250],
         [2400,400],[2100,700],[1700,600],[900,500],[550,400],[350,650],[450,950],[350,1200],[300,1450]],
    lagoon: [1700, 1080, 650, 230], // infield lagoon: centre x, y and radii (same coordinates as wp)
    pal: { asph: '#4a4a50', run: '#6f9d43', runSp: '#7aa94d', grav: '#e3d3a4', out: '#9c9a5a', outSp: '#a8a664', wall: '#f0f0f0' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Maple Ridge', scenery: 'autumn', street: [10, 11], runoff: 150, start: 24, // clockwise; walled chicane at the bottom
    wp: [[500,300],[1600,300],[2700,300],[3100,450],[3150,800],[2900,1050],[3050,1300],[2850,1550],[2600,1750],
         [2350,1600],[2000,1650],[1800,1500],[1550,1650],[900,1700],[500,1550],[350,1200],[600,900],[350,600]],
    lagoon: [1700, 1000, 650, 240], // forest lake
    pal: { asph: '#47474c', run: '#6d8f3a', runSp: '#7a9a45', grav: '#cbb27f', out: '#5e6b2e', outSp: '#6a7735', wall: '#dcdcdc' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Vineyard Hills', scenery: 'vineyard', street: [14, 15], runoff: 150, start: 24, // clockwise; walled hilltop village
    wp: [[400,300],[1500,300],[2600,300],[3050,430],[3250,800],[3150,1250],[2900,1650],[2450,1900],[1700,1950],[1100,1900],
         [750,1750],[750,1450],[1150,1350],[1750,1400],[2250,1200],[2150,850],[1600,800],[1000,850],[500,900],[300,600]].map(([x, y]) => [x * .88, y * .88]),
    pal: { asph: '#48474a', run: '#8c9c4a', runSp: '#97a655', grav: '#d9c28f', out: '#a08a5c', outSp: '#94804f', wall: '#e8e2d4' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Monte Carlo', elw: [8, 8, 8, 10, 25, 38, 45, 48, 48, 42, 35, 28, 22, 18, 15, 12, 8, 6, 6, 5, 4, 4, 4, 4, 3, 3, 2, 2, 2, 3, 3, 5], cn: [[3, 'Sainte Devote'], [5, 'Beau Rivage'], [6, 'Massenet'], [8, 'Casino Square'], [9, 'Mirabeau'], [12, 'Grand Hotel Hairpin'], [15, 'Mirabeau Bas'], [16, 'Portier'], [18, 'The Tunnel'], [22, 'Nouvelle Chicane'], [25, 'Tabac'], [27, 'Swimming Pool'], [30, 'La Rascasse'], [31, 'Anthony Noghes']], scenery: 'monaco', street: 'all', runoff: 40, start: 24, // clockwise street circuit round the harbour
    wp: [[400,1900],[400,1150],[400,400],                          // start straight (pits on the harbour side)
         [600,180],[1100,160],[1650,100],                         // Sainte Devote, up Beau Rivage
         [2050,-80],[2400,-150],[2700,-60],                       // Massenet, Casino Square
         [2850,200],[2880,520],[2920,760],[3050,860],[3180,770],[3220,560], // Mirabeau, Grand Hotel hairpin
         [3320,380],[3500,380],[3600,650],[3600,1250],[3420,1700], // Mirabeau bas, Portier, seafront curve
         [3000,1950],[2650,1980],[2480,1880],[2300,1980],         // Nouvelle Chicane
         [1950,1900],[1700,1800],[1500,1880],[1250,1880],[1050,1800], // Tabac, Swimming Pool
         [800,1850],[650,2100],[480,2200]].map(([x, y]) => [x * .85, y * .85]), // Rascasse, Anthony Noghes
    lagoon: [1530, 1062, 850, 357], shore: [170, 166, 156], sea: [3222, 1828], // harbour (stone quay); open sea east and south
    pal: { asph: '#3c3c42', run: '#7d7a78', runSp: '#74716f', grav: '#cbb27f', out: '#bdb2a0', outSp: '#b3a894', wall: '#ececec' },
    names: ['Asphalt', 'Kerb', 'Pavement', 'Gravel'] },
  { name: '6ix7seven', cnFill: true, cn: [[1, 'Top Bar'], [4, 'The Stem'], [11, 'The Bowl'], [16, 'The Bridge'], [20, 'The Foot'], [23, 'The Diagonal'], [25, 'Seven Corner']], scenery: 'hoops', street: null, runoff: 55, start: 24, // the track spells "67"; the 6's loop crosses itself on a bridge
    wp: [[4000,700],[3200,700],[2400,700],                                   // the 7's top bar (start straight)
         [1700,780],[1250,1050],[980,1500],[900,2000],[960,2450],             // the 6: curving stem...
         [1437,3502],[1900,3670],[2409,3459],[2620,2950],[2409,2441],[1900,2230],[1391,2441],[1223,2704], // ...under the bridge and round the bowl
         [1000,3300],[1000,3800],                                             // over the bridge, crossing the stem
         [1300,4250],[2000,4400],[2700,4350],[3100,4150],                     // along the bottom to the 7's foot
         [3400,3450],[3800,2350],[4150,1400],[4380,780]].map(([x, y]) => [x * .62, y * .62]), // up the 7's diagonal to a sharp corner
    bridge: [14, 16, 6, 8], // waypoint ranges of the bridge (upper road) and of the road passing under it
    pal: { asph: '#44434a', run: '#5da347', runSp: '#68ad51', grav: '#d9c28f', out: '#3f7d34', outSp: '#46873a', wall: '#f0f0f0' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Jeddah Corniche', cn: [[4, 'Turn 1 Chicane'], [8, 'The Esses'], [12, 'Banked Turn 13'], [18, 'The Corniche'], [26, 'Final Hairpin']], scenery: 'corniche', street: 'all', runoff: 40, start: 24, // fast, flowing, walled; anticlockwise
    wp: [[600,1500],[1500,1500],[2400,1500],                                  // start straight
         [2800,1500],[2950,1390],[3120,1440],                                 // T1-T2 chicane
         [3420,1360],[3680,1460],[3940,1340],[4200,1440],[4470,1310],         // the fast esses
         [4700,1100],[4760,800],[4560,600],                                   // the big banked left (T13)
         [4200,600],[3800,700],[3400,600],[3000,690],[2600,590],[2200,670],[1800,580],[1400,650],[1000,570], // flat-out kinks along the sea
         [650,640],[430,850],[380,1150],[460,1400]],                          // the final hairpin onto the straight
    lagoon: [2600, 1050, 1600, 210], shore: [170, 166, 156], seaN: 420, // the marina inside, the Red Sea along the north side
    pal: { asph: '#3d3d43', run: '#86827a', runSp: '#7c7870', grav: '#cbb27f', out: '#d8cdb8', outSp: '#cfc3ac', wall: '#f2f2f2' },
    names: ['Asphalt', 'Kerb', 'Pavement', 'Gravel'] },
  { name: 'Suzuka', elw: [52, 50, 46, 40, 40, 44, 48, 52, 56, 60, 60, 57, 54, 52, 50, 48, 47, 46, 46, 48, 52, 58, 62, 62, 60, 57, 54, 52, 50, 50, 51, 52, 52], cn: [[3, 'First Curve'], [6, 'S Curves'], [9, 'Dunlop'], [10, 'Degner 1'], [11, 'Degner 2'], [18, 'Hairpin'], [21, 'Spoon Curve'], [25, 'Back Straight'], [27, '130R'], [29, 'Casio Triangle'], [32, 'Final Curve']], scenery: 'suzuka', street: null, runoff: 140, start: 24, pitSide: 1, fig8: true, // a figure of eight: the back straight crosses the track on a bridge
    wp: [[4500,900],[4500,1500],[4500,2100],                                  // the main straight (pits on the infield)
         [4420,2420],[4150,2580],                                              // turns 1 and 2
         [3850,2430],[3600,2600],[3350,2430],[3100,2600],                      // the Esses
         [2880,2380],[2850,2050],[2700,1700],                                  // Dunlop, Degner 1 and 2
         [2400,1350],[2100,1050],                                              // under the bridge
         [1750,800],[1300,650],[850,560],                                      // the long run to the hairpin
         [520,660],[450,900],[620,1120],                                       // the hairpin
         [1000,1400],[1300,1750],[1700,1900],[2050,1750],                      // Spoon
         [2250,1500],[2550,1150],[2850,850],                                   // the back straight, over the bridge
         [3200,600],                                                           // 130R
         [3550,520],[3700,420],[3870,500],                                     // the chicane
         [4250,560],[4470,700]].map(([x, y]) => [x * .85, y * .85]),          // the last curve onto the straight
    bridge: [24, 25, 11, 12], wheel: [3145, 1615, 150], // the back straight is the bridge; a Ferris wheel on the infield
    pal: { asph: '#44444a', run: '#4a9a3f', runSp: '#55a64a', grav: '#d8c89a', out: '#2f6a2a', outSp: '#357330', wall: '#e2e2e2' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  // Bahrain (Sakhir), to scale: traced from the official map at 1 px = 0.5 m (5.41 km, 15 turns). The only change is the
  // middle of the T10-T11 straight, lowered ~17 m so the T8-T9 leg has room between it and T7-T8 at this track width.
  // Waypoints every 20 m (3 samples each); the pits on the outside of the main straight, as they really are.
  { name: 'Bahrain', el: '0l0i0e0a080602000000000204080a0c0e0g0g0i0n0s0z141b1f1l1p1v1z232529292a2b2c292724201w1s1n1i1e150y0t0o0i0h0g0f0h0j0l0m0n0l0k0j0j0j0i0h0i0j0m0q0s0s0s0p0m0l0k0i0h0g0g0g0j0p0w12181f1j1p1v22262c2f2i2e2a241v1n1j1f18140z0w0t0r0q0o0m0k0k0h0f0c090604020100050b0g0l0o', cnNum: true, scenery: 'bahrain', street: null, runoff: 120, start: 3, per: 3, pitSide: -1, fitRunoff: true, paved: true, floodlit: true, // clockwise; a night race under LED floodlights
    wp: unpackWp('0s31af0qz1af0pv1af0or1af0nn1af0mj1af0lf1af0kb1af0j71af0i31af0gz1af0fv1af0er1ae0dn1ae0cj1ae0bf1ae0ab1ae0971ae0841ae0701ad05w1ae04s1ae03o1af02k1af01i1a501d19502218a02t17g03j16m04315o04114k03o13j03912i02u11g02h10f02a0zc02c0y802g0x402l0w002q0ux02w0tt0310sp0360rm03b0qi03g0pf03l0ob03q0n703v0m40400l00450jw04b0it04h0hp04m0gm04s0fi04x0ef0520db0570c705c0b405h0a005n08w05t07t05z06p06505m06f04j07503r08803m09a03x0a704k0ax05e0bj06c0c60780cx0820dp08u0ei09l0fc0ac0g50b30gz0bu0hu0cj0ir0d60js0dl0ku0dx0lv0ec0mq0f10na0fz0nk0h10nj0i50nd0j90n80kd0na0lg0no0mi0od0nc0p70o20q30or0r00pe0rw0q10st0qn0tq0ra0un0rx0vk0sk0wh0t60xc0tv0xt0uu0x80vp0w50vy0v10vw0ty0vr0su0vn0rq0vi0qn0vd0pj0v90of0v40nc0v00m80uv0l40ur0k00um0ix0ui0ht0ue0gp0ua0fl0u70ei0u90df0ul0ci0v60bq0vz0b30wv0ah0xt0ap0ys0bs0z10cw0z70dz0zc0f30zi0g60zo0ha0zu0id0zz0jh1020kl1060lp1090mt10c0nx10e0p010h0q410j0r810k0sc10k0tg10j0uk10i0vo10g0ws10e0xw10c0z010910410611710212b0zz13f0zw14j0zt15n0zq16r0zn17v0zl18y0zk1a20zk1b60zk1ca0zj1de0ze1ea0ys1er0xt1ex0wp1ex0vl1em0uj1e70ti1do0sj1cz0ro1c60qw1ba0q81ac0po19b0p91890ox1760ol1640oa1540nt1470n613e0mf12q0lj12a0ki11x0jg11o0ie11m0ha11t0g71260f512l0e41310d313g0c213w0b114c0a114w09215l08716g07i17f07018j06z19i07g1ab0881ay0941bk0a21c60az1cs0bx1dd0cv1dy0ds1ej0er1f40fo1fp0gn1ga0hl1gu0ij1hf0jh1i00kf1ik0ld1j50mc1jp0na1ka0o81kv0p61lf0q51m00r31mk0s11n50t01np0ty1oa0uw1ov0vu1pg0ws1q00xr1ql0yp1r60zn1rq10l1sb11j1sw12h1ti13f1u314d1uo15a1v91681vq1791vk18b1uq1901tp19g1so19u1rl1a51qh1a81pe1a81oa1a91n61a91m21aa1ky1aa1ju1aa1iq1ab1hm1ab1gi1ac1fe1ac1ea1ac1d61ac1c21ac1ay1ad19u1ad18q1ad17m1ad16i1ad15e1ad14a1ae1361ae1221ad10y1ae0zu1ae0yr1ae0xn1ae0wj1ae0vf1af0ub1af0t71af'),
    roads: ['3403350336033703380339033a033b033c033d033e033f033g033h033i033j033k0330043104320433043404350436043704380439043a043b043c043d043e043f043g043h043i043j043k043l043m043n043o042y052z0530053105320533053405350536053705380539053a053b053c053d053e053f053g053h053i053j053k053l053m053n053o053p053q053r052w062x062y062z063006310632063306340635063j063k063l063m063n063o063p063q063r063s063t062u072v072w072x072y072z07300731073o073p073q073r073s073t073u073v072s082t082u082v082w082x082y083r083s083t083u083v083w083x082r092s092t092u092v092w093t093u093v093w093x093y092p0a2q0a2r0a2s0a2t0a2u0a2v0a3v0a3w0a3x0a3y0a3z0a4m0a4n0a4o0a4p0a4q0a4r0a2o0b2p0b2q0b2r0b2s0b2t0b3w0b3x0b3y0b3z0b400b410b4k0b4l0b4m0b4n0b4o0b4p0b4q0b4r0b4s0b4t0b2m0c2n0c2o0c2p0c2q0c2r0c3x0c3y0c3z0c400c410c420c4i0c4j0c4k0c4l0c4m0c4n0c4o0c4p0c4q0c4r0c4s0c4t0c4u0c4v0c2l0d2m0d2n0d2o0d2p0d2q0d3z0d400d410d420d430d4g0d4h0d4i0d4j0d4k0d4l0d4m0d4r0d4s0d4t0d4u0d4v0d4w0d4x0d2j0e2k0e2l0e2m0e2n0e2o0e400e410e420e430e440e4f0e4g0e4h0e4i0e4j0e4k0e4t0e4u0e4v0e4w0e4x0e4y0e4z0e2h0f2i0f2j0f2k0f2l0f2m0f2n0f410f420f430f440f450f4e0f4f0f4g0f4h0f4i0f4v0f4w0f4x0f4y0f4z0f500f510f2g0g2h0g2i0g2j0g2k0g2l0g420g430g440g450g460g470g4c0g4d0g4e0g4f0g4g0g4h0g4x0g4y0g4z0g500g510g520g530g2e0h2f0h2g0h2h0h2i0h2j0h430h440h450h460h470h480h490h4a0h4b0h4c0h4d0h4e0h4f0h4g0h4z0h500h510h520h530h540h550h2c0i2d0i2e0i2f0i2g0i2h0i2i0i440i450i460i470i480i490i4a0i4b0i4c0i4d0i4e0i500i510i520i530i540i550i560i570i2a0j2b0j2c0j2d0j2e0j2f0j2g0j470j480j490j4a0j4b0j4c0j4d0j510j520j530j540j550j560j570j580j590j1e0k290k2a0k2b0k2c0k2d0k2e0k520k530k540k550k560k570k580k590k5a0k1f0l270l280l290l2a0l2b0l2c0l2d0l520l530l540l550l560l570l580l590l5a0l5b0l5c0l1f0m1g0m1h0m250m260m270m280m290m2a0m2b0m520m530m540m580m590m5a0m5b0m5c0m5d0m5e0m1g0n1h0n1i0n1j0n230n240n250n260n270n280n290n510n520n530n540n5a0n5b0n5c0n5d0n5e0n5f0n5g0n1h0o1i0o1j0o1k0o1l0o210o220o230o240o250o260o270o510o520o530o540o5c0o5d0o5e0o5f0o5g0o5h0o1i0p1j0p1k0p1l0p1m0p1z0p200p210p220p230p240p250p500p510p520p530p5e0p5f0p5g0p5h0p5i0p5j0p1i0q1j0q1k0q1l0q1m0q1n0q1o0q1x0q1y0q1z0q200q210q220q230q240q4y0q4z0q500q510q520q530q5f0q5g0q5h0q5i0q5j0q5k0q5l0q1k0r1l0r1m0r1n0r1o0r1p0r1q0r1r0r1s0r1t0r1u0r1v0r1w0r1x0r1y0r1z0r200r210r220r4w0r4x0r4y0r4z0r500r510r520r5h0r5i0r5j0r5k0r5l0r5m0r5n0r1m0s1n0s1o0s1p0s1q0s1r0s1s0s1t0s1u0s1v0s1w0s1x0s1y0s1z0s200s4t0s4u0s4v0s4w0s4x0s4y0s4z0s500s5j0s5k0s5l0s5m0s5n0s5o0s1o0t1p0t1q0t1r0t1s0t1t0t1u0t1v0t1w0t1x0t4r0t4s0t4t0t4u0t4v0t4w0t4x0t4y0t5l0t5m0t5n0t5o0t5p0t5q0t1s0u1t0u4q0u4r0u4s0u4t0u4u0u4v0u4w0u4p0v4q0v4r0v4s0v4t0v4u0v4o0w4p0w4q0w4r0w4s0w4n0x4o0x4p0x4q0x4r0x4n0y4o0y4p0y4q0y4m0z4n0z4o0z4p0z4m104n104o103j113k113l113m113n113o114l114m114n114o113g123h123i123j123k123l123m123n123o123p123q124l124m124n123e133f133g133h133i133j133k133l133m133n133o133p133q133r134k134l134m134n13351436143714381439143a143b143c143d143e143f143g143h143i143j143o143p143q143r143s144k144l144m142q152r152s152t152u152v152w152x152y152z1530153115321533153415351536153715381539153a153b153c153d153e153f153g153p153q153r153s153t154j154k154l154m152i162j162k162l162m162n162o162p162q162r162s162t162u162v162w162x162y162z1630163116321633163416351636163716381639163a163b163c163d163e163q163r163s163t163u164j164k164l164m162m172n172o172p172q172r172s172t172u172v172w172x172y172z1730173117321733173417351736173717381739173q173r173s173t173u173v174i174j174k174l172o182p182q182r182s182t183q183r183s183t183u183v183w184i184j184k184l182d193r193s193t193u193v193w193x194h194i194j194k192c1a3r1a3s1a3t1a3u1a3v1a3w1a3x1a3y1a4h1a4i1a4j1a4k1a2b1b3r1b3s1b3t1b3u1b3w1b3x1b3y1b3z1b401b4h1b4i1b4j1b2b1c3r1c3s1c3t1c3u1c3x1c3y1c3z1c401c411c4g1c4h1c4i1c4j1c2a1d2b1d3s1d3t1d3u1d3y1d3z1d401d411d421d4g1d4h1d4i1d2a1e2b1e3s1e3t1e3u1e3z1e401e411e421e431e441e4f1e4g1e4h1e4i1e2a1f2b1f3s1f3t1f3u1f3v1f401f411f421f431f441f451f461f4e1f4f1f4g1f4h1f2a1g2b1g3t1g3u1g3v1g421g431g441g451g461g471g481g491g4a1g4b1g4c1g4d1g4e1g4f1g4g1g4h1g2a1h2b1h3t1h3u1h3v1h3w1h431h441h451h461h471h481h491h4a1h4b1h4c1h4d1h4e1h4f1h4g1h2a1i2b1i2c1i3u1i3v1i3w1i461i471i481i491i4a1i4b1i4c1i4d1i4e1i4f1i2b1j2c1j3u1j3v1j3w1j3x1j2c1k2d1k3v1k3w1k3x1k2d1l3v1l3w1l3x1l3y1l3w1m3x1m3y1m3z1m3w1n3x1n3y1n3z1n3x1o3y1o3z1o401o3y1p3z1p401p3y1q3z1q401q411q3z1r401r411r421r3z1s401s411s421s401t411t421t431t411u421u431u441u411v421v431v441v451v421w431w441w451w461w431x441x451x461x441y451y461y471y451z461z471z481z462047204820492046214721482149214a214722482249224a224b22482349234a234b234c2349244a244b244c244d244a254b254c254d254e254b264c264d264e264f264c274d274e274f274g274d284e284f284g284h284e294f294g294h294i294f2a4g2a4h2a4i2a4j2a4g2b4h2b4i2b4j2b4k2b4h2c4i2c4j2c4k2c4l2c4i2d4j2d4k2d4l2d4m2d4j2e4k2e4l2e4m2e4n2e4k2f4l2f4m2f4n2f4o2f4l2g4m2g4n2g4o2g4p2g4m2h4n2h4o2h4p2h4q2h4n2i4o2i4p2i4q2i4r2i4o2j4p2j4q2j4r2j4s2j4p2k4q2k4r2k4s2k4t2k4q2l4r2l4s2l4t2l4r2m4s2m4t2m4u2m4s2n4t2n4u2n4t2o4u2o4u2p4v2p4v2q6a3g6b3h6c3i6d3i6e3j6f3j6g3k6h3l6i3l6j3m6k3n6l3n6m3o6n3p6o3p6p3q6q3r6r3r6r3s6s3s6s3t6t3u6t3v6u3w6u3x6v3z6v406v410f420g420h420i420f430g430h430i430j430k430l436w430f440g440h440i440j440k440l440m440n446w440i450j450k450l450m450n450o450p450q456w450k460l460m460n460o460p460q460r460s466w460n470o470p470q470r470s470t470u476w470p480q480r480s480t480u480v480w480r490s490t490u490v490w490x490y490t4a0u4a0v4a0w4a0x4a0y4a0z4a104a6x4a0v4b0w4b0x4b0y4b0z4b104b114b124b6x4b0x4c0y4c0z4c104c114c124c134c144c6x4c0z4d104d114d124d134d144d154d164d6x4d114e124e134e144e154e164e174e184e6x4e134f144f154f164f174f184f164g174g184g194g6w4g184h194h6w4h184i6w4i174j6v4j174k6u4k164l6s4l6t4l174m6q4m6r4m174n6o4n6p4n184o6m4o6n4o194p6k4p6l4p1a4q6i4q6j4q1b4r1c4r6g4r6h4r1c4s1d4s6e4s6f4s1e4t1h4t6b4t6c4t6d4t1e4u1f4u1g4u1h4u1i4u1j4u1k4u1l4u1m4u694u6a4u6w4u6x4u6y4u6z4u704u714u724u734u744u1c4v1d4v1e4v1f4v1g4v1h4v1i4v1j4v1k4v1l4v1m4v624v634v644v654v664v674v684v6z4v704v714v724v734v744v754v764v1a4w1b4w1c4w1d4w1e4w1f4w1g4w1h4w1k4w1l4w1m4w1n4w1o4w1p4w1q4w1r4w1s4w1t4w1u4w1v4w1w4w1x4w1y4w1z4w204w214w224w234w244w254w264w274w284w294w2a4w2b4w2c4w2d4w2e4w2f4w2g4w2h4w2i4w2j4w2k4w2l4w2m4w2n4w2o4w2p4w2q4w2r4w2s4w2t4w2u4w2v4w2w4w2x4w2y4w2z4w304w314w324w334w344w354w364w374w384w394w3a4w3b4w3c4w3d4w3e4w3f4w3g4w3h4w3i4w3j4w3k4w3l4w3m4w3n4w3o4w3p4w3q4w3r4w3s4w3t4w3u4w3v4w3w4w3x4w3y4w3z4w404w414w424w434w444w454w464w474w484w494w4a4w4b4w4c4w4d4w4e4w4f4w4g4w4h4w4i4w4j4w4k4w4l4w4m4w4n4w4o4w4p4w4q4w4r4w4s4w4t4w4u4w4v4w4w4w4x4w714w724w734w744w754w764w774w784w794w184x194x1a4x1b4x1c4x1d4x1e4x734x744x754x764x774x784x794x7a4x7b4x164y174y184y194y1a4y1b4y1c4y764y774y784y794y7a4y7b4y7c4y7d4y144z154z164z174z184z194z1a4z784z794z7a4z7b4z7c4z7d4z7e4z7f4z1350145015501650175018507a507b507c507d507e507f507g507h501251135114511551165117517d517e517f517g517h517i51115212521352145215527e527f527g527h527i527j52105311531253135314537g537h537i537j537k530z5410541154125413547h547i547j547k547l540y550z551055115512557i557j557k557l550y560z56105611567j567k567l567m560x570y570z5710577j577k577l577m570x580y580z587k587l587m587n580x590y590z597k597l597m597n590x5a0y5a0z5a0x5b0y5b0z5b0x5c0y5c0z5c0y5d0z5d0z5e105f125j125k135k125l135l145l125m135m145m155m125n135n145n155n165n135o145o155o165o175o7d5o7e5o7f5o145p155p165p175p185p195p7b5p7c5p7d5p7e5p7f5p7g5p155q165q175q185q195q1a5q1b5q785q795q7a5q7b5q7c5q7d5q7e5q7f5q175r185r195r1a5r1b5r1c5r1d5r755r765r775r785r795r7a5r7b5r7c5r7d5r185s195s1a5s1b5s1c5s1d5s1e5s1f5s725s735s745s755s765s775s785s795s7a5s7b5s1a5t1b5t1c5t1d5t1e5t1f5t1g5t1h5t1i5t1j5t6y5t6z5t705t715t725t735t745t755t765t775t785t795t1c5u1d5u1e5u1f5u1g5u1h5u1i5u1j5u1k5u1l5u1m5u1n5u6t5u6u5u6v5u6w5u6x5u6y5u6z5u705u715u725u735u745u755u765u1f5v1g5v1h5v1i5v1j5v1k5v1l5v1m5v6w5v6x5v6y5v6z5v705v715v725v',
            '1j4p1u4p1v4p1w4p1x4p1y4p1z4p204p214p224p234p244p254p264p274p284p294p2a4p2b4p2c4p2d4p2e4p2f4p2g4p2h4p2i4p2j4p2k4p2l4p2m4p2n4p2o4p2p4p2q4p2r4p2s4p2t4p2u4p2v4p2w4p2x4p2y4p2z4p304p314p324p334p344p354p364p374p384p394p3a4p3b4p3c4p3d4p3e4p3f4p3g4p3h4p3i4p3j4p3k4p3l4p3m4p3n4p3o4p3p4p3q4p3r4p3s4p3t4p3u4p3v4p3w4p3x4p3y4p3z4p404p414p424p434p444p454p464p474p484p494p4a4p4b4p4c4p4d4p4e4p4f4p4g4p4h4p4i4p4j4p4k4p4l4p4m4p4n4p4o4p4p4p4q4p4r4p4s4p4t4p4u4p4v4p4w4p4x4p4y4p4z4p504p514p524p534p544p554p564p574p584p594p5a4p5b4p5c4p5d4p5e4p5f4p5g4p5h4p5i4p5j4p5k4p5l4p5m4p5n4p5o4p5p4p5q4p5r4p5s4p5t4p5u4p5v4p5w4p5x4p5y4p5z4p604p614p624p634p644p654p664p674p684p694p6a4p6b4p6c4p6d4p6e4p6f4p6g4p6h4p6i4p6n4p6o4p6p4p6q4p6r4p6s4p6t4p6u4p6v4p6w4p6x4p6y4p6z4p704p714p724p734p744p754p764p774p784p794p7a4p7b4p7c4p7d4p7e4p7f4p7g4p7h4p7i4p7j4p7k4p7l4p7m4p7n4p7o4p7p4p7q4p7r4p7s4p7t4p7u4p7v4p7w4p7x4p7y4p7z4p804p814p824p834p894p8a4p8b4p8c4p8d4p8e4p8f4p8g4p8h4p8i4p8j4p8k4p8l4p8m4p8n4p8o4p8p4p8q4p8r4p8s4p8t4p1j4q1k4q1l4q1m4q1n4q1o4q1p4q1q4q1r4q1s4q1t4q1u4q1v4q1w4q1x4q1y4q1z4q204q214q224q234q244q254q264q274q284q294q2a4q2b4q2c4q2d4q2e4q2f4q2g4q2h4q2i4q2j4q2k4q2l4q2m4q2n4q2o4q2p4q2q4q2r4q2s4q2t4q2u4q2v4q2w4q2x4q2y4q2z4q304q314q324q334q344q354q364q374q384q394q3a4q3b4q3c4q3d4q3e4q3f4q3g4q3h4q3i4q3j4q3k4q3l4q3m4q3n4q3o4q3p4q3q4q3r4q3s4q3t4q3u4q3v4q3w4q3x4q3y4q3z4q404q414q424q434q444q454q464q474q484q494q4a4q4b4q4c4q4d4q4e4q4f4q4g4q4h4q4i4q4j4q4k4q4l4q4m4q4n4q4o4q4p4q4q4q4r4q4s4q4t4q4u4q4v4q4w4q4x4q4y4q4z4q504q514q524q534q544q554q564q574q584q594q5a4q5b4q5c4q5d4q5e4q5f4q5g4q5h4q5i4q5j4q5k4q5l4q5m4q5n4q5o4q5p4q5q4q5r4q5s4q5t4q5u4q5v4q5w4q5x4q5y4q5z4q604q614q624q634q644q654q664q674q684q694q6a4q6b4q6c4q6d4q6e4q6f4q6g4q6l4q6m4q6n4q6o4q6p4q6q4q6r4q6s4q6t4q6u4q6v4q6w4q6x4q6y4q6z4q704q714q724q734q744q754q764q774q784q794q7a4q7b4q7c4q7d4q7e4q7f4q7g4q7h4q7i4q7j4q7k4q7l4q7m4q7n4q7o4q7p4q7q4q7r4q7s4q7t4q7u4q7v4q7w4q7x4q7y4q7z4q804q814q824q834q844q8a4q8b4q8c4q8d4q8e4q8f4q8g4q8h4q8i4q8j4q8k4q8l4q8m4q8n4q8o4q8p4q8q4q8r4q8s4q8t4q1j4r1k4r1l4r1m4r1n4r1o4r1p4r1q4r1r4r1s4r1t4r1u4r1v4r1w4r1x4r1y4r1z4r204r214r224r234r244r254r264r274r284r294r2a4r2b4r2c4r2d4r2e4r2f4r2g4r2h4r2i4r2j4r2k4r2l4r2m4r2n4r2o4r2p4r2q4r2r4r2s4r2t4r2u4r2v4r2w4r2x4r2y4r2z4r304r314r324r334r344r354r364r374r384r394r3a4r3b4r3c4r3d4r3e4r3f4r3g4r3h4r3i4r3j4r3k4r3l4r3m4r3n4r3o4r3p4r3q4r3r4r3s4r3t4r3u4r3v4r3w4r3x4r3y4r3z4r404r414r424r434r444r454r464r474r484r494r4a4r4b4r4c4r4d4r4e4r4f4r4g4r4h4r4i4r4j4r4k4r4l4r4m4r4n4r4o4r4p4r4q4r4r4r4s4r4t4r4u4r4v4r4w4r4x4r4y4r4z4r504r514r524r534r544r554r564r574r584r594r5a4r5b4r5c4r5d4r5e4r5f4r5g4r5h4r5i4r5j4r5k4r5l4r5m4r5n4r5o4r5p4r5q4r5r4r5s4r5t4r5u4r5v4r5w4r5x4r5y4r5z4r604r614r624r634r644r654r664r674r684r694r6a4r6b4r6c4r6d4r6e4r6j4r6k4r6l4r6m4r6n4r6o4r6p4r6q4r6r4r6s4r6t4r6u4r6v4r6w4r6x4r6y4r6z4r704r714r724r734r744r754r764r774r784r794r7a4r7b4r7c4r7d4r7e4r7f4r7g4r7h4r7i4r7j4r7k4r7l4r7m4r7n4r7o4r7p4r7q4r7r4r7s4r7t4r7u4r7v4r7w4r7x4r7y4r7z4r804r814r824r834r844r854r8b4r8c4r8d4r8e4r8f4r8g4r8h4r8i4r8j4r8k4r8l4r8m4r8n4r8o4r8p4r8q4r8r4r8s4r8t4r1j4s1k4s1l4s1m4s1n4s1o4s1p4s1q4s1r4s1s4s1t4s1u4s1v4s1w4s1x4s1y4s1z4s204s214s224s234s244s254s264s274s284s294s2a4s2b4s2c4s2d4s2e4s2f4s2g4s2h4s2i4s2j4s2k4s2l4s2m4s2n4s2o4s2p4s2q4s2r4s2s4s2t4s2u4s2v4s2w4s2x4s2y4s2z4s304s314s324s334s344s354s364s374s384s394s3a4s3b4s3c4s3d4s3e4s3f4s3g4s3h4s3i4s3j4s3k4s3l4s3m4s3n4s3o4s3p4s3q4s3r4s3s4s3t4s3u4s3v4s3w4s3x4s3y4s3z4s404s414s424s434s444s454s464s474s484s494s4a4s4b4s4c4s4d4s4e4s4f4s4g4s4h4s4i4s4j4s4k4s4l4s4m4s4n4s4o4s4p4s4q4s4r4s4s4s4t4s4u4s4v4s4w4s4x4s4y4s4z4s504s514s524s534s544s554s564s574s584s594s5a4s5b4s5c4s5d4s5e4s5f4s5g4s5h4s5i4s5j4s5k4s5l4s5m4s5n4s5o4s5p4s5q4s5r4s5s4s5t4s5u4s5v4s5w4s5x4s5y4s5z4s604s614s624s634s644s654s664s674s684s694s6a4s6b4s6h4s6i4s6j4s6k4s6l4s6m4s6n4s6o4s6p4s6q4s6r4s6s4s6t4s6u4s6v4s6w4s6x4s6y4s6z4s704s714s724s734s744s754s764s774s784s794s7a4s7b4s7c4s7d4s7e4s7f4s7g4s7h4s7i4s7j4s7k4s7l4s7m4s7n4s7o4s7p4s7q4s7r4s7s4s7t4s7u4s7v4s7w4s7x4s7y4s7z4s804s814s824s834s844s854s8b4s8c4s8d4s8e4s8f4s8g4s8h4s8i4s8j4s8k4s8l4s8m4s8n4s8o4s8p4s8q4s8r4s8s4s8t4s1j4t1k4t1l4t1m4t1n4t1o4t1p4t1q4t1r4t1s4t1t4t1u4t1v4t1w4t1x4t1y4t1z4t204t214t224t234t244t254t264t274t284t294t2a4t2b4t2c4t2d4t2e4t2f4t2g4t2h4t2i4t2j4t2k4t2l4t2m4t2n4t2o4t2p4t2q4t2r4t2s4t2t4t2u4t2v4t2w4t2x4t2y4t2z4t304t314t324t334t344t354t364t374t384t394t3a4t3b4t3c4t3d4t3e4t3f4t3g4t3h4t3i4t3j4t3k4t3l4t3m4t3n4t3o4t3p4t3q4t3r4t3s4t3t4t3u4t3v4t3w4t3x4t3y4t3z4t404t414t424t434t444t454t464t474t484t494t4a4t4b4t4c4t4d4t4e4t4f4t4g4t4h4t4i4t4j4t4k4t4l4t4m4t4n4t4o4t4p4t4q4t4r4t4s4t4t4t4u4t4v4t4w4t4x4t4y4t4z4t504t514t524t534t544t554t564t574t584t594t5a4t5b4t5c4t5d4t5e4t5f4t5g4t5h4t5i4t5j4t5k4t5l4t5m4t5n4t5o4t5p4t5q4t5r4t5s4t5t4t5u4t5v4t5w4t5x4t5y4t5z4t604t614t624t634t644t654t664t674t684t694t6f4t6g4t6h4t6i4t6j4t6k4t6l4t6m4t6n4t6o4t6p4t6q4t6r4t6s4t6t4t7a4t7b4t7c4t7d4t7e4t7f4t7g4t7h4t7i4t7j4t7k4t7l4t7m4t7n4t7o4t7p4t7q4t7r4t7s4t7t4t7u4t7v4t7w4t7x4t7y4t7z4t804t814t824t834t844t8f4t8g4t8h4t8i4t8j4t8k4t8l4t8m4t8n4t8o4t8p4t8q4t8r4t8s4t'], // the old outer circuit and endurance loop, and the road across the infield (map pixels, packed)
    mosaic: [[520, 140], [735, 270], [640, 520]], painted: [0, 3, 8], // the blue mosaic (map pixels); corners with painted run-off
    pal: { asph: '#444348', run: '#cdb68d', runSp: '#c4ac80', grav: '#ead8ab', out: '#d6bf95', outSp: '#cbb288', wall: '#ececec' },
    names: ['Asphalt', 'Kerb', 'Run-off', 'Sand'] },
  // Marina Nights: a street circuit round a city on the water, raced at night: square corners through the towers, a
  // tunnel under a building on the top straight, and the marina (with its big wheel) in the middle
  { name: 'Marina Nights', cnFill: true, cn: [[13, 'The Tunnel']], scenery: 'neon', street: 'all', runoff: 40, start: 24, nightRace: true, floodlit: true,
    wp: [[900, 2200], [1600, 2200], [2300, 2200], [2900, 2200], [3300, 2050], [3400, 1700], [3400, 1300], [3600, 1050], [4000, 1000], [4350, 900], [4420, 550], [4300, 250], [3900, 150],
         [3300, 150], [2700, 150], [2350, 250], [2250, 550], [2050, 780], [1650, 800], [1250, 720], [950, 520], [650, 520], [400, 700], [300, 1050], [300, 1450], [380, 1800], [520, 2100]],
    tunnel: [12, 14], lagoon: [1800, 1500, 1000, 470], shore: [58, 60, 68], wheel: [3000, 1500, 150], // (the tunnel: waypoints 12-14; the marina; the big wheel)
    pal: { asph: '#35353b', run: '#4d4e56', runSp: '#46474f', grav: '#9a8f78', out: '#1c1d23', outSp: '#212229', wall: '#d6d7dc' },
    names: ['Asphalt', 'Kerb', 'Pavement', 'Gravel'] },
  // ---- Real circuits, from open map data (1 px = 0.5 m; the tightest hairpins eased and stretches that were too close nudged apart, to
  // fit the game): Spa, Monza, Silverstone, Nürburgring from bacinger/f1-circuits (MIT licence, (c) Tomislav Bacinger); Brands Hatch and
  // Bathurst from OpenStreetMap (ODbL, (c) OpenStreetMap contributors)
  { name: 'Spa-Francorchamps', el: '797b7n7s7s7o7k7g726s6p6a5j544i3v3m3f3h3w4j5a616v7f828j8u92989491999d9zalb8bqc5cdciclcrd7dedmdfd5cvclc2bybqb5aka89o988t897r7f736m6a5p504c3q302j281v1q1k1f1d19151718120z0u0o0l0i0f0b07000c1b1o2f36322v302r2z3n3k4h545u6k6z6r6y6l5v6q7d7o7z8d7o736p6b67666f6m6t7079', cn: [[11,"La Source"],[40,"Eau Rouge"],[47,"Raidillon"],[64,"Kemmel Straight"],[102,"Les Combes"],[111,"Malmedy"],[129,"Bruxelles"],[140,"Speaker's Corner"],[169,"Pouhon"],[195,"Fagnes"],[212,"Campus"],[222,"Courbe Paul Frère"],[259,"Blanchimont"],[291,"Bus Stop Chicane"]], credit: 'Circuit map: bacinger/f1-circuits (MIT)', scenery: 'autumn', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitSide: -1, pitIn: 520, pitOut: 330, // Spa: La Source, Eau Rouge and Raidillon, Kemmel, Pouhon, Blanchimont, the Bus Stop; clockwise, in the Ardennes forest
    wp: unpackWp('0lb0bx0kp0au0k209r0jg08o0it07l0i506j0hh05h0gx04d0gc0390fp0260f30130fc0000gj0020ho00m0is0160jx01n0l30250m602r0na03b0od03y0pf04l0qh05a0rh0610sh06s0tg07k0ue08d0vb0980w50a50wz0b30xs0c10yl0d00ze0dy1070ew1100fv11t0gt12m0hs13f0iq1480jo1510kn15u0ll16p0mh17q0n618s0nv19u0oj1as0pd1bi0qd1c30rh1ch0sn1cp0tv1cu0v41d30wc1dl0xh1e80yk1ew0zm1fk10o1g811q1gw12s1hj13u1i714w1iv15y1jj1701k71821kv1941lj1a61m31bb1mm1cg1n21dl1nf1et1nr1g01o41h71og1ie1ot1jl1p51kt1pi1m01pu1n71q71oe1qj1pl1qw1qt1r81s01rl1t71rx1ue1sa1vl1sm1ws1sz1y01tc1z71to20e1u121l1ud22s1uq23z1v22571vf26e1vs27l1w428s1wh29z1wt2b61x62ce1xi2dl1xu2es1y72fz1yj2h71yp2if1yc2jm1xh2kh1wf2l51vp2m51vg2nd1vn2ol1vx2pt1w72r11wh2s91wm2th1we2up1vn2vp1uo2wh1tn2x61sl2xw1rk2yl1qj2za1pi3001oh30p1ng31f1mf3241le32u1kd33j1jc3491ib34y1h735j1fz35n1eu3561e13481dq3311dz31u1eq30u1fr3041gt2zh1hv2yt1iy2y61k02xi1l12wt1lt2vu1m02um1lr2te1lc2s81ky2r11kj2pv1k52oo1jq2nh1jd2ma1j22l31ir2jv1ij2in1ia2hf1i22g71ht2ez1hl2dq1hc2ci1h42ba1gw2a21gp28t1gi27l1ga26d1fz2551fe2421ej2351dj22e1ce21w1b621p19x21l18o21i17f21i16721o15022113v22k12u23a11x24411625410k26710127c0zl28i0z429n0yn2at0y62bz0xp2d50x92ea0ws2fg0wb2gm0vu2hr0vd2ix0uw2k30uf2l80ty2me0tb2ng0se2oa0r92ou0q12p10ot2ov0no2oc0mm2no0lh2n70k82n30j02nc0hx2nw0h22ot0gc2pu0fo2qw0f02ry0eb2sz0dn2u10cz2v30cb2w50bm2x70aw2y709u2yv08m2z007g2yl06f2xw05f2x504e2wf03e2vo02e2uy01g2u500q2t40082rz0002qr0022pi00e2oa00t2n40192ly01p2ks02a2jp02w2il03m2hk04c2gk0552fm05z2ep06u2ds07r2cx08n2c109j2b60ah2ad0bh29l0ci28w0dl28a0ep27p0ft2740gx26j0i125z0j425e0k824t0lc2490mg23o0nj2310ok22b0pj21j0qf20o0r91zq0s01yq0so1xo0t91wl0tt1vg0uc1uc0uv1t70vd1s20vw1qx0we1ps0ww1om0x91nf0xe1m70xd1ky0x31jq0wn1ik0w61hf0vq1g90va1f30uu1dx0ud1cr0ty1bl0ti1af0t21990sn1820sc16v0s215n0rt14f0rn1360ri11y0rd10p0ra0zg0r70y70r40wy0r10vp0qy0ug0qx0t80rs0sh0t00sk0u50s60u50r00ti0px0sv0ov0s70nt0rj0mr0qx0lo0qa0kl0po0ji0p10if0of0hc0nt0g90n60f60mk0e30ly0d0'),
    pal: { asph: '#47474c', run: '#6d8f3a', runSp: '#7a9a45', grav: '#cbb27f', out: '#5e6b2e', outSp: '#6a7735', wall: '#dcdcdc' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Monza', el: '0i0k0m0u13191c1d1813110z0z0z101114171d1i1u24262a2e261z201u1o1n1l1k1k1j1k1l1m1q1v1w1x1v1r1n1n1o1r1v1z28231z1u1p1d1g1o1w26292i2n2s2p2t2q2h28251y1t1t1u1u1u1r1o1k1h1d1b140x0x120z100z0r0h0d090704030204060b0g0l0n0j0d07040104040401010002060a0g0n0s0q0o0h0d0b0e0h0j', cn: [[11,"Main Straight"],[29,"Variante del Rettifilo"],[53,"Curva Biassono"],[82,"Variante della Roggia"],[99,"Lesmo 1"],[114,"Lesmo 2"],[133,"Curva del Serraglio"],[167,"Variante Ascari"],[220,"Parabolica"]], credit: 'Circuit map: bacinger/f1-circuits (MIT)', scenery: 'trees', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, // Monza: the Temple of Speed - long straights and chicanes, Lesmo, the Ascari and the Parabolica; clockwise, in the royal park
    wp: unpackWp('02a24202e22t02h21k02l20c02p1z302t1xu02x1wl0311vc0351u30381su03c1rm03g1qd03k1p403o1nv03s1mm03v1ld03z1k40431iv0471hn04b1ge04f1f504j1dw04n1cn04r1be04w1a605018x05417o05816f06515s07c15p07n14k07c13c07012506p10x06d0zq0650yh0610x90610w00640ur0680ti06b0s906e0r006i0pr06l0oi06s0na0710m207f0kv07v0jp08e0ik0910hh09r0gg0aj0fi0be0el0cc0dr0db0cz0ec0c90ff0bm0gj0b10hn0ai0iu0a30k109p0l809d0mg0950np08y0ox08u0q608q0rf08m0so08i0tx08e0v608b0wf0870xn0830yw07z10507x11e07u12n07r13w07p15507m16e07j17n07h18w07e1a40781as0681b90541cg04r1do04j1ew0491g303v1ha03h1ih0331jn02p1ku02a1m101w1n801i1oe0141pl00p1qs00b1rz0001t80021ue00h1vf0171w60261wl03d1wq04l1wu05u1wy0731x208c1x709l1xb0au1xg0c21xk0db1xp0ek1xt0ft1xv0h21xg0i71wf0ix1vc0ji1u80k31t40kp1s10la1qx0lv1pt0mh1oq0n31nn0no1mj0oa1lg0ow1kc0pi1j90q41i50qp1h20rb1fz0ry1ey0sn1dx0td1cx0u41by0uw1b00vq1a20wj1940xc1850y61770yz1690zs15b10m14d11g13g12a12j13411l13y10n14s0zp15l0yr16f0xt1790wv1820vy18w0v019p0u21aj0t41bd0s61c60r81d00qa1dt0pc1en0oe1fh0ng1ga0mm1h80me1if0ml1jo0mn1kx0mh1m50m11nb0lb1oc0kg1p80jh1q00is1r20ij1sa0ie1ti0i81ur0i31w00hx1x80hs1yh0hn1zq0hh20z0hd2270h823g0h324p0gz25y0gu2770gp28f0gl29o0gg2ax0gb2c60g72de0g22en0fx2fw0ft2h50fo2ie0fj2jm0ff2kv0fa2m40f52nd0f12om0ew2pu0er2r30en2sc0ei2tl0ed2uu0e92w20e42xb0dz2yk0dv2zt0dq3110dl32a0dh33j0dc34s0d73610d23790cw38i0ce39n0bk3ak0aj3ba09d3bn0843bq06w3bh05q3b004n3ad03o39l02u38o02537n01k36j01435d00q34600g32y00a31p00630h0062z80052xz0042wq0032vh0022u80012sz0002rq0012qg0022p70052nz0092mq00d2lh00h2k800m2iz00r2hq00v2gi0102f90152e00192cr01e2bj01j2aa01o29101t27s01z26k02425b'),
    pal: { asph: '#46464b', run: '#3f8f35', runSp: '#48a03c', grav: '#cbb27f', out: '#24521f', outSp: '#2a5a24', wall: '#d8d8d8' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Silverstone', el: '1213141516171717191b1e1h1k1l1m1m1k1i1g1e1c1c1b1a19171616141312100x0w0u0t0r0p0n0l0j0i0i0i0k0m0o0q0s0q0o0m0j0g0f0c090706050607060402010004080c0h0m0p0s0v0v0v0v0v0w0y1215181b1d1d1d1d1c1c1c1c1d1d1d1e1f1f1f1f1e1c1a18161412100z0y0x0y0z100z0z0x0v0t0t0s0s0u0w0y1012', cn: [[12,"Copse"],[38,"Maggotts"],[46,"Becketts"],[56,"Chapel"],[88,"Hangar Straight"],[99,"Stowe"],[110,"Vale"],[126,"Club"],[141,"Hamilton Straight"],[154,"Abbey"],[163,"Farm"],[174,"Village"],[181,"The Loop"],[190,"Aintree"],[204,"Wellington Straight"],[223,"Brooklands"],[232,"Luffield"],[247,"Woodcote"]], credit: 'Circuit map: bacinger/f1-circuits (MIT)', scenery: 'trees', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitIn: 380, pitOut: 320, // Silverstone: Copse, Maggotts, Becketts and Chapel, Stowe, Club; clockwise, on the old airfield
    wp: unpackWp('0xx00v0z500r10e00n11n00j12w00g14500c15e00816n00417v0001940011ad0061bk00k1ck01a1de0281e003b1eg04h1et05o1f506v1fg0831fr09b1g30ai1ge0bq1gl0cy1gr0e71gx0ff1h10go1h50hx1h70j61h90kf1hc0lo1he0mx1hf0o61hg0pf1hh0qo1hm0rx1hx0t41if0u91j00vd1jm0wh1k20xn1jz0yv1jo1031j81191is12f1ic13l1i114s1hz1611i717a1iq18e1jg19f1k61af1ks1bi1l01cq1kw1dz1kd1f21jk1g01ij1gq1hg1hd1gd1i01fa1im1ed1jg1dm1kg1cz1lj1cd1mm1bs1nq1b71ou1am1px1a01r119e1s418t1t81871ub17m1vf1701wi16e1xm15t1yp1571zt14l20w14022013e23312t24712725a11l26e11027h10e28l0zt29o0z72as0yl2bv0y02cz0xb2e10wn2f20vy2g40va2h60um2i80tx2ja0t72ka0se2l80re2m00q92mh0p12mn0ns2mg0mm2m20lk2ld0kt2ke0k82jb0jp2i60j52h10ii2fy0hv2ew0h42dw0gc2cw0fj2by0eo2b10dt2a50cx2990c428b0bb27c0ai26e09p25f08w24h07s24306r24s05t25m04o26003l25h02p24l01w23m01822k00q21g00b2090001z10021xt00p1wq01e1vp0251up02x1tp03o1sq04g1rq0571qq05z1pr06q1or07i1nr0891ms0911ls09s1ks0ak1jt0bb1it0c31hu0cv1gu0dm1fu0ee1ev0f61dv0fx1cw0gq1bx0hp1b50iv1ar0k41an0ld1aq0ml1aw0nu1b30p21ba0qb1bf0rk1bi0st1bf0u11b60v71ar0w91a40x919c0y818k0z717s10717011616912515h13514p14513x15813e16f13o17214p17e15x17r17418318b18k19h19j1a51ao19s1bd18q1bs17k1c716e1ck1561cu13y1cz12q1d011h1cr1091c00za1b20yg1a50xl1980wr18a0vx17d0v316g0u815i0te14l0sk13o0rq12q0qv11t0q110v0p70zy0od0z10ni0y30mo0x60lu0w90l00vb0k50ue0jb0th0ih0sj0hn0rm0gs0qo0fy0pr0f40ou0ea0nw0dg0mz0cl0m00bt0kx0b70jp0ax0ih0b00he0bl0gp0cm0g50dr0fy0ez0fs0g80fl0hg0ez0ii0dy0j60cq0je0bi0j10ak0i809y0h509y0fx0ac0eq0av0dm0bd0cg0bt0ba0ce0a60d20950dp0820ee0710f80630g40570h204e0i203n0j40300ka02i0lh0240mp01y0ny01s0p701o0qg01k0ro01f0sx01b0u60170vf0130wo00z'),
    pal: { asph: '#48484d', run: '#5a9a3c', runSp: '#66a646', grav: '#d2bd8a', out: '#3f6f2a', outSp: '#487a31', wall: '#e0e0e0' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Nürburgring', el: '76797775767572706v6o6i68605v5o5i5g5j5m5s5s5s584o4g49474k4x4z56595c5d5c5b5855534z4v4s4p4m4l4d48433o372x2k1x1l1b120n0i0b060002040c0i0o0s181k1w2g303d3q494k4r4w514x4t4t4w4z51535653504w4s4a3s3e332s2t2q2j2e2e2f2o2x383e3k3q3w454e4k4w585f5u6c6q747c7c7c787474767877', cn: [[25,"Haug-Haken"],[33,"Mercedes-Arena"],[43,"Mercedes-Arena"],[71,"Valvoline-Kurve"],[79,"Ford-Kurve"],[104,"Dunlop-Kehre"],[129,"Michael-Schumacher-S"],[202,"NGK-Schikane"],[210,"Coca-Cola-Kurve"]], credit: 'Circuit map: bacinger/f1-circuits (MIT)', scenery: 'trees', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitIn: 360, pitOut: 560, // Nürburgring GP: the Mercedes Arena, Dunlop hairpin, the Schumacher S, the chicane; clockwise, in the Eifel forest
    wp: unpackWp('1h90dd1ge0e91fi0f51en0g11dr0gx1cw0ht1c00io1b50jk1a90kg19e0lc18i0m817n0n416r0o015v0ow1500ps1440qo1390rk12d0sg11i0tc10l0u70zp0v30yt0vy0xu0wq0ww0xj0vw0y90uu0yy0tt0zn0ss10c0rp10c0rj0z40rm0xv0rw0wo0se0vj0sy0ue0tk0tb0tr0s30te0qx0sl0py0rj0pb0qb0p40p30pa0nu0pg0mm0pn0le0py0k70qb0j20qt0i20rj0hm0so0hv0tv0it0um0k20us0lb0uq0mh0v10mw0w40mp0xd0mm0ym0mm0zu0mr1130mu12c0mp13k0mg14s0m61600lw1780ll18f0l919m0kw1at0ki1c00k41d70jq1ee0jd1fk0iz1gr0im1hy0i91j50i01kd0i81ll0iw1mm0jv1ne0l01ny0m41oh0n91oz0ob1pm0oz1qn0oz1rw0oc1sx0na1tl0m61u60l21ur0jz1vd0iw1vz0ht1wl0gz1xi0g81yi0fd1ze0eh20a0dl2150co2200bs22v0ax23r0a224o09725l08d26i07j27g06q28e05y29d0532aa0492b703f2c40292ci0122c70082bb0002a300g28y01427x01q26t02g25t03924u04223x04w22z05q22206l21507g20808c1zc0981yh0a41xm0b11wr0bw1vv0cl1uu0cm1tl0cc1se0by1r70bq1pz0bq1oq0bx1ni0c91mb0cn1l40cz1jx0d81ip0dk1hi0dy1gb0eb1f40ep1dx0f21cq0fg1bk0fu1ad0g81960gk17z0gw16s0h715k0hh14c0hr1350hs11w0h010z0fv10h0eq0zz0dl0zh0cg0yz0ba0yh0a60xx0990x308s0vy08p0up0930tj09s0si0ak0rj0bd0qk0c60pm0cz0on0dr0np0ek0mq0fd0ls0g50kt0gy0jv0hr0iw0ij0hx0jc0gz0k40g00kx0f20lq0e30mo0da0nq0cn0ow0c70q40bu0rb0bi0si0b60tp0av0ux0aj0w40a80xc09x0yj09l0zr09a10y08z12508n13d08c14k08115s07p16z07e18707319e06r1am06g1b505i1az04a1bv03h1d002z1e502g1fb0201gi01n1hq01d1ix0131k500s1ld00i1ml0081nt0001p00081py0101qh0241qj03d1q104h1p505d1oa0691ne0751mj0811ln08x1ks09t1jw0ap1j10bl1i50ch'),
    pal: { asph: '#46464b', run: '#3f8f35', runSp: '#48a03c', grav: '#cbb27f', out: '#24521f', outSp: '#2a5a24', wall: '#d8d8d8' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Brands Hatch', el: '2c2f2b272526272a221u1j180o0f060300060l10191t1u1m1e110d080302060a0j0s0x171h1m1l1p1o1l1j1n1m1l1y2a2o323g3i3f3a35302v3436383a2z2f2221202c2o3c3o404d4q4r4s4z555b5h5b4z4n483t3q424e4t525e5b5e5h5q5w5y5n5c504o4g4f4e4e4e413o3b2v2f2c2e2g2g2g2g2g2g2l2q2x2u2r2o2h2d2e2d', cn: [[9,"Brabham Straight"],[14,"Paddock Hill Bend"],[24,"Hailwoods Hill"],[29,"Druids"],[40,"Graham Hill Bend"],[47,"Cooper Straight"],[57,"Surtees"],[69,"Pilgrims Drop"],[84,"Hawthorn Hill"],[92,"Hawthorns"],[101,"Derek Minter Straight"],[107,"Westfield"],[119,"Dingle Dell"],[125,"Sheene Curve"],[135,"Stirlings"],[153,"Clearways"],[159,"Clark Curve"]], credit: 'Circuit map: © OpenStreetMap contributors', scenery: 'autumn', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitSide: -1, pitIn: 420, pitOut: 420, // Brands Hatch GP: Paddock Hill bend, Druids, Hawthorns, Westfield, Dingle Dell, Stirlings, Clearways; clockwise, in the Kent woods
    wp: unpackWp('0cp0490du03r0f003b0g502v0hb02f0ih01z0jn01j0kt0120lz00n0n700b0of0040pn0000qw0010s400b0t800v0u301r0uo02u0v30410vb0590vg06h0vp07p0vw08y0vz0a60vy0bf0vx0co0vp0dw0vf0f40va0gd0ur0hg0tn0hz0sg0hp0rq0gq0rl0fh0rb0ea0r10d20qz0bt0r00ak0qy09b0qp0840q906y0pk05x0of05h0n705n0m005z0kt06e0jn06u0ih0790hb07q0g60870f208s0dy09c0cu09v0bq0ag0an0b209k0bq08m0ci07z0dk07p0es07x0g008n0gz09q0hm0ax0hz0c50i90dc0ij0ek0iu0fs0j40gz0je0i70jo0jf0jz0km0kb0lr0ks0mw0lb0o00lv0p50me0q90my0re0ni0si0o10tm0ol0ur0p40vw0pn0x00q60y50qq0z90r910d0rt11i0sc12m0sw13r0tf14v0tz15z0uj1730v41840vu18z0wp19p0xq1a50yw1aa1051a611d19u12k19f13r18z14x18k16318517917p18f17919l16u1ar16e1bx15y1d315c1e614a1es1311ez11t1f510k1fb0zc1fg0y31fe0ww1f10vq1em0uj1e70td1ds0s71dd0r31ct0q21c40p41ba0o91ad0ng19g0mm18i0m117f0m21660m314x0m813p0mj12h0mt1190n21020nd0yu0no0xm0ny0wf0o10v60ni0u20mh0te0lb0sz0k40sj0iy0s40hs0rp0gm0ra0ff0qv0e90qg0d30q10bw0pm0aq0p709k0os08e0oc0770nx0610ni04v0n303o0mo02i0m801h0lj00q0kk0080jf0000i70020gy00a0fq00o0ek0170df01s0cb02j0bb03d0ae04a09k05a08s06808007a07b08c06o09g0620aj05h0bo04y'),
    pal: { asph: '#47474c', run: '#6d8f3a', runSp: '#7a9a45', grav: '#cbb27f', out: '#5e6b2e', outSp: '#6a7735', wall: '#dcdcdc' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Bathurst', el: '0z14191h1o1v2027292f2l2v333o454q595s636e6k6o6z757h7u8d8p9a9pahb3c4cxdqeceyf8g0gshbi7j0jjk2l4lymsnanwnynvnrnqnlnpnpntntntn9mtm0l8kgkpkyl2kwkqjgiehegrg3fxfgf1eje2d2c5baai9g8q7t756c5t5i5e5e5j5o5n5l5a4z4i463t3l39332s2j2c2925262a2826221y1n1g150t0h090100060c0k0t', cn: [[13,"Hell Corner"],[40,"Mountain Straight"],[63,"Griffins Bend"],[83,"The Cutting"],[97,"Reid Park"],[114,"Sulman Park"],[129,"McPhillamy Park"],[139,"Brock's Skyline"],[151,"The Esses"],[168,"Forrest's Elbow"],[192,"Conrod Straight"],[239,"The Chase"],[264,"Murray's Corner"],[266,"Pit Straight"]], credit: 'Circuit map: © OpenStreetMap contributors', scenery: 'vineyard', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitIn: 300, pitOut: 400, // Bathurst (Mount Panorama): Hell Corner, up Mountain Straight, over the top at Skyline and the Esses, down Conrod Straight; anticlockwise
    wp: unpackWp('1q402a1ov0231nn01v1me01o1l601h1jx0191ip0121hg00v1g800o1ez00g1dr0091ci0021ba0001a900p19w01v19o03419h04c19a05l19206t18v08218n09a18f0ai1870br17z0cz17s0e817k0fg17c0go1740hx16x0j516p0ke16h0lm1690mu1620o315u0pb15m0qj15e0rs1560t014z0u914r0vh14j0wp14b0xy1430z613w10f13o11n13g12v13914413115c12t16l12m17t12e1911261aa11y1bi11q1cq11i1dz11a1f71131gg10v1ho10n1iw10g1k51081ld1001mm0zq1nt0z11ov0y11pm0wv1q20vn1q30uf1pu0t81pf0s51ot0r11o80px1nm0ou1n00nr1me0mn1ls0lk1l70kg1kl0jd1k00i91jf0h51iu0fz1ie0eq1ib0dh1ih0ca1it0b31j80a61k009z1l80ak1ma0be1n80c81o60d11p50dp1q60e41rd0e71sm0e31tv0dx1v30dp1wc0dg1xk0d61ys0cq1zy0bx20w0aw21l09s22508n22o07k23b06m24505q25104u25w03z26t03527q02c28p01p29s0182ax00t2c400e2da0032ei0002fr0062gz00j2i60132jb01r2kd02f2lf0332mh03r2nk04f2om0532po05r2qq06h2rr07b2so08c2te09f2u10al2uf0bu2uk0d32um0ec2un0fl2uo0gu2up0i32up0jc2uq0kl2uq0lu2ur0n32us0oc2uu0pl2v00qq2vh0rt2w50sy2wn0u62wr0vf2wk0wo2wk0xq2x70yk2y40z12z91042zu11d2zu12j30613i30y14f31t15c32o16933i17a34918f34r19l3581ao35u1bi36r1c537u1cp38y1d83a31dz3b31f53bg1g93ax1h039y1hq38w1ie37v1j236s1jq35q1kd34n1kz33k1lk32h1m131b1mc3031mj2yv1mr2xm1my2we1n52v51nd2tx1nk2so1nr2rg1nz2q71o62oz1od2nq1ok2mi1or2l91oy2k11p42is1pb2hk1pi2gb1pp2f31pv2du1q22cl1q92bd1qg2a41qm28w1qt27n1r026f1r72561rd23y1rk22p1rr21g1rx2081s41yz1sb1xr1si1wi1so1va1sv1u11t21ss1t81rk1tf1qb1tm1p31tt1nu1tz1mm1u61ld1ud1k51uj1iw1uq1hn1ux1gf1v41f61vb1dy1vm1cq1w31bl1wm1ag1x619b1xp1871y91721ys15x1zb14t1zv13o20f12j20y11f21i10a21v0z321g0xy20l0x11zq0w51z30v21yn0tw1yk0sn1yp0rf1yw0q61z20oy1z90np1zg0mg1zn0l81zt0jz2000ir2070hi20e0ga20l0f120s0dt20z0ck2160bc21d0a321k08v21r07m21z06e2200552170491zz03y1yr03q1xi03j1wa03b1v10341tt02w1sl02p1rc02i'),
    pal: { asph: '#4a4845', run: '#9aa04a', runSp: '#a6aa55', grav: '#d9c08a', out: '#7d7a3e', outSp: '#878444', wall: '#e4e2dc' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  // ---- Alternate layouts of the real circuits (Options: Rules > Tracks turns them off), stitched together from the circuits'
  // OpenStreetMap ways the same way (ODbL, (c) OpenStreetMap contributors). Each has "alt": the circuit it's a layout of.
  { name: 'Bahrain Outer', el: '0p0m0k0g0c0a080606060402000000020406060605090d0f0h0k0i0g0i0k0m0r0w0z14191b1f1j1l1p1t1v1z2325262828282a2b2c2d2e2d2c2a282727292b2e2g2h2i2l2n2p2r2s2r2q2p2l2l2l2l2h2e28221w1r1o1m1i1e1d1c1714120z0w0w0w0t0r0q0o0m0m0m0l0l0l0j0h0f0c090806040302010101070d0j0p0u0t0s', alt: 'Bahrain', cnNum: true, credit: 'Circuit map: © OpenStreetMap contributors', scenery: 'desert', street: null, runoff: 120, start: 1, per: 3, fitRunoff: true, real: true, pitSide: -1, pitIn: 700, pitOut: 600, paved: true, floodlit: true, // Bahrain's outer circuit (3.5 km, the 2020 Sakhir GP): turns 1 to 4, then flat out round the outer loop; clockwise
    wp: unpackWp('0110y80130wz0150vq0170uh0190t801a0rz01c0qq01e0ph01g0o801h0mz01j0lq01l0kh01n0j701p0hy01q0gp01s0fg01u0e701w0cy01x0bp01z0ag02109702307y02506p02705g02904702b02y02c01p02g00g03f00004d00t05a01p06602k07603a08e03309l02p0ar02b0by01x0d601p0ef01r0fo01z0gw0280i402g0jd02p0kl02x0lt0350n203e0oa03m0pi03u0qq0430rz04b0t704j0uf04r0vo0500ww0580y405g0zd05o10l05x11t06513206e14a06m15i06v16q07317z07c18x08118v09918f0af17n0be1710ch16g0dl1650es16c0g116w0h517h0i91820jd18n0kg1980lk19t0mo1ab0nu1am0p11aq0qa1an0rj1ae0sr19y0tx19b0v018j0vz17o0ww17i0y31830z718q10a18m11h17y12j17a13l16m14o15z15q15b16t14o17v14018y13919x12a1ap1171bc1041by0z01ck0xx1d60wu1ds0vq1ee0un1f00tj1fm0sg1g80rd1gu0q91hg0p61i20o21io0mz1ja0lw1jw0ks1ki0jp1l40im1lq0hi1mc0gf1my0fc1nk0e81o60d51or0c11pd0ay1pz09v1ql08r1r707o1rt06k1sf05h1t104e1tn03a1u80231u901c1ta00u1s500c1qz0021pr0001oi0031n90041m00061kr0071ji0091i900b1h000c1fr00e1ei00g1d900i1c000k1ar00l19i00n18900p16z00r15q00s14h00u13800w11z00y10q0100zh'),
    pal: { asph: '#444348', run: '#cdb68d', runSp: '#c4ac80', grav: '#ead8ab', out: '#d6bf95', outSp: '#cbb288', wall: '#ececec' },
    names: ['Asphalt', 'Kerb', 'Run-off', 'Sand'] },
  { name: 'Bahrain Endurance', el: '0l0g0c0806020000000002080a0c0e0i0i0n0s0z161d1j1p1v1y222628292b2a272828292c2h2k2m2n2o2n2m2m2l2k2f2a26231z1y1x1t1n1i1b120v0q0k0h0g0f0g0i0j0k0l0k0j0j0i0i0j0m0p0r0s0r0o0l0k0i0h0g0g0i0o0v121b1i1p1v22282e2h2g2c261x1n1h1a130z0w0r0p0n0l0j0j0h0f0c0905030100050a0f0i', alt: 'Bahrain', cnNum: true, credit: 'Circuit map: © OpenStreetMap contributors', scenery: 'desert', street: null, runoff: 120, start: 1, per: 3, fitRunoff: true, real: true, pitSide: -1, pitIn: 700, pitOut: 600, paved: true, floodlit: true, // Bahrain's endurance circuit (6.3 km): the Grand Prix lap with the outer loop and the inner loop added; clockwise
    wp: unpackWp('0110ya0130x10150vs0170uj0180ta01a0s101c0qs01e0pj01f0oa01h0n101j0ls01l0kj01n0ja01o0i101q0gs01s0fj01u0ea01w0d101x0bs01z0aj02109a02308102506s02605j02804a02a03102c01s02f00k03d00004b00t05801o06402j07303b08b03609i02r0ao02d0bv01z0d301r0ec01s0fk0200gt0280i102h0j902p0kh02y0lp0360my03e0o603n0pe03v0qm0430rv04b0t304k0ub04s0vj0500ws0580y005g0z805p10g05x11p06612x06e14506n15d06v16l07417u07c18v07x18w09618h0ac17p0bb1730ce16i0dh1650eo16a0fx16t0h117e0i517z0j918k0kd1950lg19q0mk1a90np1al0ox1aq0q51ao0re1af0sm1a00ts19f0uw18n0vv17s0ws17h0xy1800z218n10518p11d18212f17b13e16712x15812514a11b13c10i12b0zs1180z51080yg0zu0xa10b0w51160v81210uc12x0tf1390sa12x0r312p0pv12j0om12h0nd12i0m412i0kv12b0jn11g0is1080ii0z60iv0yl0jy0y30l40xj0m80wo0n40vi0nl0ua0nm0t10ne0rt0n70qk0n70pe0nm0oe0oe0nk0pb0mt0qb0m10ra0lf0sd0kr0te0jt0u70j10v70i90w60he0x20gn0wd0gg0v40gf0tv0gh0sm0gi0rd0gp0q50gv0ow0gz0nn0h40mf0h90l60he0jx0hk0ip0hr0hg0hy0g80i40ez0i00dr0hj0cl0gr0bm0ft0as0et0a10dr09v0di0b30dc0cb0d60dk0d00et0cu0g10cp0ha0cl0ij0cg0jr0cb0l00c60m90c10ni0bw0oq0bo0pz0bk0r70bj0sg0bh0tp0bh0uy0bl0w70bt0xg0by0yo0bw0zx0bu1160bs12f0bq13o0bo14x0bn1660bl17f0bj18o0bh19x0bf1b60bi1cf0c41dh0d81dz0eh1e40fq1e10gx1dp0i21d70j41ci0k11bn0kt1ap0lh19m0lz18h0me17b0mu1650nc1500o213z0oy1330pz12e0r511x0sc11n0tl11k0uu11q0w11230x512n0ya1370zd13s10e14i11c15b12a16413a16w14117v13y1931351a11261at1131bg1001c20yw1co0xt1da0wq1dv0vm1eh0uj1f30tg1fp0sd1gb0r91gx0q61hj0p31i50nz1ir0mw1jd0lt1jz0kp1kl0jm1l70ij1ls0hg1me0gc1n00f91nm0e61o80d21ou0bz1pg0aw1q209s1qo08p1ra07m1rv06i1sh05f1t304c1tp0381ub0211u901b1t900t1s400c1qz0021pr0001oi0021n90041m00061kr0071ji0091i900b1h000c1fr00e1ei00g1d900i1c000j1ar00l19i00n18900p17000r15r00s14i00u13a00w12100y10s00z0zj'),
    pal: { asph: '#444348', run: '#cdb68d', runSp: '#c4ac80', grav: '#ead8ab', out: '#d6bf95', outSp: '#cbb288', wall: '#ececec' },
    names: ['Asphalt', 'Kerb', 'Run-off', 'Sand'] },
  { name: 'Brands Hatch Indy', el: '2v2t2r2p2n2n2l2j2h2f2d2i2l2o2r2u2s2s2h261v1k19191919100r0i090000060c0i0o0u0u131c1l1u232e2p302s2k211i0z0z0u0p0k0f0a0a0a0m0y12161a120u0u0z14191e1j1j1o1t1y23221w1q1p1o1t1y23211z1x1v1t1t1t1y23282i2s2x32322x2s2n2i2i2i2n2s2x32373737393b3835322x2s2s2o2k2g2h2i2n2s', cn: [[9,"Brabham Straight"],[14,"Paddock Hill Bend"],[24,"Hailwoods Hill"],[29,"Druids"],[39,"Graham Hill Bend"],[47,"Cooper Straight"],[57,"Surtees"],[61,"McLaren"],[65,"Clearways"],[71,"Clark Curve"]], alt: 'Brands Hatch', credit: 'Circuit map: © OpenStreetMap contributors', scenery: 'autumn', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitSide: -1, pitIn: 420, pitOut: 420, // Brands Hatch Indy (1.9 km): Paddock Hill bend, Druids, Graham Hill bend, Surtees, McLaren, Clearways; clockwise
    wp: unpackWp('0cp0490du03r0f003b0g602v0hd02f0ij01z0jp01i0kv0110m100m0n900b0oi0040pr0000r00010s800c0tb00x0u501v0uq02z0v40460vc05e0vh06n0vq07v0vw0940vy0ad0vy0bm0vw0cv0vn0e30ve0fc0v80gl0uk0hm0tf0i00s90hk0ro0gi0rj0f90r90e10qz0ct0qz0bj0r00aa0qx0910qm07u0q406o0pb05q0o405h0mw05r0lo0630ki06i0jb06y0i507e0gz07v0fu08e0eq08z0dl09i0ch0a20bd0an0aa0ba0980by08c0cu07t0dz07o0f707o0gh07n0hq07a0ix06o0k005x0l00500lv03v0me02n0ma01l0ln00t0ko0090jk0000ib0020h20090fu00n0en0160di01r0ce02h0bd03b0ag04909l05808t06708107907c08b06o09f0630aj05i0bo04y'),
    pal: { asph: '#47474c', run: '#6d8f3a', runSp: '#7a9a45', grav: '#cbb27f', out: '#5e6b2e', outSp: '#6a7735', wall: '#dcdcdc' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Silverstone National', el: '0a0a0a0a0b0c0d0e0f0f0f0f0f0f0f0f0f0f0f0h0j0l0n0q0r0s0t0u0u0u0u0u0u0u0u0u0u0s0q0o0m0k0k0k0k0k0k0k0k0k0k0k0l0m0m0m0m0l0l0m0n0o0p0p0p0p0o0n0m0l0k0k0j0i0h0g0f0e0d0c0b0a0908070605050505050505060707080909090a080706050404030201000000000000000000020406080a0a0a0a0a', cn: [[12,"Copse"],[38,"Maggotts"],[61,"Wellington Straight"],[79,"Brooklands"],[89,"Luffield"],[104,"Woodcote"]], alt: 'Silverstone', credit: 'Circuit map: © OpenStreetMap contributors', scenery: 'trees', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitIn: 420, pitOut: 360, // Silverstone National (2.6 km): the old pit straight, Copse, Maggotts, across to Brooklands, Luffield and Woodcote; clockwise
    wp: unpackWp('0od00u0pm00q0qu00n0s300j0tc00g0ul00c0vt0080x20050yb0010zk00010r00811w00q12w01i13o02g14703l14m04r15005y15c07515o08c16009k16a0ar16i0bz16q0d716w0eg1710fp1750gx1780i617b0jf17d0ko17f0lw17h0n517j0oe17k0pn17m0qw17s0s41840tb18m0ug1980vj19w0wl1a80xs1a50z019o10618n10v17f11316710v14z10m13r10c12o0zq11p0yy10s0y40zw0x90yz0wf0y20vl0x40uq0w70tw0va0t20ud0s80tf0re0si0qk0rl0pq0qo0ov0pq0o10ot0n70nw0md0my0lj0m10kp0l40jv0k70j10j90i70ic0hd0he0gj0gh0fp0fj0ew0em0e20do0d80cq0cf0br0bm0am0b409e0ay0860b50790bx06l0cz0660e50610fe05x0gn05k0ht04q0ir03n0jb02e0jb0190it00f0hw0000gq0040fi00m0ed0170d901l0c30220ay02p09v03d08t04007r04s06r05m05u06i04z07h04708i03h09l02w0ar02g0bz0250d701y0eg01s0fo01o0gx01j0i601f0je01b0kn0170lw0120n400y'),
    pal: { asph: '#48484d', run: '#5a9a3c', runSp: '#66a646', grav: '#d2bd8a', out: '#3f6f2a', outSp: '#487a31', wall: '#e0e0e0' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Silverstone International', el: '0k0m0o0q0s0u0v0w0x0y0z0z0y0x0w0w0w0x0y1011121416181a1c1d1e1f1f1f1f1f1e1e1e1e1e1e1e1e1d1c1b1a1716151413131211100y0x0w0v0u0u0u0u0t0r0p0n0l0k0k0k0k0k0k0k0k0k0k0m0o0q0s0u0u0u0u0u0v0w0u0s0q0n0j0i0h0g0f0f0f0d0b090705060708090a0a0a0a0a08060402000102030406090c0f0i', cn: [[11,"Abbey"],[21,"Farm"],[32,"Village"],[39,"The Loop"],[78,"Hangar Straight"],[88,"Stowe"],[100,"Vale"],[116,"Club"],[121,"Hamilton Straight"]], alt: 'Silverstone', credit: 'Circuit map: © OpenStreetMap contributors', scenery: 'trees', street: null, runoff: 110, start: 1, per: 3, fitRunoff: true, real: true, pitIn: 420, pitOut: 360, // Silverstone International (3 km): the Wing straight, Abbey, Farm, Village, the Loop, across to Hangar Straight, Stowe, Vale and Club; clockwise
    wp: unpackWp('09c0i80a30h80av0g90bm0f90cd0e90d50da0dw0ca0eo0ba0ff0ab0g709b0gz08d0i107p0j907g0ki07d0lr07g0mz07n0o807u0pg0810qo0880rx08a0t60860ud07u0vj07d0wk06o0xk05x0yj0550zi04d10h03l11g02t12f02113f01914e00h15j00016n00g17501l17i02s17v03z18905618o06c19n0731aq07q1bt08d1cv0901dy09m1f10a91g20az1g70c51fn0d91f30ee1ej0fi1dx0gl1db0ho1cp0ir1c30jv1bi0ky1aw0m11aa0n519p0o81930pc18i0qf17x0rj17c0sn16r0tr1660uv15l0vy1500x214f0y613u0z913910d12o11h12312k11h13o10w14r10a15v0zp16y0z31820yg1950xt1a70x61b90wh1cb0vs1dc0v31ee0ud1fe0tn1gf0sw1hf0s01ia0qy1iy0pr1ja0oi1jc0na1j20m61ii0l81hp0kj1go0k11fi0ji1ee0ix1da0i91c80hl1b60gv1a50g31960fa1880ee17c0dj16f0cp15i0bv14l0b213n0a912o09g11q08l10u07e10y06h11s05j12k04b12m03b11v02g10y01p0zz0120yw00k0xr0070wk0000vb0080u400y0t401q0s402h0r50390q50400p504s0o605j0n606a0m60720l707t0k708k0j7'),
    pal: { asph: '#48484d', run: '#5a9a3c', runSp: '#66a646', grav: '#d2bd8a', out: '#3f6f2a', outSp: '#487a31', wall: '#e0e0e0' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  // Rallycross circuits (v103): short laps of tarmac and dirt (rxt.dirt: waypoint ranges), a joker loop (rxt.jk: from, to,
  // side, how far out) and jumps (rxt.jumps); raced in the rallycross modes, and on the TRACKS tab. Not in the Random pool.
  { name: 'Hollowmere', rxt: { dirt: [[3.4, 8.6], [13.3, 17.6]], jk: [11, 12.5, -1, 150], jumps: [3.6, 8.5] }, scenery: 'trees', street: null, runoff: 70, start: 24, pitIn: 320, pitOut: 300, // (a quarry in the woods)
    wp: [[0,0],[372,0],[744,0],[1054,62],[1178,279],[1054,496],[806,496],[651,651],[775,868],[1054,930],[1240,1116],[1054,1302],[682,1271],[372,1116],[124,1240],[-155,1116],[-186,806],[62,620],[-62,372],[-217,186]],
    pal: { asph: '#4a4a4f', run: '#5f8f3a', runSp: '#6a9a44', grav: '#bfa77a', out: '#3c6229', outSp: '#456c30', wall: '#e2e2e2' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Frostvik', rxt: { dirt: [[3.2, 8.5], [14.2, 19.5]], jk: [12.3, 13.9, -1, 150], jumps: [5.5, 16.6], winter: true }, scenery: 'trees', street: null, runoff: 70, start: 24, pitIn: 320, pitOut: 300, // (in the pine forest: the winter round)
    wp: [[0,0],[434,0],[868,0],[1178,155],[1178,465],[930,589],[682,496],[434,589],[372,868],[620,1054],[992,992],[1302,1178],[1178,1488],[744,1550],[310,1426],[0,1550],[-279,1364],[-248,992],[-62,744],[-279,496],[-248,155]],
    pal: { asph: '#46464c', run: '#5d7f4a', runSp: '#678a53', grav: '#b9ad94', out: '#2f4b2c', outSp: '#365433', wall: '#e6e6e6' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Côte Rouge', rxt: { dirt: [[5.2, 10.4], [13.8, 18.5]], jk: [12.1, 13.6, -1, 150], jumps: [8.7, 17.8] }, scenery: 'vineyard', street: null, runoff: 70, start: 24, pitIn: 320, pitOut: 300, // (red earth among the vines)
    wp: [[0,0],[403,0],[806,0],[1116,-124],[1426,0],[1488,310],[1240,496],[930,434],[682,620],[868,868],[1240,930],[1364,1178],[1054,1364],[558,1302],[248,1426],[-124,1302],[-186,930],[124,744],[0,434],[-248,248]],
    pal: { asph: '#4a4849', run: '#8f9a4c', runSp: '#99a456', grav: '#c99a6c', out: '#9a7f55', outSp: '#8e744b', wall: '#ece4d6' },
    names: ['Asphalt', 'Kerb', 'Grass', 'Gravel'] },
  { name: 'Pedreira', rxt: { dirt: [[2.4, 7.4], [10.2, 15.2]], jk: [8.1, 9.6, -1, 150], jumps: [10.8, 12.6] }, scenery: 'desert', street: null, runoff: 70, start: 24, pitIn: 320, pitOut: 300, // (an old granite quarry)
    wp: [[0,0],[408,0],[816,0],[1088,204],[952,476],[1224,680],[1564,544],[1768,816],[1564,1156],[1156,1224],[816,1020],[476,1156],[204,1428],[-204,1292],[-306,918],[20,734],[-204,422],[-224,136]],
    pal: { asph: '#4b4846', run: '#c9a877', runSp: '#bd9b69', grav: '#e2cfa2', out: '#a98a62', outSp: '#9e805a', wall: '#2e2e2e' },
    names: ['Asphalt', 'Kerb', 'Dirt', 'Sand'] },
];

// Surfaces: 0 asphalt, 1 kerb, 2 runoff (grass/dirt), 3 gravel/sand, 4 wall
const SURF = [
  { drag: .993, grip: .15, acc: 1 },
  { drag: .99,  grip: .12, acc: .9 },
  { drag: .975, grip: .05, acc: .5 },
  { drag: .95,  grip: .04, acc: .35 },
];

// ---- Generated tracks: a brand-new circuit from a seed (the same seed always gives the same track) ----
// A loop round a centre with random bumps, a pinch or two and the odd kink, plus a straight across the bottom for the
// pits; then it's checked like a real layout (length, and no two stretches close enough for their run-offs to touch)
// and rerolled until one passes. Scenery and colours are borrowed from the built-in tracks.
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const GEN_LOOKS = [['trees', 0, 170], ['city', 1, 40], ['desert', 2, 210], ['coast', 3, 150], ['autumn', 4, 150], ['vineyard', 5, 150], ['hoops', 7, 70]]; // scenery, colours from, run-off
const GEN_A = ['Red', 'Stone', 'Silver', 'Eagle', 'Cedar', 'Lake', 'Falcon', 'Pine', 'Sun', 'Iron', 'Wolf', 'Coral', 'Thunder', 'Maple', 'Hawk', 'Frost', 'Copper', 'Willow', 'Storm', 'Amber'];
const GEN_B = ['field', 'wood', 'haven', 'ridge', 'brook', 'point', 'vale', 'bay', 'ford', 'crest', 'moor', 'dale', 'gate', 'rock', 'mere'];
const GEN_C = ['Raceway', 'Circuit', 'Park', 'Ring', 'Motor Park', 'Grand Prix'];
const newSeed = () => 1 + ((Math.random() * 99999) | 0);
function spline(wp, per = 24) { // closed Catmull-Rom spline through the waypoints, 24 samples per waypoint (a traced track: fewer)
  const P = [], n = wp.length;
  for (let i = 0; i < n; i++) {
    const p0 = wp[(i - 1 + n) % n], p1 = wp[i], p2 = wp[(i + 1) % n], p3 = wp[(i + 2) % n];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      P.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]), wp: i, f: t }); // (f: how far on to the next waypoint)
    }
  }
  return P;
}
function genCheck(wp, minGap) { // the lap length, or 0 if the layout runs too close to itself anywhere
  const S = spline(wp), n = S.length, cu = [0];
  for (let i = 1; i < n; i++) cu[i] = cu[i - 1] + Math.hypot(S[i].x - S[i - 1].x, S[i].y - S[i - 1].y);
  const len = cu[n - 1] + Math.hypot(S[0].x - S[n - 1].x, S[0].y - S[n - 1].y);
  for (let i = 0; i < n; i += 3) for (let j = i + 3; j < n; j += 3) {
    const al = Math.min(cu[j] - cu[i], len - cu[j] + cu[i]), d = Math.hypot(S[i].x - S[j].x, S[i].y - S[j].y);
    if ((al > 900 && d < minGap) || (al > 260 && d < 200)) return 0; // (run-offs touching, or the track folding over itself)
  }
  const a = S.map((p, i) => Math.atan2(S[(i + 1) % n].y - p.y, S[(i + 1) % n].x - p.x)); // count the corners, as the track card does
  let bends = 0, sharp = 0, peak = 0, was = true;
  for (let i = 0; i < n; i++) {
    const tu = Math.abs(wrapA(a[(i + 6) % n] - a[(i - 6 + n) % n])), c = tu > .45;
    if (c && !was) { bends++; peak = 0; }
    if (c) peak = Math.max(peak, tu); else if (was && peak > 1) sharp++;
    was = c;
  }
  return bends >= 7 && sharp >= 3 ? len : 0; // (no ovals, no blobs: at least 7 corners, 3 of them proper tight ones)
}
let genCache = null;
function genTrack(seed) {
  if (genCache && (genCache.seed === seed || genCache.alias === seed)) return genCache;
  const R0 = rng(seed), pick = a => a[(R0() * a.length) | 0];
  const [scenery, like, runoff] = pick(GEN_LOOKS), base = TRACKS[like], name = pick(GEN_A) + pick(GEN_B) + ' ' + pick(GEN_C);
  const minGap = 2 * (TW / 2 + runoff) + 40;
  let wp = null, look = null;
  for (let tries = 0; tries < 600 && !wp; tries++) {
    const R = rng(seed * 7919 + tries * 104729 + 1), r = (a, b) => a + R() * (b - a);
    const K = Math.floor(r(8, 13)), raw = Array.from({ length: K }, () => r(.42, 1));
    const sm = raw.map((v, k) => (3 * v + raw[(k + 1) % K] + raw[(k + K - 1) % K]) / 5); // (lightly smoothed bumps)
    for (let p = 0; p < 3; p++) if (R() < .55) sm[1 + ((R() * (K - 1)) | 0)] *= r(.4, .7); // pinches: the track bends in on itself
    const cx = 2400, cy = 1600, RY = r(1150, 1450), RX = RY * r(1.25, 1.6), yb = cy + RY * sm[0], L = r(760, 950);
    const pts = [[cx + L, yb], [cx, yb], [cx - L, yb]]; // the start straight along the bottom, heading west (the loop runs clockwise)
    for (let k = 1; k < K; k++) {
      const a = Math.PI / 2 + (k + r(-.18, .18)) * 2 * Math.PI / K, p = [cx + Math.cos(a) * RX * sm[k], cy + Math.sin(a) * RY * sm[k]];
      const prev = pts[pts.length - 1], d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      const roll = R();
      if (roll < .38 && d > 600) { // a kink: an extra point pushed sideways, for an S-bend or a chicane
        const nx = -(p[1] - prev[1]) / d, ny = (p[0] - prev[0]) / d, o = (R() < .5 ? -1 : 1) * r(.45, 1) * Math.min(260, d * .32);
        pts.push([(prev[0] + p[0]) / 2 + nx * o, (prev[1] + p[1]) / 2 + ny * o]);
      } else if (roll < .6 && d > 500 && k > 1) pts.push(R() < .5 ? [p[0], prev[1]] : [prev[0], p[1]]); // a square corner: along, then across
      pts.push(p);
    }
    const len = genCheck(pts, minGap);
    if (!len) continue;
    const k = 9600 / len; // (every generated track is ~4.8 km)
    if (L * k < 640) continue; // (the straight must still fit the pit lane)
    const scaled = pts.map(([x, y]) => [x * k, y * k]);
    if (!genCheck(scaled, minGap)) continue;
    wp = scaled; look = { cx: cx * k, cy: cy * k, rx: RX * .34 * k, ry: RY * .28 * k };
  }
  if (!wp) { const t2 = genTrack(seed + 1); t2.alias = seed; return t2; } // (hardly ever: that seed had nothing usable)
  // Then turned round to any angle, and maybe mirrored, so the pit straight can be anywhere, facing any way, either way round
  const R1 = rng(seed * 31 + 7), turnA = R1() * Math.PI * 2, flip = R1() < .5 ? -1 : 1, ca = Math.cos(turnA), sa = Math.sin(turnA);
  const spin = ([x, y]) => [x * flip * ca - y * sa, x * flip * sa + y * ca];
  wp = wp.map(spin);
  const t = { name, seed, gen: true, scenery, street: scenery === 'city' ? 'all' : null, runoff, start: 24, wp, pal: base.pal, names: base.names };
  if ((scenery === 'coast' || scenery === 'autumn') && R0() < .6) t.lagoon = [...spin([look.cx, look.cy]), Math.min(look.rx, look.ry), Math.min(look.rx, look.ry)]; // an infield lake (round, so it fits any way up)
  return genCache = t;
}
// Your tracks (made in the track editor): kept in this browser as { id, n: name, s: scenery (GEN_LOOKS), r: run-off (0-2),
// w: the editor's points (packed), cn: [[point, corner name]], v: edits }. The track itself is a smooth curve through the
// points, re-spaced evenly (a point every 45px, like the real circuits), with its pit lane sized to fit its start straight.
const CT_KEY = 'miniRacerTracks', CT_RUNOFF = [.45, 1, 1.4], CT_RO_N = ['Tight', 'Normal', 'Wide'];
let customs = []; try { customs = (JSON.parse(localStorage.getItem(CT_KEY)) || []).filter(c => c && c.id && typeof c.w === 'string' && /^([0-9a-z]{6}){4,}$/.test(c.w)); } catch (e) {}
const saveCustoms = () => { try { localStorage.setItem(CT_KEY, JSON.stringify(customs)); } catch (e) {} };
const ctPack = pts => { const x0 = Math.min(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y)); return pts.map(p => Math.round(clamp(p.x - x0, 0, 46655)).toString(36).padStart(3, '0') + Math.round(clamp(p.y - y0, 0, 46655)).toString(36).padStart(3, '0')).join(''); };
function ctDense(pts) { // the smooth curve through the points, a point every 45px; and where each of your points landed on it
  const S = spline(pts, 24), n = S.length, cu = [0];
  for (let i = 1; i <= n; i++) cu[i] = cu[i - 1] + Math.hypot(S[i % n].x - S[i - 1].x, S[i % n].y - S[i - 1].y);
  const L = cu[n], m = Math.max(8, Math.round(L / 45)), wp = [], at = pts.map((_, k) => Math.round(cu[k * 24] / L * m) % m);
  for (let k = 0, i = 0; k < m; k++) { const d = k * L / m; while (cu[i + 1] < d) i++; const t = (d - cu[i]) / Math.max(1e-6, cu[i + 1] - cu[i]), a = S[i], b = S[(i + 1) % n]; wp.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t]); }
  return { wp, at, L };
}
function ctStraight(wp) { // how much fairly straight track there is before and after the start line (px): room for the pit lane
  const n = wp.length, hd = i => Math.atan2(wp[(i + 1) % n][1] - wp[i][1], wp[(i + 1) % n][0] - wp[i][0]), h0 = hd(0), off = i => Math.abs(wrapA(hd((i + n) % n) - h0));
  let b = 0; while (b < n / 2 && off(-b - 1) < .35) b++;
  let f = 0; while (f < n / 2 && off(f) < .35) f++;
  return [b * 45, f * 45];
}
const ctCache = new Map();
function customTrack(id) {
  const c = id === '__test' ? (ed && edData()) : id === '__rp' ? rpTrack : customs.find(t => t.id === id);
  if (!c) return null;
  const key = id + '|' + c.w + '|' + c.s + '|' + c.r + '|' + c.n + '|' + JSON.stringify(c.cn || []);
  if (ctCache.has(key)) return ctCache.get(key);
  const pts = unpackWp(c.w), { wp, at } = ctDense(pts), [scenery, like, ro0] = GEN_LOOKS[c.s] || GEN_LOOKS[0], base = TRACKS[like], [before, after] = ctStraight(wp);
  const t = { name: c.n, custom: true, cid: id, scenery, street: scenery === 'city' ? 'all' : null, runoff: Math.round(ro0 * CT_RUNOFF[c.r ?? 1]), start: 1, per: 3, fitRunoff: true, wp,
    pitIn: clamp(before - 30, 240, 660), pitOut: clamp(after - 30, 200, 560), pal: base.pal, names: base.names, cn: (c.cn || []).filter(([k]) => at[k] != null).map(([k, n]) => [at[k], n]), cnFill: true };
  if (!t.cn.length) delete t.cn;
  ctCache.set(key, t); return t;
}
const trackOf = t => typeof t === 'number' ? TRACKS[t] : t.a != null ? ARENAS[t.a] || TRACKS[0] : t.c != null ? customTrack(t.c) || TRACKS[0] : genTrack(t.g); // (a built-in track by number, { g: seed }, or { c: your track's id })
const tRef = t => t.arena ? { a: t.arena } : t.gen ? { g: t.seed } : t.custom ? { c: t.cid } : TRACKS.indexOf(t.base || t); // (and back: what loads this track)

// Track state (rebuilt by loadTrack)
let tunnel = null; // (the samples inside the tunnel, if the track has one)
let bumpy = new Uint8Array(0); // (the rough stretches: 1 = bumpy, per centreline sample)
let T, W, H, P, N, ang, turn, street, corner, ro, seglen, trackLen, cum, safe, md, tc, skc, sk, mm, MS, lamps, pit, bridge, secIdx, topLaps = [];

function backIdx(d) { let i = 0, s = 0; while (s < d) { i = (i - 1 + N) % N; s += seglen[i]; } return i; }
function fwdIdx(d) { let i = 0, s = 0; while (s < d) { s += seglen[i]; i = (i + 1) % N; } return i; }
function along(i, d) { // point d px further along the centreline from sample i
  while (d > seglen[i]) { d -= seglen[i]; i = (i + 1) % N; }
  const p = P[i], q = P[(i + 1) % N], t = d / seglen[i];
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, a: ang[i] };
}
const offset = (p, o) => ({ x: p.x - Math.sin(p.a) * o, y: p.y + Math.cos(p.a) * o, a: p.a }); // o > 0 = right of travel
const gridSlot = (k, n, back = 0) => { // grid slot k (of n cars): two by two, staggered, every slot exactly 30px behind the one before
  const p = atDist(-(55 + k * 30 + back)); return { ...offset(p, n > 1 ? (k & 1 ? 30 : -30) : 0), i: p.i };
};

// Mirror mode (Rules > Tracks): the circuit flipped left to right, scenery and all. Challenges always run the real thing
// (their medal times were set there), and so do the two tracks whose scenery is drawn from a map (Bahrain, Monte Carlo).
const NO_MIRROR = ['bahrain', 'monaco'];
const mirOn = b => !!opts.mirror && !chal && !NO_MIRROR.includes(b.scenery);
function mirrorTrack(b) { // (a flipped copy, kept with the original)
  if (b._mir && b._mir.src === b.wp) return b._mir.t;
  const xs = b.wp.map(p => p[0]), X0 = Math.min(...xs) + Math.max(...xs), mx = x => X0 - x;
  const t = { ...b, base: b, mir: true, wp: b.wp.map(([x, y]) => [mx(x), y]) };
  if (b.lagoon) t.lagoon = [mx(b.lagoon[0]), ...b.lagoon.slice(1)];
  if (b.wheel) t.wheel = [mx(b.wheel[0]), ...b.wheel.slice(1)];
  if (b.pitSide) t.pitSide = -b.pitSide;
  delete t._mir; b._mir = { src: b.wp, t };
  return t;
}
function loadTrack(ti, rev = false) { // rev: run the circuit the other way round
  if (tCur) tCur.s.rl = rl; // (the racing line, if it was worked out: kept with the track we're leaving)
  T = trackOf(ti); if (mirOn(T)) T = mirrorTrack(T);
  const tk = tcKey(rev); if (tcLoad(tk)) return; // (built before, just like this: straight back from the track cache)
  T.rev = rev; T.label = T.name + (T.gen ? ' #' + T.seed : '') + (T.cid === '__test' ? ' (test drive)' : '') + (rev ? ' Reverse' : '') + (T.mir ? ' Mirror' : ''); // (the label also keys lap records and ghosts)
  const xs = T.wp.map(p => p[0]), ys = T.wp.map(p => p[1]), M = 400;
  const ox = M - Math.min(...xs), oy = M - Math.min(...ys);
  const wp = T.wp.map(([x, y]) => [x + ox, y + oy]);
  T.shift = [ox, oy]; // so scenery given in waypoint coordinates (e.g. a lagoon) lines up
  W = Math.ceil(Math.max(...xs) + ox + M); H = Math.ceil(Math.max(...ys) + oy + M);

  P = spline(wp, T.per); // closed Catmull-Rom spline through the waypoints
  P.push(...P.splice(0, T.start || 12)); // start/finish partway along the first straight
  if (rev) { // backwards: same line, the other way, moved 100px so the pit lane (660 before, 560 after) still fits the straight
    P = [P[0], ...P.slice(1).reverse()];
    let k = 0; for (let d = 0; d < 100; k++) d += Math.hypot(P[k + 1].x - P[k].x, P[k + 1].y - P[k].y);
    P.push(...P.splice(0, k));
  }
  N = P.length;
  ang = P.map((p, i) => { const q = P[(i + 1) % N]; return Math.atan2(q.y - p.y, q.x - p.x); });
  turn = P.map((_, i) => wrapA(ang[(i + 6) % N] - ang[(i - 6 + N) % N]));
  street = P.map(p => T.street === 'all' || (!!T.street && p.wp >= T.street[0] && p.wp <= T.street[1]));
  corner = turn.map(t => Math.abs(t) > 0.45);
  ro = P.map((_, i) => TW / 2 + (street[i] ? 38 : T.runoff)); // runoff half-width
  seglen = P.map((p, i) => { const q = P[(i + 1) % N]; return Math.hypot(q.x - p.x, q.y - p.y); });
  trackLen = seglen.reduce((a, b) => a + b, 0);
  cum = []; seglen.reduce((s, l, i) => (cum[i] = s) + l, 0); // distance from the start line to each sample
  if (T.fitRunoff) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { // (a real circuit, packed tight: no run-off reaching another stretch)
    const al = Math.abs(cum[i] - cum[j]); if (Math.min(al, trackLen - al) < 420) continue;
    const half = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y) / 2 - 6; if (half < ro[i]) ro[i] = Math.max(TW / 2 + 12, half);
  }
  secIdx = [0, cum.findIndex(d => d >= trackLen / 3), cum.findIndex(d => d >= trackLen * 2 / 3)];
  rl = null; // (the racing line: worked out when first needed) // where sectors 2 and 3 start
  safe = P.map((_, i) => { // AI corner speed from local curvature (heading change per px over ±40px)
    let a = i, b = i, da = 0, db = 0;
    while (da < 40) { a = (a - 1 + N) % N; da += seglen[a]; }
    while (db < 40) { db += seglen[b]; b = (b + 1) % N; }
    return clamp(AI_CORNER * (da + db) / Math.abs(wrapA(ang[b] - ang[a])), 3.5, 11);
  });
  buildPit(); rxGeom(); // (a rallycross circuit: its dirt, the joker loop, the jumps)
  tunnel = null;
  if (T.tunnel) { const [a, b] = T.tunnel; tunnel = new Set(); for (let i = 0; i < N; i++) if (P[i].wp >= a && P[i].wp < b) tunnel.add(i); }
  // Bumpy stretches: 2-4 per track, away from the start (a street circuit gets more)
  bumpy = new Uint8Array(N);
  const BR = rng(nameHash(T.label) + 991), br = (a, b) => a + BR() * (b - a); // (the same bumps every time on a given track)
  for (let z = 0, zones = T.arena ? 0 : T.street === 'all' ? 4 : 2 + (BR() * 2 | 0); z < zones; z++) {
    const a = Math.floor(br(.15, .9) * N), len = Math.round(br(10, 20));
    for (let k = 0; k < len; k++) bumpy[(a + k) % N] = 1;
  }
  // Bridge, where the track crosses itself: the samples on the deck, the ones passing underneath (for as long as
  // a car is hidden below it), and a checkpoint halfway round the loop between them so it can't be skipped
  bridge = null;
  if (T.bridge) {
    const [u0, u1, l0, l1] = T.bridge; let bd = Infinity, iu = 0, il = 0;
    for (let i = 0; i < N; i++) if (P[i].wp >= u0 && P[i].wp <= u1)
      for (let j = 0; j < N; j++) if (P[j].wp >= l0 && P[j].wp <= l1) {
        const d = (P[i].x - P[j].x) ** 2 + (P[i].y - P[j].y) ** 2; if (d < bd) { bd = d; iu = i; il = j; }
      }
    const near = (c, r) => { const s = new Set(); for (let k = 0; k < N; k++) { const d = Math.abs(cum[k] - cum[c]); if (Math.min(d, trackLen - d) < r) s.add(k); } return s; };
    const upper = near(iu, 240);
    const d1 = (iu - il + N) % N, d2 = N - d1; // the loop is the shorter way round between the two passes (either direction)
    bridge = { upper, under: near(il, 190), deck: [...upper].sort((a, b) => a - b), mid: d1 <= d2 ? (il + (d1 >> 1)) % N : (iu + (d2 >> 1)) % N };
  }

  // Surface map (flat colours, read back as data)
  const mc = mk(W, H), mx = mc.getContext('2d', { willReadFrequently: true });
  build(mx, { asph: 'rgb(0,0,0)', kerb: 'rgb(60,0,0)', run: 'rgb(120,0,0)', grav: 'rgb(180,0,0)', out: 'rgb(250,0,0)' }, false);
  { const d = mx.getImageData(0, 0, W, H).data, n = W * H; md = new Uint8Array(n); for (let i = 0; i < n; i++) md[i] = d[i << 2]; } // (one byte a pixel: only the red channel means anything)
  placeStands(); // before the scenery, which then builds around them

  // Visual track
  const lw = lookWx ?? (opts.wx === WX_RANDOM ? 0 : opts.wx); SUNB = bakeSun(lw); T.look = lookKey(lw); T.pal = seasonPal(T.pal0 || (T.pal0 = T.pal)); // (the time of year, and where the sun is, painted in)
  tc = mk(W, H); const v = tc.getContext('2d');
  build(v, T.pal, true);
  const pal = T.pal;
  if (!opts.classic) artGround(v); // the new look: textured surfaces, the racing line, kerbs, grid boxes (classic: specks)
  else for (let i = 0, n = W * H / 50; i < n; i++) { // texture specks
    const x = Math.random() * W, y = Math.random() * H, s = surf(x, y);
    if (s === 0) { v.fillStyle = Math.random() < .5 ? '#505056' : '#35353a'; v.fillRect(x, y, 2, 2); }
    else if (s === 3) { v.fillStyle = Math.random() < .5 ? '#b09766' : '#f4e2b4'; v.fillRect(x, y, 3, 3); }
    else if (s === 2) { v.fillStyle = pal.runSp; v.fillRect(x, y, 2, 4); }
    else if (s === 4) { v.fillStyle = pal.outSp; v.fillRect(x, y, 4, 4); }
  }
  if (T.arena) arenaPaint(v); // (an arena: its markings)
  if (rxT) rxPaint(v); // (rallycross: the dirt, the joker loop, the jumps)
  spots = []; roofs = []; boards = []; // (noted as the scenery's painted: see Scenery life)
  scenery(v);
  if (rxT && !opts.classic) rxDress(v); // (rallycross: fences, hay bales, the spectator banks, the big screen)
  if (!opts.classic) artBarriers(v); // tyre walls on the fast corners, advertising boards along the straights
  // Lamp posts (also light up the track at night)
  lamps = [];
  const LS = T.floodlit ? 5 : 8; // (a floodlit circuit: towers down both sides, close together)
  for (let i = 0; i < N; i += LS) for (const s of T.floodlit ? [-1, 1] : [(i / 8) % 2 ? 1 : -1]) {
    const a = ang[i], d = ro[i] + 20;
    if (s === pit.side && pit.set.has(i)) continue;
    const x = P[i].x - Math.sin(a) * s * d, y = P[i].y + Math.cos(a) * s * d;
    if (surf(x, y) !== 4 || inStand(x, y)) continue;
    const px = v.getImageData(x | 0, y | 0, 1, 1).data; if (px[2] > px[0] + 40) continue; // (not out on the water)
    lamps.push({ x, y });
    v.fillStyle = '#222'; v.beginPath(); v.arc(x, y, 5, 0, 7); v.fill();
    v.fillStyle = '#ffe9a8'; v.beginPath(); v.arc(x, y, 3, 0, 7); v.fill();
  }
  if (T.scenery === 'neon' && !opts.classic) lamps.push(...neonLights); // (the neon glows at night)
  if (tunnel) for (const i of tunnel) if (i % 5 === 0) for (const s of [-1, 1]) lamps.push({ ...offset({ x: P[i].x, y: P[i].y, a: ang[i] }, s * (TW / 2 + 8)), rgb: '255,168,80', r: 95 }); // (the tunnel's lights)
  pitDecor(v);
  paintStands(v);
  placePosts();
  // Start/finish checkered line
  v.save(); v.translate(P[0].x, P[0].y); v.rotate(ang[0]);
  for (let r = 0; r < (T.arena ? 0 : 2); r++) for (let j = -TW / 2; j < TW / 2; j += 10) {
    v.fillStyle = ((r + Math.round(j / 10)) & 1) ? '#fff' : '#111'; v.fillRect(r * 8 - 8, j, 8, 10);
  }
  v.restore();

  // Minimap + skid layer
  // (drawn big once, then scaled down to whichever minimap size is chosen, and for the menu's track preview)
  MS = 360 / W; mm = mk(360, Math.ceil(H * MS)); const m = mm.getContext('2d');
  m.scale(MS, MS); m.lineCap = m.lineJoin = 'round';
  m.lineWidth = 110; m.strokeStyle = 'rgba(0,0,0,.55)'; runs(m, () => true); // dark outline
  m.lineWidth = 34; m.strokeStyle = '#7a7f88'; polyline(m, pit.path);
  m.lineWidth = 70; m.strokeStyle = '#e6e9ee'; runs(m, () => true); if (T.arena) { m.fillStyle = '#e6e9ee'; m.beginPath(); P.forEach((p, k) => k ? m.lineTo(p.x, p.y) : m.moveTo(p.x, p.y)); m.closePath(); m.fill(); }
  const s0 = offset({ x: P[0].x, y: P[0].y, a: ang[0] }, -60), s1 = offset({ x: P[0].x, y: P[0].y, a: ang[0] }, 60);
  m.lineWidth = 26; m.lineCap = 'butt'; m.strokeStyle = '#e33'; m.beginPath(); m.moveTo(s0.x, s0.y); m.lineTo(s1.x, s1.y); m.stroke(); // start line
  skc = mk(W, H); sk = skc.getContext('2d');
  // Facts for the menu's track card (1 px = half a metre)
  let bends = 0; for (let i = 0; i < N; i++) if (corner[i] && !corner[(i - 1 + N) % N]) bends++;
  T.info = { km: (trackLen / 2000).toFixed(1), cw: ang.reduce((s, a, i) => s + wrapA(ang[(i + 1) % N] - a), 0) > 0, bends, kind: T.custom ? 'Your track' : T.rxt ? 'Rallycross circuit' : T.real ? 'Real circuit' : T.street === 'all' ? 'Street circuit' : 'Road course', fig8: !!T.fig8 };

  buildCornerNames(); buildElevation(); buildRubber(); buildKerbs(); drawKerbExtras(tc.getContext('2d')); puddlesInit();
  ghost = null; ghostTime = Infinity; if (opts.ghOwn === 2) loadBestGhost();
  try { topLaps = JSON.parse(localStorage.getItem('miniRacerTop_' + T.label)) || []; } catch (e) { topLaps = []; }
  cam = { x: P[0].x, y: P[0].y }; wetMasks = null;
  try { setT(1, 0, 0, 1, 0, 0); ctx.drawImage(tc, 0, 0, 1, 1); ctx.drawImage(skc, 0, 0, 1, 1); } catch (e) {} // (send the big track images to the graphics card now, while loading, not on the first frame of the race)
  tcSave(tk); // (into the track cache)
}
