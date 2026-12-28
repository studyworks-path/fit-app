import { cpSync, rmSync, writeFileSync } from 'node:fs'; import { build } from 'esbuild'; import { resolve } from 'node:path';
rmSync('www-test', { recursive: true, force: true }); cpSync('www', 'www-test', { recursive: true });
const m = resolve('test/mock.js');
const cloud = { name: 'cloud', setup(b) { b.onResolve({ filter: /friends-cloud\.js$/ }, () => ({ path: resolve('test/mock-cloud.js') })); } };
writeFileSync('www-test/firebase-config.js', process.argv[2] === 'off' ? 'window.FIT_FIREBASE = null;' : 'window.FIT_FIREBASE = { apiKey: "test" };');
await build({ entryPoints: ['src/native.js', 'src/friends.js'], bundle: true, format: 'iife', outdir: 'www-test', plugins: [cloud], alias: { '@capacitor/core': m, '@capacitor/app': m, '@capacitor/share': m, '@capacitor/filesystem': m, '@capacitor/local-notifications': m, '@capacitor-community/keep-awake': m, '@capacitor-community/text-to-speech': m } });
