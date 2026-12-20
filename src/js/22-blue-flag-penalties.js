// ---- Blue flag penalties (Rules > Penalties > Blue flags): a lapped car that holds up the car lapping it (shown the blue
// flag by the same car for 5 seconds on end: two or three corners) is warned; 5 seconds more and it's a penalty. You too.
// A warned AI backmarker mostly gives in (a defiant one carries on, and pays for it).
defOpts('rules', 'Penalties', 'Blue flags', [
  { id: 'bluePen', label: 'Ignoring blue flags', vals: ['No penalty', 'A warning only', '5 seconds', '10 seconds', 'Drive-through'], def: 2, pre: { Arcade: 0, Realistic: 4 },
    desc: 'A lapped car that holds up the car lapping it under blue flags (for two or three corners) is warned, and if it still doesn\'t move over, penalised. You too: lift and let them by!' },
]);
const BLUE_WARN = 60 * 5, BLUE_PEN = 60 * 10;
function blueTick(c) { // (from flagsTick: how long this car has been holding up the one lapping it)
  const k = opts.bluePen ?? 2;
  if (!k || !c.blue || !racing() || c.pitting || c.inPit || c.service) return;
  if (c.blue !== c.blueBy || step - c.blueLast > 60) { c.blueBy = c.blue; c.blueSince = step; c.blueWarned = c.bluePened = false; }
  c.blueLast = step;
  const t = step - c.blueSince, o = c.blue;
  if (t > BLUE_WARN && !c.blueWarned) {
    c.blueWarned = true;
    if (c === car) { flash = `🔵 BLUE FLAGS — let ${o.name} by, or it's a penalty!`; flashT = 180; radio(`Blue flags! Let ${o.name} through, or you'll get a penalty.`); }
    else { chatter(`🔵 ${c.name} is warned for ignoring the blue flags`, '#6af'); c.stubUntil = c.stubUntil > step && Math.random() < .35 ? step + 60 * 7 : 0; } // (a stubborn one: defiant, now and then)
  }
  if (t > BLUE_PEN && !c.bluePened && k >= 2) { c.bluePened = true; const pk = penKind(k - 1); penalise(c, pk[0], 'ignoring blue flags', pk[1]); if (c !== car) c.stubUntil = 0; }
}
function flagsTick() {
  yellows = yellows.filter(z => z.until > step);
  if (step < GO + 120) return;
  for (const c of cars) { // yellow: a car stranded off the track, or reversing out of trouble
    if (c.done || c.gone || c.elim || c.pitting || c.inPit || c.service || Math.abs(c.f) > 1.5 || !(c.out || c.s >= 2 || c.rev > 0 || c.stuck > 20)) continue;
    const z = yellows.find(z => Math.abs(z.idx - c.idx) < 15);
    if (z) z.until = step + 180;
    else { yellows.push({ idx: c.idx, until: step + 240 }); if (!c.out) say(`🟡 Yellow flag: ${c === car ? 'you are' : c.name + ' is'} in trouble`, '#fd3'); }
  }
  for (const c of cars) {
    c.yellow = yellows.some(z => { const d = (cum[z.idx] - cum[c.idx] + trackLen) % trackLen; return d < 400 || d > trackLen - 60; });
    c.blue = null; // blue: a car from (at least) half a lap ahead is right behind us (not under the safety car)
    if (c.done || c.out || sc) continue;
    const fx = Math.cos(c.a), fy = Math.sin(c.a);
    for (const o of cars) {
      if (o === c || o.done || o.out || (score(o) - score(c) < N / 2 && !((o.cls | 0) < (c.cls | 0)))) continue; // (a lapping car, or a faster class)
      const dx = o.x - c.x, dy = o.y - c.y, df = dx * fx + dy * fy;
      if (df < -10 && df > -160 && Math.abs(dy * fx - dx * fy) < 60) { c.blue = o; break; }
    }
    blueTick(c); // (holding them up: a warning, then a penalty)
    if (c.blue && c.cfg && c.blueFor !== c.blue) { // (a new car to let by: will this one fight it? Rules > AI drivers > Backmarkers)
      c.blueFor = c.blue;
      if (Math.random() < [0, .22, .5][opts.backmark ?? 1] * (STUB_PE[c.cfg.pe && c.cfg.pe.n] ?? 1)) {
        c.stubUntil = step + 60 * rnd(3, 8); c.blueSaid = step;
        chatter(`🔵 ${c.name} isn't letting ${c.blue === car ? 'you' : c.blue.name} through! The blue flags are waving`, '#6af'); talk('stubborn', { a: c.name, b: c.blue === car ? 'you' : c.blue.name }, 1);
        if (c.blue === car) radio(`${c.name} is ignoring the blue flags. Be patient, or make the move.`); else aiRadio(c.blue, 'blue', { b: c }, .8);
      }
    }
    if (!c.blue) c.blueFor = null;
    if (c.blue && step - (c.blueSaid ?? -1e9) > 600) {
      c.blueSaid = step;
      say(`🔵 Blue flag: ${c === car ? 'let' : c.name + ' lets'} ${c.blue === car ? 'you' : c.blue.name} through`, '#6af');
    }
  }
}

function pickTV() { // auto-director: show the closest battle on track, or the leader
  const order = standings(), running = order.filter(c => !c.done && !c.out);
  if (!running.length) return;
  if (sc && !sc.gone) { specTarget = running[0]; caption = '🚨 Safety car — the leader follows it round'; return; }
  if (step < GO + 120) { specTarget = order[0]; caption = 'Lights out!'; return; }
  const dz = elim && Math.random() < .6 && running.find(c => c.danger); // (elimination: most often, the fight to survive)
  if (dz) { specTarget = dz; caption = `❌ Drop zone: ${dn(dz.name)} has to find a way past`; return; }
  let best = -1, bg = 1.2;
  for (let i = 1; i < running.length; i++) {
    const g = running[i].gap - running[i - 1].gap;
    if (g < bg && running[i - 1].maxS - running[i].maxS < N) { bg = g; best = i; }
  }
  if (best > 0) {
    specTarget = running[best];
    caption = `Battle for P${order.indexOf(running[best - 1]) + 1}: ${dn(running[best - 1].name)} vs ${dn(running[best].name)}`;
  } else { specTarget = running[0]; caption = `Race leader: ${dn(running[0].name)}`; }
}

// ---- Replay camera shake (Options > Replays > Camera): following a car in a replay, the camera feels its ride: a buzz
// over the kerbs (more on the rumble strips), a jolt on the bumpy stretches, a rattle through the gravel and the grass,
// and a thump when it hits something. Off, subtle or strong (and Options > Camera > Camera shake scales it, as when driving).
defOpts('opts', 'Replays', 'Camera', [
  { id: 'rpShake', label: 'Camera shake', vals: ['Off', 'Subtle', 'Strong'], def: 1, desc: 'Following a car in a replay, the camera shakes over the kerbs, the bumps and the gravel, and when it hits something.' },
]);
function replayShake(p) {
  shake *= .85;
  const k = [0, .6, 1.2][opts.rpShake ?? 1]; if (!k || !p || replay.over || replay.pause || replay.t < 1 || p.level) { replay.sp = null; return; }
  const q = tapeCar(Math.max(0, replay.t - 1), replay.follow), sp = Math.hypot(p.x - q.x, p.y - q.y) / 2, S = surf(p.x, p.y); // (the speed: a tape frame is two steps)
  let bi = replay.ix ?? nearestIdx(p.x, p.y), bd = Infinity; for (let j = -30; j <= 30; j++) { const i = (bi + j + N) % N, d = (P[i].x - p.x) ** 2 + (P[i].y - p.y) ** 2; if (d < bd) { bd = d; replay.ix = i; } }
  const i = replay.ix, was = replay.sp; replay.sp = sp;
  if (S === 1 && sp > 3) shake = Math.max(shake, (kerbT[i] === 1 ? 2.2 : 1.5) * k); // (the kerbs; the rumble strips)
  if (bumpy[i] && S < 2 && sp > 4 && Math.random() < .35) shake = Math.max(shake, 1.6 * k); // (a bumpy stretch)
  if (S >= 2 && S < 4 && sp > 1.5) shake = Math.max(shake, (S === 3 ? 2.6 : 1.3) * k * Math.min(1, sp / 6)); // (off: the grass, the gravel)
  if (was != null && was - sp > 2.2) shake = Math.max(shake, Math.min(14, (was - sp) * 3) * k); // (a hit: the speed gone in a moment)
}
function update() {
  readInputs();
  if (mode === 'editor') { silence(); return; } // (the track editor: nothing moves)
  for (const d of drops) { d.y += 16 * d.s; d.x -= 4 * d.s; if (d.y > VH) { d.y = -20; d.x = rnd(0, VW + 100); } }
  for (const q of confetti) { q.x += q.vx; q.y += q.vy; q.r += .1; }
  if (mode === 'replay') { // play the tape back (speed can be fractional) with a follow or whole-track camera
    if (reelRun) { reelTick(); if (mode !== 'replay' || !replay) return; } // (the season reel: its cards, and on to the next moment; or the end of it)
    if (replay.wet && replay.wet.length) wet = replay.wet[Math.min(replay.wet.length - 1, (replay.t / 150) | 0)];
    camA = 0; // (replays are always north-up)
    if (replay.dir) directorTick();
    if (!replay.pause) replay.t = clamp(replay.t + replay.speed * (replay.slow ? .35 : 1) / 2, 0, tape.length - 1);
    if (clipRec) clipTick();
    const p = tapeCar(replay.t, replay.follow);
    const tx = replay.over ? W / 2 : p.x, ty = replay.over ? H / 2 : p.y;
    cam.x += (tx - cam.x) * .1; cam.y += (ty - cam.y) * .1;
    zm += ((replay.over ? Math.min(VW / W, VH / H) * .97 : .85) - zm) * .08;
    replayShake(p); // (the car's ride: the camera feels the kerbs and the bumps)
    silence();
    return;
  }
  if (photo) { photoTick(); silence(); return; } // (photo mode: everything frozen but the camera)
  if (mode === 'menu' || mode === 'qresult' || paused) { // slow fly-over of the track behind the menu
    if (!paused) { decoTick(); camA = 0; menuT += .15; const p = P[(menuT | 0) % N]; cam.x += (p.x - cam.x) * .02; cam.y += (p.y - cam.y) * .02; zm += (.85 - zm) * .05; }
    silence();
    return;
  }
  if (bet && bet.open && mode === 'spectate') { silence(); return; } // (calling the podium: the race waits)
  step++;
  if ((step - lightsAt) % 30 === 0 && step > lightsAt && step - lightsAt <= 150 && !rollStart && !redFlag) beep(440, .15); // five red lights come on...
  rollingTick(); endurTick(); decoTick(); fireworksTick(); sandTick(); windTick(); mistTick(); blowTick(); hazTick(); radarTick(); if (wconf.length) wconfTick();
  clutchTick(); stallTick(); if (car && car.launch) launchFx(car); // (a clutch start: the revs on the grid, and the launch)
  if (car && mode === 'race' && !rollStart && !coDriving()) { // ...and the start: a jump start if you're on the gas as they go out; otherwise your reaction time
    if (step === GO && inp.up > .5 && opts.autoGas !== 1 && !clutchIn()) { car.jumped = true; car.heldUntil = GO + 60; say('🚦 Jump start! You were on the gas before the lights went out', '#f96'); talk('jump', {}, 3); unlock('jump'); if (rx) rxJumpStart(car); }
    else if (step > GO && car.react == null && !car.jumped && inp.up > .5 && !clutchIn()) { car.react = (step - GO) / 60; car.reactShown = step; if (car.react < .2) unlock('react'); if (stats.react == null || car.react < stats.react) { stats.react = car.react; saveStats(); } }
  }
  if (step === GO) { beep(880, .4); if (racing()) talk(rollStart ? 'greenStart' : 'start', {}, 3); if (racing() && !rollStart) badStartsSay(); } // ...and go out (or the green flag)
  if (racing() && step % 30 === 0) { grudgeTick(); teamOrdersTick(); rivalTick(); giveBackTick(); ucTick(); pwTick(); }
  if (racing() && step % 60 === 0) { colour(); ccTick(); } // (the commentator fills a long silence; a stat now and then)
  if (racing() && step % 60 === 30) { paTick(); chantTick(); meatballTick(); oilTick(); spillSec(); winnerCheer(); } // (the announcer's notices; the crowd's chants; the black-and-orange flag; the oil)
  if (racing() && step % 10 === 5) { pressTick(); whiteTick(); } // (who's under pressure; a slow vehicle ahead of you)
  if (racing() && step % 10 === 0) radioTick(); // (your engineer)
  if (racing() && step % 30 === 15) stratTick();
  if (step % [600, 600, 1800][opts.autosave ?? 1] === 0) autosave();
  if (car && racing() && step > GO && step % 10 === 0) { // gained / lost a place: flash it by your position
    const p = position(car);
    if (car.lastPos && p !== car.lastPos && !car.out) car.posFlash = { d: car.lastPos - p, until: step + 150 };
    car.lastPos = p;
  }
  const go = step > GO;
  const up = car && (go || rolling) && step >= (car.heldUntil || 0) && !car.done && !car.service && !car.out && !clutchIn() ? inp.up : 0; // (the clutch in on the grid: going nowhere)
  towTick();
  const wetAll = wet, local = showers() && wz; // (showers: each car feels the wetness of the zone it's in)
  if (netGuest()) { netGuestSend(); netGuestApply(); } else { // (an online race's guest: the cars are where the host says)
  if (car && !car.gone) {
    coHandOver();
    if (car.service) serviceTick(car);
    else { if (local) wet = wetAt(car); if (car.out) physics(car, false, false, 0); // wrecked: grinds to a stop
    else if (car.auto) { if (go) pitAuto(); } // (the pit lane: autopilot to your box and out; in qualifying, out of the box when the pit exit opens)
    else if (coDriving()) coDrive(go); // (endurance co-op: your teammate's stint)
    else { physics(car, ...assists(car, up, (go || rolling) && !car.done && !clutchIn() ? inp.dn : 0, inp.st)); pitAutoCheck(); } wet = wetAll; } // (with your driving assists)
  }
  for (const c of ais) { if (c.gone) continue; if (c.net && !c.out) { netDrive(c, go); continue; } /* (a friend online) */ if (!c.out && c.service) { serviceTick(c); continue; } if (local) wet = wetAt(c); c.out ? physics(c, false, false, 0) : (go || rolling) && step >= (c.reactAt || 0) ? aiDrive(c) : physics(c, false, false, 0); wet = wetAll; }
  if (P2P_K()) for (const c of cars) if (!c.gone) p2pTick(c); // (push to pass)
  for (const c of cars) if (c.out && !c.gone) { if (!c.elim) burnTick(c); else if (--c.fade <= 0) c.gone = true; } // (eliminated cars fade away)
  if (elim && go && step % 10 === 0) elimTick();
  recovTick(); // medical car, recovery trucks, drivers on foot
  collide();
  } // (the guest's: no physics)
  for (const c of cars) if (!c.gone) progress(c, go);
  if (go) for (const c of cars) limitsTick(c);
  if (go) chalTick();
  if (hs && mode === 'trial') hsTick(); // (the hot seat: the end of a turn)
  if (sc) finishers.length || finished ? sc = null : scTick();
  if (fcy) finishers.length || finished ? fcy = null : fcyTick();
  if (redFlag) finishers.length || finished ? redFlag = null : redTick();
  if (racing() && go && !finished && cars.every(c => c.done || c.out)) finished = true; // everyone still running has finished
  if (go && mode === 'trial') rec.push([car.x, car.y, car.a]);
  if (car) car.wrong = !T.arena && car.f > 1 && Math.cos(car.a - ang[car.idx]) < -.3;
  if (car && racing() && step > GO && !car.done && !car.out) car.vtop = Math.max(car.vtop || 0, Math.abs(car.f)); // (your top speed, for the card)
  // Spectate: if someone is stuck forever, end the race 45s after the winner
  if (mode === 'spectate' && finishers.length && !finished && step - finishers[0].finishStep > 60 * 45) finished = true;
  if (season && finished && !season.awarded && weekend.phase !== 'sprint' && !(weekend.two && weekend.phase === 'gp')) awardPoints(); // (a sprint's points go in with the GP's)
  if (finished && !statsDone && racing()) {
    statsDone = true; raceStats(); dropSavedRace(); rivalAfter(); betSettle();
    if (chal && !chal.res && chal.def.finish) chalDone(chal.def.finish(chal.st));
    const w = result()[0]; if (w && finishers[0] && w !== finishers[0]) { say(`⚖ After the penalties, ${w === car ? 'you win' : w.name + ' wins'}!`, '#ffd84a'); talk('penWin', { a: w === car ? 'you' : w.name }, 4); }
  }
  if (racing()) flagsTick();
  if (chaosOn()) chaosTick(); // (chaos party: the surprises)
  if (rx) rxTick(); // (rallycross: the joker, the snow)
  if (net) netHostTick(); // (an online race: where everyone is, out to the guests)
  weatherTick(); trkTick(); trackTTick(); stormTick(); if (pud.length) pudTick();
  if (inPractice() && step > GO && (step - GO) / 60 >= PRAC_MIN[opts.practice | 0] * 60) finishPractice(); // (practice: time's up)
  if (racing() && go && !finished && step % 2 === 0) { // record for the replay
    const fr = new Float32Array(cars.length * 4);
    cars.forEach((c, i) => fr.set([c.x, c.y, c.a, (c.brake ? 1 : 0) + (c.level === 1 ? 2 : c.level === -1 ? 4 : 0)], i * 4)); // flags: brake, on/under bridge
    tape.push(fr); if (tape.length % 150 === 1) wetLog.push(+wet.toFixed(2));
  }
  // Commentary: overtakes (ignoring places swapped by pit stops, and the same pair swapping back and forth)
  if (racing() && step > GO + 120 && step % 20 === 0) {
    const order = standings();
    for (let i = 0; i < order.length - 1; i++) {
      const a = order[i], b = order[i + 1];
      if (!lastOrder.includes(a) || lastOrder.indexOf(a) < lastOrder.indexOf(b)) continue;
      if (a.done || b.done || a.out || b.out || a.inPit || b.inPit || b.service || a.pitting || b.pitting) continue;
      const key = [a.name, b.name].sort().join();
      if (step - (passLog.get(key) ?? -1e9) > 240) {
        if (a.mad === b.name) { // payback for an earlier hit: that settles most of it
          a.grudge[b.name] = a.gpeak[b.name] = Math.max(0, a.grudge[b.name] - .6); a.mad = null;
          if (b === car) { a.memYou = (a.memYou || 0) * .4; const d = stats.drivers && stats.drivers[a.name]; if (d && d.beef) d.beef = +(d.beef * .5).toFixed(3); } // (revenge on you: that settles some of the memory)
          say(`😤 ${a.name} gets revenge on ${b === car ? 'you' : b.name}! P${i + 1}`, '#ff7a5a');
          talk(b === car ? 'revengeYou' : 'revenge', { a: a.name, b: b.name }, 2); aiRadio(a, 'revenge', { b }, .5);
        } else {
          const at = cornerPhrase(a);
          say(`${a === car ? 'You pass' : a.name + ' passes'} ${b === car ? 'you' : b.name} for P${i + 1}${at ? ' ' + at : ''}`, a === car || b === car ? '#ffd84a' : '#fff');
          if (i === 0) { ccLeadCh++; talkStat(a === car ? 'youLead' : b === car ? 'lostLead' : 'lead', { a: a.name, b: b.name, at }, 3, ccLead()); }
          else if (a === car) talkStat('youPass', { b: b.name, p: i + 1, at }, 2, ccH2h(b, false));
          if (a === car) { stats.overtakes++; car.ots = (car.ots | 0) + 1; addXp(8, 'Overtakes'); if (fcy && !b.out && !b.pitting && !b.inPit && Math.abs(b.f) > 2) penalise(car, 5, 'overtaking under the full course yellow'); }
          else if (b === car) talkStat('passedYou', { a: a.name, p: i + 2, at }, 2, ccH2h(a, true));
          else talk('pass', { a: a.name, b: b.name, p: i + 1, at }, i < 3 ? 2 : 1);
          if (b !== car) aiRadio(b, 'passedBy', { b: a }, .2); else if (a !== car) aiRadio(a, 'pass', { b }, .15); // (overheard on the radio)
          if (opts.giveBack !== 0 && a.offAt != null && step - a.offAt < 120 && !b.out && !b.pitting && !b.inPit && Math.abs(b.f) > 2 && !a.giveBack && !sc && !fcy) { // gained off the track: give it back
            a.giveBack = { to: b, until: step + 60 * 20 };
            if (a === car) { radio(`You gained that place off the track. Give it back to ${b.name}.`); beep(440, .1, 'square', .05); }
            else { a.yield = { to: b, until: step + 60 * 12 }; say(`↩ ${a.name} gives the place back to ${b === car ? 'you' : b.name} (gained off the track)`, '#ddd'); }
          }
          a.passN = (a.passN | 0) + 1; cheerNear(a, i === 0 ? 1 : .7); // (the crowd, if it happened in front of them)
          mark(a, i === 0 ? 4 : 2, i === 0 ? `${dn(a.name)} takes the lead` : `${dn(a.name)} passes ${dn(b.name)}`);
        }
      }
      passLog.set(key, step);
    }
    lastOrder = order;
  }

  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.life--; }
  parts = parts.filter(p => p.life > 0);
  shake *= .85;
  if (flashT > 0) flashT--;

  // Camera
  const watch = watching();
  if (watch && (specCam === 'free' || specCam === 'overview')) camA = 0; // (these are always north-up)
  if (watch && specCam === 'free') { // pan with the arrows, zoom with + / -
    const sp = 12 / zm;
    if (keys.ArrowLeft) cam.x -= sp; if (keys.ArrowRight) cam.x += sp;
    if (keys.ArrowUp) cam.y -= sp; if (keys.ArrowDown) cam.y += sp;
    if (keys['+'] || keys['=']) zm *= 1.025; if (keys['-'] || keys['_']) zm /= 1.025;
    clampCam();
  } else if (watch && specCam === 'overview') {
    cam.x += (W / 2 - cam.x) * .06; cam.y += (H / 2 - cam.y) * .06;
    zm += (Math.min(VW / W, VH / H) * .97 - zm) * .06;
  } else {
    if (watch && specCam === 'tv' && step >= tvNext) { pickTV(); tvNext = step + 360; }
    const t = introCar() || (watch ? specTarget : car); // (the TV intro: the camera runs down the grid)
    if (opts.rot) { // rotating (chase) camera: the car points up the screen, sitting low so you see the road ahead
      const lead = (110 + Math.abs(t.f) * 7) * [.35, 1, 1.5][opts.camAhead ?? 1];
      cam.x += (t.x + Math.cos(t.a) * lead - cam.x) * .12; cam.y += (t.y + Math.sin(t.a) * lead - cam.y) * .12;
      camA = wrapA(camA + wrapA(-t.a - Math.PI / 2 - camA) * .08);
    } else { // fixed (north-up), looking a little ahead of where the car is going
      const la = [0, 14, 26][opts.camAhead ?? 1];
      cam.x += (t.x + t.vx * la - cam.x) * .08;
      cam.y += (t.y + t.vy * la - cam.y) * .08;
      camA = Math.abs(wrapA(camA)) < .002 ? 0 : wrapA(camA) * .85; // (turning back upright after switching)
    }
    zm += ((.92 - (opts.camSpeedZoom === 0 ? .06 : Math.min(1, Math.abs(t.f) / 14) * .17)) * (opts.camZoom ?? 1) - zm) * .03; // zoom out at speed
  }

  const heard = watch ? specTarget : car; // engine note: yours, or the car being watched
  if (gain) { engineSound(heard, heard === car && !coDriving() ? (clutchIn() ? inp.up : up) : (heard.f < 10.8 && !heard.brake)); othersSound(heard); } // (and the cars around it)
}
// ---- The wet: the track darkens as it soaks (the tarmac only), and as the rain stops the racing line dries first,
// a dry line through the wet. Two masks (half size): the racing line, and the rest of the tarmac.
let wetMasks = null;
function buildWetMasks() {
  const w = Math.ceil(W / 2), h = Math.ceil(H / 2), off = mk(w, h), g = off.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * 2 * W + x * 2; if (md[k] < 90) { const j = (y * w + x) * 4; d[j] = 66; d[j + 1] = 74; d[j + 2] = 96; d[j + 3] = 255; } }
  g.putImageData(img, 0, 0);
  const sm = P.map((_, i) => { let s = 0; for (let k = -18; k <= 18; k++) s += turn[(i + k + N) % N]; return s / 37; }); // (the racing line, as the rubber is laid down)
  const L = P.map((p, i) => offset({ x: p.x, y: p.y, a: ang[i] }, clamp(sm[i] * 55, -40, 40)));
  const band = c => { c.save(); c.scale(.5, .5); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 48; c.strokeStyle = '#000'; polyline(c, [...L, L[0]]); c.restore(); };
  const line = mk(w, h), gl = line.getContext('2d');
  gl.drawImage(off, 0, 0); gl.globalCompositeOperation = 'destination-in'; band(gl);
  const sheen = mk(w, h), gs = sheen.getContext('2d'); gs.save(); gs.scale(.5, .5); gs.lineCap = gs.lineJoin = 'round'; gs.lineWidth = 26; gs.strokeStyle = '#a9bedc'; polyline(gs, [...L, L[0]]); gs.restore(); gs.globalCompositeOperation = 'destination-in'; gs.drawImage(off, 0, 0); // (the glossy streak down the middle of the soaked line)
  g.globalCompositeOperation = 'destination-out'; band(g);
  // (showers: each zone's outline: the tarmac along it, and the pit lane beside it)
  const zones = []; if (wz) for (let z = 0; z < wz.length; z++) {
    const a = cum.findIndex(d => d >= z * ZONE), b = z === wz.length - 1 ? N : cum.findIndex(d => d >= (z + 1) * ZONE), L2 = [], R2 = [];
    for (let i = Math.max(0, a); i <= (b < 0 ? N : b); i++) { const k = i % N, p = { x: P[k].x, y: P[k].y, a: ang[k] }, wo = pit.set.has(k) ? PIT_OFF + PIT_W / 2 + 12 : TW / 2 + 14; L2.push(offset(p, pit.side > 0 ? -(TW / 2 + 14) : -wo)); R2.push(offset(p, pit.side > 0 ? wo : TW / 2 + 14)); }
    const pts = [...L2, ...R2.reverse()], xs = pts.map(q => q.x), ys = pts.map(q => q.y);
    zones.push({ pts, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
  }
  wetMasks = [off, line, zones, sheen];
}
function drawWet(x0, y0, w0, h0) {
  if (wet < .02 || opts.classic || opts.gfxWet === 0) return;
  if (!wetMasks || (wz && wetMasks[2].length !== wz.length)) buildWetMasks();
  if (showers() && wz && wetMasks[2].length) { // (a shower: zone by zone, each only where it's in view)
    const [off, line, zones] = wetMasks; ctx.globalCompositeOperation = 'multiply';
    zones.forEach((zn, z) => {
      const w = wz[z]; if (w < .02) return;
      const bx0 = Math.max(x0, zn.bb[0]), by0 = Math.max(y0, zn.bb[1]), bx1 = Math.min(x0 + w0, zn.bb[2]), by1 = Math.min(y0 + h0, zn.bb[3]); if (bx1 <= bx0 || by1 <= by0) return;
      ctx.save(); ctx.beginPath(); zn.pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.clip();
      ctx.globalAlpha = w * .45; ctx.drawImage(off, bx0 / 2, by0 / 2, (bx1 - bx0) / 2, (by1 - by0) / 2, bx0, by0, bx1 - bx0, by1 - by0);
      ctx.globalAlpha = (zk[z] > .05 ? w : w * w * w) * .45; ctx.drawImage(line, bx0 / 2, by0 / 2, (bx1 - bx0) / 2, (by1 - by0) / 2, bx0, by0, bx1 - bx0, by1 - by0);
      if ((opts.wetShine ?? 1) && wetMasks[3] && w > .3) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = (w - .3) * .22; ctx.drawImage(wetMasks[3], bx0 / 2, by0 / 2, (bx1 - bx0) / 2, (by1 - by0) / 2, bx0, by0, bx1 - bx0, by1 - by0); ctx.globalCompositeOperation = 'multiply'; } // (the soaked line's sheen)
      ctx.restore();
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; return;
  }
  const [off, line] = wetMasks, aOff = wet * .45, aLine = (rainOn ? wet : wet * wet * wet) * .45; // (drying: the line goes first)
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = aOff; ctx.drawImage(off, x0 / 2, y0 / 2, w0 / 2, h0 / 2, x0, y0, w0, h0);
  ctx.globalAlpha = aLine; ctx.drawImage(line, x0 / 2, y0 / 2, w0 / 2, h0 / 2, x0, y0, w0, h0);
  if ((opts.wetShine ?? 1) && wetMasks[3] && wet > .3 && rainOn) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = (wet - .3) * .22; ctx.drawImage(wetMasks[3], x0 / 2, y0 / 2, w0 / 2, h0 / 2, x0, y0, w0, h0); } // (soaked: the line glistens)
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function spray(c) { // the wet: rooster tails of spray off the rear tyres
  if (Math.random() > PF()) return;
  const fx = Math.cos(c.a), fy = Math.sin(c.a), rx = -fy, ry = fx;
  for (const s of [-1, 1]) parts.push({ x: c.x - fx * 17 + rx * s * 7, y: c.y - fy * 17 + ry * s * 7, vx: -fx * rnd(.8, 2.4) + (Math.random() - .5) * .8, vy: -fy * rnd(.8, 2.4) + (Math.random() - .5) * .8, life: 30, max: 30, c: '214,222,234' });
}
function puff(c, col, life) {
  if (Math.random() > PF()) return;
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  parts.push({ x: c.x - fx * 14, y: c.y - fy * 14, vx: (Math.random() - .5) * 1.5 - fx, vy: (Math.random() - .5) * 1.5 - fy, life, max: life, c: col });
}

// ---- Brake dust and tyre smoke (Options > Graphics > Cars): every model's brakes leave their own dust on its wheels and the
// bodywork just behind them, building up through a stint with the hard stops (hot brakes, more of it): the carbon-ceramics
// (Ferrari-, Porsche-style) a pale grey and not much of it, the Bentley's big steel discs a lot, near black, the Mercedes
// a dark grey, the BMW a brown. Puffs of it fly off the fronts in the big stops; a tyre change cleans the wheels. The tyre
// smoke: white, each model its own shade, or the car's own colour (like a drift car).
const BDUST = [['170,162,148', .6], ['190,186,176', .5], ['52,46,40', 1.5], ['80,80,84', 1], ['116,92,64', .9]]; // (per model: the dust's colour, how much)
const SMOKE_M = ['240,232,222', '226,234,246', '204,204,210', '236,236,236', '216,226,242']; // (warm white, cool white, grey, white, blue-white)
const dustOn = () => (opts.brakeDust ?? 1) === 1 && !opts.classic;
function dustTick(c, dn, f) { // (physics, every car: braking hard, the dust builds up)
  if (!dustOn() || !dn || f < 3 || step < GO) return;
  const [rgb, k] = BDUST[(c.liv && c.liv.model) | 0] || BDUST[0], hot = c.bt > 420 ? 1.7 : 1;
  c.dust = Math.min(1, (c.dust || 0) + dn * f / 11 * .001 * k * hot);
  if (f > 6.5 && dn > .7 && Math.random() < .1 * k * PF()) { // a puff of it off a front wheel
    const fx = Math.cos(c.a), fy = Math.sin(c.a), s = Math.random() < .5 ? -1 : 1;
    parts.push({ x: c.x + fx * 11 - fy * s * 9, y: c.y + fy * 11 + fx * s * 9, vx: fx * f * .55 + rnd(-.4, .4), vy: fy * f * .55 + rnd(-.4, .4), life: 14, max: 14, c: rgb });
  }
}
function smokeOf(c, def = '220,220,220') { // the tyre smoke's colour
  const k = opts.smokeCol ?? 1; if (!k || opts.classic || !c) return def;
  if (k === 1) return SMOKE_M[(c.liv && c.liv.model) | 0] || def;
  const [r, g, b] = hexRgb(c.col || '#ddd'); return `${r + (255 - r) * .3 | 0},${g + (255 - g) * .3 | 0},${b + (255 - b) * .3 | 0}`; // (the car's colour, a touch lighter)
}
function drawDust(k, model) { // (in car space, over the paint) dust on the wheels and streaked back along the flank behind each arch
  const rgb = (BDUST[model] || BDUST[0])[0];
  for (const [wx, wy, m] of [[11.5, 6.8, 1], [-10.5, 7.4, .6]]) for (const s of [-1, 1]) { // (the fronts do most of the braking: more dust)
    const a = Math.min(.8, k * .95) * m, y = s * wy;
    ctx.fillStyle = `rgba(${rgb},${a})`; ctx.beginPath(); ctx.ellipse(wx, y + s * .4, 2.6, 1.5, 0, 0, 7); ctx.fill(); // (the wheel)
    const g = ctx.createLinearGradient(wx - 1, 0, wx - 8, 0); g.addColorStop(0, `rgba(${rgb},${a * .7})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(wx - 4.5, y - s * .3, 4.2, 1.1, 0, 0, 7); ctx.fill(); // (streaked back along the body)
  }
}
// ---- Motion blur (Options > Graphics > Cars): a fast car smears back along its path, a few fading copies behind it (the
// faster, the longer). Off unless you want it.
const sprOf = (col, liv) => carSprite(col, liv ? liv.pat : 0, liv ? liv.num : 0, liv && liv.c2, liv && liv.model || 0, liv && liv.own ? liv : null);
function drawBlur(c) {
  const k = opts.mBlur | 0; if (!k || opts.classic || !c.vx && !c.vy) return;
  const sp = Math.hypot(c.vx, c.vy); if (sp < 5.5) return;
  const n = k === 1 ? 2 : 4, a0 = (k === 1 ? .2 : .26) * Math.min(1, (sp - 5.5) / 4), ux = c.vx / sp, uy = c.vy / sp, gap = sp * (k === 1 ? .34 : .42), spr = sprOf(c.col, c.liv);
  for (let j = n; j >= 1; j--) {
    ctx.globalAlpha = a0 * (1 - (j - 1) / (n + 1)); ctx.save(); ctx.translate(c.x - ux * gap * j, c.y - uy * gap * j); ctx.rotate(c.a);
    ctx.drawImage(spr, -SPR_W / 2, -SPR_H / 2, SPR_W, SPR_H); ctx.restore();
  }
  ctx.globalAlpha = 1;
}
defOpts('opts', 'Graphics', 'Cars', [
  { id: 'brakeDust', label: 'Brake dust', vals: OFFON, def: 1, desc: 'Each car\'s brakes leave their own dust on its wheels and down its flanks, building up through a stint with the hard stops: pale grey and not much from the carbon-ceramics (Ferrari-, Porsche-style), lots and near black from the Bentley-style\'s steel discs, dark grey (Mercedes-style), brown (BMW-style). Puffs of it in the big stops; new tyres, clean wheels.' },
  { id: 'smokeCol', label: 'Tyre smoke', vals: ['White', 'Each car its own', 'The car\'s colour'], def: 1, desc: 'The smoke off sliding, spinning and locked tyres. Each car its own: every model a shade of its own (warm white, cool white, grey...). The car\'s colour: coloured smoke, like a drift car.' },
  { id: 'mBlur', label: 'Motion blur', vals: ['Off', 'Low', 'High'], def: 0, desc: 'Fast cars smear back along their path: a few fading copies behind each one, longer the faster it goes.' },
  { id: 'beads', label: 'Rain on the cars', vals: OFFON, def: 1, desc: 'In the rain, drops gather on the bodywork; at speed they streak back along it, and once the rain stops they dry off (quicker on the move).' },
]);
// ---- Rain on the cars (Options > Graphics > Cars): drops gather on the bodywork while it rains (where it's raining, with
// showers on); at speed they streak back along the body, and when the rain stops they dry off, quicker on the move.
const beadsOn = () => (opts.beads ?? 1) === 1 && !opts.classic;
function beadTick(c, f) { // (physics, every car)
  if (!beadsOn() || c.idx == null) return;
  const r = rainAt(c.x, c.y);
  c.bead = clamp((c.bead || 0) + r * .004 - (r < .05 ? .0007 * (1 + Math.abs(f) / 3) : 0), 0, 1);
}
const BEADS = Array.from({ length: 44 }, (_, j) => { const a = Math.sin(j * 12.9898) * 43758.5453, b = Math.sin(j * 78.233) * 12345.678; return [-16 + (a - Math.floor(a)) * 31, -7 + (b - Math.floor(b)) * 14, .45 + (j * 7 % 5) * .14]; }); // (where each drop sits: the same every time)
function drawBeads(k, v) { // (in car space, over the paint) the drops; at speed, running back along the body
  const n = Math.round(k * BEADS.length), run = v > .25, t = (step || 0) * v * .5;
  for (let j = 0; j < n; j++) {
    const [x0, y, r] = BEADS[j];
    if (run) { const x = 17 - (t + j * 9.7) % 34, L = 1.5 + v * 4.5; ctx.fillStyle = 'rgba(215,232,255,.36)'; ctx.fillRect(x, y - r * .45, L, r * .9); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x - .3, y - r * .35, .9, r * .7); } // (a streak, the drop at its head)
    else { ctx.fillStyle = 'rgba(20,30,50,.22)'; ctx.beginPath(); ctx.arc(x0 + .25, y + .3, r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(225,238,255,.5)'; ctx.beginPath(); ctx.arc(x0, y, r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x0 - r * .45, y - r * .55, r * .5, r * .5); } // (a bead: its shadow, the drop, the glint)
  }
}
// ---- Rendering ----
// ---- Cars: a GT3 racer from above (a closed coupé: long bonnet, wide arches, a big rear wing, lights front and back).
// The bodywork (colour, livery, number) is painted once at high resolution into a sprite and reused; the tyres (the fronts
// steer) and the tail lights (brighter when braking) are drawn live. Car space: x forward, y to the right.
// Classic (the secret setting) keeps the original flat car.
// The AI's liveries: the player's five plus nine more of their own, each with a second colour. Every driver keeps theirs.
const LIV2 = ['#111317', '#ffffff', '#f5c400', '#0b2d6b', '#d8262b', '#15a37f', '#ff7a1a', '#7a2bd8', '#9be7ff', '#c0c4ca'];
const cssRgb = (() => { const g = mk(1, 1).getContext('2d'); return c => { g.fillStyle = '#000'; g.fillStyle = c; return hexRgb(g.fillStyle); }; })(); // (any CSS colour, as [r, g, b])
function aiLivery(name, col) {
  let h = 7; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [r, g, b] = cssRgb(col); let k = (h >>> 5) % LIV2.length;
  for (let t = 0; t < LIV2.length; t++, k = (k + 1) % LIV2.length) { const [r2, g2, b2] = cssRgb(LIV2[k]); if (Math.abs(r - r2) + Math.abs(g - g2) + Math.abs(b - b2) > 160) break; } // (one that stands out on the car)
  return { pat: h % 14, num: numOf(name), c2: LIV2[k], model: modelOf(name) };
}
function aiDesign(g, pat, c2, trim) { // paint one of the AI designs (5-13), clipped to the body already
  g.fillStyle = c2;
  const poly = pts => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  if (pat === 5) { poly([[17.5, -9], [10.5, 0], [17.5, 9], [13.8, 9], [6.8, 0], [13.8, -9]]); poly([[-9, -9], [-15, 0], [-9, 9], [-11.8, 9], [-17.8, 0], [-11.8, -9]]); } // chevrons
  else if (pat === 6) { g.fillRect(-20, -10, 40, 5); g.fillRect(-20, 5, 40, 5); g.fillStyle = trim; g.fillRect(-20, -5.2, 40, .7); g.fillRect(-20, 4.5, 40, .7); } // two-colour flanks
  else if (pat === 7) { poly([[9, -10], [15, -10], [-5, 10], [-11, 10]]); g.fillStyle = trim; poly([[15, -10], [16.2, -10], [-3.8, 10], [-5, 10]]); } // a diagonal sash
  else if (pat === 8) { g.fillRect(-20, -3.4, 40, 6.8); g.fillStyle = trim; g.fillRect(-20, -4.4, 40, .8); g.fillRect(-20, 3.6, 40, .8); } // a wide band, pinstriped
  else if (pat === 9) { const [r, gg, b] = hexRgb(c2), fd = g.createLinearGradient(6, 0, -14, 0); fd.addColorStop(0, `rgba(${r},${gg},${b},0)`); fd.addColorStop(1, `rgba(${r},${gg},${b},1)`); g.fillStyle = fd; g.fillRect(-20, -10, 40, 20); } // fading to the tail
  else if (pat === 10) for (const s of [-1, 1]) { g.fillStyle = c2; g.fillRect(-20, s * 5.6 - .7, 40, 1.4); g.fillStyle = trim; g.fillRect(-20, s * 7.1 - .5, 40, 1); g.fillStyle = c2; g.fillRect(-20, s * 3.9 - .5, 40, 1); } // triple pinstripes
  else if (pat === 11) { g.fillRect(9, -10, 11, 20); g.fillRect(-20, -10, 7.5, 20); } // contrast nose and tail
  else if (pat === 12) { g.fillStyle = trim; g.fillRect(-20, -1, 40, 2); for (let x = 0; x < 2; x++) for (let y = -6; y < 6; y++) { g.fillStyle = (x + y) & 1 ? c2 : trim; g.fillRect(12.2 + x * 1.8, y * 1.8, 1.8, 1.8); } } // chequered bonnet band
  else if (pat === 13) { g.fillRect(-12.6, -10, 3, 20); g.fillRect(6.4, -10, 3, 20); } // hoops
  else if (pat === 14) for (const s of [-1, 1]) { g.fillStyle = c2; poly([[19.5, s * 1.5], [13, s * 7.5], [11, s * 3.6], [7, s * 9], [4.6, s * 4.2], [0, s * 9.5], [-1.8, s * 5], [-6.5, s * 9.8], [-7, s * 4.6], [-2, s * .8]]); g.fillStyle = trim; g.globalAlpha = .55; poly([[17, s * 1.6], [12.5, s * 5.2], [10.6, s * 2.6], [6.6, s * 6.4], [4.4, s * 2.8], [-.6, s * 1.2]]); g.globalAlpha = 1; } // flames, from the nose
  else if (pat === 15) { poly([[19, -1.2], [5.5, -2.4], [8.5, 1.4], [-4.5, .4], [-1.8, 4.2], [-19, 1.6], [-19, .2], [-6.8, -1.2], [-9.5, -4.6], [3.2, -3.6], [.6, -7], [19, -2.6]]); g.fillStyle = trim; g.globalAlpha = .6; g.fillRect(-19, 1, 38, .4); g.globalAlpha = 1; } // a lightning bolt, nose to tail
  else if (pat === 16) { g.fillStyle = 'rgba(12,12,14,.72)'; g.fillRect(-20, -10, 30, 20); for (let x = -20; x < 10; x += 1.6) for (let y = -10; y < 10; y += 1.6) { g.fillStyle = ((x + y) / 1.6 | 0) & 1 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.18)'; g.fillRect(x, y, 1.6, 1.6); } g.fillStyle = c2; g.fillRect(9.4, -10, 1.2, 20); } // carbon fibre, the nose painted
  else if (pat === 17) { const gd = g.createLinearGradient(-20, -10, 20, 10); gd.addColorStop(0, '#8a6a12'); gd.addColorStop(.35, '#f5d77a'); gd.addColorStop(.55, '#c9a227'); gd.addColorStop(1, '#fff1b8'); g.fillStyle = gd; g.fillRect(5.5, -10, 5, 20); g.fillRect(-20, -.8, 40, 1.6); for (const s of [-1, 1]) g.fillRect(-20, s * 6.2 - .4, 40, .8); } // gold leaf
  else if (pat === 18) { const R = rng(97); for (let k = 0; k < 26; k++) { g.fillStyle = [c2, trim, 'rgba(0,0,0,.35)'][k % 3]; g.globalAlpha = k % 3 === 1 ? .35 : .8; g.beginPath(); g.ellipse(-20 + R() * 40, -10 + R() * 20, 1.5 + R() * 3.2, 1 + R() * 2.2, R() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; } // camo
  else if (pat === 19) { g.fillStyle = 'rgba(8,14,48,.6)'; g.fillRect(-20, -10, 40, 20); const R = rng(19); for (let k = 0; k < 22; k++) { const x = -19 + R() * 38, y = -9 + R() * 18, s = .35 + R() * .55; g.fillStyle = k % 3 ? '#fff' : c2; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, q = j % 2 ? s * .3 : s * 1.7; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); } g.fillStyle = '#f5e6a8'; g.beginPath(); g.moveTo(14.5, -6.5); g.quadraticCurveTo(9.5, -3.5, 14.5, -.5); g.quadraticCurveTo(11.8, -3.5, 14.5, -6.5); g.fill(); } // starry night (and a crescent moon)
  else if (pat === 20) { const R = rng(20); for (let k = 0; k < 18; k++) { const x = -18 + R() * 36, y = -8.6 + R() * 17.2, s = .7 + R() * .8; g.globalAlpha = .55 + R() * .4; g.beginPath(); g.moveTo(x + s * 2.4, y); g.quadraticCurveTo(x, y - s, x - s * .25, y); g.quadraticCurveTo(x, y + s, x + s * 2.4, y); g.fill(); } g.globalAlpha = 1; } // raindrops, streaming back
  else if (pat === 21) { g.fillStyle = '#d9b43a'; g.fillRect(-20, -8.7, 40, .7); g.fillRect(-20, 8, 40, .7); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const f = .45 + k * .4, lx = 12 - Math.cos(f) * 5, ly = s * Math.sin(f) * 5; g.save(); g.translate(lx, ly); g.rotate(s * (f + Math.PI / 2) + s * .45); g.fillStyle = k % 2 ? '#e8c547' : '#b8891a'; g.beginPath(); g.ellipse(0, 0, 1.45, .6, 0, 0, 7); g.fill(); g.restore(); } } // laurels, in gold
  else if (pat === 22) { g.fillStyle = 'rgba(235,240,255,.42)'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(18, s * 2); g.bezierCurveTo(8, s * 9, 0, s * 1, -10, s * 7); g.lineTo(-20, s * 9); g.lineTo(-20, s * 6.4); g.bezierCurveTo(-8, s * 3, 0, s * 6, 18, s * .6); g.fill(); } g.fillStyle = 'rgba(245,248,255,.93)'; g.beginPath(); g.arc(13.5, 0, 3, -Math.PI / 2, Math.PI / 2); g.lineTo(8.5, 3); g.lineTo(9.6, 1.5); g.lineTo(8.5, 0); g.lineTo(9.6, -1.5); g.lineTo(8.5, -3); g.closePath(); g.fill(); g.fillStyle = '#1a1c22'; g.beginPath(); g.ellipse(14, -1.1, .55, .75, 0, 0, 7); g.ellipse(14, 1.1, .55, .75, 0, 0, 7); g.fill(); } // a spectre: wisps, and a ghost on the bonnet
  else if (pat === 23) { g.fillStyle = '#8e44ff'; g.fillRect(-20, -2.6, 40, 5.2); g.fillStyle = '#c9a6ff'; g.fillRect(-20, -2.6, 40, .6); g.fillRect(-20, 2, 40, .6); g.fillStyle = trim; for (const x of [-6.5, 6.5]) g.fillRect(x, -2.6, .7, 5.2); g.fillStyle = '#8e44ff'; for (const s of [-1, 1]) g.fillRect(-20, s * 7.2 - .4, 40, .8); } // a purple sector, in three
  else if (pat === 24) { const R = rng(24); for (let k = 0; k < 13; k++) { const y = -8.8 + k * 1.4 + R() * .3, len = 9 + R() * 20, x0 = 19.5 - R() * 5, hh = .35 + R() * .35; for (let j = 0; j < 3; j++) { g.globalAlpha = [.95, .55, .22][j]; g.fillRect(x0 - len * (j + 1) / 3, y, len / 3, hh); } } g.globalAlpha = 1; } // speed lines
  else if (pat === 25) { g.strokeStyle = c2; g.lineWidth = .5; g.beginPath(); g.arc(12, 0, 5, 0, 7); g.stroke(); g.beginPath(); g.ellipse(12, 0, 2.2, 5, 0, 0, 7); g.moveTo(7, 0); g.lineTo(17, 0); g.moveTo(8, -3); g.lineTo(16, -3); g.moveTo(8, 3); g.lineTo(16, 3); g.stroke(); g.setLineDash([.8, .8]); g.beginPath(); g.moveTo(7, 2); g.bezierCurveTo(0, 8, -8, -6, -18, 3); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(-18, 3, .9, 0, 7); g.fill(); } // a globe, and the route round it
  else if (pat === 26) { const gd = g.createLinearGradient(0, -10, 0, 10); gd.addColorStop(0, '#8a6a12'); gd.addColorStop(.5, '#f5d77a'); gd.addColorStop(1, '#8a6a12'); g.fillStyle = gd; g.fillRect(-20, -10, 40, 1.6); g.fillRect(-20, 8.4, 40, 1.6); poly([[9.5, -3.6], [9.5, 3.6], [16.5, 3.6], [13.2, 1.8], [17.2, 0], [13.2, -1.8], [16.5, -3.6]]); g.fillStyle = '#d8262b'; for (const [x, y] of [[16.5, 3.6], [17.2, 0], [16.5, -3.6]]) { g.beginPath(); g.arc(x, y, .65, 0, 7); g.fill(); } } // a crown, and gold edges
  else if (pat === 27) { g.fillStyle = '#2a0f12'; g.beginPath(); g.moveTo(19.4, -5.6); g.quadraticCurveTo(12.4, 0, 19.4, 5.6); g.quadraticCurveTo(17.4, 0, 19.4, -5.6); g.fill(); g.fillStyle = '#fff'; for (let k = 0; k < 6; k++) { const t = (k + .5) / 6, bx = (1 - t) * (1 - t) * 19.4 + 2 * (1 - t) * t * 12.4 + t * t * 19.4 + .9, by = (1 - t) * (1 - t) * -5.6 + t * t * 5.6; g.beginPath(); g.moveTo(bx - .9, by - .55); g.lineTo(bx - .9, by + .55); g.lineTo(bx + .5, by); g.closePath(); g.fill(); } for (const s of [-1, 1]) { g.fillStyle = '#111'; g.beginPath(); g.arc(14.6, s * 4.6, .75, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(14.8, s * 4.4, .25, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = .4; for (let k = 0; k < 3; k++) { const gx = 4 - k * 1.5; g.beginPath(); g.moveTo(gx, s * 5.4); g.quadraticCurveTo(gx - 1, s * 7, gx, s * 8.6); g.stroke(); } } } // shark's teeth, eyes and gills
  else if (pat === 28) { g.fillRect(-20, -.5, 40, 1); const star = (x, y, r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, q = k % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }; g.fillStyle = trim; for (const x of [16, 11.4, 6.8]) star(x, 0, 2.5); g.fillStyle = c2; for (const x of [16, 11.4, 6.8]) star(x, 0, 2.05); } // a hat-trick: three stars
}
