/* Connects to Firebase and signs in. Only loaded into use once app/firebase-config.js has been filled in. */
import { registerPlugin } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, onAuthStateChanged, GoogleAuthProvider, signInWithCredential, reauthenticateWithCredential, deleteUser, signOut as fbSignOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore/lite';
import { friendsDb } from './friends-db.js';

const Google = registerPlugin('GoogleSignIn');
let auth, store, config;
const token = async () => GoogleAuthProvider.credential((await Google.signIn({ clientId: config.clientId })).idToken);
const wrap = u => u && { uid: u.uid, email: u.email, db: friendsDb(store, u.uid) };

export function start(cfg) {
  config = cfg;
  const app = initializeApp({ apiKey: cfg.apiKey, projectId: cfg.projectId, authDomain: cfg.projectId + '.firebaseapp.com', appId: cfg.appId });
  auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
  store = getFirestore(app);
  return new Promise(done => { const off = onAuthStateChanged(auth, u => { off(); done(wrap(u)); }); });
}
export const signIn = async () => wrap((await signInWithCredential(auth, await token())).user);
export const signOut = async () => { await fbSignOut(auth); await Google.signOut().catch(() => {}); };
/* Google sign-in is asked for again first, so nobody holding an unlocked phone can delete the account by accident. */
export async function deleteAccount(db) { await reauthenticateWithCredential(auth.currentUser, await token()); await db.erase(); await deleteUser(auth.currentUser); await Google.signOut().catch(() => {}); }
