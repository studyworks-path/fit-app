/* Plays the study apps' music and sounds without taking the phone's speaker away from Spotify and the like.
   Android stops other music, and doesn't start it again, when a page plays an <audio> element. So sounds are decoded
   and played through Web Audio instead, behind the same play/pause/currentTime that the study apps already use. */
const decoded = new Map();   /* the lobby tune is the same file in every app, so keep one copy */

export function mixAudio(win, { quiet, changed }) {
  const M = win.HTMLMediaElement.prototype, d = k => Object.getOwnPropertyDescriptor(M, k);
  const own = { play: M.play, pause: M.pause, paused: d('paused'), ended: d('ended'), time: d('currentTime'), vol: d('volume') };
  const all = new WeakMap(), live = new Set();
  let shared = null;
  const isAudio = el => el instanceof win.HTMLAudioElement;
  const S = el => { let s = all.get(el); if (!s) all.set(el, s = { ghost: false, on: false, ended: false, pos: 0, t0: 0, turn: 0, ctx: null, out: null, gain: null, src: null, buf: null, url: '' }); return s; };
  const tell = (el, ...names) => win.setTimeout(() => names.forEach(n => el.dispatchEvent(new win.Event(n))), 0);
  const refuse = (m, n) => new win.DOMException(m, n);

  const AC = win.AudioContext && win.AudioContext.prototype;
  if (AC) { const real = AC.createMediaElementSource; AC.createMediaElementSource = function (el) { if (!isAudio(el)) return real.call(this, el); const s = S(el); s.ctx = this; return s.out = this.createGain(); }; }

  async function load(el, s) {
    const url = el.currentSrc || el.src;
    if (s.buf && s.url === url) return s.buf;
    const bytes = await (await win.fetch(url)).arrayBuffer(), key = bytes.byteLength;
    let b = decoded.get(key);
    if (!b) { b = await s.ctx.decodeAudioData(bytes); if (b.duration > 20) decoded.set(key, b); }
    s.url = url; return s.buf = b;
  }
  const now = s => { if (!s.on || !s.src) return s.pos; const t = s.pos + s.ctx.currentTime - s.t0; return s.src.loop ? t % s.buf.duration : Math.min(t, s.buf.duration); };
  function halt(s) { if (s.src) { s.src.onended = null; try { s.src.stop(); } catch (e) {} s.src.disconnect(); s.src = null; } }
  function begin(el, s) {
    halt(s);
    if (!s.gain) { s.gain = s.ctx.createGain(); s.gain.connect(s.out || s.ctx.destination); }
    s.gain.gain.value = el.muted ? 0 : own.vol.get.call(el);
    const n = s.src = s.ctx.createBufferSource(); n.buffer = s.buf; n.loop = el.loop; n.connect(s.gain); s.t0 = s.ctx.currentTime;
    n.onended = () => { if (s.src !== n) return; s.src = null; s.on = false; s.ended = true; s.pos = 0; live.delete(el); changed(live.size); tell(el, 'pause', 'ended'); };
    n.start(0, s.pos % s.buf.duration);
  }
  M.play = function () {
    if (quiet()) return win.Promise.reject(refuse('This study app is not on screen', 'NotAllowedError'));
    if (!isAudio(this) || !win.AudioContext || !(this.currentSrc || this.src)) return own.play.call(this);
    const s = S(this), turn = ++s.turn, was = s.on;
    if (was && s.src) return win.Promise.resolve();
    if (!s.ctx) s.ctx = shared = shared || new win.AudioContext();
    s.ghost = true; s.on = true; s.ended = false; live.add(this); changed(live.size); tell(this, 'play');
    if (s.ctx.state === 'suspended') s.ctx.resume();
    return load(this, s).then(() => { if (!s.on || s.turn !== turn) throw refuse('Interrupted by pause', 'AbortError'); begin(this, s); tell(this, 'playing'); },
      () => { s.ghost = s.on = false; live.delete(this); changed(live.size); return own.play.call(this); });
  };
  M.pause = function () { const s = all.get(this); if (!s || !s.ghost) return own.pause.call(this); if (!s.on) return; s.pos = now(s); s.on = false; s.turn++; halt(s); live.delete(this); changed(live.size); tell(this, 'pause'); };
  const ghost = (el, f, g) => { const s = all.get(el); return s && s.ghost ? f(s) : g.call(el); };
  Object.defineProperty(M, 'paused', { ...own.paused, get() { return ghost(this, s => !s.on, own.paused.get); } });
  Object.defineProperty(M, 'ended', { ...own.ended, get() { return ghost(this, s => s.ended, own.ended.get); } });
  Object.defineProperty(M, 'currentTime', { ...own.time, get() { return ghost(this, now, own.time.get); }, set(v) { const s = isAudio(this) && S(this); if (s) { s.pos = Math.max(0, +v || 0); s.ended = false; if (s.on && s.src) begin(this, s); } if (!s || !s.ghost) own.time.set.call(this, v); } });
  Object.defineProperty(M, 'volume', { ...own.vol, set(v) { own.vol.set.call(this, v); const s = all.get(this); if (s && s.gain) s.gain.gain.value = v; } });
  return () => [...live].forEach(el => el.pause());
}
