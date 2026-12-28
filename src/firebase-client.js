import { firebaseConfig } from './firebase-config.js?v=notebook11';
import { parseCollection, serializeCollection, mergeCollections, mergeGuest } from './sync-model.js?v=notebook11';

export async function connectFirebase() {
  if (!firebaseConfig) throw new Error('Firebase is not configured');
  const [appSdk, authSdk, dbSdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js'),
  ]);
  const app = appSdk.initializeApp(firebaseConfig);
  const auth = authSdk.getAuth(app);
  auth.languageCode = 'fr';
  const db = dbSdk.getFirestore(app);
  const ref = uid => dbSdk.doc(db, 'users', uid);
  const decode = snapshot => snapshot.exists() ? parseCollection(snapshot.data().progress) : null;

  return {
    setLanguage: language => { auth.languageCode = language === 'en' ? 'en' : 'fr'; },
    onUser: callback => authSdk.onAuthStateChanged(auth, callback),
    login: (email, password) => authSdk.signInWithEmailAndPassword(auth, email, password),
    register: (email, password) => authSdk.createUserWithEmailAndPassword(auth, email, password),
    google: () => authSdk.signInWithPopup(auth, new authSdk.GoogleAuthProvider()),
    reset: email => authSdk.sendPasswordResetEmail(auth, email),
    logout: () => authSdk.signOut(auth),
    watch: (uid, callback, error) => dbSdk.onSnapshot(ref(uid), { includeMetadataChanges: true },
      snapshot => { if (!snapshot.metadata.fromCache) callback(decode(snapshot)); }, error),
    synchronize: (uid, base, local, guest, edited) => dbSdk.runTransaction(db, async tx => {
      const current = decode(await tx.get(ref(uid)));
      let next = current ? (base ? mergeCollections(base, local, current) : (edited ? mergeGuest(current, local) : current)) : local;
      if (guest) next = mergeGuest(next, guest);
      tx.set(ref(uid), { progress: serializeCollection(next), updatedAt: dbSdk.serverTimestamp() });
      return next;
    }),
    async removeAccount(password) {
      const user = auth.currentUser;
      if (!user) throw new Error('Not signed in');
      if (user.providerData.some(provider => provider.providerId === 'password')) {
        await authSdk.reauthenticateWithCredential(user, authSdk.EmailAuthProvider.credential(user.email, password));
      } else {
        await authSdk.reauthenticateWithPopup(user, new authSdk.GoogleAuthProvider());
      }
      await dbSdk.deleteDoc(ref(user.uid));
      await authSdk.deleteUser(user);
    },
  };
}
