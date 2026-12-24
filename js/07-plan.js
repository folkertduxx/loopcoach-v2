/* ========== 7. het plan ==========
   Een plan bestaat uit blokken van weken. Naar het eerste doel: 8 weken die op de doeldatum eindigen. Naar een volgend doel binnen
   8 weken: een lichtere week na de vorige doelrun en daarna meteen door. Zonder doel: gewone blokken van 8 weken met een 5 km-test. */
const PH = [{n:'Basis',m:1,b:false},{n:'Basis',m:1,b:true},{n:'Opbouw',m:1,b:true},{n:'Herstel',m:.75,b:false},{n:'Opbouw',m:1,b:true},{n:'Opbouw',m:1,b:true},{n:'Opbouw',m:1,b:true},{n:'Test',m:.8,b:false}];
const DOEL = {n:'Doel', m:.8, b:false};
const LADDER = [.5625,.625,.6875,.5625,.78,.875,.75,1];
const GQ = [['thr',0],['vo2',0],['thr',1],['thr',0],['thr',2],['vo2',1],['thr',3]];
const goalOk = g => g && g.km > 0 && /^\d{4}-\d{2}-\d{2}$/.test(g.date || '');
const goalList = () => (S.goals || []).filter(goalOk).sort((a,b) => a.date < b.date ? -1 : 1);
const goalWeeks = km => PH.map((p, i) => i === 7 ? {ph: DOEL, q: null} : {ph: p, long: half(km*LADDER[i]), q: GQ[i]});
// weken tussen twee doelen die dicht op elkaar zitten: herstel, opbouw, een rustige laatste week, doel
function bridgeWeeks(n, prevKm, km) {
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    if (i === 0) out.push({ph: {n:'Herstel', m:.75, b:false}, long: half(Math.min(prevKm, km)*.72), q: ['thr',0,true]});
    else if (i === n - 2) out.push({ph: {n:'Opbouw', m:.9, b:false}, long: half(km*.65), q: ['thr',0]});
    else { const f = (i)/(n - 2), a = Math.min(prevKm, km)*.8, z = Math.max(a, km*.88); out.push({ph: {n:'Opbouw', m:1, b:true}, long: half(a + (z - a)*f), q: i % 2 ? ['vo2',1] : ['thr',2]}); }
  }
  return out.concat({ph: DOEL, q: null});
}
let SCH = null;
function schedule() {
  const key = JSON.stringify(S.goals); if (SCH && SCH.key === key) return SCH.list;
  const list = []; let prev = null;
  for (const g of goalList()) {
    const gm = monday(parse(g.date));
    if (!prev) list.push({start: addDays(gm, -49), weeks: goalWeeks(g.km), G: g});
    else {
      const n = wkDiff(gm, prev.gm); if (n <= 0) continue;   // twee doelen in één week: het eerste telt
      const next = addDays(prev.gm, 7);
      if (n < 8) list.push({start: next, weeks: bridgeWeeks(n, prev.g.km, g.km), G: g, bridge: true});
      else {
        if (n > 8) list.push({start: next, weeks: Array.from({length: n - 8}, (_, i) => i === 0 ? {ph: PH[3]} : {ph: PH[i % 7]}), G: null, fill: true});
        list.push({start: addDays(gm, -49), weeks: goalWeeks(g.km), G: g});
      }
    }
    prev = {g, gm};
  }
  SCH = {key, list}; return list;
}
const planStartDay = () => { const L = schedule(); return L.length ? L[0].start : S.planStart ? parse(S.planStart) : monday(midnight()); };
function weekInfo(mon) {
  const L = schedule(), base = planStartDay(), w0 = wkDiff(mon, base);
  if (w0 < 0) {   // weken voor de start van het doelplan
    const wk = Math.max(0, wkDiff(mon, parse(S.planStart || ymd(monday(midnight()))))), i = wk % 8;
    return {wk, i, n: 8, block: 0, start: base, pre: true, goal: false, G: L.length ? L[0].G : null, ph: {...PH[i], n:'Aanloop'}};
  }
  for (let k = 0; k < L.length; k++) {
    const b = L[k], i = wkDiff(mon, b.start); if (i < 0 || i >= b.weeks.length) continue;
    const w = b.weeks[i];
    return {wk: w0, i, n: b.weeks.length, block: k + 1, start: b.start, pre: false, goal: !!b.G, G: b.G, bridge: !!b.bridge, ph: w.ph, long: w.long, q: w.q, weeks: b.weeks.map(x => x.ph.n)};
  }
  // na het laatste doel (of zonder doel): gewone blokken van 8 weken
  const last = L[L.length-1], from = last ? addDays(last.start, 7*last.weeks.length) : base, w = wkDiff(mon, from), i = w % 8;
  const ph = last && w === 0 ? {...PH[3]} : PH[i];
  return {wk: w0, i, n: 8, block: L.length + Math.floor(w/8) + 1, start: addDays(from, 56*Math.floor(w/8)), pre: false, goal: false, G: null, ph, weeks: PH.map((p, j) => last && w < 8 && j === 0 ? 'Herstel' : p.n)};
}
const weekLabel = info => info.pre ? 'voor het doelplan' : 'week ' + (info.i+1) + ' van ' + info.n;

function context(D, R) {
  const t = midnight(), cur = monday(t);
  if (!S.planStart || parse(S.planStart) > cur) { S.planStart = ymd(cur); save(); }
  const full = weekly(D.runs, 3).slice(0,-1).map(w => w.min), last = full[1] || 0, prev = full[0] || 0;
  let base = Math.max(last, prev); const notes = [];
  const fresh = base < 30, actual = base;
  if (fresh) { base = S.startMin; notes.push('Nog weinig loopdata, dus het plan start op ' + S.startMin + ' minuten per week.'); }
  else if (base < S.startMin) { notes.push('Je liep de laatste weken ' + Math.round(base) + ' minuten per week, dus het plan start op je startvolume van ' + S.startMin + ' minuten.'); base = S.startMin; }
  else notes.push('Basis: ' + Math.round(base) + ' minuten per week, het hoogste van je laatste twee volle weken.');
  let f = {fris:1.08, normaal:1.06, letop:1, moe:.85, onbekend:1}[R.key];
  const pct = x => (x > 1 ? '+' : '') + Math.round((x-1)*100) + '%';
  notes.push('Je status is ' + R.label.toLowerCase() + ', dus deze week ' + (f === 1 ? 'gelijk volume.' : pct(f) + ' volume.'));
  if (!fresh && actual >= S.startMin && last < .6*actual && f > .9) { f = .9; notes.push('Vorige week liep je veel minder, dus voorzichtig weer oppakken (' + pct(f) + ').'); }
  const goals = goalList().filter(g => g.date >= ymd(t));
  if (R.key === 'moe') notes.push('Je bent moe: intervallen deze week worden rustige runs' + (goals.length ? ' en de lange run gaat een stap terug.' : '.'));
  if (goals.length) {
    goals.forEach((g, i) => notes.push((i ? 'Daarna: ' : 'Doel: ') + kmFmt(g.km) + ' km op ' + fdate(g.date) + (i ? ', met eerst een lichtere week.' : '. De lange run bouwt daar naartoe op, met een lichtere week 4 en 7.')));
    notes.push('Je tempozones veranderen pas als 2 van je laatste 3 intervaltrainingen hetzelfde patroon laten zien, hooguit eens per twee weken.');
  } else notes.push('Elke vierde week is een herstelweek, de achtste week sluit af met een 5 km-test.');
  for (const v of S.vac) if (v.to >= ymd(t)) notes.push('Vakantie van ' + vacTxt(v) + ': geen trainingen en niets telt als gemist.');
  return {t, cur, base, f, notes};
}
function weekTarget(mon, C) {
  const k = wkDiff(mon, C.cur); if (k < 0) return null;
  let g = 1; for (let j = 1; j <= k; j++) if (weekInfo(addDays(C.cur, 7*j)).ph.b) g *= 1.08;
  return clamp(C.base * (k <= 1 ? C.f : 1) * g * weekInfo(mon).ph.m, 45, 400);
}
function qualityFor(info, k, R, M) {
  if (info.goal) return info.q ? sGoalQ(info, k === 0 && R.key === 'letop') : sSharp();
  const ph = info.ph.n;
  return sQuality(M, k === 0 && R.key === 'letop' ? QLIGHT : (ph === 'Herstel' || ph === 'Test') ? QEASY : Q[info.wk % 3]);
}
const prevLong = info => { const b = schedule()[info.block - 1]; return info.i && b.weeks[info.i-1].long ? b.weeks[info.i-1].long : null; };
function genWeek(mon, C, R) {
  const info = weekInfo(mon), tgt = weekTarget(mon, C), k = wkDiff(mon, C.cur);
  if (tgt == null) return [];
  const days = [...S.days].sort((a,b) => ((a+6)%7) - ((b+6)%7)), n = days.length;
  const runDates = days.map(dow => ymd(addDays(mon, (dow+6)%7)));
  const special = ds => isFree(ds) ? {...S.free[ds], type:'Vrij', blocks:[]} : S.own[ds] ? {...ownSession(S.own[ds]), own: true} : null;
  let out = days.map((dow, pos) => {
    let ds = runDates[pos];
    const role = n === 1 || pos === n-1 ? 'long' : pos === 0 ? 'quality' : 'easy';
    const share = n === 1 ? 1 : n === 2 ? (role === 'long' ? .55 : .45) : role === 'long' ? .4 : role === 'quality' ? .3 : .3/(n-2);
    const M = tgt * share, ph = info.ph.n, near = k <= 1, last = info.goal && ph === 'Doel';
    let s;
    if (info.goal && role === 'long') {
      if (last) { s = sGoalRun(info); const gd = info.G.date; if (gd === ds || !runDates.includes(gd)) ds = gd; }
      else { const back = near && R.key === 'moe', p = prevLong(info); s = sLongKm(back ? (p ? Math.min(info.long, p) : half(info.long*.85)) : info.long, info, back); }
    }
    else if (role === 'long') s = ph === 'Test' ? sTest() : sLong(M, !(near && R.key === 'moe') && ph === 'Opbouw' && info.wk % 2 === 0);
    else if (role === 'easy') s = last ? sEasy(25, false) : sEasy(M, near && R.key === 'fris' && ph !== 'Herstel');
    else if (near && R.key === 'moe') { s = sEasy(last ? 25 : M, false); s.why = 'Je bent moe: de intervallen zijn vervangen door een rustige run.'; }
    else s = qualityFor(info, k, R, M);
    return Object.assign(special(ds) || s, {date: ds, orig: ds, role, info});
  });
  // eigen trainingen en vrije runs op een dag zonder geplande run
  for (let i = 0; i < 7; i++) { const ds = ymd(addDays(mon, i)); if (!out.some(s => s.orig === ds)) { const x = special(ds); if (x) out.push(Object.assign(x, {date: ds, orig: ds, role:'extra', info})); } }
  out = out.filter(s => !inVac(s.orig));
  for (const s of out) {
    if (s.type === 'Vrij') continue;
    if (S.skips[s.orig]) s.skipped = true;
    if (S.moves[s.orig] && !inVac(S.moves[s.orig])) { s.date = S.moves[s.orig]; s.moved = true; }
  }
  out.sort((a,b) => a.date < b.date ? -1 : 1);
  const sq = out.find(s => s.skipped && s.role === 'quality' && !s.own);
  if (sq) {   // overgeslagen intervallen schuiven door naar de volgende rustige run
    const today = ymd(C.t), to = out.find(s => !s.skipped && !s.own && s.role === 'easy' && s.date > sq.date && s.date >= today);
    if (to) Object.assign(to, qualityFor(info, k, R, totalSec(to)/60), {role:'quality', why: 'Je sloeg de intervallen van ' + fdate(sq.date) + ' over, daarom staan ze nu hier.'});
  }
  out.forEach(s => s.min = Math.round(totalSec(s)/60));
  return out;
}

/* ========== toestand ========== */
let D, R, C, WEEKS = {}, SEL = ymd(midnight());
function rebuild() {
  const today = ymd(midnight()), snap = D.empty ? copy(S) : null;   // geen data: onthoud niets van dit lege plan
  for (let pass = 0; pass < 3; pass++) {
    const before = JSON.stringify(S.plans);
    PLC = {}; STC = {}; BLC = {};
    PROV = provVdot(D.runs);
    VD = fitnessVdot(D.runs);
    R = readiness(D.wellness, D.runs);
    C = context(D, R);
    WEEKS = {};
    const info = weekInfo(C.cur), first = info.pre ? C.cur : info.start;
    const end = addDays(info.start, 7*info.n), n2 = weekInfo(end).n;   // dit blok en het volgende
    for (let m = first; m < addDays(end, 7*n2); m = addDays(m, 7)) WEEKS[ymd(m)] = genWeek(m, C, R);
    // onthoud wat er deze week op je horloge stond, tot en met vandaag; na de run verandert het niet meer
    for (const s of allSessions()) {
      if (s.skipped || s.type === 'Vrij' || s.date > today || s.date < ymd(C.cur)) { if (s.skipped && s.date <= today) delete S.plans[s.date]; continue; }
      if (!S.plans[s.date] || (s.date === today && !runsOn(today).length)) S.plans[s.date] = planRec(s);
    }
    const cut = ymd(addDays(C.t, -90));
    for (const d of Object.keys(S.plans)) if (d < cut || isFree(d) || inVac(d)) delete S.plans[d];
    if (JSON.stringify(S.plans) === before) break;
  }
  PLC = {};
  rebuildBike(today);
  if (snap) S = snap;
  save();
}
const allSessions = () => Object.values(WEEKS).flat();
const runsOn = ds => D.runs.filter(r => r.date === ds);
const sessionOn = ds => allSessions().find(s => s.date === ds);
const ownOn = ds => D.events.some(e => e.date === ds && !e.name.startsWith(PFX));
function sesStatus(s) {
  if (s.skipped) return 'skip';
  if (runsOn(s.date).length) return 'done';
  return s.date < ymd(C.t) ? 'miss' : 'plan';
}
const mkClass = s => { if (!s) return 'none'; const x = sesStatus(s); if (x !== 'plan') return x; return s.type === 'Intervallen' ? 'q' : s.type === 'Lang' || s.type === 'Doel' ? 'l' : s.type === 'Test' ? 't' : 'e'; };

/* ========== naar je kalender en horloge ==========
   Alleen als versie 2 mag schrijven (S.write) en alle data vers is (D.ok). */
function pushable() {
  const t = ymd(C.t), end = ymd(addDays(C.t, 13)), ranToday = runsOn(t).length > 0;
  return allSessions().filter(s => s.type !== 'Vrij' && !s.skipped && s.date >= t && s.date <= end && !(s.date === t && ranToday) && !ownOn(s.date));
}
const evName = s => PFX + s.title + (s.sub ? ' ' + s.sub : '');
const sigOf = L => JSON.stringify(L.map(s => [s.date, s.title, toText(s)]));
async function push() {
  if (!S.write) throw new Error('Versie 2 staat in de kijkstand en verstuurt nog niets.');
  if (!D.ok) throw new Error('Niet alle data is geladen, dus er is niets verstuurd.');
  const L = pushable();
  const evs = L.map(s => ({category:'WORKOUT', type:'Run', start_date_local: s.date + 'T00:00:00', name: evName(s), description: toText(s), external_id: 'loopcoach-' + s.date}));
  const made = evs.length ? await api('/events/bulk?upsert=true', {method:'POST', body: evs}) : [];
  const idOf = ds => { const e = (made || []).find(x => x && String(x.start_date_local || '').slice(0,10) === ds) || D.events.find(x => x.date === ds && x.name.startsWith(PFX)); return e ? e.id : null; };
  const keep = new Set(L.map(s => s.date)), t = ymd(C.t);
  const stale = D.events.filter(e => e.name.startsWith(PFX) && !keep.has(e.date) && (e.date > t || (e.date === t && !runsOn(t).length)));
  for (const e of stale) if (e.id != null) await api('/events/' + e.id, {method:'DELETE'});
  D.events = D.events.filter(e => !stale.includes(e) && !(e.name.startsWith(PFX) && keep.has(e.date))).concat(evs.map(e => ({id: idOf(e.start_date_local.slice(0,10)), date: e.start_date_local.slice(0,10), name: e.name, text: e.description})));
  S.lastSig = sigOf(L); save();
  return {n: evs.length, removed: stale.length};
}
async function autoPush(msg) {
  if (!isLive() || !S.write || !S.auto || S.lastSig === sigOf(pushable())) { if (msg) toast(msg); return; }
  if (!D.ok) { toast((msg ? msg + '. ' : '') + 'Niet alle data is geladen, dus er is nog niets verstuurd.'); return; }
  try { const r = await push(); toast((msg ? msg + ' · ' : '') + r.n + ' trainingen naar Garmin gestuurd'); renderPlan(); }
  catch(e) { showMsg(esc(e.message), 'err'); }
}
// kijkstand: wat zou versie 2 sturen, en is dat gelijk aan wat er nu in je kalender staat? Tot 5 s/km verschil telt als gelijk.
function compareCal() {
  const t = ymd(C.t), ev = D.events.filter(e => e.name.startsWith(PFX) && e.date >= t), last = ev.reduce((a, e) => e.date > a ? e.date : a, '');
  const same = (a, b) => a && b && a.steps.length === b.steps.length && a.steps.every((x, i) => { const y = b.steps[i]; return x.z === y.z && Math.abs((x.m || 0) - (y.m || 0)) < 60 && (x.m || Math.abs((x.sec || 0) - (y.sec || 0)) < 5) && !x.rg === !y.rg && (!x.rg || x.rg.every((v, j) => Math.abs(v - y.rg[j]) <= 5)); });
  const rows = pushable().filter(s => s.date <= last).map(s => { const e = ev.find(x => x.date === s.date); return {date: s.date, mine: s.title + (s.sub ? ' ' + s.sub : ''), other: e ? e.name.replace(PFX, '') : null, ok: !!e && same(recFromText(e.name, e.text), recFromText(evName(s), toText(s)))}; });
  for (const e of ev) if (!rows.some(r => r.date === e.date) && !(e.date === t && runsOn(t).length)) rows.push({date: e.date, mine: null, other: e.name.replace(PFX, ''), ok: false});
  return {rows: rows.sort((a, b) => a.date < b.date ? -1 : 1), last};
}
