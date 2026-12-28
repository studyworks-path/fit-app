/* Stand-ins for the phone plugins, so the app can be checked in a desktop browser. */
const log = window.__log = window.__log || [];
const rec = (n, r) => async (...a) => { log.push([n, a.map(x => typeof x === 'function' ? 'fn' : x)]); return typeof r === 'function' ? r(...a) : r; };
let cb = null, calls = 0;
export const Capacitor = { isNativePlatform: () => true };
export const registerPlugin = () => ({
  addWatcher: async (o, f) => { log.push(['addWatcher', o]); if (window.__deny) { setTimeout(() => f(undefined, { code: 'NOT_AUTHORIZED', message: 'User denied location permission' }), 5); return 'w0'; }
    if (calls++ === 0) { setTimeout(() => f(undefined, { message: 'Service not running.' }), 5); return 'w0'; } cb = f; return 'w1'; },
  removeWatcher: rec('removeWatcher'), openSettings: rec('openSettings')
});
window.__fix = l => cb && cb(l);
export const App = { addListener: (n, f) => { window.__back = f; }, minimizeApp: rec('minimize') };
export const Share = { share: rec('share') };
export const Directory = { Cache: 'CACHE', Documents: 'DOCUMENTS' };
export const Filesystem = { writeFile: rec('writeFile', o => ({ uri: 'file://' + o.path })) };
export const LocalNotifications = { requestPermissions: rec('notifPerm') };
export const KeepAwake = { keepAwake: rec('awake'), allowSleep: rec('sleep') };
export const TextToSpeech = { speak: rec('speak'), stop: rec('stop'), getSupportedVoices: rec('voices', { voices: [{ lang: 'en-NZ', name: 'NZ', voiceURI: 'nz' }] }) };
