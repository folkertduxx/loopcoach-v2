// Rekent met de code van de app uit wat er per dag gepland staat en welke scores je haalde, voor de widget op je iPhone.
// Draait op GitHub (zie .github/workflows/widget.yml). Leest alleen: elk verzoek dat iets verandert wordt geweigerd.
// In het bestand staan alleen de training en je scores, geen hartslag en geen naam.
const crypto = require('crypto'), fs = require('fs'), {load} = require('../tests/harness');
const EFF = ['licht', 'normaal', 'zwaar', 'heel', 'voluit'], VERSIE = 1, TERUG = 7, VOORUIT = 28;

async function maak({key, haal, vorige = {}, nu = null}) {
  const lees = (url, opt = {}) => { if ((opt.method || 'GET') !== 'GET') throw new Error('Alleen lezen.'); return haal(url, opt); };
  const A = load(nu || new Date().toISOString(), {}, lees);
  if (!nu) A.ctx.Date = Date;   // echte tijd, en echt wachten tussen verzoeken
  A.ctx.setTimeout = nu ? f => { f(); return 0; } : setTimeout;
  A.set('S.apiKey', key); A.run('S.write = false; S.demo = false');
  const run = code => A.run(code), today = run('ymd(midnight())');

  // eerst twee kleine verzoeken: is er sinds de vorige keer niets veranderd, dan is het klaar
  const acts = await run('api("/activities?oldest=" + ymd(addDays(midnight(), -1)) + "&newest=" + ymd(addDays(midnight(), 1)))') || [];
  const evs = await run('api("/events?oldest=" + ymd(addDays(midnight(), -1)) + "&newest=" + ymd(addDays(midnight(), 20)) + "&category=WORKOUT")') || [];
  const sig = crypto.createHash('sha256').update(JSON.stringify([VERSIE, today, acts.map(a => [a.id, a.moving_time, a.icu_rpe]), evs.map(e => [e.id, e.start_date_local, e.name, e.description])])).digest('hex').slice(0, 16);
  if (vorige.sig === sig) return null;

  await run('(async () => { D = await loadLive(); })()');
  if (!run('D.ok')) throw new Error('Niet alle data is geladen.');
  // zoals de app het vanochtend zag: zo weet hij wat er vandaag gepland stond, ook als je al getraind hebt
  run('{ const heel = D, dag = ymd(midnight()); D = {...D, acts: D.acts.filter(a => a.date !== dag), runs: D.runs.filter(a => a.date !== dag)}; rebuild(); D = heel; rebuild(); }');
  await run('analyzeRecent()'); run('rebuild()');

  const laatste = run('D.events.filter(e => e.name.startsWith(PFX)).reduce((a, e) => e.date > a ? e.date : a, "")');   // tot hier is je kalender de baas
  const days = {}; let mist = false;
  for (let i = -TERUG; i <= VOORUIT; i++) {
    const ds = run('ymd(addDays(midnight(), ' + i + '))'); A.set('__ds', ds);
    const rec = run('planOf(__v)'), ses = run('(() => { const s = sessionOn(__v); return s && !s.skipped && s.type !== "Vrij" ? planRec(s) : null; })()');
    const plan = ds <= laatste && ds >= today || ds < today ? rec : rec || ses;
    const runs = run('runsOn(__v).map(r => { const e = evalRun(r, vdForRun(r)); return {km: r.km, min: r.min, plan: !!planForRun(r), ex: e ? e.exec : null, ef: e && e.effort ? e.effort.key : null}; })');
    const bike = run('(() => { const b = bikeOn(__v); return b ? {min: b.min} : null; })()'), rides = run('ridesOn(__v).slice(0, 1).map(r => { const e = evalRide(r); return {min: r.min, ex: e ? e.exec : null, ef: e && e.effort ? e.effort.key : null}; })');
    let d = null; const r = runs.find(x => x.plan) || runs[0], sc = x => ({ex: x.ex == null ? null : x.ex, ef: x.ef == null ? null : EFF.indexOf(x.ef), done: true});
    if (plan) d = {...vorm(plan), ...(r ? sc(r) : {})};
    else if (r) d = {k: 'run', big: komma(r.km) + ' km', name: 'Extra run', short: 'Extra run', sub: '', seg: Array.from({length: Math.max(1, Math.round(r.km))}, () => [1, 'easy']), bars: 1, ...sc(r), ex: null};
    else if (bike || rides[0]) d = {k: 'bike', big: Math.round(bike ? bike.min : rides[0].min) + ' min', name: 'Gymfiets', short: 'Gymfiets', sub: 'rustige rit', seg: [[1, 'bike']], bars: 2, ...(rides[0] ? sc(rides[0]) : {})};
    if (d) { days[ds] = d; if (d.done && d.ef == null && i >= -1) mist = true; }
  }
  // een net binnengekomen training is soms nog niet compleet: dan een paar keer opnieuw proberen
  const poging = mist ? (vorige.poging || 0) + 1 : 0;
  return {v: VERSIE, at: (nu ? new Date(nu) : new Date()).toISOString().slice(0, 19) + 'Z', van: run('ymd(addDays(midnight(), ' + -TERUG + '))'), tot: run('ymd(addDays(midnight(), ' + VOORUIT + '))'),
    vac: run('S.vac.map(v => [v.from, v.to])').filter(v => v[1] >= today).map(v => [...v]), days, poging, sig: mist && poging < 6 ? '' : sig};
}
const komma = x => String(Math.round(x*10)/10).replace('.', ',');
const ZONE = {easy: 'easy', steady: 'steady', rec: 'rec', spr: 'spr', tempo: 'fast', thr: 'fast', vo2: 'fast'};
// een training in de vorm die de widget tekent
function vorm(p) {
  const sec = x => x.sec || x.m/1000*(x.rg ? (x.rg[0] + x.rg[1])/2 : 350), min = Math.round(p.steps.reduce((a, x) => a + sec(x), 0)/60), hard = p.steps.filter(x => x.k === 'main' && ['tempo', 'thr', 'vo2'].includes(x.z));
  const seg = p.steps.length === 1 && p.steps[0].m ? Array.from({length: Math.max(1, Math.round(p.steps[0].m/1000))}, () => [1, 'easy']) : p.steps.map(x => [Math.round(sec(x)/6)/10, x.k === 'cool' ? 'easy' : x.test ? 'fast' : ZONE[x.z] || 'easy']);
  const km = p.steps.length === 1 && p.steps[0].m ? komma(p.steps[0].m/1000) + ' km' : null, duur = s => s % 60 ? Math.floor(s/60) + ':' + String(s % 60).padStart(2, '0') + ' min' : s/60 + ' min', base = {seg, bars: 2};
  if (p.type === 'Test') return {k: 'int', big: '5 km', name: '5 km-test', short: 'Test', sub: 'met inlopen en uitlopen', ...base};
  if (p.type === 'Intervallen' && hard.length) return {k: 'int', big: (hard.length > 1 ? hard.length + ' × ' : '') + (hard[0].sec ? duur(hard[0].sec) : komma(hard[0].m/1000) + ' km'), name: p.title.replace(/\s*\d+×.*$/, ''), short: /^VO2/.test(p.title) ? 'VO2max' : /^Drempel/.test(p.title) ? 'Drempel' : 'Intervallen', sub: min + ' minuten', ...base};
  if (p.type === 'Doel') return {k: 'run', big: km || min + ' min', name: 'Doelrun', short: 'Doelrun', sub: 'begin rustig', ...base};
  if (p.type === 'Lang') return {k: 'run', big: km || min + ' min', name: 'Lange duurloop', short: 'Duurloop', sub: 'op praattempo', ...base};
  const n = p.steps.filter(x => x.z === 'spr').length;
  return {k: 'run', big: km || min + ' min', name: n ? 'Rustig, ' + n + ' keer snel' : 'Rustige run', short: 'Rustig', sub: n ? 'met versnellingen' : 'op praattempo', ...base};
}
module.exports = {maak, vorm};

if (require.main === module) (async () => {
  const [van, naar] = process.argv.slice(2), key = (process.env.INTERVALS_KEY || '').trim();
  if (!key) return console.log('Nog geen API key ingesteld (INTERVALS_KEY).');
  let vorige = {}; try { vorige = JSON.parse(fs.readFileSync(van, 'utf8')); } catch (e) {}
  const uit = await maak({key, haal: fetch, vorige});
  if (!uit) return console.log('Niets veranderd.');
  fs.writeFileSync(naar, JSON.stringify(uit)); console.log('Bijgewerkt: ' + Object.keys(uit.days).length + ' dagen.');   // geen inhoud in het logboek, want dat is openbaar
})().catch(e => { console.log('Niet gelukt: ' + String(e.message).replace(/:.*$/s, '')); process.exit(1); });
