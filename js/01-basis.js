/* ========== 1. hulpjes en instellingen ==========
   De bestanden in js/ worden na elkaar geladen en delen hun namen (geen modules, geen bouwstap). */
const VERSION = '2.1';
const $ = s => document.querySelector(s);
const DAY = 864e5, PFX = 'Coach: ';
const DN = ['zo','ma','di','wo','do','vr','za'];
const DNL = ['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'];
const MON = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
const MONL = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const pad = n => String(n).padStart(2,'0');
const ymd = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse = s => { const [y,m,d] = String(s).slice(0,10).split('-').map(Number); return new Date(y,m-1,d); };
const addDays = (d,n) => { const x = new Date(d.getFullYear(),d.getMonth(),d.getDate()); x.setDate(x.getDate()+n); return x; };
const monday = d => addDays(d, -((d.getDay()+6)%7));
const midnight = () => { const d = new Date(); return new Date(d.getFullYear(),d.getMonth(),d.getDate()); };
const wkDiff = (a,b) => Math.round((a-b)/(7*DAY));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = x => typeof x === 'number' && isFinite(x);
const mean = a => { const v = a.filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((s,x)=>s+x,0)/v.length : null; };
const clamp = (x,a,b) => Math.max(a, Math.min(b, x));
// rechte lijnen tussen punten [x, y], vlak buiten de uiteinden
const lerp = (x, P) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [x0,y0] = P[i-1], [x1,y1] = P[i]; return y0 + (y1-y0)*(x-x0)/(x1-x0); } return P[P.length-1][1]; };
const fdate = s => { const d = parse(s); return DN[d.getDay()]+' '+d.getDate()+' '+MON[d.getMonth()]; };
const cap = s => s.replace(/^./, c => c.toUpperCase());
const dur = sec => { sec = Math.round(sec); const m = Math.floor(sec/60), s = sec%60; return (m ? m+'m' : '') + (s ? s+'s' : ''); };
const hum = sec => { sec = Math.round(sec); if (sec < 60) return sec+' s'; const m = Math.floor(sec/60), s = sec%60; return s ? m+':'+pad(s)+' min' : m+' min'; };
const mmss = sec => { sec = Math.round(sec); const h = Math.floor(sec/3600), m = Math.floor(sec%3600/60), s = sec%60; return h ? h+':'+pad(m)+':'+pad(s) : m+':'+pad(s); };
const pace = spk => { const s = Math.round(spk); return Math.floor(s/60)+':'+pad(s%60); };
const fmt1 = x => x.toFixed(1).replace('.', ',');
const kmFmt = x => String(Math.round(x*10)/10).replace('.', ',');
const half = x => Math.round(x*2)/2;
const signed = x => { const r = Math.round(x); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r); };
const slagen = n => Math.abs(n) + (Math.abs(n) === 1 ? ' slag' : ' slagen');
// "22:00", "22.00", "22" of "1:45:00" naar seconden
const secOf = t => { const p = String(t || '').trim().replace(/[.,]/g, ':').split(':'); if (!p.length || p.length > 3 || p.some(x => !/^\d{1,3}$/.test(x))) return null; const n = p.map(Number); return n.length === 1 ? n[0]*60 : n.length === 2 ? n[0]*60 + n[1] : n[0]*3600 + n[1]*60 + n[2]; };
const wait = ms => new Promise(res => setTimeout(res, ms));
const readStore = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e) { return null; } };
const writeStore = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e) { return false; } };
let toastT;
const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(()=>el.classList.remove('on'), 3500); };

/* ========== instellingen ========== */
const SKEY = 'lc2_settings', OLDKEY = 'lc_settings';
const DEF = {
  apiKey:'', athlete:'0', demo:false,
  write:false,            // kijkstand: pas na de overstap mag de app je kalender aanpassen
  auto:true, lastSig:'',
  days:[3,0], startMin:90, target:'pace', margin:'normaal', planStart:null,
  goals:[],               // [{km, date}]
  vac:[],                 // [{from, to}]
  free:{},                // datum -> {title, sub, why}: geen doel, alleen hartslag
  own:{},                 // datum -> {kind:'easy'|'int'|'test', ...}: eigen training, gaat voor het plan
  moves:{}, skips:{}, fb:{},
  plans:{},               // datum -> wat er die dag op je horloge stond (zie planRec)
  pr5k:'', pr5kDate:null, best:null,
  bikeDays:[1,4], bikeW:150, bikeWDate:null, bikeFrom:null, bplan:{}
};
// beginwaarden: het plan zoals het in de eerste versie liep
const START = {
  goals:[{km:18, date:'2027-01-24'}, {km:21.1, date:'2027-02-07'}],
  vac:[{from:'2026-12-24', to:'2027-01-01'}],
  free:{'2026-12-23': {title:'Vrij lopen met werk', sub:'2 losse runs', why:'Geen doeltempo en geen schema, loop gewoon lekker mee.'}},
  own:{'2026-12-08': {kind:'test', sec:1320}, '2026-12-10': {kind:'easy', km:5, spk:330}},
  planStart:'2026-11-23', bikeFrom:'2026-12-15'
};
const copy = x => JSON.parse(JSON.stringify(x));
// staat de eerste versie in dezelfde browser, dan neemt versie 2 je instellingen en geschiedenis over
function fromOld(o) {
  const s = {...copy(DEF), ...copy(START)};
  for (const k of ['apiKey','athlete','days','startMin','target','margin','planStart','pr5k','pr5kDate','best','moves','skips','fb','bikeDays','bikeW','bikeWDate','bikeFrom','bplan']) if (o[k] != null) s[k] = copy(o[k]);
  if (o.goal && o.goal.on && o.goal.date) s.goals = [{km: o.goal.km, date: o.goal.date}].concat(START.goals.filter(g => g.date > o.goal.date));
  for (const [d, q] of Object.entries(o.qplan || {})) { const r = oldQ(q); if (r) s.plans[d] = r; }
  for (const [d, e] of Object.entries(o.eplan || {})) { const r = oldE(e); if (r) s.plans[d] = r; }
  s.demo = false; s.imported = true;
  return s;
}
const oldQ = q => {
  if (!q || !q.reps || !q.on) return null;
  const steps = q.wu ? [{k:'warm', z:'easy', sec:q.wu}] : [], rg = q.spk ? [q.spk - 8, q.spk + 8] : null;
  for (let i = 0; i < q.reps; i++) { steps.push({k:'main', z:q.z, ...(q.on.m ? {m:q.on.m} : {sec:q.on.sec}), rg, ...(q.test ? {test:true} : {})}); if (q.off && i < q.reps - 1) steps.push({k:'rest', z:'rec', sec:q.off}); }
  steps.push({k:'cool', z:'rec', sec:600});
  return {type: q.test ? 'Test' : 'Intervallen', title: q.test ? '5 km test' : 'Intervallen', steps};
};
const oldE = e => e && e.seq && e.seq.length ? {type: e.type, title: e.type === 'Lang' ? 'Lange duurloop' : 'Rustige run', steps: e.seq.map(x => ({k:'main', z:x.z, ...(x.m ? {m:x.m} : {sec:x.sec}), rg: x.spk ? [x.spk - 15, x.spk + 15] : null}))} : null;
let S = (() => {
  const mine = readStore(SKEY); if (mine) return {...copy(DEF), ...mine};
  const old = readStore(OLDKEY); if (old && old.apiKey) return fromOld(old);
  return {...copy(DEF), ...copy(START)};
})();
const save = () => writeStore(SKEY, S);
const isLive = () => !S.demo && !!S.apiKey;

/* vakantie en vrije runs */
const vacOf = ds => S.vac.find(v => ds >= v.from && ds <= v.to) || null;
const inVac = ds => !!vacOf(ds);
const vacTxt = v => v.from === v.to ? fdate(v.from) : fdate(v.from) + ' t/m ' + fdate(v.to);
const vacIn = mon => S.vac.find(v => v.from <= ymd(addDays(mon, 6)) && v.to >= ymd(mon)) || null;
const plannedDays = mon => S.days.filter(d => !inVac(ymd(addDays(mon, (d+6)%7)))).length;
const isFree = ds => !!S.free[ds];
