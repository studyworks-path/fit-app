/* Name That Pathology's flashcards: keep the whole card and its buttons on screen, whatever the phone's size or text size. */
const css = document.createElement('style');
css.textContent = `#fcPlay{gap:12px!important}#fcPlay>*{min-width:0}.fc-inner{grid-template-columns:minmax(0,1fr)}.fc-face{min-width:0;min-height:min(280px,40vh);padding:18px 14px;gap:10px}
.fc-face>*{min-width:0;max-width:100%}.fc-text{overflow-wrap:break-word;font-size:calc(1.15rem*var(--fcs,1))!important}.fc-text.term{font-size:calc(min(2.4rem,max(1.6rem,6vw))*var(--fcs,1))!important}
.fc-text .say-note{font-size:calc(.95rem*var(--fcs,1))!important}.fc-rate button{min-width:0;padding-left:8px;padding-right:8px;white-space:normal}
#fcPlay.tight{gap:8px!important}#fcPlay.tight .chips,#fcPlay.tight .fc-hint,#fcPlay.tight .fc-kind{display:none}#fcPlay.tight .fc-face{padding:12px;min-height:0}`;
document.head.append(css);
addEventListener('DOMContentLoaded', () => {
  const play = document.getElementById('fcPlay'), card = document.getElementById('fcCard'), a = document.getElementById('fcFront'), z = document.getElementById('fcBack');
  if (!play || !card || !a || !z) return;
  const spill = () => [a, z].some(e => e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('*')].some(x => x.getBoundingClientRect().width > card.clientWidth - 20));
  let due = 0;
  const fit = () => { due = 0; if (play.hidden) return; let s = 1; play.style.setProperty('--fcs', s); if (play.classList.contains('tight')) play.classList.remove('tight');
    const buttons = Math.max(document.getElementById('fcFlipRow').offsetHeight, document.getElementById('fcRateRow').offsetHeight, 48);
const over = () => card.getBoundingClientRect().bottom + scrollY + 12 + buttons + 8 > innerHeight || spill();
    const shrink = to => { while (s > to && over()) play.style.setProperty('--fcs', s = +(s - .05).toFixed(2)); };
    shrink(.7);
    if (over()) { play.classList.add('tight'); shrink(.5); } };
  const soon = () => { if (!due) due = requestAnimationFrame(fit); };
  new MutationObserver(soon).observe(play, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(soon).observe(document.body, { attributes: true }); addEventListener('resize', soon); document.fonts && document.fonts.ready.then(soon);
});
