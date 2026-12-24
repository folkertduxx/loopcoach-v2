// node tests/test.js : controleert de belangrijkste regels van de app
const {load, simRun, MAX} = require('./harness');
let ok = 0, bad = 0; const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log('FOUT  ' + name + (extra !== undefined ? '  ->  ' + JSON.stringify(extra) : '')); } };
const KEY = {apiKey: 'x', write: true};
const act = (date, an, id = 'r' + date) => ({id, date, time: '10:00', type: 'Run', cat: 'run', name: 'Run', km: an.d[an.d.length-1]/1000, min: an.t[an.t.length-1]/60, hr: 150});
const base = A => A.run('({...copy(DEF), ...copy(START), apiKey: "x"})');

/* ===== scores ===== */
{
  const A = load('2027-01-07T12:00:00', {lc2_settings: {...KEY}});
  const vd = A.run('vdotOf(5000, 22)'); A.run('VD = {vd: ' + vd + ', easyAdj: 0}; PROV = ' + vd);
  const mid = z => A.run('(() => { const [a,b] = paceRange("' + z + '"); return (a+b)/2; })()');
  const score = (rec, an, opt = {}) => {
    const date = '2027-01-06'; an.date = date; Object.assign(an, opt.an || {});
    const r = {...act(date, an), rpe: opt.rpe ?? null}, runs = [r]; const box = {[r.id]: an};
    (opt.hist || []).forEach((h, i) => { const ds = '2026-12-' + (10 + i); h.date = ds; const x = act(ds, h); runs.push(x); box[x.id] = h; });
    A.set('AN', box); A.set('D', {runs, acts: runs, wellness: [], events: [], maxHr: MAX, ok: true, errors: []});
    A.run('S.plans = {}; S.own = {}; S.free = {}'); A.set('S.plans["' + date + '"]', rec); A.run('PLC = {}; STC = {}; BLC = {}');
    return A.run('evalRun(D.runs[0], ' + vd + ')');
  };
  const recQ = (z, reps, on) => A.run('planRec(sIntervals("Drempelblokken", "", "' + z + '", ' + reps + ', ' + on + ', 2, 12))');
  const recL = km => A.run('planRec({title:"Lange duurloop", type:"Lang", blocks:[blk(null,1,[kmStep(' + km + ')])]})');
  const iv = (z, reps, on, hr, d = () => 0, parts = 1) => { const s = [{sec: 720, spk: mid('easy'), hr: .72}]; for (let i = 0; i < reps; i++) { for (let k = 0; k < parts; k++) s.push({sec: on*60/parts, spk: mid(z) + d(i, k), hr}); s.push({sec: 120, spk: mid('rec'), hr: .66}); } s.push({sec: 600, spk: mid('rec'), hr: .66}); return s; };
  const L = (km, hr, d = 0, o) => simRun([{sec: Math.round(km*(mid('easy') + d)), spk: mid('easy') + d, hr}], o);
  const T = recQ('thr', 3, 8);
  const good = score(T, simRun(iv('thr', 3, 8, .89))), fit = score(T, simRun(iv('thr', 3, 8, .84)));
  check('blokken precies op tempo: 95+', good.exec >= 95, good.exec);
  check('fitter geeft geen lagere uitvoering', fit.exec >= good.exec - 1, [good.exec, fit.exec]);
  check('3 blokken gevonden', good.comp.done === 3 && good.comp.factor === 1, good.comp);
  check('uitlopen op hersteltempo is goed', good.steps.filter(s => s.k === 'cool')[0].score >= 90, good.steps.map(s => [s.k, s.score]));
  const lap = score(T, simRun(iv('thr', 3, 8, .89), {laps: true}));
  check('stappen uit het Garmin-bestand worden gebruikt', lap.src === 'garmin' && lap.exec >= 95, [lap.src, lap.exec]);
  check('verkeerde rondes: terug naar zoeken op tempo', score(T, {...simRun(iv('thr', 3, 8, .89)), laps: [{t0:0,t1:60,step:0},{t0:60,t1:90,step:1},{t0:90,t1:100,step:2}]}).src === 'plan');
  const s15 = score(T, simRun(iv('thr', 3, 8, .88, () => 15))), f20 = score(T, simRun(iv('thr', 3, 8, .94, () => -20))), two = score(T, simRun(iv('thr', 2, 8, .89))), un = score(T, simRun(iv('thr', 3, 8, .9, (i, k) => [-15,-5,5,15][k], 4)));
  check('15 s/km te langzaam kost punten', s15.exec < 90 && s15.exec > 60, s15.exec);
  check('20 s/km te snel kost meer', f20.exec < s15.exec, f20.exec);
  check('2 van 3 blokken: ongeveer twee derde', Math.abs(two.exec - 67) <= 4, two.exec);
  check('ongelijkmatig kost punten', un.exec < good.exec - 5, un.exec);
  check('VO2max 4x3 op tempo: 95+', score(recQ('vo2', 4, 3), simRun(iv('vo2', 4, 3, .95))).exec >= 95);
  check('korte blokken van 1 min gevonden', score(recQ('vo2', 8, 1), simRun(iv('vo2', 8, 1, .9))).comp.done >= 7, score(recQ('vo2', 8, 1), simRun(iv('vo2', 8, 1, .9))).comp);
  const R14 = recL(14), e = [.72, .78, .80].map(h => score(R14, L(14, h)).exec);
  check('duurloop op tempo is goed bij elke hartslag', e.every(x => x >= 98), e);
  check('11,2 van 14 km: ongeveer 84', Math.abs(score(R14, L(11.2, .72)).exec - 84) <= 2, score(R14, L(11.2, .72)).exec);
  const fast = score(R14, L(14, .8, -30)).exec, slow = score(R14, L(14, .68, 30)).exec;
  check('duurloop te snel is laag, rustiger is prima', fast < 55 && slow >= 90, [fast, slow]);
  // inspanning tegenover je normaal
  const hist = () => [350, 340, 360, 345].map((p, i) => simRun([{sec: 2700, spk: p, hr: .74 + (350 - p)*.001}], {tau: 60}));
  const n0 = score(R14, L(14, .74), {hist: hist()}), hi = score(R14, L(14, .79), {hist: hist()}), lo = score(R14, L(14, .70), {hist: hist()});
  check('normale hartslag: normaal', n0.effort.key === 'normaal', [n0.eff, n0.effort]);
  check('10 slagen hoger: zwaar', ['zwaar','heel'].includes(hi.effort.key) && hi.eff.diff >= 7, [hi.eff, hi.effort]);
  check('8 slagen lager: licht', lo.effort.key === 'licht', [lo.eff, lo.effort]);
  check('uitvoering blijft gelijk bij andere hartslag', Math.max(n0.exec, hi.exec, lo.exec) - Math.min(n0.exec, hi.exec, lo.exec) <= 1, [n0.exec, hi.exec, lo.exec]);
  const hot = score(R14, L(14, .78), {hist: hist(), an: {temp: 25}}), cold = score(R14, L(14, .78), {hist: hist(), an: {temp: 8}});
  check('warmte telt mee', cold.eff.diff - hot.eff.diff === 8, [cold.eff.diff, hot.eff.diff]);
  check('zwaar gevoel telt mee', score(R14, L(14, .74), {hist: hist(), rpe: 7}).effort.key === 'zwaar');
  // heuvels: bergop op gelijke inspanning is geen "te langzaam"
  const T0 = Array.from({length: 600}, (_, i) => i*3), up = A.run('flatDistance')(T0, T0.map(t => t*2.5), T0.map(t => t*2.5*.05));
  check('5% bergop: vlakke afstand 25 tot 35% langer', up && up[599]/(T0[599]*2.5) > 1.2 && up[599]/(T0[599]*2.5) < 1.4, up && up[599]/(T0[599]*2.5));
  check('vlakke run krijgt geen correctie', A.run('flatDistance')(T0, T0.map(t => t*2.8), T0.map((t, i) => 2 + (i % 2)*.4)) === null);
}
/* ===== tekst heen en terug ===== */
{
  const A = load('2027-01-02T12:00:00', {lc2_settings: {...KEY}});
  A.run('VD = {vd: 44.5, easyAdj: 0}');
  for (const s of ['sTest5k(1320)', 'sSharp()', 'sIntervals("Drempelblokken","","thr",4,8,2,12)', 'sEasy(40,true)', 'ownSession({kind:"easy",km:5,spk:330})', '{title:"Lange duurloop",sub:"13,5 km",type:"Lang",blocks:[blk(null,1,[kmStep(13.5)])]}', '{title:"21,1 km doelrun",type:"Doel",blocks:[blk(null,1,[kmStep(21.1)])]}']) {
    const [a, b] = A.run('(() => { const s = ' + s + '; return [planRec(s), recFromText(evName(s), toText(s))]; })()');
    const same = b && a.type === b.type && a.steps.length === b.steps.length && a.steps.every((x, i) => { const y = b.steps[i]; return x.k === y.k && x.z === y.z && x.sec === y.sec && x.m === y.m && String(x.rg) === String(y.rg); });
    check('kalendertekst teruglezen: ' + s.slice(0, 40), same, [a, b]);
  }
  check('temperatuur uit weerbericht', A.run('[weatherTemp("Overcast, 8°C, wind 12 km/h"), weatherTemp("-3 °C"), weatherTemp("50°F"), weatherTemp("")]').join() === '8,-3,10,');
  check('tijden lezen', A.run('[secOf("22:00"), secOf("21.30"), secOf("22"), secOf("1:45:00"), secOf("abc")]').join() === '1320,1290,1320,6300,');
}
/* ===== plan ===== */
{
  const A = load('2027-01-02T09:00:00', {lc2_settings: {...KEY}});
  A.run('S = {...copy(DEF), ...copy(START), apiKey: "x"}'); A.set('D', {runs: [], acts: [], wellness: [], events: [], ok: true, errors: []}); A.run('rebuild()');
  const L = A.run('allSessions().map(s => [s.date, s.type, s.title, s.sub || ""].join("|"))'), has = x => L.some(l => l.startsWith(x));
  check('14 km op 3 jan', has('2027-01-03|Lang|Lange duurloop|14 km'), L); check('16 km op 10 jan', has('2027-01-10|Lang|Lange duurloop|16 km')); check('13,5 km op 17 jan', has('2027-01-17|Lang|Lange duurloop|13,5 km'));
  check('18 km op 24 jan', has('2027-01-24|Doel|18 km doelrun')); check('13 km op 31 jan', has('2027-01-31|Lang|Lange duurloop|13 km'), L); check('21,1 km op 7 feb', has('2027-02-07|Doel|21,1 km doelrun'), L);
  check('niets in de vakantie', !L.some(l => l < '2027-01-02' && l >= '2026-12-24'));
  check('na het laatste doel een herstelweek', A.run('weekInfo(parse("2027-02-08")).ph.n') === 'Herstel' && A.run('weekInfo(parse("2027-02-15")).ph.n') === 'Basis');
  A.run('S.goals = [{km:18,date:"2027-01-24"},{km:21.1,date:"2027-04-18"}]; rebuild()');
  check('doel 12 weken later: 4 tussenweken en dan 8 weken', A.run('weekInfo(parse("2027-02-22")).i') === 0 && A.run('weekInfo(parse("2027-01-25")).ph.n') === 'Herstel' && A.run('weekInfo(parse("2027-04-12")).ph.n') === 'Doel', A.run('[weekInfo(parse("2027-02-22")), weekInfo(parse("2027-04-12"))]'));
  for (let n = 1; n < 8; n++) { const w = A.run('bridgeWeeks(' + n + ', 18, 21.1)'); check('tussenweken ' + n, w.length === n && w[n-1].ph.n === 'Doel' && w.slice(0, -1).every(x => x.long >= 8 && x.long <= 19), w); }
  A.run('S.goals = []; rebuild()'); check('zonder doel een plan', A.run('allSessions().length') > 10);
  A.run('S = {...copy(DEF), ...copy(START), apiKey: "x"}; S.own["2027-01-05"] = {kind:"int",z:"vo2",reps:4,on:3,off:2}; S.free["2027-01-06"] = {title:"Vrije run",sub:"",why:""}; S.skips = {"2027-01-10": true}; rebuild()');
  const P = A.run('pushable().map(s => s.date + s.title)'); check('eigen training erbij, vrije run en overgeslagen eraf', P.join() === '2027-01-03Lange duurloop,2027-01-05VO2max-intervallen,2027-01-13Drempelblokken' || (P.includes('2027-01-05VO2max-intervallen') && !P.some(x => /01-06|01-10/.test(x))), P);
}
/* ===== status ===== */
{
  const A = load('2027-01-02T09:00:00', {lc2_settings: {...KEY}});
  const W = A.run('Array.from({length: 28}, (_, i) => ({date: ymd(addDays(midnight(), i - 27)), hrv: 60, rhr: 48, sleepScore: 80, resp: 14}))');
  A.set('D', {runs: []}); const s0 = A.run('readiness')(W, []).score; W[26].resp = 16.2; W[27].resp = 16.4; const s1 = A.run('readiness')(W, []);
  check('snellere ademhaling kost punten', s1.score < s0 - 10 && s1.breath.pen > 10, [s0, s1.score, s1.breath]);
}
/* ===== de baan bovenaan ===== */
{
  const A = load('2027-01-05T09:00:00', {lc2_settings: {...KEY, goals: [{km: 18, date: '2027-01-24'}, {km: 21.1, date: '2027-02-07'}], vac: [{from: '2026-12-24', to: '2027-01-01'}], days: [3, 0], bikeDays: [], planStart: '2026-11-23', pr5k: '22:04', pr5kDate: '2026-12-08'}});
  A.run('D = build({}, {empty: true}); rebuild()');
  const day = d => A.run('dayHero("' + d + '")'), sum = L => L.reduce((a, x) => a + x.f, 0), w = day('2027-01-06'), l = day('2027-01-10'), v = day('2026-12-24'), p = A.run('planHero()');
  check('intervaldag: 5 x 3 min, rondje is even lang als de training', w.f1 === '5 × 3 min' && sum(w.segs) === A.run('totalSec(sessionOn("2027-01-06"))'), w);
  check('duurloop: elk streepje een kilometer', l.f1 === '16 km' && l.segs.length === 16, l.f1);
  check('vakantiedag telt mee', v.f1 === 'Vakantie' && v.f2 === 'Dag 1 van 9' && v.segs.length === 9, v);
  check('rustdag heeft een lege baan', day('2027-01-08').segs.length === 0, day('2027-01-08'));
  check('doel op de baan', p.f1 === '18 km' && p.f3 === 'nog 2 weken en 5 dagen', p);
}
/* ===== bestand voor de widget ===== */
{
  const {vorm} = require('../widget/maak'), A = load('2027-01-05T09:00:00', {lc2_settings: {...KEY}});
  A.run('VD = {vd: 45, easyAdj: 0}'); const v = vorm(A.run('planRec(sIntervals("VO2max-intervallen", "", "vo2", 5, 3, 2, 12))')), l = vorm(A.run('planRec({title:"Lange duurloop 14 km", type:"Lang", blocks:[blk(null,1,[kmStep(14)])]})'));
  check('widget: intervaltraining', v.big === '5 × 3 min' && v.name === 'VO2max-intervallen' && v.sub === '47 minuten' && v.seg.length === 12, v);
  check('widget: duurloop met een stukje per km', l.big === '14 km' && l.seg.length === 14, l);
}
/* ===== Garmin-bestand: voorbeeld van een training van 12 min inlopen, 3x 8 min met 2 min rust en 10 min uitlopen ===== */
(async () => {
  const A = load('2027-01-02T09:00:00', {lc2_settings: {...KEY}}), b = require('fs').readFileSync(__dirname + '/voorbeeld.fit.gz');
  const f = A.run('readFit')(await A.run('gunzip')(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
  check('Garmin-bestand: 14 rondes met hun stap', f.laps.length === 14 && f.laps[3].t0 === 720 && f.laps[3].step === 1 && f.te.aer === 3.4, f);
console.log(ok + ' goed, ' + bad + ' fout'); process.exit(bad ? 1 : 0);
})();
