// ---- The AI drivers' team radio, overheard as on the TV feed (Options > Commentary > AI radio): after a hit, a spin,
// being passed, worn-out tyres, a backmarker who won't move, an engine failure, a win...
const AIR = {
  hit: ['That was dangerous!', 'He just drove into me!', 'What is {b} doing?!', 'Did you see that? Unbelievable.', '{b} pushed me off!'],
  passedBy: ['{b} is too quick on the straights.', "I can't hold {b} off.", 'Where did {b} come from?'],
  pass: ['Yes! Got {b}!', 'Good move, that. On to the next one.'],
  revenge: ["That's for earlier, {b}!", 'Payback!'],
  tyres: ['My tyres are gone!', 'I have no grip at the rear.', 'These tyres are finished, guys.'],
  spin: ['Sorry guys, I lost it.', 'I spun. My fault.', 'The car just snapped on me!'],
  blue: ["Blue flags! Blue flags! He's not moving!", '{b} is holding me up! Blue flags!', 'Tell {b} to move over!'],
  blocked: ['{b} is weaving! That has to be a penalty.', 'He moved in the braking zone!'],
  win: ['Yes! Yes! Get in there!', 'What a race! Thank you, guys!', 'We did it! Thank you, team!'],
  podium: ["Podium! Great job, everyone.", "P{p}. I'll take that."],
  engine: ["I've lost power! No power!", "Something's broken. I'm stopping."],
  pressure: ['{b} is all over me.', "I can't shake {b} off."],
  mad: ["I'm going to get {b} back for that.", "Tell {b} I haven't forgotten."],
  tired: ["I'm getting tired out here.", 'My neck is killing me.', 'I need a drink, guys!'],
  botch: ['What happened there?!', 'That stop was a disaster, guys.', 'Come on! We lost so much time!'],
};
let aiRadioAt = -1e9;
function aiRadio(c, kind, v = {}, chance = 1, force = false) {
  const k = opts.aiRadio ?? 1;
  if (!k || !c || c === car || !c.cfg || !racing() || simulating || !AIR[kind] || Math.random() > chance || (!force && step - aiRadioAt < 60 * [20, 10, 5][opts.aiRadioN ?? 1])) return;
  aiRadioAt = step;
  const who = o => o === car ? opts.pname || `the number ${opts.num} car` : o && o.name || o, text = anyOf(AIR[kind]).replace(/\{(\w)\}/g, (m, key) => v[key] != null ? who(v[key]) : m);
  say(`📻 ${c.name}: "${text}"`, '#b8e0ff');
  if (k === 2) speak(text, 1.2, 'air');
}
function sayTest(who) { // a sample from Settings, so you can hear the voice you've picked
  if (!VOICE_OK || muted) return;
  speechSynthesis.cancel(); talkQ = [];
  if (who === 'radio') return sayNow({ text: 'Radio check. Loud and clear.', pri: 2, who: 'radio' });
  if (who === 'pa') return sayNow({ text: 'Ladies and gentlemen, welcome to Mini Racer!', pri: 2, who: 'pa' });
  sayNow({ text: "And it's lights out, and away we go!", pri: 3, who: 'main' });
  if (opts.voice === 2) talkQ.push({ text: 'What a start that was!', pri: 2, who: 'co', at: performance.now() + 2000 });
}const CALL = { // what the commentator says: one line picked at random; {a} {b} drivers, {p} a position, {t} {g} {n} numbers
  intro: ['Welcome to {t}.', 'Here we are at {t}.', 'Good day for it here at {t}.'],
  photo: ["It's a photo finish!", 'Too close to call! We need the photo!', 'Side by side across the line! A photo finish!'],
  deadHeat: ['A dead heat! They cannot be separated!', 'Unbelievable! Exactly the same time: a dead heat!'],
  pressure: ['The pressure is getting to {a}!', '{a} cracks under the pressure!', 'That is what pressure does. A mistake from {a}!'],
  train: ['A slipstream train! {n} cars nose to tail!', 'They are all in a line, working the slipstream!', 'Look at this: {n} cars in the slipstream, one behind the other!'],
  stubborn: ['{a} is not moving over for {b}!', 'Blue flags for {a}, but {a} is not having it!', '{a} is making life difficult for {b}!'],
  weave: ['{a} is weaving to keep {b} behind!', '{a} is not making it easy for {b}!', 'Some robust defending from {a}.'],
  greenStart: ['Green flag! And they are away!', 'Green, green, green! The race is on!', 'The pace car is in, and we have a green flag!'],
  start: ["And it's lights out, and away we go!", 'Lights out, and they are away!', "And we're racing!", 'Go, go, go! The race is on!'],
  lead: ['{a} takes the lead!', 'And {a} is through into the lead!', 'What a move! {a} goes past {b} for the lead!', 'New leader! {a} gets the better of {b}!'],
  youLead: ["You're into the lead!", 'Brilliant! You take the lead from {b}!', 'You lead the race!'],
  lostLead: ['{a} takes the lead from you!', "{a} is past you. You've lost the lead!"],
  pass: ['{a} gets by {b} for P{p}.', "{a} is past {b}. That's P{p}.", 'Nice move from {a} on {b}.', '{a} makes the pass on {b}.', 'And {a} is through on {b}.'],
  youPass: ["Great move! You're past {b}. P{p}.", "You're through on {b}. Up to P{p}.", 'Nice! You pass {b} for P{p}.'],
  passedYou: ['{a} gets past you. Down to P{p}.', "{a} is through. You're P{p} now.", '{a} makes the move on you.'],
  dive: ['{a} dives up the inside of {b}!', '{a} goes for the gap!', 'Here comes {a}, down the inside!'],
  lock: ['{a} locks up!', 'Big lock-up from {a}!'],
  wide: ['{a} runs wide.', 'A bit of a moment for {a}.'],
  spin: ['{a} spins!', 'Oh, {a} has spun!', "{a} is round! That'll cost some time."],
  crash: ['{a} has lost it!', 'Oh no, {a} is off!', 'Big moment for {a}!'],
  engine: ['Oh no! Engine failure for {a}!', "{a}'s engine has let go!", 'Smoke from {a}! That looks terminal.'],
  wreck: ["{a}'s car is wrecked! That's the end of the race.", 'Huge crash for {a}! Out of the race!'],
  youWreck: ['Your car is wrecked. Your race is over.', "That's it. You're out."],
  ouch: ['Ouch! Big hit into the wall.', 'That was a big one into the barrier!'],
  contact: ['Contact between {a} and {b}!', '{a} and {b} touch!', 'They banged wheels there, {a} and {b}!'],
  furious: ['{a} is furious with {b}!', "{a} won't forget that one, {b}!", '{a} is not happy with {b} after that!'],
  furiousYou: ['{a} is furious with you!', "{a} won't forget that. Watch your mirrors!", '{a} is not happy with you!'],
  revenge: ['{a} gets revenge on {b}!', 'Payback! {a} is past {b}!', '{a} settles the score with {b}!'],
  revengeYou: ['{a} gets revenge on you!', 'Payback from {a}!'],
  stillMad: ['{a} is still fuming about {b}.', '{a} has not forgotten {b}.'],
  stillMadYou: ['{a} is still angry with you.', '{a} is out for revenge on you.'],
  sc: ['Safety car! Safety car!', 'The safety car is out!', "We've got a safety car."],
  scIn: ['Safety car in this lap.', 'The safety car is coming in.'],
  green: ["Green flag! We're racing again!", 'And we are back to green!', 'Racing resumes!'],
  rain: ["And it's starting to rain!", 'Rain! This could shake things up.', 'Here comes the rain!'],
  dry: ['The rain has stopped.', "It's drying out now."],
  fastest: ['Fastest lap for {a}. {t}.', '{a} goes purple. {t}.'],
  youFastest: ['Fastest lap for you! {t}.'],
  toGo: ['{n} laps to go.', '{n} laps remaining.'],
  final: ['Final lap! {a} leads!', "It's the final lap, and {a} is in front!"],
  youFinal: ["Final lap! You're leading!", 'Last lap! Bring it home!'],
  win: ['{a} wins the race!', 'And {a} takes the chequered flag!', 'Victory for {a}!'],
  youWin: ['You win! What a drive!', 'Victory! You take the chequered flag!'],
  champion: ['{a} is the champion!', 'And {a} wins the championship!'],
  youChampion: ["You're the champion! Congratulations!"],
  pit: ['{a} comes into the pits.', 'In comes {a} for fresh tyres.', '{a} pits from P{p}.'],
  youPit: ['In you come. Fresh tyres!'],
  jump: ['Jump start! Too eager there.'],
  stall: ['{a} has stalled on the grid!', 'Oh no, {a} is stuck on the line!'], youStall: ['You have stalled!', 'Oh no, you are stuck on the line!'],
  gapLead: ['{a} leads by {g} seconds.', '{a} still in front, {g} seconds clear.'],
  youGapLead: ['You lead by {g} seconds.', 'Still in front, {g} seconds clear.'],
  battle: ['Great battle for P{p} between {a} and {b}.', '{b} is all over the back of {a}.', 'Keep an eye on {a} and {b}, fighting for P{p}.'],
  youChase: ["You're right behind {a}. Go for it!", "You're closing on {a}."],
  youHold: ['{b} is right behind you!', 'Watch your mirrors, {b} is close.'],
  youRun: ["You're running in P{p}.", 'P{p} for you at the moment.'],
  medical: ['The medical car is on its way to {a}.', "Here's the medical car, going to {a}.", 'The medical car is out. Fingers crossed.'],
  youOkay: ["You're out of the car and okay. Phew.", 'You climb out, unhurt.'],
  okay: ['Good news: {a} is out of the car and okay.', '{a} climbs out. Looks okay.', 'And {a} is walking away. Thank goodness.'],
  puncture: ['Puncture for {a}! The tyres are finished.', '{a} has a puncture! That will cost a lot of time.'],
  youPuncture: ['Puncture! Nurse it back to the pits.', 'You have a puncture! Get it back to the pits.'],
  elimOut: ['{a} is eliminated!', '{a} is out!', "That's the end of the road for {a}."],
  elimMany: ['{n} drivers are out!', 'And {n} more are eliminated!'],
  youElim: ["You're eliminated!", "That's it. You're out!"],
  youSafe: ['Phew! You made it through.', 'Just made it! You survive another lap.'],
  lastStanding: ['{a} is the last one standing!', '{a} survives them all!'],
  youLastStanding: ["You're the last one standing! Brilliant!", 'You survived them all!'],
  teamOrder: ['Team orders! {a} lets {b} through.', '{a} moves over for teammate {b}.', 'The team has made the call: {b} goes ahead of {a}.'],
  bwFlag: ['Black and white flag for {a}. One more and that is a penalty.', '{a} is on a final warning for track limits.'],
  penalty: ['{a} gets a {n} second penalty, for {w}.', 'The stewards give {a} a {n} second penalty. That is for {w}.'],
  penFirst: ['{a} takes the chequered flag first! But there is a {n} second penalty to come.', 'Across the line first is {a}, but with a {n} second penalty!'],
  penWin: ['After the penalties, {a} wins!', 'The penalty changes everything! {a} is the winner!'],
  redFlag: ['Red flag! Red flag! The race has been stopped.', 'That is a red flag. The race is stopped.'],
  restart: ['And we are ready to go again!', 'Here comes the restart!', 'The race resumes!'],
  fcy: ['Full course yellow!', "It's a full course yellow. Everybody slows down.", 'Full course yellow, while the marshals do their work.'],
  fcyEnd: ['The full course yellow is about to end.', 'Get ready, the green flag is coming.'],
  dropZone: ['{a} is in the drop zone.', '{a} needs to find a way past, or it is over.'],
  youDropZone: ["You're in the drop zone! Find a way past!", 'Danger! You need to pass someone this lap!'],
};
const WX_LINES = ['Sunshine and dry conditions.', 'It is wet out there.', 'Racing under the lights tonight.', 'A beautiful sunset for this one.',
                  'An early start, racing at dawn.', 'Thick fog today. Visibility is poor.'];
const line = (kind, v = {}) => { let s = CALL[kind][Math.random() * CALL[kind].length | 0]; for (const k in v) s = s.split(`{${k}}`).join(v[k]); if (v.at) s = s.replace(/\s*([.!?]*)$/, (m, p) => ` ${v.at}${p || '.'}`); return s; }; // (v.at: where, e.g. "into Druids")
const CO = { // the co-host's reactions (sometimes, straight after the commentator's call)
  pass: ['Nicely done.', 'Clean move, that.', "That's been coming for a few laps.", 'Great run out of the last corner.', 'Textbook.'],
  youPass: ['Lovely move!', "That's how you do it.", 'Beautifully judged.', 'No hesitation there!'],
  passedYou: ['Not much you could do there.', "You'll want that place back.", 'Stay calm, plenty of laps left.'],
  dive: ['Brave!', 'Ooh, that was tight!', 'Will it stick?'],
  lead: ['A new leader, and a deserved one.', 'Now, can they hold on to it?', 'The pace has been there all race.'],
  youLead: ['Now the hard part: staying there.', 'What a drive this is.'],
  lostLead: ['Plenty of time to fight back.', 'Head down, keep pushing.'],
  crash: ['Too much speed into that one.', 'That will hurt.', "They'll be kicking themselves."],
  spin: ['Cold tyres? Or just too keen?', 'That lost a lot of time.', 'Round they go.'],
  wreck: ['That looked heavy. I hope they are alright.', 'Big impact there.'],
  engine: ['Cruel luck.', 'What a shame, they were going so well.'],
  weave: ['That is right on the limit of the rules.', 'Hard, but fair. Just.', 'Textbook defending, if a little aggressive.'],
  contact: ["That's racing.", 'A bit of rubbing there.', 'Somebody will be unhappy about that.'],
  furious: ['Oh, this could get spicy.', "There'll be words after the race."],
  furiousYou: ["I'd keep an eye on the mirrors if I were you."],
  sc: ['That bunches the whole field up.', 'The tyres will cool down behind the safety car.'],
  green: ['Here we go again!', 'Everybody bunched up. This could be chaos.'],
  rain: ['Tricky conditions now.', 'This is where the brave ones shine.'],
  fastest: ['That is quick.', 'Flying!', 'Stunning lap.'],
  youFastest: ['Now that is a lap!'],
  win: ['A superb drive.', 'Thoroughly deserved.', 'Controlled it from the front.'],
  youWin: ['What a drive! Brilliant!', 'You made that look easy!'],
  puncture: ['That is heartbreaking.', "It's a long way back to the pits."],
  lock: ['Flat spot on those tyres now.', 'Smoke everywhere!'],
  ouch: ['Oof. That hurt.'],
  final: ['What a race this has been.'],
  medical: ['Hopefully just a precaution.'],
  penalty: ['Harsh, but those are the rules.', 'They were warned.', 'That could cost them a place or two.'],
  penFirst: ['This could get interesting.'],
};
function talk(kind, v, pri = 1, who = 'main') {
  if (!VOICE_OK || !opts.voice) return;
  const reply = opts.voice === 2 && who === 'main' && CO[kind] && Math.random() < .35 ? { text: CO[kind][Math.random() * CO[kind].length | 0], who: 'co' } : null; // the co-host chips in
  speak(line(kind, v), pri, who, reply);
}
// Team radio: your engineer, just to you (text in the feed always; spoken if Team radio is on)
let radioLap = -1, radioBox = -1, radioDmg = false, radioRain = null, radioPit = false, radioFuel = false, radioCold = -1, radioHot = -1e9, radioWrong = -1, radioTwo = false;
function radio(text) { say('📻 ' + text, '#9fe'); if (opts.radio) speak(text, 2.5, 'radio'); }
// ---- Strategy calls (Options > Commentary): your engineer works out a plan at the start (how many stops, roughly when)
// and calls it as the race goes: the pit window, an undercut on the car ahead, defending from a car on fresher tyres,
// looking after the tyres when they have to go the distance. (One call at most every 20 seconds.)
let stratAt = -1e9, stratPlan = null, stratTold = false, stratSaid = {};
function planYou() { // like the AI's plan, for your car (you slide a bit more than they do)
  const per = TYRE_PER_LAP / tyreLife() * (car.wearK || 1) * (cmpOn() ? cmpOf(car).wear : 1) * 1.15, stint = Math.max(2, Math.floor(.85 / per));
  const stops = Math.max(0, Math.ceil(LAPS / stint) - 1), laps = []; for (let k = 1; k <= stops; k++) laps.push(Math.max(1, Math.round(LAPS * k / (stops + 1))));
  return { stops, laps, per };
}
function stratTick() {
  if (!(opts.strat ?? 1) || !car || car.out || car.done || mode !== 'race' || finished || step < GO + 240 || !wearOn() || endur || elim || sc || fcy || redFlag) return;
  if (step - stratAt < 60 * 20) return;
  const call = (k, t) => { if (stratSaid[k]) return false; stratSaid[k] = true; stratAt = step; radio(t); return true; };
  const plan = stratPlan || (stratPlan = planYou()), next = plan.laps[car.stops], left = LAPS - car.laps;
  if (!stratTold) { stratTold = true; stratAt = step; radio(plan.stops ? `The plan: ${plan.stops === 1 ? 'one stop' : plan.stops + ' stops'}, around lap ${plan.laps.join(' and ')}.` : 'The plan: no stops. Look after the tyres.'); return; }
  if (next && car.laps + 1 >= next && car.tyre < .55 && left >= 2 && call('win' + car.stops, `The pit window is open. Box this lap${cmpOn() ? ', ' + CMP[pickCmp(car)].n.toLowerCase() + 's ready' : ''}.`)) return;
  const order = standings(), i = order.indexOf(car), a = order[i - 1], b = order[i + 1];
  const sameLap = o => o && Math.abs(o.maxS - car.maxS) < N / 2; // (not a lap up or down)
  if (sameLap(a) && !a.pitting && !a.inPit && next && car.laps + 2 >= next && car.tyre < .62 && a.tyre < .62 && car.gap - a.gap > 0 && car.gap - a.gap < 2.2 && left >= 3 && call('uc' + car.stops, `Box now for the undercut on ${a.name}? They're ${(car.gap - a.gap).toFixed(1)} ahead.`)) return;
  if (opts.strat === 2 && sameLap(b) && !b.pitting && b.gap - car.gap > 0 && b.gap - car.gap < .8 && b.tyre > car.tyre + .25 && call('def' + car.laps, `${b.name} is on fresher tyres, ${(b.gap - car.gap).toFixed(1)} behind. Defend into the braking zones.`)) return;
  if (opts.strat === 2 && car.stops >= plan.stops && left >= 2 && car.tyre - left * plan.per < .15 && call('save' + car.stops, 'Look after the tyres: we need them to last to the end.')) return;
}
function radioTick() {
  if (!car || car.out || car.done || !racing() || step < GO + 60 || finished) return;
  const order = standings(), i = order.indexOf(car);
  if (car.laps !== radioLap) { // over the line: every other lap, the gaps either side
    const first = radioLap < 0; radioLap = car.laps;
    if (!first && car.laps > 0 && car.laps < LAPS - 1 && car.laps % 2 === 0 && order.length > 1) {
      const a = order[i - 1], b = order[i + 1], g = o => Math.abs(o.gap - car.gap).toFixed(1);
      radio(a && b ? `Gap to ${dn(a.name)} is ${g(a)}. ${dn(b.name)} is ${g(b)} behind.` : a ? `${dn(a.name)} is ${g(a)} ahead. Keep pushing.` : `You lead by ${g(b)}. Good pace.`);
    }
  }
  if (wearOn() && car.tyre < .3 && !car.pitting && radioBox !== car.laps) { radioBox = car.laps; radio(car.tyre < .12 ? 'Box, box! Box this lap, the tyres are finished.' : 'Tyres are going off. Box this lap.'); }
  if (endur && (car.fuel ?? 1) < 1.8 / fuelLaps() && !radioFuel && !car.pitting) { radioFuel = true; radio('Fuel is low. Box this lap.'); }
  if (car.pitting) radioFuel = false;
  if (car.dmg > .35 && !radioDmg) { radioDmg = true; radio('We can see damage on the car. Box for repairs when you can.'); }
  if (wxPlan.length && radioRain !== wxPlan[0]) { // rain on the way (or stopping) in the next lap or so
    const lead = order[0], done = (lead.laps + (lead.cp[2] ? 3 : lead.cp[1] ? 2 : lead.cp[0] ? 1 : 0) / 4) / LAPS;
    if (wxPlan[0] - done < 1.2 / LAPS && wxPlan[0] > done) { radioRain = wxPlan[0]; radio(rainOn ? 'The rain should stop soon. It will start to dry.' : 'Rain is coming. A lap or so away.'); }
  }
  const tk = cmpOf(car);
  if (opts.tyreTemp !== 0 && car.tt != null) {
    if (car.tt < tk.lo - 14 && radioCold !== car.stops && step > GO + 120) { radioCold = car.stops; radio('The tyres are cold. Take it easy until they come in.'); }
    if (car.tt > tk.hi + 10 && step - radioHot > 60 * 25) { radioHot = step; radio('The tyres are overheating. Look after them: less sliding.'); }
  }
  if (opts.cmps === 2 && wrongTyres(car) && radioWrong !== car.laps && !car.pitting) { radioWrong = car.laps; radio(tk.rain ? "It's drying out. Slicks would be quicker: box when you can." : `It's wet enough for ${wet > .55 ? 'wets' : 'intermediates'}. Box this lap?`); }
  if (opts.twoCmp && cmpOn() && wearOn() && LAPS >= 4 && !raceWet && !radioTwo && LAPS - car.laps <= 3 && new Set(car.used.filter(u => u < 3)).size < 2) { radioTwo = true; radio('Remember: we have to use two compounds. We need to stop.'); }
  if (car.pitting) radioPit = true;
  else if (radioPit && !car.auto) { radioPit = false; radio('Good stop. Push now.'); }
}
function radioReset() { stratAt = -1e9; stratPlan = null; stratTold = false; stratSaid = {}; radioLap = -1; radioBox = -1; radioDmg = false; radioRain = null; radioPit = false; radioFuel = false; radioCold = -1; radioHot = -1e9; radioWrong = -1; radioTwo = false; }
function colour() { // it's been quiet: say something about the race (the gap at the front, a close fight, a grudge, your place)
  if (!VOICE_OK || !opts.voice || finished || step < GO + 600 || performance.now() - lastTalk < 15000) return;
  const order = standings().filter(c => !c.out && !c.done), r = Math.random();
  if (order.length < 2) return;
  const dz = elim && r < .5 && order.find(c => c.danger); // (elimination: whoever's in the drop zone)
  if (dz) return talk(dz === car ? 'youDropZone' : 'dropZone', { a: dz.name }, 1);
  const mad = ais.find(c => c.mad && !c.out && !c.done);
  if (mad && r < .25) return talk(mad.mad === 'You' ? 'stillMadYou' : 'stillMad', { a: mad.name, b: mad.mad }, 1, 'co');
  if (car && !car.out && !car.done && r < .45) return talk('youRun', { p: position(car) }, 1);
  let best = 0, bg = 1;
  for (let i = 1; i < order.length; i++) { const g = order[i].gap - order[i - 1].gap; if (g < bg && order[i - 1].maxS - order[i].maxS < N) { bg = g; best = i; } }
  if (best && r < .85) {
    const a = order[best - 1], b = order[best];
    return talk(b === car ? 'youChase' : a === car ? 'youHold' : 'battle', { a: a.name, b: b.name, p: position(a) }, 1, Math.random() < .5 ? 'co' : 'main');
  }
  talk(order[0] === car ? 'youGapLead' : 'gapLead', { a: order[0].name, g: (order[1].gap - order[0].gap).toFixed(1) }, 1, 'co');
}

// ---- Commentator stats (Options > Commentary > Stats): the commentators quote the numbers (📊 in the ticker too, so it works
// with the voices off), from the races in this browser: a driver's wins here before today, the race lap record here and who
// holds it, your record against a driver, laps led, places gained and overtakes today, the championship. Every race adds to
// the book (stats.cc, by track: the winners, the podiums, the last winner, your best finish, the race lap record per layout).
defOpts('opts', 'Commentary', 'Stats', [
  { id: 'ccStats', label: 'Stats', vals: ['Off', 'Now and then', 'Lots'], def: 1, desc: 'The commentators quote the numbers from your races (📊 in the ticker too): wins here before today, the race lap record here and who holds it, laps led and places gained today, the championship. Lots: more often, and also your record against a driver who passes you (or whom you pass), the changes of lead and a half-distance summary.' },
]);
const CC_COL = '#c9b8ff', ccK = () => opts.ccStats ?? 1;
let ccNext = 0, ccSaid = {}, ccLeadCh = 0, ccRec0 = null, ccRec = null, ccWait = 0; // (ccRec0: the race lap record here before today; ccRec: as it stands now)
const ordN = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const timesW = n => n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times';
const ccHas = c => c === car ? 'you have' : c.name + ' has';
const ccPoss = n => n === 'You' ? 'your' : n + "'s";
const ccCap = s => s.charAt(0).toUpperCase() + s.slice(1);
const ccOn = () => ccK() > 0 && racing() && !simulating && !!T && !T.gen;
function ccHere(make) { if (!T || T.gen) return null; const s = stats.cc || (stats.cc = {}); return s[T.name] || (make ? s[T.name] = { n: 0, w: {}, pod: {}, rl: {} } : null); }
function ccSay(text, pri = 1, who = 'co') { // a stat on its own: in the ticker, and in the co-host's voice
  if (!text) return;
  say('📊 ' + text, CC_COL);
  if (VOICE_OK && opts.voice) speak(text, pri, who);
}
function talkStat(kind, v, pri, stat) { // a call with a stat straight after it (from the co-host; with one voice, in the same breath)
  if (!stat) return talk(kind, v, pri);
  say('📊 ' + stat, CC_COL);
  if (!VOICE_OK || !opts.voice) return;
  if (opts.voice === 2) speak(line(kind, v), pri, 'main', { text: stat, who: 'co' }); else speak(line(kind, v) + ' ' + stat, pri);
}
function ccReset() { // (a new race)
  ccNext = 0; ccSaid = {}; ccLeadCh = 0; ccWait = 0;
  const h = ccHere(false), r = h && h.rl[T.label]; ccRec0 = r ? { ...r } : null; ccRec = null;
  for (const c of cars) { c.ledN = 0; c.passN = 0; }
}
function ccRecord() { // (a race over: into the book) the winner, the podium, your finish, the race lap record
  if (!T || T.gen || chal || simulating) return;
  const h = ccHere(true), res = result(), top = res.filter(c => !c.out).slice(0, 3);
  h.n = (h.n | 0) + 1;
  if (top[0]) { h.w[top[0].name] = (h.w[top[0].name] | 0) + 1; h.last = top[0].name; }
  for (const c of top) h.pod[c.name] = (h.pod[c.name] | 0) + 1;
  if (car && mode === 'race' && car.done) { const p = res.indexOf(car) + 1; if (p) h.best = Math.min(h.best || 99, p); }
  const r = h.rl[T.label]; if (raceFast.t < Infinity && (!r || raceFast.t < r.t)) h.rl[T.label] = { t: +raceFast.t.toFixed(3), n: raceFast.name };
}
function ccPre() { // (the commentator's welcome) a stat or two: the polesitter's wins here, the last winner here, you here, the lap record
  if (!ccOn()) return '';
  const h = ccHere(false), mine = stats.tracks[T.name], pole = cars[0], out = [];
  if (h) {
    const pw = pole ? h.w[pole.name] | 0 : 0;
    if (pw) out.push(pole === car ? `You start from pole, and you have won here ${timesW(pw)} before.` : `${pole.name} starts from pole, and has won here ${timesW(pw)} before.`);
    const last = h.last && cars.find(c => c.name === h.last);
    if (last && !(pw && last === pole)) out.push(last === car ? 'You won here last time.' : `${last.name} won here last time out.`);
    if (ccRec0) out.push(`The race lap record here is ${ccRec0.t.toFixed(2)}, ${ccRec0.n === 'You' ? 'yours' : 'held by ' + ccRec0.n}.`);
  }
  if (car && mode === 'race') out.push(!mine || !mine.r ? 'It is your first race here.' : mine.w ? `You have won here ${timesW(mine.w)}, in ${mine.r} race${mine.r > 1 ? 's' : ''}.` : h && h.best ? `Your best finish here so far: ${ordN(h.best)}.` : `It is your ${ordN(mine.r + 1)} race here.`);
  const said = [];
  while (out.length && said.length < ccK()) said.push(out.splice(Math.random() * out.length | 0, 1)[0]);
  for (const s of said) say('📊 ' + s, CC_COL);
  return said.join(' ');
}
function ccWin(c) { // (the winner crosses the line) their wins here now, or in all
  if (!ccOn()) return '';
  const h = ccHere(false), n = (h ? h.w[c.name] | 0 : 0) + 1, all = (c === car ? stats.wins | 0 : ((stats.drivers && stats.drivers[c.name]) || {}).w | 0) + 1;
  const led = ccK() === 2 && !endur && !elim && c.ledN > 1 && LAPS > 2 ? (c.ledN >= LAPS ? ', leading every lap' : `, having led ${c.ledN} of the ${LAPS} laps`) : '';
  if (c === car) return n > 1 ? `Your ${ordN(n)} win here${led}.` : all > 1 ? `Your first win here, and your ${ordN(all)} in all${led}.` : led ? `Your first ever win${led}!` : '';
  return n > 1 ? `That is ${c.name}'s ${ordN(n)} win here${led}.` : all > 1 ? `${c.name}'s first win here, and ${ordN(all)} in all${led}.` : led ? `${c.name} wins here for the first time${led}.` : '';
}
function ccFast(c, lt) { // (a new fastest lap of the race) against the race lap record here
  if (!ccOn() || !ccRec0) return '';
  const r = ccRec || ccRec0;
  if (lt < r.t - 5e-4) {
    const first = !ccRec; ccRec = { t: lt, n: c.name };
    if (!first) { if (step - (ccSaid.recAt || -1e9) < 60 * 20) return ''; ccSaid.recAt = step; return `Another new lap record! ${(r.t - lt).toFixed(2)} quicker still.`; }
    ccSaid.recAt = step;
    return r.n === c.name ? `${c === car ? 'You beat your' : c.name + ' beats their'} own lap record here, by ${(r.t - lt).toFixed(2)}.` : `A new lap record here! ${(r.t - lt).toFixed(2)} quicker than ${ccPoss(r.n)} ${r.t.toFixed(2)}.`;
  }
  if (ccK() === 2 && lt - r.t < .8 && step - (ccSaid.fast || -1e9) > 60 * 40) { ccSaid.fast = step; return `That is ${(lt - r.t).toFixed(2)} off the lap record here, ${ccPoss(r.n)} ${r.t.toFixed(2)}.`; }
  return '';
}
function ccH2h(o, passedYou) { // (Lots) your record against a driver who has just passed you, or whom you have just passed
  if (!ccOn() || ccK() < 2 || !o || ccSaid['h' + o.name] || step < GO + 60 * 20 || step - (ccSaid.h2hAt || -1e9) < 60 * 30) return ''; // (not in the shuffle off the start; 30 seconds apart)
  const d = stats.drivers && stats.drivers[o.name]; if (!d || d.r < 3) return '';
  ccSaid['h' + o.name] = 1; ccSaid.h2hAt = step;
  return passedYou ? `${o.name} has finished ahead of you in ${d.r - d.ahead} of your ${d.r} races together.` : `You have finished ahead of ${o.name} in ${d.ahead} of your ${d.r} races together.`;
}
const ccLead = () => ccOn() && ccK() === 2 && ccLeadCh >= 3 ? `That is the ${ordN(ccLeadCh)} change of lead today.` : ''; // (Lots)
function ccLap(c) { // (lapDone, in a race) laps led; at half distance (Lots), who has led
  if (position(c) !== 1) return;
  c.ledN = (c.ledN | 0) + 1;
  if (!ccOn() || ccK() < 2 || ccSaid.half || endur || elim || LAPS < 6 || c.laps !== Math.ceil(LAPS / 2)) return;
  ccSaid.half = 1;
  const top = cars.reduce((m, o) => (o.ledN | 0) > (m.ledN | 0) ? o : m, c);
  ccSay(c.ledN >= c.laps ? `Half distance, and ${ccHas(c)} led every lap.` : top === c ? `Half distance: ${ccHas(c)} led ${c.ledN} of the ${c.laps} laps.` : `Half distance. ${ccCap(ccHas(top))} led the most laps so far: ${top.ledN} of ${c.laps}.`, 2, 'main');
}
function ccPick() { // one stat about the race so far (or the book), not said yet this race
  const order = standings().filter(c => !c.out && !c.gone), run = order.filter(c => !c.done), lead = order[0], at = new Map(order.map((c, i) => [c, i + 1])), out = [];
  const add = (k, t) => { if (t && !ccSaid[k]) out.push([k, t]); };
  const h = ccHere(false), mine = stats.tracks[T.name];
  if (lead && !lead.done && lead.ledN >= 3 && !endur) add('led' + lead.name + (lead.ledN / 5 | 0), lead.ledN >= lead.laps ? `${ccCap(ccHas(lead))} led every lap so far.` : `${ccCap(ccHas(lead))} led ${lead.ledN} of the ${lead.laps} laps so far.`);
  const g = run.map(c => [c, ((c.posLaps && c.posLaps[0]) || 0) - at.get(c)]).sort((a, b) => b[1] - a[1])[0];
  if (g && g[1] >= 3) add('gain' + g[0].name + g[1], g[0] === car ? `You have made up ${g[1]} places since the start.` : `${g[0].name} has gained ${g[1]} places since the start.`);
  const ot = run.slice().sort((a, b) => (b.passN | 0) - (a.passN | 0)), o = ot[0];
  if (o && o.passN >= 3) add('ot' + o.name + o.passN, `${ccCap(ccHas(o))} made ${o.passN} overtakes today${(ot[1] && ot[1].passN | 0) < o.passN ? ', more than anyone' : ''}.`);
  if (season && season.round > 0 && season.pts) {
    const tb = champTable(season), mi = tb.findIndex(e => e[0] === 'You'), pt = d => `${d} point${d === 1 ? '' : 's'}`;
    if (tb.length > 1) {
      const [ln, lp] = tb[0], sp = tb[1][1];
      if (mi === 0 && car) add('champ', `You lead the championship by ${pt(lp - sp)}, from ${tb[1][0]}.`);
      else if (mi > 0 && car) add('champ', `You are ${ordN(mi + 1)} in the championship, ${pt(lp - tb[mi][1])} behind ${ln}.`);
      else if (cars.some(c => c.name === ln)) add('champ', `${ln} leads the championship by ${pt(lp - sp)}.`);
    }
  }
  if (h) { const w = run.filter(c => c !== car && (h.w[c.name] | 0) >= 2).sort((a, b) => h.w[b.name] - h.w[a.name])[0]; if (w) add('wins' + w.name, `${w.name} has won here ${timesW(h.w[w.name])} before.`); }
  if (car && mode === 'race' && mine && mine.r >= 2) add('mine', `This is your ${ordN(mine.r + 1)} race here${mine.w ? `, and you have won ${timesW(mine.w)}` : h && h.best ? `; your best finish so far is ${ordN(h.best)}` : ''}.`);
  if (ccK() === 2 && car && !car.out && !car.done) { const i = order.indexOf(car), a = order[i - 1], d = a && stats.drivers && stats.drivers[a.name]; if (d && d.r >= 3) add('h' + a.name, `${a.name}, just ahead of you, has finished ahead of you in ${d.r - d.ahead} of your ${d.r} races together.`); }
  if (ccRec0 && !ccRec && raceFast.t < Infinity && raceFast.t > ccRec0.t) add('fl' + (raceFast.t * 10 | 0), `The fastest lap today is ${raceFast.t.toFixed(2)}, ${(raceFast.t - ccRec0.t).toFixed(2)} off the lap record.`);
  if (!out.length) return '';
  const [k, t] = out[Math.random() * out.length | 0]; ccSaid[k] = 1;
  return t;
}
function ccTick() { // (every second in a race) a stat now and then, into a quiet moment
  if (!ccOn() || finished || step < GO + 60 * 25 || redFlag) return;
  if (!ccNext) ccNext = step + 60 * (ccK() === 2 ? rnd(15, 30) : rnd(30, 60));
  if (step < ccNext) return;
  if (VOICE_OK && opts.voice && (speechSynthesis.speaking || talkQ.length || performance.now() - lastTalk < 4000) && ++ccWait < 6) { ccNext = step + 120; return; } // (the voices are busy: in a moment)
  ccWait = 0; ccNext = step + 60 * (ccK() === 2 ? rnd(25, 45) : rnd(50, 90));
  ccSay(ccPick(), 1);
}
