/* ========== 8. analyse van een run ==========
   Twee losse vragen:
   - Uitvoering (0-100): deed je wat er stond? Tempo per stap, gelijkmatigheid en of je alles afmaakte. Je hartslag telt hier niet mee.
   - Inspanning (licht, normaal, zwaar, heel zwaar): hoe zwaar was het voor jou? Hartslag tegenover wat normaal is voor jou bij dat tempo
     (gecorrigeerd voor warmte en heuvels), hoeveel je hartslag opliep, en hoe het voelde.
   Zo kan een run waarin je fitter bent nooit een lagere score geven. */

/* ===== rekenen met tijd en afstand ===== */
const flatD = an => an.e || an.d;   // afstand omgerekend naar vlak, als er heuvels waren
function atFn(an, X) {
  const T = an.t, n = T.length;
  return t => {
    if (t <= T[0]) return X[0]; if (t >= T[n-1]) return X[n-1];
    let lo = 0, hi = n-1; while (hi - lo > 1) { const m = (lo+hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    return X[lo] + (t - T[lo]) / ((T[hi] - T[lo]) || 1) * (X[hi] - X[lo]);
  };
}
const dAtFn = an => atFn(an, an.d), fAtFn = an => atFn(an, flatD(an));
function tAtDist(an, dist) {
  const T = an.t, Dd = an.d; let lo = 0, hi = T.length - 1;
  if (Dd[hi] < dist) return null; if (Dd[0] >= dist) return T[0];
  while (hi - lo > 1) { const m = (lo+hi) >> 1; if (Dd[m] >= dist) hi = m; else lo = m; }
  return T[lo] + (dist - Dd[lo]) / ((Dd[hi] - Dd[lo]) || 1) * (T[hi] - T[lo]);
}
// bewegingstijd: een stuk telt alleen als je echt beweegt (minstens 0,6 m/s en geen gat van meer dan 10 s, zoals een auto-pauze)
const MOVC = new WeakMap();
function movInfo(an) {
  let m = MOVC.get(an); if (m) return m;
  const T = an.t, Dd = an.d, mv = [true], mt = [0];
  let vPrev = 0;
  for (let i = 1; i < T.length; i++) {
    const dt = T[i] - T[i-1], dd = Dd[i] - Dd[i-1], ok = dt > 0 && dt <= 10 && dd / dt >= 0.6;
    // na een auto-pauze: alleen het stukje dat je nog liep telt mee, geschat met je tempo van daarvoor
    const part = ok ? dt : dt > 10 && vPrev > 0.6 ? Math.min(dt, dd / vPrev) : 0;
    if (ok) vPrev = dd / dt;
    mv.push(ok); mt.push(mt[i-1] + part);
  }
  m = {mv, mt}; MOVC.set(an, m); return m;
}
function mtAt(an, t) {
  const T = an.t, mt = movInfo(an).mt, n = T.length;
  if (t <= T[0]) return 0; if (t >= T[n-1]) return mt[n-1];
  let lo = 0, hi = n-1; while (hi - lo > 1) { const k = (lo+hi) >> 1; if (T[k] <= t) lo = k; else hi = k; }
  return mt[lo] + (mt[hi] > mt[lo] ? (t - T[lo]) / ((T[hi] - T[lo]) || 1) * (mt[hi] - mt[lo]) : 0);
}
const movSec = (an, t0, t1) => mtAt(an, t1) - mtAt(an, t0);
// het moment waarop je, vanaf t0, sec seconden bewogen hebt
function tAfterMoving(an, t0, sec) {
  const T = an.t, mt = movInfo(an).mt, goal = mtAt(an, t0) + sec; let lo = 0, hi = T.length - 1;
  if (mt[hi] < goal) return null;
  while (hi - lo > 1) { const k = (lo+hi) >> 1; if (mt[k] >= goal) hi = k; else lo = k; }
  return T[lo] + (goal - mt[lo]) / ((mt[hi] - mt[lo]) || 1) * (T[hi] - T[lo]);
}
function hrIn(an, t0, t1) {
  const mv = movInfo(an).mv, v = [];
  for (let i = 0; i < an.t.length; i++) { const t = an.t[i]; if (t < t0) continue; if (t > t1) break; if (mv[i] && an.h[i] > 40) v.push(an.h[i]); }
  return v.length >= 3 ? Math.round(mean(v)) : null;
}

/* ===== waar begint en eindigt elke stap =====
   1. Het originele Garmin-bestand zegt bij elke ronde bij welke stap van de training hij hoort: exact.
   2. Anders zoekt de app de blokken op tempo, met het plan als sjabloon.
   3. Zonder plan: alleen op tempo. */
let PROV = 40;   // grove schatting van je conditie, alleen om te bepalen wat "duidelijk sneller dan rustig" is
function provVdot(runs) {
  const cut = ymd(addDays(midnight(), -56)); let v = 0;
  for (const r of runs) if (r.date >= cut && !isFree(r.date) && r.km >= 3 && r.min >= 12) v = Math.max(v, vdotOf(r.km*1000, r.min));
  const p = prSec(); if (p) v = Math.max(v, vdotOf(5000, p/60));
  return v ? clamp(v, 25, 85) : 40;
}
// snap naar een rondewissel van je horloge (bij voorkeur een stapwissel, niet de automatische ronde per km)
function snapCut(an, t) {
  let best = null; const auto = new Set(an.auto || []);
  for (const c of an.cuts || []) if (!auto.has(c) && Math.abs(c - t) <= 15 && (best == null || Math.abs(c - t) < Math.abs(best - t))) best = c;
  if (best == null) for (const c of an.cuts || []) if (Math.abs(c - t) <= 6 && (best == null || Math.abs(c - t) < Math.abs(best - t))) best = c;
  return best ?? t;
}
// splits de snelheden in een trage en een snelle groep; liggen die 12% uit elkaar, dan ligt de grens ertussen
function fastMask(an, vd) {
  const fAt = fAtFn(an), sp = an.t.map(t => (fAt(t + 12) - fAt(t - 12)) / 24), v = sp.filter(x => x > 1).sort((a,b) => a-b);
  let thr = 1000 / zMid(vd, 'steady');
  if (v.length > 20) {
    let lo = v[Math.floor(v.length*.2)], hi = v[Math.floor(v.length*.9)];
    for (let k = 0; k < 12; k++) { const mid = (lo + hi)/2, a = v.filter(x => x < mid), b = v.filter(x => x >= mid); if (!a.length || !b.length) break; lo = mean(a); hi = mean(b); }
    if (hi >= lo*1.12) thr = Math.max((lo + hi)/2, 1000 / paceAt(vd, Z.easy.p[1]));
  }
  return sp.map(x => x >= thr);
}
// eerste moment na tFrom waarop je minstens 60 s vrijwel aaneen duidelijk sneller loopt (versnellingen van 20 s tellen niet)
function onset(an, mask, tFrom, tTo, need) {
  const T = an.t;
  for (let i = 0; i < T.length; i++) {
    if (T[i] < tFrom || !mask[i]) continue;
    if (T[i] > tTo) return null;
    let lastFast = T[i];
    for (let j = i; j < T.length && T[j] - T[i] <= need + 20; j++) {
      if (mask[j]) { lastFast = T[j]; if (T[j] - T[i] >= need) return T[i]; }
      else if (T[j] - lastFast > 9) break;
    }
  }
  return null;
}
// de blokken van het plan terugvinden: begin op een versnelling, lengte uit het plan
function findBlocks(an, rec) {
  const mains = rec.steps.filter(x => x.k === 'main'), out = [], T = an.t, end = T[T.length-1], dAt = dAtFn(an), mask = fastMask(an, PROV);
  const wu = rec.steps.filter(x => x.k === 'warm').reduce((a, x) => a + (x.sec || 0), 0), off = (rec.steps.find(x => x.k === 'rest') || {}).sec || 0;
  const need = Math.min(60, Math.max(30, Math.min(...mains.map(x => x.sec || 60))*.7));
  let prev = null;
  for (const m of mains) {
    const from = prev == null ? Math.max(60, wu*0.7) : prev + Math.min(15, off*0.3), to = prev == null ? end : prev + off + 120;
    let s = onset(an, mask, from, to, need); if (s == null) break;
    s = snapCut(an, s);
    let e = m.m ? tAtDist(an, dAt(s) + m.m) : tAfterMoving(an, s, m.sec);
    if (e == null || e > end) e = end;
    e = Math.min(snapCut(an, e), end);
    if (e - s < Math.min(60, need)) break;
    out.push({...m, t0: s, t1: e}); prev = e;
  }
  return out;
}
function freeBlocks(an) {
  const T = an.t, mask = fastMask(an, PROV), out = [], mv = movInfo(an).mv; let s = null, last = null;
  const close = () => { if (s != null && movSec(an, s, last) >= 120) out.push({t0: snapCut(an, s), t1: snapCut(an, last)}); s = null; };
  for (let i = 0; i < T.length; i++) {
    if (mask[i]) { if (s == null) s = T[i]; last = T[i]; }
    else if (s != null && mv[i] && movSec(an, last, T[i]) > 30) close();
  }
  close();
  return out;
}
// rondes uit het Garmin-bestand samenvoegen per stap en naast het plan leggen; past het niet, dan null
function garminSteps(an, rec) {
  const L = (an.laps || []).filter(l => l.step != null); if (L.length < 2) return null;
  const G = []; for (const l of L) { const g = G[G.length-1]; if (g && g.step === l.step && l.t0 - g.t1 < 30) g.t1 = Math.max(g.t1, l.t1); else G.push({step: l.step, t0: l.t0, t1: l.t1}); }
  if (G.length > rec.steps.length || G.length < 2) return null;
  const dAt = dAtFn(an);
  let good = 0;
  const steps = G.map((g, i) => { const x = rec.steps[i], got = x.m ? dAt(g.t1) - dAt(g.t0) : movSec(an, g.t0, g.t1), want = x.m || x.sec; if (Math.abs(got - want) <= Math.max(want*.25, x.m ? 60 : 12)) good++; return {...x, t0: g.t0, t1: g.t1}; });
  return good >= Math.max(2, G.length*.6) ? steps : null;
}
let STC = {};
// alle stappen van een run: {src: 'garmin'|'plan'|'tempo', rec, steps:[{k, z, t0, t1, ...}]}
function stepsOf(r) {
  const an = anOf(r.id); if (!an || !an.t || !an.d || an.t.length < 20) return null;
  const key = r.id; if (STC[key]) return STC[key];
  const rec = planForRun(r), T = an.t, t0 = T[0], end = T[T.length-1], dAt = dAtFn(an);
  let steps = null, src = 'tempo';
  if (rec) {
    steps = rec.steps.length > 1 ? garminSteps(an, rec) : null; src = steps ? 'garmin' : 'plan';
    if (!steps && !rec.steps.some(isHard)) {   // rustige run of duurloop: de stappen achter elkaar, tot de versnellingen
      const seq = []; for (const x of rec.steps) { if (x.k !== 'main') break; seq.push(x); }
      let t = t0; steps = [];
      seq.forEach((x, i) => {
        if (t >= end - 30) return;
        let e = x.m ? tAtDist(an, dAt(t) + x.m) : tAfterMoving(an, t, x.sec);
        if (e == null || e > end || rec.steps.length === 1) e = end;
        steps.push({...x, t0: t, t1: e}); t = e;
      });
    } else if (!steps) {
      const B = findBlocks(an, rec), rest = rec.steps.find(x => x.k === 'rest'), cool = rec.steps.filter(x => x.k === 'cool').pop(), warm = rec.steps.find(x => x.k === 'warm'), wu = rec.steps.filter(x => x.k === 'warm').reduce((a, x) => a + (x.sec || 0), 0);
      steps = [];
      if (!B.length) steps.push({k:'warm', z:'easy', rg: warm ? warm.rg : null, t0, t1: end});
      else {
        steps.push({k:'warm', z:'easy', rg: warm ? warm.rg : null, t0, t1: wu && wu < B[0].t0 - t0 ? snapCut(an, t0 + wu) : B[0].t0});
        B.forEach((b, i) => { steps.push(b); const nx = B[i+1]; if (nx) steps.push({...(rest || {k:'rest', z:'rec', rg:null}), t0: b.t1, t1: nx.t0}); });
        steps.push({...(cool || {k:'cool', z:'rec', rg:null}), t0: B[B.length-1].t1, t1: end});
      }
    }
  } else if (!isFree(r.date)) {
    const B = freeBlocks(an); steps = [];
    if (!B.length) steps.push({k:'main', z:'easy', whole: true, t0, t1: end});
    else { let p = t0; B.forEach((b, i) => { if (movSec(an, p, b.t0) >= 300) steps.push({k: i ? 'rest' : 'warm', z:'easy', t0: p, t1: b.t0}); steps.push({k:'main', z: null, t0: b.t0, t1: b.t1}); p = b.t1; }); if (movSec(an, p, end) >= 300) steps.push({k:'cool', z:'easy', t0: p, t1: end}); }
  } else steps = [{k:'main', z:'easy', whole: true, t0, t1: end}];
  steps = steps.filter(s => s.t1 - s.t0 >= 15);
  for (let i = steps.length - 1; i > 0; i--) if (steps[i].k === 'cool' && steps[i-1].k === 'cool') { steps[i-1] = {...steps[i-1], t1: steps[i].t1}; steps.splice(i, 1); }   // laatste rust en uitlopen samen
  return (STC[key] = {src, rec, steps});
}
// de snelle blokken van een run, met echte afstand en bewegingstijd (voor je basis)
function blocksOf(r) {
  const s = stepsOf(r); if (!s) return [];
  const an = anOf(r.id), dAt = dAtFn(an);
  return s.steps.filter(x => x.k === 'main' && !x.whole && (x.z == null || isHard(x))).map(x => ({m: dAt(x.t1) - dAt(x.t0), sec: movSec(an, x.t0, x.t1)}));
}
function kmsOf(an, t0, t1) {
  const dAt = dAtFn(an), d0 = dAt(t0), d1 = dAt(t1), kms = []; let tk = t0;
  for (let k = 1; d0 + k*1000 <= d1 + 5; k++) { const tt = Math.min(tAtDist(an, d0 + k*1000) ?? t1, t1); kms.push({sec: movSec(an, tk, tt), m: 1000, hr: hrIn(an, tk, tt)}); tk = tt; }
  const rest = d1 - (d0 + kms.length*1000);
  if (rest >= 200) kms.push({sec: movSec(an, tk, t1), m: rest, hr: hrIn(an, tk, t1)});
  return kms;
}

/* ===== hartslag tegenover jouw normaal ===== */
const heat = an => an && num(an.temp) ? clamp((an.temp - 15)*.8, 0, 14) : 0;   // warmte: boven 15 °C ongeveer 0,8 slag per graad
// stukjes van een minuut (na de eerste 5 minuten) waarin je tempo ongeveer gelijk bleef, zodat je hartslag kon bijkomen
const CHC = new WeakMap();
function chunksOf(an) {
  let c = CHC.get(an); if (c) return c; c = [];
  const T = an.t, fAt = fAtFn(an), end = T[T.length-1];
  let t = T[0] + 300, prevV = null;
  for (let k = 0; k < 400; k++) {
    const e = tAfterMoving(an, t, 60); if (e == null || e > end) break;
    const v = (fAt(e) - fAt(t)) / 60, hr = hrIn(an, t, e);
    if (hr && v > 1.5 && prevV && Math.abs(v - prevV)/v < 0.08) c.push({t0: t, t1: e, v, hr});
    prevV = v; t = e;
  }
  CHC.set(an, c); return c;
}
// een lijn door tempo en hartslag van je runs in de 8 weken vóór deze dag (nooit uit latere runs), uitschieters tellen niet mee
let BLC = {};
function baselineFor(date) {
  if (BLC[date] !== undefined) return BLC[date];
  const cut = ymd(addDays(parse(date), -56)), used = new Set(); let pts = [];
  for (const r of D.runs) {
    if (r.date < cut || r.date >= date) continue;
    const an = anOf(r.id); if (!an || !an.t || !an.d || an.t.length < 20) continue;
    for (const ch of chunksOf(an)) { pts.push({v: ch.v, hr: ch.hr - heat(an)}); used.add(r.id); }
  }
  if (pts.length < 30 || used.size < 3) return (BLC[date] = null);
  let fit;
  for (let pass = 0; pass < 2; pass++) {
    const mx = mean(pts.map(p => p.v)), my = mean(pts.map(p => p.hr)); let sxy = 0, sxx = 0;
    for (const p of pts) { sxy += (p.v - mx)*(p.hr - my); sxx += (p.v - mx)**2; }
    const b = sxx > 0 ? sxy/sxx : 0; fit = {b, a: my - b*mx, sd: Math.sqrt(sxx/pts.length)};
    if (pass) break;
    const res = pts.map(p => p.hr - fit.a - fit.b*p.v), s = Math.sqrt(mean(res.map(x => x*x))), keep = pts.filter((p, i) => Math.abs(res[i]) <= Math.max(6, 2.5*s));
    if (keep.length === pts.length || keep.length < 30) break; pts = keep;
  }
  const vs = pts.map(p => p.v), vmin = Math.min(...vs), vmax = Math.max(...vs);
  const at = fit.sd < 0.12 || fit.b <= 0 ? v => { const s = pts.filter(p => Math.abs(p.v - v)/v < 0.05).map(p => p.hr); return s.length >= 8 ? mean(s) : null; }
    : v => v >= vmin - 0.25 && v <= vmax + 0.25 ? fit.a + fit.b*v : null;
  return (BLC[date] = {at, runs: used.size});
}
function effEval(an, t0, t1, base) {
  if (!base) return null;
  const w = heat(an), d = [], ex = [], hs = [];
  for (const c of chunksOf(an)) { if (c.t0 < t0 || c.t1 > t1) continue; const e = base.at(c.v); if (e == null) continue; d.push(c.hr - e - w); ex.push(e + w); hs.push(c.hr); }
  return d.length >= 2 ? {diff: Math.round(mean(d)), exp: Math.round(mean(ex)), hr: Math.round(mean(hs)), n: d.length} : null;
}
// drift: hoeveel je hartslag in de tweede helft opliep tegenover je tempo, alleen bij een gelijkmatig stuk van 20 min+
function driftEval(an, t0, t1) {
  const s = Math.max(t0, an.t[0] + 300), len = movSec(an, s, t1); if (len < 1200) return null;
  const ch = chunksOf(an).filter(c => c.t0 >= s && c.t1 <= t1); if (ch.length < 10) return null;
  const vs = ch.map(c => c.v), m = mean(vs); if (Math.sqrt(mean(vs.map(x => (x - m)**2)))/m > 0.1) return null;
  const mid = tAfterMoving(an, s, len/2), fAt = fAtFn(an);
  const ef = (a, b) => { const hr = hrIn(an, a, b), v = (fAt(b) - fAt(a)) / Math.max(1, movSec(an, a, b)); return hr ? v/hr : null; };
  const e1 = ef(s, mid), e2 = ef(mid, t1);
  return e1 && e2 ? {pct: Math.round((e1 - e2)/e1*1000)/10} : null;
}

/* ===== uitvoering ===== */
const SBANDS = [{min:80, n:'Goed', c:'var(--fris)', t:'#d6f5e7'}, {min:55, n:'Redelijk', c:'var(--letop)', t:'#ffefcc'}, {min:0, n:'Laag', c:'var(--moe)', t:'#fde3df'}];
const sband = s => SBANDS.find(b => s >= b.min);
// tempo (omgerekend naar vlak) van gelijke stukken van een stap, op bewegingstijd
function pieces(an, t0, t1, n) {
  const fAt = fAtFn(an), total = movSec(an, t0, t1), out = []; let a = t0;
  for (let i = 1; i <= n; i++) { const b = i === n ? t1 : tAfterMoving(an, t0, total*i/n) ?? t1, sec = movSec(an, a, b), m = fAt(b) - fAt(a); if (sec > 5 && m > 10) out.push({t0: a, t1: b, sec, spk: sec/(m/1000)}); a = b; }
  return out;
}
// punten voor één stap. rg = [snel, langzaam] in s/km
function scoreStep(an, s, type) {
  if (!s.rg || s.k === 'stride') return null;
  const [fast, slow] = s.rg, over = p => Math.max(0, fast - p), under = p => Math.max(0, p - slow);
  if (s.k === 'rest') return {pts: Math.round(lerp(over(s.gspk), [[0,100],[30,60],[60,30]])), why: over(s.gspk) > 15 ? 'fast' : 'ok'};   // te snel herstellen kost wat, langzamer of wandelen mag
  if (isHard(s) || s.z === 'steady') {
    const q = pieces(an, s.t0, s.t1, clamp(Math.round(s.sec/75), 2, 4)).map(x => x.spk), spread = q.length > 1 ? Math.round(Math.max(...q) - Math.min(...q)) : 0;
    const f = s.test ? 0 : over(s.gspk), u = under(s.gspk), un = lerp(spread, [[12,0],[40,25]]);
    return {pts: Math.round(Math.max(0, lerp(f + u, [[0,100],[8,75],[25,0]]) - un)), off: Math.round(f ? -f : u), spread, uneven: Math.round(un), why: f >= 3 ? 'fast' : u >= 3 ? 'slow' : un >= 8 ? 'uneven' : 'ok'};
  }
  // rustig: per stuk van ongeveer 5 minuten. Te snel kost punten, langzamer nauwelijks
  const P = pieces(an, s.t0, s.t1, Math.max(1, Math.round(s.sec/300))); if (!P.length) return null;
  let W = 0, c = 0, fs = 0, ss = 0;
  for (const x of P) { W += x.sec; c += x.sec*Math.min(lerp(over(x.spk), [[0,100],[15,45],[30,0]]), lerp(under(x.spk), [[0,100],[45,85]])); if (over(x.spk) > 3) fs += x.sec; if (under(x.spk) > 3) ss += x.sec; }
  const f = over(s.gspk), u = under(s.gspk);
  return {pts: Math.round(c/W), off: Math.round(f ? -f : u), fastPct: Math.round(100*fs/W), why: fs/W >= .4 ? 'fast' : ss/W >= .6 ? 'slow' : 'ok'};
}
const MAINT = {easy:'Rustig', steady:'Duurtempo', tempo:'Tempo', thr:'Drempel', vo2:'Interval', rec:'Herstel', spr:'Versnelling'};
function evalRun(r, vd) {
  const an = anOf(r.id), so = stepsOf(r); if (!an || !so || !vd) return null;
  const {rec, src} = so, mhr = maxHr(), base = baselineFor(r.date), dAt = dAtFn(an), fAt = fAtFn(an), first = an.t[0], free = isFree(r.date);
  const mains = so.steps.filter(s => s.k === 'main'); let nb = 0, zf = null;
  const B = mains.filter(b => b.z == null);   // blokken zonder plan: de zone die het dichtst bij je tempo ligt
  if (B.length) { const p = mean(B.map(b => movSec(an, b.t0, b.t1)/((fAt(b.t1) - fAt(b.t0))/1000))); zf = ['steady','tempo','thr','vo2'].reduce((b,k) => Math.abs(zMid(vd,k) - p) < Math.abs(zMid(vd,b) - p) ? k : b, 'thr'); }
  const steps = so.steps.map(x0 => {
    const x = {...x0, z: x0.z || zf};
    const sec = movSec(an, x.t0, x.t1), m = dAt(x.t1) - dAt(x.t0), g = fAt(x.t1) - fAt(x.t0), hard = isHard(x);
    const skip = x.k === 'main' && hard ? Math.min(90, (x.t1 - x.t0)/3) : x.t0 - first < 60 && x.t1 - x.t0 >= 420 ? 300 : 30;
    const hr = hrIn(an, x.t0 + skip, x.t1) ?? hrIn(an, x.t0, x.t1);
    const title = x.k === 'warm' ? 'Inlopen' : x.k === 'cool' ? 'Uitlopen' : x.k === 'rest' ? 'Herstel' : x.k === 'stride' ? 'Versnelling'
      : x.test ? '5 km test' : free ? 'Vrije run' : hard || (!rec && !x.whole) ? 'Blok ' + (++nb) : mains.length === 1 ? (rec && rec.type === 'Lang' ? 'Lange duurloop' : rec && rec.type === 'Doel' ? 'Doelrun' : 'Rustige run') : MAINT[x.z];
    const s = {...x, title, sec, dist: m, spk: m > 0 ? sec/(m/1000) : 0, gspk: g > 0 ? sec/(g/1000) : 0, hr, skip, pct: hr && mhr ? hr/mhr*100 : null, zr: Z[x.z || 'easy'].hr,
      eff: x.k === 'main' || x.k === 'warm' ? effEval(an, x.t0, x.t1, base) : null, drift: x.k === 'main' && !hard ? driftEval(an, x.t0, x.t1) : null};
    s.sc = rec ? scoreStep(an, s, rec.type) : null; s.score = s.sc ? s.sc.pts : null;
    return s;
  }).filter(s => s.sec >= 15);
  const M = steps.filter(s => s.k === 'main');
  // afgemaakt: bij blokken hoeveel van elk blok je liep, bij een duurloop de afstand of tijd
  let comp = null, exec = null, tempo = null;
  if (rec) {
    if (rec.steps.some(isHard)) {
      const P = rec.steps.filter(x => x.k === 'main'); let sum = 0;
      P.forEach((p, i) => { const s = M[i]; if (s) { const q = p.m ? s.dist/p.m : s.sec/p.sec; sum += q >= .93 ? 1 : clamp(q, 0, 1); } });
      comp = {unit:'blok', done: M.length, plan: P.length, factor: sum/P.length};
    } else {
      const allM = rec.steps.every(x => x.m), plan = rec.steps.reduce((a, x) => a + (allM ? x.m : x.sec || x.m/1000*(x.rg ? (x.rg[0]+x.rg[1])/2 : 350)), 0), T = an.t;
      const done = allM ? dAt(T[T.length-1]) - dAt(first) : movSec(an, first, T[T.length-1]), q = done/plan;
      comp = {unit: allM ? 'm' : 's', done, plan, factor: q < .95 ? q/.95 : q > 1.1 && rec.type !== 'Doel' ? Math.max(.7, 1 - (q - 1.1)) : 1, long: q > 1.1};
    }
    const avg = L => L.length ? L.reduce((a, s) => a + s.score, 0)/L.length : null, sc = k => steps.filter(s => s.k === k && s.score != null);
    tempo = avg(sc('main')); if (tempo != null) tempo = Math.round(tempo);
    const parts = [[avg(sc('main')), 3*Math.max(1, sc('main').length)], [avg(sc('warm')), 1], [avg(sc('rest')), 1]].filter(p => p[0] != null);
    if (tempo != null) exec = Math.round(parts.reduce((a, [v, w]) => a + v*w, 0)/parts.reduce((a, p) => a + p[1], 0)*comp.factor);
  }
  const eM = M.filter(s => s.eff), nE = eM.reduce((a, s) => a + s.eff.n, 0), wE = k => Math.round(eM.reduce((a, s) => a + s.eff[k]*s.eff.n, 0)/nE);
  const eff = nE ? {diff: wE('diff'), exp: wE('exp'), hr: wE('hr'), n: nE} : effEval(an, first, an.t[an.t.length-1], base);
  const ev = {steps, rec, src, planned: !!rec, exec, tempo, comp, mhr, base, eff, temp: num(an.temp) ? an.temp : null, hilly: !!an.e, te: an.te || null, free,
    drift: M.length === 1 ? M[0].drift : null, isTest: !!(rec && rec.type === 'Test'), interval: !!(rec && rec.type === 'Intervallen'),
    fast: M.filter(s => s.sc && s.sc.why === 'fast').length, slow: M.filter(s => s.sc && s.sc.why === 'slow').length, n: M.length};
  ev.effort = effortOf(ev, r);
  return ev;
}

/* ===== inspanning ===== */
const EFFORT = {licht:{n:'Licht', c:'var(--fris)', t:'#d6f5e7'}, normaal:{n:'Normaal', c:'var(--normaal)', t:'var(--acc2)'}, zwaar:{n:'Zwaar', c:'var(--letop)', t:'#ffefcc'}, heel:{n:'Heel zwaar', c:'var(--moe)', t:'#fde3df'}, voluit:{n:'Voluit', c:'var(--ink)', t:'var(--surf)'}};
const effortKey = p => p <= -1 ? 'licht' : p < 1 ? 'normaal' : p < 2 ? 'zwaar' : 'heel';
// gevoel tegenover wat bij de training hoort: heel licht 2, licht 4, goed 5, zwaar 7, heel zwaar 9
const feelPts = (v, hard) => v == null ? null : hard ? (v >= 8 ? 1 : v <= 3 ? -1 : v <= 4 ? -.5 : 0) : v >= 8 ? 1.5 : v >= 6.5 ? 1 : v <= 3 ? -.5 : 0;
function effortOf(ev, r) {
  if (ev.isTest) return {key:'voluit', parts: []};
  const parts = [], e = ev.eff, v = S.fb[r.id] ?? r.rpe, f = feelPts(v, ev.interval);
  if (e) parts.push({n:'Hartslag', p: e.diff >= 10 ? 2 : e.diff >= 5 ? 1 : e.diff <= -5 ? -1 : 0});
  else {   // nog geen eigen vergelijking: voorlopig tegenover de algemene zone
    const M = ev.steps.filter(s => s.k === 'main' && s.pct != null && s.zr);
    if (M.length && !ev.free) { const o = mean(M.map(s => s.pct > s.zr[1] ? s.pct - s.zr[1] : s.pct < s.zr[0] ? s.pct - s.zr[0] : 0)); parts.push({n:'Hartslag', prov: true, p: o >= 8 ? 2 : o >= 4 ? 1 : o <= -5 ? -1 : 0}); }
  }
  if (ev.drift) parts.push({n:'Drift', p: ev.drift.pct >= 10 ? 1 : ev.drift.pct >= 5 ? .5 : 0});
  if (f != null) parts.push({n:'Gevoel', p: f});
  if (!parts.length) return null;
  const pts = parts.reduce((a, x) => a + x.p, 0);
  return {key: effortKey(pts), pts, parts, prov: parts.some(x => x.prov)};
}
// plus of min voor je zones
function signalOf(ev, r) {
  const M = ev.steps.filter(s => s.k === 'main' && s.rg); if (!M.length) return {sig: 0, why: 'geen blokken'};
  const slowBy = mean(M.map(s => Math.max(0, s.gspk - s.rg[1]))), fastBy = mean(M.map(s => Math.max(0, s.rg[0] - s.gspk))), hd = ev.eff ? ev.eff.diff : null;
  if (hd != null) {
    if (slowBy < 2 && hd <= -5) return {sig: 1, why: 'doeltempo gehaald met een hartslag ' + slagen(hd) + ' lager dan normaal'};
    if (fastBy >= 5 && hd <= 2) return {sig: 1, why: Math.round(fastBy) + ' s/km sneller dan je doel met een normale hartslag'};
    if (slowBy >= 5) return {sig: -1, why: Math.round(slowBy) + ' s/km langzamer dan je doel'};
    if (hd >= 5) return {sig: -1, why: 'hartslag ' + slagen(hd) + ' hoger dan normaal bij dit tempo'};
    return {sig: 0, why: 'doeltempo en hartslag zoals verwacht'};
  }
  const rpe = S.fb[r.id] ?? r.rpe;
  if (fastBy >= 5 && rpe != null && rpe <= 4) return {sig: 1, why: 'sneller dan je doel en het voelde licht'};
  if (slowBy >= 8 || (slowBy >= 5 && rpe != null && rpe >= 7)) return {sig: -1, why: Math.round(slowBy) + ' s/km langzamer dan je doel'};
  return {sig: 0, why: 'nog geen hartslagvergelijking mogelijk'};
}
// je conditie op een eerdere dag, voor trainingen van vóór je huidige basis
function vdAt(date) {
  const cut = ymd(addDays(parse(date), -56)); let v = 0;
  for (const r of D.runs) {
    if (r.date >= date || r.date < cut || isFree(r.date)) continue;
    if (r.km >= 3 && r.min >= 12) v = Math.max(v, vdotOf(r.km*1000, r.min));
    for (const x of blocksOf(r)) if (x.m >= 3000 && x.sec >= 720) v = Math.max(v, vdotOf(x.m, x.sec/60));
  }
  return v ? clamp(v, 20, 85) : null;
}
const vdForRun = b => { const lg = VD && VD.log ? VD.log[b.date] : null; return lg && !lg.before ? lg.vd : VD && VD.from && b.date <= VD.from ? vdAt(b.date) || VD.vd : VD ? VD.vd : null; };
