/* ========== 11. detail van een gedane activiteit ==========
   Kerncijfers, analyse, statistieken, grafieken, splits, rondes en tijd in zones. */
const ZCOL = ['var(--rec)','var(--easy)','var(--steady)','var(--tempo)','var(--thr)','var(--vo2)','var(--spr)'];
const zoneColors = n => Array.from({length:n}, (_,i) => ZCOL[Math.round(i*(ZCOL.length-1)/Math.max(1,n-1))]);
// gemiddelde per emmer, voor snelle grafieken
function bucket(arr, N, f) {
  if (!arr) return null;
  const L = arr.length, out = [];
  for (let b = 0; b < N; b++) { const s = Math.floor(b*L/N), e = Math.max(s+1, Math.floor((b+1)*L/N)); out.push(mean(arr.slice(s, e).map(f || (x => x)))); }
  return out;
}
function makeSplits(st, unit) {
  const D = st.distance, T = st.time; if (!D || !T || D.length < 10) return [];
  const H = st.heartrate, A = st.altitude, out = []; let i0 = 0, next = unit;
  for (let i = 1; i < D.length; i++) {
    const last = i === D.length - 1;
    if (D[i] >= next || last) {
      const dd = D[i] - D[i0], tt = T[i] - T[i0];
      if (last && dd < 100) break;
      let up = 0, dn = 0; if (A) for (let j = i0+1; j <= i; j++) { const x = A[j] - A[j-1]; if (num(x)) { if (x > 0) up += x; else dn -= x; } }
      out.push({d: dd, t: tt, hr: H ? mean(H.slice(i0, i+1)) : null, up, dn, part: last && dd < unit*0.95});
      i0 = i; next += unit;
    }
  }
  return out;
}
function zoneTimes(a, st) {
  const bounds = Array.isArray(a.icu_hr_zones) ? a.icu_hr_zones.filter(num) : null;
  let t = Array.isArray(a.icu_hr_zone_times) ? a.icu_hr_zone_times.map(x => num(x) ? x : (x && num(x.secs) ? x.secs : 0)) : null;
  if ((!t || !t.some(x => x > 0)) && bounds && bounds.length && st.heartrate && st.time) {
    t = bounds.map(() => 0);
    for (let i = 1; i < st.heartrate.length; i++) { const x = st.heartrate[i], k = bounds.findIndex(bd => x <= bd); t[k < 0 ? bounds.length-1 : k] += Math.min(10, st.time[i] - st.time[i-1]); }
  }
  return t && t.some(x => x > 0) ? {t, bounds} : null;
}
function zoneRows(t, labels, colors) {
  const tot = t.reduce((s,x) => s+x, 0) || 1, mx = Math.max(...t) || 1;
  return t.map((x,i) => '<div class="zr"><span><b>Zone ' + (i+1) + '</b>' + (labels && labels[i] ? '<small>' + labels[i] + '</small>' : '') + '</span><span class="tr"><i style="width:' + (x/mx*100).toFixed(1) + '%;background:' + colors[i] + '"></i></span><span class="v">' + mmss(x) + '</span><span class="p">' + Math.round(x/tot*100) + '%</span></div>').join('');
}
const tiles = (title, rows) => { rows = rows.filter(r => r && r[1] != null && r[1] !== ''); return rows.length ? '<div class="gl">' + title + '</div><div class="tiles">' + rows.map(([l,v]) => '<div><span>' + l + '</span><b>' + v + '</b></div>').join('') + (rows.length % 2 ? '<div></div>' : '') + '</div>' : ''; };

let DS = null; // grafiekdata van het open detailscherm
async function openActivity(id, back) {
  const b = AGLIST.find(x => String(x.id) === String(id)) || (D.acts || []).find(x => String(x.id) === String(id)); if (!b) return;
  const head = H => fullHead(esc(b.name), esc(typeNl(b.type)) + ', ' + fdate(b.date) + (b.time ? ' ' + b.time : ''), back ? 'data-agback="' + back + '"' : '', H);
  const wt = {segs: [], f1: b.km >= 0.3 ? kmFmt(b.km) + ' km' : mmss(b.min*60), f2: 'Gegevens laden', f3: ''};
  openSheet(head(wt) + fullBody(''), true);
  let det;
  try { det = await getDetail(b); } catch(e) { $('#sheetBody').innerHTML = head({...wt, f2: 'Laden lukte niet'}) + fullBody('<div class="banner err">' + esc(e.message) + '</div>'); return; }
  if (!document.body.classList.contains('open-sheet')) return;
  if (b.cat === 'run' && !anOf(b.id)) { anBox()[b.id] = summarize(b, det, det.more); saveAn(); STC = {}; }
  if (b.cat === 'fiets' && !anOf(b.id)) { anBox()[b.id] = summarizeRide(b, det); saveAn(); }
  const body = detailHtml(b, det);   // zet ook RES klaar, de analyse van deze training
  $('#sheetBody').innerHTML = head(actHero(b)) + fullBody(body);
  wireDetail(det);
}
// de baan bovenaan: je score, of anders de afstand of tijd als een rondje
function actHero(b) {
  const ev = RES && RES.id === b.id ? RES.ev || RES.ride : null, ride = b.cat === 'fiets';
  if (ev && ev.exec != null) return {...scoreLap(ev.exec), attr: 'data-res="' + (ride ? 'R' : 'T') + '"', label: 'Uitvoering ' + ev.exec + ' van 100, bekijk de uitleg'};
  const c = b.cat === 'run' ? '#a9c2ff' : ride ? GO1 : '#ffffff';
  return b.km >= 0.3 ? {segs: [{f: 1, c, w: 16}], f1: kmFmt(b.km) + ' km', f2: mmss(b.min*60), f3: b.cat === 'run' ? perKm(b.min, b.km) : fmt1(b.km/(b.min/60)) + ' km/u'} : {segs: [{f: 1, c, w: 16}], f1: Math.round(b.min) + ' min', f2: esc(typeNl(b.type)), f3: b.hr ? 'hartslag ' + Math.round(b.hr) : ''};
}
function detailHtml(b, det) {
  RES = null;
  const a = det.a || {}, st = det.st || {}, isRun = b.cat === 'run', isRide = b.cat === 'fiets';
  const km = (num(a.distance) ? a.distance : b.km*1000) / 1000, mov = num(a.moving_time) ? a.moving_time : b.min*60, ela = num(a.elapsed_time) ? a.elapsed_time : null;
  const hasDist = km >= 0.3, spd = hasDist && mov ? km*1000/mov : null;
  const usePaceX = hasDist && !isRide && !/Swim/i.test(b.type);
  const avgHr = num(a.average_heartrate) ? a.average_heartrate : b.hr, maxHr = num(a.max_heartrate) ? a.max_heartrate : b.hrmax;
  // cadans: hardlopen in stappen per minuut
  const cad0 = num(a.average_cadence) && a.average_cadence > 0 ? a.average_cadence : st.cadence ? mean(st.cadence.filter(x => x > 0)) : null;
  const cadMul = isRun && cad0 && cad0 < 120 ? 2 : 1, cadU = isRun ? 'spm' : 'rpm', avgCad = cad0 ? cad0*cadMul : null;
  const maxCad = st.cadence ? Math.max(...st.cadence.filter(num))*cadMul : null;
  const stride = num(a.average_stride) && a.average_stride > 0 ? a.average_stride : isRun && spd && avgCad ? spd/(avgCad/60) : null;
  const alts = st.altitude ? st.altitude.filter(num) : [];
  const splits = hasDist ? makeSplits(st, isRide ? 5000 : 1000) : [];
  const full = splits.filter(s => !s.part), best = full.length ? full.reduce((m,s) => s.t/s.d < m.t/m.d ? s : m) : null;
  const rpe = S.fb[b.id] ?? a.icu_rpe ?? b.rpe, fi = rpeIdx(rpe);
  const maxRef = num(a.athlete_max_hr) ? a.athlete_max_hr : null;

  // 1. kerncijfers
  const hero = hasDist
    ? [[km.toFixed(2).replace('.', ','), 'km'], [mmss(mov), 'tijd'], usePaceX ? [pace(1000/spd), 'gem. /km'] : [fmt1(spd*3.6), 'gem. km/u']]
    : [[mmss(mov), 'tijd'], [avgHr ? Math.round(avgHr) : '–', 'gem. hartslag'], [a.calories || b.kcal ? Math.round(a.calories || b.kcal) : '–', 'kcal']];
  let h = '<div class="dhero">' + hero.map(([v,l]) => '<div><b>' + v + '</b><span>' + l + '</span></div>').join('') + '</div>';
  if (isRun) h += analysisHtml(b);
  else if (isRide) h += rideHtml(b);

  // 2. statistieken, in vaste volgorde
  const te = anOf(b.id) && anOf(b.id).te;
  let t = '';
  if (hasDist) t += tiles(usePaceX ? 'Tempo' : 'Snelheid', usePaceX ? [
    ['Gem. tempo', pace(1000/spd) + ' /km'],
    ela && ela - mov > 30 ? ['Tempo incl. stilstaan', pace(ela/km) + ' /km'] : null,
    best && splits.length > 1 ? ['Snelste km', pace(best.t/best.d*1000) + ' /km'] : null,
    num(a.gap) && a.gap > 0.5 ? ['Tempo gecorrigeerd voor hoogte', pace(1000/a.gap) + ' /km'] : null,
    num(a.max_speed) && a.max_speed > spd ? ['Snelste moment', pace(1000/a.max_speed) + ' /km'] : null
  ] : [
    ['Gem. snelheid', fmt1(spd*3.6) + ' km/u'],
    num(a.max_speed) && a.max_speed > spd ? ['Max. snelheid', fmt1(a.max_speed*3.6) + ' km/u'] : null
  ]);
  t += tiles('Tijd', [['Bewegingstijd', mmss(mov)], ela ? ['Totale tijd', mmss(ela)] : null]);
  t += tiles('Hartslag', [
    avgHr ? ['Gemiddeld', Math.round(avgHr) + ' bpm'] : null,
    maxHr ? ['Maximaal', Math.round(maxHr) + ' bpm'] : null,
    avgHr && maxRef ? ['Gem. % van je max', Math.round(avgHr/maxRef*100) + '%'] : null,
    num(a.decoupling) && isRun ? ['Hartslagdrift', fmt1(a.decoupling) + '%'] : null
  ]);
  if (isRun) t += tiles('Loopdynamiek', [avgCad ? ['Gem. cadans', Math.round(avgCad) + ' spm'] : null, maxCad ? ['Max. cadans', Math.round(maxCad) + ' spm'] : null, stride ? ['Gem. paslengte', stride.toFixed(2).replace('.', ',') + ' m'] : null]);
  else if (avgCad) t += tiles('Cadans', [['Gem. cadans', Math.round(avgCad) + ' ' + cadU], maxCad ? ['Max. cadans', Math.round(maxCad) + ' ' + cadU] : null]);
  const aw = num(a.icu_average_watts) ? a.icu_average_watts : num(a.average_watts) ? a.average_watts : st.watts ? mean(st.watts) : null;
  if (aw) t += tiles('Vermogen', [['Gem. vermogen', Math.round(aw) + ' W'], num(a.icu_weighted_avg_watts) ? ['Genormaliseerd vermogen', Math.round(a.icu_weighted_avg_watts) + ' W'] : null, st.watts ? ['Max. vermogen', Math.round(Math.max(...st.watts.filter(num))) + ' W'] : null]);
  if (hasDist) t += tiles('Hoogte', [
    num(a.total_elevation_gain) ? ['Stijgen', Math.round(a.total_elevation_gain) + ' m'] : null,
    num(a.total_elevation_loss) ? ['Dalen', Math.round(a.total_elevation_loss) + ' m'] : null,
    alts.length ? ['Laagste punt', Math.round(Math.min(...alts)) + ' m'] : null,
    alts.length ? ['Hoogste punt', Math.round(Math.max(...alts)) + ' m'] : null
  ]);
  t += tiles('Belasting', [
    num(a.icu_training_load) ? ['Trainingsbelasting', Math.round(a.icu_training_load)] : b.load != null ? ['Trainingsbelasting', Math.round(b.load)] : null,
    num(a.icu_intensity) ? ['Intensiteit', Math.round(a.icu_intensity) + '%'] : null,
    num(a.trimp) ? ['TRIMP', Math.round(a.trimp)] : null,
    num(a.icu_efficiency_factor) ? ['Efficiëntie', a.icu_efficiency_factor.toFixed(2).replace('.', ',')] : null,
    a.calories || b.kcal ? ['Calorieën', Math.round(a.calories || b.kcal) + ' kcal'] : null,
    te ? ['Trainingseffect', fmt1(te.aer) + (te.ana != null ? ' aeroob, ' + fmt1(te.ana) + ' anaeroob' : '')] : null,
    fi >= 0 ? ['Gevoel', RPEL[fi]] : null
  ]);
  const an = anOf(b.id);
  t += tiles('Overig', [an && num(an.temp) ? ['Buitentemperatuur', Math.round(an.temp) + ' °C'] : num(a.average_temp) ? ['Temperatuur van je horloge', Math.round(a.average_temp) + ' °C'] : null, a.device_name ? ['Apparaat', esc(a.device_name)] : null]);
  h += '<div class="dsec"><h3>Statistieken</h3>' + t + '</div>';
  if (b.cat === 'kracht') h += '<p class="note">Sets, herhalingen en gewichten komen niet door via intervals.icu, die staan alleen in Garmin Connect.</p>';

  // 3. grafieken
  const L = (st.time || st.heartrate || []).length;
  if (L > 20) {
    const N = Math.min(L, 360), useD = hasDist && st.distance && st.distance.length === L;
    const T = st.time || Array.from({length:L}, (_,i) => i);
    DS = {N, x: bucket(useD ? st.distance : T, N), t: bucket(T, N), useD, ch: []};
    const V = st.velocity_smooth;
    if (V && hasDist) DS.ch.push(usePaceX
      ? {n:'Tempo', u:'/km', v: bucket(V, N).map(x => x > 0.9 ? 1000/x : null), f: pace, inv: true, c:'var(--acc)', avg: pace(1000/spd)}
      : {n:'Snelheid', u:'km/u', v: bucket(V, N).map(x => x*3.6), f: fmt1, c:'var(--acc)', avg: fmt1(spd*3.6)});
    const hz = zoneTimes(a, st);
    if (st.heartrate) DS.ch.push({n:'Hartslag', u:'bpm', v: bucket(st.heartrate, N, x => x > 30 ? x : null), f: x => Math.round(x), c:'var(--vo2)', zones: hz && hz.bounds, avg: avgHr ? Math.round(avgHr) : ''});
    if (alts.length && Math.max(...alts) - Math.min(...alts) >= 3) DS.ch.push({n:'Hoogte', u:'m', v: bucket(st.altitude, N), f: x => Math.round(x), c:'#66738f', avg: '', minSpan: 10});
    if (st.cadence) DS.ch.push({n:'Cadans', u: cadU, v: bucket(st.cadence, N, x => x > 0 ? x*cadMul : null), f: x => Math.round(x), c:'#0f8f5e', avg: avgCad ? Math.round(avgCad) : ''});
    if (st.watts) DS.ch.push({n:'Vermogen', u:'W', v: bucket(st.watts, N, x => x > 0 ? x : null), f: x => Math.round(x), c:'#e8780c', avg: aw ? Math.round(aw) : ''});
    DS.ch = DS.ch.filter(c => c.v.filter(x => x != null).length > 8);
    if (DS.ch.length) {
      const xl = i => DS.useD ? fmt1(DS.x[i]/1000) + ' km' : mmss(DS.x[i]);
      h += '<div class="dsec"><h3>Grafieken</h3><div class="readout" id="dread">Schuif met je vinger over een grafiek</div><div id="dcharts">' + DS.ch.map((c,k) => chartHtml(c, k)).join('') + '</div>' +
        '<div class="xax"><span>0</span><span>' + xl(Math.floor((N-1)/2)) + '</span><span>' + xl(N-1) + '</span></div></div>';
    }
  } else DS = null;

  // 4. splits
  if (splits.length > 1) {
    const fastest = Math.min(...splits.map(s => s.t/s.d)), slowest = Math.max(...splits.map(s => s.t/s.d));
    h += '<div class="dsec"><h3>Splits <small>per ' + (isRide ? '5 km' : 'km') + '</small></h3><table class="tb"><tr><th>' + (isRide ? 'km' : 'Km') + '</th><th>' + (usePaceX ? 'Tempo' : 'km/u') + '</th><th></th><th>HS</th><th>Hoogte</th></tr>' +
      splits.map((s,i) => { const p = s.t/s.d, w = slowest > fastest ? 35 + 65*(slowest - p)/(slowest - fastest) : 100;
        return '<tr><td>' + (s.part ? fmt1((isRide ? i*5 : i) + s.d/1000) : (isRide ? (i+1)*5 : i+1)) + '</td><td><b>' + (usePaceX ? pace(p*1000) : fmt1(3.6/p)) + '</b></td><td class="bc"><span class="sbar" style="width:' + w.toFixed(0) + '%;' + (best === s ? '' : 'opacity:.45') + '"></span></td><td>' + (s.hr ? Math.round(s.hr) : '–') + '</td><td class="mute">' + (st.altitude ? '+' + Math.round(s.up) + ' / −' + Math.round(s.dn) : '–') + '</td></tr>'; }).join('') + '</table></div>';
  }

  // 5. rondes / intervallen, met je plan ernaast
  const iv = Array.isArray(a.icu_intervals) ? a.icu_intervals.filter(x => x && (x.type === 'WORK' || x.type === 'RECOVERY') && num(x.moving_time) && x.moving_time > 0) : [];
  if (iv.length >= 2) {
    const rec = isRun && usePaceX ? planForRun(b) : null, main = rec && rec.steps.find(x => x.k === 'main' && isHard(x)), rg = main && main.rg ? [main.rg[1], main.rg[0]] : null;
    let w = 0;
    h += '<div class="dsec"><h3>Rondes' + (rg ? ' <small>doel snel ' + pace(rg[1]) + '–' + pace(rg[0]) + ' /km</small>' : '') + '</h3><table class="tb"><tr><th>#</th><th>Tijd</th><th>Afstand</th><th>' + (usePaceX ? 'Tempo' : 'km/u') + '</th><th>HS</th>' + (rg ? '<th></th>' : '') + '</tr>' +
      iv.map((x,i) => { const work = x.type === 'WORK', p = num(x.average_speed) && x.average_speed > 0.5 ? x.average_speed : num(x.distance) ? x.distance/x.moving_time : null;
        let ev = ''; if (rg && work && p) { const ps = 1000/p; ev = ps > rg[0] + 3 ? '<span class="slow">langzamer</span>' : ps < rg[1] - 3 ? '<span class="fast">sneller</span>' : '<span class="ok">✓ op doel</span>'; }
        return '<tr' + (work ? '' : ' class="mute"') + '><td>' + (work ? '<b style="color:#b34700">Snel ' + (++w) + '</b>' : 'Herstel') + '</td><td>' + mmss(x.moving_time) + '</td><td>' + (num(x.distance) ? (x.distance >= 1000 ? fmt1(x.distance/1000) + ' km' : Math.round(x.distance) + ' m') : '–') + '</td><td>' + (p ? (usePaceX ? pace(1000/p) : fmt1(p*3.6)) : '–') + '</td><td>' + (num(x.average_heartrate) ? Math.round(x.average_heartrate) : '–') + '</td>' + (rg ? '<td>' + ev + '</td>' : '') + '</tr>'; }).join('') + '</table></div>';
  }

  // 6. tijd in zones
  const hz = zoneTimes(a, st);
  if (hz) {
    const bd = hz.bounds, labels = bd ? hz.t.map((_,i) => i === 0 ? 'tot ' + bd[0] + ' bpm' : i === hz.t.length - 1 && i >= bd.length - 1 ? 'vanaf ' + (bd[i-1] + 1) + ' bpm' : (bd[i-1] + 1) + '–' + bd[i] + ' bpm') : null;
    h += '<div class="dsec"><h3>Tijd in hartslagzones</h3>' + zoneRows(hz.t, labels, zoneColors(hz.t.length)) + '</div>';
  }
  const pz = Array.isArray(a.pace_zone_times) ? a.pace_zone_times.map(x => num(x) ? x : 0) : null;
  if (usePaceX && pz && pz.some(x => x > 0)) h += '<div class="dsec"><h3>Tijd in tempozones</h3>' + zoneRows(pz, null, zoneColors(pz.length)) + '</div>';
  return h;
}
function chartHtml(c, k) {
  const v = c.v.filter(x => x != null).sort((a,b) => a-b);
  let lo = v[Math.floor(v.length*.02)], hi = v[Math.max(0, Math.ceil(v.length*.98) - 1)];
  const span = c.minSpan || (c.inv ? 30 : 4);
  if (hi - lo < span) { const m = (hi + lo)/2; lo = m - span/2; hi = m + span/2; }
  const pad = (hi - lo)*.1; lo -= pad; hi += pad; c.lo = lo; c.hi = hi;
  const N = c.v.length, Wd = 1000, H = 100, X = i => (i/(N-1)*Wd).toFixed(1);
  const Y = x => { let f = (clamp(x, lo, hi) - lo)/(hi - lo); if (c.inv) f = 1 - f; return (H - f*H).toFixed(1); };
  const segs = []; let cur = null;
  c.v.forEach((x,i) => { if (x == null) { cur = null; return; } if (!cur) segs.push(cur = []); cur.push(i); });
  const line = segs.map(s => s.map((i,j) => (j ? 'L' : 'M') + X(i) + ' ' + Y(c.v[i])).join('')).join('');
  const area = segs.map(s => 'M' + X(s[0]) + ' ' + H + s.map(i => 'L' + X(i) + ' ' + Y(c.v[i])).join('') + 'L' + X(s[s.length-1]) + ' ' + H + 'Z').join('');
  let paint = c.c, defs = '';
  if (c.zones && c.zones.length) {
    const cols = zoneColors(c.zones.length), off = x => clamp((x - lo)/(hi - lo), 0, 1);
    let stops = '<stop offset="0" stop-color="' + cols[0] + '"/>';
    c.zones.forEach((bd, i) => { if (i < cols.length - 1) { const o = off(bd + .5); stops += '<stop offset="' + o.toFixed(3) + '" stop-color="' + cols[i] + '"/><stop offset="' + o.toFixed(3) + '" stop-color="' + cols[i+1] + '"/>'; } });
    stops += '<stop offset="1" stop-color="' + cols[cols.length-1] + '"/>';
    defs = '<defs><linearGradient id="zg' + k + '" gradientUnits="userSpaceOnUse" x1="0" y1="' + H + '" x2="0" y2="0">' + stops + '</linearGradient></defs>';
    paint = 'url(#zg' + k + ')';
  }
  const top = c.inv ? lo : hi, bot = c.inv ? hi : lo;
  return '<div class="chw" data-k="' + k + '"><div class="hd"><span>' + c.n + '</span><span>' + (c.avg !== '' ? 'gem. <b>' + c.avg + '</b> ' + c.u : '') + '</span></div><div class="pl">' +
    '<svg viewBox="0 0 ' + Wd + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + defs +
    '<line x1="0" x2="' + Wd + '" y1="0" y2="0" stroke="var(--line)" vector-effect="non-scaling-stroke"/><line x1="0" x2="' + Wd + '" y1="' + H + '" y2="' + H + '" stroke="var(--line)" vector-effect="non-scaling-stroke"/>' +
    '<path d="' + area + '" fill="' + paint + '" opacity=".16"/><path d="' + line + '" fill="none" stroke="' + paint + '" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>' +
    '<span class="yl" style="top:-8px">' + c.f(top) + '</span><span class="yl" style="bottom:-8px">' + c.f(bot) + '</span><i class="cur"></i></div></div>';
}
function wireDetail(det) {
  const box = $('#dcharts'); if (!box || !DS) return;
  const move = e => {
    const r = box.querySelector('.pl').getBoundingClientRect(), f = clamp((e.clientX - r.left)/r.width, 0, 1), i = Math.round(f*(DS.N-1));
    box.querySelectorAll('.cur').forEach(c => { c.style.display = 'block'; c.style.left = (f*100) + '%'; });
    const xs = DS.useD ? '<b>' + fmt1(DS.x[i]/1000) + ' km</b> · ' + mmss(DS.t[i]) : '<b>' + mmss(DS.t[i]) + '</b>';
    $('#dread').innerHTML = xs + DS.ch.map(c => c.v[i] != null ? '<span><span style="color:' + (c.zones ? 'var(--vo2)' : c.c) + '">●</span> <b>' + c.f(c.v[i]) + '</b> ' + c.u + '</span>' : '').join('');
  };
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerdown', move);
}
