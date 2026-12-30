import { isTestRequest } from './catalog-test.js?v=notebook32';
// Device-local, account-scoped history of observed request transitions.
// A reader never gets moderator data from this module; the caller queries
// Firestore under the signed-in user's existing access rules.
export const notificationKey = uid => 'carnet-charlie-notifications-v1-' + uid;
export const emptyNotifications = () => ({ initialized:false, seen:{}, events:[] });
const validState = new Set(['pending','approved','rejected','planned','in-progress','resolved','closed-unresolved','closed-unconfirmed']);
export function observableState(row) {
  if(row.status==='sent') return validState.has(row.issueState) && !['pending','approved','rejected'].includes(row.issueState)?row.issueState:'planned';
  return validState.has(row.status)?row.status:null;
}
export function readNotifications(storage,uid){
  try{
    const value=JSON.parse(storage?.getItem(notificationKey(uid)));
    if(value && value.seen && typeof value.seen==='object' && Array.isArray(value.events)){
      return {initialized:value.initialized===true,seen:value.seen,events:value.events.filter(e=>e&&typeof e.id==='string'&&validState.has(e.state)&&['reader','moderator'].includes(e.audience)&&Number.isFinite(e.at)).slice(0,100)};
    }
  }catch{}
  return emptyNotifications();
}
export function saveNotifications(storage,uid,value){
  try{storage?.setItem(notificationKey(uid),JSON.stringify(value));}catch{}
}
export function observeNotifications(previous, readerRows, pendingRows, now=Date.now()){
  const seen={...previous.seen}, events=[...previous.events];
  function observe(row,audience){
    const state=audience==='moderator'?'pending':observableState(row);
    if(!state||typeof row.id!=='string')return;
    const key=audience+':'+row.id, old=Object.hasOwn(seen,key)?seen[key]:null;
    if(old?.state===state)return;
    const at=row.changedAt??row.submittedAt??now;
    seen[key]={state,at};
    // Historical records remain visible but not unread on a new device.
    // Pending moderation requests are actionable even on the first visit.
    if(audience==='reader'&&state==='pending')return;
    const id=key+':'+state+':'+at;
    if(events.some(event=>event.id===id))return;
    events.push({id,audience,state,at,test:isTestRequest(row.request),book:typeof row.request?.book==='string'?row.request.book:null,
      name:typeof row.request?.name==='string'?row.request.name.slice(0,80):null,
      unread:audience==='moderator'||previous.initialized});
  }
  for(const row of readerRows)observe(row,'reader');
  for(const row of pendingRows)observe(row,'moderator');
  return {initialized:true,seen:Object.fromEntries(Object.entries(seen).sort((a,b)=>b[1].at-a[1].at).slice(0,1000)),
    events:events.sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)).slice(0,100)};
}
export const unreadCount = model => model.events.filter(event=>event.unread).length;
export function markNotificationsRead(model){
  return {...model,events:model.events.map(event=>({...event,unread:false}))};
}

export function markNotificationRead(model,id){
  return {...model,events:model.events.map(event=>event.id===id?{...event,unread:false}:event)};
}
export function dismissNotification(model,id){
  // Keep the observed state so refresh won't recreate the dismissed event.
  return {...model,events:model.events.filter(event=>event.id!==id)};
}
