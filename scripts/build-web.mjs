/* Puts the app together in www/: this repo's own copy of Fit, the phone bridge, fonts, and the study apps.
   Usage: node scripts/build-web.mjs [folder holding the study app repos, default ./study] */
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, basename, extname } from 'node:path';
import { build } from 'esbuild';

const OUT = 'www', STUDY = process.argv[2] || 'study';
const APPS = ['spell', 'drugbag', 'CAD', 'ecg-squiggles', 'flashcards', 'periopbag'];
rmSync(OUT, { recursive: true, force: true });
cpSync('app', OUT, { recursive: true });

await build({ entryPoints: ['src/native.js', 'src/native-frame.js', 'src/friends.js', 'src/cad-music.js', 'src/spell-fit.js'], bundle: true, minify: true, format: 'iife', target: 'chrome90', outdir: OUT });

/* Fonts ship inside the app, so nothing is requested from Google Fonts and it looks right offline. */
mkdirSync(join(OUT, 'fonts'), { recursive: true });
let css = '';
for (const [pkg, file] of [
  ['@fontsource-variable/bricolage-grotesque', 'opsz.css'],
  ['@fontsource/atkinson-hyperlegible', '400.css'], ['@fontsource/atkinson-hyperlegible', '700.css'],
  ['@fontsource/lexend', '400.css'], ['@fontsource/lexend', '600.css'], ['@fontsource/lexend', '700.css'], ['@fontsource/lexend', '800.css'],
  ['@fontsource/ibm-plex-mono', '600.css']
]) {
  const dir = join('node_modules', pkg);
  for (const [block] of readFileSync(join(dir, file), 'utf8').matchAll(/@font-face\s*{[^}]*}/g)) {
    if (/vietnamese|cyrillic|greek/.test(block)) continue;
    css += block.replace(' Variable', '').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, f) => { cpSync(join(dir, 'files', f), join(OUT, 'fonts', f)); return `url(/fonts/${f})`; })
      .replace(/,\s*url\([^)]+\.woff\)\s*format\([^)]*\)/g, '') + '\n';
  }
}
writeFileSync(join(OUT, 'fonts', 'fonts.css'), css);

const SKIP = /^(README.*|sw\.js|make\.js|download|index \(\d+\)\.html|\..*)$/i;
const EXTRA = { CAD: '\n<script src="/cad-music.js"></script>', spell: '\n<script src="/spell-fit.js"></script>' };
for (const a of APPS) {
  const from = join(STUDY, a);
  if (!existsSync(join(from, 'index.html'))) throw new Error(`Study app missing: ${from}/index.html`);
  cpSync(from, join(OUT, a), { recursive: true, filter: p => p === from || !SKIP.test(basename(p)) });
  for (const f of readdirSync(join(OUT, a))) {
    if (!['.html', '.js', '.css'].includes(extname(f))) continue;
    const p = join(OUT, a, f); let t = readFileSync(p, 'utf8'); const before = t;
    if (extname(f) === '.html') {
      t = t.replace(/<head[^>]*>/i, m => m + '\n<script src="/native-frame.js"></script>' + (f === 'index.html' ? EXTRA[a] || '' : ''));
      if (!t.includes('/native-frame.js')) throw new Error(`No <head> found in ${p}`);
      t = t.replace(/<link[^>]+rel=["']?preconnect["']?[^>]*fonts\.[^>]*>\s*/gi, '');
      t = t.replace(/<link[^>]+href=["']https:\/\/fonts\.googleapis\.com[^>]*>/gi, '');
      t = t.replace(/(<\/title>)/i, '$1\n<link rel="stylesheet" href="/fonts/fonts.css">');
      if (!t.includes('/fonts/fonts.css')) throw new Error(`No <title> found in ${p}`);
    }
    t = t.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'`)\s]*/g, '/fonts/fonts.css');
    if (t !== before) writeFileSync(p, t);
  }
}
console.log('Built www/ with', APPS.join(', '));
