/* ========== 6. hoe fris ben je: score 0-100 ==========
   HRV 35, slaap 25, rusthartslag 20, gevoel 20 punten. Ontbreekt een onderdeel, dan tellen de andere zwaarder.
   Vorm telt pas mee vanaf fitheid 15 en geeft alleen aftrek onder -20. Adem je 's nachts duidelijk sneller dan normaal
   (vaak een vroeg teken van ziek worden), dan gaan er 10 tot 20 punten af.
   0-24 moe, 25-49 let op, 50-74 normaal, 75-100 fris. */
const STATUS_ORDER = ['moe','letop','normaal','fris'];
const STATUS_LABEL = {moe:'Moe', letop:'Let op', fris:'Fris', normaal:'Normaal', onbekend:'Nieuw'};
const FORM_MIN_CTL = 15;
const nOk = a => a.filter(x => x != null && !isNaN(x) && x > 0).length;
const feelWord = a => a <= 3 ? 'heel licht' : a <= 4.5 ? 'licht' : a <= 6 ? 'goed' : a <= 8 ? 'zwaar' : 'heel zwaar';
const bandOf = s => s >= 75 ? 'fris' : s >= 50 ? 'normaal' : s >= 25 ? 'letop' : 'moe';
function readiness(W, runs) {
  const w = W.filter(x => x.ctl != null && x.atl != null), last = w[w.length-1];
  const yday = ymd(addDays(midnight(), -1)), today = ymd(midnight());
  const parts = [], L28 = W.slice(-28);
  // HRV: gemiddelde van 7 dagen tegenover je normaal (28 dagen)
  const h28 = L28.map(x => x.hrv), hrv7 = mean(W.slice(-7).map(x => x.hrv)), hrv28 = mean(h28);
  if (hrv7 && hrv28 && nOk(h28) >= 4) {
    const d = (hrv7/hrv28 - 1)*100;
    parts.push({n:'HRV', max:35, f: lerp(d, [[-20,0],[0,.75],[5,1]]), txt: 'HRV ' + Math.round(hrv7) + ' ms, ' + (Math.abs(d) < 3 ? 'normaal voor jou' : Math.round(Math.abs(d)) + '% ' + (d < 0 ? 'onder' : 'boven') + ' je normaal')});
  } else parts.push({n:'HRV', max:35, f:null, txt:'Nog geen HRV-data van je horloge'});
  // slaap: afgelopen nacht (slaapscore, anders slaapduur)
  const sl = W.slice().reverse().find(x => x.date >= yday && (x.sleepScore > 0 || x.sleepSecs > 0));
  if (sl) {
    const when = sl.date === today ? 'afgelopen nacht' : 'de nacht ervoor';
    if (sl.sleepScore > 0) parts.push({n:'Slaap', max:25, f: lerp(sl.sleepScore, [[45,0],[75,.68],[90,1]]), txt: 'Slaapscore ' + Math.round(sl.sleepScore) + ' ' + when});
    else { const h = sl.sleepSecs/3600, m = Math.round(sl.sleepSecs/60); parts.push({n:'Slaap', max:25, f: lerp(h, [[5,0],[7,.7],[8,1]]), txt: Math.floor(m/60) + ':' + pad(m%60) + ' uur geslapen ' + when}); }
  } else parts.push({n:'Slaap', max:25, f:null, txt:'Geen slaapdata van afgelopen nacht'});
  // rusthartslag (of anders je hartslag in je slaap): laatste 3 dagen tegenover je normaal (28 dagen)
  const useSleep = nOk(L28.map(x => x.rhr)) < 4 && nOk(L28.map(x => x.sleepHr)) >= 4, key3 = useSleep ? 'sleepHr' : 'rhr', nm = useSleep ? 'Hartslag in je slaap' : 'Rusthartslag';
  const r28 = L28.map(x => x[key3]), rhr3 = mean(W.slice(-3).map(x => x[key3])), rhr28 = mean(r28);
  if (rhr3 && rhr28 && nOk(r28) >= 4) {
    const d = rhr3 - rhr28, rd = Math.round(d);
    parts.push({n:nm, max:20, f: lerp(d, [[-2,1],[0,.75],[7,0]]), txt: nm + ' ' + Math.round(rhr3) + ', ' + (Math.abs(rd) < 1 ? 'normaal voor jou' : slagen(rd) + ' ' + (d > 0 ? 'hoger' : 'lager') + ' dan normaal')});
  } else parts.push({n:'Rusthartslag', max:20, f:null, txt:'Nog geen rusthartslag van je horloge'});
  // gevoel: je laatste 3 runs van de afgelopen 10 dagen
  const cut = ymd(addDays(midnight(), -10));
  const fbs = runs.filter(x => x.date >= cut).map(x => S.fb[x.id] ?? x.rpe).filter(x => x != null).slice(0,3), avg = mean(fbs);
  if (avg != null) parts.push({n:'Gevoel', max:20, f: lerp(avg, [[4,1],[5,.75],[7,.35],[9,0]]), txt: (fbs.length > 1 ? 'Je laatste ' + fbs.length + ' runs voelden gemiddeld ' : 'Je laatste run voelde ') + feelWord(avg)});
  else parts.push({n:'Gevoel', max:20, f:null, txt:'Nog geen feedback op recente runs'});
  parts.forEach(p => { if (p.f != null) p.pts = p.max * p.f; });
  const on = parts.filter(p => p.f != null), max = on.reduce((a,p) => a + p.max, 0);
  let score = max ? on.reduce((a,p) => a + p.pts, 0) / max * 100 : null;
  // vorm: alleen bij genoeg geschiedenis, en alleen aftrek als hij echt diep zit
  let form = null, tsb = null;
  if (last) {
    tsb = last.ctl - last.atl;
    if (last.ctl < FORM_MIN_CTL) form = {on:false, pen:0, txt:'Vorm ' + signed(tsb) + ' telt nog niet mee: te weinig geschiedenis (fitheid ' + Math.round(last.ctl) + ', telt mee vanaf ' + FORM_MIN_CTL + ')'};
    else {
      const pen = clamp(-tsb - 20, 0, 25);
      form = {on:true, pen, txt: pen > 0 ? 'Vorm ' + signed(tsb) + ': je vermoeidheid ligt ver boven je fitheid' : 'Vorm ' + signed(tsb) + ': goede balans tussen training en herstel'};
      if (score == null) score = 75;
      score -= pen;
    }
  }
  // ademhaling in je slaap: gemiddelde van de laatste 2 nachten tegenover de 4 weken ervoor
  let breath = null;
  const rAll = L28.filter(x => x.resp > 0), rNew = rAll.filter(x => x.date >= ymd(addDays(midnight(), -1))), rOld = rAll.filter(x => !rNew.includes(x));
  if (rNew.length && rOld.length >= 7) {
    const now = mean(rNew.map(x => x.resp)), norm = mean(rOld.map(x => x.resp)), d = now - norm, pen = d >= 1.5 ? lerp(d, [[1.5,10],[3,20]]) : 0;
    breath = {pen, txt: 'Ademhaling in je slaap ' + fmt1(now) + ' per minuut, ' + (pen ? fmt1(d) + ' hoger dan normaal: dat kan betekenen dat je ziek wordt' : 'normaal voor jou')};
    if (score != null) score -= pen;
  }
  if (score != null) score = Math.round(clamp(score, 0, 100));
  const key = score == null ? 'onbekend' : bandOf(score);
  const reasons = on.map(p => p.txt + '.').concat(form ? [form.txt + (form.pen ? ' (−' + Math.round(form.pen) + ' punten).' : '.')] : [], breath && breath.pen ? [breath.txt + ' (−' + Math.round(breath.pen) + ' punten).'] : []);
  if (!reasons.length) reasons.push('Nog geen data. Na een paar nachten en runs weet de coach meer.');
  return {key, label: STATUS_LABEL[key], score, parts, form, breath, reasons, tsb, ctl: last?.ctl, atl: last?.atl, hrv: hrv7, rhr: rhr3};
}
function weekly(runs, n) {
  const m0 = monday(midnight()), out = [];
  for (let k = n-1; k >= 0; k--) {
    const s = ymd(addDays(m0, -7*k)), e = ymd(addDays(m0, -7*k + 7)), rs = runs.filter(r => r.date >= s && r.date < e);
    out.push({start: parse(s), min: rs.reduce((a,r)=>a+r.min,0), km: rs.reduce((a,r)=>a+r.km,0), n: rs.length, current: k === 0});
  }
  return out;
}
const weekOf = (runs, mon) => { const s = ymd(mon), e = ymd(addDays(mon, 7)), rs = runs.filter(r => r.date >= s && r.date < e); return {min: rs.reduce((a,r)=>a+r.min,0), km: rs.reduce((a,r)=>a+r.km,0), n: rs.length, runs: rs}; };
