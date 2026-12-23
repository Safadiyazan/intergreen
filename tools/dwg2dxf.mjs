// Convert a DWG to the simplified DXF sample shipped with the app, plus an SVG preview.
// Usage: node tools/dwg2dxf.mjs in.dwg samples/out.dxf [preview.svg]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCad, toDxf } from '../src/cad.js';

const [, , input, output, svg] = process.argv;
const wasm = path.join(path.dirname(fileURLToPath(import.meta.url)), '../vendor/libredwg/wasm');
const skip = /text|logo|sketch|conflict|^\d+$/i; // keep road geometry only
const cad = await readCad(fs.readFileSync(input), input, wasm);
cad.items = cad.items.filter(i => !skip.test(i.layer));
fs.writeFileSync(output, toDxf(cad));
console.log(`${cad.items.length} polylines, layers: ${[...new Set(cad.items.map(i => i.layer))].join(', ')}`);
if (svg) {
  const P = cad.items.flatMap(i => i.pts), xs = P.map(p => p[0]), ys = P.map(p => p[1]);
  const x0 = Math.min(...xs), y1 = Math.max(...ys), w = Math.max(...xs) - x0, h = y1 - Math.min(...ys);
  const s = 1600 / Math.max(w, h), grid = [];
  for (let gx = Math.ceil(x0 / 10) * 10; gx < x0 + w; gx += 10) grid.push(`<line x1="${(gx - x0) * s}" y1="0" x2="${(gx - x0) * s}" y2="${h * s}" stroke="#f99" stroke-width="0.5"/><text x="${(gx - x0) * s + 2}" y="12" font-size="10">${gx}</text>`);
  for (let gy = Math.floor(y1 / 10) * 10; gy > y1 - h; gy -= 10) grid.push(`<line x1="0" y1="${(y1 - gy) * s}" x2="${w * s}" y2="${(y1 - gy) * s}" stroke="#f99" stroke-width="0.5"/><text x="2" y="${(y1 - gy) * s - 2}" font-size="10">${gy}</text>`);
  const pl = cad.items.map(i => `<polyline fill="none" stroke="#000" stroke-width="1" points="${i.pts.map(p => `${((p[0] - x0) * s).toFixed(1)},${((y1 - p[1]) * s).toFixed(1)}`).join(' ')}"/>`);
  fs.writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" width="${w * s}" height="${h * s}" style="background:#fff"><rect width="100%" height="100%" fill="#fff"/>${grid.join('')}${pl.join('')}</svg>`);
}
