/* ========== 5. trainingen: bouwen, als tekst voor je horloge, en teruglezen uit de kalender ========== */
const blk = (label, reps, steps) => ({label, reps, steps});
const st = (min, z) => ({sec: Math.round(min*60), z});
const easyPace = () => VD ? (zPace('easy')[0] + zPace('easy')[1]) / 2 : 400;
const kmStep = (km, spk) => ({sec: Math.round(km*(spk || easyPace())), z:'easy', km, ...(spk ? {spk} : {})});
function sEasy(M, strides) {
  M = Math.max(25, Math.round(M));
  if (strides && M >= 35) return {title:'Rustige run + versnellingen', type:'Rustig', why:'Rustige kilometers met korte versnellingen voor loopsnelheid en techniek.', blocks:[blk(null,1,[st(M-9,'easy')]), blk('Main set',6,[st(20/60,'spr'), st(70/60,'rec')])]};
  return {title:'Rustige run', type:'Rustig', why:'Rustige kilometers bouwen je basis zonder veel herstel te kosten.', blocks:[blk(null,1,[st(M,'easy')])]};
}
function sLong(M, prog) {
  M = Math.max(40, Math.round(M));
  if (prog && M >= 60) return {title:'Progressieve duurloop', type:'Lang', why:'Lang en rustig, met het laatste kwartier iets steviger.', blocks:[blk(null,1,[st(M-15,'easy'), st(15,'steady')])]};
  return {title:'Lange duurloop', type:'Lang', why:'De belangrijkste run voor je uithoudingsvermogen: rustig en lang.', blocks:[blk(null,1,[st(M,'easy')])]};
}
const Q = [
  {t:'Korte intervallen', on:1, off:1.5, z:'vo2', lo:6, hi:12, why:'Korte, snelle blokken voor snelheid en VO2max.'},
  {t:'VO2max-intervallen', on:3, off:2, z:'vo2', lo:3, hi:7, why:'Blokken van 3 minuten hard verhogen je maximale zuurstofopname.'},
  {t:'Drempelblokken', on:8, off:2, z:'thr', lo:2, hi:4, why:'Lange blokken net onder je omslagpunt: langer een hoog tempo volhouden.'}
];
const QEASY = {t:'Lichte fartlek', on:1, off:2, z:'tempo', lo:4, hi:8, why:'Wat tempowisselingen zonder diep te gaan.'};
const QLIGHT = {t:'Kort tempo', on:6, off:3, z:'tempo', lo:2, hi:3, why:'Je herstel is niet optimaal, dus een rustiger kwaliteitstraining.'};
function sIntervals(title, why, z, reps, on, off, wu) {
  return {title, sub: reps + '× ' + hum(on*60), type:'Intervallen', why,
    blocks:[blk('Warmup',1,[st(wu,'easy')]), blk('Main set',reps, reps === 1 ? [st(on,z)] : [st(on,z), st(off,'rec')]), blk('Cooldown',1,[st(10,'rec')])]};
}
function sQuality(M, q) {
  M = Math.max(35, Math.round(M));
  const wu = M >= 50 ? 15 : 12;
  return sIntervals(q.t, q.why, q.z, clamp(Math.floor((M-wu-10)/(q.on+q.off)), q.lo, q.hi), q.on, q.off, wu);
}
function sTest() {
  const sec = VD ? predict(VD.vd, 5000) : 1680;
  return {title:'5 km testloop', type:'Test', why:'Eén keer per blok meet je je vorm. Je tijd maakt je tempozones en racetijden nauwkeuriger.',
    blocks:[blk('Warmup',1,[st(12,'easy'), st(20/60,'spr'), st(1,'rec'), st(20/60,'spr'), st(1,'rec')]), blk('Main set',1,[{sec, z:'thr', km:5, test:true}]), blk('Cooldown',1,[st(10,'rec')])]};
}
function sTest5k(sec) {
  const spk = sec/5;
  return {title:'5 km test', sub:'doel ' + pace(sec), type:'Test',
    why:'Eén keer voluit. Doel ' + pace(sec) + ', dat is ' + pace(spk) + ' per km. Je horloge piept als je meer dan ' + (margOf('vo2') ?? 10) + ' s/km afwijkt. De app gebruikt je tijd daarna vanzelf voor je tempozones.',
    blocks:[blk('Warmup',1,[st(7,'easy')]), blk('Main set',3,[{...st(20/60,'spr'), open:true}, st(1,'rec')]), blk('Main set',1,[{sec, z:'thr', km:5, test:true, spk}]), blk('Cooldown',1,[st(10,'rec')])]};
}
/* eigen training op een vaste datum, gaat voor het plan (ook als je status moe is) */
const OWNZ = {thr:'Drempelblokken', vo2:'VO2max-intervallen', tempo:'Tempoblokken'};
function ownSession(o) {
  if (o.kind === 'test') return sTest5k(o.sec);
  if (o.kind === 'int') return sIntervals(OWNZ[o.z] || 'Intervallen', 'Zelf ingesteld voor deze dag.', o.z, o.reps, o.on, o.off, 12);
  return {title:'Rustige ' + kmFmt(o.km) + ' km', sub: o.spk ? pace(o.spk) + ' /km' : '', type:'Rustig', why:'Zelf ingesteld voor deze dag.', blocks:[blk(null,1,[kmStep(o.km, o.spk)])]};
}
function testRange(x) { const c = x.spk || predict(VD.vd, 5000)/5, m = x.spk ? margOf('vo2') ?? 10 : 20; return [c+m, c-m]; }
/* doelplan: lange run in km, drempel en VO2max met opbouw */
function sLongKm(km, info, back) {
  const G = info.G;
  return {title:'Lange duurloop', sub: kmFmt(km) + ' km', type:'Lang', why: (back ? 'Je bent moe, dus deze week een stap terug in de opbouw. ' : '') + (info.bridge && info.i === 0 ? 'Een lichtere week na je vorige doelrun. ' : 'Stap ' + (info.i+1) + ' van ' + info.n + ' naar je ' + kmFmt(G.km) + ' km. ') + 'Helemaal rustig, op praattempo.', blocks:[blk(null,1,[kmStep(km)])]};
}
const sGoalRun = info => ({title: kmFmt(info.G.km) + ' km doelrun', type:'Doel', why:'Hier heb je naartoe gewerkt. Begin rustig: de eerste kilometers mogen te makkelijk voelen.', blocks:[blk(null,1,[kmStep(info.G.km)])]});
function sSharp() {
  return {title:'Rustig + versnellingen', type:'Rustig', why:'Kort en licht, met een paar versnellingen zodat je benen scherp zijn voor je doelrun.', blocks:[blk(null,1,[st(18,'easy')]), blk('Main set',4,[st(20/60,'spr'), st(100/60,'rec')]), blk(null,1,[st(5,'easy')])]};
}
const THR = [[3,8],[4,8],[3,10],[2,15],[1,20]], VO2L = [[4,3],[5,3],[6,3]];
function sGoalQ(info, light) {
  const [kind, lvl, less] = info.q, [r0, on] = (kind === 'thr' ? THR : VO2L)[lvl];
  const reps = Math.max(1, r0 - (light || less ? 1 : 0)), off = kind === 'thr' && on >= 15 ? 3 : 2;
  const title = kind === 'thr' ? (reps === 1 ? 'Drempelduurloop' : 'Drempelblokken') : 'VO2max-intervallen';
  const why = (light ? 'Je herstel is niet optimaal, dus één herhaling minder. ' : '') +
    (kind === 'thr' ? 'Blokken net onder je omslagpunt: daar heb je voor ' + kmFmt(info.G.km) + ' km het meest aan.' : 'Blokken van 3 minuten hard verhogen je maximale zuurstofopname, zodat je rustige tempo makkelijker wordt.') +
    (info.ph.n === 'Herstel' ? ' Herstelweek, dus een stap terug.' : ' Elke opbouwweek komt er iets bij.');
  return sIntervals(title, why, kind, reps, on, off, 12);
}

/* ===== tekst voor intervals.icu en je horloge ===== */
const kmTxt = km => Number.isInteger(km) ? km + 'km' : Math.round(km*1000) + 'mtr';
const totalSec = s => s.blocks.reduce((a,b) => a + b.reps*b.steps.reduce((x,y)=>x+y.sec,0), 0);
const flat = s => s.blocks.flatMap(b => Array.from({length:b.reps}, () => b.steps).flat());
const estKm = s => VD ? flat(s).reduce((a,x) => a + (x.km || x.sec / (x.spk || (zPace(x.z)[0]+zPace(x.z)[1])/2)), 0) : null;
const testTarget = x => { if (!(x.spk || usePace('thr'))) return '85-100% HR'; const [a,b] = testRange(x); return pace(a) + '-' + pace(b) + '/km Pace'; };
const stepTarget = x => x.test ? testTarget(x) : x.open ? '' : x.spk ? fixedTarget(x) : zoneTarget(x.z);
function toText(s) {
  return s.blocks.map(b => (b.label ? (b.reps > 1 ? b.label + ' ' + b.reps + 'x' : b.label) + '\n' : '') +
    b.steps.map(x => ('- ' + (x.test ? 'Test' : CUE[x.z]) + ' ' + (x.km ? kmTxt(x.km) : dur(x.sec)) + ' ' + stepTarget(x)).trimEnd()).join('\n')).join('\n\n');
}
function targetHuman(x) {
  if (x.open) return 'Kort en snel, op gevoel · geen piepjes';
  if (x.test && x.spk) { const [a,b] = testRange(x); return 'Voluit, doel ' + pace(x.spk*5) + ' (' + pace(x.spk) + ' /km) · piept buiten ' + pace(b) + '–' + pace(a); }
  if (x.test) return 'Zo hard als je 5 km kunt volhouden';
  if (x.spk) { const [a,b] = fixedRange(x); return pace(x.spk) + ' /km · piept buiten ' + pace(b) + '–' + pace(a); }
  if (usePace(x.z)) { const [a,b] = paceRange(x.z); return pace(b) + '–' + pace(a) + ' /km · piept daarbuiten'; }
  const pr = zPace(x.z);
  return Z[x.z].hr[0] + '-' + Z[x.z].hr[1] + '% max hartslag' + (pr ? ' · ongeveer ' + pace(pr[1]) + '–' + pace(pr[0]) + ' /km' : '');
}

/* ===== wat stond er die dag op je horloge =====
   Eén vorm voor elke training: {type, title, steps:[{k, z, sec of m, rg:[snel, langzaam], test}]}.
   k: warm (inlopen), main (de kern), rest (herstel ertussen), cool (uitlopen), stride (versnellingen met de rust ertussen, tellen niet mee). */
const isHard = x => x.test || ['tempo','thr','vo2'].includes(x.z);
function withKinds(steps) {
  const hard = steps.map(isHard), first = hard.indexOf(true), last = hard.lastIndexOf(true);
  return steps.map((x, i) => ({k: x.z === 'spr' || (x.z === 'rec' && i < Math.max(first, first < 0 ? steps.length : 0)) ? 'stride' : first < 0 || hard[i] ? 'main' : i < first ? 'warm' : i > last ? 'cool' : 'rest', ...x}));
}
function planRec(s) {
  const steps = flat(s).map(x => {
    let rg = null;
    if (x.test) { if (VD || x.spk) { const [a,b] = testRange(x); rg = [b, a]; } }
    else if (x.spk) { const [a,b] = fixedRange(x); rg = [b, a]; }
    else if (!x.open && usePace(x.z)) { const [a,b] = paceRange(x.z); rg = [b, a]; }
    return {z: x.test ? 'vo2' : x.z, ...(x.km ? {m: Math.round(x.km*1000)} : {sec: x.sec}), rg: rg && rg.map(v => Math.round(v)), ...(x.test ? {test:true} : {})};
  });
  return {type: s.type, title: s.title, steps: withKinds(steps)};
}
const CUEZ = Object.fromEntries(Object.entries(CUE).map(([z, c]) => [c.toLowerCase(), z]));
function recFromText(name, text) {
  const steps = [];
  for (const part of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = part.split('\n').map(l => l.trim()).filter(Boolean), head = lines.find(l => !l.startsWith('-')), rep = head && head.match(/(\d+)x\s*$/i);
    const own = [];
    for (const l of lines) {
      const m = l.match(/^-\s*([A-Za-z]+)\s+(\d+(?:[.,]\d+)?km|\d+mtr|(?:\d+m)?(?:\d+s)?)(?:\s+(.*))?$/); if (!m || !m[2]) continue;
      const cue = m[1].toLowerCase(), z = cue === 'test' ? 'vo2' : CUEZ[cue]; if (!z) return null;
      const q = m[2], x = {z};
      if (q.endsWith('km')) x.m = Math.round(parseFloat(q.replace(',', '.'))*1000); else if (q.endsWith('mtr')) x.m = parseInt(q, 10);
      else { const a = q.match(/(\d+)m/), b = q.match(/(\d+)s/); x.sec = (a ? +a[1]*60 : 0) + (b ? +b[1] : 0); }
      const p = (m[3] || '').match(/(\d+):(\d\d)\s*-\s*(\d+):(\d\d)\s*\/km/);
      if (p) { const a = +p[1]*60 + +p[2], b = +p[3]*60 + +p[4]; x.rg = [Math.min(a, b), Math.max(a, b)]; } else x.rg = null;
      if (cue === 'test') x.test = true;
      own.push(x);
    }
    for (let i = 0; i < (rep ? +rep[1] : 1); i++) steps.push(...own.map(x => ({...x})));
  }
  if (!steps.length) return null;
  const title = String(name || '').replace(PFX, ''), hard = steps.some(isHard);
  const type = steps.some(x => x.test) ? 'Test' : hard ? 'Intervallen' : /doelrun/i.test(title) ? 'Doel' : /duurloop/i.test(title) ? 'Lang' : 'Rustig';
  return {type, title, steps: withKinds(steps)};
}
// eerst je kalender (dat stond echt op je horloge), anders wat de app die dag onthield, anders een eigen training
let PLC = {};
function planOf(ds) {
  if (PLC[ds] !== undefined) return PLC[ds];
  let p = null;
  if (!isFree(ds)) {
    const e = D && D.events ? D.events.find(x => x.date === ds && x.name.startsWith(PFX)) : null;
    p = (e && !S.skips[ds] && recFromText(e.name, e.text)) || S.plans[ds] || (S.own[ds] ? planRec(ownSession(S.own[ds])) : null);
  }
  return (PLC[ds] = p);
}
const recSec = p => p.steps.reduce((a, x) => a + (x.sec || x.m/1000*(x.rg ? (x.rg[0] + x.rg[1])/2 : 350)), 0);
// meerdere runs op één dag: het plan hoort bij de run die er qua duur het dichtst bij ligt
function planForRun(r) {
  const p = planOf(r.date); if (!p) return null;
  const same = D.runs.filter(x => x.date === r.date); if (same.length < 2) return p;
  const want = recSec(p)/60, best = same.reduce((b, x) => Math.abs(x.min - want) < Math.abs(b.min - want) ? x : b);
  return best.id === r.id ? p : null;
}
