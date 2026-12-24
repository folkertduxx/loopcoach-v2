/* ========== 13. bediening: vensters, knoppen, instellingen en opstarten ========== */
let lastFocus = null;
// full: een heel scherm met blauwe bovenkant (een training van dichtbij), anders een venster van onderen
function openSheet(html, full) { $('#toast').classList.remove('on'); $('#sheet').classList.toggle('full', !!full); document.body.classList.toggle('full-sheet', !!full); if (!document.body.classList.contains('open-sheet')) lastFocus = document.activeElement; $('#sheetBody').innerHTML = html; $('#sheet').scrollTop = 0; $('#fback').classList.remove('on'); document.body.classList.add('open-sheet'); setTimeout(() => { const b = $('#sheet .xbtn'); if (b) b.focus({preventScroll: true}); }, 50); }
function closeSheet() { document.body.classList.remove('open-sheet', 'full-sheet'); if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll: true}); }
const findOrig = o => allSessions().find(s => s.orig === o);
const sheetHead = (t, sub) => '<div class="top" style="margin-bottom:6px"><div><div class="kicker">' + sub + '</div><h2 id="shTitle" style="margin:4px 0 0;font-size:25px;font-weight:800;letter-spacing:-.03em">' + t + '</h2></div><button class="xbtn" aria-label="Sluiten">×</button></div>';
const ICB = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
// bovenkant van een heel scherm: terugknop, titel en de baan
const fullHead = (t, sub, back, H) => '<div class="fh"><div class="wrap"><div class="fhtop"><button class="' + (back ? 'rbtn' : 'xbtn') + ' glass" ' + (back || '') + ' aria-label="' + (back ? 'Terug' : 'Sluiten') + '">' + ICB + '</button><div style="flex:1"><h2 id="shTitle">' + t + '</h2><div class="fsub">' + sub + '</div></div>' + (back ? '<button class="xbtn glass" aria-label="Sluiten">×</button>' : '') + '</div>' + (H ? '<div class="field">' + fieldHtml(H, Math.min(100, heroR())) + '</div>' : '') + '</div></div>';
const fullBody = h => '<div class="fbody"><div class="wrap">' + h + '</div></div>';
const opt = (attr, t, sub) => '<button class="opt" ' + attr + '><span><b>' + t + '</b><span>' + sub + '</span></span><span class="chev">›</span></button>';
const field = (id, label, attrs, note) => '<label class="f" for="' + id + '">' + label + '</label><input id="' + id + '" ' + attrs + '>' + (note ? '<p class="note">' + note + '</p>' : '');

/* ===== workout bekijken ===== */
const stepRow = x => '<div class="stp"><i style="background:' + Z[x.z].c + '"></i><div><div class="lbl">' + (x.test ? '5 km test' : Z[x.z].n) + '</div><div class="tg">' + esc(targetHuman(x)) + '</div></div><div class="d">' + (x.km ? kmFmt(x.km) + ' km' : hum(x.sec)) + '</div></div>';
function openWorkout(o) {
  const s = findOrig(o); if (!s) return;
  const NL = {Warmup:'Inlopen', 'Main set':'Kern', Cooldown:'Uitlopen'};
  const body = s.blocks.map(b => b.reps > 1 ? '<div class="rep"><div class="h">' + b.reps + '× herhalen</div>' + b.steps.map(stepRow).join('') + '</div>'
    : (b.label ? '<div class="sm mute" style="font-weight:600;margin-top:12px">' + NL[b.label] + '</div>' : '') + b.steps.map(stepRow).join('')).join('');
  openSheet(sheetHead(sesTitle(s), fdate(s.date) + ' · <span class="pill">' + esc(s.type) + '</span>') + sesMeta(s) + profile(s, flat(s).length > 1 ? 'lg' : 'mini') + '<p class="sm mute" style="margin:8px 0 4px">' + esc(s.why) + '</p>' + body +
    (s.date >= ymd(C.t) && sesStatus(s) !== 'done' ? btns(btn('Verplaats', 'data-move="' + s.orig + '"'), btn(s.skipped ? 'Toch doen' : 'Overslaan', 'data-skip="' + s.orig + '"'), btn('Meer', 'data-edit="' + s.orig + '"')) : '') +
    '<p class="note">' + (S.target === 'hr' || !VD ? 'Op je horloge: hartslagdoelen. Je horloge piept als je hartslag buiten de zone komt.' : 'Op je horloge: tempodoelen per stap. Je horloge piept en trilt als je te snel of te langzaam gaat.') + '</p>');
}
/* ===== een dag aanpassen ===== */
function openEdit(ds) {
  const s = findOrig(ds), changed = S.own[ds] || S.free[ds];
  openSheet(sheetHead(s ? esc(s.title) : 'Zelf iets plannen', fdate(s ? s.date : ds)) +
    (s && s.type !== 'Vrij' ? opt('data-move="' + ds + '"', 'Verplaatsen', 'Naar een andere dag in dezelfde week') + opt('data-skip="' + ds + '"', s.skipped ? 'Toch doen' : 'Overslaan', s.skipped ? 'Zet hem terug in je plan' : 'Het plan past zich aan') : '') +
    opt('data-own="' + ds + '"', S.own[ds] ? 'Eigen training wijzigen' : 'Eigen training', 'Rustige run, intervallen of een 5 km-test') +
    (S.free[ds] ? '' : opt('data-free="' + ds + '"', 'Vrije run', 'Geen doel op je horloge, alleen je hartslag bekijken')) +
    opt('data-vacfrom="' + ds + '"', 'Vakantie', 'Een periode zonder trainingen') +
    (changed ? opt('data-reset="' + ds + '"', 'Terug naar het plan', 'Haal je eigen keuze voor deze dag weg') : ''));
}
function openMove(o) {
  const s = findOrig(o); if (!s) return;
  const mon = monday(parse(s.orig)), today = ymd(C.t), taken = new Set(allSessions().filter(x => x.orig !== o).map(x => x.date));
  const heavy = x => x.role === 'quality' || x.role === 'long' || (x.own && x.type !== 'Rustig');
  const hard = allSessions().filter(x => x.orig !== o && !x.skipped && heavy(x)).map(x => x.date), isH = heavy(s);
  const chips = Array.from({length:7}, (_,i) => { const d = addDays(mon,i), ds = ymd(d), dis = ds < today || taken.has(ds) || inVac(ds), near = isH && hard.some(x => Math.abs(parse(x) - d) <= DAY*1.1);
    return '<button data-to="' + ds + '" data-o="' + o + '" data-near="' + (near ? 1 : 0) + '"' + (dis ? ' disabled' : '') + (ds === s.date ? ' style="border-color:var(--acc);color:var(--acc)"' : '') + '>' + DN[d.getDay()] + ' ' + d.getDate() + (near && !dis ? '<span class="xs" style="display:block;color:#8a5000;font-weight:600">zwaar ernaast</span>' : '') + '</button>'; }).join('');
  openSheet(sheetHead('Verplaats ' + esc(s.title.charAt(0).toLowerCase() + s.title.slice(1)), 'Nu op ' + fdate(s.date)) + '<p class="sm mute">Kies een andere dag in dezelfde week.</p><div class="movechips">' + chips + '</div>' +
    (isH ? '<p class="note">Bij "zwaar ernaast" staat er de dag ervoor of erna ook een zware training. Kan, maar is minder goed voor je herstel.</p>' : '') + btns(s.moved && btn('Terug naar ' + fdate(s.orig), 'data-unmove="' + o + '"')));
}
const SPEC0 = {easy:{kind:'easy', km:8}, int:{kind:'int', z:'thr', reps:3, on:8, off:2}, test:{kind:'test', sec:1320}};
function openOwn(ds, kind) {
  const cur = S.own[ds], k = kind || (cur ? cur.kind : 'easy'), o = cur && cur.kind === k ? cur : SPEC0[k];
  const tab = (v, t) => '<button data-ownkind="' + v + '" data-ds="' + ds + '"' + (v === k ? ' class="on"' : '') + '>' + t + '</button>';
  const f = k === 'easy' ? field('oKm', 'Afstand (km)', 'type="number" inputmode="decimal" step="0.1" min="1" max="60" value="' + o.km + '"') + field('oPace', 'Vast tempo per km (optioneel)', 'type="text" inputmode="numeric" placeholder="bijv. 5:45" value="' + (o.spk ? pace(o.spk) : '') + '"', 'Leeg laten: je rustige zone.')
    : k === 'int' ? '<label class="f" for="oZ">Soort</label><select id="oZ">' + Object.entries(OWNZ).map(([z, n]) => '<option value="' + z + '"' + (z === o.z ? ' selected' : '') + '>' + n + '</option>').join('') + '</select><div class="three"><div>' + field('oReps', 'Aantal', 'type="number" inputmode="numeric" min="1" max="20" value="' + o.reps + '"') + '</div><div>' + field('oOn', 'Minuten', 'type="number" inputmode="decimal" step="0.5" min="0.5" max="60" value="' + o.on + '"') + '</div><div>' + field('oOff', 'Rust (min)', 'type="number" inputmode="decimal" step="0.5" min="0.5" max="10" value="' + o.off + '"') + '</div></div><p class="note">Met 12 minuten inlopen en 10 minuten uitlopen.</p>'
    : field('oSec', 'Doeltijd op 5 km', 'type="text" inputmode="numeric" placeholder="bijv. 22:00" value="' + mmss(o.sec) + '"', 'Met inlopen en drie korte versnellingen. Je tijd wordt daarna de basis voor je zones.');
  openSheet(sheetHead('Eigen training', fdate(ds)) + '<div class="seg">' + tab('easy', 'Rustig') + tab('int', 'Intervallen') + tab('test', '5 km-test') + '</div>' + f + btns(btn('Opslaan', 'data-saveown="' + ds + '" data-kind="' + k + '"', '')));
}
function saveOwn(ds, k) {
  const n = id => parseFloat(String($(id).value).replace(',', '.')); let o;
  if (k === 'easy') { const km = n('#oKm'), p = $('#oPace').value.trim(), spk = p ? secOf(p) : null; if (!(km >= 1 && km <= 60)) return toast('Vul een afstand tussen 1 en 60 km in.'); if (p && !(spk >= 150 && spk <= 720)) return toast('Vul je tempo in als 5:45.'); o = {kind:'easy', km: Math.round(km*10)/10, ...(spk ? {spk} : {})}; }
  else if (k === 'int') { o = {kind:'int', z: $('#oZ').value, reps: Math.round(n('#oReps')), on: n('#oOn'), off: n('#oOff')}; if (!(o.reps >= 1 && o.reps <= 20 && o.on >= .5 && o.on <= 60 && o.off >= .5 && o.off <= 10)) return toast('Controleer het aantal, de minuten en de rust.'); }
  else { const sec = secOf($('#oSec').value); if (!(sec > 780 && sec < 3000)) return toast('Vul je doeltijd in als 22:00.'); o = {kind:'test', sec}; }
  S.own[ds] = o; delete S.free[ds]; delete S.skips[ds]; delete S.moves[ds]; SEL = ds; applyChange('Training staat op ' + fdate(ds));
}
/* ===== doelen en vakantie ===== */
const listRow = (t, sub, attr) => '<div class="lrow"><span><b>' + t + '</b><span>' + sub + '</span></span><button class="xbtn" ' + attr + ' aria-label="Verwijderen">×</button></div>';
function openGoals() {
  const L = goalList();
  openSheet(sheetHead('Doelen', 'Plan') + (L.map(g => listRow(kmFmt(g.km) + ' km', fdate(g.date) + (g.date < ymd(C.t) ? ' · geweest' : ''), 'data-delgoal="' + g.date + '"')).join('') || '<p class="note">Geen doel. Je loopt gewone blokken van 8 weken.</p>') +
    '<h3 style="margin-top:22px">Doel toevoegen</h3><div class="two"><div>' + field('gKm', 'Afstand (km)', 'type="number" inputmode="decimal" step="0.1" min="3" max="60" placeholder="21,1"') + '</div><div>' + field('gDate', 'Datum', 'type="date"') + '</div></div>' +
    '<p class="note">Naar je eerste doel bouwt het plan in 8 weken op. Ligt een volgend doel er kort achter, dan krijg je eerst een lichtere week.</p>' + btns(btn('Toevoegen', 'data-go="addgoal"', '')));
}
function openVac(from) {
  const L = S.vac.slice().sort((a, b) => a.from < b.from ? -1 : 1).filter(v => v.to >= ymd(addDays(C.t, -30)));
  openSheet(sheetHead('Vakantie', 'Geen trainingen, niets telt als gemist') + (L.map(v => listRow(vacTxt(v), v.to < ymd(C.t) ? 'geweest' : v.from <= ymd(C.t) ? 'nu' : 'gepland', 'data-delvac="' + v.from + '"')).join('') || '<p class="note">Geen vakantie ingesteld.</p>') +
    '<h3 style="margin-top:22px">Periode toevoegen</h3><div class="two"><div>' + field('vFrom', 'Van', 'type="date" value="' + (from || '') + '"') + '</div><div>' + field('vTo', 'Tot en met', 'type="date" value="' + (from || '') + '"') + '</div></div>' + btns(btn('Toevoegen', 'data-go="addvac"', '')));
}
/* ===== overstappen ===== */
function openSwitch() {
  const c = compareCal(), bad = c.rows.filter(r => !r.ok);
  openSheet(sheetHead('Overstappen op versie 2', 'Kijkstand') + '<p class="sm">Nu stuurt de oude app je trainingen naar je horloge. Na de overstap doet versie 2 dat. Laat ze dat niet allebei doen, dan overschrijven ze elkaar.</p>' +
    '<ol class="steps"><li>Open de oude app en ga naar <b>Instellingen</b>.</li><li>Zet <b>Plan automatisch naar Garmin sturen</b> uit en druk op <b>Opslaan</b>.</li><li>Druk hieronder op <b>Overstappen</b>.</li></ol>' +
    (bad.length ? '<p class="warn">' + (bad.length === 1 ? 'Eén training is' : bad.length + ' trainingen zijn') + ' nu anders dan op je horloge (' + bad.map(r => fdate(r.date)).join(', ') + '). Na de overstap geldt versie 2.</p>' : '') +
    (D.ok ? '' : '<p class="warn">Niet alle data is geladen. Probeer het zo nog eens.</p>') + btns(btn('Overstappen', 'data-go="doswitch"' + (D.ok ? '' : ' disabled'), '')) + '<p class="note">Terug kan ook: zet versturen hier uit bij Instellingen en in de oude app weer aan.</p>');
}
/* ===== welke data komt er binnen ===== */
function openData() {
  const W = D.wellness.slice(-7), last = (k, f) => { const x = W.slice().reverse().find(w => w[k] > 0); return x ? f(x[k]) + ' · ' + fdate(x.date) : null; };
  const row = (n, v, no) => '<div class="lrow"><span><b>' + n + '</b><span>' + (v ? esc(v) : no || 'komt niet binnen') + '</span></span><span class="' + (v ? 'ok' : 'mute') + '">' + (v ? '✓' : '–') + '</span></div>';
  const r = D.runs.find(x => anOf(x.id)), a = r && anOf(r.id), q = D.runs.find(x => { const p = planForRun(x); return p && p.steps.length > 1 && anOf(x.id); }), qa = q && anOf(q.id);
  openSheet(sheetHead('Welke data komt binnen', D.ts ? 'Bijgewerkt ' + fdate(ymd(new Date(D.ts))) + ' om ' + pad(new Date(D.ts).getHours()) + ':' + pad(new Date(D.ts).getMinutes()) : 'Nog niet geladen') +
    '<div class="gl">Laatste nachten</div>' + row('HRV', last('hrv', x => Math.round(x) + ' ms')) + row('Slaapscore', last('sleepScore', x => Math.round(x))) + row('Rusthartslag', last('rhr', x => Math.round(x))) + row('Hartslag in je slaap', last('sleepHr', x => Math.round(x))) + row('Ademhaling in je slaap', last('resp', x => fmt1(x) + ' per minuut')) + row('VO2max van Garmin', last('vo2max', x => fmt1(x))) +
    '<div class="gl">Laatste run' + (r ? ' · ' + fdate(r.date) : '') + '</div>' + row('Tempo en afstand', a && a.t ? kmFmt(r.km) + ' km' : null) + row('Hartslag', a && a.h && a.h.some(x => x > 40) ? 'gemiddeld ' + Math.round(r.hr || mean(a.h.filter(x => x > 40))) : null) + row('Buitentemperatuur', a && num(a.temp) ? Math.round(a.temp) + ' °C' : null) + row('Heuvels', a && a.e ? 'omgerekend naar vlak' : null, 'vlak genoeg, geen correctie nodig') +
    '<div class="gl">Laatste intervaltraining' + (q ? ' · ' + fdate(q.date) : '') + '</div>' + row('Stappen uit je Garmin-bestand', qa && qa.fit === 'stappen' ? 'exacte start van elk blok' : null, qa && qa.fit ? qa.fit + ', de app zoekt de blokken op tempo' : 'nog niet gelezen') + row('Trainingseffect', qa && qa.te ? fmt1(qa.te.aer) : null) +
    '<div class="gl">Kalender</div>' + row('Trainingen van de coach', D.events.filter(e => e.name.startsWith(PFX)).length ? D.events.filter(e => e.name.startsWith(PFX)).length + ' gevonden' : null) + row('Maximale hartslag', D.maxHr ? D.maxHr + ' slagen' : null) +
    btns(btn('Runs opnieuw lezen', 'data-go="reread"')));
}
const backup = () => { const {apiKey, lastSig, ...rest} = S; return JSON.stringify(rest); };

/* ===== knoppen ===== */
function applyChange(msg) { rebuild(); renderAll(); closeSheet(); autoPush(msg); }
const GO = {
  goals: () => openGoals(), vac: () => openVac(), switch: () => openSwitch(), data: () => openData(), refresh: () => refresh(),
  key: () => connect($('#fKey0').value),
  addgoal: () => { const km = parseFloat(String($('#gKm').value).replace(',', '.')), date = $('#gDate').value; if (!(km >= 3 && km <= 60) || !date) return toast('Vul een afstand en een datum in.'); if (date <= ymd(C.t)) return toast('Kies een datum in de toekomst.'); S.goals = S.goals.filter(g => g.date !== date).concat({km: Math.round(km*10)/10, date}); applyChange('Doel toegevoegd'); },
  addvac: () => { const from = $('#vFrom').value, to = $('#vTo').value; if (!from || !to || to < from) return toast('Vul een begin en een einde in.'); S.vac = S.vac.filter(v => v.from !== from).concat({from, to}); applyChange('Vakantie ingesteld'); },
  doswitch: async () => { S.write = true; S.lastSig = ''; save(); closeSheet(); fillForm(); renderAll(); try { const r = await push(); renderAll(); toast('Versie 2 stuurt nu je trainingen: ' + r.n + ' verstuurd.'); } catch(e) { showMsg(esc(e.message), 'err'); } },
  push: async t => {
    t.disabled = true; t.textContent = 'Versturen…';
    try { D = await loadLive(); rebuild(); const r = await push(); toast(r.n + ' trainingen verstuurd' + (r.removed ? ', ' + r.removed + ' oude weg' : '') + '. Sync je horloge.'); } catch(e) { showMsg(esc(e.message), 'err'); window.scrollTo(0,0); }
    renderAll();
  },
  reread: () => { AN = {}; writeStore(AN_KEY, {v: AN_V, d: AN}); for (const k of Object.keys(ACTD)) delete ACTD[k]; closeSheet(); toast('Je runs worden opnieuw gelezen'); analyzeRecent().then(() => { rebuild(); renderAll(); }); }
};
const drop = (o, k) => { delete o[k]; };
document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) { if (e.target.id === 'scrim') closeSheet(); return; }
  const d = t.dataset;
  if (d.delgoal) { S.goals = S.goals.filter(g => g.date !== d.delgoal); return applyChange('Doel verwijderd'); }
  if (d.delvac) { S.vac = S.vac.filter(v => v.from !== d.delvac); return applyChange('Vakantie verwijderd'); }
  if (t.classList.contains('xbtn')) return closeSheet();
  if (d.go) return GO[d.go](t);
  if (d.res) return d.res === 'R' ? openRide() : openAnalysis(d.res);
  if (d.resback) return RES && openActivity(RES.id, AGSEL);
  if (d.act) return openActivity(d.act, document.body.classList.contains('open-sheet') ? AGSEL : (AGSEL = null));
  if (d.agback) return openAgDay(d.agback);
  if (d.open) return openWorkout(d.open);
  if (d.edit) return openEdit(d.edit);
  if (d.move) return openMove(d.move);
  if (d.own) return openOwn(d.own);
  if (d.ownkind) return openOwn(d.ds, d.ownkind);
  if (d.saveown) return saveOwn(d.saveown, d.kind);
  if (d.vacfrom) return openVac(d.vacfrom);
  if (d.free) { S.free[d.free] = {title:'Vrije run', sub:'', why:'Geen doeltempo en geen schema. Start gewoon Run op je horloge, daarna zie je je hartslag.'}; drop(S.own, d.free); SEL = d.free; return applyChange('Vrije run op ' + fdate(d.free)); }
  if (d.reset) { drop(S.own, d.reset); drop(S.free, d.reset); drop(S.plans, d.reset); return applyChange('Het plan geldt weer op ' + fdate(d.reset)); }
  if (d.to) {
    if (d.to === d.o) drop(S.moves, d.o); else S.moves[d.o] = d.to;
    SEL = d.to; return applyChange('Verplaatst naar ' + fdate(d.to) + (d.near === '1' ? '. Let op: twee zware dagen achter elkaar' : ''));
  }
  if (d.unmove) { drop(S.moves, d.unmove); SEL = d.unmove; return applyChange('Teruggezet'); }
  if (d.skip) { const o = d.skip; if (S.skips[o]) drop(S.skips, o); else S.skips[o] = true; return applyChange(S.skips[o] ? 'Overgeslagen, het plan is aangepast' : 'Staat weer in je plan'); }
  if (d.fb) {
    const id = d.fb, i = +d.i; S.fb[id] = RPE[i];
    rebuild(); renderAll(); toast('Dank je! Genoteerd als ' + RPEL[i].toLowerCase());
    if (isLive()) { try { await req('/activity/' + encodeURIComponent(id), {method:'PUT', body:{icu_rpe: RPE[i], feel: i+1}}); } catch(err) { showMsg(esc(err.message), 'err'); } autoPush(); }
    return;
  }
  if (t.classList.contains('day')) { SEL = d.d; renderStrip(); renderDay(); renderHero(); return; }
  if (d.agstep) return agGo(+d.agstep);
  if (d.agm) { const [yy, mm] = d.agm.split('-').map(Number); AGM = new Date(yy, mm-1, 1); return renderAgenda(); }
  if (d.ag) { if (Date.now() - agSwiped < 400) return; AGSEL = d.ag; renderAgenda(); return openAgDay(d.ag); }
  if (t.parentElement.classList.contains('wk')) { const w = t.parentElement; w.classList.toggle('open'); t.setAttribute('aria-expanded', w.classList.contains('open')); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
$('#rchip').addEventListener('click', () => toggleStatus());
$('#rwhy').addEventListener('click', openReadiness);
// in een lang scherm zweeft de terugknop mee zodra de bovenste uit beeld is
$('#sheet').addEventListener('scroll', () => { const on = $('#sheet').scrollTop > 220; $('#fback').classList.toggle('on', on); $('#fback').tabIndex = on ? 0 : -1; }, {passive: true});
$('#fback').addEventListener('click', e => { e.stopPropagation(); const b = $('#sheet .fhtop button'); if (b) b.click(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (R) renderStatus(); });
$('#nav').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v === 'home' && C && (VIEW === 'home' || SEL < ymd(C.cur) || SEL >= ymd(addDays(C.cur, 7)))) { SEL = ymd(C.t); renderStrip(); renderDay(); }   // Vandaag is ook echt vandaag
  VIEW = b.dataset.v; renderHero();
  document.querySelectorAll('#nav button').forEach(x => { x.classList.toggle('on', x === b); if (x === b) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + b.dataset.v));
  if (b.dataset.v === 'prog') drawFit();
  if (b.dataset.v === 'agenda') renderAgenda();
  window.scrollTo(0,0);
});
{ // vegen door de maanden
  let sx = null, sy = null; const g = $('#agGrid');
  g.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, {passive: true});
  g.addEventListener('touchend', e => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { agSwiped = Date.now(); agGo(dx < 0 ? 1 : -1); }
  });
}

/* ===== instellingen ===== */
const ORDER = [1,2,3,4,5,6,0];
const dayBoxes = L => ORDER.map(d => '<label><input type="checkbox" value="' + d + '"' + (L.includes(d) ? ' checked' : '') + '><span>' + DN[d] + '</span></label>').join('');
function fillForm() {
  $('#fKey').value = S.apiKey; $('#fAth').value = S.athlete; $('#fMin').value = S.startMin; $('#f5k').value = S.pr5k;
  $('#fTarget').value = S.target; $('#fMargin').value = S.margin; $('#fWrite').checked = S.write; $('#fAuto').checked = S.auto; $('#fDemo').checked = S.demo;
  $('#fDays').innerHTML = dayBoxes(S.days); $('#fBike').innerHTML = dayBoxes(S.bikeDays || []); $('#fBikeW').value = S.bikeW || 150;
  $('#ver').textContent = 'Loopcoach versie ' + VERSION;
}
// van demo naar eigen data: wat de demo onthield hoort niet bij jou
function goLive(was) { if (!was && isLive() && !S.imported) { S.plans = {}; S.bplan = {}; S.fb = {}; } if (was !== isLive()) { STC = {}; for (const k of Object.keys(ACTD)) delete ACTD[k]; } }
function readForm() {
  const was = isLive(), key = $('#fKey').value.trim(), days = [...document.querySelectorAll('#fDays input:checked')].map(i => +i.value);
  if (key !== S.apiKey) { AN = {}; writeStore(AN_KEY, {v: AN_V, d: AN}); if (key && !S.apiKey) $('#fDemo').checked = false; }
  S.apiKey = key; S.athlete = $('#fAth').value.trim() || '0';
  const pr = $('#f5k').value.trim(), ps = secOf(pr); if (pr && !(ps > 600 && ps < 3600)) toast('Je 5 km-tijd klopt niet, vul hem in als 22:00.');
  const pn = pr && ps > 600 && ps < 3600 ? mmss(ps) : pr ? S.pr5k : ''; if (pn !== S.pr5k) S.pr5kDate = ymd(midnight()); S.pr5k = pn;
  S.startMin = clamp(+$('#fMin').value || 90, 45, 400); S.target = $('#fTarget').value; S.margin = $('#fMargin').value;
  S.auto = $('#fAuto').checked; S.demo = $('#fDemo').checked; if (days.length) S.days = days;
  if (!$('#fWrite').checked) S.write = false;
  const bw = clamp(Math.round((+$('#fBikeW').value || 150)/5)*5, 50, 400);
  if (bw !== S.bikeW) { S.bikeW = bw; S.bikeWDate = ymd(midnight()); }
  S.bikeDays = [...document.querySelectorAll('#fBike input:checked')].map(i => +i.value);
  if (S.bikeDays.length && !S.bikeFrom) S.bikeFrom = ymd(midnight());
  goLive(was);
}
$('#setForm').addEventListener('submit', e => { e.preventDefault(); const want = $('#fWrite').checked && !S.write; readForm(); S.lastSig = ''; save(); fillForm(); toast('Opgeslagen'); boot().then(() => { if (want && isLive()) openSwitch(); }); });
async function connect(key) {
  key = String(key || '').trim(); if (!key) return toast('Plak eerst je API key.');
  const was = isLive(), old = S.apiKey; S.apiKey = key; S.demo = false;
  try { await api(''); } catch(e) { S.apiKey = old; return showMsg(esc(e.message), 'err'); }
  goLive(was); save(); fillForm(); toast('Gekoppeld'); return boot();
}
$('#testBtn').addEventListener('click', async () => {
  const old = S.apiKey, ath = S.athlete, n = $('#testNote'); S.apiKey = $('#fKey').value.trim(); S.athlete = $('#fAth').value.trim() || '0';
  if (!S.apiKey) { n.textContent = 'Vul eerst je API key in.'; S.apiKey = old; return; }
  n.textContent = 'Bezig…';
  try { const a = await api(''); n.textContent = 'Gelukt! Verbonden met ' + (a && a.name ? a.name : 'je account') + '.'; } catch(err) { n.textContent = err.message; }
  S.apiKey = old; S.athlete = ath;
});
$('#forceBtn').addEventListener('click', async e => {
  const b = e.currentTarget;
  if (!isLive() || !S.write) { toast('Versie 2 staat nog in de kijkstand.'); return; }
  b.disabled = true; b.textContent = 'Bezig…';
  try {
    D = await loadLive(); rebuild(); if (!D.ok) throw new Error('Niet alle data is geladen, dus er is niets veranderd.');
    const t = ymd(C.t), old = D.events.filter(x => x.name.startsWith(PFX) && x.id != null && (x.date > t || (x.date === t && !runsOn(t).length)));
    for (const x of old) await api('/events/' + x.id, {method:'DELETE'});
    D.events = D.events.filter(x => !old.includes(x)); S.lastSig = '';
    const r = await push(); toast(r.n + ' trainingen opnieuw verstuurd. Sync je horloge.');
  } catch(err) { showMsg(esc(err.message), 'err'); window.scrollTo(0,0); }
  renderAll(); b.disabled = false; b.textContent = 'Alles opnieuw naar Garmin sturen';
});
$('#resetBtn').addEventListener('click', () => { if (goalList().some(g => g.date >= ymd(C.t))) return toast('Je plan loopt naar een doel. Haal dat eerst weg bij Plan, Doelen.'); S.planStart = ymd(monday(midnight())); S.goals = []; S.moves = {}; S.skips = {}; S.lastSig = ''; save(); toast('Nieuw blok gestart'); boot(); });
$('#copyBtn').addEventListener('click', async () => { try { await navigator.clipboard.writeText(backup()); toast('Reservekopie gekopieerd. Plak hem in een notitie.'); } catch(e) { $('#backTxt').value = backup(); toast('Kopieer de tekst uit het vak.'); } });
$('#restBtn').addEventListener('click', () => {
  try { const x = JSON.parse($('#backTxt').value); if (!x || !Array.isArray(x.goals) || !Array.isArray(x.days)) throw 0; S = {...copy(DEF), ...x, apiKey: S.apiKey, write: S.write, lastSig: ''}; save(); fillForm(); $('#backTxt').value = ''; toast('Reservekopie teruggezet'); boot(); }
  catch(e) { toast('Dit is geen geldige reservekopie.'); }
});

/* ===== opstarten en bijwerken ===== */
function tidy() {
  const cut = ymd(addDays(midnight(), -21)), old = ymd(addDays(midnight(), -90));
  for (const k of ['moves','skips']) for (const d of Object.keys(S[k])) if (d < cut) delete S[k][d];
  for (const k of ['own','free']) for (const d of Object.keys(S[k])) if (d < old) delete S[k][d];
  S.vac = S.vac.filter(v => v.to >= old); save();
}
let loading = false;
async function refresh() {
  if (loading || !isLive()) return;
  loading = true; $('#hsync').textContent = 'bijwerken';
  const today = ymd(midnight()); if (C && SEL === ymd(C.t)) SEL = today;
  D = await loadLive();
  loading = false; $('#hsync').textContent = '';
  rebuild(); renderAll(); showBanners();
  try { await autoPush(); if (await analyzeRecent()) { rebuild(); renderAll(); await autoPush(); } } catch(e) {}
}
async function boot() {
  showMsg(''); tidy();
  if (!isLive()) {
    D = demoData(); rebuild(); renderAll();
    if (await analyzeRecent()) { rebuild(); renderAll(); }
    return;
  }
  const c = cached();   // meteen de laatste data tonen, daarna verversen
  if (c) { D = build(c, {ts: c.ts}); rebuild(); renderAll(); }
  else { $('#rlabel').textContent = 'Laden'; D = build({}, {empty: true}); rebuild(); renderAll(); }
  await refresh();
}
function showBanners() {
  if (!isLive()) return;
  if (D.errors.length) {
    const auth = D.errors.some(x => x.e.status === 401 || x.e.status === 403);
    if (D.empty || auth || !D.ok) return showMsg((auth ? esc(D.errors[0].e.message) : D.ts ? 'Verversen lukte niet. Je ziet de data van ' + fdate(ymd(new Date(D.ts))) + '.' : esc(D.errors[0].e.message)) + (S.write ? ' Er wordt niets naar je horloge gestuurd.' : '') + ' <button class="inl" data-go="refresh">Opnieuw proberen</button>', 'err');
  }
  if (D.noThreshold && VD && S.target !== 'hr') return showMsg('<b>Eén ding nog voor de piepjes:</b> zet in intervals.icu bij Settings, onder Run, je <b>Threshold pace</b> op <b>' + pace(thrPace(VD.vd)) + ' /km</b>. Zonder drempeltempo komen de tempodoelen niet op je horloge.');
  showMsg('');
}
// kom je terug in de app, dan ververst hij als de data ouder is dan 10 minuten of als het een nieuwe dag is
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isLive() && D && (!D.ts || Date.now() - D.ts > 6e5 || ymd(C.t) !== ymd(midnight()))) refresh(); });
fillForm();
boot();
