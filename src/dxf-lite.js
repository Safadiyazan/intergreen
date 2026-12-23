// Tiny reader for the bundled sample (R12 DXF with POLYLINE/VERTEX and LINE only), so the first load skips the 8 MB WebAssembly.
export function parseDxfLite(text) {
  const t = text.split(/\r?\n/).map(s => s.trim()), items = [];
  let cur = null, layer = '0', x = 0, line = null;
  for (let i = 0; i + 1 < t.length; i += 2) {
    const c = t[i], v = t[i + 1];
    if (c === '0') {
      if (line) { items.push(line); line = null; }
      if (v === 'POLYLINE') { cur = { layer: '0', pts: [] }; items.push(cur); }
      else if (v === 'SEQEND') cur = null;
      else if (v === 'LINE') line = { layer: '0', pts: [[0, 0], [0, 0]] };
      layer = null;
    } else if (c === '8') { if (line) line.layer = v; else if (cur && !cur.pts.length) cur.layer = v; }
    else if (line) { const n = +v; if (c === '10') line.pts[0][0] = n; if (c === '20') line.pts[0][1] = n; if (c === '11') line.pts[1][0] = n; if (c === '21') line.pts[1][1] = n; }
    else if (cur && c === '10') x = +v;
    else if (cur && c === '20') cur.pts.push([x, +v]);
  }
  void layer;
  const clean = items.filter(i => i.pts.length > 1);
  return { layers: [...new Set(clean.map(i => i.layer))].sort(), items: clean };
}
