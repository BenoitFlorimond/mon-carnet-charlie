import { isTestRequest, newTestRequestId, TEST_REQUEST_TYPE } from './catalog-test.js?v=notebook32';
import { createPushClient } from './push-client.js?v=notebook27';
import { eventId } from './push-model.js?v=notebook27';
import { normalizeRequest, fingerprintInput } from './request-model.js?v=notebook28';
import { firebaseConfig } from './firebase-config.js?v=notebook27';
import { parseCollection, serializeCollection, mergeCollections, mergeGuest } from './sync-model.js?v=notebook28';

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

  const configRef = dbSdk.doc(db, 'catalogRequestConfig', 'relay');
  const roleRef = dbSdk.doc(db, 'catalogRequestAdmin', 'role');
  const healthRef = dbSdk.doc(db, 'catalogRequestHealth', 'relay');
  const limitRef = uid => dbSdk.doc(db, 'catalogRequestLimits', uid);
  const requestRef = id => dbSdk.doc(db, 'catalogRequests', id);
  const push=createPushClient({app,db,auth,dbSdk,configRef});
  function enqueue(tx,id,ownerUid,state){
    const ref=dbSdk.doc(db,'catalogNotificationQueue',eventId(id,state));
    tx.set(ref,{requestId:id,ownerUid,audience:state==='pending'?'moderator':'reader',state,pending:true,eventAt:dbSdk.serverTimestamp()});
  }
  const statusOf = snapshot => snapshot.exists() ? {
    status: snapshot.data().status, issueNumber: snapshot.data().issueNumber ?? null, issueState: snapshot.data().issueState ?? null
  } : null;
  return {
    requestUser: () => auth.currentUser,
    push,
    async isCatalogModerator() {
      const uid=auth.currentUser?.uid;
      if(!uid || !auth.currentUser.emailVerified) return false;
      try {
        const role=await dbSdk.getDocFromServer(roleRef);
        return auth.currentUser?.uid===uid && role.exists() && role.data().uid===uid;
      } catch { return false; }
    },
    async catalogModerationPage(status, cursor=null) {
      if(!['pending','approved','sent','rejected'].includes(status)) throw new Error('invalid-status');
      const constraints=[dbSdk.where('status','==',status), dbSdk.orderBy(dbSdk.documentId()), dbSdk.limit(20)];
      if(cursor) constraints.push(dbSdk.startAfter(cursor));
      const snapshot=await dbSdk.getDocsFromServer(dbSdk.query(dbSdk.collection(db,'catalogRequests'),...constraints));
      return { rows:snapshot.docs.map(doc=>{const data=doc.data();return {
        id:doc.id, request:data.request, status:data.status, issueNumber:data.issueNumber??null,issueState:data.issueState??null,
        changedAt:(data.issueStateUpdatedAt??data.processedAt??data.reviewedAt??data.submittedAt)?.toMillis()??null,submittedAt:data.submittedAt?.toMillis()??null
      };}), next:snapshot.size===20?snapshot.docs.at(-1):null };
    },
    async catalogRelayHealth() {
      const config=await dbSdk.getDocFromServer(configRef);
      if(!config.exists()||config.data().enabled!==true||config.data().moderationEnabled!==true) return {enabled:false};
      const snap=await dbSdk.getDocFromServer(healthRef);
      if(!snap.exists()) return {enabled:true};
      const value=snap.data();
      return {enabled:true,lastRunAt:value.lastRunAt?.toMillis(),result:value.result,processed:value.processed,created:value.created};
    },
    async catalogPushHealth() {
      const config=await dbSdk.getDocFromServer(configRef);
      if(!config.exists()||config.data().enabled!==true||config.data().moderationEnabled!==true||config.data().pushEnabled!==true)return {enabled:false};
      const snapshot=await dbSdk.getDocFromServer(dbSdk.doc(db,'catalogRequestHealth','push'));
      if(!snapshot.exists())return {enabled:true};
      const value=snapshot.data();
      return {...value,enabled:true,lastRunAt:value.lastRunAt?.toMillis(),lastSuccessAt:value.lastSuccessAt?.toMillis(),oldestAt:value.oldestAt?.toMillis()};
    },
    async reviewCatalogRequest(id, decision) {
      if(!['approved','rejected'].includes(decision)) throw new Error('invalid-decision');
      return dbSdk.runTransaction(db,async tx=>{
        const ref=requestRef(id), snap=await tx.get(ref), config=await tx.get(configRef);
        if(!snap.exists()||snap.data().status!=='pending') throw new Error('already-reviewed');
        if(decision==='approved'&&!isTestRequest(snap.data().request)) normalizeRequest(snap.data().request);
        tx.update(ref,{status:decision,reviewedAt:dbSdk.serverTimestamp()});
        if(config.data()?.pushEnabled===true)enqueue(tx,id,snap.data().ownerUid,decision);
      });
    },
    verifyRequestEmail: () => authSdk.sendEmailVerification(auth.currentUser),
    async submitCatalogTest() {
      const user=auth.currentUser;
      if(!user||!user.emailVerified||!await this.isCatalogModerator())throw new Error('forbidden');
      const id=newTestRequestId(user.uid);
      return dbSdk.runTransaction(db,async tx=>{
        const config=await tx.get(configRef),role=await tx.get(roleRef),existing=await tx.get(requestRef(id));
        if(auth.currentUser?.uid!==user.uid||role.data()?.uid!==user.uid||!config.data()?.enabled||!config.data()?.moderationEnabled)throw new Error('forbidden');
        if(existing.exists())throw new Error('test-id-conflict');
        tx.set(requestRef(id),{ownerUid:user.uid,request:{type:TEST_REQUEST_TYPE},status:'pending',submittedAt:dbSdk.serverTimestamp()});
        if(config.data()?.pushEnabled===true)enqueue(tx,id,user.uid,'pending');
        return {id,status:'pending'};
      });
    },
    async submitCatalogRequest(raw) {
      const request = normalizeRequest(raw);
      const user = auth.currentUser;
      if (!user) throw new Error('not-verified');
      await authSdk.reload(user);
      if (!user.emailVerified) throw new Error('not-verified');
      await authSdk.getIdToken(user, true);
      const config = await dbSdk.getDocFromServer(configRef).catch(error=>{
        if(error.code==='permission-denied') throw new Error('not-enabled');
        throw error;
      });
      if (!config.exists() || config.data().enabled !== true) throw new Error('not-enabled');
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprintInput(request)));
      const id = user.uid + '_' + Array.from(new Uint8Array(hash), x=>x.toString(16).padStart(2,'0')).join('');
      return dbSdk.runTransaction(db, async tx => {
        if (auth.currentUser?.uid !== user.uid) throw new Error('not-verified');
        const existing = await tx.get(requestRef(id));
        if (existing.exists()) return statusOf(existing);
        const limit = await tx.get(limitRef(user.uid));
        if (limit.exists() && Date.now() - limit.data().lastAt.toMillis() < 30*60*1000)
          throw new Error('rate-limit');
        tx.set(requestRef(id), { ownerUid:user.uid, request, status:'pending', submittedAt:dbSdk.serverTimestamp() });
        tx.set(limitRef(user.uid), { requestId:id, lastAt:dbSdk.serverTimestamp() });
        if(config.data()?.pushEnabled===true)enqueue(tx,id,user.uid,'pending');
        return { status:'pending',issueNumber:null };
      });
    },
    async catalogRequestHistory(cursor=null) {
      const uid=auth.currentUser?.uid;
      if(!uid) throw new Error('not-signed-in');
      const constraints=[dbSdk.where('ownerUid','==',uid),dbSdk.orderBy('submittedAt','desc'),dbSdk.limit(20)];
      if(cursor) constraints.push(dbSdk.startAfter(cursor));
      const snapshot=await dbSdk.getDocsFromServer(dbSdk.query(dbSdk.collection(db,'catalogRequests'),...constraints));
      if(auth.currentUser?.uid!==uid) throw new Error('account-changed');
      return { rows:snapshot.docs.map(doc=>{
        const data=doc.data();
        return {id:doc.id,request:data.request,status:data.status,issueNumber:data.issueNumber??null,issueState:data.issueState??null,
          changedAt:(data.issueStateUpdatedAt??data.processedAt??data.reviewedAt??data.submittedAt)?.toMillis()??null,submittedAt:data.submittedAt?.toMillis()??null};
      }),next:snapshot.size===20?snapshot.docs.at(-1):null };
    },
    setLanguage: language => { auth.languageCode = language === 'en' ? 'en' : 'fr'; },
    onUser: callback => authSdk.onAuthStateChanged(auth, callback),
    login: (email, password) => authSdk.signInWithEmailAndPassword(auth, email, password),
    register: (email, password) => authSdk.createUserWithEmailAndPassword(auth, email, password),
    google: () => authSdk.signInWithPopup(auth, new authSdk.GoogleAuthProvider()),
    reset: email => authSdk.sendPasswordResetEmail(auth, email),
    logout: async () => {await push.disable().catch(()=>{});return authSdk.signOut(auth);},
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
      await push.disable().catch(()=>{});
      try{localStorage.removeItem('carnet-charlie-notifications-v1-'+user.uid);}catch{}
      await dbSdk.deleteDoc(ref(user.uid));
      await authSdk.deleteUser(user);
    },
  };
}
