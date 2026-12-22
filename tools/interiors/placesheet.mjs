// QA sheet of the plans of buildings that are not houses (place-dna/1): every floor of every
// place, rooms coloured by kind and named, doors, outside doors, windows and stairs.
// Usage: node tools/interiors/placesheet.mjs [places dir] [out.svg] [--png out.png] [--only id,id] [--scale px/m]
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const png = flag('--png'), only = flag('--only')?.split(','), fixed = Number(flag('--scale')) || 0;
const dir = args[0] ?? 'game/interiors/places';
const out = args[1] ?? '/tmp/placesheet.svg';
const COL = {
  sales: '#f2d08a', stock: '#d8d0c0', office: '#c9b3f2', half_bath: '#9ee6d8', restroom: '#9ee6d8', bathroom: '#9ee6d8',
  hall: '#ffffff', lobby: '#fff4d6', entry: '#fff4d6', stairs: '#ff9f9f', storage: '#d8d0c0', closet: '#dcdcdc',
  classroom: '#b8dcf5', lab: '#9ec7f2', gym: '#f5c48a', cafeteria: '#f2b0a0', kitchen: '#f29e7a', library: '#c7e69e',
  locker_room: '#a8e0c8', meeting: '#e6c7f2', assembly: '#f5d6a0', living: '#f2d08a', bedroom: '#9ec7f2',
};
const files = fs.readdirSync(dir).filter((f) => /^[0-9a-f]{12}\.json$/.test(f)).sort();
const docs = files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).filter((d) => !only || only.includes(d.id));
const PAGE = 1800;
const parts = [];
let y = 10;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&#39;');
for (const d of docs) {
  const blocks = [d.exterior, ...(d.exterior.annexes || [])];
  const pts = blocks.flatMap((b) => b.footprint);
  const minx = Math.min(...pts.map((p) => p[0])), maxx = Math.max(...pts.map((p) => p[0]));
  const minz = Math.min(...pts.map((p) => p[1])), maxz = Math.max(...pts.map((p) => p[1]));
  const nF = d.plan.floors.length;
  const S = fixed || Math.min(40, (PAGE - 20 - 20 * (nF - 1)) / ((maxx - minx) * nF));
  const fw = (maxx - minx) * S, fh = (maxz - minz) * S;
  parts.push(`<text x="10" y="${y + 16}" font-size="16" font-family="sans-serif">${esc(`${d.id} ${d.use} (${nF} floors, ${d.plan.floors.reduce((s, f) => s + f.rooms.length, 0)} rooms, ${d.plan.stairs.length} stairs) ${d.validation.problems.length} problems`)}</text>`);
  y += 26;
  d.plan.floors.forEach((f, fi) => {
    const tx = (x) => 10 + fi * (fw + 20) + (x - minx) * S, ty = (z) => y + (maxz - z) * S;
    for (const b of blocks) parts.push(`<polygon points="${b.footprint.map(([x, z]) => `${tx(x)},${ty(z)}`).join(' ')}" fill="#eee" stroke="#333" stroke-width="2"/>`);
    for (const r of f.rooms) {
      const [x1, z1, x2, z2] = r.rect;
      parts.push(`<rect x="${tx(x1)}" y="${ty(z2)}" width="${(x2 - x1) * S}" height="${(z2 - z1) * S}" fill="${COL[r.kind] ?? '#f0f'}" stroke="#555" stroke-width="0.6"/>`);
      const fs2 = Math.max(5, Math.min(11, ((x2 - x1) * S) / Math.max(4, r.name.length) * 1.6));
      if ((x2 - x1) * S > 18 && (z2 - z1) * S > 8) parts.push(`<text x="${tx((x1 + x2) / 2)}" y="${ty((z1 + z2) / 2) + fs2 / 3}" font-size="${fs2}" text-anchor="middle" font-family="sans-serif">${esc(r.name)}</text>`);
    }
    for (const w of f.windows || []) {
      const [a, b] = w.wall === 'x' ? [[w.x, w.z - w.w / 2], [w.x, w.z + w.w / 2]] : [[w.x - w.w / 2, w.z], [w.x + w.w / 2, w.z]];
      parts.push(`<line x1="${tx(a[0])}" y1="${ty(a[1])}" x2="${tx(b[0])}" y2="${ty(b[1])}" stroke="#1e6fd9" stroke-width="3"/>`);
    }
    for (const o of f.doors) {
      const [a, b] = o.wall === 'x' ? [[o.x, o.z - o.w / 2], [o.x, o.z + o.w / 2]] : [[o.x - o.w / 2, o.z], [o.x + o.w / 2, o.z]];
      const col = o.a === 'out' ? '#d00' : o.kind === 'opening' ? '#2a2' : '#8a4b0f';
      parts.push(`<line x1="${tx(a[0])}" y1="${ty(a[1])}" x2="${tx(b[0])}" y2="${ty(b[1])}" stroke="${col}" stroke-width="${o.a === 'out' ? 5 : 3}"/>`);
    }
    for (const s of d.plan.stairs) {
      const [x1, z1, x2, z2] = s.rect;
      parts.push(`<rect x="${tx(x1)}" y="${ty(z2)}" width="${(x2 - x1) * S}" height="${(z2 - z1) * S}" fill="none" stroke="#c00" stroke-dasharray="3,2" stroke-width="1"/>`);
    }
    parts.push(`<text x="${10 + fi * (fw + 20)}" y="${y + fh + 14}" font-size="12" font-family="sans-serif">floor ${f.level}</text>`);
  });
  y += fh + 24;
  for (const p of d.validation.problems.slice(0, 6)) { parts.push(`<text x="10" y="${y}" font-size="11" fill="#c00" font-family="sans-serif">${esc(p)}</text>`); y += 13; }
  y += 14;
}
const H = Math.ceil(y + 10);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE}" height="${H}" viewBox="0 0 ${PAGE} ${H}"><rect width="100%" height="100%" fill="#fff"/>${parts.join('')}</svg>`;
fs.writeFileSync(out, svg);
console.log(`${docs.length} plans -> ${out}`);
if (png) {
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: PAGE, height: Math.min(H, 16000) }, deviceScaleFactor: 1 });
  await p.setContent(svg);
  await p.screenshot({ path: png, fullPage: true });
  await b.close();
  console.log(`png -> ${png}`);
}
