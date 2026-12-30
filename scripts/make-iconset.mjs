// Extrait uniquement les icônes utilisées (Phosphor, licence MIT) vers src/ui/icons.gen.ts
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) && !f.includes('.gen') ? [p] : []; });
const kebab = s => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase();
const names = new Set();
for (const f of walk('src')) for (const m of readFileSync(f, 'utf8').matchAll(/(?:\bic(?:on)?[:=]\s*|\bn=|\bic=\{?|I\()(?:\{)?['"]([A-Z][A-Za-z]*)['"]|(?:\?|:|,|\(|\[)\s*'([A-Z][a-z]*(?:[A-Z][a-z]+)*)'(?=\s*(?:\}|\)|:|,))/g)) names.add(m[1] ?? m[2]);
for (const n of [...names]) if (/[a-z]Line$/.test(n)) names.add(n.slice(0, -4));
const BOLD = new Set(['CaretRight', 'CaretLeft', 'CaretDown', 'CaretUp', 'X', 'Check', 'Plus', 'Minus', 'MagnifyingGlass', 'ArrowsClockwise', 'WaveSine', 'ArrowSquareOut', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'TrendUp', 'Wind', 'DotsThree']);
const out = {}, missing = [];
for (const n of [...names].sort()) {
  const line = /[a-z]Line$/.test(n), b = line ? n.slice(0, -4) : n, w = line || n === 'Circle' ? 'regular' : BOLD.has(n) ? 'bold' : 'fill', p = `node_modules/@phosphor-icons/core/assets/${w}/${kebab(b)}${w === 'regular' ? '' : '-' + w}.svg`;
  if (!existsSync(p)) { missing.push(n); continue; }
  out[n] = [...readFileSync(p, 'utf8').matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join(' ');
}
writeFileSync('src/ui/icons.gen.ts', '// Généré par scripts/make-iconset.mjs\nexport const ICONS: Record<string, string> = ' + JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + ';\n');
console.log(Object.keys(out).length + ' icônes', process.argv.includes('-v') ? 'ignorés : ' + missing.join(' ') : '');
