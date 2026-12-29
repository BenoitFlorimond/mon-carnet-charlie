import { PUSH_CACHE, PUSH_BINDING, validBinding } from './push-model.js?v=notebook27';
const bindingUrl=()=>new URL(PUSH_BINDING,location.href).href;
async function getBinding(){
  try{return await (await (await caches.open(PUSH_CACHE)).match(bindingUrl()))?.json()??null;}catch{return null;}
}
async function setBinding(value){
  const cache=await caches.open(PUSH_CACHE);
  if(value)await cache.put(bindingUrl(),new Response(JSON.stringify(value)));
  else await cache.delete(bindingUrl());
}
export function createPushClient({app,db,auth,dbSdk,configRef}){
  let messaging,sdk;
  async function load(){
    sdk??=await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging.js');
    if(!await sdk.isSupported())throw new Error('push-unsupported');
    messaging??=sdk.getMessaging(app);
    return messaging;
  }
  const slots=uid=>Array.from({length:5},(_,i)=>dbSdk.doc(db,'catalogPushDevices',uid,'slots',String(i)));
  async function config(){
    const snap=await dbSdk.getDocFromServer(configRef),d=snap.data();
    return d?.pushEnabled===true&&typeof d.pushVapidKey==='string'?d.pushVapidKey:null;
  }
  async function writeDevice(uid,deviceId,token,language){
    return dbSdk.runTransaction(db,async tx=>{
      const refs=slots(uid),docs=await Promise.all(refs.map(ref=>tx.get(ref)));
      if(auth.currentUser?.uid!==uid)throw new Error('account-changed');
      const now=Date.now()-30*86400000;
      let index=docs.findIndex(d=>d.data()?.deviceId===deviceId);
      if(index<0)index=docs.findIndex(d=>!d.exists()||d.data().updatedAt?.toMillis()<now);
      if(index<0)throw new Error('push-device-limit');
      tx.set(refs[index],{deviceId,token,language:language==='en'?'en':'fr',updatedAt:dbSdk.serverTimestamp()});
    });
  }
  async function disable(){
    const binding=await getBinding();
    // Suppress background delivery before best-effort remote cleanup, even offline.
    await setBinding(null);
    if(!validBinding(binding)||auth.currentUser?.uid!==binding.uid)return;
    try{
      await dbSdk.runTransaction(db,async tx=>{
        const refs=slots(binding.uid),docs=await Promise.all(refs.map(ref=>tx.get(ref)));
        const index=docs.findIndex(d=>d.data()?.deviceId===binding.deviceId);
        if(index>=0)tx.delete(refs[index]);
      });
    }catch{}
    try{await load();await sdk.deleteToken(messaging);}catch{}
  }
  async function subscribe(language,permissionPromise){
    const user=auth.currentUser;
    if(!user?.emailVerified)throw new Error('push-verified');
    const permission=await permissionPromise;
    if(permission!=='granted')throw new Error('push-permission');
    const vapidKey=await config();
    if(!vapidKey)throw new Error('push-disabled');
    await load();
    // Separate scope avoids replacing the existing offline service worker.
    const registration=await navigator.serviceWorker.register('./firebase-messaging-sw.js',{scope:'./push/',updateViaCache:'none'});
    const token=await sdk.getToken(messaging,{vapidKey,serviceWorkerRegistration:registration});
    if(!token||auth.currentUser?.uid!==user.uid)throw new Error('account-changed');
    const existing=await getBinding(),deviceId=validBinding(existing)&&existing.uid===user.uid?existing.deviceId:crypto.randomUUID();
    await writeDevice(user.uid,deviceId,token,language);
    if(auth.currentUser?.uid!==user.uid)throw new Error('account-changed');
    await setBinding({uid:user.uid,deviceId});
  }
  return {
    async enabled(){const b=await getBinding();return validBinding(b)&&b.uid===auth.currentUser?.uid&&globalThis.Notification?.permission==='granted';},
    available:async()=>!!await config(),
    enable(language){
      if(!globalThis.Notification||!navigator.serviceWorker||!globalThis.caches)throw new Error('push-unsupported');
      // Request permission synchronously from the user's direct click.
      if(!auth.currentUser?.emailVerified)throw new Error('push-verified');
      return subscribe(language,Notification.requestPermission());
    },
    disable,
    async refresh(language){
      const b=await getBinding();
      if(!validBinding(b))return;
      if(b.uid!==auth.currentUser?.uid||globalThis.Notification?.permission!=='granted'){await setBinding(null);return;}
      try{await subscribe(language,Promise.resolve('granted'));}catch{}
    },
    async onMessage(callback){
      try{await load();return sdk.onMessage(messaging,async message=>{
        const b=await getBinding();
        if(validBinding(b)&&b.uid===auth.currentUser?.uid&&b.deviceId===message.data?.deviceId)callback();
      });}catch{return ()=>{};}
    },
  };
}
