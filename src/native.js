/* Fills in the phone features that a web page has but an Android WebView does not:
   GPS that keeps going when the phone is locked, spoken updates, keep-awake, sharing and saving files.
   The app's own code (app/index.html) still calls the normal web functions. */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { mixAudio } from './sound.js';

const BG = registerPlugin('BackgroundGeolocation');
const PhoneSteps = registerPlugin('PhoneSteps');
const SoundFocus = registerPlugin('SoundFocus');
const STUDY_HOST = 'studyworks-path.github.io';
const BUNDLED = ['spell', 'drugbag', 'CAD', 'ecg-squiggles', 'flashcards', 'periopbag'];
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- GPS ---------- */
const watches = new Map();
let nextWatch = 1;

function watchPosition(ok, fail) {
  const id = nextWatch++, w = { native: null, stopped: false };
  watches.set(id, w);
  const onError = e => {
    if (w.stopped || !fail) return;
    fail({ code: e && e.code === 'NOT_AUTHORIZED' ? 1 : 2, message: (e && e.message) || 'Location unavailable' });
  };
  const onFix = (l, e) => {
    if (w.stopped) return;
    if (e) return onError(e);
    if (!l) return;
    ok({
      timestamp: l.time,
      coords: { latitude: l.latitude, longitude: l.longitude, accuracy: l.accuracy == null ? 999 : l.accuracy, altitude: l.altitude, altitudeAccuracy: l.altitudeAccuracy, heading: l.bearing, speed: l.speed }
    });
  };
  (async () => {
    /* Without this permission Android still records, but hides the "Recording" notice. */
    try { await LocalNotifications.requestPermissions(); } catch (e) {}
    /* The service can take a moment to start when the app has only just opened. */
    for (let i = 0; i < 20 && !w.stopped; i++) {
      let notReady = false;
      const cb = (l, e) => { if (e && /not running/i.test(e.message || '')) notReady = true; else onFix(l, e); };
      try {
        w.native = await BG.addWatcher({
          backgroundTitle: 'Recording your run or walk',
          backgroundMessage: 'GPS is on until you finish. Tap to open.',
          requestPermissions: true, stale: false, distanceFilter: 0
        }, cb);
      } catch (e) { if (/not running/i.test((e && e.message) || '')) notReady = true; else return onError(e); }
      await wait(150);
      if (!notReady) break;
      w.native = null;
      if (i === 19) onError({ message: 'Location service did not start' });
    }
    if (w.stopped && w.native) BG.removeWatcher({ id: w.native }).catch(() => {});
  })();
  return id;
}
function clearWatch(id) {
  const w = watches.get(id);
  if (!w) return;
  w.stopped = true;
  watches.delete(id);
  if (w.native) BG.removeWatcher({ id: w.native }).catch(() => {});
}
const geolocation = {
  watchPosition, clearWatch,
  getCurrentPosition(ok, fail) { const id = watchPosition(p => { clearWatch(id); ok(p); }, e => { clearWatch(id); fail && fail(e); }); }
};

/* ---------- other apps' music ----------
   While something is read aloud, other music is turned down and then comes back. If a student has chosen to pause other
   music in an app's settings (audioSession "playback"), it pauses while that app is making sound, then carries on. */
const wants = new Map();
let focus = '', letGo = 0;
function wantFocus(who, how) {
  if (how) wants.set(who, how); else wants.delete(who);
  const next = [...wants.values()].includes('pause') ? 'pause' : wants.size ? 'duck' : '';
  clearTimeout(letGo);
  if (next === focus) return;
  if (next) { focus = next; SoundFocus.hold({ pause: next === 'pause' }).catch(() => {}); }
  else letGo = setTimeout(() => { focus = ''; SoundFocus.release().catch(() => {}); }, 350);
}

/* ---------- speech ---------- */
let voices = [];
class Utterance {
  constructor(text) { this.text = String(text || ''); this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; this.onend = this.onerror = this.onstart = this.onboundary = null; this._l = {}; }
  addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); }
  removeEventListener(t, f) { this._l[t] = (this._l[t] || []).filter(x => x !== f); }
  _fire(type, extra) { const e = { type, utterance: this, ...extra }; try { this['on' + type] && this['on' + type](e); } catch (x) {} (this._l[type] || []).forEach(f => { try { f(e); } catch (x) {} }); }
}
const queue = [];
let speakingNow = null;
async function pump() {
  if (speakingNow) return;
  if (!queue.length) { wantFocus('speech', ''); return; }
  wantFocus('speech', 'duck');
  const u = speakingNow = queue.shift();
  u._fire('start');
  try {
    const o = { text: u.text, lang: u.lang || (u.voice && u.voice.lang) || 'en-NZ', rate: u.rate || 1, pitch: u.pitch || 1, volume: u.volume == null ? 1 : u.volume };
    const v = u.voice ? voices.findIndex(x => x.voiceURI === u.voice.voiceURI) : -1;
    if (v >= 0) o.voice = v;
    await TextToSpeech.speak(o);
    if (!u._off) u._fire('end');
  } catch (e) { if (!u._off) u._fire('error', { error: 'synthesis-failed' }); }
  if (speakingNow === u) speakingNow = null;
  pump();
}
const speech = {
  onvoiceschanged: null, paused: false,
  get speaking() { return !!speakingNow; }, get pending() { return queue.length > 0; },
  getVoices: () => voices,
  speak(u) { queue.push(u); pump(); },
  cancel() {
    const all = [...queue]; queue.length = 0;
    if (speakingNow) { all.unshift(speakingNow); speakingNow = null; TextToSpeech.stop().catch(() => {}); }
    all.forEach(u => { u._off = true; u._fire('error', { error: 'canceled' }); });
    if (!speakingNow && !queue.length) wantFocus('speech', '');
  },
  pause() {}, resume() {}, addEventListener() {}, removeEventListener() {}
};

/* ---------- keep the screen on ---------- */
const locks = new Set();
const wakeLock = {
  async request() {
    const l = { released: false, type: 'screen', onrelease: null, _l: [], addEventListener(t, f) { if (t === 'release') l._l.push(f); }, removeEventListener(t, f) { l._l = l._l.filter(x => x !== f); },
      async release() { if (l.released) return; l.released = true; locks.delete(l); if (!locks.size) await KeepAwake.allowSleep().catch(() => {}); try { l.onrelease && l.onrelease(); } catch (e) {} l._l.forEach(f => f()); } };
    locks.add(l);
    await KeepAwake.keepAwake();
    return l;
  }
};

/* ---------- files ---------- */
const toB64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
const cleanName = n => (String(n || 'first-responder-fit').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim() || 'first-responder-fit').slice(0, 100);

async function shareFiles(files, title, text) {
  const uris = [];
  for (const f of files) uris.push((await Filesystem.writeFile({ path: 'share/' + cleanName(f.name), data: await toB64(f), directory: Directory.Cache, recursive: true })).uri);
  await Share.share({ files: uris, title: title || undefined, text: text || undefined });
}
const cancelled = e => /cancel/i.test((e && e.message) || '');
async function share(d) {
  d = d || {};
  try {
    if (d.files && d.files.length) await shareFiles([...d.files], d.title, d.text);
    else await Share.share({ title: d.title, text: d.text, url: d.url });
  } catch (e) { throw new DOMException((e && e.message) || 'Share failed', cancelled(e) ? 'AbortError' : 'NotAllowedError'); }
}
/* A backup goes to the share sheet, because a backup kept only on this phone would be lost with it.
   Anything else is saved to Documents, or shared if this phone won't allow that. */
async function saveFile(blob, name) {
  const say = m => window.FitToast && window.FitToast(m);
  name = cleanName(name);
  const file = new File([blob], name, { type: blob.type });
  if (!/\.json$/i.test(name)) {
    try {
      await Filesystem.writeFile({ path: 'First Responder Fit/' + name, data: await toB64(blob), directory: Directory.Documents, recursive: true });
      say('Saved in Documents, First Responder Fit folder');
      return;
    } catch (e) {}
  }
  try { await shareFiles([file], name); } catch (e) { if (!cancelled(e)) say('That file couldn’t be saved'); }
}
function takeDownload(a) {
  if (!a.hasAttribute('download') || !/^(blob|data):/i.test(a.href)) return false;
  const name = a.download, got = fetch(a.href).then(r => r.blob());   /* read now: pages drop the link after a few seconds */
  got.then(b => saveFile(b, name)).catch(() => window.FitToast && window.FitToast('That file couldn’t be saved'));
  return true;
}

/* ---------- only the study app on screen makes a sound ----------
   Study apps stay loaded when a student switches or closes the panel, so they keep their place. While one is out of
   sight it is told the page is hidden (each app already stops its music for that), and anything still playing is paused. */
const frames = new Set();
function hushable(win) {
  const el = win.frameElement, doc = win.document, ctxs = new Set();
  const outOfSight = () => !el.isConnected || !!el.closest('[hidden]');
  let quiet = outOfSight();
  const real = Object.getOwnPropertyDescriptor(win.Document.prototype, 'hidden').get;
  Object.defineProperty(doc, 'hidden', { configurable: true, get: () => quiet || real.call(doc) });
  Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => (doc.hidden ? 'hidden' : 'visible') });
  for (const k of ['AudioContext', 'webkitAudioContext']) {
    const C = win[k];
    if (C) win[k] = class extends C { constructor(...a) { super(...a); ctxs.add(this); } resume() { return quiet ? win.Promise.resolve() : super.resume(); } };
  }
  const pauseAll = mixAudio(win, { quiet: () => quiet, changed: n => wantFocus(win, n && win.navigator.audioSession.type === 'playback' ? 'pause' : '') });
  const f = { check() {
    if (!el.isConnected) { frames.delete(f); wantFocus(win, ''); return; }
    const now = outOfSight();
    if (now === quiet) return;
    quiet = now;
    doc.dispatchEvent(new win.Event('visibilitychange'));
    if (quiet) { pauseAll(); ctxs.forEach(c => c.suspend().catch(() => {})); hushSpeech(win); }
    else ctxs.forEach(c => c.resume().catch(() => {}));
  } };
  frames.add(f);
}
function hushSpeech(win) {
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i]._win === win) { queue[i]._off = true; queue.splice(i, 1); }
  if (speakingNow && speakingNow._win === win) { speakingNow._off = true; speakingNow = null; TextToSpeech.stop().catch(() => {}).then(pump); }
}
function watchStudy() {
  const study = document.querySelector('#study');
  if (study) new MutationObserver(() => [...frames].forEach(f => f.check())).observe(study, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
}

/* ---------- put it all in place, for the app and for each study app inside it ---------- */
function install(win) {
  const def = (o, k, v) => { try { Object.defineProperty(o, k, { configurable: true, get: () => v }); } catch (e) {} };
  const nav = win.navigator;
  def(nav, 'geolocation', geolocation);
  def(nav, 'wakeLock', wakeLock);
  def(nav, 'audioSession', { type: 'ambient' });
  def(nav, 'share', share);
  def(nav, 'canShare', d => !d || !d.files || d.files.length > 0);
  def(win, 'speechSynthesis', speech);
  def(win, 'SpeechSynthesisUtterance', class extends Utterance { constructor(t) { super(t); this._win = win; } });
  if (win !== window) hushable(win);
  /* Files ship inside the app, so an offline copy from a service worker would only go stale. */
  if (win.ServiceWorkerContainer) win.ServiceWorkerContainer.prototype.register = () => Promise.reject(new Error('Not used in the app'));
  const click = win.HTMLAnchorElement.prototype.click;
  win.HTMLAnchorElement.prototype.click = function () { if (!takeDownload(this)) click.call(this); };
  win.document.addEventListener('click', e => { const a = e.isTrusted && e.target.closest && e.target.closest('a[download]'); if (a && takeDownload(a)) e.preventDefault(); }, true);
}

if (Capacitor.isNativePlatform()) {
  window.FitNative = {
    install,
    /* Study apps travel inside this app, on the same address, so credits and flash card progress can be read. */
    local(url) {
      try {
        const u = new URL(url), dir = u.pathname.split('/')[1];
        if (u.hostname === STUDY_HOST && BUNDLED.includes(dir)) return location.origin + '/' + dir + '/index.html' + u.search + u.hash;
      } catch (e) {}
      return url;
    },
    openSettings: () => BG.openSettings(),
    steps: { start: () => PhoneSteps.start(), stop: () => PhoneSteps.stop(), days: () => PhoneSteps.days().then(r => r.days || {}) }
  };
  install(window);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchStudy); else watchStudy();
  const loadVoices = () => TextToSpeech.getSupportedVoices().then(r => { voices = r.voices || []; try { speech.onvoiceschanged && speech.onvoiceschanged(); } catch (e) {} }).catch(() => {});
  loadVoices(); setTimeout(() => { if (!voices.length) loadVoices(); }, 2500);
  App.addListener('backButton', () => { if (!(window.FitBack && window.FitBack())) App.minimizeApp(); });
}
