/* Friends and cheers: the screens. The app calls FitFriends.view() to draw them and FitFriends.act() for their buttons. */
import * as cloud from './friends-cloud.js';

const MOD = 'studyworks@gmail.com', KEY = 'fit-friends-v1', TERMS = 'https://studyworks-path.github.io/fit-app/terms.html';
export const CHEERS = [['💪', 'Ka pai!'], ['🔥', 'Tino pai!'], ['🌿', 'Kia kaha!'], ['⭐', 'Rawe!'], ['👏', 'Great work!'], ['🚀', 'Smashed it!'], ['🏃', 'Strong run!'], ['🏋️', 'Strong lifting!'], ['🚑', 'Shift-ready!'], ['❤️', 'Keep it up!'], ['🎉', 'New best!'], ['😅', 'Now have a rest!']];
const WHY = { name: 'Their nickname', shared: 'Something they shared', cheers: 'The way they use cheers', other: 'Something else' };
/* Catches the obvious ones. Report covers the rest. */
const RUDE = /fuck|shit|cunt|bitch|nigg|fag+ot|retard|slut|whore|wank|rape|nazi|hitler|porn|penis|vagina|dick(?!son|ens|ie)|cock(?!burn|er|le)|pussy|bastard|arsehole|asshole/i;
const plain = s => s.toLowerCase().replace(/[01345@$!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', '@': 'a', $: 's', '!': 'i' })[c]).replace(/[^a-z]/g, '');
const nickError = n => (n.length < 2 || n.length > 20 ? 'Use 2 to 20 characters.' : !/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(n) ? 'Use letters, numbers, spaces, full stops, hyphens and apostrophes.' : RUDE.test(plain(n)) || RUDE.test(n) ? 'Please choose a different nickname.' : '');

const cfg = window.FIT_FIREBASE, A = () => window.FitApp;
let who_seen = 0, ready = false, me = null, prof = null, banned = false, busy = '', err = '', loadedAt = 0, peekAt = 0;
let list = [], reqs = [], posts = [], got = [], mine = [], blocked = [], reps = [], pend = null, share = null, who = null;
let keep; try { keep = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { keep = {}; }
keep = { sent: {}, shared: {}, seen: 0, ...keep };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) {} };
const $ = s => document.querySelector(s), esc = s => A().esc(s);
const shown = () => A().at() === 'friends';
const redraw = () => { const a = document.activeElement; if (shown() && !(a && a.tagName === 'INPUT' && a.value)) A().render(); else A().badge(); };
const isMod = () => me && me.email === MOD;
const fresh = () => got.filter(c => c.at > keep.seen).length;
const count = () => (prof ? fresh() + reqs.length : 0);

const say = e => { const c = (e && e.code) || '', m = String((e && e.message) || '');
  if (c === 'CANCELLED' || /cancel/i.test(m)) return '';
  if (!navigator.onLine || /unavailable|network|fetch/i.test(c + m)) return 'You need the internet for this. Try again when you’re connected.';
  if (/resource-exhausted|quota/i.test(c + m)) return 'Friends is very busy today. Try again tomorrow. Your training isn’t affected.';
  if (/permission-denied/.test(c)) return 'That didn’t work. Refresh and try again.';
  return 'Something went wrong. Try again soon.'; };
/* Runs one thing at a time, shows it is working, and turns any problem into plain words. */
async function run(label, f) { if (busy) return; busy = label; err = ''; redraw(); try { return await f(); } catch (e) { err = say(e); if (err && !shown()) A().toast(err); } finally { busy = ''; redraw(); } }

async function load(all) {
  if (!prof) return;
  [got, reqs, blocked] = await Promise.all([me.db.cheers(), me.db.incoming(), me.db.blocks()]);
  const no = new Set(blocked.map(b => b.id)); got = got.filter(c => !no.has(c.from)); reqs = reqs.filter(r => !no.has(r.from)); peekAt = Date.now();
  if (!all) return;
  list = await me.db.friends(); [posts, mine] = await Promise.all([me.db.feed(list), me.db.mine()]);
  keep.shared = Object.fromEntries(Object.entries(keep.shared).filter(([, p]) => mine.length >= 20 || mine.some(m => m.id === p))); save();
  if (isMod()) reps = await me.db.reports();
  loadedAt = Date.now(); me.db.tidy().catch(() => {});
}
async function signedIn(u) { me = u; prof = null; if (!u) return; banned = await u.db.banned(); if (!banned) prof = await u.db.profile(); }
const reset = () => { me = prof = null; banned = false; list = []; reqs = []; posts = []; got = []; mine = []; blocked = []; reps = []; loadedAt = peekAt = 0; keep = { sent: {}, shared: {}, seen: 0 }; save(); };
/* A light look for new cheers and requests when the app is opened, at most every 10 minutes. */
async function peek() { if (!prof || busy || Date.now() - peekAt < 6e5) return; const n = count(); try { await load(false); const f = fresh(); if (count() > n && !shown()) A().toast(f ? (f === 1 ? `${got[0].nick} cheered you on` : `You have ${f} new cheers`) : 'You have a new friend request'); redraw(); } catch (e) {} }

/* ---------- wording ---------- */
const title = p => ({ w: 'Workout', run: 'Run', walk: 'Walk' })[p.k] || 'Workout';
const mins = n => (n >= 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n} min`);
const facts = p => [mins(Math.round(p.mins || 0)), p.dist ? A().dist(p.dist) : '', p.sets ? `${p.sets} set${p.sets === 1 ? '' : 's'}` : '', p.prs ? `${p.prs} personal best${p.prs === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
const when = t => { const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : new Date(t).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }); };
const more = p => `${(p.badges || []).map(b => `<span class="fr-b">${esc(b)}</span>`).join('')}${(p.lifts || []).length ? `<p class="fine" style="margin:6px 0 0">${p.lifts.map(esc).join('<br>')}</p>` : ''}`;
const cheerTxt = k => (CHEERS[k] ? `${CHEERS[k][0]} ${CHEERS[k][1]}` : '👏');
const code = c => `${c.slice(0, 4)} ${c.slice(4)}`;
const sheet = h => A().openSheet(h), line = (a, t, c = 'line') => `<button class="btn ${c}" data-act="${a}">${t}</button>`;
const close = (t = 'Close') => line('sheet-close', t);

/* ---------- screens ---------- */
function view() {
  const head = `<header class="top">${A().back}<div class="grow"><h1>Friends</h1></div>${prof ? `<button class="btn ghost sm" data-act="fr-refresh"${busy ? ' disabled' : ''}>Refresh</button>` : ''}</header>`;
  const note = `${busy ? `<p class="mute" role="status">${esc(busy)}</p>` : ''}${err ? `<section class="card" role="alert"><p>${esc(err)}</p></section>` : ''}`;
  if (!ready) return head + '<p class="mute">Loading…</p>';
  if (!me) return `${head}${note}<section class="card"><h2>Cheer each other on</h2><p>Swap codes with friends, share a workout or run when you want to, and send each other cheers.</p>
   <ul class="fr-l"><li>Nothing is shared until you tap <b>Share with friends</b> on it.</li><li>Friends see your nickname, never your email.</li><li>Your GPS routes, photos, steps and measurements are never sent.</li></ul>
   <button class="btn ink wide" data-act="fr-in"${busy ? ' disabled' : ''}>Sign in with Google</button><p class="fine">This is optional. Everything else works without it. You need to be 16 or older.</p></section>`;
  if (banned) return `${head}<section class="card"><h2>This account is closed</h2><p>It was closed for breaking the <a href="${TERMS}" target="_blank" rel="noopener">terms</a>. If you think that’s a mistake, email ${MOD}. Your training on this phone isn’t affected.</p>${line('fr-out', 'Sign out')}</section>`;
  if (!prof) return `${head}${note}<section class="card"><h2>Choose a nickname</h2><p class="mute">This is what your friends see.</p><label class="lab">Nickname<input id="frNick" class="field" maxlength="20" autocomplete="off"></label>
   <label class="fr-c"><input type="checkbox" id="frOk"> <span>I’m 16 or older, and I agree to the <a href="${TERMS}" target="_blank" rel="noopener">terms</a> and <a href="${A().privacy}" target="_blank" rel="noopener">privacy policy</a>.</span></label>
   <p class="fr-e" id="frErr" role="alert"></p><div class="row2">${line('fr-out', 'Cancel')}${line('fr-make', 'Start', 'ink')}</div></section>`;
  const news = got.filter(c => c.at > (who_seen || 0)), old = got.filter(c => c.at <= (who_seen || 0)).slice(0, 5);
  const cheerRow = c => { const p = mine.find(m => m.id === c.pid); return `<li><b>${esc(c.nick)}</b> ${cheerTxt(c.k)}<br><span class="mute">${p ? `for your ${title(p).toLowerCase()} · ` : ''}${when(c.at)}</span></li>`; };
  return `${head}${note}
  ${reqs.map(r => `<section class="card banner"><h3>${esc(r.nick)} wants to be friends</h3><div class="btns"><button class="btn ink sm" data-act="fr-yes" data-id="${esc(r.from)}">Accept</button><button class="btn ghost sm" data-act="fr-no" data-id="${esc(r.from)}">Decline</button><button class="btn ghost sm" data-act="fr-who" data-id="${esc(r.from)}">Report or block</button></div></section>`).join('')}
  ${got.length ? `<section class="card"><h2>Cheers for you</h2><ul class="fr-l">${[...news, ...old].map(cheerRow).join('')}</ul></section>` : ''}
  <section class="card"><h2>What friends have shared</h2>${posts.length ? posts.map(p => { const k = keep.sent[p.id]; return `<div class="fr-p"><p><b>${esc(p.nick)}</b> · ${title(p)} <span class="mute">${when(p.when)}</span></p><p>${facts(p)}</p>${more(p)}<button class="btn ${k == null ? 'ink' : 'line'} sm" data-act="fr-cheer" data-id="${esc(p.id)}">${k == null ? 'Send a cheer' : `You sent ${cheerTxt(k)}`}</button></div>`; }).join('') : `<p class="mute">${list.length ? 'Nothing in the last two weeks.' : 'Add a friend below to see what they share.'}</p>`}</section>
  <section class="card"><h2>Add a friend</h2><p class="mute">Your code. Give it only to people you know.</p><p class="fr-code">${code(prof.code)}</p><div class="btns"><button class="btn line sm" data-act="fr-copy">Copy</button><button class="btn line sm" data-act="fr-send">Send it to someone</button></div>
   <label class="lab" style="margin-top:14px">Their code<input id="frCode" class="field" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false"></label><button class="btn ink" data-act="fr-find">Find</button></section>
  <section class="card"><h2>Your friends</h2>${list.length ? `<div class="menu">${list.map(f => `<button data-act="fr-who" data-id="${esc(f.uid)}">${esc(f.nick)}</button>`).join('')}</div>` : '<p class="mute">No friends yet.</p>'}</section>
  ${mine.length ? `<section class="card"><h2>What you’ve shared</h2><div class="menu">${mine.slice(0, 10).map(p => `<button data-act="fr-mine" data-id="${esc(p.id)}">${title(p)} · ${facts(p)} · ${when(p.when)}</button>`).join('')}</div></section>` : ''}
  ${isMod() ? `<section class="card"><h2>Reports ${reps.length ? `(${reps.length})` : ''}</h2>${reps.length ? `<div class="menu">${reps.map(r => `<button data-act="fr-rep" data-id="${esc(r.id)}">${esc(r.nick)} · ${WHY[r.why] || ''} · ${when(r.at)}</button>`).join('')}</div>` : '<p class="mute">Nothing to look at.</p>'}<p class="fine">Only you can see this.</p></section>` : ''}
  <section class="card"><h2>Your account</h2><p class="mute">You’re <b>${esc(prof.nick)}</b>.</p><div class="menu"><button data-act="fr-nick">Change nickname</button>${blocked.length ? '<button data-act="fr-blocked">Blocked people</button>' : ''}<button data-act="fr-out">Sign out</button><button class="danger" data-act="fr-del">Delete my account</button></div></section>`;
}
/* Called as the Friends screen opens: keeps new cheers at the top for this visit, then clears the dot. */
function opened() { who_seen = keep.seen; const go = async () => { if (!prof) return; if (Date.now() - loadedAt > 6e4) await run('Loading…', () => load(true)); if (got.length) { keep.seen = Math.max(keep.seen, ...got.map(c => c.at)); save(); } A().badge(); }; go(); }

const person = id => list.find(f => f.uid === id) || (r => r && { uid: r.from, nick: r.nick })(reqs.find(r => r.from === id));
const button = (k, id) => (cfg ? `<button class="btn line wide" data-act="fr-share" data-k="${k}" data-id="${esc(id)}">${keep.shared[id] ? 'Shared with friends' : 'Share with friends'}</button>` : '');

function shareSheet() {
  const { sum, extra } = share, p = build(extra), can = (sum.lifts || []).length || (sum.pbs || []).length;
  sheet(`<h2>Share with friends</h2><p class="mute">Your ${list.length === 1 ? 'friend' : 'friends'} will see this and nothing else:</p><div class="card"><p><b>${esc(prof.nick)}</b> · ${title(p)} <span class="mute">${when(p.when)}</span></p><p>${facts(p)}</p>${more(p)}</div>
  ${can ? `<label class="fr-c"><input type="checkbox" id="frExtra"${extra ? ' checked' : ''}> <span>Include ${sum.k === 'w' ? 'weights and personal bests' : 'personal bests'}</span></label>` : ''}
  <p class="fine">Not sent: ${sum.k === 'w' ? 'comments, photos and the workout’s name' : 'your route, map, photos and comments'}. Friends can see it for two weeks.</p><div class="row2">${close('Cancel')}${line('fr-share-go', 'Share', 'ink')}</div>`);
}
function build(extra) {
  const s = share.sum, p = { k: s.k, when: s.when, mins: Math.min(5999, Math.max(1, Math.round(s.mins))) };
  if (s.dist) p.dist = Math.round(s.dist); if (s.sets) p.sets = s.sets;
  const badges = [...(extra ? s.pbs || [] : []), ...(s.badges || [])].slice(0, 3).map(b => String(b).slice(0, 60)); if (badges.length) p.badges = badges;
  if (extra && s.prs) p.prs = s.prs; if (extra && (s.lifts || []).length) p.lifts = s.lifts.slice(0, 6).map(l => l.slice(0, 70));
  return p;
}
const goFriends = m => { A().closeSheet(); A().open(); if (m) A().toast(m); };

const acts = {
  'fr-open': () => A().open(),
  'fr-refresh': () => run('Loading…', () => load(true)),
  'fr-in': () => run('Signing in…', async () => { await signedIn(await cloud.signIn()); await load(true); }),
  'fr-out': () => run('Signing out…', async () => { await cloud.signOut(); reset(); }),
  'fr-make': () => { const n = $('#frNick').value.trim().replace(/\s+/g, ' '), e = nickError(n) || ($('#frOk').checked ? '' : 'Tick the box to agree first.'); if (e) { $('#frErr').textContent = e; return; } document.activeElement.blur(); $('#frNick').value = ''; return run('Setting up…', async () => { prof = await me.db.create(n); await load(true); }); },
  'fr-copy': () => A().copy(prof.code),
  'fr-send': () => navigator.share({ text: `Add me on First Responder Fit. My friend code is ${code(prof.code)}` }).catch(() => {}),
  'fr-find': () => { const v = $('#frCode').value; document.activeElement.blur(); return run('Looking…', async () => {
    const f = await me.db.lookup(v); $('#frCode') && ($('#frCode').value = '');
    if (!f) { err = 'No one has that code. Check it and try again.'; return; } if (f.uid === me.uid) { err = 'That’s your own code.'; return; }
    pend = { ...f, code: v }; sheet(`<h2>Add ${esc(f.nick)}?</h2><p class="mute">They’ll need to accept before you can see anything from each other.</p><div class="row2">${close('Cancel')}${line('fr-ask', 'Send request', 'ink')}</div>`); }); },
  'fr-ask': () => { A().closeSheet(); return run('Sending…', async () => { if (blocked.some(b => b.id === pend.uid)) await me.db.unblock(pend.uid); const r = await me.db.ask(pend.uid, pend.code, prof.nick); await load(true); A().toast({ sent: 'Request sent', waiting: 'You’ve already asked. They haven’t answered yet.', friends: 'You’re already friends', accepted: `You and ${pend.nick} are friends` }[r]); }); },
  'fr-yes': b => run('Adding…', async () => { await me.db.accept(b.dataset.id); await load(true); }),
  'fr-no': b => run('Removing…', async () => { await me.db.decline(b.dataset.id); await load(true); }),
  'fr-cheer': b => { pend = posts.find(p => p.id === b.dataset.id); if (pend) sheet(`<h2>Cheer for ${esc(pend.nick)}</h2><div class="fr-g">${CHEERS.map((c, k) => `<button class="btn line" data-act="fr-cheer-go" data-k="${k}"><span aria-hidden="true">${c[0]}</span> ${c[1]}</button>`).join('')}</div>${close('Cancel')}`); },
  'fr-cheer-go': b => { const k = +b.dataset.k, p = pend; A().closeSheet(); return run('Sending…', async () => { await me.db.cheer(p.uid, p.id, k, prof.nick); keep.sent[p.id] = k; save(); A().toast(`Sent to ${p.nick}`); }); },
  'fr-who': b => { who = person(b.dataset.id); if (who) { const f = list.some(x => x.uid === who.uid); sheet(`<h2>${esc(who.nick)}</h2><div class="menu">${f ? '<button data-act="fr-remove">Remove friend</button>' : ''}<button class="danger" data-act="fr-report">Report</button><button class="danger" data-act="fr-block">Block</button></div>${close()}`); } },
  'fr-remove': () => A().confirm(`Remove ${who.nick}? You won’t see each other’s training, and the cheers between you are deleted. They aren’t told.`, 'Remove friend', () => { A().closeSheet(); run('Removing…', async () => { await me.db.remove(who.uid); await load(true); }); }),
  'fr-block': () => A().confirm(`Block ${who.nick}? You won’t see or cheer each other, and you won’t get requests from them. They aren’t told.`, 'Block', () => { A().closeSheet(); run('Blocking…', async () => { await me.db.block(who.uid, who.nick); await load(true); A().toast('Blocked'); }); }),
  'fr-report': () => sheet(`<h2>Report ${esc(who.nick)}</h2><p class="mute">What’s the problem with? We aim to look within 2 working days. They aren’t told who reported them.</p><div class="menu">${Object.entries(WHY).map(([k, v]) => `<button data-act="fr-report-go" data-k="${k}">${v}</button>`).join('')}</div>${close('Cancel')}`),
  'fr-report-go': b => { const k = b.dataset.k; A().closeSheet(); return run('Sending…', async () => { try { await me.db.report(who.uid, who.nick, k); } catch (e) { if (e.code !== 'permission-denied') throw e; /* already reported, and still waiting to be looked at */ } sheet(`<h2>Thanks, we’ll take a look</h2><p class="mute">Do you want to block ${esc(who.nick)} as well?</p><div class="row2">${close('Not now')}${line('fr-block', 'Block', 'red')}</div>`); }); },
  'fr-blocked': () => sheet(`<h2>Blocked people</h2><div class="menu">${blocked.map(x => `<button data-act="fr-unblock" data-id="${esc(x.id)}">Unblock ${esc(x.nick)}</button>`).join('')}</div>${close()}`),
  'fr-unblock': b => { A().closeSheet(); return run('Unblocking…', async () => { await me.db.unblock(b.dataset.id); await load(true); }); },
  'fr-nick': () => sheet(`<h2>Change nickname</h2><label class="lab">Nickname<input id="frNew" class="field" maxlength="20" value="${esc(prof.nick)}"></label><p class="fr-e" id="frErr" role="alert"></p><div class="row2">${close('Cancel')}${line('fr-nick-go', 'Save', 'ink')}</div>`),
  'fr-nick-go': () => { const n = $('#frNew').value.trim().replace(/\s+/g, ' '), e = nickError(n); if (e) { $('#frErr').textContent = e; return; } A().closeSheet(); return run('Saving…', async () => { await me.db.rename(n, prof.code); prof.nick = n; }); },
  'fr-share': b => { const id = b.dataset.id; if (!prof) return goFriends('Set up Friends first');
    if (keep.shared[id]) return sheet(`<h2>Shared with friends</h2><p class="mute">You can take it back at any time. Its cheers go too.</p><div class="row2">${close()}${line('fr-unshare', 'Stop sharing', 'red')}</div>`), (pend = { id });
    share = { id, sum: A().summary(b.dataset.k, id), extra: false }; shareSheet(); },
  'fr-share-go': () => { const id = share.id, p = build(share.extra); A().closeSheet(); return run('Sharing…', async () => { keep.shared[id] = await me.db.share(p); save(); loadedAt = 0; A().toast('Shared with friends'); A().render(); }); },
  'fr-unshare': () => { const id = pend.id; A().closeSheet(); return run('Removing…', async () => { await me.db.unshare(keep.shared[id] || id); delete keep.shared[id]; save(); mine = mine.filter(m => m.id !== id); loadedAt = 0; A().toast('No longer shared'); A().render(); }); },
  'fr-mine': b => { const pid = b.dataset.id; pend = { id: Object.keys(keep.shared).find(k => keep.shared[k] === pid) || pid }; sheet(`<h2>Stop sharing this?</h2><p class="mute">Friends won’t see it any more, and its cheers are deleted.</p><div class="row2">${close('Keep it')}${line('fr-unshare', 'Stop sharing', 'red')}</div>`); },
  'fr-rep': b => { const r = reps.find(x => x.id === b.dataset.id); pend = r; sheet(`<h2>${esc(r.nick)}</h2><p>Reported ${when(r.at)} for: <b>${(WHY[r.why] || '').toLowerCase()}</b>.</p><p class="mute">Closing the account deletes everything they shared and stops them coming back with it.</p><div class="menu"><button data-act="fr-rep-ok">Nothing wrong: close the report</button><button class="danger" data-act="fr-rep-ban">Close their account</button></div>${close()}`); },
  'fr-rep-ok': () => { A().closeSheet(); return run('Saving…', async () => { await me.db.closeReport(pend.id); await load(true); }); },
  'fr-rep-ban': () => A().confirm(`Close ${pend.nick}’s account for good?`, 'Close their account', () => { A().closeSheet(); run('Closing…', async () => { await me.db.ban(pend.about); await me.db.closeReport(pend.id); await load(true); }); }),
  'fr-del': () => A().confirm('Delete your Friends account? Your nickname, friends, shared training and cheers are deleted straight away. Training saved on this phone stays. Google will ask you to sign in once more.', 'Delete my account', () => { A().closeSheet(); run('Deleting…', async () => { await cloud.deleteAccount(me.db); reset(); A().toast('Your account is deleted'); }); })
};
document.addEventListener('change', e => { if (e.target.id === 'frExtra') { share.extra = e.target.checked; shareSheet(); } });

window.FitFriends = {
  on: !!cfg, view, opened, button,
  icon: () => (cfg ? `<button class="btn ghost icon gear fr-i" data-act="fr-open" aria-label="Friends${count() ? `, ${count()} new` : ''}"><svg class="i" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 5a3.300 3.300 0 0 1 0 6.200M18 14.500c2.100.8 3.300 2.700 3.500 5.500"/></svg>${count() ? '<span class="fr-dot"></span>' : ''}</button>` : ''),
  act: (a, b) => { if (acts[a]) acts[a](b); }
};
if (cfg) {
  cloud.start(cfg).then(async u => { try { await signedIn(u); } catch (e) { err = say(e); } ready = true; redraw(); peek(); }).catch(() => { ready = true; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) peek(); });
}
