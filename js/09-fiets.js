/* ========== 9. fietsen op de gymfiets ==========
   Rustige ritten, alleen in de app: ze gaan nooit naar je kalender of horloge, dus geen piepjes. De gymfiets geeft geen vermogen door,
   dus de app gaat ervan uit dat je het geplande vermogen fietst.
   Rit: 50 min, elke week 5 min langer tot 90 min, in de herstelweek 75%. Rustige fietszone 60-72% van je max.
   Vermogen groeit mee: 2 van de laatste 3 ritten duidelijk makkelijker = +10 W, duidelijk zwaarder = -10 W, hooguit eens per 14 dagen
   en hooguit 50 W van je ingestelde vermogen af. */
const BIKEZ = [60, 72], BSLOPE = 0.4;   // ongeveer 0,4 slag extra per watt
let BK = {w: 150, base: 150, adj: 0, log: {}}, BCACHE = {};
const ridesOn = ds => (D && D.acts ? D.acts : []).filter(a => a.cat === 'fiets' && a.date === ds).sort((a,b) => b.min - a.min);
const bikeZoneBpm = () => maxHr() ? Math.round(BIKEZ[0]*maxHr()/100) + '–' + Math.round(BIKEZ[1]*maxHr()/100) : null;
function bikeMin(mon) {
  const n = Math.max(0, wkDiff(mon, monday(parse(S.bikeFrom || '2026-12-15')))), min = Math.min(90, 50 + 5*n);
  return weekInfo(mon).ph.n === 'Herstel' ? Math.max(30, Math.round(min*.75/5)*5) : min;
}
function bikeWeek(mon) {
  const key = ymd(mon); if (BCACHE[key]) return BCACHE[key];
  const days = S.bikeDays || [], from = S.bikeFrom || '9999', today = ymd(midnight()), min = bikeMin(mon);
  const plan = days.map(d => ymd(addDays(mon, (d + 6) % 7)));
  // ook ritten die eerder gepland stonden op een dag die nu geen fietsdag meer is
  for (let i = 0; i < 7; i++) { const ds = ymd(addDays(mon, i)); if (ds < today && S.bplan[ds] && !plan.includes(ds)) plan.push(ds); }
  const out = plan.sort().filter(ds => ds >= from && !inVac(ds)).map(ds => {
    const p = S.bplan[ds], keep = p && (ds < today || (ds === today && ridesOn(ds).length));
    return {date: ds, type: 'Fiets', title: 'Rustig fietsen', min: keep ? p.min : min, w: keep ? p.w : BK.w};
  });
  return (BCACHE[key] = out);
}
const bikeOn = ds => bikeWeek(monday(parse(ds))).find(x => x.date === ds) || null;
const bikeStatus = b => ridesOn(b.date).length ? 'done' : b.date < ymd(midnight()) ? 'miss' : 'plan';
// eerst het vermogen uit je ritten, dan onthouden wat er gepland stond tot en met vandaag (ook als je de app een week niet opende)
function rebuildBike(today) {
  const from = S.bikeFrom && S.bikeDays.length ? monday(parse(S.bikeFrom)) : null, old = addDays(C.cur, -56);
  if (from) for (let m = from > old ? from : old; m <= C.cur; m = addDays(m, 7)) for (const d of S.bikeDays) {
    const ds = ymd(addDays(m, (d + 6) % 7)); if (ds >= S.bikeFrom && ds < today && !inVac(ds) && !S.bplan[ds]) S.bplan[ds] = {w: S.bikeW, min: bikeMin(m)};
  }
  BCACHE = {}; BK = bikeFit(); BCACHE = {};
  const wk = bikeWeek(C.cur), b = wk.find(x => x.date === today);
  if (b && !ridesOn(today).length) S.bplan[today] = {w: b.w, min: b.min};
  if (!b && S.bplan[today] && !ridesOn(today).length) delete S.bplan[today];
  const cut = ymd(addDays(C.t, -90)); for (const d of Object.keys(S.bplan)) if (d < cut) delete S.bplan[d];
  BCACHE = {};
}
// tijd en hartslag elke 3 s (binnen is er geen afstand)
function summarizeRide(b, det) {
  const a = det.a || {}, st = det.st || {}, T = st.time, H = st.heartrate;
  const out = {date: b.date, ride: true, maxHr: num(a.athlete_max_hr) ? a.athlete_max_hr : null, t: null, h: null};
  if (T && H && T.length > 20) {
    const t = [], h = []; let next = -Infinity;
    for (let i = 0; i < T.length; i++) if (T[i] >= next || i === T.length - 1) { t.push(T[i]); h.push(H[i] > 0 ? H[i] : 0); next = T[i] + 3; }
    out.t = t; out.h = h;
  }
  return out;
}
// gemiddelde hartslag tussen twee tijden; stukken waar je horloge op pauze stond tellen niet mee
function rideHr(an, t0, t1) {
  const v = []; for (let i = 1; i < an.t.length; i++) { const t = an.t[i]; if (t < t0) continue; if (t > t1) break; if (t - an.t[i-1] <= 10 && an.h[i] > 40) v.push(an.h[i]); }
  return v.length >= 5 ? Math.round(mean(v)) : null;
}
// wat is normaal voor jou bij dit vermogen: geplande ritten in de 8 weken ervoor, vanaf minuut 10, omgerekend naar dit vermogen
function rideBase(date, w) {
  const cut = ymd(addDays(parse(date), -56)), pts = [];
  for (const r of (D.acts || [])) {
    const p = S.bplan[r.date];
    if (r.cat !== 'fiets' || r.date >= date || r.date < cut || !p || Math.abs(p.w - w) > 30 || ridesOn(r.date)[0] !== r) continue;
    const an = anOf(r.id); if (!an || !an.t || !an.h) continue;
    const hr = rideHr(an, an.t[0] + 600, an.t[an.t.length-1]); if (hr) pts.push(hr + BSLOPE*(w - p.w));
  }
  return pts.length >= 2 ? {exp: Math.round(mean(pts)), n: pts.length} : null;
}
function evalRide(r) {
  const an = anOf(r.id); if (!an || !an.ride || !an.t || !an.h) return null;
  const plan = S.bplan[r.date] && ridesOn(r.date)[0] === r ? S.bplan[r.date] : null, mhr = maxHr(), T = an.t, start = T[0], end = T[T.length-1];
  let dsec = 0; for (let i = 1; i < T.length; i++) if (T[i] - T[i-1] <= 10) dsec += T[i] - T[i-1];
  const skip = dsec >= 600 ? 300 : 60;
  let W = 0, inn = 0, hi = 0, lo = 0; const hs = [];
  for (let i = 1; i < T.length; i++) {
    const dt = T[i] - T[i-1]; if (T[i] < start + skip || dt > 10 || !(an.h[i] > 40)) continue;
    hs.push(an.h[i]); if (!mhr) continue;
    const p = an.h[i]/mhr*100; W += dt; if (p > BIKEZ[1]) hi += dt; else if (p < BIKEZ[0]) lo += dt; else inn += dt;
  }
  const avg = hs.length ? Math.round(mean(hs)) : null;
  const he = W > 60 ? {avg, pct: avg/mhr*100, inPct: Math.round(100*inn/W), highPct: Math.round(100*hi/W), lowPct: Math.round(100*lo/W)} : null;
  let comp = null;
  if (plan) { const q = dsec/(plan.min*60); comp = {done: dsec, plan: plan.min*60, factor: q < .95 ? q/.95 : q > 1.2 ? Math.max(.7, 1 - (q - 1.2)) : 1}; }
  const steady = rideHr(an, start + 600, end), base = plan && steady ? rideBase(r.date, plan.w) : null;
  const eff = base ? {diff: steady - base.exp, exp: base.exp, hr: steady, n: base.n} : null;
  let drift = null;
  if (dsec >= 1200) { const s = start + 300, mid = s + (end - s)/2, h1 = rideHr(an, s, mid), h2 = rideHr(an, mid, end); if (h1 && h2) drift = {pct: Math.round((1 - h1/h2)*1000)/10, h1, h2}; }
  // per 10 minuten fietstijd (pauzes tellen niet mee)
  const tens = []; let mt = 0, cur = null;
  for (let i = 1; i < T.length; i++) {
    const dt = T[i] - T[i-1]; if (dt > 10) continue; mt += dt;
    const k = Math.floor((mt - 1e-6)/600);
    if (!cur || cur.k !== k) { if (cur) tens.push(cur); cur = {k, m: k*10, v: []}; }
    cur.m2 = Math.round(mt/60); if (an.h[i] > 40) cur.v.push(an.h[i]);
  }
  if (cur) tens.push(cur);
  for (const x of tens) x.hr = x.v.length >= 5 ? Math.round(mean(x.v)) : null;
  if (tens.length > 1 && tens[tens.length-1].m2 - tens[tens.length-1].m < 1) tens.pop();
  // inspanning: tegenover je normaal bij dit vermogen, of voorlopig tegenover de rustige zone
  const parts = [], f = feelPts(S.fb[r.id] ?? r.rpe, false);
  if (eff) parts.push({n:'Hartslag', p: eff.diff >= 10 ? 2 : eff.diff >= 5 ? 1 : eff.diff <= -5 ? -1 : 0});
  else if (he) parts.push({n:'Hartslag', prov: true, p: he.highPct >= 50 ? (he.pct > BIKEZ[1] + 5 ? 2 : 1) : he.lowPct >= 50 ? -1 : 0});
  if (drift) parts.push({n:'Drift', p: drift.pct >= 10 ? 1 : drift.pct >= 5 ? .5 : 0});
  if (f != null) parts.push({n:'Gevoel', p: f});
  const pts = parts.reduce((a, x) => a + x.p, 0), effort = parts.length ? {key: effortKey(pts), pts, parts, prov: parts.some(x => x.prov)} : null;
  return {plan, mhr, he, avg, exec: comp ? Math.round(100*comp.factor) : null, comp, eff, drift, tens, dur: dsec, effort};
}
function rideSignal(ev) {
  const e = ev.eff, he = ev.he, w = ev.plan.w;
  if (e && e.diff <= -5 && !(he && he.highPct >= 50)) return {sig: 1, why: 'hartslag ' + slagen(e.diff) + ' lager dan normaal bij ' + w + ' W'};
  if (e && e.diff >= 5) return {sig: -1, why: 'hartslag ' + slagen(e.diff) + ' hoger dan normaal bij ' + w + ' W'};
  if (he && he.highPct >= 50) return {sig: -1, why: 'hartslag het grootste deel van de rit boven je rustige fietszone'};
  if (!e && he && he.lowPct >= 50) return {sig: 1, why: 'hartslag het grootste deel van de rit onder je rustige fietszone'};
  return {sig: 0, why: e ? 'hartslag normaal voor ' + w + ' W' : he ? 'hartslag in je rustige fietszone' : 'geen hartslag gemeten'};
}
function bikeFit() {
  const base = S.bikeW || 150, log = {}; let adj = 0, last = null, win = [];
  const rides = (D.acts || []).filter(a => a.cat === 'fiets' && S.bplan[a.date] && ridesOn(a.date)[0] === a).sort((a,b) => a.date < b.date ? -1 : 1);
  for (const r of rides) {
    const ev = evalRide(r); if (!ev || (!ev.he && !ev.eff)) continue;
    const s = rideSignal(ev), x = {sig: s.sig, why: s.why, step: 0}; log[r.date] = x;
    if (S.bikeWDate && r.date < S.bikeWDate) { x.old = true; continue; }   // van voor je het vermogen zelf aanpaste
    win.push(s.sig);
    const l3 = win.slice(-3), dir = l3.filter(v => v > 0).length >= 2 ? 1 : l3.filter(v => v < 0).length >= 2 ? -1 : 0;
    if (!dir) continue;
    if (last && parse(r.date) - parse(last) < 14*DAY - 1) { x.wait = true; continue; }
    const na = clamp(adj + dir*10, -50, 50); if (na === adj) { x.cap = true; continue; }
    x.step = na - adj; adj = na; last = r.date; win = [];
  }
  return {w: base + adj, base, adj, log};
}
const bikeAdjTxt = () => 'Je vermogen staat ' + Math.abs(BK.adj) + ' W ' + (BK.adj > 0 ? 'hoger' : 'lager') + ' dan je startwaarde van ' + BK.base + ' W, omdat je ritten vaker duidelijk ' + (BK.adj > 0 ? 'makkelijker' : 'zwaarder') + ' gingen dan normaal.';
function bikeWhy() {
  const z = bikeZoneBpm();
  return 'Rustig en constant trappen, met je hartslag rond ' + (z ? z + ' slagen' : BIKEZ[0] + '–' + BIKEZ[1] + '% van je max') + '. Deze rit staat niet op je horloge, dus er komen geen piepjes: start zelf Bike Indoor.' + (BK.adj ? ' ' + bikeAdjTxt() : '');
}
