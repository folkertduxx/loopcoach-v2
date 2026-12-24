/* ========== 2. data van intervals.icu ==========
   - Verzoeken gaan met minstens 150 ms ertussen (de server staat er 10 per seconde toe) en worden bij een storing twee keer opnieuw geprobeerd.
   - De laatste goede data staat op de telefoon, dus de app is meteen gevuld.
   - D.ok is alleen waar als alles vers binnen is. Zonder D.ok gaat er nooit iets naar de kalender. */
let nextAt = 0;
async function slot() { const now = Date.now(), at = Math.max(now, nextAt); nextAt = at + 150; if (at > now) await wait(at - now); }
async function req(path, opt = {}) {
  let last;
  for (let n = 0; n < (opt.tries || 3); n++) {
    if (n) await wait(n === 1 ? 1200 : 3500);
    await slot();
    let r;
    try {
      r = await fetch('https://intervals.icu/api/v1' + path, {
        method: opt.method || 'GET',
        headers: {'Authorization': 'Basic ' + btoa('API_KEY:' + S.apiKey.trim()), ...(opt.body ? {'Content-Type': 'application/json'} : {})},
        body: opt.body ? JSON.stringify(opt.body) : undefined
      });
    } catch(e) { last = new Error('Kan intervals.icu niet bereiken. Check je internet en je API key.'); continue; }
    if (r.ok) return opt.raw ? r.arrayBuffer() : (r.headers.get('content-type') || '').includes('json') ? r.json() : null;
    const t = await r.text().catch(() => '');
    last = new Error('intervals.icu gaf fout ' + r.status + (r.status === 401 || r.status === 403 ? ' (klopt je API key?)' : '') + (t ? ': ' + t.slice(0,140) : ''));
    last.status = r.status;
    if (r.status !== 429 && r.status < 500) break;   // een echte weigering: opnieuw proberen helpt niet
  }
  throw last;
}
const api = (path, opt) => req('/athlete/' + encodeURIComponent(S.athlete || '0') + path, opt);

const CKEY = 'lc2_cache', HIST = 120;   // dagen activiteiten terug
const mapWell = x => ({date: x.id, ctl: x.ctl, atl: x.atl, hrv: x.hrv, rhr: x.restingHR, sleepScore: x.sleepScore, sleepSecs: x.sleepSecs, sleepHr: x.avgSleepingHR, resp: x.respiration, vo2max: x.vo2max});
const mapEvent = e => ({id: e.id, date: String(e.start_date_local || '').slice(0,10), name: e.name || '', text: e.description || ''});
function mapAthlete(a) {
  const ss = a && Array.isArray(a.sportSettings) ? a.sportSettings.find(x => (x.types || []).includes('Run')) : null;
  return {name: a && a.name || '', noThreshold: !!ss && !ss.threshold_pace, maxHr: ss && num(ss.max_hr) && ss.max_hr > 120 ? ss.max_hr : null};
}
const build = (p, extra) => {
  const acts = (p.acts || []).slice().sort(byNewest);
  return {acts, runs: acts.filter(a => a.cat === 'run'), wellness: p.wellness || [], events: p.events || [], noThreshold: !!(p.ath && p.ath.noThreshold), maxHr: p.ath ? p.ath.maxHr : null, ts: null, ok: false, errors: [], ...extra};
};
const cached = () => { const c = readStore(CKEY); return c && c.key === S.apiKey.slice(-4) + S.athlete ? c : null; };
async function loadLive() {
  const t = midnight(), old = cached() || {};
  const parts = {
    acts: () => api('/activities?oldest=' + ymd(addDays(t,-HIST)) + '&newest=' + ymd(addDays(t,1))).then(a => (a || []).map(mapAct)),
    wellness: () => api('/wellness?oldest=' + ymd(addDays(t,-42)) + '&newest=' + ymd(t)).then(w => (w || []).map(mapWell).sort((a,b) => a.date < b.date ? -1 : 1)),
    events: () => api('/events?oldest=' + ymd(addDays(t,-62)) + '&newest=' + ymd(addDays(t,20)) + '&category=WORKOUT').then(e => (e || []).map(mapEvent)),
    ath: () => api('').then(mapAthlete)
  };
  const got = {}, errors = [];
  await Promise.all(Object.entries(parts).map(([k, f]) => f().then(v => { got[k] = v; }, e => { errors.push({k, e}); got[k] = old[k]; })));
  const ok = !errors.some(x => x.k !== 'ath');   // zonder accountgegevens kan het plan gewoon door
  if (!errors.length) writeStore(CKEY, {key: S.apiKey.slice(-4) + S.athlete, ts: Date.now(), ...got});
  return build(got, {ok, errors, ts: ok ? Date.now() : old.ts || null, empty: !got.acts});
}

/* sporten */
const CAT = {run:{n:'Hardlopen', c:'#1546c8'}, kracht:{n:'Kracht', c:'#c25a00'}, fiets:{n:'Fietsen', c:'#0f8f5e'}, overig:{n:'Overig', c:'#66738f'}};
const TYPENL = {Run:'Hardlopen', VirtualRun:'Hardlopen binnen', TrailRun:'Trailrun', WeightTraining:'Kracht', Ride:'Fietsen', VirtualRide:'Fietsen binnen', GravelRide:'Gravel', MountainBikeRide:'Mountainbike', EBikeRide:'E-bike', Walk:'Wandelen', Hike:'Hiken', Swim:'Zwemmen', Yoga:'Yoga', Workout:'Training', Rowing:'Roeien', Elliptical:'Crosstrainer', Crossfit:'Crossfit', HighIntensityIntervalTraining:'HIIT'};
const catOf = t => /Run/i.test(t) ? 'run' : /Weight|Strength|Crossfit|HighIntensity|HIIT/i.test(t) ? 'kracht' : /Ride|Cycl/i.test(t) ? 'fiets' : 'overig';
const typeNl = t => TYPENL[t] || String(t || 'Activiteit').replace(/([a-z])([A-Z])/g, '$1 $2');
const byNewest = (a,b) => (a.date + a.time) < (b.date + b.time) ? 1 : -1;
function mapAct(a) {
  const type = a.type || 'Other', sd = String(a.start_date_local || '');
  return {id: a.id, date: sd.slice(0,10), time: sd.slice(11,16), type, cat: catOf(type), name: a.name || typeNl(type),
    km: (a.distance || 0)/1000, min: (a.moving_time || a.elapsed_time || 0)/60,
    hr: a.average_heartrate || null, hrmax: a.max_heartrate || null, load: a.icu_training_load ?? null,
    rpe: a.icu_rpe ?? a.perceived_exertion ?? null, kcal: a.calories || null, elev: a.total_elevation_gain || null};
}

/* ========== details per training ========== */
function normStreams(r) {
  const o = {}, arr = Array.isArray(r) ? r : r && typeof r === 'object' ? Object.entries(r).map(([type, data]) => ({type, data})) : [];
  for (const s of arr) if (s && s.type && s.type !== 'latlng' && Array.isArray(s.data) && s.data.length) o[s.type] = s.data;
  return o;
}
const ACTD = {};
async function getDetail(b) {
  if (ACTD[b.id]) return ACTD[b.id];
  if (!isLive()) return (ACTD[b.id] = demoDetail(b));
  const id = encodeURIComponent(b.id);
  const [a, st] = await Promise.all([
    req('/activity/' + id + '?intervals=true'),
    req('/activity/' + id + '/streams.json?types=time,distance,heartrate,velocity_smooth,altitude,cadence,watts,temp').catch(() => [])
  ]);
  return (ACTD[b.id] = {a: a || {}, st: normStreams(st)});
}
// weerbericht dat intervals.icu bij een buitentraining bewaart, bijvoorbeeld "Overcast, 8°C, wind 12 km/h"
function weatherTemp(txt) {
  const m = String(txt || '').replace('−', '-').match(/(-?\d+(?:[.,]\d+)?)\s*°\s*([CF])/); if (!m) return null;
  const v = parseFloat(m[1].replace(',', '.')); return Math.round((m[2] === 'F' ? (v - 32)/1.8 : v)*10)/10;
}

/* Samenvatting per run op de telefoon (lc2_an): elke 3 s tijd, afstand en hartslag, bij heuvels ook de afstand omgerekend naar vlak,
   de rondewissels, de stappen uit het originele Garmin-bestand en de buitentemperatuur. */
const AN_KEY = 'lc2_an', AN_V = 1, ANDEMO = {};
let AN = (() => { const x = readStore(AN_KEY); return x && x.v === AN_V && x.d ? x.d : {}; })();
const anBox = () => isLive() ? AN : ANDEMO;
const anOf = id => anBox()[id] || null;
function saveAn() {
  if (!isLive()) return;
  const cut = ymd(addDays(midnight(), -75));
  for (const k of Object.keys(AN)) if (!AN[k] || !AN[k].date || AN[k].date < cut) delete AN[k];
  writeStore(AN_KEY, {v: AN_V, d: AN});
}
// energie per meter bij een helling (Minetti, 2002), tegenover vlak
const hillCost = g => { g = clamp(g, -.3, .3); return clamp((155.4*g**5 - 30.4*g**4 - 43.3*g**3 + 46.3*g**2 + 19.5*g + 3.6)/3.6, .6, 2.2); };
function flatDistance(T, Dd, A) {
  const n = T.length, sm = [], W = 15;   // hoogte over 30 s gladstrijken, anders telt meetruis als helling
  let i0 = 0, i1 = 0, sum = 0;
  for (let i = 0; i < n; i++) { while (i1 < n && T[i1] <= T[i] + W) sum += A[i1++]; while (T[i0] < T[i] - W) sum -= A[i0++]; sm.push(sum/(i1 - i0)); }
  let up = 0; for (let i = 1; i < n; i++) if (sm[i] > sm[i-1]) up += sm[i] - sm[i-1];
  const m = Dd[n-1] - Dd[0]; if (m < 500 || up/(m/1000) < 5) return null;   // minder dan 5 m stijgen per km: vlak genoeg
  const e = [0];
  for (let i = 1; i < n; i++) { const dd = Dd[i] - Dd[i-1]; let j = i - 1; while (j > 0 && T[i] - T[j] < 15) j--; const dx = Dd[i] - Dd[j], g = dx > 15 ? (sm[i] - sm[j])/dx : 0; e.push(e[i-1] + dd*hillCost(g)); }
  return e.map(x => Math.round(x));
}
function summarize(b, det, more = {}) {
  const a = det.a || {}, st = det.st || {}, T = st.time, Dd = st.distance, H = st.heartrate, A = st.altitude;
  const out = {date: b.date, maxHr: num(a.athlete_max_hr) ? a.athlete_max_hr : null, t: null, d: null, h: null, cuts: [], auto: [], laps: more.laps || null, te: more.te || null, temp: more.temp ?? null, fit: more.fit || null};
  if (T && Dd && T.length === Dd.length && T.length > 20) {
    const t = [], d = [], h = [], al = []; let next = -Infinity, last = 0, la = null;
    for (let i = 0; i < T.length; i++) {
      if (num(Dd[i])) last = Dd[i]; if (A && num(A[i])) la = A[i];
      if (T[i] >= next || i === T.length - 1) { t.push(T[i]); d.push(Math.round(last)); h.push(H && H[i] > 0 ? H[i] : 0); al.push(la); next = T[i] + 3; }
    }
    out.t = t; out.d = d; out.h = h;
    if (la != null) { const f = al.find(x => x != null), e = flatDistance(t, d, al.map(x => x ?? f)); if (e) out.e = e; }
  }
  const iv = Array.isArray(a.icu_intervals) ? a.icu_intervals : [], cuts = new Set();
  if (T) for (const x of iv) {
    if (num(x.start_index) && num(T[x.start_index])) cuts.add(T[x.start_index]);
    if (num(x.end_index) && num(T[x.end_index])) { cuts.add(T[x.end_index]); if (num(x.distance) && Math.abs(x.distance - 1000) <= 10) out.auto.push(T[x.end_index]); }
  }
  out.cuts = [...cuts].sort((p,q) => p-q);
  return out;
}
let noWeather = false;   // weerbericht niet bereikbaar: deze sessie niet meer proberen
async function fetchRun(r) {
  const id = encodeURIComponent(r.id), more = {}, rec = planOf(r.date);
  const [a, st] = await Promise.all([req('/activity/' + id + '?intervals=true'), req('/activity/' + id + '/streams.json?types=time,distance,heartrate,altitude')]);
  // extra's: lukt er één niet, dan gaat de analyse gewoon door zonder
  if (!/Virtual/i.test(r.type) && !noWeather) try { const w = await req('/activity/' + id + '/weather-summary', {tries: 1}); more.temp = weatherTemp(w && w.description); } catch(e) { if (!e.status) noWeather = true; }
  if (rec && rec.steps.length > 1) {
    try { const f = readFit(await gunzip(await req('/activity/' + id + '/file', {raw: true, tries: 1}))); more.laps = f.laps; more.te = f.te; more.fit = f.laps.some(l => l.step != null) ? 'stappen' : f.laps.length ? 'rondes' : 'leeg'; }
    catch(e) { more.fit = 'fout: ' + String(e && e.message || e).slice(0, 80); }
  }
  return summarize(r, {a: a || {}, st: normStreams(st)}, more);
}
let anBusy = false;
async function analyzeRecent() {
  if (anBusy || !D || !D.acts) return false;
  anBusy = true;
  const cut = ymd(addDays(midnight(), -56)), box = anBox(), live = isLive();
  const todo = D.runs.filter(r => r.date >= cut && r.min >= 10 && !box[r.id]).slice(0, 30)
    .concat(D.acts.filter(r => r.cat === 'fiets' && r.date >= cut && r.min >= 10 && !box[r.id] && S.bplan[r.date]).slice(0, 15));
  let changed = false, n = 0;
  for (const r of todo) {
    if (live && todo.length > 2) $('#hsync').textContent = 'training ' + (++n) + ' van ' + todo.length + ' lezen';
    try {
      box[r.id] = !live ? (r.cat === 'fiets' ? summarizeRide(r, demoDetail(r)) : summarize(r, demoDetail(r), demoDetail(r).more))
        : r.cat === 'fiets' ? summarizeRide(r, {a: {}, st: normStreams(await req('/activity/' + encodeURIComponent(r.id) + '/streams.json?types=time,heartrate'))}) : await fetchRun(r);
      changed = true;
    } catch(e) {}
  }
  if (changed) saveAn();
  $('#hsync').textContent = '';
  anBusy = false;
  return changed;
}
function maxHr() {
  if (D && num(D.maxHr)) return D.maxHr;
  const v = Object.values(anBox()).map(x => x && x.maxHr).filter(num);
  return v.length ? Math.max(...v) : null;
}
