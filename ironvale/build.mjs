// Bundles the game into one self-contained page: dist/ironvale.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const at = p => new URL(p, import.meta.url).pathname;
const out = await build({ entryPoints: [at('src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = readFileSync(at('src/page.html'), 'utf8').replace('/*CSS*/', () => readFileSync(at('src/style.css'), 'utf8')).replace('/*JS*/', () => js);
mkdirSync(at('dist'), { recursive: true });
writeFileSync(at('dist/fragment.html'), page);
writeFileSync(at('dist/ironvale.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"></head><body>${page}</body></html>`);
console.log('built', (page.length / 1024 | 0) + ' KB');
