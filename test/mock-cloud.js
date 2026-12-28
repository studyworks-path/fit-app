/* A pretend Firebase held in memory, for checking the Friends screens. The real database code and rules are tested in firebase/. */
const w = window, D = w.__fr = w.__fr || { users: {}, posts: {}, cheers: {}, req: [], fr: [], blocks: {}, reports: [], bans: [], n: 0 };
const now = () => Date.now(), key = (a, b) => [a, b].sort().join('_'), denied = () => Object.assign(new Error('no'), { code: 'permission-denied' });
export const dbFor = uid => { const nick = u => D.users[u].nick, isF = u => D.fr.includes(key(uid, u)); const a = {
  profile: async (u = uid) => D.users[u] || null, banned: async () => D.bans.includes(uid),
  create: async n => (D.users[uid] = { nick: n, code: (uid.toUpperCase().replace(/[^A-Z]/g, '') + 'XXXXXXXX').slice(0, 8) }),
  rename: async n => { D.users[uid].nick = n; }, lookup: async c => { c = c.toUpperCase().replace(/[^A-Z0-9]/g, ''); const u = Object.keys(D.users).find(k => D.users[k].code === c); return u ? { uid: u, nick: nick(u) } : null; },
  ask: async (t, c, n) => { if (w.__offline) throw Object.assign(new Error('x'), { code: 'unavailable' }); if (isF(t)) return 'friends'; D.req.push({ from: uid, to: t, nick: n, at: now() }); return 'sent'; },
  incoming: async () => D.req.filter(r => r.to === uid), accept: async f => { D.fr.push(key(uid, f)); D.req = D.req.filter(r => !(r.from === f && r.to === uid)); }, decline: async f => { D.req = D.req.filter(r => !(r.from === f && r.to === uid)); },
  friends: async () => D.fr.filter(k => k.split('_').includes(uid)).map(k => k.split('_').find(x => x !== uid)).map(u => ({ uid: u, nick: nick(u) })), remove: async u => { D.fr = D.fr.filter(k => k !== key(uid, u)); },
  block: async (u, n) => { (D.blocks[uid] = D.blocks[uid] || {})[u] = n; await a.remove(u); }, blocks: async () => Object.entries(D.blocks[uid] || {}).map(([id, nick]) => ({ id, nick })), unblock: async u => { delete D.blocks[uid][u]; },
  share: async p => { const id = 'p' + ++D.n; (D.posts[uid] = D.posts[uid] || []).push({ ...p, id, at: now() }); return id; }, mine: async () => D.posts[uid] || [], unshare: async id => { D.posts[uid] = D.posts[uid].filter(p => p.id !== id); },
  feed: async l => l.flatMap(f => (D.posts[f.uid] || []).map(p => ({ ...p, uid: f.uid, nick: f.nick }))), cheer: async (t, pid, k) => { if (!isF(t)) throw denied(); (D.cheers[t] = D.cheers[t] || []).push({ id: pid + uid, from: uid, nick: nick(uid), pid, k, at: now() }); },
  cheers: async () => D.cheers[uid] || [], tidy: async () => {}, report: async (about, n, why) => { D.reports.push({ id: uid + '_' + about, about, nick: n, why, at: now() }); }, reports: async () => D.reports, closeReport: async id => { D.reports = D.reports.filter(r => r.id !== id); },
  ban: async u => { D.bans.push(u); delete D.users[u]; }, erase: async () => { delete D.users[uid]; } }; return a; };
const user = () => ({ uid: w.__me || 'anna', email: w.__email || 'anna@x.nz', db: dbFor(w.__me || 'anna') });
export const start = async () => null; export const signIn = async () => user(); export const signOut = async () => {}; export const deleteAccount = async db => db.erase();
w.__dbFor = dbFor;
