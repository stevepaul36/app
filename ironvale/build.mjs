// Bundles the game and its assets into one self-contained page: dist/ironvale.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
const at = p => new URL(p, import.meta.url).pathname;
// every asset goes into one binary with an index at the front
const files = {}, parts = []; let off = 0;
for (const f of [...readdirSync(at('assets/tex')).map(f => 'tex/' + f), 'models.json', 'models.bin', 'char.json', 'char.bin']) { const b = readFileSync(at('assets/' + f)), pad = (4 - b.length % 4) % 4; files[f.replace('tex/', '').replace('.webp', '')] = [off, b.length]; parts.push(b, Buffer.alloc(pad)); off += b.length + pad; }
const head = Buffer.from(JSON.stringify(files)), hp = Buffer.alloc((4 - head.length % 4) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(head.length + hp.length);
const pack = Buffer.concat([len, head, hp, ...parts]).toString('base64');
for (const [entry, page, name] of [...(process.argv[2] === 'viewer' ? [] : [['src/boot.js', 'src/page.html', 'ironvale']]), ...(process.argv[2] ? [['tools/viewer.js', 'tools/viewer.html', 'viewer']] : [])]) {
  const out = await build({ entryPoints: [at(entry)], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' });
  const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
  const html = readFileSync(at(page), 'utf8').replace('/*CSS*/', () => readFileSync(at('src/style.css'), 'utf8')).replace('/*JS*/', () => js).replace('/*PACK*/', () => pack);
  mkdirSync(at('dist'), { recursive: true });
  if (name === 'ironvale') writeFileSync(at('dist/fragment.html'), html);
  writeFileSync(at(`dist/${name}.html`), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"></head><body>${html}</body></html>`);
  console.log(name, (html.length / 1048576).toFixed(1) + ' MB, code ' + (js.length / 1024 | 0) + ' KB');
}
