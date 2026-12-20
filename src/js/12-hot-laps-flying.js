// ---- Hot laps (MODES): a flying lap of every track against gold, silver and bronze times (from the AI's own pace), as
// many tries as you like: each medal is yours the moment you beat its time. Track limits on: a lap with a strike is deleted.
const hotMedal = (st, lt) => { const G = st.ref * 1.2 + .3, S = st.ref * 1.32 + .3, B = st.ref * 1.5 + .3; return { medal: lt <= G ? 3 : lt <= S ? 2 : lt <= B ? 1 : 0, times: [G, S, B], keep: true, text: `${lt.toFixed(2)}s · gold under ${G.toFixed(2)}, silver ${S.toFixed(2)}, bronze ${B.toFixed(2)}` }; };
function hotLaps() { for (const [k, t] of TRACKS.entries()) CHALS.push({ id: 'hot-' + t.name, sec: 'Hot laps', n: t.name, ic: '⏱', endless: true,
  desc: `A flying lap of ${t.name}${t.real ? ' (the real circuit)' : ''}: as many tries as you like, on a dry track. Each medal is yours the moment you beat its time.`,
  goal: s => s.best ? `Your best: ${s.best.toFixed(2)}s` : 'Set a time', goalText: 'Beat the gold time', medals: ['Gold', 'Silver', 'Bronze'], tips: 'Track limits are on: all four wheels over the white line and that lap is deleted. Esc when you are done.',
  opts: () => ({ mode: 1, event: 0, track: k, layout: 0, wx: 0, diff: 2, trackLim: 2, tlDelete: 1, rlAssist: opts.rlAssist | 0, autoGas: 0, wear: 1, damage: 1, pdmg: 1 }),
  setup: st => { st.ref = weekend.ref ?? (weekend.ref = refLap(true)); }, lap: (st, lt, del) => { if (del) return null; st.best = Math.min(st.best ?? Infinity, lt); return hotMedal(st, lt); } }); }
// ---- The driving school: short lessons, each with a medal (time trial laps against the AI's pace, or a short race)
const lapMedal = (st, lt, g = 1.2, s = 1.38) => { const G = st.ref * g + 1, S = st.ref * s + 1; return { medal: lt <= G ? 3 : lt <= S ? 2 : 1, times: [G, S], text: `A lap of ${lt.toFixed(2)}s. Gold is under ${G.toFixed(2)}s, silver under ${S.toFixed(2)}s.` }; }; // (the AI's flying lap, + a second for the standing start)
const needRef = st => { st.ref = weekend.ref ?? (weekend.ref = refLap()); };
const SCHOOL = { mode: 1, event: 0, layout: 0, quali: 0, practice: 0, classes: 0, format: 0, start: 0, trackLim: 0, rlAssist: 0, autoGas: 0, wear: 1, damage: 1, pdmg: 1, diff: 2 }; // (diff: the medal times go by the AI's natural pace)
CHALS.push(
  { id: 'school1', sec: 'Driving school', n: 'First laps', ic: '🚗', desc: 'Get the feel of the car on Green Valley, a flowing road course: accelerate, steer, and brake for the tighter corners.',
    goal: 'Drive one lap', medals: ['A gold lap time', 'A silver lap time', 'Finish the lap'], tips: '↑ (or W) accelerates, ↓ brakes, ← → steer. Stay on the grey: grass and gravel slow you right down.',
    opts: () => ({ ...SCHOOL, track: 0, wx: 0 }), setup: needRef, lap: (st, lt) => lapMedal(st, lt) },
  { id: 'school2', sec: 'Driving school', n: 'Braking points', ic: '🛑', desc: 'Monte Carlo is all walls and tight corners. The racing line assist is on: it turns red where you need to brake, at the speed you are doing.',
    goal: 'A lap without touching a wall', medals: ['A gold lap time', 'A silver lap time', 'A clean lap'], tips: 'Brake in a straight line, before the corner, then turn in. Coming out, squeeze the throttle as the wheel straightens.',
    opts: () => ({ ...SCHOOL, track: 6, wx: 0, rlAssist: 3 }), setup: needRef, tick: () => hits ? { medal: 0, text: 'You touched a wall. Brake a little earlier, and try again.' } : null, lap: (st, lt) => lapMedal(st, lt, 1.24, 1.44) },
  { id: 'school3', sec: 'Driving school', n: 'The racing line', ic: '〰', desc: 'Harbour Point, with track limits on: all four wheels over the white line and the lap is deleted. The full racing line is painted on.',
    goal: 'A lap inside the white lines', medals: ['A gold lap time', 'A silver lap time', 'A clean lap'], tips: 'Wide on the way in, clip the apex (the inside of the corner), and let the car run wide on the way out. The kerbs are fine; beyond them is not.',
    opts: () => ({ ...SCHOOL, track: 3, wx: 0, trackLim: 2, tlDelete: 1, rlAssist: 2 }), setup: needRef,
    lap: (st, lt, del) => del ? { medal: 0, text: 'Lap deleted: your wheels went over the white line. Stay inside it all the way round.' } : lapMedal(st, lt, 1.22, 1.4) },
  { id: 'school4', sec: 'Driving school', n: 'Overtaking', ic: '⤴', desc: 'A 2-lap race on Green Valley against five easy drivers, and you start last. Find a way past.',
    goal: s => `Pass them all · P${car ? position(car) : '?'}`, goalText: 'Get to the front', medals: ['Win', 'Finish in the top 3', 'Gain two places'], tips: 'Tuck in behind a car on a straight for the slipstream, pull out, and brake later than them into the next corner. The inside line is yours.',
    opts: () => ({ ...SCHOOL, mode: 0, track: 0, wx: 0, rivals: 5, diff: 0, laps: 2, aggr: 1, errs: 1 }), gridPos: -1,
    finish: () => { const p = result().indexOf(car) + 1; return { medal: p === 1 ? 3 : p <= 3 ? 2 : p <= 4 ? 1 : 0, text: `You finished P${p} of ${cars.length}.` }; } },
  { id: 'school5', sec: 'Driving school', n: 'Pit stops', ic: '🔧', desc: 'Your tyres are already worn and wear fast. Turn into the pit lane (just before the start line, on the inside), and the car drives itself to your box and back out.',
    goal: s => car && car.stops ? 'Now bring it home' : 'Make a pit stop', goalText: 'Make a pit stop, and finish', medals: ['Win', 'Finish second', 'Finish'], tips: 'The pit entry is on the inside of the last corner. Slow down before it, and steer in when the painted lane opens up.',
    opts: () => ({ ...SCHOOL, mode: 0, track: 2, wx: 0, rivals: 3, diff: 0, laps: 3, wear: 2 }), setup: () => { if (car) car.tyre = car.lapTyre = .5; },
    finish: () => { const p = result().indexOf(car) + 1; return !car.stops ? { medal: 0, text: 'You didn\'t stop for tyres. Turn into the pit lane next time round.' } : { medal: p === 1 ? 3 : p === 2 ? 2 : 1, text: `One stop, and P${p}.` }; } },
  { id: 'school6', sec: 'Driving school', n: 'In the wet', ic: '🌧', desc: 'Rain at Maple Ridge. Less grip everywhere: brake earlier, turn in gently, and be patient with the throttle.',
    goal: 'A lap without touching a wall', medals: ['A gold lap time', 'A silver lap time', 'A clean lap'], tips: 'Smooth is fast in the rain. If the rear steps out, ease off the throttle rather than braking.',
    opts: () => ({ ...SCHOOL, track: 4, wx: 1 }), setup: needRef, tick: () => hits ? { medal: 0, text: 'You touched a wall. Easy does it: try again.' } : null, lap: (st, lt) => lapMedal(st, lt, 1.25, 1.45) },
  { id: 'school7', sec: 'Driving school', n: 'The start', ic: '🚦', desc: 'A one-lap sprint from fifth on the grid. Five red lights come on... react as they go out, but not before!',
    goal: 'React to the lights, then race', medals: ['React in under 0.22s and finish in the top 3', 'React in under 0.32s', 'React in under 0.5s'], tips: 'Watch the lights, not the other cars. Be on the throttle a moment after the last light goes out.',
    opts: () => ({ ...SCHOOL, mode: 0, track: 1, wx: 0, rivals: 7, diff: 1, laps: 1 }), gridPos: 4,
    finish: () => { if (car.jumped) return { medal: 0, text: 'Jump start! Wait for the lights to go out.' }; if (car.react == null) return { medal: 0, text: 'No reaction time: get on the throttle as the lights go out.' }; const r = car.react, p = result().indexOf(car) + 1;
      return { medal: r < .22 && p <= 3 ? 3 : r < .32 ? 2 : r < .5 ? 1 : 0, text: `Reaction ${r.toFixed(2)}s, finished P${p}.` }; } },
  { id: 'school8', sec: 'Driving school', n: 'Night driving', ic: '🌙', desc: 'Suzuka at night: only your headlights and the lamp posts light the way. Learn where the corners are.',
    goal: 'Drive one lap', medals: ['A gold lap time', 'A silver lap time', 'Finish the lap'], tips: 'Look at the minimap (top right) for the next corner, and use the racing line assist if you need it (Options > Assists).',
    opts: () => ({ ...SCHOOL, track: 9, wx: 2 }), setup: needRef, lap: (st, lt) => lapMedal(st, lt, 1.22, 1.42) },
);
const CHAL_RACE = { mode: 0, event: 0, layout: 0, quali: 0, practice: 0, classes: 0, format: 0, start: 0, damage: 1, pdmg: 1, autoGas: 0, rlAssist: 0 };
CHALS.push(
  { id: 'clean', sec: 'Challenges', n: 'The clean race', ic: '🧼', desc: 'Four laps of Harbour Point against eleven drivers, from mid-grid, with the rules on: track limits, collisions, the lot. Get to the flag without touching another car, without a single track-limits strike and without a penalty.',
    goal: () => `Clean so far · P${car ? position(car) : '?'}`, goalText: 'A clean race: no contact, no track limits, no penalties', medals: ['Clean, and on the podium', 'Clean, and in the top half', 'Clean to the flag'],
    tips: 'Give the others room: a touch is enough to end it (theirs as well as yours). Be patient into the braking zones: they will make mistakes.',
    opts: () => ({ ...CHAL_RACE, track: 3, wx: 0, rivals: 11, diff: 1, laps: 4, trackLim: 2, tlDelete: 1 }), gridPos: 6,
    tick: () => car && (car.touched || car.strikes || penOf(car)) ? { medal: 0, text: car.touched ? 'Contact! A clean race means no touching at all.' : car.strikes ? 'Track limits: all four wheels over the white line.' : 'A penalty: that is not clean.' } : null,
    finish: () => { const p = result().indexOf(car) + 1, n = cars.length; return { medal: p <= 3 ? 3 : p <= n / 2 ? 2 : 1, text: `Clean all the way, and P${p} of ${n}.` }; } },
  { id: 'comeback', sec: 'Challenges', n: 'The comeback', ic: '🚀', desc: 'Five laps of Spa, starting dead last on a grid of twelve. Carve your way through.',
    goal: () => `From P12 · now P${car ? position(car) : '?'}`, goalText: 'From last to the front', medals: ['Win', 'A podium', 'Gain six places'],
    tips: 'The first lap is chaos: keep out of trouble. Then pick them off one at a time, with the slipstream down the long straights.',
    opts: () => ({ ...CHAL_RACE, track: 12, wx: 0, rivals: 11, diff: 1, laps: 5 }), gridPos: -1,
    finish: () => { const p = result().indexOf(car) + 1, n = cars.length; return { medal: p === 1 ? 3 : p <= 3 ? 2 : p <= n - 6 ? 1 : 0, text: `From P${n} to P${p}.` }; } },
  { id: 'rainmaster', sec: 'Challenges', n: 'The rain master', ic: '🌧', desc: 'Four laps of Silverstone in the rain, against eleven drivers (the rain masters among them lose half as much pace in the wet), from sixth on the grid, on the tyres your engineer picks.',
    goal: () => `P${car ? position(car) : '?'} in the wet`, goalText: 'Win in the rain', medals: ['Win', 'A podium', 'The top six'],
    tips: 'Smooth is fast: brake early and in a straight line, and ease onto the throttle. The dry line is not the fast line in the wet: try the outside.',
    opts: () => ({ ...CHAL_RACE, track: 14, wx: 1, rivals: 11, diff: 1, laps: 4, cmps: 2, startCmp: 0 }), gridPos: 5,
    finish: () => { const p = result().indexOf(car) + 1; return { medal: p === 1 ? 3 : p <= 3 ? 2 : p <= 6 ? 1 : 0, text: `P${p} in the rain.` }; } },
  { id: 'last1', sec: 'Last-lap scenarios', n: 'P5, one to go', ic: '5️⃣', desc: 'Brands Hatch, the last lap. You are fifth, and you pitted late: your tyres are fresh, the four ahead are on tyres with nothing left. Win it.',
    goal: () => `P${car ? position(car) : '?'} · the last lap`, goalText: 'Win from fifth on the last lap', medals: ['Win', 'A podium', 'Gain a place'],
    tips: 'They will be slow out of the corners on those tyres: get a run, and go up the inside into the next one.',
    opts: () => ({ ...CHAL_RACE, track: 16, wx: 0, rivals: 7, diff: 1, laps: 1, wear: 1 }), gridPos: 4,
    setup: () => { for (const c of cars) c.tyre = c.lapTyre = c === car ? 1 : .2; },
    finish: () => { const p = result().indexOf(car) + 1; return { medal: p === 1 ? 3 : p <= 3 ? 2 : p < 5 ? 1 : 0, text: `From P5 to P${p} on the last lap.` }; } },
  { id: 'last2', sec: 'Last-lap scenarios', n: 'Hold on', ic: '🛡', desc: 'Monza, the last lap. You lead, on tyres with nothing left; the five behind are on fresh ones, with the slipstream. Keep them behind.',
    goal: () => `Hold the lead · P${car ? position(car) : '?'}`, goalText: 'Win from the front on worn-out tyres', medals: ['Win', 'Second', 'The podium'],
    tips: 'Cover the inside into the braking zones, and do not overcook it: a lock-up now is the race gone.',
    opts: () => ({ ...CHAL_RACE, track: 13, wx: 0, rivals: 5, diff: 1, laps: 1, wear: 1 }), gridPos: 0,
    setup: () => { for (const c of cars) c.tyre = c.lapTyre = c === car ? .18 : .95; },
    finish: () => { const p = result().indexOf(car) + 1; return { medal: p === 1 ? 3 : p === 2 ? 2 : p === 3 ? 1 : 0, text: p === 1 ? 'You held on!' : `Caught: P${p}.` }; } },
  { id: 'last3', sec: 'Last-lap scenarios', n: 'Here comes the rain', ic: '⛈', desc: 'Bathurst, the last lap. The rain has just arrived, everyone is on slicks, and you are third. Keep it on the road, and take the win.',
    goal: () => `P${car ? position(car) : '?'} · wet, on slicks`, goalText: 'Win the wet last lap on slicks', medals: ['Win', 'Second', 'Get to the flag'],
    tips: 'Down the mountain is where it goes wrong: brake early, and gently.',
    opts: () => ({ ...CHAL_RACE, track: 17, wx: 1, rivals: 7, diff: 1, laps: 1, cmps: 1, startCmp: 0 }), gridPos: 2,
    finish: () => { const p = result().indexOf(car) + 1; return { medal: car.out ? 0 : p === 1 ? 3 : p === 2 ? 2 : 1, text: car.out ? 'Off, and out.' : `P${p} on the wet last lap.` }; } },
);
CHALS.push(
  { id: 'nightstint', sec: 'Modes', n: 'The night stint', ic: '🌙', desc: 'Ten minutes of an endurance race at Bathurst, in the dark: headlights, fuel and tyres to look after, from tenth on a grid of fourteen. Whoever is ahead when the time runs out (and the lap is done) wins.',
    goal: () => `P${car ? position(car) : '?'} · ${endur ? Math.max(0, Math.ceil((endur.total - Math.max(0, step - GO) / 60) / 60)) + ' min left' : 'the night stint'}`, goalText: 'Get to the flag, as far up as you can', medals: ['A podium', 'The top six', 'Get to the flag'],
    tips: 'Your lights only reach so far: learn the braking points by the boards, and do not dive into a corner you cannot see the exit of. Pit when your engineer says.',
    opts: () => ({ ...CHAL_RACE, track: 17, wx: 2, rivals: 13, diff: 1, format: 3, endIdx: 0, practice: 0, classes: 0, wear: 1 }), gridPos: 9,
    finish: () => { const p = result().indexOf(car) + 1; return { medal: car.out ? 0 : p <= 3 ? 3 : p <= 6 ? 2 : 1, text: car.out ? 'Out in the dark.' : `P${p} at the end of the night stint.` }; } },
  { id: 'koth', sec: 'Modes', n: 'King of the hill', ic: '👑', desc: 'Eight laps of Harbour Point, from the middle of the grid. Points for every second you lead: get to the front, and stay there. Where you finish does not matter, only how long you were king.',
    goal: s => `👑 ${(s.lead || 0).toFixed(1)}s in the lead${car && position(car) === 1 ? ' · KING' : ''}`, goalText: 'Lead for as much of the race as you can', medals: ['Lead half the race', 'Lead a quarter of it', 'Lead for ten seconds'],
    tips: 'The lead is worth more early: every second up there counts, so make your moves on the first laps, then defend the inside.',
    opts: () => ({ ...CHAL_RACE, track: 3, wx: 0, rivals: 9, diff: 1, laps: 8 }), gridPos: 5,
    tick: s => { s.t = (s.t || 0) + 1 / 60; if (car && !car.done && position(car) === 1) { if (!s.on) { s.on = 1; say('👑 You are the king!', '#ffd84a'); } s.lead = (s.lead || 0) + 1 / 60; } else s.on = 0; return null; },
    finish: s => { const k = (s.lead || 0) / Math.max(1, s.t || 1); return { medal: k >= .5 ? 3 : k >= .25 ? 2 : (s.lead || 0) >= 10 ? 1 : 0, text: `You led for ${(s.lead || 0).toFixed(1)}s, ${Math.round(k * 100)}% of the race.` }; } },
  { id: 'survival', sec: 'Modes', n: 'Survival', ic: '💀', desc: 'A race that never ends, at Silverstone against nine drivers. Every lap they get a little quicker; finish a lap in last place and you are out. How long can you last?',
    goal: s => `Lap ${(s.laps || 0) + 1} · P${car ? position(car) : '?'} of ${cars.filter(c => !c.out).length}`, goalText: 'Stay out of last place, lap after lap', medals: ['Survive ten laps', 'Survive six laps', 'Survive three laps'],
    tips: 'The others get about one and a half percent quicker every lap: use your early laps to build a cushion over the back of the field, and look after your tyres.',
    opts: () => ({ ...CHAL_RACE, track: 14, wx: 0, rivals: 9, diff: 0, laps: 99, wear: 1 }), gridPos: 4,
    tick: s => {
      if (!car || car.laps <= (s.laps || 0)) return null;
      s.laps = car.laps; for (const c of ais) if (c.cfg) c.cfg.skill *= 1.014; // (they get quicker)
      const run = cars.filter(c => !c.out), last = position(car) >= run.length;
      if (car.out || last) { car.done = true; return { medal: s.laps > 10 ? 3 : s.laps > 6 ? 2 : s.laps > 3 ? 1 : 0, text: `Last at the end of lap ${s.laps}: ${s.laps - 1} lap${s.laps === 2 ? '' : 's'} survived.` }; } // (out: the car rolls to a stop)
      if (s.laps === 10) say('💀 Ten laps survived! Keep going...', '#ffd84a');
      return null;
    } },
  { id: 'sprints', sec: 'Modes', n: 'The sprint series', ic: '⚡', rounds: 4, desc: 'A championship in a hurry: four 3-lap sprints on four random tracks, no qualifying (a random grid), against eleven drivers. Points as usual; the title decides the medal. (Your own saved championship is left alone.)',
    goal: () => `Round ${season ? season.round + 1 : 1} of 4 · P${car ? position(car) : '?'}`, goalText: 'Win the sprint series', medals: ['The title', 'Top three in the points', 'The top half'],
    tips: 'Three laps go by fast: there is no time to settle in. Points every round add up: a safe fourth beats a crash.',
    opts: () => ({ ...CHAL_RACE, track: TRACKS.length, event: 1, wx: 0, rivals: 11, diff: 1, laps: 3 }),
    finish: () => { if (!season || !season.over) return null; const tbl = champTable(season), p = tbl.findIndex(t => t[0] === 'You') + 1;
      return { medal: p === 1 ? 3 : p <= 3 ? 2 : p <= tbl.length / 2 ? 1 : 0, text: p === 1 ? `Sprint champion, with ${season.pts.You} points!` : `P${p} in the series, ${season.pts.You || 0} points (${tbl[0][0]} won it with ${tbl[0][1]}).` }; } },
  { id: 'pstart', sec: 'Modes', n: 'Practice starts', ic: '🏁', desc: 'Just you on the grid (of the track picked on the Race tab): five red lights, then go. Your reaction time, the launch and 0-100 km/h, as often as you like (R: again). With the clutch start on (Rules > Starts): hold the brake and the throttle to rev, keep the needle in the green, and let go of the brake as the lights go out.',
    goal: () => 'Launch as the lights go out', goalText: 'The perfect start', medals: ['A perfect launch, reacting in under 0.25s', 'A good launch, reacting in under 0.35s', 'A clean start'],
    tips: 'Settle the revs in the middle of the green early (the needle wobbles), then watch the lights, not the meter.',
    opts: () => ({ ...CHAL_RACE, track: opts.track, wx: 0, rivals: 0, laps: 1, diff: 1 }), gridPos: 0, tick: pstartTick },
  { id: 'chaos', sec: 'Modes', n: 'Chaos party', ic: '🎉', desc: 'Six laps of a random track against eleven drivers, and anything can happen: the weather can turn every lap, safety cars out of nowhere, a reversed grid, oil on the track, tyre gremlins. Options > Modes > Chaos party: what can happen, how often, and whether every race gets it.',
    goal: s => `P${car ? position(car) : '?'} · ${s.ev ? s.ev + ' surprises so far' : 'expect the unexpected'}`, goalText: 'Survive the chaos, and win', medals: ['Win', 'A podium', 'The top half'],
    tips: 'Nothing stays the same for long: keep an eye on the messages, and leave a margin. A reversed grid puts the quick ones behind you.',
    opts: () => ({ ...CHAL_RACE, track: TRACKS.length, wx: WX_RANDOM, rivals: 11, diff: 1, laps: 6, wear: 1 }), gridPos: 6,
    finish: s => { const p = result().indexOf(car) + 1, n = cars.length; return { medal: car.out ? 0 : p === 1 ? 3 : p <= 3 ? 2 : p <= n / 2 ? 1 : 0, text: car.out ? 'The chaos got you.' : `P${p} of ${n}, through ${chaos.ev} surprise${chaos.ev === 1 ? '' : 's'}.` }; } },
);
// ---- Chaos party (MODES > Modes, or every race: Options > Modes > Chaos party): each time the leader starts a lap, the
// dice roll for surprises: the weather turns (rain starts or stops), a safety car for no reason at all, oil dropped on a
// random stretch, tyre gremlins (a few cars' tyres suddenly worn), and the grid can start reversed (quickest at the back).
// How often: the intensity. Each surprise can be switched off.
let chaos = { lap: 0, ev: 0 };
const CHAOS_P = [.25, .45, .75]; // (the chance of a surprise each lap, by the intensity)
function chaosOn() { return racing() && mode === 'race' && (chal ? chal.def.id === 'chaos' : (opts.chaosAll ?? 0) === 1); }
function chaosReset() { chaos = { lap: 0, ev: 0 }; if (chaosOn() && (opts.chaosWx ?? 1) && !wetMasks && !opts.classic) buildWetMasks(); }
function chaosTick() {
  if (step <= GO || finished || !cars.length) return;
  const lead = standings()[0]; if (!lead || lead.done || lead.laps <= chaos.lap) return;
  chaos.lap = lead.laps; if (LAPS - lead.laps < 1 || Math.random() > CHAOS_P[opts.chaosK ?? 1]) return;
  const ev = [];
  if (opts.chaosWx ?? 1) ev.push('wx');
  if ((opts.chaosSC ?? 1) && !sc && !fcy && !elim) ev.push('sc');
  if (opts.chaosOil ?? 1) ev.push('oil');
  if ((opts.chaosTyre ?? 1) && wearOn()) ev.push('tyre');
  if (!ev.length) return;
  const e = anyOf(ev); chaos.ev++; if (chal) chal.st.ev = chaos.ev;
  say('🎉 CHAOS!', '#ff7ad9');
  if (e === 'wx') wxPlan.unshift(0); // (weatherTick turns it now: rain starts, or stops)
  else if (e === 'sc') deploySC();
  else if (e === 'oil') { const i = (lead.idx + Math.round(rnd(N * .2, N * .6))) % N, p = P[i]; for (let k = 0; k < 3; k++) oils.push({ x: p.x + rnd(-14, 14), y: p.y + rnd(-14, 14), r: rnd(20, 30), idx: i, at: step, until: step + 60 * rnd(40, 70), a: rnd(0, 7) }); say(`🛢 Oil on the track at ${placeName(i)}!`, '#fd3'); }
  else { const run = cars.filter(c => !c.out && !c.done), hit = run.sort(() => Math.random() - .5).slice(0, Math.max(1, run.length / 4 | 0)); for (const c of hit) { c.tyre = Math.max(.05, c.tyre - .35); c.lapTyre = Math.min(c.lapTyre ?? c.tyre, c.tyre); } say(`👹 Tyre gremlins! ${andList(hit.map(c => c === car ? 'you' : c.name))} lost their grip`, '#fd3'); if (hit.includes(car)) { flash = '👹 Tyre gremlins: your tyres!'; flashT = 150; } }
}
defOpts('opts', 'Modes', 'Chaos party', [
  { id: 'chaosAll', label: 'Chaos in', vals: ['The Chaos party only', 'Every race'], def: 0, desc: 'Every race: the surprises in your normal races too (and championships), not just in the Chaos party on the MODES tab.' },
  { id: 'chaosK', label: 'How often', vals: ['Now and then', 'Often', 'Madness'], def: 1, desc: 'The chance of a surprise each time the leader starts a lap: a quarter, nearly half, three in four.' },
  { id: 'chaosWx', label: 'Weather turns', vals: OFFON, def: 1, desc: 'The rain starts (or stops) out of nowhere.' },
  { id: 'chaosSC', label: 'Surprise safety cars', vals: OFFON, def: 1, desc: 'A safety car for no reason at all.' },
  { id: 'chaosOil', label: 'Oil on the track', vals: OFFON, def: 1, desc: 'Oil dropped on a random stretch ahead of the leader: slippery for a minute.' },
  { id: 'chaosTyre', label: 'Tyre gremlins', vals: OFFON, def: 1, desc: 'A quarter of the field (maybe you) suddenly on worn tyres. Only with tyre wear on.' },
  { id: 'chaosRev', label: 'Reversed grid', vals: OFFON, def: 1, desc: 'The quickest drivers start at the back.' },
]);
// ---- Rallycross (MODES > Modes): a rallycross weekend, or the RX championship. All of it lives in 12b-rallycross.js; here,
// the two challenges (kept here so they sit with the other modes on the MODES tab).
CHALS.push({ id: 'rx', sec: 'Modes', n: 'Rallycross', ic: '🟫',
  desc: () => (opts.rxFormat ?? 1) === 1 ? `A full rallycross event against fourteen drivers, on a rallycross circuit: ${rxNQ()} qualifying heats of five cars (every heat timed: the quickest score the most), two semi-finals of six (the top three go through), and a six-car final. Once a race you must take the joker (the longer way round: or 10 seconds added). Jumps, dirt, dust, and maybe snow.` : 'A rallycross weekend against eleven drivers: two short heats and a longer final. Once a race you must take the joker (or 10 seconds added). Points from every race; the heats set the final\'s grid, and the final counts double. Snow can fall.',
  get rounds() { return rxRounds(); }, order: () => rxOrder(),
  goal: () => rxGoal(), goalText: 'Win the rallycross', get medals() { return (opts.rxFormat ?? 1) === 1 ? ['Win the final', 'A podium in the final', 'Reach the final'] : ['The win on points', 'Top three on points', 'The top half']; },
  tips: 'Brake earlier for the dirt: there is a lot less grip. Take the joker when it costs you least: in clear air, or to jump a car you are stuck behind. Shift (or X on a pad): the handbrake, for the hairpins. Hold the brake and the throttle on the grid: launch control.',
  opts: () => ({ ...CHAL_RACE, track: TRACKS.length, event: 1, wx: 0, rivals: (opts.rxFormat ?? 1) === 1 ? 14 : 11, diff: 1, laps: 4, wear: 0, pdmg: 0, teams: 0 }), gridPos: 6,
  finish: () => rxFinish() });
CHALS.push({ id: 'rxchamp', sec: 'Modes', n: 'RX championship', ic: '🏔',
  desc: 'Four rallycross meetings against eleven drivers: Hollowmere, Pedreira, Côte Rouge and, last, the winter round at Frostvik, in the snow on studded tyres. Each meeting: a heat (its result is the final\'s grid) and a final for double points. The most points wins the title.',
  rounds: 8, order: () => rxChampOrder(),
  goal: () => rxGoal(), goalText: 'Win the RX championship', medals: ['The title', 'Top three in the championship', 'The top half'],
  tips: 'Every point counts: a clean heat gets you a good grid for the final. In the snow, brake much earlier: even with studs there is little grip.',
  opts: () => ({ ...CHAL_RACE, track: TRACKS.length, event: 1, wx: 0, rivals: 11, diff: 1, laps: 4, wear: 0, pdmg: 0, teams: 0 }), gridPos: 6,
  finish: () => rxFinish() });
// ---- The story (MODES > Story): you and your friends (Tia, Cody, Billy, Ryan and Julian) as rookies, chapter by chapter
// through your first season. Before each chapter a story card (who says what, with their helmets); after it, how it went
// (a win, or a loss: the story goes on either way, a medal opens the next chapter). Options > Modes > Story: the cards
// on/off, the chapters unlocked as you go or all open, the AI easier or harder than written.
let story = null; // (a story card on screen: { def, lines })
const trkN = n => Math.max(0, TRACKS.findIndex(t => t.name === n));
const stAhead = (a, b) => { const r = result(), i = r.findIndex(c => c.name === a), j = r.findIndex(c => c.name === b); return i >= 0 && (j < 0 || i < j); };
const stPos = () => result().indexOf(car) + 1;
const storyDiff = d => clamp(d + [-1, 0, 1][opts.storyDiff ?? 1], 0, DIFF.length - 1);
const STORY = [
  { id: 'st1', n: 'Rookies', t: () => trkN('Green Valley'), laps: 3, rivals: 9, diff: 0, gp: 7,
    pre: [['Tia', 'This is it: our first race weekend. Five of us, all rookies, and a grid full of people who have done this for years.'], ['Cody', 'Nobody expects anything from us. Let us give them a surprise.'], ['You', 'Top five, and I will be happy.']],
    goal: 'Finish in the top five', medals: ['Win it', 'A podium', 'The top five'], res: () => { const p = stPos(); return p === 1 ? 3 : p <= 3 ? 2 : p <= 5 ? 1 : 0; },
    win: [['Tia', 'Did you see that? The whole paddock is talking about the rookie!'], ['Julian', 'Beginner\'s luck. Wait until it rains.']], lose: [['Tia', 'Not the result, but you were quick in places. Next time.']] },
  { id: 'st2', n: 'Cody\'s bet', t: () => trkN('Harbour Point'), laps: 4, rivals: 9, diff: 1, gp: 5,
    pre: [['Cody', 'A bet: whoever finishes behind buys dinner for everyone. All five of us. Every night this week.'], ['Billy', 'I am ordering the most expensive thing on the menu.'], ['You', 'You are on.']],
    goal: 'Finish ahead of Cody', medals: ['Win, ahead of Cody', 'A podium, ahead of Cody', 'Ahead of Cody'], res: () => !stAhead('You', 'Cody') ? 0 : stPos() === 1 ? 3 : stPos() <= 3 ? 2 : 1,
    win: [['Cody', 'Fine. Dinner is on me. Billy, you are NOT having the lobster.']], lose: [['Cody', 'Hope you brought your wallet. Billy is very hungry.']] },
  { id: 'st3', n: 'Billy\'s dare', t: () => trkN('Downtown'), wx: 2, laps: 4, rivals: 9, diff: 1, gp: 6,
    pre: [['Billy', 'Downtown, at night, between the walls. I dare you to beat me here: I grew up on these streets.'], ['Ryan', 'He grew up two streets from here. He walked to school along the back straight.'], ['Billy', 'Exactly. Home advantage.']],
    goal: 'Beat Billy on his home streets', medals: ['Win', 'A podium, ahead of Billy', 'Ahead of Billy'], res: () => !stAhead('You', 'Billy') ? 0 : stPos() === 1 ? 3 : stPos() <= 3 ? 2 : 1,
    win: [['Billy', 'Okay. Okay! You can have the streets. Just tonight.']], lose: [['Billy', 'Home advantage. Told you.']] },
  { id: 'st4', n: 'Bad blood', t: () => trkN('Maple Ridge'), laps: 5, rivals: 9, diff: 1, gp: 6,
    pre: [['Julian', 'Rookies should keep out of the way. Last week you nearly had me off.'], ['Tia', 'He nearly had YOU off. Everyone saw it.'], ['Julian', 'Then let us settle it on the track. Stay behind me, and nobody gets hurt.']],
    goal: 'Finish ahead of Julian', medals: ['Win, ahead of Julian', 'A podium, ahead of Julian', 'Ahead of Julian'], res: () => !stAhead('You', 'Julian') ? 0 : stPos() === 1 ? 3 : stPos() <= 3 ? 2 : 1,
    win: [['Julian', '...Good race. Do not let it go to your head.'], ['Tia', 'Was that a compliment? From Julian?']], lose: [['Julian', 'See you at the next one, rookie.']] },
  { id: 'st5', n: 'Rain dance', t: () => trkN('Silverstone'), wx: 1, laps: 4, rivals: 9, diff: 1, gp: 6,
    pre: [['Ryan', 'It is going to pour all race. I love the rain: everybody else slows down.'], ['You', 'And you do not?'], ['Ryan', 'I slow down less. That is the secret.']],
    goal: 'A podium in the rain', medals: ['Win in the wet', 'A podium', 'The top five'], res: () => { const p = stPos(); return p === 1 ? 3 : p <= 3 ? 2 : p <= 5 ? 1 : 0; },
    win: [['Ryan', 'Okay, you can dance in the rain too. I need a new secret.']], lose: [['Ryan', 'The rain picks its favourites. Keep at it.']] },
  { id: 'st6', n: 'Friends first', t: () => trkN('Vineyard Hills'), laps: 5, rivals: 9, diff: 1, gp: 5,
    pre: [['Tia', 'The team boss says one of us gets a proper drive next year: whoever scores best here. You or me.'], ['You', 'So we race each other.'], ['Tia', 'We race everyone. But yes. No hard feelings either way?']],
    goal: 'Finish ahead of Tia (and both in the top five)', medals: ['A one-two (you first)', 'Both in the top five, you ahead', 'Ahead of Tia'], res: () => { const r = result(), you = stPos(), tia = r.findIndex(c => c.name === 'Tia') + 1; if (!stAhead('You', 'Tia')) return 0; return you === 1 && tia === 2 ? 3 : tia <= 5 ? 2 : 1; },
    win: [['Tia', 'You earned it. Now go and win them a title.']], lose: [['Tia', 'Sorry. Well, not that sorry. Next year it is your turn.']] },
  { id: 'st7', n: 'From the back', t: () => trkN('Spa'), laps: 5, rivals: 11, diff: 1, gp: -1,
    pre: [['Engineer', 'Bad news: the engine change puts you at the back of the grid. Twelfth.'], ['Cody', 'Spa is long. Plenty of room to come through.'], ['You', 'Then let us come through.']],
    goal: 'From last to the top five', medals: ['Win from last', 'A podium', 'The top five'], res: () => { const p = stPos(); return p === 1 ? 3 : p <= 3 ? 2 : p <= 5 ? 1 : 0; },
    win: [['Engineer', 'From twelfth! That was something.'], ['Julian', 'Not bad. For a rookie.']], lose: [['Engineer', 'It was always going to be hard from the back. We go again.']] },
  { id: 'st8', n: 'The decider', t: () => trkN('Suzuka'), laps: 6, rivals: 11, diff: 2, gp: 2,
    pre: [['Ryan', 'Last race. You, me and Julian: whoever finishes ahead takes the title.'], ['Julian', 'The rookie made it to the final round. I will admit I did not see that coming.'], ['Tia', 'Whatever happens, we started this together. Now go and finish it.']],
    goal: 'Finish ahead of Ryan and Julian', medals: ['Win the race (and the title)', 'A podium, ahead of both', 'Ahead of Ryan and Julian'], res: () => !(stAhead('You', 'Ryan') && stAhead('You', 'Julian')) ? 0 : stPos() === 1 ? 3 : stPos() <= 3 ? 2 : 1,
    win: [['Tia', 'CHAMPION! The rookie is the champion!'], ['Ryan', 'Next year. Next year it is mine.'], ['Julian', 'Congratulations. I mean it.'], ['Cody', 'Dinner is on the champion!']], lose: [['Ryan', 'So close. There is always next season.'], ['Tia', 'What a year, though. From rookies to this.']] },
];
const storyOpen = def => (opts.storyOpen ?? 0) === 1 || def.ch === 0 || ((stats.medals || {})[STORY[def.ch - 1].id] || 0) > 0;
STORY.forEach((s, k) => CHALS.push({ id: s.id, sec: 'Story', ch: k, n: `${k + 1}. ${s.n}`, ic: '📖', story: s,
  desc: () => storyOpen(CHALS.find(c => c.id === s.id)) ? `Chapter ${k + 1}: ${TRACKS[s.t()].name}${s.wx === 1 ? ' in the rain' : s.wx === 2 ? ' at night' : ''}, ${s.laps} laps. ${s.pre[0][0] === 'You' ? '' : s.pre[0][0] === 'Engineer' ? 'Your engineer' : s.pre[0][0]}: "${s.pre[0][1]}"` : `🔒 Chapter ${k + 1}: a medal in chapter ${k} opens it (or Options > Modes > Story: all chapters open).`,
  goal: () => s.goal, goalText: s.goal, medals: s.medals, gridPos: s.gp,
  opts: () => ({ ...CHAL_RACE, track: s.t(), wx: s.wx || 0, rivals: s.rivals, diff: storyDiff(s.diff), laps: s.laps }),
  finish: () => { const m = car.out ? 0 : s.res(); return { medal: m, text: car.out ? 'Out of the race.' : `P${stPos()} of ${cars.length}. ${m ? s.goal + ': done.' : s.goal + ': not this time.'}` }; } }));
function storyStart(def) { // (startChal for a story chapter: locked, the card first, or straight in)
  if (!storyOpen(def)) { flash = '🔒 A medal in the chapter before opens this one'; flashT = 120; beep(220, .1); return true; }
  if ((opts.storyCards ?? 1) && !(story && story.go)) { if (mode !== 'menu') quitToMenu(); setTab('modes'); story = { def, lines: def.story.pre }; return true; }
  story = null; return false;
}
function drawStoryLines(lines, x, y, w) { // (who says what: their helmet, their name, the line)
  let yy = y;
  for (const [who, t] of lines) {
    if (who === 'Engineer') txt('🎧', x + 20, yy + 26, F(24), '#fff', 'center'); else drawHelmOf(who, x + 20, yy + 18, 16);
    txt(who === 'You' ? (opts.pname || 'You') : who, x + 48, yy + 12, F(12, true), who === 'You' ? ACC : INFO);
    yy = Math.max(wrap(t, x + 48, yy + 30, w - 60, 18, F(14), '#e6e9ee'), yy + 40) + 6;
  }
  return yy;
}
function drawStory() {
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(0, 0, VW, VH); hit(0, 0, VW, VH, () => {});
  const s = story.def.story, w = Math.min(640, VW - 32), x = VW / 2 - w / 2, h = 150 + story.lines.length * 64, y = VH / 2 - h / 2;
  panel(x, y, w, h, 18);
  txt(`📖  CHAPTER ${story.def.ch + 1} · ${s.n.toUpperCase()}`, x + 24, y + 36, F(16, true), ACC);
  txt(`${TRACKS[s.t()].name} · ${s.laps} laps · the goal: ${s.goal.toLowerCase()}`, x + 24, y + 58, F(12), DIM);
  drawStoryLines(story.lines, x + 24, y + 76, w - 48);
  button('🏁  Race (Enter)', x + w - 200, y + h - 54, 176, 38, storyGo, true); button('Back (Esc)', x + 24, y + h - 54, 130, 38, () => story = null);
}
function storyGo() { const d = story.def; story = { go: true }; startChal(d); story = null; }
function storyKey(e) { if (e.key === 'Escape') story = null; else if (e.key === 'Enter' || e.key === ' ') storyGo(); }
defOpts('opts', 'Modes', 'Story', [
  { id: 'storyCards', label: 'The story', vals: HIDESHOW, def: 1, desc: 'The story cards before each chapter and after it (who says what). Hidden: straight into the race.' },
  { id: 'storyOpen', label: 'Chapters', vals: ['Unlock as you go', 'All open'], def: 0, desc: 'A medal in a chapter opens the next; or every chapter open now.' },
  { id: 'storyDiff', label: 'The other drivers', vals: ['Easier than written', 'As written', 'Harder than written'], def: 1, desc: 'Each chapter has its own AI level (the first one easy, the last one hard): one level easier, or one harder.' },
]);
defOpts('opts', 'Modes', 'Rallycross', [
  { id: 'rxFormat', label: 'Format', vals: ['Heats and a final', 'Full event'], def: 1, desc: 'Heats and a final: twelve cars in every race, points from each, the final double. Full event: fifteen drivers; qualifying heats of five (all timed against each other), semi-finals of six, a final of six.' },
  { id: 'rxQ', label: 'Qualifying heats', vals: ['Two (Q1, Q2)', 'Four (Q1-Q4)'], def: 1, en: () => (opts.rxFormat ?? 1) === 1, desc: 'The full event\'s qualifying rounds before the semi-finals.' },
  { id: 'rxHeats', label: 'Heats', vals: ['One', 'Two'], def: 1, en: () => (opts.rxFormat ?? 1) === 0, desc: 'Heats before the final (each scores points; the final scores double, from a grid in points order).' },
  { id: 'rxVenue', label: 'Venue', vals: ['A rallycross circuit', 'Any circuit, dressed for it', 'The one on the Race tab'], def: 0, desc: 'One of the rallycross circuits (dirt, a joker loop, jumps); a made-up circuit with stretches of dirt and a joker lane; or the track picked on the Race tab.' },
  { id: 'rxLaps', label: 'Race length', vals: ['Short (heats 4 laps)', 'Medium (6)', 'Long (8)'], def: 0, desc: 'The heats\' laps; a semi-final is one more, the final two more.' },
  { id: 'rxCar', label: 'Cars', vals: ['RX Supercars', 'RX Lites', 'The GT3s'], def: 0, desc: 'Supercars: four-wheel drive, a huge launch (launch control: a wider sweet spot), short gearing, anti-lag bangs and flames. Lites: slower and softer. Or everyone in their usual GT3.' },
  { id: 'rxDirt', label: 'The dirt', vals: ['Grippy', 'Loose', 'Very loose'], def: 1, desc: 'How much grip there is on the dirt (for everyone).' },
  { id: 'rxEvo', label: 'The dirt changes', vals: OFFON, def: 1, desc: 'Over a meeting, every lap cleans up a line through the dirt (more grip on it, less off it), the ruts dig in (they tug at the wheel), and gravel is dragged out onto the tarmac after the dirt.' },
  { id: 'rxJumps', label: 'Jumps', vals: ['Flat', 'Small', 'Big'], def: 1, desc: 'The rallycross circuits\' jumps: in the air there\'s no steering; a big landing costs grip for a moment.' },
  { id: 'rxJumpDmg', label: 'Hard landings', vals: ['No damage', 'Can damage'], def: 1, desc: 'A very big jump, landed hard, does a little damage (with damage on).' },
  { id: 'rxJoker', label: 'Joker lap', vals: OFFON, def: 1, desc: 'Once a race every car must take the joker (the loop round the island; elsewhere a marked lane, 120 km/h at most), or 10 seconds are added.' },
  { id: 'rxCalls', label: 'Joker calls', vals: OFFON, def: 1, desc: 'Your engineer on the radio: when to take the joker (in clear air, to jump a car you\'re stuck behind), and who has taken theirs.' },
  { id: 'rxJS', label: 'Jump starts', vals: ['Held back a second', '+3 seconds', 'A second joker'], def: 1, desc: 'Moving before the lights go out: just held back (as in other races), three seconds added, or an extra joker lap to take. The AI drivers jump the start now and then too.' },
  { id: 'rxDust', label: 'Dust', vals: ['Off', 'On', 'Thick'], def: 1, desc: 'Dust clouds off the dirt hang in the air and hide the cars behind (the AI back off in them). In the wet it\'s mud: spray, and dirty cars.' },
  { id: 'rxSnow', label: 'Snow', vals: ['Never', 'Sometimes', 'Always'], def: 1, desc: 'Snow at the rallycross (only here): white ground, falling flakes, less grip. The RX championship\'s winter round is always in the snow (unless Never).' },
  { id: 'rxStuds', label: 'Studded tyres', vals: OFFON, def: 1, desc: 'In the snow, everyone on studded tyres: much more grip than without (still less than in the dry).' },
  { id: 'rxRain', label: 'Rain', vals: ['Never', 'Sometimes', 'Often'], def: 1, desc: 'A wet meeting now and then (not with snow): the dirt turns to mud.' },
  { id: 'hbrake', label: 'Handbrake', vals: ['Off', 'Rallycross', 'Every race'], def: 1, desc: 'Shift (or X on a gamepad, or the HB button on a touch screen): locks the rear wheels, so the back swings round a hairpin.' },
]);

function pstartTick(s) { // (practice starts: the numbers, once you're up to speed)
  if (!car || step <= GO) return null;
  if (car.jumped) return { medal: 0, text: 'Jump start! Wait for the lights to go out.' };
  if (!s.q && car.launch) s.q = car.launch.q; // (the launch, as it was: a stall becomes a bog once it's going again)
  if (s.t100 == null && Math.abs(car.f) * 22 >= 100) s.t100 = (step - GO) / 60;
  if (step - GO < 60 * 2.5 || (s.t100 == null && step - GO < 60 * 6)) return null;
  const q = s.q || 'none', r = car.react, L = { perfect: '🚀 a perfect launch', good: '👍 a good launch', spin: '💨 wheelspin', bog: '🐌 bogged down', stall: '⚠ a stall', none: 'an ordinary launch (no clutch)' }[q];
  const t = s.t100, pb = stats.pstart; if (t != null && (pb == null || t < pb)) { stats.pstart = t; saveStats(); }
  const medal = q === 'perfect' && r < .25 ? 3 : (q === 'perfect' || q === 'good') && r < .35 ? 2 : q !== 'stall' && r != null && r < .6 ? 1 : 0;
  return { medal, text: `Reaction ${r != null ? r.toFixed(2) + 's' : '—'} · ${L} · lights to 100 km/h: ${t != null ? t.toFixed(2) + 's' : '—'}${pb != null ? ` (your best ${Math.min(pb, t ?? pb).toFixed(2)}s)` : ''}` };
}
// ---- The arenas (MODES: drift, the gymkhana): an open square of tarmac in town with a wall all round. Built like a track
// (a loop round its edge that nobody races on, the middle paved right across), with its own markings: parking bays round
// the edge, and the mode's own. No laps, no pit stops (the row of lock-ups by the bottom road is the pit lane, unused):
// the mode keeps the score. Not on the TRACKS tab, never in a championship.
const ARENA_WP = [[300, 1450], [1100, 1450], [1900, 1450], [2250, 1350], [2350, 850], [2250, 350], [1900, 250], [1100, 250], [300, 250], [-50, 350], [-150, 850], [-50, 1350]];
const ARENA_PAL = { asph: '#4b4b51', run: '#7a7a7f', runSp: '#727277', grav: '#cbb27f', out: '#2b2b31', outSp: '#323238', wall: '#e6e6e6' };
const ARENAS = {
  drift: { name: 'The Drift Pad', arena: 'drift', scenery: 'city', street: 'all', runoff: 40, paved: true, start: 24, wp: ARENA_WP, pal: ARENA_PAL, names: ['Asphalt', 'Kerb', 'Pavement', 'Gravel'] },
  gym: { name: 'The Car Park', arena: 'gym', scenery: 'city', street: 'all', runoff: 40, paved: true, start: 24, wp: ARENA_WP, pal: ARENA_PAL, names: ['Asphalt', 'Kerb', 'Pavement', 'Gravel'] },
};
const arenaAt = (x, y) => { const [sx, sy] = T.shift; return [x + sx, y + sy]; }; // (a point given in the arena's own coordinates, as its waypoints are)
function arenaPaint(v) { // (loadTrack) the markings, on the track's picture
  const ln = (a, b, c, d) => { const [x0, y0] = arenaAt(a, b), [x1, y1] = arenaAt(c, d); v.beginPath(); v.moveTo(x0, y0); v.lineTo(x1, y1); v.stroke(); };
  v.save(); v.lineCap = 'butt'; v.strokeStyle = 'rgba(238,238,232,.5)'; v.lineWidth = 2.5;
  for (const [ya, yb] of [[330, 388], [1312, 1370]]) { ln(320, ya === 330 ? ya : yb, 1880, ya === 330 ? ya : yb); for (let x = 320; x <= 1880; x += 30) ln(x, ya, x, yb); } // (parking bays along the top and the bottom)
  v.fillStyle = 'rgba(238,238,232,.42)';
  for (const [x, y, a] of [[700, 470, 0], [1500, 470, 0], [700, 1230, Math.PI], [1500, 1230, Math.PI]]) { // (arrows down the aisles)
    const [px, py] = arenaAt(x, y); v.save(); v.translate(px, py); v.rotate(a); v.beginPath(); v.moveTo(30, 0); v.lineTo(6, -16); v.lineTo(6, -6); v.lineTo(-30, -6); v.lineTo(-30, 6); v.lineTo(6, 6); v.lineTo(6, 16); v.closePath(); v.fill(); v.restore();
  }
  T.rings = null;
  if (T.arena === 'drift') { // two big painted circles: drift round them for double points
    T.rings = [[450, 850, 210], [1750, 850, 210]].map(([x, y, r]) => [...arenaAt(x, y), r]);
    for (const [x, y, r] of T.rings) {
      v.setLineDash([26, 18]); v.lineWidth = 6; v.strokeStyle = 'rgba(255,206,58,.78)'; v.beginPath(); v.arc(x, y, r, 0, 7); v.stroke(); v.setLineDash([]);
      v.lineWidth = 2; v.strokeStyle = 'rgba(255,206,58,.35)'; for (const d of [-70, 70]) { v.beginPath(); v.arc(x, y, r + d, 0, 7); v.stroke(); }
      v.fillStyle = 'rgba(255,206,58,.3)'; v.font = 'bold 72px system-ui, sans-serif'; v.textAlign = 'center'; v.textBaseline = 'middle'; v.fillText('×2', x, y);
    }
    const [bx, by] = arenaAt(1100, 1180); v.strokeStyle = 'rgba(238,238,232,.6)'; v.lineWidth = 3; v.strokeRect(bx - 30, by - 18, 60, 36); // (the start box)
  }
  v.restore();
}
// ---- Drift (MODES): the drift pad on your own, against the clock. Points while the car is sideways: the bigger the
// angle and the faster, the more. Hold a slide (or link one into the next) and the combo builds, x1 up to x5, banked when
// the drift ends; touch a wall or spin, and that drift's points are lost. Round the painted circles: double. (Options >
// Modes > Drift: how long a run is, how loose the tyres are.)
const DRIFT_T = () => [60, 90, 120, 180][opts.driftTime ?? 1];
const driftOn = () => !!(chal && chal.def.drift);
const driftK = (c, thr) => c === car && driftOn() ? Math.min(1, [.75, .5, .36][opts.driftGrip ?? 1] * (thr > .3 ? 1 : 1.5)) : 1; // (physics: on the throttle, the rear lets go)
function driftAngle(c) { const sp = Math.hypot(c.vx, c.vy); return sp < 1 ? 0 : Math.abs(wrapA(Math.atan2(c.vy, c.vx) - c.a)) * 180 / Math.PI; } // (degrees between where the car points and where it's going)
function driftSetup(s) {
  const [x, y] = arenaAt(1100, 1180); Object.assign(car, { x, y, a: 0, vx: 0, vy: 0, f: 0 }); car.idx = nearestIdx(x, y); cam = { x, y };
  Object.assign(s, { score: 0, cur: 0, mult: 1, side: 0, gap: 0, chainT: 0, hits: 0, n: 0, big: 0, deg: 0, zone: 1 });
}
function driftTick(s) {
  if (!car || step <= GO) return null;
  const left = DRIFT_T() - (step - GO) / 60, deg = driftAngle(car), sp = Math.hypot(car.vx, car.vy);
  s.deg = deg; s.left = left;
  const lose = why => { if (s.cur * s.mult >= 20) { flash = `${why}: −${Math.round(s.cur * s.mult).toLocaleString('en-GB')}`; flashT = 80; beep(160, .15, 'sawtooth', .05); } s.cur = 0; s.mult = 1; s.side = 0; s.gap = 0; };
  if (hits > s.hits) { s.hits = hits; lose('💥 Drift lost'); } // (the wall: that drift's points gone)
  const va = Math.atan2(car.vy, car.vx), side = Math.sign(wrapA(car.a - va)); // (which way the nose points, off the way it's going)
  s.dva = (s.dva || 0) * .8 + (s.va == null ? 0 : wrapA(va - s.va)) * .2; s.va = va; // (which way the car's path is curving)
  const spun = deg > 110 && sp > 1.5, on = !spun && sp > 2.4 && deg > 12 && car.f > 0 && side === Math.sign(s.dva) && Math.abs(s.dva) > .003; // (a drift: the nose into the turn; nose out is just a slide)
  if (spun && s.cur > 0) lose('🌀 Spun');
  if (on) {
    s.zone = (T.rings || []).some(([x, y, r]) => Math.abs(Math.hypot(car.x - x, car.y - y) - r) < 70) ? 2 : 1;
    const k = clamp((deg - 10) / 25, 0, 1.6) * clamp((sp - 2.5) / 3, 0, 2); // (the angle: 35° is a full point, 50° the most; the speed: 120 km/h a full point, 190 twice that)
    if (side !== s.side) { s.prevOk = !!s.side && s.segMax >= 22 && s.segT >= 24; s.side = side; s.segMax = s.segT = 0; s.linked = false; } // (a slide the other way: was the last one a real drift?)
    s.segT++; s.segMax = Math.max(s.segMax, deg);
    if (s.prevOk && !s.linked && deg >= 22 && s.cur > 0 && s.mult < 5) { s.linked = true; s.mult++; beep(520 + 110 * s.mult, .07, 'triangle', .04); } // (flicked from one big slide into another without straightening up: linked, the combo climbs)
    s.cur += 10 * k * s.zone; s.gap = 0;
    if (++s.chainT >= 480) driftBank(s, true); // (eight seconds of it: banked, and a fresh combo from here)
  } else if (s.cur > 0 && ++s.gap > 30) driftBank(s); // (half a second straight: that drift's done)
  if (left <= 0) { if (s.cur > 0) driftBank(s); return driftResult(s); }
  return null;
}
function driftBank(s, long) {
  const pts = Math.round(s.cur * s.mult); s.score += pts; s.n++; s.big = Math.max(s.big, pts);
  if (pts >= 50) { flash = `💨 +${pts.toLocaleString('en-GB')}${s.mult > 1 ? `  (×${s.mult})` : ''}${long ? '  · banked, keep going!' : ''}`; flashT = 80; beep(620 + 90 * s.mult, .1, 'triangle', .05); }
  s.cur = 0; s.mult = 1; s.side = 0; s.gap = 0; s.chainT = 0;
}
const DRIFT_MEDAL = [100000, 40000, 10000]; // (points a minute of the run: gold, silver, bronze)
function driftResult(s) {
  const L = DRIFT_T(), sc = s.score, all = stats.drift || (stats.drift = {}), best = all[L] || 0, [G, S, B] = DRIFT_MEDAL.map(k => k * L / 60);
  if (sc > best) { all[L] = sc; saveStats(); }
  const n = v => Math.round(v).toLocaleString('en-GB');
  return { medal: sc >= G ? 3 : sc >= S ? 2 : sc >= B ? 1 : 0, text: `${n(sc)} points in ${L}s: ${s.n} drift${s.n === 1 ? '' : 's'}, the biggest ${n(s.big)}. ${sc > best && best ? 'A new best!' : best ? `Your best: ${n(best)}.` : ''} Gold ${n(G)}, silver ${n(S)}, bronze ${n(B)}.` };
}
function drawDriftHud(s) { // (top left, in place of the lap times)
  const x = 12, y = 12, w = 240, h = 128, left = Math.max(0, s.left ?? DRIFT_T());
  panel(x, y, w, h, 12);
  txt('💨 DRIFT', x + 14, y + 22, F(11, true), INFO);
  txt(`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, x + w - 14, y + 22, F(15, true), left < 10 ? BAD : '#fff', 'right');
  txt(Math.round(s.score || 0).toLocaleString('en-GB'), x + 14, y + 60, F(30, true), '#fff');
  if (s.cur > 0) { txt(`+${Math.round(s.cur).toLocaleString('en-GB')}  ×${s.mult}${s.zone > 1 ? '  ZONE' : ''}`, x + 14, y + 86, F(15, true), s.zone > 1 ? '#ffce3a' : ACC); if (s.mult < 5) txt(`flick it the other way: ×${s.mult + 1}`, x + 14, y + 104, F(10.5), DIM); }
  const b = (stats.drift || {})[DRIFT_T()]; txt(b ? `Best ${Math.round(b).toLocaleString('en-GB')}` : 'No best yet', x + 14, y + h - 12, F(11), DIM);
  if (opts.driftMeter ?? 1) { // the angle: how sideways you are
    const deg = Math.min(90, s.deg || 0), cx = x + w - 50, cy = y + h - 16, R = 32;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = deg > 12 ? (deg > 50 ? '#ff7a4a' : ACC) : '#6b7280'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, Math.PI + Math.PI * deg / 90); ctx.stroke();
    txt(`${Math.round(deg)}°`, cx, cy - 3, F(14, true), '#fff', 'center');
  }
  return h;
}
const ARENA_OPTS = { ...CHAL_RACE, mode: 1, track: 0, wx: 0, rivals: 0, diff: 1, laps: 1, wear: 0, damage: 0, pdmg: 0, trackLim: 0, tc: 0, autoBrake: 0, steerAssist: 0, ttLearn: 0, ghOwn: 0, ghFriends: 0 };
CHALS.push({ id: 'drift', sec: 'Modes', n: 'Drift', ic: '💨', arena: 'drift', drift: true, hud: drawDriftHud,
  desc: 'A car park in town all to yourself, and the clock running. Points while the car is sideways: the bigger the angle and the faster, the more. Flick from one big slide straight into one the other way and the combo climbs (×2 up to ×5), banked when the drift ends; touch a wall or spin, and that drift is lost. Round the painted circles: double points.',
  goal: s => `${Math.round(s.score || 0).toLocaleString('en-GB')} points · ${Math.max(0, Math.ceil(s.left ?? DRIFT_T()))}s left`, goalText: 'Score as many drift points as you can', medals: ['A gold score', 'A silver score', 'A bronze score'],
  tips: 'Turn in, then plant the throttle: the rear steps out. Catch it with a little opposite lock, and balance the angle on the throttle. Traction control is off for this.',
  opts: () => ({ ...ARENA_OPTS }), setup: driftSetup, tick: driftTick });
defOpts('opts', 'Modes', 'Drift', [
  { id: 'driftTime', label: 'Run length', vals: ['1 minute', '90 seconds', '2 minutes', '3 minutes'], def: 1, desc: 'How long a drift run lasts (the medal scores go with it).' },
  { id: 'driftGrip', label: 'Tyres', vals: ['Grippy', 'Loose', 'Very loose'], def: 1, desc: 'How easily the rear lets go on the throttle. Loose: drift tyres. Very loose: huge angles, and easy to spin. Grippy: like racing.' },
  { id: 'driftMeter', label: 'Angle meter', vals: HIDESHOW, def: 1, desc: 'The gauge in the drift panel: how sideways you are.' },
]);
// ---- The gymkhana (MODES): a cone course in the car park, against the clock. It snakes up the car park: through the
// gates (two cones) in order, round the slalom cones on the side the arrows say, a full circle round each drum, and stop
// in the box at the end. A cone knocked over: seconds added (Options > Modes > Gymkhana); a gate or a drum missed: 10s,
// a slalom cone 5s. The course comes from a seed: the same one, a new one every day, or a new one every go.
const GYM_ROWS = [[[520, 920, 1320, 1720], 1150], [[1720, 1320, 920, 520], 830], [[520, 920, 1320, 1720], 520]];
const gymSeed = () => { const k = opts.gymCourse ?? 1; return k === 0 ? 1 : k === 1 ? new Date().getFullYear() * 1000 + todayDoy() : 1 + (Math.random() * 99999 | 0); };
const segX = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; }; // (do two line segments cross?)
function gymCourse(seed) { // the course: the start, the elements in order (the finish box last), the cones
  const R = rng(seed * 7919 + 13), rr = (a, b) => a + R() * (b - a), cones = [], els = [];
  const cone = (x, y, big) => (cones.push({ x, y, x0: x, y0: y, big: !!big, vx: 0, vy: 0, rot: rr(0, 6), spin: 0, down: false, hit: false }), cones.length - 1);
  const an = []; // (the anchors: three rows across the car park, a corner between each)
  GYM_ROWS.forEach(([xs, y], k) => {
    xs.forEach((x, i) => an.push({ p: arenaAt(x + rr(-60, 60), y + rr(-50, 50)), row: k, i }));
    if (k < 2) an.push({ p: arenaAt(k ? 170 : 2030, (y + GYM_ROWS[k + 1][1]) / 2 + rr(-30, 30)), corner: true });
  });
  const sl = GYM_ROWS.map(() => 1 + (R() * 3 | 0)), py = GYM_ROWS.map((_, k) => { const v = R() * 4 | 0; return R() < .6 && v !== sl[k] ? v : -1; }); // (one slalom a row, not first; a drum, maybe)
  const st = arenaAt(150, 1150), fin = arenaAt(2050, 520);
  let prev = st;
  an.forEach((q, n) => {
    const [x, y] = q.p, nx = n + 1 < an.length ? an[n + 1].p : fin, a = Math.atan2(nx[1] - prev[1], nx[0] - prev[0]), px = -Math.sin(a), pyy = Math.cos(a);
    const kind = q.corner ? (R() < .6 ? 'pyl' : 'gate') : sl[q.row] === q.i ? 'sl' : py[q.row] === q.i ? 'pyl' : 'gate';
    if (kind === 'gate') { const w = rr(72, 98), A = [x + px * w / 2, y + pyy * w / 2], B = [x - px * w / 2, y - pyy * w / 2]; els.push({ t: 'gate', x, y, a, seg: [A, B], c: [cone(...A), cone(...B)] }); } // (seg: the line to cross)
    else if (kind === 'pyl') els.push({ t: 'pyl', x, y, a, c: cone(x, y, true), sw: 0 });
    else { let s = R() < .5 ? 1 : -1; const ra = Math.round(a / Math.PI) * Math.PI, dx = Math.cos(ra), dy = Math.sin(ra); // (the slalom: along the row, four cones; pass each on its side: across a line out from it)
      for (let k = -1.5; k <= 1.5; k++, s = -s) { const cx = x + dx * k * 170, cy = y + dy * k * 170; els.push({ t: 'sl', x: cx, y: cy, a: ra, s, seg: [[cx, cy], [cx - dy * s * 130, cy + dx * s * 130]], c: cone(cx, cy) }); } }
    prev = q.p;
  });
  els.push({ t: 'fin', x: fin[0], y: fin[1], a: Math.atan2(fin[1] - prev[1], fin[0] - prev[0]), L: 96, w: 60 });
  let len = 0, p0 = st; for (const e of els) { len += Math.hypot(e.x - p0[0], e.y - p0[1]) + (e.t === 'pyl' ? 470 : 0); p0 = [e.x, e.y]; } // (roughly how far it is, round the drums too)
  return { seed, st, sa: Math.atan2(els[0].y - st[1], els[0].x - st[0]), els, cones, len, ref: len / 4.4 / 60 + 1.6 * els.filter(e => e.t === 'pyl').length + 2.5 };
}
function gymSetup(s) {
  const seed = gymSeed(), C = gymCourse(seed);
  Object.assign(car, { x: C.st[0], y: C.st[1], a: C.sa, vx: 0, vy: 0, f: 0 }); car.idx = nearestIdx(car.x, car.y); cam = { x: car.x, y: car.y };
  Object.assign(s, { seed, course: C, k: 0, pen: 0, cones: 0, missed: 0, t: 0, px: null, py: null });
}
const gymKey = s => (opts.gymCourse ?? 1) === 0 ? 'fixed' : (opts.gymCourse ?? 1) === 1 ? 'day' + s.seed : null; // (a best time for the fixed course, and today's)
const GYM_MISS = { gate: 10, pyl: 10, sl: 5 }, GYM_N = { gate: 'gate', pyl: 'drum', sl: 'slalom cone' };
function gymMiss(s, e) { if (e.done || e.miss) return; e.miss = true; s.missed++; s.pen += GYM_MISS[e.t]; flash = `✖ Missed a ${GYM_N[e.t]}: +${GYM_MISS[e.t]}s`; flashT = 90; beep(200, .2, 'sawtooth', .05); }
function gymTick(s) {
  const C = s.course; if (!car || !C) return null;
  s.t = (step - GO) / 60;
  const ca = Math.cos(car.a), sa = Math.sin(car.a), sp = Math.hypot(car.vx, car.vy);
  for (const q of C.cones) { // knocked over (or pushed along): the car's in the way
    const dx = q.x - car.x, dy = q.y - car.y, r = q.big ? 11 : 6;
    if (dx * dx + dy * dy < 1600 && Math.abs(dx * ca + dy * sa) < 20 + r && Math.abs(-dx * sa + dy * ca) < 10 + r && sp > .3) {
      const m = q.big ? .5 : 1.25; q.vx = car.vx * m + rnd(-.6, .6); q.vy = car.vy * m + rnd(-.6, .6); q.spin = rnd(-.35, .35); car.vx *= q.big ? .9 : .97; car.vy *= q.big ? .9 : .97;
      if (!q.hit) { q.hit = true; q.down = !q.big; s.cones++; s.pen += [1, 2, 5][opts.gymCone ?? 1]; flash = `🔶 Cone! +${[1, 2, 5][opts.gymCone ?? 1]}s`; flashT = 60; beep(330, .08, 'square', .05); }
    }
    if (q.vx || q.vy) { q.x += q.vx; q.y += q.vy; q.vx *= .92; q.vy *= .92; q.rot += q.spin; q.spin *= .92; if (Math.abs(q.vx) + Math.abs(q.vy) < .02) q.vx = q.vy = 0; }
  }
  const px = s.px ?? car.x, py = s.py ?? car.y; s.px = car.x; s.py = car.y;
  for (let j = s.k; j < Math.min(C.els.length, s.k + 5); j++) { // through the next one, or a later one (the ones skipped: missed)
    const e = C.els[j]; if (e.t !== 'gate' && e.t !== 'sl') continue;
    const [[ax, ay], [bx, by]] = e.seg;
    if (segX(px, py, car.x, car.y, ax, ay, bx, by) && car.vx * Math.cos(e.a) + car.vy * Math.sin(e.a) > 0) {
      for (let m = s.k; m < j; m++) gymMiss(s, C.els[m]);
      e.done = true; s.k = j + 1; beep(e.t === 'sl' ? 740 : 880, .06, 'triangle', .04); break;
    }
  }
  const e = C.els[s.k];
  if (e && e.t === 'pyl') { // the drum: all the way round it
    const q = C.cones[e.c], d = Math.hypot(car.x - q.x, car.y - q.y), an = Math.atan2(car.y - q.y, car.x - q.x);
    if (d < 260) { if (e.la != null) e.sw += wrapA(an - e.la); e.la = an; } else { e.la = null; e.sw = 0; }
    if (Math.abs(e.sw) >= 2 * Math.PI - .12) { e.done = true; s.k++; beep(990, .08, 'triangle', .05); }
  }
  const f = C.els[C.els.length - 1], dx = car.x - f.x, dy = car.y - f.y, fw = dx * Math.cos(f.a) + dy * Math.sin(f.a), lt = -dx * Math.sin(f.a) + dy * Math.cos(f.a);
  if (Math.abs(fw) < f.L / 2 - 10 && Math.abs(lt) < f.w / 2 - 6 && sp < .35) { // stopped in the box: done
    for (let m = s.k; m < C.els.length - 1; m++) gymMiss(s, C.els[m]);
    return gymResult(s);
  }
  return null;
}
function gymResult(s) {
  const C = s.course, tot = s.t + s.pen, key = gymKey(s), all = stats.gym || (stats.gym = {}), best = key ? all[key] : null;
  if (key && (best == null || tot < best)) { for (const k of Object.keys(all)) if (k.startsWith('day') && k !== key) delete all[k]; all[key] = +tot.toFixed(2); saveStats(); } // (only today's daily best is kept)
  const G = C.ref, S = C.ref * 1.3, B = C.ref * 1.75; // (gold: a clean, quick run; about the pace of a test driver that knows the course)
  return { medal: tot <= G ? 3 : tot <= S ? 2 : tot <= B ? 1 : 0, times: [G, S, B],
    text: `${tot.toFixed(2)}s (${s.t.toFixed(2)}s${s.pen ? ` + ${s.pen}s: ${s.cones} cone${s.cones === 1 ? '' : 's'}${s.missed ? `, ${s.missed} missed` : ''}` : ', clean'}). Gold under ${G.toFixed(1)}s, silver ${S.toFixed(1)}s, bronze ${B.toFixed(1)}s.${best != null && tot < best ? ' A new best!' : best != null ? ` Your best: ${best.toFixed(2)}s.` : ''}` };
}
const gymNext = s => { const C = s.course, e = C && C.els[s.k]; return !e ? null : e.t === 'fin' ? 'Stop in the box' : e.t === 'gate' ? 'Through the gate' : e.t === 'pyl' ? 'Round the drum' : `Slalom: pass it on the ${e.s > 0 ? 'right' : 'left'}`; };
function drawGymHud(s) {
  const C = s.course, x = 12, y = 12, w = 240, h = 116, n = C ? C.els.length : 0, key = gymKey(s), best = key && stats.gym ? stats.gym[key] : null;
  panel(x, y, w, h, 12);
  txt(`🔶 GYMKHANA · ${(opts.gymCourse ?? 1) === 0 ? 'the course' : (opts.gymCourse ?? 1) === 1 ? "today's course" : 'course #' + s.seed}`, x + 14, y + 22, F(11, true), INFO);
  txt(`${Math.max(0, s.t || 0).toFixed(1)}s`, x + 14, y + 58, F(30, true), '#fff');
  if (s.pen) txt(`+${s.pen}s`, x + w - 14, y + 58, F(18, true), BAD, 'right');
  txt(`${gymNext(s) || ''}  (${Math.min(n, s.k + 1)}/${n})`, x + 14, y + 82, F(13, true), ACC);
  txt(`${s.cones || 0} cone${s.cones === 1 ? '' : 's'} hit${s.missed ? ` · ${s.missed} missed` : ''}${best != null ? ` · best ${best.toFixed(2)}s` : ''}`, x + 14, y + h - 14, F(11), DIM);
  return h;
}
function drawCone(q) { // (in the world) a traffic cone from above; knocked over, on its side; the drum, a big orange barrel
  ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
  if (q.big) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(2, 3, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#ff6a14'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; for (const r of [8, 4.5]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); } }
  else if (q.down) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-8, -2, 17, 6); ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-1, -2.6, 2.4, 5.2); ctx.fillStyle = '#c4520c'; ctx.fillRect(-8, -5.5, 2.5, 11); }
  else { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-4, -4, 10, 10); ctx.fillStyle = '#c4520c'; ctx.fillRect(-6, -6, 12, 12); ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.stroke(); }
  ctx.restore();
}
function drawGym(s) { // (the world, under the cars) the boxes, the cones, which one's next and the way to it
  const C = s.course; if (!C) return;
  const box = (x, y, a, L, w, col, chk) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(-L / 2, -w / 2, L, w); if (chk) for (let k = 0; k < L / 8; k++) { ctx.fillStyle = k & 1 ? '#111' : '#eee'; ctx.fillRect(-L / 2 + k * 8, -w / 2 - 6, 8, 4); ctx.fillStyle = k & 1 ? '#eee' : '#111'; ctx.fillRect(-L / 2 + k * 8, w / 2 + 2, 8, 4); } ctx.restore(); };
  box(C.st[0], C.st[1], C.sa, 70, 44, 'rgba(240,240,236,.7)');
  const f = C.els[C.els.length - 1]; box(f.x, f.y, f.a, f.L, f.w, s.k === C.els.length - 1 ? ACC : 'rgba(240,240,236,.8)', true);
  ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a + Math.PI / 2); ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(240,240,236,.55)'; ctx.fillText('STOP', 0, 0); ctx.restore();
  const e = C.els[s.k], pulse = .5 + .5 * Math.sin(step * .15);
  if (e && e.t !== 'fin') { // the next one: a glowing ring (a slalom cone: the arrow round it)
    ctx.strokeStyle = `rgba(255,216,74,${.45 + .4 * pulse})`; ctx.lineWidth = 3;
    if (e.t === 'gate') { const [a, b] = e.c.map(i => C.cones[i]); for (const q of [a, b]) { ctx.beginPath(); ctx.arc(q.x0, q.y0, 13 + 3 * pulse, 0, 7); ctx.stroke(); } }
    else if (e.t === 'pyl') { const q = C.cones[e.c]; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.arc(q.x, q.y, 70, 0, 7); ctx.stroke(); ctx.setLineDash([]); if (e.sw) { ctx.strokeStyle = ACC; ctx.lineWidth = 6; const a0 = e.la - e.sw; ctx.beginPath(); ctx.arc(q.x, q.y, 70, Math.min(a0, e.la), Math.max(a0, e.la)); ctx.stroke(); } }
  }
  for (const [k, el] of C.els.entries()) if (el.t === 'sl' && !el.done && !el.miss && k >= s.k) { // (which side of each slalom cone)
    const px = -Math.sin(el.a) * el.s, py = Math.cos(el.a) * el.s, x = el.x + px * 34, y = el.y + py * 34;
    ctx.save(); ctx.translate(x, y); ctx.rotate(el.a); ctx.fillStyle = k === s.k ? `rgba(255,216,74,${.6 + .3 * pulse})` : 'rgba(240,240,236,.45)'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-5, -7); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  for (const q of C.cones) drawCone(q);
  if ((opts.gymGuide ?? 1) && e && car && !car.done) { // an arrow by the car, pointing to the next one
    const tx = e.t === 'sl' ? e.x - Math.sin(e.a) * e.s * 45 : e.x, ty = e.t === 'sl' ? e.y + Math.cos(e.a) * e.s * 45 : e.y, d = Math.hypot(tx - car.x, ty - car.y);
    if (d > 120) { const a = Math.atan2(ty - car.y, tx - car.x); ctx.save(); ctx.translate(car.x + Math.cos(a) * 46, car.y + Math.sin(a) * 46); ctx.rotate(a); ctx.fillStyle = 'rgba(255,216,74,.8)'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.restore(); }
  }
}
CHALS.push({ id: 'gym', sec: 'Modes', n: 'Gymkhana', ic: '🔶', arena: 'gym', hud: drawGymHud, world: drawGym,
  desc: 'A cone course in a car park, against the clock: through the gates in order, round the slalom cones on the side the arrows show, a full circle round each orange drum, and stop in the box at the end. Every cone you knock over adds seconds; a gate or a drum missed adds ten.',
  goal: s => `${(s.t || 0).toFixed(1)}s${s.pen ? ` +${s.pen}s` : ''} · ${gymNext(s) || ''}`, goalText: 'Round the course, clean and quick', medals: ['A gold time', 'A silver time', 'A bronze time'],
  tips: 'Slow in, fast out: the drums are tighter than they look, so brake before them and swing round close. The yellow arrow by the car points to the next one; stop dead in the box to stop the clock.',
  opts: () => ({ ...ARENA_OPTS, tc: opts.tc ?? 2 }), setup: gymSetup, tick: gymTick });
defOpts('opts', 'Modes', 'Gymkhana', [
  { id: 'gymCourse', label: 'Course', vals: ['The same one', 'A new one every day', 'A new one every go'], def: 1, desc: 'The cone course: always the same one (learn it, beat your time), a new one each day (the same for everyone playing that day), or a different one every try.' },
  { id: 'gymCone', label: 'Knocking a cone over', vals: ['+1 second', '+2 seconds', '+5 seconds'], def: 1, desc: 'Added to your time for each cone you hit.' },
  { id: 'gymGuide', label: 'Arrow to the next one', vals: OFFON, def: 1, desc: 'A yellow arrow by your car, pointing to the next gate, cone or drum.' },
]);
