/* ========== 4. tempo: VDOT (Daniels) en zones ========== */
const vo2 = v => -4.60 + 0.182258*v + 0.000104*v*v;
const pmax = t => 0.8 + 0.1894393*Math.exp(-0.012778*t) + 0.2989558*Math.exp(-0.1932605*t);
const vdotOf = (m, min) => vo2(m/min) / pmax(min);
const paceAt = (vd, p) => { const c = 4.60 + p*vd; const v = (-0.182258 + Math.sqrt(0.182258**2 + 4*0.000104*c)) / (2*0.000104); return 60000 / v; };
const predict = (vd, m) => { let lo = m/600, hi = m/50; for (let i = 0; i < 60; i++) { const mid = (lo+hi)/2; if (vdotOf(m, mid) > vd) lo = mid; else hi = mid; } return (lo+hi)/2*60; };
const thrPace = vd => paceAt(vd, .88);

const Z = {
  rec:   {n:'Herstel',   hr:[55,65],  p:[.55,.62],  c:'var(--rec)',    h:1},
  easy:  {n:'Rustig',    hr:[65,75],  p:[.62,.72],  c:'var(--easy)',   h:2},
  steady:{n:'Duurtempo', hr:[75,82],  p:[.75,.82],  c:'var(--steady)', h:3},
  tempo: {n:'Tempo',     hr:[82,87],  p:[.82,.86],  c:'var(--tempo)',  h:4},
  thr:   {n:'Drempel',   hr:[87,92],  p:[.86,.90],  c:'var(--thr)',    h:5},
  vo2:   {n:'Interval',  hr:[92,97],  p:[.95,1.0],  c:'var(--vo2)',    h:6},
  spr:   {n:'Sprint',    hr:[90,100], p:[1.05,1.12],c:'var(--spr)',    h:7}
};
const HARDZ = ['tempo','thr','vo2','spr'];
let VD = null;
const zPace = z => { if (!VD) return null; const e = z === 'easy' ? VD.easyAdj || 0 : 0; return [paceAt(VD.vd, Z[z].p[0]) + e, paceAt(VD.vd, Z[z].p[1]) + e]; };
const zMid = (vd, z) => (paceAt(vd, Z[z].p[0]) + paceAt(vd, Z[z].p[1])) / 2;
const usePace = z => VD && (S.target === 'pace' || (S.target === 'smart' && HARDZ.includes(z)));
const MARG = {smal:{e:8,h:5}, normaal:{e:15,h:8}, ruim:{e:25,h:12}};
const margOf = z => { const g = MARG[S.margin]; return g ? (HARDZ.includes(z) ? g.h : g.e) : null; };
const CUE = {rec:'Herstel', easy:'Rustig', steady:'Duurtempo', tempo:'Tempo', thr:'Drempel', vo2:'Snel', spr:'Versnelling'};
// doeltempo van een zone: [langzaam, snel] in s/km
function paceRange(z) {
  const [a,b] = zPace(z), m = margOf(z); if (m == null) return [a,b];
  const c = (a+b)/2; return [c+m, c-m];
}
const zoneTarget = z => { if (usePace(z)) { const [a,b] = paceRange(z); return pace(a) + '-' + pace(b) + '/km Pace'; } return Z[z].hr[0] + '-' + Z[z].hr[1] + '% HR'; };
/* stap met een vast tempo (spk = seconden per km), los van je zones */
const fixedRange = x => { const m = margOf(x.z) ?? 10; return [x.spk+m, x.spk-m]; };
const fixedTarget = x => { const [a,b] = fixedRange(x); return pace(a) + '-' + pace(b) + '/km Pace'; };

/* ===== basis: je beste blok, test of run =====
   De snelste van: hele run van 3 km+, blok van 3 km+ en 12 min+, of je ingevulde 5 km-tijd, uit de laatste 8 weken.
   Je beste blok blijft bewaard en telt daarna per week 0,25 VDOT minder mee (ca. 1,5 s/km), tot 20 weken.
   Zo zakken je zones geleidelijk en niet in één keer. */
const prSec = () => { const s = secOf(S.pr5k); return s && s > 600 && s < 3600 ? s : null; };
function baseVdot(runs) {
  const cut = ymd(addDays(midnight(), -56));
  let best = null;
  const cand = (v, src, from, kind) => { if (!best || v > best.v) best = {v, src, from, kind}; };
  for (const r of runs) {
    if (r.date < cut || isFree(r.date)) continue;
    if (r.km >= 3 && r.min >= 12) cand(vdotOf(r.km*1000, r.min), 'je snelste recente run (' + kmFmt(r.km) + ' km op ' + fdate(r.date) + ')', r.date, 'run');
    for (const b of blocksOf(r)) if (b.m >= 3000 && b.sec >= 720) cand(vdotOf(b.m, b.sec/60), 'je ' + kmFmt(Math.round(b.m/100)/10) + ' km-blok van ' + mmss(b.sec) + ' op ' + fdate(r.date), r.date, 'block');
  }
  const p = prSec();
  if (p) { const v = vdotOf(5000, p/60); if (!best || v >= best.v) best = {v, src: 'je 5 km-tijd van ' + mmss(p), from: S.pr5kDate || null, kind: 'pr'}; }
  if (isLive()) {
    const worth = b => { const wk = (midnight() - parse(b.from)) / (7*DAY); return wk > 20 ? 0 : b.v - Math.max(0, wk - 8)*.25; };
    if (best && best.kind === 'block' && best.from && (!S.best || !S.best.from || best.v >= worth(S.best))) S.best = {v: best.v, src: best.src, from: best.from, kind: best.kind};
    if (S.best && S.best.from && (!best || worth(S.best) > best.v)) best = {...S.best, v: worth(S.best), old: (midnight() - parse(S.best.from)) > 56*DAY};
  }
  return best ? {vd: clamp(best.v, 20, 85), src: best.src, from: best.from, kind: best.kind, old: !!best.old, est: best.kind === 'run'} : null;
}
/* ===== zones die meegroeien, pas bij een patroon =====
   Na elke intervaltraining een plus, min of neutraal (signalOf). 2 van de laatste 3 hetzelfde: 0,5 VDOT (ca. 3 s/km) sneller of langzamer.
   Hooguit eens per 14 dagen, totaal tussen -2 en +2. Rustige zone: hartslag bij 2 van de laatste 3 rustige runs 5+ slagen hoger of lager
   dan normaal: 3 s/km, totaal hooguit 9. */
function fitnessVdot(runs) {
  const b = baseVdot(runs); if (!b) return null;
  BLC = {};
  const today = ymd(midnight()), from = b.from || ymd(addDays(planStartDay(), -1)), log = {}, elog = {};
  const cut90 = ymd(addDays(midnight(), -90)), cut = ymd(addDays(midnight(), -42));
  const asc = runs.filter(r => r.date <= today && r.date >= cut90 && !isFree(r.date)).sort((x, y) => x.date + x.time < y.date + y.time ? -1 : 1);
  const quality = r => { const p = planForRun(r); return p && (p.type === 'Intervallen' || p.type === 'Test') ? p : null; };
  let easyAdj = 0, eLast = null, ew = [];
  for (const r of asc) {
    if (r.date < cut || quality(r)) continue;
    const ev = evalRun(r, b.vd); if (!ev || !ev.steps.length || !ev.steps.every(s => s.z === 'easy' || s.z === 'rec' || s.k === 'stride')) continue;
    const e = ev.eff, sig = e ? (e.diff >= 5 ? -1 : e.diff <= -5 ? 1 : 0) : 0, x = {sig, step: 0};
    elog[r.date] = x; ew.push(sig);
    const l3 = ew.slice(-3), ok = !eLast || parse(r.date) - parse(eLast) >= 14*DAY - 1;
    if (ok && l3.filter(v => v < 0).length >= 2 && easyAdj < 9) { easyAdj += 3; x.step = 3; eLast = r.date; ew = []; }
    else if (ok && l3.filter(v => v > 0).length >= 2 && easyAdj > -9) { easyAdj -= 3; x.step = -3; eLast = r.date; ew = []; }
  }
  let adj = 0, last = null, win = [];
  for (const r of asc) {
    const q = quality(r); if (!q || q.type === 'Test') continue;
    const d = r.date, vd = clamp(b.vd + adj, 20, 85);
    if (d <= from) { log[d] = {vd, before: true}; continue; }
    const ev = evalRun(r, vd), v = S.fb[r.id] ?? r.rpe;
    const s = ev ? signalOf(ev, r) : v != null && v <= 4 ? {sig: 1, why: 'het voelde licht'} : {sig: 0, why: 'nog geen data'};
    const x = {vd, sig: s.sig, why: s.why, step: 0}; log[d] = x; win.push(s.sig);
    const l3 = win.slice(-3), dir = l3.filter(t => t > 0).length >= 2 ? 1 : l3.filter(t => t < 0).length >= 2 ? -1 : 0;
    if (!dir) continue;
    if (last && parse(d) - parse(last) < 14*DAY - 1) { x.wait = true; continue; }
    const na = clamp(adj + dir*.5, -2, 2), real = na - adj;
    if (!real) { x.cap = true; continue; }
    adj = na; last = d; x.step = real; win = [];
  }
  return {...b, from, base: b.vd, vd: clamp(b.vd + adj, 20, 85), bonus: adj, log, elog, easyAdj};
}
