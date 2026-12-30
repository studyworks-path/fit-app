/* CAD has no lobby music of its own, though its Settings mention a music button. This adds both, like the other study apps:
   the tune plays on CAD's home screen only, and the button remembers on or off. */
addEventListener('DOMContentLoaded', () => {
  const home = document.getElementById('restart'), aa = document.getElementById('a11yBtn');
  if (!home || !aa) return;
  let on = localStorage.getItem('cadP_music') !== 'false';
  const tune = new Audio('lobby.mp3'), b = document.createElement('button');
  tune.loop = true; tune.volume = .3; b.className = 'a11y-btn'; b.id = 'musicBtn'; b.type = 'button';
  b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path class="off" d="M3 3l18 18"/></svg>';
  aa.before(b); document.body.append(tune);
  const sync = () => {
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Music on' : 'Music off'); b.title = b.getAttribute('aria-label'); b.querySelector('.off').style.display = on ? 'none' : ''; b.style.opacity = on ? 1 : .6;
    const want = on && home.hidden && !document.hidden && !document.querySelector('iframe');
    if (want && tune.paused) tune.play().catch(() => {}); else if (!want && !tune.paused) tune.pause();
  };
  b.onclick = e => { e.stopPropagation(); on = !on; localStorage.setItem('cadP_music', on); sync(); };
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', sync); document.addEventListener('pointerdown', () => tune.paused && sync()); sync();
});
