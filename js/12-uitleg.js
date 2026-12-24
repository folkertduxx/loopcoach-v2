/* ========== 12. analyse in beeld en de schermen met uitleg ========== */
let RES = null;
const tileBtn = (label, val, sub, B, key) => '<button class="atile" data-res="' + key + '" style="--tc:' + B.c + ';--tt:' + B.t + '"><span class="al">' + label + '</span><b>' + val + '</b><span class="as">' + sub + '</span></button>';
const plain = c => ({c, t:'var(--surf)'});
const NEUTRAL = plain('var(--ink)'), GREY = plain('var(--mute)');
const effTxt = d => d >= 5 ? slagen(d) + ' hoger dan normaal' : d <= -5 ? slagen(d) + ' lager dan normaal' : 'normaal voor jou';
const effTile = (e, what, prov) => e ? tileBtn('Hartslag', signed(e.diff) || '0', e.diff ? 'slagen, ' + (Math.abs(e.diff) < 5 ? 'normaal' : e.diff > 0 ? 'hoger dan normaal' : 'lager dan normaal') : 'precies normaal', plain(e.diff <= -5 ? 'var(--fris)' : e.diff >= 10 ? 'var(--moe)' : e.diff >= 5 ? 'var(--letop)' : 'var(--normaal)'), what) : prov ? tileBtn('Hartslag', prov, 'gemiddeld', NEUTRAL, what) : '';
const tempoDir = (s, test) => !s.sc ? '' : s.sc.why === 'uneven' ? 'ongelijkmatig' : Math.abs(s.sc.off) >= 3 ? Math.abs(s.sc.off) + ' s/km te ' + (s.sc.off < 0 ? 'snel' : 'langzaam') : s.sc.why === 'fast' ? 'soms te snel' : 'op tempo';
// één zin per vraag: deed je wat er stond, en wat kostte het
function conclusion(ev) {
  const p = [], M = ev.steps.filter(s => s.k === 'main');
  if (ev.planned) {
    if (ev.comp.factor < 1 && !ev.comp.long) p.push(ev.comp.unit === 'blok' ? (ev.comp.done < ev.comp.plan ? 'Je liep ' + ev.comp.done + ' van de ' + ev.comp.plan + ' blokken.' : 'Je maakte niet elk blok af.') : 'Je liep ' + (ev.comp.unit === 'm' ? fmt1(ev.comp.done/1000) + ' van de ' + kmFmt(ev.comp.plan/1000) + ' km.' : mmss(ev.comp.done) + ' van de ' + mmss(ev.comp.plan) + '.'));
    else if (ev.comp.long && ev.comp.factor < 1) p.push('Je liep duidelijk verder dan gepland. Dat kost extra herstel.');
    const un = M.filter(s => s.sc && s.sc.why === 'uneven').length;
    if (M.length) p.push(ev.isTest ? '' : ev.fast*2 >= ev.n && ev.fast ? (ev.interval ? 'Je blokken gingen sneller dan je doel. Hou wat over voor het laatste blok.' : 'Je liep vaak sneller dan bedoeld. Rustig is echt rustig.') : ev.slow*2 >= ev.n && ev.slow ? (ev.interval ? 'Je blokken gingen langzamer dan je doel.' : 'Je liep rustiger dan gepland, dat is prima.') : un*2 >= ev.n && un ? 'Je gemiddelde tempo klopte, maar je liep ongelijkmatig.' : 'Je tempo zat goed.');
  }
  const E = ev.effort, e = ev.eff;
  if (ev.isTest) p.push('Bij een test ga je voluit, dus je inspanning zegt hier niets over vermoeidheid.');
  else if (E) {
    const f = (E.parts.find(x => x.n === 'Gevoel') || {}).p || 0, dr = ev.drift && ev.drift.pct >= 5;
    p.push({licht:'Het kostte je minder dan normaal.', normaal:'Het kostte je ongeveer wat je zou verwachten.', zwaar:'Het kostte je meer dan normaal.', heel:'Het kostte je veel meer dan normaal, dus doe de komende dagen rustig aan.'}[E.key]);
    if (e && Math.abs(e.diff) >= 5) p.push('Je hartslag was ' + effTxt(e.diff) + ' bij dit tempo.' + (e.diff >= 5 ? ' Dat kan komen door vermoeidheid of ziek worden.' : ''));
    else if (e && f < 1 && !dr) p.push('Je hartslag was normaal voor jou.');
    if (dr) p.push('In de tweede helft liep je hartslag ' + fmt1(ev.drift.pct) + '% op.');
    if (f >= 1) p.push('Je gaf aan dat het zwaar voelde' + (e && Math.abs(e.diff) < 5 && !dr ? ', je hartslag was wel normaal.' : '.'));
    if (E.prov) p.push('Dit is nog voorlopig: na een paar runs vergelijkt de app met jouw normaal.');
  }
  return p.filter(Boolean).join(' ');
}
function stepLine(s, ev) {
  const p = [];
  if (s.rg) p.push('doel ' + pace(s.rg[0]) + '–' + pace(s.rg[1]) + (s.sc ? ', ' + tempoDir(s) : ''));
  if (s.hr) p.push('hartslag ' + s.hr + (s.eff && s.k === 'main' && Math.abs(s.eff.diff) >= 5 ? ', ' + effTxt(s.eff.diff) : ''));
  return p.join(' · ');
}
const stepTitle = s => s.title + ' · ' + mmss(s.sec) + (s.dist >= 150 && s.spk ? ' op ' + pace(s.spk) : '');
function analysisHtml(b) {
  const ev = evalRun(b, vdForRun(b)), lg = VD && VD.log ? VD.log[b.date] : null;
  RES = ev ? {id: b.id, b, ev, lg} : null;
  if (!ev || !ev.steps.length) return '';
  const M = ev.steps.filter(s => s.k === 'main'), E = ev.effort, avg = b.hr ? Math.round(b.hr) : null;
  let h = '<div class="dsec"><h3>Analyse <small>' + (ev.free ? 'alleen hartslag' : ev.planned ? 'tegenover je plan' : 'geen plan voor deze run') + '</small></h3><div class="atiles">';
  if (ev.exec != null) h += tileBtn('Uitvoering', ev.exec, sband(ev.exec).n.toLowerCase(), sband(ev.exec), 'T');
  if (E) h += tileBtn('Inspanning', '<span class="word">' + EFFORT[E.key].n + '</span>', ev.isTest ? 'hoort bij een test' : E.prov ? 'voorlopig' : 'tegenover jouw normaal', EFFORT[E.key], 'E');
  if (ev.planned && M.length) { const off = ev.isTest || ev.interval ? Math.round(mean(M.map(s => s.sc ? s.sc.off : 0))) : M[0].sc ? M[0].sc.off : 0, sp = mean(M.map(s => s.spk)); h += tileBtn('Tempo', pace(sp), M[0].rg ? (Math.abs(off) >= 3 ? Math.abs(off) + ' s te ' + (off < 0 ? 'snel' : 'langzaam') : ev.fast*2 >= ev.n && ev.fast ? 'soms te snel' : 'op tempo') : 'per km', NEUTRAL, 'T'); }
  h += effTile(ev.eff, 'E', avg);
  if (!ev.planned && ev.drift) h += tileBtn('Drift', fmt1(ev.drift.pct) + '%', ev.drift.pct < 5 ? 'goed' : ev.drift.pct <= 10 ? 'matig' : 'hoog', plain(ev.drift.pct < 5 ? 'var(--fris)' : ev.drift.pct <= 10 ? 'var(--letop)' : 'var(--moe)'), 'E');
  h += '</div><p class="sm" style="margin:10px 0 4px">' + esc(conclusion(ev)) + '</p>';
  if (!ev.free) h += ev.steps.map((s, i) => s.k === 'stride' || (s.k === 'rest' && ev.rec) ? '' : '<button class="rrow" data-res="' + i + '"><span class="rb" style="background:' + (s.score != null ? sband(s.score).c : 'var(--normaal)') + '">' + (s.score != null ? s.score : s.eff ? signed(s.eff.diff) || '0' : '–') + '</span><span class="rtx"><b>' + esc(stepTitle(s)) + '</b><span>' + esc(cap(stepLine(s, ev))) + '</span></span><span class="chev">›</span></button>').join('');
  return h + '</div>';
}
/* ===== uitlegschermen ===== */
function scaleBar(s) {
  const B = sband(s), seq = SBANDS.slice().reverse(), W = [55, 25, 20];
  return '<div class="rs-scale static" style="--sc:' + B.c + '" aria-hidden="true"><span class="rs-track">' + seq.map((x, i) => '<i style="flex:' + W[i] + ';background:' + (x === B ? x.c : x.t) + '"></i>').join('') +
    '<b class="rs-mk" style="transition:none;left:clamp(0px, calc(' + s + '% - 8px), calc(100% - 16px))"></b></span><span class="rs-labs">' + seq.map((x, i) => '<span style="flex:' + W[i] + '"' + (x === B ? ' class="on"' : '') + '>' + x.n + '</span>').join('') + '</span></div>';
}
const bigNum = (s, c, unit) => '<div class="num" style="font-size:40px;line-height:1;margin-top:10px;color:' + c + '">' + s + (unit ? '<span class="mute" style="font-size:18px;font-weight:600"> ' + unit + '</span>' : '') + '</div>';
const partRow = (n, v, txt, bar, c) => '<div class="rsp' + (v == null ? ' off' : '') + '"><div class="r"><b>' + n + '</b><span>' + (v == null ? '–' : v) + '</span></div>' + (bar != null ? '<div class="bar"><i style="width:' + clamp(bar, 0, 100) + '%;background:' + (c || sband(bar).c) + '"></i></div>' : '') + '<div class="xs mute" style="margin-top:6px">' + txt + '</div></div>';
const ptsTxt = p => p > 0 ? 'zwaarder' : p < 0 ? 'lichter' : 'normaal';
const driftRow = (d, p) => d ? partRow('Drift · ' + ptsTxt(p || 0), fmt1(d.pct) + '%', 'Hoeveel je hartslag in de tweede helft opliep tegenover je tempo. Onder de 5% is goed, 5 tot 10% matig, daarboven liep je waarschijnlijk te hard voor deze afstand.') : '';
function hrRow(ev) {
  const e = ev.eff, P = ev.effort && ev.effort.parts.find(x => x.n === 'Hartslag');
  return partRow('Hartslag' + (P ? ' · ' + ptsTxt(P.p) : ''), e ? signed(e.diff) + ' slagen' : null, e ? 'Bij dit tempo zit je normaal rond ' + e.exp + ', nu ' + e.hr + '. Vergeleken met je eigen runs in de 8 weken hiervoor' + (ev.temp != null ? ', bij ' + Math.round(ev.temp) + ' °C' + (ev.temp > 15 ? ' (warmte is meegerekend)' : '') : '') + '. Vanaf 5 slagen telt het verschil.'
    : ev.base ? 'Te weinig stukken met een gelijkmatig tempo om te vergelijken.' : 'Nog te weinig runs met hartslag. Tot die tijd vergelijkt de app met je algemene hartslagzone.');
}
const feelRow = (ev, b) => { const v = S.fb[b.id] ?? b.rpe, P = ev.effort && ev.effort.parts.find(x => x.n === 'Gevoel'); return partRow('Gevoel' + (P ? ' · ' + ptsTxt(P.p) : ''), v == null ? null : RPEL[rpeIdx(v)], v == null ? 'Vul op Vandaag in hoe je run voelde, dan telt dat mee.' : 'Tegenover wat bij deze training hoort.'); };
function kmTable(b, s) {
  const K = kmsOf(anOf(b.id), s.t0, s.t1); if (K.length < 2) return '';
  const ps = K.filter(k => k.m >= 900).map(k => k.sec/(k.m/1000)), spread = ps.length > 1 ? Math.round(Math.max(...ps) - Math.min(...ps)) : 0;
  return '<div class="rsp"><div class="r"><b>Per km</b><span class="xs mute" style="font-weight:600">' + (spread ? spread + ' s/km verschil' : '') + '</span></div><table class="tb"><tr><th>Km</th><th>Tempo</th><th>Doel</th><th>HS</th></tr>' +
    K.map((k, i) => { const kp = k.sec/(k.m/1000), dv = s.rg ? (kp < s.rg[0] ? Math.round(s.rg[0] - kp) : kp > s.rg[1] ? -Math.round(kp - s.rg[1]) : 0) : null;
      return '<tr><td>' + (k.m < 900 ? fmt1(i + k.m/1000) : i + 1) + '</td><td><b>' + pace(kp) + '</b></td><td class="' + (dv == null ? '' : !dv ? 'ok' : dv > 0 ? 'fast' : 'slow') + '">' + (dv == null ? '–' : !dv ? 'binnen doel' : Math.abs(dv) + ' s ' + (dv > 0 ? 'te snel' : 'te langzaam')) + '</td><td>' + (k.hr ?? '–') + '</td></tr>'; }).join('') + '</table></div>';
}
function planEffect(ev, lg, r) {
  if (ev.free) return 'Vrije run: telt niet mee voor je tempozones.';
  if (ev.isTest) return VD && VD.from === r.date ? 'Deze test is nu de basis voor je zones.' : 'Een test telt mee als basis voor je zones.';
  if (lg && lg.before) return 'Deze training was vóór je huidige basis, dus telt niet mee voor je zones.';
  if (lg && lg.sig != null) return (lg.sig > 0 ? 'Een plus voor je zones: ' : lg.sig < 0 ? 'Een min voor je zones: ' : 'Neutraal voor je zones: ') + lg.why + '.' +
    (lg.step ? ' Dit was de tweede van je laatste drie trainingen met hetzelfde patroon, dus je zones gingen ongeveer ' + Math.abs(Math.round(thrPace(lg.vd) - thrPace(lg.vd + lg.step))) + ' s/km ' + (lg.step > 0 ? 'sneller' : 'langzamer') + '.' : lg.wait ? ' Je zones zijn minder dan twee weken geleden al aangepast, dus ze blijven nog even gelijk.' : ' Je zones veranderen pas bij 2 van de laatste 3 trainingen met hetzelfde patroon.');
  const x = VD && VD.elog ? VD.elog[r.date] : null;
  if (x) return (x.sig > 0 ? 'Een plus voor je rustige zone: hartslag duidelijk lager dan normaal.' : x.sig < 0 ? 'Een min voor je rustige zone: hartslag duidelijk hoger dan normaal.' : 'Neutraal voor je rustige zone.') + (x.step ? ' Je rustige tempo ging daardoor 3 s/km ' + (x.step > 0 ? 'langzamer' : 'sneller') + '.' : '');
  return '';
}
const SRC = {garmin:'De stappen komen uit je Garmin-bestand.', plan:'De app heeft de stappen gevonden op je tempo en je plan.', tempo:''};
function openAnalysis(key) {
  if (!RES || !RES.ev) return;
  const {ev, b, lg} = RES, sub = 'Analyse · ' + fdate(b.date), M = ev.steps.filter(s => s.k === 'main'); let h;
  const foot = '<p class="sm" style="margin:12px 0 4px">' + esc(planEffect(ev, lg, b)) + '</p>';
  if (key === 'T' && ev.exec != null) {
    h = sheetHead('Uitvoering: ' + sband(ev.exec).n.toLowerCase(), sub) + bigNum(ev.exec, sband(ev.exec).c, '/100') + scaleBar(ev.exec) + '<p class="sm" style="margin:10px 0 6px">Deed je wat er stond? Je hartslag telt hier niet mee.</p>' +
      partRow('Tempo', ev.tempo, ev.isTest ? 'Bij een test telt alleen of je onder je doel bleef en gelijkmatig liep.' : ev.interval ? 'Gemiddeld tempo per blok en hoe gelijkmatig je liep. Binnen je doel is 100, elke seconde erbuiten kost ongeveer 3 punten.' : 'Per stuk van 5 minuten. Te snel kost punten, rustiger dan gepland bijna niet.', ev.tempo) +
      partRow('Afgemaakt', Math.round(ev.comp.factor*100) + '%', ev.comp.unit === 'blok' ? ev.comp.done + ' van de ' + ev.comp.plan + ' blokken gevonden.' : (ev.comp.unit === 'm' ? fmt1(ev.comp.done/1000) + ' van de ' + kmFmt(ev.comp.plan/1000) + ' km.' : mmss(ev.comp.done) + ' van de ' + mmss(ev.comp.plan) + '.') + (ev.comp.long && ev.comp.factor < 1 ? ' Meer dan 10% extra kost ook punten.' : ''), ev.comp.factor*100) +
      (ev.steps.some(s => s.k === 'rest' && s.score != null) ? partRow('Herstel tussen de blokken', Math.round(mean(ev.steps.filter(s => s.k === 'rest').map(s => s.score))), 'Alleen te snel herstellen kost punten. Wandelen mag.', mean(ev.steps.filter(s => s.k === 'rest').map(s => s.score))) : '') + foot +
      '<p class="note">De kern telt 3 keer, inlopen en herstel 1 keer, uitlopen niet. Vanaf 80 is goed, 55 tot 79 redelijk. ' + SRC[ev.src] + (ev.hilly ? ' Heuvels zijn omgerekend naar vlak tempo.' : '') + '</p>';
  } else if (key === 'E' || key === 'T') {
    const E = ev.effort, X = E ? EFFORT[E.key] : null;
    h = sheetHead(X ? 'Inspanning: ' + X.n.toLowerCase() : 'Hartslag', sub) + '<p class="sm" style="margin:10px 0 6px">' + (ev.isTest ? 'Bij een test ga je voluit, dus een hoge hartslag hoort erbij.' : 'Hoe zwaar was het voor jou, tegenover wat normaal is bij dit tempo?') + '</p>' + hrRow(ev) +
      (ev.isTest ? '' : driftRow(ev.drift, (E && E.parts.find(x => x.n === 'Drift') || {}).p)) + (ev.isTest ? '' : feelRow(ev, b)) + foot + (ev.mhr ? '<p class="note">Je maximale hartslag staat op ' + ev.mhr + '.</p>' : '');
  } else {
    const s = ev.steps[+key]; if (!s) return;
    h = sheetHead(esc(s.title), sub) + (s.score != null ? bigNum(s.score, sband(s.score).c, '/100') + scaleBar(s.score) : '') + '<p class="sm" style="margin:10px 0 6px">' + esc(stepTitle(s)) + '.</p>' +
      (s.rg ? partRow('Tempo', pace(s.spk), 'Je doel was ' + pace(s.rg[0]) + '–' + pace(s.rg[1]) + '. ' + (s.sc ? cap(tempoDir(s)) + '.' : 'Te kort om te beoordelen.') + (Math.abs(s.gspk - s.spk) >= 3 ? ' Omgerekend naar vlak liep je ' + pace(s.gspk) + '.' : '') + (s.sc && s.sc.fastPct ? ' ' + s.sc.fastPct + '% van de tijd te snel.' : '')) : '') +
      (s.sc && s.sc.spread != null ? partRow('Gelijkmatig', s.sc.spread + ' s/km', 'Verschil tussen je snelste en langzaamste stuk van dit blok.' + (s.sc.uneven ? ' Dat kost ' + s.sc.uneven + ' punten.' : ' Prima.')) : '') +
      (s.hr ? partRow('Hartslag', s.hr, (s.pct ? Math.round(s.pct) + '% van je max. ' : '') + (s.eff ? 'Normaal voor jou bij dit tempo: ' + s.eff.exp + '.' : '')) : '') + driftRow(s.drift) + kmTable(b, s) +
      (s.k === 'cool' ? '<p class="note">Uitlopen telt niet mee voor je score.</p>' : '');
  }
  $('#sheetBody').innerHTML = '<button class="backbtn" data-resback="1">‹ ' + esc(b.name) + '</button>' + h;
  $('#sheet').scrollTop = 0; setTimeout(() => { const x = $('#sheet .xbtn'); if (x) x.focus(); }, 30);
}

/* ===== rit op de gymfiets ===== */
function rideConclusion(ev) {
  const p = [], E = ev.effort;
  if (ev.plan && ev.comp && ev.comp.factor < 1) p.push(ev.comp.done < ev.comp.plan ? 'Je fietste ' + mmss(ev.comp.done) + ' van de ' + mmss(ev.comp.plan) + '.' : 'Je fietste duidelijk langer dan gepland.');
  if (E) p.push({licht:'Het kostte je minder dan verwacht.', normaal:'Het bleef rustig, zoals bedoeld.', zwaar:'Het kostte je meer dan bedoeld voor een rustige rit.', heel:'Het was veel te zwaar voor een rustige rit.'}[E.key]);
  if (ev.eff) p.push('Je hartslag was ' + effTxt(ev.eff.diff) + ' bij ' + ev.plan.w + ' W.'); else if (ev.plan) p.push('Na twee ritten vergelijkt de app met jouw normaal bij dit vermogen.');
  if (ev.drift && ev.drift.pct >= 5) p.push('In de tweede helft liep je hartslag ' + fmt1(ev.drift.pct) + '% op.');
  return p.join(' ');
}
function rideHtml(b) {
  const ev = evalRide(b); RES = ev ? {id: b.id, b, ride: ev} : null;
  if (!ev || !ev.avg) return '';
  const E = ev.effort;
  return '<div class="dsec"><h3>Analyse <small>' + (ev.plan ? 'tegenover je plan' : 'geen plan voor deze rit') + '</small></h3><div class="atiles">' +
    (ev.exec != null ? tileBtn('Uitvoering', ev.exec, Math.round(ev.comp.done/60) + ' van ' + ev.plan.min + ' min', sband(ev.exec), 'R') : '') +
    (E ? tileBtn('Inspanning', '<span class="word">' + EFFORT[E.key].n + '</span>', E.prov ? 'voorlopig' : 'tegenover jouw normaal', EFFORT[E.key], 'R') : '') +
    (ev.plan ? tileBtn('Vermogen', ev.plan.w + ' W', 'gepland', plain(CAT.fiets.c), 'R') : '') + (ev.eff ? effTile(ev.eff, 'R') : tileBtn('Hartslag', ev.avg, ev.mhr ? Math.round(ev.avg/ev.mhr*100) + '% van je max' : 'gemiddeld', NEUTRAL, 'R')) +
    '</div><p class="sm" style="margin:10px 0 4px">' + esc(rideConclusion(ev)) + '</p></div>';
}
function openRide() {
  if (!RES || !RES.ride) return;
  const ev = RES.ride, b = RES.b, lg = BK.log[b.date], E = ev.effort, P = n => (E && E.parts.find(x => x.n === n) || {}).p || 0;
  const z = ev.mhr ? Math.round(BIKEZ[0]*ev.mhr/100) + '–' + Math.round(BIKEZ[1]*ev.mhr/100) : BIKEZ[0] + '–' + BIKEZ[1] + '%';
  let h = sheetHead(E ? 'Inspanning: ' + EFFORT[E.key].n.toLowerCase() : 'Analyse', 'Rit · ' + fdate(b.date)) + '<p class="sm" style="margin:10px 0 6px">' + esc(rideConclusion(ev)) + '</p>';
  if (ev.plan) h += partRow('Uitvoering', ev.exec, mmss(ev.comp.done) + ' van de ' + mmss(ev.comp.plan) + ' op ' + ev.plan.w + ' W. De gymfiets geeft je vermogen niet door, dus de app gaat ervan uit dat je dit hebt gefietst.', ev.exec);
  if (ev.he) h += partRow('Hartslag · ' + ptsTxt(P('Hartslag')), ev.eff ? signed(ev.eff.diff) + ' slagen' : ev.he.avg, (ev.eff ? 'Bij ' + ev.plan.w + ' W zit je normaal rond ' + ev.eff.exp + ', nu ' + ev.eff.hr + '. ' : '') + 'Je rustige fietszone is ' + z + '. ' + ev.he.inPct + '% van de tijd in de zone, ' + ev.he.highPct + '% erboven, ' + ev.he.lowPct + '% eronder.');
  if (ev.drift) h += partRow('Drift · ' + ptsTxt(P('Drift')), fmt1(ev.drift.pct) + '%', 'Je hartslag ging van gemiddeld ' + ev.drift.h1 + ' in de eerste helft naar ' + ev.drift.h2 + ' in de tweede. Onder de 5% is goed.');
  if (ev.tens.length > 1) h += '<div class="rsp"><div class="r"><b>Per 10 minuten</b></div><table class="tb"><tr><th>Minuten</th><th>HS</th><th>Zone</th></tr>' + ev.tens.map(x => { const p = x.hr && ev.mhr ? x.hr/ev.mhr*100 : null; return '<tr><td>' + x.m + '–' + x.m2 + '</td><td><b>' + (x.hr ?? '–') + '</b></td><td class="' + (p == null ? '' : p > BIKEZ[1] ? 'slow' : 'ok') + '">' + (p == null ? '–' : p > BIKEZ[1] ? 'te hoog' : p < BIKEZ[0] ? 'lager' : 'in zone') + '</td></tr>'; }).join('') + '</table></div>';
  if (ev.plan && lg) h += '<p class="sm" style="margin:12px 0 4px">' + esc((lg.sig > 0 ? 'Een plus voor je vermogen: ' : lg.sig < 0 ? 'Een min voor je vermogen: ' : 'Neutraal voor je vermogen: ') + lg.why + '.' +
    (lg.old ? ' Deze rit was van voor je je vermogen zelf aanpaste, dus hij telt niet meer mee.' : lg.step ? ' Je vermogen ging daardoor ' + Math.abs(lg.step) + ' W ' + (lg.step > 0 ? 'omhoog' : 'omlaag') + '.' : lg.wait ? ' Je vermogen is minder dan twee weken geleden al aangepast.' : lg.cap ? ' Je vermogen staat al 50 W van je startwaarde af.' : ' Je vermogen verandert pas bij 2 van de laatste 3 ritten met hetzelfde patroon.')) + '</p>';
  $('#sheetBody').innerHTML = '<button class="backbtn" data-resback="1">‹ ' + esc(b.name) + '</button>' + h;
  $('#sheet').scrollTop = 0;
}

/* ===== status ===== */
const STATUS_EFFECT = {
  fris: 'Je plan gaat door zoals gepland.', normaal: 'Je plan gaat door zoals gepland.',
  letop: 'Deze week doe je bij de intervallen één herhaling minder.',
  moe: 'Deze week worden de intervallen rustige runs en gaat je lange run een stap terug.',
  onbekend: 'Na een paar nachten met je horloge en een paar runs weet de coach meer.'
};
function openReadiness() {
  const row = p => p.f == null ? partRow(p.n, null, esc(p.txt) + (R.score == null ? '.' : '. Telt niet mee, de andere onderdelen tellen zwaarder.')) : partRow(p.n, Math.round(p.pts) + '/' + p.max, esc(p.txt), p.f*100, 'var(--acc)');
  const f = R.form, br = R.breath;
  const scale = '<div class="rs-scale static" id="shScale" style="--sc:' + statusColor(R.key) + '" aria-hidden="true">' + $('.rs-scale').innerHTML.replace(/ id="[^"]*"/g, '') + '</div>';
  openSheet(sheetHead('Status: ' + esc(R.label), 'Hoe fris ben je') + bigNum(R.score == null ? '–' : R.score, statusColor(R.key), '/100') + scale + '<p class="sm" style="margin:10px 0 6px">' + esc(STATUS_EFFECT[R.key]) + '</p>' + R.parts.map(row).join('') +
    (f ? partRow('Vorm', f.on ? (f.pen ? '−' + Math.round(f.pen) : 'geen aftrek') : null, esc(f.txt)) : '') + (br ? partRow('Ademhaling', br.pen ? '−' + Math.round(br.pen) : 'geen aftrek', esc(br.txt)) : '') +
    '<div style="border-top:1px solid var(--line);padding-top:4px">' + metaRow([[R.ctl != null ? Math.round(R.ctl) : '–', 'fitheid'], [R.atl != null ? Math.round(R.atl) : '–', 'vermoeidheid'], [R.rhr ? Math.round(R.rhr) : '–', 'rust-HS'], [R.hrv ? Math.round(R.hrv) : '–', 'HRV']]) + '</div>' +
    '<p class="note">0–24 moe, 25–49 let op, 50–74 normaal, 75–100 fris. Vorm (fitheid min vermoeidheid) telt pas mee vanaf fitheid ' + FORM_MIN_CTL + ', en geeft alleen aftrek onder −20.</p>');
  const sc = $('#shScale'); if (sc) { sc.querySelector('.rs-mk').style.transition = 'none'; paintScale(sc, R, true); }
}
