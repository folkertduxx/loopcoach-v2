/* ========== 15. de atletiekbaan bovenaan ==========
   Een bocht van een baan met daarop je training, je score of je doel. Een stuk is {f, c, w}: aandeel van het rondje, kleur en dikte.
   Bovenaan rechts begint het, onderaan rechts is het klaar. */
const HC = {rec:'#7ea3ff', easy:'#a9c2ff', steady:'#ffffff', tempo:'#ffe79a', thr:'#ffd24a', vo2:'#ffc21a', spr:'#ff9d3f'};
const HW = {rec:8, easy:15, steady:18, tempo:22, thr:24, vo2:24, spr:24};
const GO1 = '#5ff0b4', YEL = '#ffc21a';
const fieldW = () => Math.min(560, window.innerWidth || 390);
const bend = (r, x, cx, cy) => 'M' + x + ' ' + (cy - r) + 'H' + cx + 'A' + r + ' ' + r + ' 0 0 0 ' + cx + ' ' + (cy + r) + 'H' + x;
const lanes = (R, x, cx, cy) => '<path d="' + bend(R, x, cx, cy) + '" stroke="var(--lane)" stroke-width="' + R*.7 + '"/><g stroke="#fff" stroke-width="1.5" opacity=".55">' + [1.35, 1.117, .883, .65].map(k => '<path d="' + bend(R*k, x, cx, cy) + '"/>').join('') + '</g>';
function track(R, segs) {
  const W = fieldW(), o = R*1.35, cx = 20 + o, cy = o + 1, x = W - 18, L = 2*(x - cx) + Math.PI*R, tot = segs.reduce((a, s) => a + s.f, 0) || 1;
  let at = 0;
  const lap = segs.map((s, i) => { const a = at/tot*L, len = s.f/tot*L; at += s.f; const gap = segs.length > 1 && i < segs.length - 1 ? 2.5 : 0;
    return s.c ? '<path d="' + bend(R, x, cx, cy) + '" stroke="' + s.c + '" stroke-width="' + (s.w*R/120).toFixed(1) + '" stroke-dasharray="0 ' + a.toFixed(1) + ' ' + Math.max(1, len - gap).toFixed(1) + ' 9999"/>' : ''; }).join('');
  return {svg: '<svg width="' + W + '" height="' + (2*o + 2) + '" viewBox="0 0 ' + W + ' ' + (2*o + 2) + '" fill="none" aria-hidden="true">' + lanes(R, 3000, cx, cy) + lap + '</svg>', left: cx - R*.65 + 24, top: cy - R*.65, h: R*1.3, w: W - (cx - R*.65 + 24) - 16};
}
/* H = {segs, f1, f2, f3, gauge, attr, label} */
function fieldHtml(H, R) {
  const T = track(R, H.segs), tag = H.attr ? 'button' : 'div', n = String(H.f1).length;
  const size = H.gauge ? (n > 2 ? 64 : 82)*Math.min(1, R/100) : Math.min(R > 104 ? 42 : 38, T.w/(n*.56));
  const f1 = '<span class="f1" style="font-size:' + size.toFixed(0) + 'px">' + H.f1 + '</span>', rest = '<span class="f2">' + H.f2 + '</span>' + (H.f3 ? '<span class="f3">' + H.f3 + '</span>' : '');
  return T.svg + '<' + tag + ' class="infield' + (H.gauge ? ' gauge' : '') + '" ' + (H.attr || '') + (H.label ? ' aria-label="' + H.label + '"' : '') + ' style="left:' + T.left.toFixed(0) + 'px;top:' + T.top.toFixed(0) + 'px;height:' + T.h.toFixed(0) + 'px">' + f1 + (H.gauge ? '<span>' + rest + '</span>' : rest) + '</' + tag + '>';
}
const heroR = () => { const h = window.innerHeight || 844; return h >= 800 ? 116 : h >= 700 ? 104 : 92; };
const decoSvg = () => '<svg width="330" height="240" viewBox="0 0 330 240" fill="none">' + lanes(112, 3000, 300, 100) + '</svg>';

/* ===== stukken van het rondje ===== */
const scoreLap = s => ({segs: [{f: s, c: s >= 80 ? GO1 : s >= 55 ? YEL : '#ff9a80', w: 26}, {f: 100 - s}], gauge: true, f1: s, f2: 'Uitvoering', f3: sband(s).n.toLowerCase()});
const sesSegs = s => { const F = flat(s), one = F.length === 1 && F[0].km ? Math.round(F[0].km) : 0;   // een duurloop in km: elk streepje is een kilometer
  return one > 1 ? Array.from({length: one}, () => ({f: 1, c: HC.easy, w: 15})) : s.blocks.flatMap(b => Array.from({length: b.reps}, () => b.steps).flat().map(x => { const z = b.label === 'Cooldown' ? 'easy' : x.z; return {f: x.sec, c: x.test ? YEL : HC[z], w: x.test ? 24 : HW[z]}; })); };
const perKm = (min, km) => km > 0.2 ? pace(min*60/km) + ' per km' : '';
function sesBig(s) {   // het belangrijkste van een training in een paar tekens
  const m = s.blocks.find(b => b.reps > 1), k = flat(s).find(x => x.km && !x.test);
  if (s.type === 'Test') return '5 km';
  if (s.type === 'Intervallen') { const b = m || s.blocks.find(x => x.label === 'Main set'); if (b) return (b.reps > 1 ? b.reps + ' × ' : '') + hum(b.steps[0].sec); }
  return k ? kmFmt(k.km) + ' km' : s.min + ' min';
}
function runHero(r, ev, attr) {
  if (ev && ev.exec != null) return {...scoreLap(ev.exec), attr, label: 'Uitvoering ' + ev.exec + ' van 100, bekijk de uitleg'};
  return {segs: [{f: 1, c: GO1, w: 16}], f1: kmFmt(r.km) + ' km', f2: mmss(r.min*60), f3: perKm(r.min, r.km), attr: attr && ev ? attr : ''};
}
function dayHero(ds) {
  const s = sessionOn(ds), rs = runsOn(ds), bs = bikeOn(ds), none = [];
  if (rs.length) { const r = rs[rs.length-1]; return runHero(r, evalRun(r, vdForRun(r)), 'data-act="' + esc(r.id) + '"'); }
  if (s) {
    const x = sesStatus(s), tail = x === 'skip' ? 'overgeslagen' : x === 'miss' ? 'gemist' : null;
    if (s.type === 'Vrij') return {segs: none, f1: 'Vrij', f2: esc(s.title), f3: tail || (s.sub ? esc(s.sub) : 'alleen je hartslag telt')};
    const km = estKm(s), big = sesBig(s), segs = sesSegs(s);
    return {segs: tail ? segs.map(q => ({...q, c: '#7ea3ff', w: 6})) : segs, f1: big, f2: s.type === 'Test' ? 'Test' + (s.sub ? ', ' + esc(s.sub) : '') : esc(s.title), attr: 'data-open="' + s.orig + '"', label: esc(s.title + ', ' + big) + ', bekijk de training',
      f3: tail || (/km$/.test(big) ? 'ongeveer ' + s.min + ' minuten' : (/min$/.test(big) && !/×/.test(big) ? '' : s.min + ' minuten, ') + (km ? 'ongeveer ' + kmFmt(km) + ' km' : ''))};
  }
  if (bs) { const x = bikeStatus(bs), r = ridesOn(ds)[0], z = bikeZoneBpm();
    return {segs: [{f: 1, c: x === 'miss' ? '#7ea3ff' : GO1, w: x === 'miss' ? 6 : 16}], f1: (r ? Math.round(r.min) : bs.min) + ' min', f2: 'Gymfiets op ' + bs.w + ' W', f3: r ? 'gedaan' + (r.hr ? ', hartslag ' + Math.round(r.hr) : '') : x === 'miss' ? 'gemist' : z ? 'hartslag ' + z : '', attr: r ? 'data-act="' + esc(r.id) + '"' : ''}; }
  if (inVac(ds)) { const v = vacOf(ds), n = Math.round((parse(v.to) - parse(v.from))/DAY) + 1, i = Math.round((parse(ds) - parse(v.from))/DAY);
    return {segs: Array.from({length: n}, (_, k) => ({f: 1, c: k === i ? YEL : k < i ? '#ffffff' : '#7ea3ff', w: k === i ? 24 : k < i ? 15 : 8})), f1: 'Vakantie', f2: 'Dag ' + (i + 1) + ' van ' + n, f3: v.to === ds ? 'laatste dag' : 'tot en met ' + fdate(v.to)}; }
  return {segs: none, f1: 'Rustdag', f2: 'Herstel hoort bij de training', f3: ds >= ymd(C.t) ? 'wandelen of rustig fietsen mag' : ''};
}
function planHero() {
  const i = weekInfo(C.cur), G = i.G, days = G ? Math.round((parse(G.date) - C.t)/DAY) : 0, w = Math.floor(days/7), d = days % 7, pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const segs = Array.from({length: i.n}, (_, k) => i.pre || k > i.i ? {f: 1, c: '#7ea3ff', w: 8} : k < i.i ? {f: 1, c: '#ffffff', w: 15} : {f: 1, c: YEL, w: 24});
  return G ? {segs, f1: kmFmt(G.km) + ' km', f2: cap(DNL[parse(G.date).getDay()]) + ' ' + parse(G.date).getDate() + ' ' + MONL[parse(G.date).getMonth()], f3: days <= 0 ? 'vandaag' : 'nog ' + [w ? pl(w, 'week', 'weken') : '', d ? pl(d, 'dag', 'dagen') : ''].filter(Boolean).join(' en ')}
    : {segs, f1: i.n + ' weken', f2: 'Fitter worden', f3: i.pre ? 'start ' + fdate(ymd(i.start)) : 'week ' + (i.i + 1) + ', ' + i.ph.n.toLowerCase()};
}

/* ===== bovenkant per tabblad ===== */
let VIEW = 'home';
const TITLES = {plan: 'Plan', agenda: 'Agenda', prog: 'Voortgang', set: 'Instellingen'};
function renderHero() {
  const low = !(VIEW === 'home' || VIEW === 'plan'), d = parse(SEL), t = C.t, off = Math.round((d - t)/DAY);
  $('#hero').classList.toggle('low', low); $('#hero').classList.toggle('titled', VIEW !== 'home');
  $('#htitle').textContent = VIEW === 'home' ? cap(DNL[d.getDay()]) + ' ' + d.getDate() + ' ' + MONL[d.getMonth()] : TITLES[VIEW];
  $('#hdate').textContent = [VIEW === 'home' ? ({'-1': 'Gisteren', 0: 'Vandaag', 1: 'Morgen'}[off] || '') : '', isLive() ? '' : 'demo'].filter(Boolean).join(', ');
  $('#deco').innerHTML = low ? decoSvg() : '';
  $('#field').innerHTML = low ? '' : fieldHtml(VIEW === 'plan' ? planHero() : dayHero(SEL), heroR());
}
let heroSize = 0;
window.addEventListener('resize', () => { const k = fieldW() + heroR(); if (C && k !== heroSize) { heroSize = k; renderHero(); } });

/* ===== inspanning en tempo als plaatje ===== */
// tekst heeft een donkere tint nodig, een balk mag feller
const bright = c => ({'var(--fris)':'var(--go)', 'var(--letop)':'var(--vo2)', 'var(--moe)':'#dc4a36'}[c] || c);
const ESEQ = ['licht', 'normaal', 'zwaar', 'heel'];
function effScale(ev, attr) {
  const E = EFFORT[ev.effort.key], e = ev.eff, side = ev.isTest ? 'hoort bij een test' : e && Math.abs(e.diff) >= 5 ? slagen(e.diff) + (e.diff > 0 ? ' hoger' : ' lager') : e ? 'hartslag normaal' : ev.effort.prov ? 'voorlopig' : '';
  return '<button class="eff" ' + attr + ' style="--ec:' + bright(E.c) + '"><span class="r"><b>Inspanning: ' + E.n.toLowerCase() + '</b><span>' + side + '</span></span>' +
    (ESEQ.includes(ev.effort.key) ? '<span class="esc" aria-hidden="true">' + ESEQ.map(k => '<span' + (k === ev.effort.key ? ' class="on"' : '') + '><i></i>' + EFFORT[k].n + '</span>').join('') + '</span>' : '') + '</button>';
}
// de groene strook is je doel, het rondje is wat je liep; rechts is sneller
function paceBar(s) {
  const mid = (s.rg[0] + s.rg[1])/2, hw = Math.max(3, (s.rg[1] - s.rg[0])/2), x = clamp(50 + (mid - (s.gspk || s.spk))/hw*20, 5, 95);
  return '<span class="pbar" aria-hidden="true"><i></i><em style="left:' + x.toFixed(1) + '%;background:' + (s.score != null ? bright(sband(s.score).c) : 'var(--acc)') + '"></em></span>';
}
