// ---- The engine: a GT3's twin-turbo V8 (after a Bentley Continental GT3 onboard). A cross-plane V8 fires 4 times a
// revolution; its uneven exhaust pulses add the half and quarter orders (the deep, loping burble). All through a little
// saturation and an exhaust filter that opens with the throttle, plus: exhaust roar (noise), the turbos' whistle as the
// boost builds, the blow-off "pssht" when you lift, straight-cut gear whine, a "brap" at each upshift, and crackles and
// bangs on the overrun and changing down. The revs come from the gearbox (see gearbox).
const volOf = k => (opts[k] ?? 8) / 8; // (Settings: 0-10, 8 is the normal level)
const SHIFT_DROP = [0, .66, .74, .79, .82, .85]; // (the revs just after changing up into each gear, as a share of the redline)
// Each car model's own engine (Options > Sound > Engines), after the GT3 cars they're styled on: a twin-turbo V6, a flat-six
// that revs to 9,400, the twin-turbo V8 (the original), a big 6.2 litre V8 without turbos, and a turbo straight-six.
// red: the redline; div: the main note is the revs / div (a V8's uneven pulses sound best at half its firing rate, the
// even-firing sixes nearer their own); sub: the lower notes under it (the crank and cam orders) and the lope's; burble:
// how loud those are (a cross-plane V8's burble); lope: the note's wobble; bright: the exhaust filter; harm, even: how
// fast the harmonics fall away and how strong the even ones are (lower: raspier); turbo: 0 for none (no whistle, no
// blow-off); roar: exhaust noise; pop: crackles on the overrun; vol: loudness.
const ENGINES = [
  { n: 'twin-turbo V6', red: 8000, div: 22, sub: [3, 6, 12], burble: .5, lope: .05, bright: 1.15, harm: 1, even: .9, turbo: .9, roar: .9, pop: 1, vol: .85 },
  { n: 'flat-six', red: 9400, div: 24, sub: [3, 6, 12], burble: .6, lope: .06, bright: 1.4, harm: .9, even: 1, turbo: 0, roar: 1.15, pop: .7, vol: .92 },
  { n: 'twin-turbo V8', red: 7200, div: 30, sub: [2, 4, 8], burble: 1, lope: .16, bright: 1, harm: 1.15, even: .75, turbo: 1, roar: 1, pop: 1, vol: 1 },
  { n: '6.2 litre V8', red: 7000, div: 30, sub: [2, 4, 8], burble: 1.25, lope: .22, bright: .85, harm: 1.25, even: .7, turbo: 0, roar: 1.4, pop: 1.4, vol: 1.05 },
  { n: 'turbo straight-six', red: 7400, div: 22, sub: [3, 6, 12], burble: .45, lope: .04, bright: 1.05, harm: 1.05, even: .85, turbo: 1.3, roar: .85, pop: .8, vol: .9 },
  // (v103) the rallycross cars: a 2-litre turbo four with anti-lag (alag: the bangs and flames off the throttle), and the Lites' four
  { n: 'turbo four (anti-lag)', red: 8800, div: 30, sub: [2, 4, 8], burble: .35, lope: .03, bright: 1.35, harm: .95, even: 1, turbo: 1.6, roar: 1.25, pop: 2.2, vol: 1.02, alag: 1 },
  { n: 'four-cylinder (Lites)', red: 8000, div: 30, sub: [2, 4, 8], burble: .3, lope: .03, bright: 1.25, harm: 1, even: .95, turbo: 1.1, roar: 1, pop: 1.5, vol: .9 },
];
const engOf = t => ENGINES[(opts.engSnd ?? 1) ? (t && t.liv ? t.liv.model | 0 : opts.model | 0) : 2] || ENGINES[2]; // (All the same: the V8)
function engineInit() {
  const out = ac.createGain(); out.gain.value = 0;
  const post = ac.createGain(); out.connect(post); post.connect(ac.destination); // (everything from the car: also into the echoes)
  // Echoes (Options > Sound > Engines): a tunnel's reverb (a made-up impulse: a burst of reflections dying away) and a
  // slap-back off a close wall (under a bridge, the pit garages)
  const ir = ac.createBuffer(2, ac.sampleRate * 1.8 | 0, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ac.sampleRate / .38); }
  const rev = ac.createConvolver(), revG = ac.createGain(); rev.buffer = ir; revG.gain.value = 0; post.connect(revG).connect(rev).connect(ac.destination);
  const slap = ac.createDelay(.5), slapFb = ac.createGain(), slapLp = ac.createBiquadFilter(), slapG = ac.createGain();
  slap.delayTime.value = .085; slapFb.gain.value = .28; slapLp.type = 'lowpass'; slapLp.frequency.value = 2400; slapG.gain.value = 0;
  post.connect(slapG).connect(slap).connect(slapLp).connect(ac.destination); slapLp.connect(slapFb).connect(slap);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .8; lp.connect(out);
  const shaper = ac.createWaveShaper(), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(2.4 * x) / Math.tanh(2.4); }
  shaper.curve = curve; shaper.oversample = '2x'; shaper.connect(lp);
  const mix = ac.createGain(); mix.gain.value = .5; mix.connect(shaper);
  const n = 28, re = new Float32Array(n), waves = ENGINES.map(e => { const im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = (k % 2 ? 1 : e.even) / k ** e.harm; return ac.createPeriodicWave(re, im); }); // (each engine's firing pulse: strong low harmonics, falling away)
  const osc = (type, f, g) => { const o = ac.createOscillator(); if (type === 'wave') o.setPeriodicWave(waves[2]); else o.type = type; o.frequency.value = f; const gn = ac.createGain(); gn.gain.value = g; o.connect(gn); o.start(); return [o, gn]; };
  const [fire, fireG] = osc('wave', 200, .75), [half, halfG] = osc('sawtooth', 100, .5), [quarter, quarterG] = osc('triangle', 50, .45);
  fireG.connect(mix); halfG.connect(mix); quarterG.connect(mix);
  const [lope, lopeG] = osc('sine', 25, .16); lopeG.connect(mix.gain); // (the loping: the whole note wobbling at an eighth of the firing rate)
  const noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const roar = ac.createBufferSource(); roar.buffer = noiseBuf; roar.loop = true;
  const roarBp = ac.createBiquadFilter(); roarBp.type = 'bandpass'; roarBp.frequency.value = 300; roarBp.Q.value = 1;
  const roarG = ac.createGain(); roarG.gain.value = 0; roar.connect(roarBp).connect(roarG).connect(lp); roar.start();
  const [turbo, turboG] = osc('sine', 2500, 0), [whine, whineG] = osc('sine', 600, 0);
  turboG.connect(out); whineG.connect(out);
  return { out, post, revG, slapG, slap, lp, mix, fire, half, quarter, lope, lopeG, halfG, quarterG, roarBp, roarG, turbo, turboG, whine, whineG, noiseBuf, waves, v: ENGINES[2], boost: 0, was: false };
}
// Other cars (Options > Sound > Engines): the car nearest the one you're watching gets an engine note of its own (a simpler
// voice of its model's engine, louder the closer, dropping in pitch as it goes past: "neeeowww"), and every car near the
// camera is heard changing up (the "brap" of the ignition cut).
function othersInit() {
  const o = ac.createOscillator(), sub = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(), sg = ac.createGain();
  o.setPeriodicWave(eng.waves[2]); sub.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = .7; g.gain.value = 0; sg.gain.value = .35;
  o.connect(lp); sub.connect(sg).connect(lp); lp.connect(g).connect(eng.post); o.start(); sub.start();
  eng.nb = { o, sub, lp, g, v: ENGINES[2] };
}
function othersSound(h) {
  const E = eng; if (!E || !E.nb || !h) return;
  const k = opts.others ?? 2, now = ac.currentTime, vol = volOf('volEng'), nb = E.nb;
  let best = null, bd = 520;
  if (k === 2 && !muted) for (const c of cars) { if (c === h || c.out || c.gone || c.inPit) continue; const d = Math.hypot(c.x - h.x, c.y - h.y); if (d < bd) { bd = d; best = c; } }
  if (best) {
    const V = engOf(best); if (nb.v !== V) { nb.v = V; nb.o.setPeriodicWave(E.waves[ENGINES.indexOf(V)]); }
    const gb = gearboxAt(best, step), lo = gb.g ? V.red * SHIFT_DROP[gb.g] : 2600, rpm = Math.max(1800, lo + (V.red - lo) * gb.s);
    const dx = best.x - h.x, dy = best.y - h.y, dd = Math.max(1, bd), vr = ((best.vx || 0) - (h.vx || 0)) * dx / dd + ((best.vy || 0) - (h.vy || 0)) * dy / dd;
    const f = rpm / V.div * clamp(1 / (1 + vr / 45), .7, 1.4), near = 1 - bd / 520; // (Doppler: closing, higher; going away, lower)
    if (isFinite(f)) { nb.o.frequency.setTargetAtTime(f, now, .03); nb.sub.frequency.setTargetAtTime(f / V.sub[0], now, .03); }
    nb.lp.frequency.setTargetAtTime(500 + 1400 * clamp((rpm - 2000) / (V.red - 2000), 0, 1) * V.bright, now, .05);
    nb.g.gain.setTargetAtTime(.02 * near * near * V.vol * vol, now, .05);
  } else nb.g.gain.setTargetAtTime(0, now, .08);
  if (k >= 1 && !muted && step > GO) for (const c of cars) { // (the gear changes of the cars around the camera)
    if (c === h || c.out || c.gone) continue;
    const d = Math.hypot(c.x - cam.x, c.y - cam.y); if (d > 600) continue;
    const gb = gearboxAt(c, step); if (gb.shiftAt === step && gb.up) { const q = (1 - d / 600) ** 2; engineBang(.08 * q, 430 + rnd(-40, 40)); engineBang(.06 * q, 640, .04); }
  }
}
function engineBang(vol, fq, delay = 0, len = .06) { // one pop or bang out of the exhaust (or, high and long, the blow-off valve)
  if (muted || !eng || !isFinite(vol) || !isFinite(fq)) return;
  const t0 = ac.currentTime + delay, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = eng.noiseBuf; bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 1.4;
  g.gain.setValueAtTime(Math.max(.0006, vol * volOf('volEng')), t0); g.gain.exponentialRampToValueAtTime(.0005, t0 + len);
  src.connect(bp).connect(g).connect(eng.post || ac.destination); src.start(t0, Math.random() * 1.5, len + .02); // (bangs echo in the tunnel too)
}
function engineSound(t, throttle, clock) { if (eng) engineSoundAt(t, throttle, clock ?? step); }
function engineSoundAt(t, throttle, step) {
  const now = ac.currentTime, E = eng, V = engOf(t), gb = gearbox(t, step), g = gb.g, since = step - (gb.shiftAt ?? -99), me = t === car ? 1 : .55;
  if (E.v !== V) { E.v = V; E.fire.setPeriodicWave(E.waves[ENGINES.indexOf(V)]); } // (another car, another engine)
  const RED = V.red, lo = g ? RED * SHIFT_DROP[g] : 2600, blip = !gb.up && since < 8, cut = gb.up && since < 4;
  let rpm = Math.max(1800, lo + (RED - lo) * gb.s); if (blip) rpm = Math.min(RED, rpm * 1.12); // (a blip of the throttle changing down)
  const f = rpm / V.div, rn = clamp((rpm - 2000) / (RED - 2000), 0, 1); // (the main note)
  if (!isFinite(f)) return;
  const set = (p, v, tc = .03) => { if (isFinite(v)) p.setTargetAtTime(v, now, tc); }; // (never hand the audio a bad number)
  const tb = (opts.engTurbo ?? 1) ? V.turbo : 0, pops = [0, 1, 2][opts.engPops ?? 1], vol = volOf('volEng');
  set(E.fire.frequency, f); set(E.half.frequency, f / V.sub[0]); set(E.quarter.frequency, f / V.sub[1]); set(E.lope.frequency, f / V.sub[2]); set(E.lopeG.gain, V.lope, .1);
  set(E.halfG.gain, .55 * V.burble * (1 - .35 * rn)); set(E.quarterG.gain, .45 * V.burble * (1 - .5 * rn)); // (the burble at low revs, giving way to the scream near the top)
  E.boost += ((throttle ? rn : 0) - E.boost) * (throttle ? .035 : .2); // (the turbos spool up with revs and throttle)
  set(E.lp.frequency, 480 + (throttle ? 1700 : 600) * rn * V.bright + 300 * E.boost * Math.min(1, V.turbo), .05);
  set(E.roarBp.frequency, f * 1.5); set(E.roarG.gain, (throttle ? .22 : .07) * (.3 + rn) * V.roar);
  set(E.turbo.frequency, 1300 + 2400 * E.boost, .08); set(E.turboG.gain, muted ? 0 : .008 * tb * E.boost ** 2 * me * vol, .08);
  set(E.whine.frequency, 110 + Math.abs(t.f) * 55); set(E.whineG.gain, muted || opts.engWhine === 0 ? 0 : .007 * Math.min(1, Math.abs(t.f) / 11) * me * vol);
  set(E.out.gain, muted ? 0 : me * V.vol * (throttle ? .05 : .032) * (cut ? .3 : 1) * vol, cut ? .008 : .04);
  if (pops && since === 0 && gb.up && throttle) { engineBang(.12 * me, 450); engineBang(.09 * me, 650, .045); }   // the "brap" of the ignition cut
  if (pops && since === 0 && !gb.up) { engineBang(.14 * me, 380); if (Math.random() < .6 * V.pop * pops) engineBang(.1 * me, 600, .07); } // a bang changing down
  if (pops && !throttle && rn > .3 && Math.random() < .07 * rn * V.pop * pops) engineBang(rnd(.04, .12) * me, rnd(300, 900));  // crackles on the overrun
  if (tb && E.was && !throttle && E.boost > .45) engineBang(.05 * me * Math.min(1.3, tb), 2200, 0, .28);          // the blow-off valve: pssht
  if (V.alag && pops && !throttle && rn > .15 && Math.random() < .09 * pops) { engineBang(rnd(.12, .22) * me, rnd(200, 380), 0, .1); if (t.x != null) t.alagAt = step; } // (anti-lag: big bangs off the throttle, and a flame)
  E.was = throttle;
  surfSound(t, now, me); // (the tyres: the squeal, and the surface)
  const eo = opts.echo ?? 1, inT = !!(tunnel && t.idx != null && tunnel.has(t.idx)), under = t.level === -1; // (echoes: in the tunnel, under a bridge, by the pit garages)
  set(E.revG.gain, muted ? 0 : inT ? .5 * eo : under ? .12 * eo : 0, .12);
  set(E.slapG.gain, muted ? 0 : inT || under ? .35 * eo : t.inPit ? .22 * eo : 0, .08); set(E.slap.delayTime, inT ? .06 : under ? .045 : .11, .2);
}
// ---- The tyres on each surface (Options > Sound > Tyres), for the car you're driving or watching: the squeal on the
// tarmac (softer on a kerb, lower and softer in the wet), the rumble strips' "brrrr" (a burst every stripe), gravel and
// sand crunching (a patter of stones), grass swishing, and the hiss of tyres through standing water.
function surfInit() {
  const mk = fill => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); fill(d); return b; };
  const white = mk(d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  const grit = mk(d => { for (let i = 0; i < d.length; ) { const n = 40 + Math.random() * 400 | 0, a = Math.random() ** 2; for (let j = 0; j < n && i < d.length; j++, i++) d[i] = (Math.random() * 2 - 1) * a * Math.exp(-j / (n * .3)); } }); // (stones: little bursts)
  const loop = (buf, type, fq, q, into = ac.destination) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.loop = true; f.type = type; f.frequency.value = fq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(into); s.start(); return { s, f, g }; };
  const rg = ac.createGain(); rg.gain.value = 0; rg.connect(ac.destination);
  const gate = ac.createGain(); gate.gain.value = .5; gate.connect(rg); // (the rumble strips: tyre noise switched on and off by each stripe)
  const osc = ac.createOscillator(), og = ac.createGain(); osc.type = 'square'; osc.frequency.value = 40; og.gain.value = .5; osc.connect(og).connect(gate.gain); osc.start();
  const rn = loop(white, 'lowpass', 450, .7, gate); rn.g.gain.value = 1;
  const drops = mk(d => { for (let k = 0; k < 900; k++) { const at = Math.random() * (d.length - 400) | 0, a = .3 + Math.random() * .7, n = 60 + Math.random() * 200 | 0; for (let j = 0; j < n; j++) d[at + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / (n * .25)); } }); // (drops on a roof: sharp little ticks)
  sfx = { gravel: loop(grit, 'bandpass', 2200, .8), grass: loop(white, 'lowpass', 700, .7), wet: loop(white, 'highpass', 2800, .7), osc, rg,
    rain: loop(white, 'bandpass', 4200, .5), roof: loop(drops, 'highpass', 1400, .7) };
}
function surfSound(t, now, me) {
  const v = volOf('volFx'), sp = Math.min(1, Math.abs(t.f || 0) / 11), real = t.x != null, s = real ? t.s | 0 : 0, nm = (T.names && T.names[s] || '').toLowerCase();
  const paved = s <= 1 || /pave|run-off/.test(nm), wl = real && !muted ? wetAt(t) : 0;
  const set = (p, x, tc = .05) => { if (isFinite(x)) p.setTargetAtTime(x, now, tc); };
  const sq = [0, .5, 1, 1.6][opts.sfxSqueal ?? 2] * (paved ? (s === 1 ? .6 : 1) : 0) * (1 - .55 * wl); // (no squeal off the tarmac: the grass and gravel have their own sounds)
  set(squeal.gain, muted ? 0 : clamp(((t.slip || 0) - 1) / 2, 0, 1) * .06 * me * sq * v);
  if (squealBp) set(squealBp.frequency, 1800 - 500 * wl, .2);
  if (!sfx) return;
  const on = real && !muted && (opts.sfxSurf ?? 1) === 1, sand = /sand/.test(nm), dirt = /dirt/.test(nm);
  const crunch = on && (s === 3 || (s === 2 && dirt)) ? (sand ? .15 : .24) * (s === 2 ? .6 : 1) : 0;
  set(sfx.gravel.g.gain, crunch * sp ** .7 * me * v); set(sfx.gravel.f.frequency, sand ? 1100 : 2200, .1); set(sfx.gravel.s.playbackRate, .6 + .8 * sp);
  set(sfx.grass.g.gain, on && s === 2 && !paved && !dirt ? .06 * sp * me * v : 0);
  set(sfx.osc.frequency, 22 + 75 * sp); set(sfx.rg.gain, on && s === 1 && sp > .05 ? .12 * (.4 + .6 * sp) * me * v : 0, .02);
  set(sfx.wet.g.gain, real && !muted && (opts.sfxWet ?? 1) === 1 && paved ? .01 * wl * sp ** 1.5 * me * v : 0, .1);
  const rk = opts.sfxRain ?? 2, rn = real && !muted && rk ? rainAt(t.x, t.y) : 0, cover = tunnel && t.idx != null && tunnel.has(t.idx) ? 0 : t.level === -1 ? .35 : 1; // (the rain: none in the tunnel, less under a bridge)
  set(sfx.rain.g.gain, .012 * rn * cover * v, .3); set(sfx.roof.g.gain, rk === 2 ? .03 * rn * cover * v : 0, .3);
}
function beep(fq, dur, type = 'square', vol = .05) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = fq; g.gain.value = vol * volOf('volFx');
  g.gain.setTargetAtTime(0, ac.currentTime + dur * .6, .03);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur + .2);
}

// ---- Generated music: the menu has its own tune, and every track one of its own (made up from its name), all played
// live by little synths: drums, bass, a chord pad, an arpeggio and a lead. It builds through 8-bar sections, holds back
// to just the pad while the start lights come on, kicks in at GO, and goes up a gear on the final lap. Dynamic music
// (Options > Sound > Music): a heartbeat under the lights, tension building in a close fight (a pulse on the chord's root,
// the hi-hats filling in, risers and snare rolls into each phrase), a touch quicker on the final lap (and a key change if
// you like), and muffled behind a safety car.
let mus = null;
const SCALES = [[0, 2, 3, 5, 7, 8, 10], [0, 2, 3, 5, 7, 9, 10], [0, 2, 4, 5, 7, 9, 11], [0, 2, 4, 5, 7, 9, 10]]; // minor, dorian, major, mixolydian
const PROGS = [[0, 5, 2, 6], [0, 3, 6, 2], [0, 4, 5, 3], [5, 3, 0, 4], [0, 6, 5, 6], [0, 3, 4, 4], [0, 5, 3, 4], [0, 2, 5, 4]]; // chords, as scale steps
function makeSong(seed, race) { // everything about a tune, from a seed: key, scale, chords, speed and every pattern
  const R = rng(seed), pick = a => a[(R() * a.length) | 0];
  const s = { bpm: race ? 122 + R() * 18 : 92 + R() * 14, root: 38 + ((R() * 12) | 0), scale: pick(SCALES), prog: pick(PROGS) };
  s.kick = race ? pick([[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], [1,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0], [1,0,0,1,0,0,1,0,1,0,0,0,0,0,1,0]])
                : pick([[1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0]]);
  s.snare = [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,R() < .4 ? 1 : 0];
  s.hat = pick([[0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0], [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]]);
  s.bass = pick([[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0], [1,0,0,0,1,0,1,0,1,0,0,0,1,0,1,1]]);
  s.oct = s.bass.map(() => R() < .25 ? 12 : 0);
  s.arp = Array.from({ length: 16 }, () => R() < .6 ? [0, 2, 4, 7][(R() * 4) | 0] : -1);   // (steps up the chord)
  s.lead = Array.from({ length: 32 }, () => R() < .42 ? pick([0, 1, 2, 3, 4, 5, 7, 9]) : -1); // (a 2-bar tune, in scale steps)
  return s;
}
function musicInit() {
  mus = { out: ac.createGain(), lp: ac.createBiquadFilter(), key: null, step: 0, next: 0, tense: 0, lift: 0, liftNow: 0 };
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4;
  mus.lp.type = 'lowpass'; mus.lp.frequency.value = 16000; mus.lp.Q.value = .7; // (muffled behind a safety car)
  mus.out.gain.value = 0; mus.out.connect(mus.lp).connect(comp).connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  mus.noise = b;
  setInterval(musicTick, 50); // (notes are booked a quarter of a second ahead, on the audio clock, so the timing is exact)
}
const midiHz = m => 440 * 2 ** ((m - 69) / 12);
function tone(t, midi, dur, type, vol, cut) {
  const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
  o.type = type; o.frequency.value = midiHz(midi); f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.setTargetAtTime(0, t + dur * .55, dur * .25);
  o.connect(f).connect(g).connect(mus.out); o.start(t); o.stop(t + dur + .4);
}
function drum(t, kind) {
  const g = ac.createGain();
  if (kind === 'kick' || kind === 'beat') { // a thump: a sine sweeping down (beat: softer and deeper, a heartbeat)
    const hb = kind === 'beat', o = ac.createOscillator(); o.frequency.setValueAtTime(hb ? 95 : 140, t); o.frequency.exponentialRampToValueAtTime(hb ? 34 : 40, t + .12);
    g.gain.setValueAtTime(hb ? .38 : .5, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(mus.out); o.start(t); o.stop(t + .3);
    return;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), hat = kind === 'hat'; // snare and hi-hat: bursts of filtered noise
  s.buffer = mus.noise; f.type = hat ? 'highpass' : 'bandpass'; f.frequency.value = hat ? 7500 : 1700;
  g.gain.setValueAtTime(hat ? .08 : .26, t); g.gain.exponentialRampToValueAtTime(.001, t + (hat ? .045 : .16));
  s.connect(f).connect(g).connect(mus.out); s.start(t); s.stop(t + .2);
}
function riser(t, dur, k) { // a whoosh of noise rising into the next phrase
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = mus.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.5;
  f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(6000, t + dur);
  g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.08 * k, t + dur * .95); g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(f).connect(g).connect(mus.out); s.start(t); s.stop(t + dur + .05);
}
function playStep(sg, n, t) { // one 16th note: sections of 8 bars (intro, groove, + the tune, breakdown), round and round
  const s = n % 16, bar = (n / 16) | 0, sec = mus.hype ? 2 : (bar >> 3) % 4, ch = sg.prog[bar % 4], len = 60 / (mus.bpm || sg.bpm) / 4;
  if (s === 0) mus.liftNow = mus.lift; // (a key change waits for the next bar)
  const root = sg.root + mus.liftNow, deg = d => sg.scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  if (s === 0) for (const k of [0, 2, 4]) tone(t, root + 24 + deg(ch + k), len * 16, 'triangle', .035, 1600); // the pad: the chord, held for the bar
  if (mus.calm) { if (mus.beat && (s === 0 || s === 3 || (mus.beat > 1 && (s === 8 || s === 11)))) drum(t, 'beat'); return; } // (the start lights: just the pad, and a heartbeat)
  const q = mus.muffle, tn = mus.dyn ? mus.tense : 0; // (behind a safety car: no drums)
  if (!q && sg.kick[s] && sec !== 3) drum(t, 'kick');
  if (!q && sg.snare[s] && (sec === 1 || sec === 2)) drum(t, 'snare');
  if (!q && (sg.hat[s] || tn > .55) && (sec !== 0 || tn > .55)) drum(t, 'hat'); // (a close fight: the hats fill in)
  if (sg.bass[s]) tone(t, root + deg(ch) + sg.oct[s], len * 1.7, 'sawtooth', .12, 650);
  if (q) return;
  if (sg.arp[s] >= 0 && sec >= 1) tone(t, root + 36 + deg(ch + sg.arp[s]), len * .9, 'square', .022, 2800);
  const l = sg.lead[(bar % 2) * 16 + s];
  if (l >= 0 && sec === 2) tone(t, root + 36 + deg(ch + l), len * 2.3, 'square', .03, 2200);
  if (tn > .3 && s % 2 === 0) tone(t, root + 12 + deg(ch), len * .8, 'sawtooth', .05 * tn, 900 + 1400 * tn); // (the pulse: tension)
  if (tn > .6 && bar % 4 === 3 && s === 0) riser(t, len * 16, tn);        // (a riser into each 4-bar phrase...)
  if (tn > .75 && bar % 4 === 3 && s >= 12) drum(t, 'snare');              // (...and a snare roll)
}
// How tense the race is for the car you're watching (0 to 1): a close fight with the car ahead or behind (Options > Sound >
// Music > Close fight: how close), more so for the podium; the final lap. Also livens up the crowd.
function raceTension() {
  if (!racing() || step < GO || finished || sc || fcy || redFlag) return 0;
  const h = watching() ? specTarget : car; if (!h || h.out || h.done) return 0;
  const order = standings(), i = order.indexOf(h), W = [0, .6, 1, 1.6][opts.musBattle ?? 2];
  const gp = o => o && !o.out && !o.done && Math.abs(o.maxS - h.maxS) < N ? Math.abs(o.gap - h.gap) : 99;
  const g = Math.min(gp(order[i - 1]), gp(order[i + 1]));
  let k = W && g < W ? (1 - g / W) * (i <= 2 ? 1 : .8) : 0;
  if (finalSaid) k = Math.max(k, .45);
  return k;
}
function musicTick() {
  if (!mus) return;
  mus.tense += (raceTension() - mus.tense) * .06; // (builds, and fades, over a second or two: for the music and the crowd)
  crowdTick(); // (the crowd too)
  const reelM = mode === 'replay' && !!reelRun, menuish = mode === 'menu' || mode === 'qresult' || reelM, on = !muted && !document.hidden && (opts.music === 2 || (opts.music === 1 && menuish));
  mus.out.gain.setTargetAtTime(on ? (menuish ? .75 : .35) * volOf('volMus') * (mus.duck && ac.currentTime < mus.duck ? .15 : 1) : 0, ac.currentTime, mus.duck && ac.currentTime < mus.duck ? .08 : .6); // (quieter under the engines; ducking under the victory sting)
  const key = reelM ? 'reel' : menuish ? 'menu' : T.label; // (a new tune for the menu, and for each track)
  if (key !== mus.key) { mus.key = key; mus.song = makeSong(reelM ? 4242 : menuish ? 1987 : nameHash(T.label) * 131 + 7, !menuish || reelM); mus.step = 0; mus.next = ac.currentTime + .1; }
  const dyn = (opts.musDyn ?? 1) === 1, fin = dyn ? opts.musFinal ?? 1 : 1; // (Dynamic music off: just up a gear on the final lap, as it always did)
  mus.calm = racing() && step < GO; mus.hype = racing() && finalSaid && !finished && fin > 0;
  mus.muffle = dyn && (opts.musSC ?? 1) === 1 && racing() && !!(sc || fcy || redFlag);
  mus.beat = dyn && (opts.musBeat ?? 1) === 1 && mus.calm && GO - step < 420 ? (GO - step < 200 ? 2 : 1) : 0; // (a heartbeat, quickening as the lights come on)
  mus.lift = mus.hype && fin === 2 ? 2 : 0; mus.bpm = mus.song.bpm * (mus.hype && dyn ? 1.04 : 1); mus.dyn = dyn;
  mus.lp.frequency.setTargetAtTime(mus.muffle ? 650 : 16000, ac.currentTime, .5);
  if (!on) { mus.next = ac.currentTime + .1; return; }
  while (mus.next < ac.currentTime + .25) { playStep(mus.song, mus.step++, mus.next); mus.next += 60 / mus.bpm / 4; }
}

// ---- Drivers ----
const FRIENDS = ['Tia', 'Cody', 'Billy', 'Ryan', 'Julian']; // always in the race (as many as fit)
const ROOKIE_NAMES = ['Kai', 'Nell', 'Arlo', 'Zara', 'Remy', 'Juno', 'Milo', 'Skye', 'Otto', 'Vera', 'Finn', 'Ines', 'Theo', 'Lola', 'Axel', 'Mira', 'Enzo', 'Cleo', 'Hugo', 'Isla']; // (new drivers, waiting for their debut: see the paddock)
const NAMES = [...FRIENDS, 'Bolt', 'Sunny', 'Moss', 'Blaze', 'Frost', 'Nova', 'Viper', 'Rex', 'Echo', 'Jett',
               'Luna', 'Onyx', 'Pike', 'Rook', 'Sable', 'Titan', 'Kobra', 'Dash', 'Mako', 'Quill',
               'Ace', 'Blitz', 'Cruz', 'Drift', 'Ember', 'Flash', 'Grit', 'Hawk', 'Ion', 'Jinx',
               'Kite', 'Lynx', 'Mint', 'Nitro', 'Orbit', 'Pulse', 'Quake', 'Rogue', 'Scout', 'Turbo',
               'Ultra', 'Volt', 'Wolf', 'Xeno', 'Yeti', 'Zest', 'Apex', 'Bandit', 'Comet', 'Dune',
               'Fang', 'Storm', 'Halo', 'Indy', 'Jazz', 'Karma', 'Loki', 'Spark', 'Neon', 'Raven', ...ROOKIE_NAMES]; // (the rookies last: they race once they've made their debut, see the paddock)
const MAX_CARS = 60; // biggest grid, including you
// Pace: the slowest AI driver is at most 5% off the fastest, however big the field (in Race mode your rivals are
// ranked, the first the quickest; in Spectate everyone rolls a pace in that range)
const PACE_SPREAD = .05, racePace = (i, n) => 1 - PACE_SPREAD * i / Math.max(1, n - 1);
const BASE_COLS = ['#2b6fe0', '#f2c230', '#2fb24a', '#8a4dff', '#9be7ff'];
const aiCol = i => BASE_COLS[i] || `hsl(${(i * 67) % 360},${70 + (i % 3) * 10}%,${46 + (i % 4) * 7}%)`;
const nameCol = name => aiCol(NAMES.indexOf(name)); // every driver keeps their own colour
// ...and their own race number, 1-99 (a fixed shuffle; whoever would have your number gets a spare one instead)
const RACE_NUMS = (() => { const R = rng(67), a = Array.from({ length: 99 }, (_, i) => i + 1); for (let i = 98; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const numOf = name => { const i = Math.max(0, NAMES.indexOf(name)), n = RACE_NUMS[i]; return n === opts.num ? RACE_NUMS[65 + (i % 34)] : n; };
const shuffled = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const anyOf = a => a[(Math.random() * a.length) | 0];
// Who's racing, and how quick each of them is. The friends always get a seat, then a random mix of everyone else.
// Race mode: paces are ranks spread over PACE_SPREAD, handed out at random (so it's not always the same driver on
// top); Spectate: everyone rolls a pace in that range. A championship keeps the same line-up and paces all season.
function pickDrivers(n, race) {
  const lineup = [...shuffled(FRIENDS), ...shuffled(NAMES.filter(x => !FRIENDS.includes(x) && inPaddock(x)))].slice(0, n), pace = {};
  shuffled(lineup).forEach((name, rank) => pace[name] = race ? racePace(rank, n) : rnd(1 - PACE_SPREAD, 1));
  return { lineup, pace };
}
// Personalities: every driver has one for good, so the same names race the same way every time. agg / err are their
// usual aggression and mistake rate (give or take a little each race); the others each tweak one thing.
const PERSONAS = [
  { n: 'Late braker', ic: '⚡', agg: .8, err: 1.15, late: 1.6 },     // goes for gaps more often, and brakes later doing it
  { n: 'Rocket starter', ic: '🚀', agg: .6, err: 1, react: .45 },    // lightning off the line
  { n: 'Smooth operator', ic: '✨', agg: .35, err: .6, wear: .9 },   // tidy, and easy on the tyres
  { n: 'Hothead', ic: '🔥', agg: .92, err: 1.45, grudge: 2 },        // on the edge, and never forgets a hit
  { n: 'Rain master', ic: '🌧', agg: .5, err: .8, rain: .5 },        // loses half as much pace in the wet
  { n: 'Rookie', ic: '🔰', agg: .55, err: 1.75 },                    // quick, but raw
  { n: 'Tyre whisperer', ic: '🌿', agg: .4, err: .8, wear: .78 },    // runs long stints
  { n: 'The Wall', ic: '🛡', agg: .62, err: .9, defend: 2 },         // very hard to get past
  { n: 'Veteran', ic: '🎖', agg: .45, err: .5, grudge: .3 },         // calm, clean, quick to forgive
  { n: 'Qualifying ace', ic: '⏱', agg: .5, err: 1, quali: 1.012 },  // finds an extra 1% over one lap
];
const persona = name => PERSONAS[(Math.max(0, NAMES.indexOf(name)) * 7 + 3) % PERSONAS.length]; // (spread evenly; the friends all differ)

// ---- Menu / settings ----
const COLS = ['#e0262b', '#ff7a1a', '#c040e0', '#f0f0f0', '#18c0c0', '#ff5fa8'];
const COL_NAMES = ['Red', 'Orange', 'Purple', 'White', 'Teal', 'Pink'];
// AI difficulty: m scales their pace; on the harder levels they also corner faster (cf), brake later (bf) and turn in harder (st)
// AI difficulty. Easy/Normal scale the AI's pace (m). Medium is the AI's natural pace. Hard and Expert aim at a lap time:
// `target` x Medium's lap on this track, the same on every track (so a track with lots of corners doesn't make them
// superhuman). They get there by cornering faster (cf), braking later (bf) and turning in harder (st), all from one
// knob q, which is worked out per track (and direction) by running laps off-screen: see aiCalib.
const DIFF = [{ n: 'Easy', m: .86 }, { n: 'Normal', m: .94 }, { n: 'Medium', m: 1 }, { n: 'Hard', m: 1, target: .935, qi: 0 }, { n: 'Expert', m: 1, target: .9, qi: 1, top: 1.02 }];
let aiQ = 1; // (the knob for this race: 1 = Medium)
const qK = (q, k) => k === 'cf' ? q : k === 'bf' ? Math.min(1.3, 1 + .3 * (q - 1)) : k === 'st' ? Math.min(2.2, 1 + .72 * (q - 1)) : 1;
const aiK = k => { if (mode === 'spectate') return 1; const d = DIFF[opts.diff]; return k === 'top' ? d.top ?? 1 : d.target ? qK(aiQ, k) : 1; };
const AI_Q = {}; // (worked out once per track and direction, and kept: label -> [Hard, Expert])
function aiCalib() { // find q for Hard and Expert on this track, so their flying lap is target x Medium's
  if (AI_Q[T.label]) return AI_Q[T.label];
  try { const c = JSON.parse(localStorage.getItem('miniRacerAIQ') || '{}'); if (c.v === AI_Q_V && c[T.label]) return AI_Q[T.label] = c[T.label]; } catch (e) {}
  const keepMode = mode, keepDiff = opts.diff, keepQ = aiQ; mode = 'race'; opts.diff = 3;
  const lapAt = q => { aiQ = q; return refLap(true); };
  const base = (() => { opts.diff = 2; const t = refLap(true); opts.diff = 3; return t; })(), out = [];
  for (const target of [.935, .9]) { // bisection on q (lap time falls as q rises, until the straights cap it)
    opts.diff = target > .92 ? 3 : 4; // (Expert as itself: with its extra top speed)
    let lo = 1, hi = 2.6;
    if (lapAt(hi) > base * target) { out.push(hi); continue; } // (a track of long straights: as quick as they can go)
    for (let it = 0; it < 9; it++) { const mid = (lo + hi) / 2; if (lapAt(mid) > base * target) lo = mid; else hi = mid; }
    out.push(+hi.toFixed(3));
  }
  mode = keepMode; opts.diff = keepDiff; aiQ = keepQ;
  AI_Q[T.label] = out;
  try { const c = JSON.parse(localStorage.getItem('miniRacerAIQ') || '{}'); if (c.v !== AI_Q_V) for (const k in c) delete c[k]; c.v = AI_Q_V; c[T.label] = out; localStorage.setItem('miniRacerAIQ', JSON.stringify(c)); } catch (e) {}
  return out;
}
const AI_Q_V = 2; // (bump when the AI's driving changes, so every track is worked out again)
const WEATHER = ['Sunny', 'Rain', 'Night', 'Sunset', 'Dawn', 'Fog'], WX_RANDOM = WEATHER.length; // (menu choice after the last: Random)
const MODES = ['Race', 'Time Trial', 'Spectate'], MODE_IDS = ['race', 'trial', 'spectate'];
const opts = { track: 0, mode: 0, season: 0, quali: 1, laps: 3, rivals: 3, field: 8, diff: 1, wear: 1, damage: 1, pdmg: 1, aggr: 1, errs: 2, weather: 0, col: 0, mm: 0, layout: 0, pname: '', num: 7, livery: 0, rot: 0, event: 0, cal: [], voice: 1, format: 0, music: 2, mph: 0, classic: 0, radio: 1, voiceName: '', volEng: 8, volFx: 8, volMus: 8 };
const EVENTS = ['Single race', 'Championship · 3 rounds', 'Championship · 5 rounds', 'Championship · all tracks', 'Championship · custom'];
const FORMATS = ['Grand Prix', 'Sprint + Grand Prix', 'Elimination', 'Endurance', 'Two races (reverse grid)'], ENDUR_MIN = [10, 20, 30, 45, 60], QUALIS = ['Off', 'One session', 'Knockout Q1–Q3'];
const sprintLaps = () => Math.max(1, Math.round(opts.laps / 3)); // a sprint is a third of the distance
const LIVERIES = ['Centre stripe', 'Twin stripes', 'Two-tone', 'Racing band', 'Plain', 'Chevrons', 'Two-colour flanks', 'Diagonal sash', 'Wide band', 'Fade', 'Pinstripes', 'Contrast nose & tail', 'Chequered band', 'Hoops',
  'Flames', 'Lightning', 'Carbon fibre', 'Gold leaf', 'Camo', // (these five: unlocked by levelling up)
  'Starry night', 'Raindrops', 'Laurels', 'Spectre', 'Purple sector', 'Speed lines', 'Globetrotter', 'Crown', 'Shark', 'Hat-trick']; // (and these ten: collected with achievements, see ACH_LIV)
const PALETTE = ['#e0262b', '#b3121a', '#ff7a1a', '#ffb300', '#f2c230', '#fff159', '#9bd23c', '#2fb24a', '#0f7a3a', '#18c0c0', '#00a3d9', '#2b6fe0',
                 '#0b2d6b', '#5b3fd9', '#8a4dff', '#c040e0', '#ff5fa8', '#ff9fc7', '#f0f0f0', '#c0c4ca', '#6b7078', '#26282d', '#111317', '#c9a227'];
const DECALS = ['None', 'NITRO', 'TURBO X', 'APEX', 'VELOCITY', 'MINI RACER', 'SUNNY COLA', 'GRIP TYRES', 'BLAZE FUEL', 'ORBIT', 'HYPERION', 'ZEST', 'YOUR NAME'];
const myCol = () => opts.colHex || COLS[opts.col]; // (your car's colour: from the livery editor, or one of the six)
const myColName = () => opts.colHex ? 'Custom' : COL_NAMES[opts.col];
const DMG_NAMES = ['Off', 'Normal', 'High'], DMG_MULT = [0, 1, 2.5]; // damage per hit, x this
const AGGR = [{ n: 'Low', f: a => a * .35 }, { n: 'Normal', f: a => a }, { n: 'High', f: a => .45 + a * .55 }]; // reshapes each driver's aggression
const ERRS = [{ n: 'Off', m: 0 }, { n: 'Low', m: .5 }, { n: 'Normal', m: 1 }, { n: 'High', m: 2 }];      // x how often the AI make mistakes
try { Object.assign(opts, JSON.parse(localStorage.getItem('miniRacerOpts4')) || {}); } catch (e) {}
try { if (!opts.pname) opts.pname = localStorage.getItem('miniRacerName') || ''; } catch (e) {} // (the name you gave for ghost codes before)
const dn = name => name === 'You' ? opts.pname || 'You' : name; // how a driver is shown: your own name instead of "You"
if ((opts.diffV | 0) < 2) { if (opts.diff >= 2) opts.diff++; opts.diffV = 2; } // (Medium now sits between Normal and Hard)
opts.diff = clamp(opts.diff | 0, 0, 4);
if (!opts.voiceV) { if (opts.voice === 1) opts.voice = 2; opts.voiceV = 1; } // (commentary now comes with a co-host)
if (opts.nTracks == null) opts.nTracks = 10; // (settings saved when there were fewer tracks: keep Random and Generated pointing at themselves)
if (opts.track >= opts.nTracks) opts.track += TRACKS.length - opts.nTracks; opts.nTracks = TRACKS.length;
opts.track = clamp(opts.track | 0, 0, TRACKS.length + 1 + customs.length); // TRACKS.length = Random (one of the tracks), + 1 = Generated (a new one), then your tracks
if (opts.wx == null) opts.wx = opts.weather;         // wx = menu choice (WX_RANDOM = Random); weather = what this race actually has
if (!opts.wx2) { if (opts.wx === 3) opts.wx = WX_RANDOM; opts.wx2 = 1; } // (settings saved before Sunset/Dawn/Fog: 3 meant Random)
if (!opts.mm2) { opts.mm = 0; opts.mm2 = 1; } // (the minimap now starts small)
if (opts.event == null) opts.event = opts.season ? 3 : 0;             // (settings saved before championship lengths: on = every track)
if (!Array.isArray(opts.cal) || !opts.cal.length) opts.cal = TRACKS.map((_, k) => k); // custom calendar: every track to start with
const RANDOM_TRACK = () => opts.track === TRACKS.length, GEN_TRACK = () => opts.track === TRACKS.length + 1;
const inPool = k => (!!(opts.alts ?? 1) || !TRACKS[k].alt) && !TRACKS[k].rxt, trackPool = () => TRACKS.map((_, k) => k).filter(inPool); // (Rules > Tracks: alternate layouts on or off)
const curCustom = () => opts.track >= TRACKS.length + 2 ? customs[opts.track - TRACKS.length - 2] || null : null; // (one of your tracks is picked)
const curRef = () => GEN_TRACK() ? { g: opts.seed || (opts.seed = newSeed()) } : curCustom() ? { c: curCustom().id } : Math.min(opts.track, TRACKS.length - 1);
const menuTrackName = () => curCustom() ? curCustom().n : GEN_TRACK() ? 'a generated track' : (TRACKS[opts.track] || TRACKS[0]).name;
function menuTrack() {
  if (RANDOM_TRACK()) return;
  const ref = curRef(), want = trackOf(ref);
  if ((T.base || T) !== want || !!T.mir !== mirOn(want) || T.rev !== (opts.layout === 1)) loadTrack(ref, opts.layout === 1);
}
function askSeed() { // play a track a friend generated: type in its seed
  const v = parseInt(prompt('Track seed (1-99999) - a friend can tell you theirs:', opts.seed) || '', 10);
  if (v >= 1 && v <= 99999) { opts.seed = v; menuTrack(); saveOpts(); }
}
const pickRev = () => opts.layout === 2 ? Math.random() < .5 : opts.layout === 1; // Layout: Normal / Reverse / Mixed (either, at random)
const cyc = (v, d, n) => (v + d + n) % n;
const ROWS = [ // the RACE tab: the race you're about to start (click a row to pick it, again to change it; or its arrows)
  { group: 'RACE', label: 'Track', val: () => RANDOM_TRACK() ? 'Random' : GEN_TRACK() ? 'Generated' : curCustom() ? '✎ ' + curCustom().n + (isFav(opts.track) ? '  ★' : '') : TRACKS[opts.track].name + (isFav(opts.track) ? '  ★' : ''), ch: d => { do opts.track = cyc(opts.track, d, TRACKS.length + 2 + customs.length); while (opts.track < TRACKS.length && !inPool(opts.track)); menuTrack(); } },
  { label: 'Layout', val: () => ['Normal', 'Reverse', 'Mixed'][opts.layout], ch: d => { opts.layout = cyc(opts.layout, d, 3); menuTrack(); } },
  { label: 'Mode', val: () => MODES[opts.mode], ch: d => opts.mode = cyc(opts.mode, d, 3) },
  { label: 'Event', on: [0, 2], val: () => EVENTS[opts.event],
    ch: d => { opts.event = cyc(opts.event, d, EVENTS.length); if (opts.event === 4) calOpen = true; } }, // (custom: pick the tracks)
  { label: 'Practice', on: [0], val: () => (opts.practice | 0) ? `${PRAC_MIN[opts.practice]} minutes` : 'Off', ch: d => opts.practice = cyc(opts.practice | 0, d, PRAC_MIN.length) }, // (a timed session first: try the track and your setup)
  { label: 'Qualifying', on: [0, 2], val: () => QUALIS[opts.quali], ch: d => opts.quali = cyc(opts.quali, d, 3) },
  { label: 'Format', on: [0, 2], val: () => FORMATS[opts.format], ch: d => opts.format = cyc(opts.format, d, FORMATS.length) },
  { label: 'Start', on: [0, 2], val: () => ['Standing', 'Rolling'][opts.start | 0], ch: d => opts.start = cyc(opts.start | 0, d, 2) }, // (rolling: a formation run behind the pace car, then the green flag)
  { label: () => opts.format === 3 && opts.mode !== 1 ? 'Length' : 'Laps', on: [0, 2], val: () => opts.format === 3 && opts.mode !== 1 ? `${ENDUR_MIN[opts.endIdx ?? 2]} minutes` : opts.laps,
    ch: d => opts.format === 3 && opts.mode !== 1 ? opts.endIdx = cyc(opts.endIdx ?? 2, d, ENDUR_MIN.length) : opts.laps = clamp(opts.laps + d, 1, 20) },
  { label: () => opts.mode === 2 ? 'AI cars' : 'Rivals', on: [0, 2], val: () => opts.mode === 2 ? opts.field : opts.rivals, warn: () => chaosField(),
    ch: d => opts.mode === 2 ? opts.field = clamp(opts.field + d, 2, MAX_CARS) : opts.rivals = clamp(opts.rivals + d, 1, MAX_CARS - 1) }, // up to 60 cars, you included
  { group: 'CONDITIONS', label: 'Weather', val: () => opts.wx === WX_RANDOM ? 'Random' : WEATHER[opts.wx], ch: d => opts.wx = cyc(opts.wx, d, WX_RANDOM + 1) },
  { label: 'Tyre wear', on: [0, 2], val: () => WEAR_NAMES[opts.wear], ch: d => opts.wear = cyc(opts.wear, d, 3) },
  { label: 'Damage', on: [0, 2], val: () => DMG_NAMES[opts.damage], ch: d => opts.damage = cyc(opts.damage, d, 3) },
  { group: 'AI', label: 'Difficulty', on: [0], val: () => DIFF[opts.diff].n, ch: d => opts.diff = cyc(opts.diff, d, DIFF.length) },
  { label: 'AI aggression', on: [0, 2], val: () => AGGR[opts.aggr].n, ch: d => opts.aggr = cyc(opts.aggr, d, 3) },
  { label: 'AI mistakes', on: [0, 2], val: () => ERRS[opts.errs].n, ch: d => opts.errs = cyc(opts.errs, d, 4) },
  { group: 'YOU', label: 'Car', on: [0, 1], val: () => MODELS[opts.model | 0].n, ch: d => opts.model = cyc(opts.model | 0, d, GT_N) },
  { label: 'Car colour', on: [0, 1], val: null, ch: d => opts.col = cyc(opts.col, d, COLS.length) },
  { group: 'RULES', label: 'Rules', val: () => presetOf('rules'), ch: d => cyclePreset('rules', d) }, // (the Rules tab's presets: every rule at once)
];
const GROWS = [ // the GARAGE tab: you and your car
  { group: 'DRIVER', label: 'Your name', val: () => opts.pname || 'You (click to set)', ch: () => askName() },
  { label: 'Co-driver (endurance)', val: () => (opts.coName || '').trim() || 'Picked each race', ch: () => { const n = prompt('Your co-driver in endurance races (leave it empty to have one picked for you):', opts.coName || ''); clearKeys(); if (n !== null) { opts.coName = n.trim().slice(0, 12); saveOpts(); } } },
  { label: 'Car number', val: () => '#' + opts.num, ch: d => opts.num = (opts.num - 1 + d + 99) % 99 + 1 },
  { group: 'CAR', label: 'Car', val: () => MODELS[opts.model | 0].n, ch: d => opts.model = cyc(opts.model | 0, d, GT_N) },
  { label: 'Car colour', val: null, ch: d => { opts.colHex = null; opts.col = cyc(opts.col, d, COLS.length); } },
  { label: 'Livery', val: () => LIVERIES[opts.livery], ch: d => { do opts.livery = cyc(opts.livery, d, LIVERIES.length); while (!livUnlocked(opts.livery)); } },
  { label: '🎨 Livery editor', val: () => '▶', ch: () => livOpen = true },
  { label: '⛑ Helmet designer', val: () => `${HELM_PATS[myHelm().pat]} ▶`, ch: () => helmOpen = true },
]; // (+ the setup rows: see SETUP)
const curRows = () => menuTab === 'garage' ? GROWS : ROWS;
const rowOn = r => { const R = curRows()[r]; return !!R && (!R.on || R.on.includes(opts.mode)); };

let revT = null;
function revTest() { // the engine on its own: a launch through the gears, a lift, and back down (Options: Sound)
  audio(); if (!eng || muted) return;
  if (revT) clearInterval(revT);
  const c = { f: 0, liv: { model: opts.model | 0 } }; let k = 0; // (your car's engine)
  revT = setInterval(() => {
    const thr = k < 190 || (k > 250 && k < 300);
    c.f = thr ? Math.min(11, c.f * .993 + .17) : Math.max(0, c.f - (k > 300 ? .09 : .04));
    engineSound(c, thr, 1e6 + k);
    if (++k > 420) { clearInterval(revT); revT = null; eng.out.gain.setTargetAtTime(0, ac.currentTime, .1); eng.turboG.gain.setTargetAtTime(0, ac.currentTime, .1); eng.whineG.gain.setTargetAtTime(0, ac.currentTime, .1); }
  }, 1000 / 60);
}
// The Options tab: how the game looks, sounds and plays
// (defOptsFirst: put a section at the top of its page rather than the end)
function defOptsFirst(tab, cat, sec, list) { const i = OPTS.findIndex(o => o.tab === tab && o.cat === cat); OPTS.splice(i < 0 ? OPTS.length : i, 0, ...list.map(o => ({ tab, cat, sec, ...o }))); }
// Graphics quality: Low / Medium / High set every effect at once (Low for slower computers and phones)
const QUAL = [['gfxLight', [0, 1, 1]], ['gfxParts', [0, 1, 2]], ['gfxSkids', [0, 1, 1]], ['gfxCrowd', [0, 1, 1]], ['gfxHaze', [0, 0, 1]], ['gfxWet', [0, 1, 1]],
              ['gfxRain', [0, 1, 1]], ['gfxSand', [0, 1, 1]], ['gfxFx', [0, 1, 1]], ['gfxLeaves', [0, 1, 2]]], QNAMES = ['Low', 'Medium', 'High'];
const qualityOf = () => QNAMES.find((n, k) => QUAL.every(([id, v]) => (opts[id] ?? v[2]) === v[k])) || 'Custom';
function setQuality(k) { for (const [id, v] of QUAL) opts[id] = v[k]; saveOpts(); }
const PF = () => [0, .35, 1][opts.gfxParts ?? 2]; // (how many smoke / dust / spray particles: a share of the full amount)
const volFmt = v => v ? v * 10 + '%' : 'Off';
defOpts('opts', 'Graphics', 'Look', [
  { id: 'turntable', label: 'Garage turntable', vals: ['Still', 'Slow', 'Fast'], def: 1, desc: 'Your car in the Garage turns on a platform (drag it to spin it yourself; click it to rev the engine).' },
  { id: 'classic', label: 'Art style', vals: ['New', 'Classic'], def: 0, set: () => toggleClassic(), desc: 'Classic is the original flat look for the track, scenery and cars (the secret way: type "classic" on the menu).' },
]);
defOpts('opts', 'Graphics', 'Colours', [
  { id: 'cbMode', label: 'Colour-blind mode', vals: ['Off', 'Red-green', 'Blue-yellow'], def: 0, desc: 'Swaps every colour that means something (up or down, faster or slower, the sectors, tyre wear and temperature, the racing line, the classes) for ones that stay apart. Red-green, the most common kind: blue for good and orange for bad; sectors violet, yellow and grey. Blue-yellow: teal for good, red for bad.' },
]);
defOptsFirst('opts', 'Graphics', 'Quality', [
  { label: 'Quality', val: qualityOf, set: d => { const k = QNAMES.indexOf(qualityOf()); setQuality(k < 0 ? 2 : cyc(k, d, 3)); }, desc: 'Sets all the effects below at once. Low is for slower computers and phones; Custom means you have changed some yourself.' },
  { id: 'autoQ', label: 'Auto quality', vals: OFFON, def: 1, desc: 'If the game starts running slowly in a race, the effects are turned down a notch by themselves.' },
  { id: 'fpsCap', label: 'Frame rate limit', vals: ['None', '60 fps', '30 fps'], def: 0, desc: 'Draw fewer frames a second: easier on a slow computer, and on a phone\'s battery. The game itself still runs at full speed.' },
]);
defOpts('opts', 'Graphics', 'Effects', [
  { id: 'gfxLight', label: 'Night lighting', vals: ['Simple', 'Full'], def: 1, desc: 'Full: coloured light pools, glowing headlights and tail lights. Simple: just the darkness and the lit areas.' },
  { id: 'gfxParts', label: 'Smoke, dust and spray', vals: ['Off', 'Some', 'Lots'], def: 2, desc: 'Tyre smoke, dust off the gravel, spray in the wet, smoke from damaged cars.' },
  { id: 'gfxSkids', label: 'Skid marks', vals: OFFON, def: 1, desc: 'Black lines left on the track by sliding and locked tyres.' },
  { id: 'gfxCrowd', label: 'Crowds', vals: ['Still', 'Animated'], def: 1, desc: 'Animated: the fans jump up as cars go by, cheer overtakes and do Mexican waves.' },
  { id: 'gfxHaze', label: 'Heat haze', vals: ['Off', 'Hot days', 'Desert only'], def: 1, desc: 'The shimmer over the ground in the heat. Hot days: on any track baking in the sun, building as the track heats up through the afternoon (in the desert, always). Desert only: just the desert tracks.' },
  { id: 'gfxWet', label: 'Wet track', vals: OFFON, def: 1, desc: 'The track darkening as it soaks, and the dry line appearing as it stops raining.' },
  { id: 'gfxRain', label: 'Rain', vals: ['Light', 'Heavy'], def: 1, desc: 'How many raindrops are drawn when it rains.' },
  { id: 'gfxSand', label: 'Blowing sand', vals: OFFON, def: 1, desc: 'Sand blowing across the desert tracks.' },
  { id: 'gfxFx', label: 'Fireworks and debris', vals: OFFON, def: 1, desc: 'Fireworks for the winner, and bits of carbon left on the track after a crash.' },
  { id: 'gfxLeaves', label: 'Leaves and dust', vals: ['Off', 'Some', 'Lots'], def: 2, desc: 'Bits blowing across the track on the wind, to suit the place and the time of year: leaves among the trees (autumn colours, spring blossom), dust off dry ground, litter on the street circuits. The cars stir them up as they pass.' },
  { id: 'flashes', label: 'Lightning', vals: ['Bright flashes', 'Gentle'], def: 0, desc: 'Gentle: a thunderstorm lights the screen with a soft glow instead of bright flickering flashes (for anyone sensitive to flashing lights).' },
  { id: 'autoLights', label: 'Headlights', vals: ['In the dark', 'Automatic'], def: 1, desc: 'Automatic: each driver switches their lights on at their own moment as the light fades (dusk, an endurance race\'s sunset, the rain), with a flick as they come on.' },
  { id: 'pitCrew', label: 'Pit crews', vals: OFFON, def: 1, desc: 'The crews run out when a car stops: four on the wheel guns, a jack at each end, and the lollipop man (red, then green: go).' },
  { id: 'tyreLook', label: 'Tyre wear on the cars', vals: OFFON, def: 1, desc: 'The tyres go from glossy black to a worn grey, with the compound\'s colour on the sidewall.' },
  { id: 'dirt', label: 'Dirt on the cars', vals: OFFON, def: 1, desc: 'Trips over the grass and the gravel, and following in the spray, leave a car grubby (brown from the back and down the sides), a little more every lap.' },
  { id: 'helmets', label: 'Helmets', vals: OFFON, def: 1, desc: 'The drivers\' helmets, just visible through the windscreens, in their colours.' },
  { id: 'wetShine', label: 'Wet line sheen', vals: OFFON, def: 1, desc: 'When the track is soaked, the racing line glistens down the middle.' },
  { id: 'finalConf', label: 'Final-lap confetti', vals: OFFON, def: 1, desc: 'The main grandstand throws ticker tape as the leader starts the last lap.' },
  { id: 'bigScreens', label: 'Big screens', vals: OFFON, def: 1, desc: 'Big screens behind the grandstands showing the race: the top three and the lap, a close-up of the leader, the latest news.' },
  { id: 'pitScreens', label: 'Pit wall screens', vals: OFFON, def: 1, desc: 'A timing monitor on the pit wall by each team\'s box: their car\'s position, last lap, sectors and the gap ahead; now and then the top four.' },
  { id: 'victoryFlag', label: 'Victory lap', vals: OFFON, def: 1, desc: 'The winner waves a chequered flag from the cockpit on the way round after the finish, and the grandstands stand as they pass.' },
]);
defOpts('opts', 'Sound', 'Volume', [
  { id: 'volEng', label: 'Engines', rng: [0, 10, 1], def: 8, fmt: volFmt, ch: () => revTest(), desc: 'Your engine, and the car the camera is on.' },
  { id: 'volFx', label: 'Effects', rng: [0, 10, 1], def: 8, fmt: volFmt, ch: () => beep(880, .08), desc: 'Tyre squeal, bangs, beeps.' },
  { id: 'volCrowd', label: 'Crowd', rng: [0, 10, 1], def: 8, fmt: volFmt, desc: 'The crowd: its hum all race, the cheers and the gasps.' },
  { id: 'volMus', label: 'Music', rng: [0, 10, 1], def: 8, fmt: volFmt, desc: "The menu's tune, and every track's own." },
  { label: 'Engine sound', act: () => revTest(), btn: () => revT ? 'Revving…' : '▶  Rev it', desc: 'Hear your car\'s engine on its own: a launch through the gears, a lift, and back down.' },
]);
defOpts('opts', 'Sound', 'Engines', [
  { id: 'engSnd', label: 'Engine sounds', vals: ['All the same', 'Each car its own'], def: 1, ch: () => revTest(), desc: 'Each car its own: every model has its own engine, after the GT3 car it is styled on: a twin-turbo V6 (Ferrari-style), a flat-six that revs to 9,400 (Porsche-style), a twin-turbo V8 (Bentley-style), a big 6.2 litre V8 (Mercedes-style) and a turbo straight-six (BMW-style). All the same: every car has the twin-turbo V8.' },
  { id: 'engTurbo', label: 'Turbo whistle', vals: OFFON, def: 1, ch: () => revTest(), desc: 'The turbos whistling as they spool up, and the blow-off valve\'s "pssht" when you lift (turbo engines only).' },
  { id: 'engPops', label: 'Pops and bangs', vals: ['Off', 'Some', 'Lots'], def: 1, ch: () => revTest(), desc: 'The "brap" changing up, bangs changing down and the crackles off the throttle.' },
  { id: 'others', label: 'Other cars', vals: ['Off', 'Gear changes', 'Engines and gear changes'], def: 2, desc: 'The car nearest the one you are watching gets its own engine note, louder the closer, dropping in pitch as it goes past ("neeeowww"); and you hear the cars around the camera changing gear.' },
  { id: 'echo', label: 'Echoes', vals: ['Off', 'On', 'Strong'], def: 1, desc: 'The engine echoing in a tunnel (Marina Nights), under a bridge, and off the pit garages.' },
  { id: 'engWhine', label: 'Gearbox whine', vals: OFFON, def: 1, ch: () => revTest(), desc: 'The straight-cut gears whining, rising with your speed.' },
]);
defOpts('opts', 'Sound', 'Tyres', [
  { id: 'sfxSqueal', label: 'Tyre squeal', vals: ['Off', 'Quiet', 'Normal', 'Loud'], def: 2, desc: 'The tyres squealing as they slide: on the tarmac only, softer on a kerb, and lower and softer in the wet.' },
  { id: 'sfxSurf', label: 'Surface sounds', vals: OFFON, def: 1, desc: 'The rumble strips\' "brrrr", gravel and sand crunching, grass swishing, for the car you are driving or watching.' },
  { id: 'sfxWet', label: 'Wet tyres hiss', vals: OFFON, def: 1, desc: 'The hiss of the tyres through standing water, louder the wetter and the faster.' },
]);
defOpts('opts', 'Sound', 'Rain', [
  { id: 'sfxRain', label: 'Rain', vals: ['Off', 'Rain', 'Rain on the roof'], def: 2, desc: 'The hiss of the rain all around (none in a tunnel, less under a bridge); and the patter of the drops on the car\'s roof.' },
]);
defOpts('opts', 'Sound', 'Crowd', [
  { id: 'crowdHum', label: 'Crowd hum', vals: ['Off', 'By the grandstands', 'Everywhere'], def: 1, desc: 'The murmur of the crowd all race: louder as the camera passes a grandstand, or as loud all the way round.' },
  { id: 'crowdFollow', label: 'Follows the race', vals: OFFON, def: 1, desc: 'Rising as the start lights come on, a roar at the start and for the winner, louder for close fights and the final lap, hushed behind a safety car. Off: a steady hum.' },
  { id: 'crowdGasp', label: 'Gasps', vals: OFFON, def: 1, desc: 'An "ooh!" from the stands at a big crash.' },
  { id: 'crowdChant', label: 'Chants', vals: OFFON, def: 1, desc: 'Now and then the grandstand near the camera chants for its favourite, each track in its own style: a name chant, clapping, air horns or drums. Lead the race and they chant your name.' },
  { label: 'Hear a chant', act: () => { audio(); if (crowd && stands.length) { const s = stands[0], k = cam.x; cam.x = s.x; const ky = cam.y; cam.y = s.y; chant(); cam.x = k; cam.y = ky; } }, btn: () => '▶  Play', en: () => stands.length > 0, desc: 'The chant of the track behind the menu.' },
]);
defOpts('opts', 'Sound', 'Music', [
  { id: 'music', label: 'Music', vals: ['Off', 'Menu only', 'On'], def: 2, desc: 'Generated music: a tune for the menu, and one for every track (it builds up on the final lap).' },
  { id: 'musDyn', label: 'Dynamic music', vals: OFFON, def: 1, en: () => opts.music === 2, desc: 'The music follows the race: a heartbeat as the start lights come on, tension building in a close fight (a pulse, the hi-hats filling in, risers), a touch quicker on the final lap, and muffled behind a safety car. Off: it just plays (and goes up a gear on the final lap).' },
  { id: 'musBattle', label: 'Close fight', vals: ['Ignored', 'Within 0.6s', 'Within 1s', 'Within 1.6s'], def: 2, en: () => opts.music === 2 && (opts.musDyn ?? 1) === 1, desc: 'How close the car ahead or behind must be for the music (and the crowd) to build: the closer, the tenser.' },
  { id: 'musFinal', label: 'Final lap', vals: ['As normal', 'Builds', 'Builds, key change'], def: 1, en: () => opts.music === 2 && (opts.musDyn ?? 1) === 1, desc: 'On the final lap the whole band plays, a touch quicker. Key change: two notes higher too, like the last chorus of a pop song.' },
  { id: 'musSC', label: 'Under caution', vals: ['Plays on', 'Muffled'], def: 1, en: () => opts.music === 2 && (opts.musDyn ?? 1) === 1, desc: 'Behind a safety car, a full-course yellow or a red flag: the music drops to a muffled pad and bass.' },
  { id: 'musBeat', label: 'Start lights', vals: ['Just the pad', 'Heartbeat'], def: 1, en: () => opts.music === 2 && (opts.musDyn ?? 1) === 1, desc: 'While the start lights come on: a heartbeat under the pad, quickening as the last lights come on.' },
  { id: 'sting', label: 'Victory sting', vals: ['Off', 'Wins', 'Wins and podiums'], def: 1, desc: 'A few triumphant bars as you take the chequered flag first (in the key of the track\'s music), and a shorter "ta-da" for second or third if you like.' },
  { id: 'stingStyle', label: 'Sting style', vals: ['Brass', 'Synth', '8-bit'], def: 0, en: () => (opts.sting ?? 1) > 0, ch: () => { audio(); sting(true); }, desc: 'How it sounds: brass, a synth, or old-school 8-bit arpeggios.' },
  { label: 'Hear it', act: () => { audio(); sting(true); }, btn: () => '▶  Play', desc: 'Play the victory sting.' },
]);
defOpts('opts', 'Commentary', 'Voices', [
  { id: 'voice', label: 'Commentary', def: 2, val: () => !VOICE_OK || !opts.voice ? 'Text only' : ['', 'One voice', 'With co-host'][opts.voice],
    set: d => { opts.voice = cyc(opts.voice, d, 3); hush(); if (opts.voice) setTimeout(() => sayTest('main'), 50); },
    desc: "The commentator calls the race out loud, with a co-host who chips in (your browser's voices: Edge has the most natural ones)." },
  { id: 'voiceName', label: 'Voice', val: () => VOICE_OK ? shortVoice(opts.voiceName ? voices.find(v => v.name === opts.voiceName) : null) : '—',
    set: d => { const k = voices.findIndex(v => v.name === opts.voiceName), n = cyc(k + 1, d, voices.length + 1) - 1; opts.voiceName = n < 0 ? '' : voices[n].name; hush(); setTimeout(() => sayTest('main'), 50); },
    desc: "The commentator's voice (Auto picks the best one your browser has)." },
  { id: 'strat', label: 'Strategy calls', vals: ['Off', 'The key calls', 'Every call'], def: 1, desc: 'Your engineer: the race plan at the start, the pit window, a chance to undercut the car ahead; every call adds defending from a car on fresher tyres and saving your tyres. (Heard on the team radio; always in the ticker.)' },
  { id: 'interviews', label: 'Post-race interviews', vals: OFFON, def: 1, desc: 'After a race, a reporter asks you a question (🎤 on the results). Answer humbly, confidently or with some fire: the fans love it, and a fiery word about another driver gets remembered.' },
  { id: 'cnTalk', label: 'Corner names in commentary', vals: OFFON, def: 1, desc: 'Where it happened: "Tia passes Cody into Druids!", "Billy spins at Stowe!"' },
  { id: 'radio', label: 'Team radio', vals: OFFON, def: 1, ch: () => { if (opts.radio) setTimeout(() => sayTest('radio'), 50); }, desc: 'Your race engineer talks to you: the gaps, your tyres, rain on the way, when to box.' },
]);
defOpts('opts', 'Commentary', 'PA announcer', [
  { id: 'pa', label: 'PA announcer', vals: ['Off', 'Announcements', 'With chatter'], def: 1, desc: 'The circuit\'s announcer over the loudspeakers, for the crowd (another voice, after a chime): the welcome and the grid, the pit lane opening, pole position, the safety car, the winner and the podium. With chatter: the notices in between (lost property, the car park, birthdays).' },
  { id: 'paChime', label: 'Chime', vals: OFFON, def: 1, en: () => (opts.pa ?? 1) > 0, desc: 'The "bing-bong" before each announcement.' },
  { id: 'paLoud', label: 'Loudness', vals: ['By the grandstands', 'Everywhere'], def: 0, en: () => (opts.pa ?? 1) > 0, desc: 'By the grandstands: louder the nearer the camera is to one, as at a real circuit.' },
  { label: 'Hear it', act: () => { audio(); sayTest('pa'); }, btn: () => '▶  Play', desc: 'A sample announcement.' },
]);
defOpts('opts', 'Commentary', 'AI radio', [
  { id: 'aiRadio', label: "Other drivers' radio", vals: ['Off', 'In the ticker', 'Ticker and voice'], def: 1, desc: 'Overhear the other drivers on their team radios, as on the TV feed: "That was dangerous!", "My tyres are gone!", "Blue flags!"' },
  { id: 'aiRadioN', label: 'How often', vals: ['Now and then', 'Often', 'All the time'], def: 1, en: () => (opts.aiRadio ?? 1) > 0, desc: 'At most one message every 20, 10 or 5 seconds (a win, and an engine failure, always get through).' },
]);
defOpts('opts', 'HUD', 'Units', [
  { id: 'mph', label: 'Speed units', vals: ['km/h', 'mph'], def: 0, desc: 'Also: click the speedometer.' },
]);
defOpts('opts', 'HUD', 'On screen', [
  { id: 'hudTower', label: 'Timing tower', vals: ['Compact', 'Full', 'Hidden'], def: 0, ch: () => towerFull = opts.hudTower === 1, desc: 'The running order down the left (Tab switches compact / full in a race).' },
  { id: 'hudMap', label: 'Minimap', vals: HIDESHOW, def: 1, desc: 'The track map, top right, with the weather radar on it.' },
  { id: 'mm', label: 'Minimap size', vals: ['Small', 'Medium', 'Large'], def: 0, en: () => opts.hudMap !== 0, desc: 'Also: N, or click the map.' },
  { id: 'hudSpeedo', label: 'Speedometer', vals: HIDESHOW, def: 1, desc: 'Bottom right: rev lights, gear, speed, your tyres and damage.' },
  { id: 'hudFeed', label: 'Commentary ticker', vals: HIDESHOW, def: 1, desc: 'The race news, bottom left.' },
  { id: 'hudSectors', label: 'Sector times', vals: HIDESHOW, def: 1, desc: 'S1 S2 S3: purple is the quickest of anyone, green your best, yellow slower.' },
  { id: 'pitBoard', label: 'Pit board', vals: HIDESHOW, def: 1, desc: 'Each lap as you pass the pit wall: your position, the gaps to the cars ahead and behind, and the laps (or time) left.' },
  { id: 'hudDelta', label: 'Live delta', vals: HIDESHOW, def: 1, desc: 'How far up (green) or down (red) you are on your best lap, as you go round.' },
  { id: 'hudIcons', label: 'Driving style icons', vals: HIDESHOW, def: 1, desc: "Each AI driver's style (late braker, defender, rookie...) as an icon in the timing tower." },
  { id: 'hudTrackT', label: 'Track temperature', vals: HIDESHOW, def: 1, desc: 'In the corner of the minimap (Rules > Weather turns track temperature itself on and off).' },
  { id: 'hudWind', label: 'Wind', vals: HIDESHOW, def: 1, desc: 'In the corner of the minimap: an arrow the way the wind is blowing, and how hard (yellow in a gust).' },
  { id: 'hudGrad', label: 'Gradient', vals: HIDESHOW, def: 1, desc: 'On the speedometer: how steep the hill is, up (▲) or down (▼), and CREST as you go over the top of one.' },
  { id: 'hudTags', label: 'Name tags', vals: HIDESHOW, def: 1, desc: "Names over the cars when you're watching." },
]);
defOpts('opts', 'HUD', 'Corner names', [
  { id: 'cnShow', label: 'Corner names', vals: HIDESHOW, def: 1, desc: 'The name of each corner as you arrive at it, at the bottom of the screen.' },
  { id: 'cnStyle', label: 'Show', vals: ['The name', 'The turn number', 'Both'], def: 2, en: () => opts.cnShow !== 0, desc: 'Turn numbers count the corners from the start line.' },
  { id: 'cnInvent', label: 'Tracks with no famous corners', vals: ['Turn numbers', 'Made-up names'], def: 1, ch: () => { if (P) buildCornerNames(); }, desc: 'The real circuits, Monte Carlo, Suzuka and Jeddah have their real corner names. The others can have made-up ones (Oak Hairpin, Mirage Esses...), or just their numbers.' },
]);
defOpts('opts', 'Camera', 'Driving', [
  { id: 'rot', label: 'Camera', vals: ['Fixed (north up)', 'Rotating (chase)'], def: 0, desc: 'Rotating: your car always points up the screen. Also: C while driving.' },
  { id: 'camZoom', label: 'Zoom', rng: [.6, 1.5, .05], def: 1, fmt: v => Math.round(v * 100) + '%', desc: 'How close the camera is (100% is normal).' },
  { id: 'camSpeedZoom', label: 'Zoom out at speed', vals: OFFON, def: 1, desc: 'The camera pulls back as you go faster, to show more of the road ahead.' },
  { id: 'camAhead', label: 'Look ahead', vals: ['Off', 'Normal', 'Far'], def: 1, desc: 'How far ahead of the car the camera looks.' },
  { id: 'camShake', label: 'Camera shake', vals: ['Off', 'Low', 'Normal', 'High'], def: 2, desc: 'Shake on hits, kerbs and bumps.' },
]);
// The Rules tab: how racing works (the presets set them all at once: Arcade, Standard, Realistic)
defOpts('rules', 'Tyres & pits', 'Tyres', [
  { id: 'wear', label: 'Tyre wear', vals: WEAR_NAMES, def: 1, pre: { Arcade: 0 }, desc: 'Tyres wear out as you race (faster when you slide): stop in your pit box to change them. High: every race needs stops.' },
]);
defOpts('rules', 'Damage', 'Damage', [
  { id: 'damage', label: 'Damage', vals: DMG_NAMES, def: 1, pre: { Arcade: 0 }, desc: 'Hits cost speed, and at 100% the car is wrecked (out comes the safety car). High: 2.5x as much per hit.' },
  { id: 'pdmg', label: 'Your damage', vals: OFFON, def: 1, en: () => opts.damage > 0, desc: 'Off: only the AI cars take damage.' },
  { id: 'dmgCorner', label: 'Damage by corner', vals: OFFON, def: 1, en: () => opts.damage > 0, desc: 'Each hit lands on the corner it came from: a damaged front turns in less, a damaged rear has less traction, and a car hurt on one side pulls towards it. The speedometer shows a little car with each corner coloured.' },
  { id: 'limp', label: 'Broken wheels', vals: OFFON, def: 1, en: () => opts.damage > 0 && (opts.dmgCorner ?? 1) === 1, desc: 'A big enough hit to one corner breaks the wheel: the car limps back to the pits on three, in a shower of sparks.' },
]);

