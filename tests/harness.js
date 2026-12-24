// Laadt de app-bestanden in node met een nep-scherm en een vaste datum. Geen internet nodig.
const fs = require('fs'), vm = require('vm'), path = require('path');
const FILES = ['01-basis','02-data','03-fit','04-tempo','05-training','06-status','07-plan','08-analyse','09-fiets','15-baan','10-scherm','11-detail','12-uitleg','14-demo','13-bediening'];
function load(now, store = {}, fetchFn) {
  let off = new Date(now).getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(off); } static now() { return off; } }
  const el = () => new Proxy(function(){}, {get(t, k) {
    if (k === 'classList') return {add(){}, remove(){}, toggle(){}, contains: () => false};
    if (k === 'style') return {setProperty(){}}; if (k === 'dataset') return {};
    if (k === Symbol.toPrimitive) return () => ''; if (k === 'querySelector') return () => el(); if (k === 'querySelectorAll') return () => [];
    if (['clientWidth','clientHeight','offsetWidth','offsetLeft','scrollTop'].includes(k)) return 0; if (k === 'value' || k === 'innerHTML' || k === 'textContent') return t[k] ?? ''; if (k === 'checked') return !!t.checked;
    return () => undefined; }, set(t, k, v) { t[k] = v; return true; }});
  const els = {}, q = s => els[s] || (els[s] = el());
  const mem = Object.fromEntries(Object.entries(store).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const ctx = {console, Date: FD, setTimeout: f => { f(); return 0; }, clearTimeout(){}, URL, TextDecoder, Blob, Response, DecompressionStream, Uint8Array, DataView, btoa: s => Buffer.from(s).toString('base64'),
    localStorage: {getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }}, navigator: {}, ResizeObserver: class { observe(){} },
    document: {querySelector: q, querySelectorAll: () => [], addEventListener(){}, body: el(), activeElement: null, visibilityState: 'visible'}, scrollTo(){}, fetch: fetchFn || (() => Promise.reject(new Error('geen internet')))};
  ctx.window = ctx; ctx.addEventListener = () => {}; vm.createContext(ctx);
  for (const f of FILES) {
    let src = fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8');
    if (f === '13-bediening') src = src.replace(/\nfillForm\(\);\nboot\(\);\s*$/, '\n');   // niet vanzelf starten
    vm.runInContext(src, ctx, {filename: f + '.js'});
  }
  return {run: code => vm.runInContext(code, ctx), set: (k, v) => { ctx.__v = v; vm.runInContext(k + ' = __v', ctx); }, mem, ctx, at: n => { off = new Date(n).getTime(); }};
}
/* een run nabootsen: stukken met tempo (s/km) en de hartslag (deel van max) waar je naartoe loopt */
const MAX = 195;
function simRun(segs, {tau = 45, h0 = .5, rise = 0, noise = 0, laps = false, hill = null} = {}) {
  const t = [], d = [], h = [], al = [], cuts = [], L = []; let T = 0, D = 0, H = h0*MAX, n = 0, seed = 5; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647 - .5;
  segs.forEach((s, k) => { cuts.push(T); const T0 = T;
    for (let i = 0; i < s.sec; i++) { if (T % 3 === 0) { t.push(T); d.push(Math.round(D)); h.push(Math.round(H)); al.push(hill ? hill(D) : 0); }
      n = .93*n + 1.2*rnd()*noise; D += 1000/(s.spk + n); const g = (s.hr + rise*T/3600)*MAX; H += (g - H)/(g > H ? tau : tau*1.3); T++; }
    L.push({t0: T0, t1: T, step: k}); });
  cuts.push(T);
  return {maxHr: MAX, t, d, h, al, cuts, auto: [], laps: laps ? L : null, temp: null};
}
module.exports = {load, simRun, MAX};
