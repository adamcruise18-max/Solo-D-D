// QA sheet: every house DNA plan over its real footprint, as one SVG (and PNG with --png).
// Usage: node tools/interiors/plansheet.mjs [dna dir] [out.svg] [--png out.png] [--only id,id]
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const png = flag('--png'), only = flag('--only')?.split(',');
const dir = args[0] ?? 'game/interiors/dna';
const out = args[1] ?? '/tmp/plansheet.svg';
const COL = { living: '#f2d08a', family: '#f2c070', dining: '#e9b87a', kitchen: '#f29e7a', bedroom: '#9ec7f2', bathroom: '#9ee6d8', half_bath: '#9ee6d8', laundry: '#c7e69e', utility: '#cfcfcf', closet: '#dcdcdc', hall: '#ffffff', entry: '#fff4d6', garage: '#b8b8b8', office: '#c9b3f2', storage: '#d8d0c0', mudroom: '#d8e6b0', stairs: '#ff9f9f' };
const files = fs.readdirSync(dir).filter((f) => /^[0-9a-f]{12}\.json$/.test(f)).sort();
const houses = files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).filter((d) => !only || only.includes(d.id));
const S = 9, cellW = 300, cellH = 330, cols = 6;
const parts = [];
houses.forEach((d, k) => {
  const ox = (k % cols) * cellW, oy = Math.floor(k / cols) * cellH;
  const fl = d.plan.floors;
  const fp = d.exterior.footprint;
  const xs = fp.map((p) => p[0]), zs = fp.map((p) => p[1]);
  const minx = Math.min(...xs), maxz = Math.max(...zs);
  const w = (Math.max(...xs) - minx) * S;
  const nF = fl.length;
  const sc = Math.min(1, (cellW - 20) / (w * nF + 10 * (nF - 1)), (cellH - 60) / ((maxz - Math.min(...zs)) * S));
  fl.forEach((f, fi) => {
    const tx = (x) => ox + 10 + fi * (w * sc + 10) + (x - minx) * S * sc, ty = (z) => oy + 40 + (maxz - z) * S * sc;
    parts.push(`<polygon points="${fp.map(([x, z]) => `${tx(x)},${ty(z)}`).join(' ')}" fill="#eee" stroke="#333" stroke-width="2"/>`);
    for (const r of f.rooms) {
      const [x1, z1, x2, z2] = r.rect;
      parts.push(`<rect x="${tx(x1)}" y="${ty(z2)}" width="${(x2 - x1) * S * sc}" height="${(z2 - z1) * S * sc}" fill="${COL[r.kind] ?? '#f0f'}" stroke="#555" stroke-width="0.7"/>`);
      parts.push(`<text x="${tx((x1 + x2) / 2)}" y="${ty((z1 + z2) / 2) + 3}" font-size="${7 * Math.max(0.7, sc)}" text-anchor="middle" font-family="sans-serif">${r.name.replace('room', '').replace('bedroom', 'bed').replace('bathroom', 'bath').trim()}</text>`);
    }
    for (const o of f.doors) {
      const h = o.w / 2, horiz = o.wall === 'z';
      const col = o.a === 'out' ? '#c00' : o.kind === 'opening' ? '#3a3' : '#06c';
      parts.push(`<line x1="${tx(horiz ? o.x - h : o.x)}" y1="${ty(horiz ? o.z : o.z - h)}" x2="${tx(horiz ? o.x + h : o.x)}" y2="${ty(horiz ? o.z : o.z + h)}" stroke="${col}" stroke-width="3"/>`);
    }
    for (const o of f.windows) {
      const h = o.w / 2, horiz = o.wall === 'z';
      parts.push(`<line x1="${tx(horiz ? o.x - h : o.x)}" y1="${ty(horiz ? o.z : o.z - h)}" x2="${tx(horiz ? o.x + h : o.x)}" y2="${ty(horiz ? o.z : o.z + h)}" stroke="#0bf" stroke-width="2.5"/>`);
    }
    parts.push(`<circle cx="${tx(0)}" cy="${ty(0)}" r="3" fill="#c00"/>`);
  });
  parts.push(`<text x="${ox + 8}" y="${oy + 14}" font-size="11" font-family="sans-serif" font-weight="bold">${d.id} ${d.arch.style} ${d.arch.stories}st ${d.arch.floor_area_m2} m2</text>`);
  parts.push(`<text x="${ox + 8}" y="${oy + 27}" font-size="9" font-family="sans-serif">${d.arch.roof.type}, ${d.arch.materials.primary}, ${d.arch.colours.family}, garage ${d.arch.garage.type}, sim ${d.scores?.max_similarity ?? '-'}</text>`);
});
const H = Math.ceil(houses.length / cols) * cellH;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cellW}" height="${H}" viewBox="0 0 ${cols * cellW} ${H}"><rect width="100%" height="100%" fill="#fff"/>${parts.join('')}</svg>`;
fs.writeFileSync(out, svg);
console.log(`${houses.length} plans -> ${out}`);
if (png) {
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: cols * cellW, height: H }, deviceScaleFactor: 1 });
  await p.setContent(svg);
  await p.screenshot({ path: png, fullPage: true });
  await b.close();
  console.log(`png -> ${png}`);
}
