/* Everything friends and cheers reads from or writes to Firebase. The rules in firebase/firestore.rules decide what is allowed. */
import { doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch, collection, query, where, orderBy, limit, serverTimestamp, Timestamp } from 'firebase/firestore/lite';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', DAY = 864e5;
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => LETTERS[b % 32]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const pair = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
const ms = t => (t && t.toMillis ? t.toMillis() : 0);

export function friendsDb(db, uid) {
  const at = (...p) => doc(db, ...p), col = (...p) => collection(db, ...p);
  const list = async q => (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data(), at: ms(d.data().at) }));
  const wipe = async refs => { for (let i = 0; i < refs.length; i += 400) { const b = writeBatch(db); refs.slice(i, i + 400).forEach(r => b.delete(r)); await b.commit(); } };
  const refs = async q => (await getDocs(q)).docs.map(d => d.ref);
  const cheersBetween = async (a, b) => refs(query(col('users', a, 'cheers'), where('from', '==', b)));

  const api = {
    async profile(who = uid) { const d = await getDoc(at('users', who)); return d.exists() ? d.data() : null; },
    async banned() { return (await getDoc(at('bans', uid))).exists(); },
    async create(nick) {
      const code = newCode(), b = writeBatch(db);
      b.set(at('users', uid), { nick, code, at: serverTimestamp() }); b.set(at('codes', code), { uid, nick });
      await b.commit(); return { nick, code };
    },
    async rename(nick, code) { const b = writeBatch(db); b.update(at('users', uid), { nick }); b.update(at('codes', code), { nick }); await b.commit(); },
    async lookup(code) { code = cleanCode(code); if (code.length !== 8) return null; const d = await getDoc(at('codes', code)); return d.exists() ? d.data() : null; },

    /* 'sent', 'friends', 'waiting' (already asked) or 'accepted' (they had already asked me) */
    async ask(them, code, myNick) {
      if ((await getDoc(at('friendships', pair(uid, them)))).exists()) return 'friends';
      if ((await getDoc(at('requests', `${them}_${uid}`))).exists()) { await api.accept(them); return 'accepted'; }
      if ((await getDoc(at('requests', `${uid}_${them}`))).exists()) return 'waiting';
      await setDoc(at('requests', `${uid}_${them}`), { from: uid, to: them, nick: myNick, code: cleanCode(code), at: serverTimestamp() });
      return 'sent';
    },
    incoming: () => list(query(col('requests'), where('to', '==', uid))),
    async accept(from) { const b = writeBatch(db); b.set(at('friendships', pair(uid, from)), { m: [uid, from].sort(), at: serverTimestamp() }); b.delete(at('requests', `${from}_${uid}`)); await b.commit(); },
    decline: from => deleteDoc(at('requests', `${from}_${uid}`)),

    async friends() {
      const f = (await getDocs(query(col('friendships'), where('m', 'array-contains', uid)))).docs.map(d => d.data().m.find(x => x !== uid));
      const out = await Promise.all(f.map(async u => { try { const p = await api.profile(u); return p && { uid: u, nick: p.nick }; } catch (e) { return null; } }));
      return out.filter(Boolean).sort((a, b) => a.nick.localeCompare(b.nick));
    },
    /* Cheers go both ways, so clear both before the friendship that lets me see them is gone. */
    async remove(them) { await wipe([...await cheersBetween(uid, them), ...await cheersBetween(them, uid), at('friendships', pair(uid, them))]); },
    async block(them, nick) { await setDoc(at('users', uid, 'blocks', them), { nick, at: serverTimestamp() }); await api.remove(them); await api.decline(them); },
    blocks: () => list(col('users', uid, 'blocks')),
    unblock: them => deleteDoc(at('users', uid, 'blocks', them)),

    async share(post) { const r = doc(col('users', uid, 'posts')); await setDoc(r, { ...post, at: serverTimestamp() }); return r.id; },
    mine: () => list(query(col('users', uid, 'posts'), orderBy('at', 'desc'), limit(20))),
    async unshare(pid) { await wipe([...await refs(query(col('users', uid, 'cheers'), where('pid', '==', pid))), at('users', uid, 'posts', pid)]); },
    /* The last two weeks, newest five from each friend: keeps well inside the free daily reads. */
    async feed(friends) {
      const since = Timestamp.fromMillis(Date.now() - 14 * DAY);
      const all = await Promise.all(friends.map(async f => { try { return (await list(query(col('users', f.uid, 'posts'), where('at', '>', since), orderBy('at', 'desc'), limit(5)))).map(p => ({ ...p, uid: f.uid, nick: f.nick })); } catch (e) { if (e && e.code !== 'permission-denied') throw e; return []; } }));
      return all.flat().sort((a, b) => b.at - a.at);
    },
    cheer: (them, pid, k, nick) => setDoc(at('users', them, 'cheers', `${pid}_${uid}`), { from: uid, nick, pid, k, at: serverTimestamp() }),
    cheers: () => list(query(col('users', uid, 'cheers'), orderBy('at', 'desc'), limit(30))),
    /* The free plan has no automatic clean-up, so the app clears a student's own old items when they open Friends. */
    async tidy() { const old = Timestamp.fromMillis(Date.now() - 90 * DAY); await wipe([...await refs(query(col('users', uid, 'posts'), where('at', '<', old))), ...await refs(query(col('users', uid, 'cheers'), where('at', '<', old)))]); },

    report: (about, nick, why) => setDoc(at('reports', `${uid}_${about}`), { by: uid, about, nick, why, at: serverTimestamp() }),
    reports: () => list(col('reports')),
    closeReport: id => deleteDoc(at('reports', id)),
    async ban(who) { await setDoc(at('bans', who), { at: serverTimestamp() }); await api.erase(who); },

    /* Removes everything held about one person. Reports stay until the moderator closes them. */
    async erase(who = uid) {
      const p = await api.profile(who), fr = (await getDocs(query(col('friendships'), where('m', 'array-contains', who)))).docs;
      const theirs = [];
      for (const d of fr) theirs.push(...await cheersBetween(d.data().m.find(x => x !== who), who));
      const sub = async n => refs(col('users', who, n));
      await wipe([...theirs, ...fr.map(d => d.ref), ...await refs(query(col('requests'), where('from', '==', who))), ...await refs(query(col('requests'), where('to', '==', who))),
        ...await sub('posts'), ...await sub('cheers'), ...await sub('blocks'), ...(p ? [at('codes', p.code)] : []), at('users', who)]);
    }
  };
  return api;
}
