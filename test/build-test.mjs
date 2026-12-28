import { cpSync, rmSync } from 'node:fs'; import { build } from 'esbuild'; import { resolve } from 'node:path';
rmSync('www-test', { recursive: true, force: true }); cpSync('www', 'www-test', { recursive: true });
const m = resolve('test/mock.js');
await build({ entryPoints: ['src/native.js'], bundle: true, format: 'iife', outdir: 'www-test', alias: { '@capacitor/core': m, '@capacitor/app': m, '@capacitor/share': m, '@capacitor/filesystem': m, '@capacitor/local-notifications': m, '@capacitor-community/keep-awake': m, '@capacitor-community/text-to-speech': m } });
