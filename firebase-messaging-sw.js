/* global firebase */
importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js','https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey:'AIzaSyAwhGW3Qip1Uhs7lBG9HWAo7L0QOs0MIE4',
  authDomain:'mon-carnet-charlie.firebaseapp.com',
  projectId:'mon-carnet-charlie',
  appId:'1:7299726252:web:2100a49f82cf25e6431809',
  messagingSenderId:'7299726252'
});
const base=new URL('./',self.location.href);
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const url=new URL('?notifications=1',base).href;
    const windows=await clients.matchAll({type:'window',includeUncontrolled:true});
    const existing=windows.find(client=>client.url.startsWith(base.href));
    if(existing){await existing.navigate(url);await existing.focus();}else await clients.openWindow(url);
  })());
});
firebase.messaging().onBackgroundMessage(async payload=>{
  const data=payload.data??{};
  const cache=await caches.open('charlie-push-preferences-v1');
  const binding=await (await cache.match(new URL('push-binding',base).href))?.json();
  if(!binding||binding.deviceId!==data.deviceId||!data.event||!data.title||!data.body)return;
  // A retry replaces a previous notification with the same tag.
  await self.registration.showNotification(data.title,{body:data.body,icon:new URL('icon-192.png',base).href,tag:data.event,renotify:false});
});
