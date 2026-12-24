/* ========== 10. schermen: Vandaag, Plan, Voortgang en Agenda ========== */
const profile = (s, cls) => '<div class="prof ' + (cls||'') + '" aria-hidden="true">' + flat(s).map(x => '<div style="flex:' + x.sec + ' 1 0;height:' + (28 + Z[x.z].h/7*72).toFixed(0) + '%;background:' + Z[x.z].c + '"></div>').join('') + '</div>';
const showMsg = (h, cls) => { $('#msg').innerHTML = h ? '<div class="banner ' + (cls||'') + '">' + h + '</div>' : ''; };
const RPE = [2,4,5,7,9], RPEL = ['Heel licht','Licht','Goed','Zwaar','Heel zwaar'], RPEC = ['var(--rec)','var(--easy)','var(--steady)','var(--thr)','var(--vo2)'];
const rpeIdx = v => v == null ? -1 : RPE.reduce((bi,x,i) => Math.abs(x-v) < Math.abs(RPE[bi]-v) ? i : bi, 0);
const btn = (txt, attr, cls = 'sec') => '<button class="btn ' + cls + '" ' + attr + '>' + txt + '</button>';
const btns = (...b) => { const L = b.filter(Boolean); return L.length ? '<div class="btns" style="grid-template-columns:repeat(' + L.length + ',minmax(0,1fr))">' + L.join('') + '</div>' : ''; };
const phaseBar = (n, cur) => '<div class="phases" style="grid-template-columns:repeat(' + n + ',minmax(0,1fr))">' + Array.from({length: n}, (_, i) => '<i class="' + (cur == null ? '' : i < cur ? 'done' : i === cur ? 'cur' : '') + '"></i>').join('') + '</div>';
const metaRow = L => '<div class="meta">' + L.filter(Boolean).map(([v, l]) => '<span><b>' + v + '</b>' + l + '</span>').join('') + '</div>';

/* ===== kop en status ===== */
function renderHeader() {
  $('#modeBar').innerHTML = isLive() && !S.write ? '<button class="modebar" data-go="switch"><span><b>Kijkstand</b>: stuurt nog niets naar je horloge</span><span class="chev">›</span></button>' : '';
  renderHero(); renderStatus();
}
const statusColor = k => 'var(--' + (k === 'onbekend' ? 'normaal' : k) + ')';
function paintScale(root, R, open) {
  const i = STATUS_ORDER.indexOf(R.key);
  root.querySelectorAll('.rs-track i').forEach((e,k) => e.classList.toggle('on', k === i));
  root.querySelectorAll('.rs-labs span').forEach((e,k) => e.classList.toggle('on', k === i));
  const mk = root.querySelector('.rs-mk');
  mk.style.display = R.score == null ? 'none' : '';
  if (R.score != null) mk.style.left = open ? 'clamp(0px, calc(' + R.score + '% - 9px), calc(100% - 18px))' : '0px';
}
function renderStatus() {
  const rs = $('#rs'), open = rs.classList.contains('open');
  rs.style.setProperty('--sc', statusColor(R.key)); rs.dataset.k = R.key;
  $('#rlabel').textContent = R.label;
  $('#rscore').textContent = R.score == null ? '' : R.score;
  $('#htop').style.setProperty('--cw', Math.ceil($('#rmain').offsetWidth + 32) + 'px');
  paintScale(rs, R, open);
  $('#rchip').setAttribute('aria-label', 'Status: ' + R.label + (R.score == null ? '' : ', score ' + R.score + ' van 100') + '. ' + (open ? 'Tik om in te klappen.' : 'Tik voor de schaal.'));
}
function toggleStatus(force) {
  const rs = $('#rs'), open = force ?? !rs.classList.contains('open');
  rs.classList.toggle('open', open); $('#htop').classList.toggle('open', open);
  $('#rchip').setAttribute('aria-expanded', open);
  const why = $('#rwhy'); why.tabIndex = open ? 0 : -1; why.setAttribute('aria-hidden', open ? 'false' : 'true');
  renderStatus();
}

/* ===== Vandaag ===== */
function renderStrip() {
  $('#strip').innerHTML = Array.from({length:7}, (_, i) => {
    const d = addDays(C.cur, i), ds = ymd(d), s = sessionOn(ds), done = runsOn(ds).length;
    const mk = s ? mkClass(s) : done ? 'done' : 'none', bs = bikeOn(ds), bst = bs ? bikeStatus(bs) : null;
    const bmk = bs ? '<i class="mk ' + (bst === 'plan' ? 'bi' : bst) + '"></i>' : '';
    return '<button class="day' + (ds === ymd(C.t) ? ' today' : '') + (ds === SEL ? ' sel' : '') + '" data-d="' + ds + '" aria-label="' + DNL[d.getDay()] + ' ' + d.getDate() + '"' + (ds === SEL ? ' aria-pressed="true"' : '') + '><span>' + DN[d.getDay()] + '</span><b>' + d.getDate() + '</b>' + '<i class="mks">' + (bs && !s && !done ? bmk : '<i class="mk ' + mk + '"></i>' + bmk) + '</i></button>';
  }).join('');
}
function runSummary(r) {
  const p = r.km > 0 ? r.min*60/r.km : 0;
  return metaRow([[r.km.toFixed(2).replace('.', ','), 'km'], [mmss(r.min*60), 'tijd'], [p ? pace(p) : '–', '/km'], [r.hr ? Math.round(r.hr) : '–', 'hartslag']]);
}
function fbButtons(r) {
  const cur = rpeIdx(S.fb[r.id] ?? r.rpe);
  return '<div class="fb">' + RPEL.map((l,i) => '<button data-fb="' + esc(r.id) + '" data-i="' + i + '"' + (i === cur ? ' class="on"' : '') + '><i style="background:' + RPEC[i] + '"></i>' + l + '</button>').join('') + '</div>';
}
// een gedane run: cijfers, wat het kostte en hoe het voelde. De score zelf staat bovenaan op de baan
function doneCard(r, i, all) {
  const ev = evalRun(r, vdForRun(r)), act = 'data-act="' + esc(r.id) + '"';
  return '<div class="dcard"><div class="shead"><h3>' + esc(r.name) + '</h3><span class="pill g">Gedaan</span></div>' + runSummary(r) +
    (i && ev && ev.exec != null ? '<p class="note">Uitvoering ' + ev.exec + ', ' + sband(ev.exec).n.toLowerCase() + '.</p>' : '') +
    (ev && ev.effort ? effScale(ev, act) : !ev && isLive() && anBusy ? '<p class="note">De analyse wordt nog gemaakt.</p>' : '') +
    btns(btn(isFree(r.date) ? 'Bekijk hartslag' : 'Bekijk analyse', act, '')) + '<div class="shead"><h3 style="font-size:17px">Hoe voelde het?</h3></div>' + fbButtons(r) + '</div>';
}
const freeCard = (s, when) => '<div class="card"><div class="kicker">' + (when ? when + ' ' : '') + (sesStatus(s) === 'miss' ? '<span class="pill r">Gemist</span>' : '<span class="pill">Vrij</span>') + '</div><div class="big">' + esc(s.title) + (s.sub ? ' <span class="mute" style="font-weight:600">' + esc(s.sub) + '</span>' : '') + '</div><p class="note">' + esc(s.why || '') + '</p>' + (s.date >= ymd(C.t) ? btns(btn('Aanpassen', 'data-edit="' + s.orig + '"')) : '') + '</div>';
const sesMeta = s => { const km = estKm(s); return metaRow([[s.min + ' min', 'duur'], km ? ['~' + kmFmt(km) + ' km', 'afstand'] : null, s.role === 'extra' ? null : [esc(s.info.ph.n), weekLabel(s.info)]]); };
const sesPill = (s, planned) => { const x = sesStatus(s); return x === 'skip' ? '<span class="pill o">Overgeslagen</span>' : x === 'miss' ? '<span class="pill r">Gemist</span>' : x === 'done' ? '<span class="pill g">Gedaan</span>' : '<span class="pill">' + planned + '</span>'; };
const sesTitle = s => esc(s.title) + (s.sub ? ' <span class="mute" style="font-weight:600">' + esc(s.sub) + '</span>' : '');
/* de stappen onder elkaar, herhalingen op één regel */
const STEPN = {rec:'Herstel', easy:'Rustig', steady:'Duurtempo', tempo:'Tempo', thr:'Drempel', vo2:'Snel', spr:'Versnelling'};
const targetShort = x => targetHuman(x).split(' · ')[0].replace(' /km', ' per km');
function stepRows(s) {
  const row = (z, t, sub, d, look) => '<div class="srow"><i style="background:' + Z[look || z].c + '"></i><div><b>' + t + '</b><span>' + esc(sub) + '</span></div><strong>' + d + '</strong></div>', len = x => x.km ? kmFmt(x.km) + ' km' : hum(x.sec);
  return '<div class="srows">' + s.blocks.map(b => {
    if (b.reps > 1) { const [m, r] = b.steps; return row(m.z, STEPN[m.z] + (r ? ', dan ' + hum(r.sec) + ' herstel' : ''), targetShort(m), b.reps + ' × ' + len(m)); }
    return b.steps.map((x, i) => row(x.test ? 'thr' : x.z, x.test ? '5 km test' : b.label === 'Warmup' && !i ? 'Inlopen' : b.label === 'Cooldown' ? 'Uitlopen' : STEPN[x.z], targetShort(x), len(x), b.label === 'Cooldown' ? 'easy' : null)).join('');
  }).join('') + '</div>';
}
function bikeCard(bs, when, sub) {
  const x = bikeStatus(bs), r = ridesOn(bs.date)[0], z = bikeZoneBpm();
  const pill = x === 'done' ? '<span class="pill g">Gedaan</span>' : x === 'miss' ? '<span class="pill r">Gemist</span>' : '<span class="pill g">Fietsen</span>';
  return '<div class="card"><div class="kicker">' + (when ? when + ' ' : '') + pill + '<span>gymfiets</span></div><div class="big">' + esc(bs.title) + ' <span class="mute" style="font-weight:600">' + bs.w + ' W</span></div>' +
    metaRow([[bs.min + ' min', 'duur'], [bs.w + ' W', 'vermogen'], [z || BIKEZ[0] + '–' + BIKEZ[1] + '%', 'hartslag']]) +
    (r ? '<p class="note">Gefietst: ' + mmss(r.min*60) + (r.hr ? ', gemiddeld ' + Math.round(r.hr) + ' bpm' : '') + '.</p>' + btns(btn('Bekijk analyse', 'data-act="' + esc(r.id) + '"')) : x === 'miss' ? '' : '<p class="note">' + esc(bikeWhy()) + '</p>') + '</div>';
}
// de eerstvolgende training, als er op de gekozen dag niets meer te lopen is
function nextCard(ds) {
  const from = ds > ymd(C.t) ? ds : ymd(C.t), n = allSessions().filter(s => s.date > from && sesStatus(s) === 'plan' && s.type !== 'Vrij').sort((a, b) => a.date < b.date ? -1 : 1)[0];
  if (!n) return '';
  const d = parse(n.date);
  return '<button class="ses" data-open="' + n.orig + '"><div class="r"><span class="t">' + esc(n.title) + (n.sub ? ' ' + esc(n.sub) : '') + '</span><span class="chev">›</span></div><div class="sm mute">Hierna, ' + DNL[d.getDay()] + ' ' + d.getDate() + ' ' + MONL[d.getMonth()] + '</div></button>';
}
function renderDay() {
  const ds = SEL, s = sessionOn(ds), rs = runsOn(ds), today = ymd(C.t), future = ds >= today, bs = bikeOn(ds);
  let h = '';
  if (rs.length) h = rs.slice().reverse().map(doneCard).join('');
  else if (s && s.type === 'Vrij') h = '<p class="note">' + esc(s.why || '') + '</p>' + (future ? btns(btn('Aanpassen', 'data-edit="' + s.orig + '"')) : '');
  else if (s) { const one = flat(s).length === 1, x = sesStatus(s), tags = (x === 'plan' ? '' : sesPill(s, '')) + (s.moved ? '<span class="pill">Verplaatst</span>' : '') + (s.own ? '<span class="pill">Zelf gepland</span>' : '');
    h = (tags ? '<div class="kicker" style="margin:4px 0">' + tags + '</div>' : '') + stepRows(s) + (one ? '<p class="note">' + esc(s.why) + '</p>' : '') +
      (ownOn(s.date) ? '<p class="note">Je hebt zelf al een training op deze dag gepland, die gaat voor.</p>' : '') +
      btns(btn('Bekijk workout', 'data-open="' + s.orig + '"', ''), future && btn('Aanpassen', 'data-edit="' + s.orig + '"')); }
  if (bs && (s || rs.length)) h += bikeCard(bs, 'Ook');
  else if (bs) { const x = bikeStatus(bs), r = ridesOn(ds)[0], z = bikeZoneBpm();   // alleen fietsen: de cijfers staan al op de baan
    h = '<div class="srow"><i style="background:var(--go)"></i><div><b>' + esc(bs.title) + '</b><span>' + (z ? 'hartslag ' + z : 'hartslag ' + BIKEZ[0] + '–' + BIKEZ[1] + '%') + ', ' + bs.w + ' W</span></div><strong>' + bs.min + ' min</strong></div>' + (r ? btns(btn('Bekijk analyse', 'data-act="' + esc(r.id) + '"', '')) : x === 'miss' ? '' : '<p class="note">' + esc(bikeWhy()) + '</p>'); }
  if (!h && future) h = nextCard(ds) + btns(inVac(ds) ? btn('Vakantie aanpassen', 'data-go="vac"') : btn('Zelf iets plannen', 'data-edit="' + ds + '"'));
  $('#dayCard').innerHTML = h;
  // feedback-vraag voor de laatste run zonder gevoel
  const lr = D.runs.find(r => (S.fb[r.id] ?? r.rpe) == null && r.date >= ymd(addDays(C.t,-4)) && r.date !== SEL);
  $('#fbCard').innerHTML = lr ? '<div class="card"><h3>Hoe voelde je run van ' + fdate(lr.date) + '?</h3><p class="note">' + kmFmt(lr.km) + ' km. Je gevoel telt mee voor je inspanning en je plan.</p>' + fbButtons(lr) + '</div>' : '';
  $('#startCard').innerHTML = S.apiKey ? '' : '<div class="card" style="margin:0 0 14px"><h3>Je eigen data koppelen</h3><p class="note" style="margin:6px 0 12px">Plak je API key van intervals.icu, dezelfde als in de eerste versie. Tot die tijd zie je voorbeelddata.</p><input type="password" id="fKey0" autocomplete="off" placeholder="API key" aria-label="API key">' + btns(btn('Koppelen', 'data-go="key"', '')) + '</div>';
}
function renderProgress() {
  const info = weekInfo(C.cur), wkS = WEEKS[ymd(C.cur)] || [], G = info.G;
  const doneMin = weekOf(D.runs, C.cur).min, planMin = wkS.filter(s => !s.skipped).reduce((a,s) => a+s.min, 0);
  let pDone = 0, pAll = 0;
  for (let i = 0; i < info.n; i++) {
    const m = addDays(info.start, 7*i), ses = WEEKS[ymd(m)];
    if (ses && ses.length && m >= C.cur) { pAll += ses.filter(s => !s.skipped).length; pDone += ses.filter(s => sesStatus(s) === 'done').length; }
    else { const n = plannedDays(m); pAll += n; pDone += Math.min(m > C.cur ? 0 : weekOf(D.runs, m).n, n); }
  }
  const bar = (l, a, b, unit, w) => '<div class="prog" style="margin:16px 0 8px"><span class="sm" style="font-weight:600">' + l + '</span><span class="sm mute"><b class="num" style="color:var(--ink);font-size:16px">' + a + '</b>' + (b ? ' / ' + b : '') + ' ' + unit + '</span></div><div class="bar"><i style="width:' + clamp(w,0,100).toFixed(0) + '%"></i></div>';
  $('#progCard').innerHTML =
    '<div class="prog"><h3>' + (info.pre ? 'Aanloop' : 'Week ' + (info.i+1) + ' van ' + info.n + ' · ' + info.ph.n) + '</h3><span class="mute sm">' + (info.pre ? 'start ' + fdate(ymd(info.start)) : G ? 'naar ' + kmFmt(G.km) + ' km' : 'blok ' + info.block) + '</span></div>' +
    phaseBar(info.n, info.pre ? null : info.i) +
    bar('Deze week', Math.round(doneMin), planMin, 'min', planMin ? doneMin/planMin*100 : doneMin ? 100 : 0) +
    bar('Heel het blok', pDone, pAll, 'runs', pAll ? pDone/pAll*100 : 0);
}

/* ===== Plan ===== */
function weekRow(m) {
  const wi = weekInfo(m), ses = WEEKS[ymd(m)] || [], cur = ymd(m) === ymd(C.cur), past = m < C.cur, wr = weekOf(D.runs, m);
  const bw = bikeWeek(m), bdots = bw.map(b => { const x = bikeStatus(b); return '<i class="mk ' + (x === 'plan' ? 'bi' : x) + '"></i>'; }).join('');
  const dots = (past ? Array.from({length: Math.max(plannedDays(m), wr.n)}, (_,j) => '<i class="mk ' + (j < wr.n ? 'done' : 'miss') + '"></i>').join('') : ses.map(s => '<i class="mk ' + mkClass(s) + '"></i>').join('')) + bdots;
  const right = past ? '<b>' + kmFmt(wr.km) + ' km</b>gelopen' : '<b>' + ses.filter(s => !s.skipped).reduce((a,s)=>a+s.min,0) + ' min</b>' + (cur ? 'deze week' : 'gepland');
  const after = x => x === 'done' ? ' · gedaan' : x === 'miss' ? ' · gemist' : x === 'skip' ? ' · overgeslagen' : '';
  let body = '';
  if (past) {
    const acts = D.acts.filter(a => (a.cat === 'run' || a.cat === 'fiets') && a.date >= ymd(m) && a.date < ymd(addDays(m,7)));
    body = acts.map(a => '<button class="run asbtn" data-act="' + esc(a.id) + '"><span>' + fdate(a.date) + ' · ' + esc(a.name) + '</span><b>' + (a.cat === 'run' ? kmFmt(a.km) + ' km' : Math.round(a.min) + ' min') + '</b></button>').join('') || '<p class="empty sm">Geen runs.</p>';
  } else {
    body = ses.map(s => { const x = sesStatus(s), r = x === 'done' ? runsOn(s.date)[0] : null;
      return '<button class="ses' + (s.skipped ? ' skipped' : '') + '" ' + (r ? 'data-act="' + esc(r.id) + '"' : s.type === 'Vrij' ? 'data-edit="' + s.orig + '"' : 'data-open="' + s.orig + '"') + '><div class="r"><span class="t">' + esc(s.title) + (s.sub ? ' · ' + esc(s.sub) : '') + '</span>' + (s.min ? '<span class="sm mute">' + s.min + ' min</span>' : '') + '</div><div class="sm mute">' + fdate(s.date) + (s.type === 'Vrij' ? ' · alleen hartslag' : '') + after(x) + (s.moved ? ' · verplaatst' : '') + (s.own ? ' · zelf gepland' : '') + '</div>' + (s.blocks.length ? profile(s,'mini') : '') + '</button>'; }).join('') +
      bw.map(b => { const x = bikeStatus(b), r = ridesOn(b.date)[0], tag = r ? 'button' : 'div'; return '<' + tag + (r ? ' data-act="' + esc(r.id) + '"' : '') + ' class="ses"><div class="r"><span class="t"><i class="dot" style="background:' + CAT.fiets.c + ';margin-right:7px"></i>' + esc(b.title) + ' · ' + b.w + ' W</span><span class="sm mute">' + b.min + ' min</span></div><div class="sm mute">' + fdate(b.date) + ' · gymfiets' + after(x) + '</div></' + tag + '>'; }).join('');
  }
  const vac = vacIn(m), noLong = !past && !ses.some(s => s.role === 'long');
  if (vac) body += '<p class="empty sm">Vakantie van ' + vacTxt(vac) + ', geen trainingen.</p>';
  const lk = noLong && vac ? ' · vakantie' : past ? '' : wi.long ? ' · lange run ' + kmFmt(wi.long) + ' km' : wi.goal ? ' · doelrun ' + kmFmt(wi.G.km) + ' km' : '';
  return '<div class="wk' + (cur ? ' cur open' : '') + '"><button aria-expanded="' + cur + '"><div><h3>' + (wi.pre ? 'Deze week · Aanloop' : 'Week ' + (wi.i+1) + ' · ' + wi.ph.n) + '</h3><div class="sm mute">' + m.getDate() + ' ' + MON[m.getMonth()] + ' – ' + addDays(m,6).getDate() + ' ' + MON[addDays(m,6).getMonth()] + lk + '</div><div class="dots">' + dots + '</div></div><div class="right">' + right + '</div></button><div class="body">' + body + '</div></div>';
}
function renderPlan() {
  const info = weekInfo(C.cur), next = weekInfo(addDays(info.start, 7*info.n)), up = goalList().filter(g => g.date >= ymd(C.t));
  $('#blockCard').innerHTML = '<div class="shead" style="margin:8px 0 0"><h3>' + (info.pre ? 'Aanloop' : 'Week ' + (info.i+1) + ' van ' + info.n) + '</h3><span>' + (info.pre ? 'start ' + fdate(ymd(info.start)) : info.ph.n) + '</span></div>' +
    up.filter(g => !info.G || g.date > info.G.date).map(g => '<p class="note">Daarna ' + kmFmt(g.km) + ' km op ' + fdate(g.date) + '.</p>').join('') +
    btns(btn('Doelen', 'data-go="goals"'), btn('Vakantie', 'data-go="vac"'));
  const rows = (b, n) => Array.from({length: n}, (_, i) => weekRow(addDays(b, 7*i))).join('');
  $('#weeks').innerHTML = (info.pre ? weekRow(C.cur) : '') + rows(info.start, info.n) +
    (next.G ? '<h2>Daarna: ' + kmFmt(next.G.km) + ' km op ' + fdate(next.G.date) + '</h2>' + rows(next.start, next.n) : '');
  const bNote = (S.bikeDays || []).length && BK.adj ? [bikeAdjTxt().replace('Je vermogen', 'Je fietsvermogen')] : [];
  $('#why').innerHTML = C.notes.concat(R.reasons, bNote).map(x => '<li>' + esc(x) + '</li>').join('');
  renderSync();
}
function renderSync() {
  let h;
  if (!isLive()) h = '<p class="note">In de demo wordt niets verstuurd.</p>';
  else if (S.write) h = btn('Stuur naar Garmin', 'data-go="push" style="width:100%"', '') + '<p class="note">' + (S.lastSig === sigOf(pushable()) ? 'Je plan staat in intervals.icu en gaat bij de volgende sync naar je horloge.' : 'Er zijn wijzigingen die nog niet verstuurd zijn.') + '</p>';
  else {
    const c = compareCal(), good = c.rows.filter(r => r.ok).length;
    h = '<div class="card"><h3>Gelijk aan je horloge?</h3><p class="note">' + (!c.rows.length ? 'Er staan nu geen trainingen van de oude app in je kalender.' : good === c.rows.length ? 'Ja, ' + (good === 1 ? 'de training' : 'alle ' + good + ' trainingen') + ' tot en met ' + fdate(c.last) + ' ' + (good === 1 ? 'is' : 'zijn') + ' gelijk.' : good + ' van de ' + c.rows.length + ' trainingen zijn gelijk.') + '</p>' +
      c.rows.map(r => '<div class="cmp"><span class="' + (r.ok ? 'ok' : 'slow') + '">' + (r.ok ? '✓' : '≠') + '</span><span><b>' + fdate(r.date) + '</b> ' + esc(r.mine || 'geen training') + (r.ok ? '' : '<br><span class="xs mute">nu op je horloge: ' + esc(r.other || 'niets') + (r.mine === r.other ? ', met andere tempo\'s' : '') + '</span>') + '</span></div>').join('') + btns(btn('Overstappen op versie 2', 'data-go="switch"', '')) + '</div>';
  }
  $('#syncBox').innerHTML = h;
}

/* ===== Voortgang ===== */
function raceNote() {
  const gain = VD.bonus ? Math.round(thrPace(VD.base) - thrPace(VD.vd)) : 0;
  let t = 'Gebaseerd op ' + VD.src + '.';
  if (VD.old) t += ' Dat is langer dan 8 weken geleden, dus hij telt elke week iets minder mee. Een nieuwe test of snelle run maakt je zones weer precies.';
  if (gain > 0) t += ' Bij je intervaltrainingen ging het vaker beter dan verwacht, dus je zones staan ' + gain + ' s/km sneller.';
  if (gain < 0) t += ' Bij je intervaltrainingen was je vaker te langzaam, of zat je hartslag duidelijk hoger dan normaal, dus je zones staan ' + (-gain) + ' s/km langzamer.';
  if (VD.easyAdj) t += ' Je hartslag bij je rustige runs zat vaker duidelijk ' + (VD.easyAdj > 0 ? 'hoger' : 'lager') + ' dan normaal, dus je rustige tempo is ' + Math.abs(VD.easyAdj) + ' s/km ' + (VD.easyAdj > 0 ? 'langzamer' : 'sneller') + '.';
  if (VD.est) t += ' Rustige runs geven een voorzichtige schatting: vul een recente 5 km-tijd in voor nauwkeurigere zones.';
  return t + ' De voorspelling voor langere afstanden gaat ervan uit dat je daar ook voor getraind hebt.';
}
function trendHtml() {   // je laatste runs met een plan: uitvoering en inspanning onder elkaar
  const L = D.runs.filter(r => r.date >= ymd(addDays(C.t, -56))).map(r => ({r, ev: evalRun(r, vdForRun(r))})).filter(x => x.ev && x.ev.exec != null).slice(0, 8);
  if (!L.length) return '<p class="empty sm">Na je eerste geplande run zie je hier je scores.</p>';
  return L.map(({r, ev}) => { const B = sband(ev.exec), E = ev.effort ? EFFORT[ev.effort.key] : null; return '<button class="tr" data-act="' + esc(r.id) + '"><span class="rb" style="background:' + (B.min === 55 ? 'var(--thr);color:var(--ink)' : B.c) + '">' + ev.exec + '</span><span class="rtx"><b>' + esc(ev.rec.title) + '</b><span>' + fdate(r.date) + ' · ' + kmFmt(r.km) + ' km</span></span>' + (E ? '<span class="pill" style="background:' + E.t + ';color:' + E.c + '">' + E.n + '</span>' : '') + '</button>'; }).join('');
}
function renderStats() {
  if (VD) {
    const L = [['5 km',5000],['10 km',10000],['Halve marathon',21097.5],['Marathon',42195]];
    $('#race').innerHTML = L.map(([n,m]) => { const s = predict(VD.vd, m); return '<div><span>' + n + '</span><b>' + mmss(s) + '</b><span>' + pace(s/(m/1000)) + ' /km</span></div>'; }).join('');
    $('#raceNote').textContent = raceNote();
    $('#zones').innerHTML = '<div class="z"><i style="background:var(--ink)"></i><span>Drempeltempo<span class="xs mute"> · voor intervals.icu</span></span><b>' + pace(thrPace(VD.vd)) + '</b></div>' + Object.entries(Z).map(([k,z]) => { const p = zPace(k); return '<div class="z"><i style="background:' + z.c + '"></i><span>' + z.n + '<span class="xs mute"> · ' + z.hr[0] + '–' + z.hr[1] + '% HR</span></span><b>' + pace(p[1]) + '–' + pace(p[0]) + '</b></div>'; }).join('');
  } else {
    $('#race').innerHTML = '';
    $('#raceNote').textContent = 'Nog te weinig runs voor een voorspelling. Vul bij Instellingen een recente 5 km-tijd in.';
    $('#zones').innerHTML = Object.values(Z).map(z => '<div class="z"><i style="background:' + z.c + '"></i><span>' + z.n + '</span><b>' + z.hr[0] + '–' + z.hr[1] + '% HR</b></div>').join('');
  }
  $('#trend').innerHTML = trendHtml();
  const W = weekly(D.runs, 8), mx = Math.max(1, ...W.map(w => w.km));
  $('#wbars').innerHTML = W.map(w => '<div class="b' + (w.current ? ' cur' : '') + '"><span>' + w.start.getDate() + ' ' + MON[w.start.getMonth()] + '</span><div><div class="t" style="width:' + (w.km/mx*100).toFixed(1) + '%"></div></div><span class="v">' + kmFmt(w.km) + ' km</span></div>').join('');
  $('#runs').innerHTML = D.runs.slice(0,10).map(r => { const p = r.km > 0 ? r.min*60/r.km : 0, fi = rpeIdx(S.fb[r.id] ?? r.rpe);
    return '<button class="run asbtn" data-act="' + esc(r.id) + '"><span><b style="font-weight:600">' + fdate(r.date) + '</b><span class="mute"> · ' + esc(r.name) + '</span><br><span class="xs mute">' + (p ? pace(p) + ' /km' : '') + (r.hr ? ' · ' + Math.round(r.hr) + ' bpm' : '') + (fi >= 0 ? ' · ' + RPEL[fi].toLowerCase() : '') + '</span></span><b>' + kmFmt(r.km) + ' km</b></button>'; }).join('') || '<p class="empty sm">Nog geen runs.</p>';
  drawFit();
}
const fitSvg = $('#fitSvg');
function drawFit() {
  if (!D) return;
  const w = D.wellness.filter(x => x.ctl != null && x.atl != null), Wd = fitSvg.clientWidth, H = fitSvg.clientHeight;
  if (!Wd || !w.length) { fitSvg.innerHTML = w.length ? '' : '<text x="8" y="24" font-size="14" fill="var(--mute)">Nog geen data</text>'; return; }
  const pl = 28, pb = 22, pt = 8, iw = Wd - pl - 4, ih = H - pb - pt, tsb = w.map(x => x.ctl - x.atl);
  const hi = Math.max(10, ...w.map(x => Math.max(x.ctl, x.atl))), lo = Math.min(0, ...tsb);
  const y = v => pt + ih - (v-lo)/(hi-lo)*ih, x = i => pl + (w.length === 1 ? iw/2 : i/(w.length-1)*iw), bw = Math.max(1, iw/w.length - 1.5);
  const line = k => w.map((p,i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[k]).toFixed(1)).join('');
  const ticks = [0, Math.round(hi/2), Math.round(hi)].concat(y(lo) - y(0) > 16 ? [Math.round(lo)] : []), step = Wd < 520 ? 14 : 7;
  fitSvg.innerHTML = ticks.map(v => '<line x1="' + pl + '" x2="' + (pl+iw) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)"/><text x="' + (pl-6) + '" y="' + (y(v)+4) + '" text-anchor="end" font-size="11" fill="var(--mute)">' + v + '</text>').join('') +
    tsb.map((v,i) => '<rect x="' + (x(i)-bw/2).toFixed(1) + '" width="' + bw.toFixed(1) + '" y="' + Math.min(y(v),y(0)).toFixed(1) + '" height="' + Math.abs(y(v)-y(0)).toFixed(1) + '" rx="1" fill="var(--easy)" opacity=".55"/>').join('') +
    '<path d="' + line('atl') + '" fill="none" stroke="var(--vo2)" stroke-width="1.8"/><path d="' + line('ctl') + '" fill="none" stroke="var(--acc)" stroke-width="2.6"/>' +
    w.map((p,i) => (i % step === 0 || i === w.length-1) ? '<text x="' + x(i) + '" y="' + (H-5) + '" text-anchor="' + (i === w.length-1 ? 'end' : i === 0 ? 'start' : 'middle') + '" font-size="11" fill="var(--mute)">' + parse(p.date).getDate() + ' ' + MON[parse(p.date).getMonth()] + '</text>' : '').join('');
}
new ResizeObserver(drawFit).observe(fitSvg);

/* ===== Agenda ===== */
let AGM = null, AGSEL = null, AGLIST = [], agSwiped = 0;
const AGC = {};
function agActs(gs, ge) {
  if (!isLive() || gs >= addDays(C.t, -HIST)) return D.acts;
  const key = ymd(gs);
  if (AGC[key]) return AGC[key];
  if (!AGC[key + '_p']) {
    AGC[key + '_p'] = 1;
    api('/activities?oldest=' + ymd(gs) + '&newest=' + ymd(ge))
      .then(a => { AGC[key] = (a || []).map(mapAct).sort(byNewest); renderAgenda(); })
      .catch(e => { delete AGC[key + '_p']; showMsg(esc(e.message), 'err'); });
  }
  return null;
}
function agLabel(a) {
  if (a.cat === 'run') return kmFmt(a.km) + ' km';
  if (a.cat === 'kracht') return 'Kracht';
  if (a.cat === 'fiets') return a.km >= 1 ? 'Fiets ' + Math.round(a.km) : 'Fiets';
  return typeNl(a.type).split(' ')[0];
}
function planLabel(s) {
  if (s.type === 'Vrij') return 'Vrij';
  if (s.type === 'Doel') return 'Doel ' + kmFmt(s.info.G.km);
  if (s.type === 'Lang') return s.sub || 'Lang';
  if (s.type === 'Test') return '5k test';
  if (s.type === 'Intervallen') return /^Drempel/.test(s.title) ? 'Drempel' : /^VO2/.test(s.title) ? 'VO2max' : 'Interval';
  return 'Rustig';
}
function renderAgenda() {
  if (!D || !C) return;
  if (!AGM) AGM = new Date(C.t.getFullYear(), C.t.getMonth(), 1);
  const y = AGM.getFullYear(), mo = AGM.getMonth(), gs = monday(AGM);
  const dim = new Date(y, mo+1, 0).getDate(), rows = Math.ceil((((AGM.getDay()+6)%7) + dim) / 7), ge = addDays(gs, rows*7 - 1);
  $('#agTitle').textContent = cap(MONL[mo]) + ' ' + y;
  // maandknoppen: 3 maanden terug tot het einde van het plan
  const lastPlan = allSessions().reduce((a,s) => s.date > a ? s.date : a, ymd(C.t));
  let m = new Date(C.t.getFullYear(), C.t.getMonth() - 3, 1);
  const endP = parse(lastPlan), end = new Date(Math.max(new Date(endP.getFullYear(), endP.getMonth(), 1), new Date(C.t.getFullYear(), C.t.getMonth()+1, 1), AGM));
  if (AGM < m) m = new Date(AGM);
  let ch = '';
  for (; m <= end; m = new Date(m.getFullYear(), m.getMonth()+1, 1)) {
    if (m.getMonth() === 0 && ch) ch += '<span class="yr">' + m.getFullYear() + '</span>';
    ch += '<button data-agm="' + m.getFullYear() + '-' + (m.getMonth()+1) + '"' + (m.getTime() === AGM.getTime() ? ' class="on"' : '') + '>' + MON[m.getMonth()] + '</button>';
  }
  const cEl = $('#agChips'); cEl.innerHTML = ch;
  const on = cEl.querySelector('.on'); if (on) cEl.scrollLeft = on.offsetLeft - cEl.clientWidth/2 + on.offsetWidth/2;
  const list = agActs(gs, ge); AGLIST = list || [];
  const today = ymd(C.t);
  let g = '';
  for (let i = 0; i < rows*7; i++) {
    const d = addDays(gs, i), ds = ymd(d), items = [];
    for (const a of AGLIST.filter(a => a.date === ds).sort((a,b) => a.time < b.time ? -1 : 1)) items.push('<span class="ev" style="background:' + CAT[a.cat].c + '">' + esc(agLabel(a)) + '</span>');
    const s = sessionOn(ds);
    if (s) { const x = sesStatus(s); if (x === 'plan') items.push('<span class="ev plan" style="color:' + CAT.run.c + '">' + esc(planLabel(s)) + '</span>'); else if (x !== 'done') items.push('<span class="ev miss">' + esc(planLabel(s)) + '</span>'); }
    const bs = bikeOn(ds);
    if (bs) { const x = bikeStatus(bs); if (x === 'plan') items.push('<span class="ev plan" style="color:' + CAT.fiets.c + '">Fiets ' + bs.min + "'</span>"); else if (x === 'miss') items.push('<span class="ev miss">Fiets ' + bs.min + "'</span>"); }
    if (inVac(ds) && !items.length) items.push('<span class="ev" style="background:var(--surf);color:var(--mute)">Vrij</span>');
    const shown = items.slice(0, 3).join('') + (items.length > 3 ? '<span class="more">+' + (items.length - 3) + '</span>' : '');
    g += '<button class="cd' + (d.getMonth() !== mo ? ' out' : '') + (ds === today ? ' today' : '') + (ds === AGSEL ? ' sel' : '') + '" data-ag="' + ds + '" aria-label="' + DNL[d.getDay()] + ' ' + d.getDate() + ' ' + MONL[d.getMonth()] + '"><span class="n">' + d.getDate() + '</span>' + shown + '</button>';
  }
  $('#agGrid').innerHTML = g;
  $('#agLegend').innerHTML = Object.values(CAT).map(c => '<span><i style="background:' + c.c + '"></i>' + c.n + '</span>').join('') + '<span><i class="pl"></i>Gepland</span><span><i class="ms"></i>Gemist</span>';
  $('#agNote').textContent = list ? '' : 'Activiteiten laden…';
}
function actCard(a) {
  const c = CAT[a.cat], p = a.cat === 'run' && a.km > 0 ? a.min*60/a.km : 0, fi = rpeIdx(S.fb[a.id] ?? a.rpe), main = [], sec = [];
  if (a.km >= 0.1) main.push([a.km.toFixed(2).replace('.', ','), 'km']);
  main.push([mmss(a.min*60), 'tijd']);
  if (p) main.push([pace(p), '/km']);
  else if (a.cat === 'fiets' && a.km > 0 && a.min > 0) main.push([fmt1(a.km/(a.min/60)), 'km/u']);
  if (a.hr) main.push([Math.round(a.hr), 'hartslag']);
  if (a.hrmax) sec.push('max ' + Math.round(a.hrmax) + ' bpm');
  if (a.elev) sec.push(Math.round(a.elev) + ' m stijgen');
  if (a.kcal) sec.push(Math.round(a.kcal) + ' kcal');
  if (a.load != null) sec.push('belasting ' + Math.round(a.load));
  if (fi >= 0) sec.push('voelde ' + RPEL[fi].toLowerCase());
  return '<button class="card" data-act="' + esc(a.id) + '"><div class="kicker"><i class="dot" style="background:' + c.c + '"></i>' + esc(typeNl(a.type)) + (a.time ? ' · ' + a.time : '') + '</div><div class="big" style="font-size:22px">' + esc(a.name) + '</div>' + metaRow(main) +
    (sec.length ? '<p class="note">' + sec.join(' · ') + '</p>' : '') + '<span class="more-l">Alle details ›</span></button>';
}
function planCard(s) {
  if (s.type === 'Vrij') return sesStatus(s) === 'done' ? '' : freeCard(s, '');
  const x = sesStatus(s), can = s.date >= ymd(C.t) && x !== 'done';
  return '<div class="card"><div class="kicker">' + sesPill(s, 'Gepland') + '<span>' + esc(s.type) + '</span>' + (s.moved ? '<span>verplaatst</span>' : '') + '</div><div class="big" style="font-size:22px">' + sesTitle(s) + '</div>' + sesMeta(s) + profile(s, 'mini') +
    btns(btn('Workout', 'data-open="' + s.orig + '"'), can && btn('Aanpassen', 'data-edit="' + s.orig + '"')) + '</div>';
}
function openAgDay(ds) {
  const d = parse(ds), acts = AGLIST.filter(a => a.date === ds).sort((a,b) => a.time < b.time ? -1 : 1), s = sessionOn(ds), future = ds >= ymd(C.t);
  const bs = bikeOn(ds), showPlan = (s && sesStatus(s) !== 'done') || (bs && bikeStatus(bs) !== 'done');
  let body = acts.map(actCard).join('') + (s ? planCard(s) : '') + (bs && bikeStatus(bs) !== 'done' ? bikeCard(bs) : '');
  if (!body) body = '<p class="mute">' + (inVac(ds) ? 'Vakantie van ' + vacTxt(vacOf(ds)) + ', geen training.' : future ? 'Niets gepland. Rustdag.' : 'Geen activiteiten op deze dag.') + '</p>';
  if (future && inVac(ds)) body += btns(btn('Vakantie aanpassen', 'data-go="vac"')); else if (future && !s && !runsOn(ds).length) body += btns(btn('Zelf iets plannen', 'data-edit="' + ds + '"'));
  openSheet(sheetHead(cap(DNL[d.getDay()]) + ' ' + d.getDate() + ' ' + MONL[d.getMonth()], acts.length ? acts.length + (acts.length === 1 ? ' activiteit' : ' activiteiten') : showPlan ? 'Gepland' : 'Agenda') + body);
}
const agGo = n => { AGM = new Date(AGM.getFullYear(), AGM.getMonth() + n, 1); renderAgenda(); };
function renderAll() { renderHeader(); renderStrip(); renderDay(); renderProgress(); renderPlan(); renderStats(); renderAgenda(); }
