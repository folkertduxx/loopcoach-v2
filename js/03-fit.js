/* ========== 3. het originele Garmin-bestand (FIT) ==========
   Alleen wat de analyse nodig heeft: de rondes met de stap van de training waar ze bij horen, en het trainingseffect.
   Velden volgens de openbare FIT SDK van Garmin. */
async function gunzip(buf) {
  const u = new Uint8Array(buf);
  if (u[0] !== 0x1f || u[1] !== 0x8b) return u;
  if (typeof DecompressionStream === 'undefined') throw new Error('deze browser kan het bestand niet uitpakken');
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
const INTENS = ['active','rest','warmup','cooldown','recovery','interval','other'];
function readFit(u) {
  if (u.length < 14 || String.fromCharCode(...u.slice(8, 12)) !== '.FIT') throw new Error('geen FIT-bestand');
  const dv = new DataView(u.buffer, u.byteOffset, u.byteLength), defs = {}, laps = [];
  let p = u[0], start = null, te = null, lastTs = 0;
  const end = Math.min(u.length, u[0] + dv.getUint32(4, true));
  const val = (at, size, type, le) => {   // één getal, of null als het veld leeg is
    const t = type & 0x1f;
    if (t === 0 || t === 2 || t === 10 || t === 13) { const v = u[at]; return v === (t === 10 ? 0 : 255) ? null : v; }
    if (t === 1) { const v = dv.getInt8(at); return v === 127 ? null : v; }
    if (t === 4 || t === 11) { if (size < 2) return null; const v = dv.getUint16(at, le); return v === (t === 11 ? 0 : 65535) ? null : v; }
    if (t === 3) { if (size < 2) return null; const v = dv.getInt16(at, le); return v === 32767 ? null : v; }
    if (t === 6 || t === 12) { if (size < 4) return null; const v = dv.getUint32(at, le); return v === (t === 12 ? 0 : 0xffffffff) ? null : v; }
    if (t === 5) { if (size < 4) return null; const v = dv.getInt32(at, le); return v === 0x7fffffff ? null : v; }
    return null;
  };
  while (p < end) {
    const h = u[p++];
    if (!(h & 0x80) && (h & 0x40)) {   // definitie: welke velden volgen er bij dit berichttype
      const le = u[p+1] === 0, d = {n: dv.getUint16(p+2, le), le, f: [], size: 0}, k = u[p+4]; p += 5;
      for (let i = 0; i < k; i++) { d.f.push([u[p], u[p+1], u[p+2], d.size]); d.size += u[p+1]; p += 3; }
      if (h & 0x20) { const m = u[p++]; for (let i = 0; i < m; i++) { d.size += u[p+1]; p += 3; } }
      defs[h & 15] = d; continue;
    }
    const d = defs[h & 0x80 ? (h >> 5) & 3 : h & 15]; if (!d) throw new Error('onleesbaar bericht');
    if (d.n === 19 || d.n === 18 || (d.n === 20 && start == null)) {   // ronde, sessie, eerste meetpunt
      const g = {}; for (const [id, size, type, off] of d.f) g[id] = val(p + off, size, type, d.le);
      const ts = g[253] ?? lastTs; lastTs = ts;
      if (d.n === 20) start = ts;
      else if (d.n === 19) laps.push({s: g[2], sec: g[7] != null ? g[7]/1000 : null, m: g[9] != null ? g[9]/100 : null, step: g[71] ?? null, int: INTENS[g[23]] || null, trig: g[24] ?? null});
      else te = g[24] != null ? {aer: g[24]/10, ana: g[137] != null ? g[137]/10 : null} : te;
    }
    p += d.size;
  }
  if (start == null && laps.length) start = laps[0].s;
  return {te, laps: laps.filter(l => l.s != null && l.sec != null).map(l => ({t0: Math.max(0, l.s - start), t1: Math.round(l.s - start + l.sec), step: l.step, int: l.int})).sort((a,b) => a.t0 - b.t0)};
}
