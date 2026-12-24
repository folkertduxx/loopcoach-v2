/* ========== 14. voorbeelddata voor de demo ========== */
const rng = s => { let x = 0; for (const c of String(s)) x = (x*31 + c.charCodeAt(0)) % 2147483647; x = x || 7; return () => (x = (x*16807) % 2147483647) / 2147483647; };
const DEMOP = {
  q: {name: PFX + 'Drempelblokken 3× 8 min', text: 'Warmup\n- Rustig 12m 6:05-5:35/km Pace\n\nMain set 3x\n- Drempel 8m 4:48-4:32/km Pace\n- Herstel 2m 6:44-6:14/km Pace\n\nCooldown\n- Herstel 10m 6:44-6:14/km Pace'},
  l: {name: PFX + 'Lange duurloop 11 km', text: '- Rustig 11km 6:05-5:35/km Pace'}
};
function demoData() {
  const rnd = rng('loopcoach'), t = midnight(), acts = [], wellness = [], events = []; let ctl = 26, atl = 28;
  const days = [...S.days].sort((a,b) => ((a+6)%7) - ((b+6)%7)), A = o => ({time:'18:15', hrmax:null, kcal:null, elev:null, rpe:null, ...o});
  for (let i = 62; i >= 0; i--) {
    const d = addDays(t,-i), w = d.getDay(), ds = ymd(d); let load = 0;
    if (i > 0 && days.includes(w) && !inVac(ds) && !isFree(ds) && rnd() > .06) {
      const long = w === days[days.length-1], P = long ? DEMOP.l : DEMOP.q, min = long ? 64 + rnd()*2 : 52, km = long ? 11 : min/5.55;
      load = Math.round(min*(long ? .9 : 1.2)); events.push({id:'e'+i, date: ds, name: P.name, text: P.text});
      acts.push(A({id:'d'+i, date: ds, type:'Run', cat:'run', name: long ? 'Lange duurloop' : 'Drempelblokken', km, min, hr: Math.round(long ? 143 + rnd()*5 : 156 + rnd()*5), hrmax: long ? 158 : 178, kcal: Math.round(min*11), elev: Math.round(km*2), load, rpe: i > 3 ? (rnd() > .3 ? 5 : 7) : null}));
    } else if (i > 0 && (S.bikeDays || []).includes(w) && !inVac(ds)) {
      const min = 50 + rnd()*4; load = Math.round(min*.5);
      acts.push(A({id:'f'+i, date: ds, time:'17:40', type:'VirtualRide', cat:'fiets', name:'Bike Indoor', km:0, min, hr: Math.round(126 + rnd()*5), kcal: Math.round(min*8), load}));
    } else if (w === 2 && rnd() > .25) { const min = 45 + rnd()*15; load = Math.round(min*.5); acts.push(A({id:'s'+i, date: ds, time:'07:30', type:'WeightTraining', cat:'kracht', name:'Kracht', km:0, min, hr: Math.round(112 + rnd()*10), kcal: Math.round(min*6), load})); }
    ctl += (load-ctl)/42; atl += (load-atl)/7;
    if (i <= 41) wellness.push({date: ds, ctl: +ctl.toFixed(1), atl: +atl.toFixed(1), hrv: Math.round(52+rnd()*10), rhr: Math.round(49+rnd()*3), sleepScore: Math.round(66 + rnd()*22), sleepSecs: 7.2*3600, sleepHr: Math.round(52 + rnd()*3), resp: 14 + rnd()});
  }
  return build({acts, wellness, events, ath: {maxHr: 195, noThreshold: false}}, {ok: true, ts: Date.now()});
}
// een run nabootsen die ongeveer het plan volgt, met rondes zoals in een Garmin-bestand
function demoDetail(b) {
  const rnd = rng(b.id), isRun = b.cat === 'run', isRide = b.cat === 'fiets', plan = isRun ? planOf(b.date) : null, segs = [];
  const total = Math.round(b.min*60), bias = (rnd() - .55)*14;
  if (plan && plan.steps.length > 1) for (const x of plan.steps) segs.push({sec: x.sec, spk: (x.rg[0] + x.rg[1])/2 + (x.k === 'main' ? bias : 0), hr: x.k === 'main' ? 171 : x.z === 'rec' ? 138 : 143, step: segs.length});
  else segs.push({sec: total, spk: isRun ? b.min*60/b.km : 0, hr: isRun ? 145 : isRide ? 128 : 112});
  const time = [], distance = [], v = [], hr = [], alt = [], cad = [], iv = [], laps = []; let T = 0, d = 0, h = 100;
  for (const g of segs) {
    const s0 = time.length, d0 = d, T0 = T;
    for (let i = 0; i < g.sec; i += 2, T += 2) {
      const slow = Math.sin(T/170 + b.min)*4, sp = g.spk ? 1000/(g.spk + slow + (rnd() - .5)*8) : 0, tgt = g.hr + (T/total)*6 + (isRun || isRide ? 0 : (Math.floor(T/130) % 2 ? 18 : -10));
      h += (tgt - h)*.045 + (rnd() - .5)*1.2; time.push(T); hr.push(Math.round(h));
      if (sp) { d += sp*2; distance.push(+d.toFixed(1)); v.push(+sp.toFixed(2)); alt.push(+(2 + 3*Math.sin(d/700)).toFixed(1)); cad.push(Math.round(168 + (sp - 2.9)*9 + rnd()*3)); }
    }
    if (g.step != null) { laps.push({t0: T0, t1: T, step: g.step}); iv.push({type: 'WORK', start_index: s0, end_index: time.length - 1, distance: d - d0, moving_time: g.sec, average_speed: (d - d0)/g.sec, average_heartrate: mean(hr.slice(s0))}); }
  }
  const st = {time, heartrate: hr, ...(isRun ? {distance, velocity_smooth: v, altitude: alt, cadence: cad} : {})};
  const bounds = [130,145,155,165,175,185,200], zt = bounds.map(() => 0); hr.forEach(x => { const k = bounds.findIndex(z => x <= z); zt[k < 0 ? 6 : k] += 2; });
  const a = {distance: isRun ? d : 0, moving_time: T, elapsed_time: T + 20, average_heartrate: mean(hr), max_heartrate: Math.max(...hr), total_elevation_gain: b.elev, calories: b.kcal, icu_training_load: b.load, average_cadence: cad.length ? mean(cad) : null, device_name: 'Garmin Forerunner 965', icu_hr_zones: bounds, icu_hr_zone_times: zt, athlete_max_hr: 195, icu_intervals: iv.length ? iv : undefined};
  return {a, st, more: {laps: laps.length ? laps : null, temp: 7, fit: laps.length ? 'stappen' : null}};
}
