import { phrase, getLanguage } from './i18n.js?v=notebook25';
import { byId as $, button, element } from './dom.js?v=notebook11';
import { books } from './books.js?v=notebook25';
import { readNotifications, saveNotifications, observeNotifications, unreadCount, markNotificationsRead, emptyNotifications } from './notification-model.js?v=notebook26';
import { requestStatusText } from './request-view.js?v=notebook26';

const localized=(fr,en)=>phrase(fr,en);
const refreshInterval=120000;
export function createNotificationCenter({client,storage,openRequests,openModeration}){
  let uid=null, moderator=false, generation=0, busy=false, state=emptyNotifications(), failure=false, capped=false;
  const bell=$('notificationButton'), badge=$('notificationBadge'), modal=$('notificationDialog');
  function active(version){return uid&&generation===version&&client.requestUser()?.uid===uid;}
  function header(){
    const count=unreadCount(state);
    bell.hidden=!uid;
    badge.hidden=!count;badge.textContent=count>99?'99+':String(count);
    bell.setAttribute('aria-label',localized('Notifications','Notifications')+(count?' ('+count+' '+localized('non lues','unread')+')':''));
    bell.title=localized('Notifications','Notifications');
  }
  function display(){
    header();
    if(!modal.open)return;
    const title=element('h2','',localized('Notifications','Notifications'));title.id='notificationTitle';
    const list=element('div','notification-list');
    const status=element('p','note',failure?localized('Actualisation indisponible. Réessaie plus tard.','Refresh unavailable. Try again later.'):busy?localized('Actualisation…','Refreshing…'):capped?localized('Historique limité aux 100 premières demandes de chaque catégorie.','History limited to the first 100 requests in each category.'):'');
    status.setAttribute('role','status');
    if(!state.events.length)list.append(element('p','note',localized('Aucune notification pour le moment.','No notifications yet.')));
    for(const event of state.events){
      if(event.audience==='moderator'&&!moderator)continue;
      const card=element('article','notification-card');card.dataset.unread=String(event.unread);
      const text=event.audience==='moderator'?localized('Nouvelle demande à modérer','New request to review'):requestStatusText({status:['pending','approved','rejected'].includes(event.state)?event.state:'sent',issueState:event.state});
      card.append(element('strong','',text));
      if(event.book&&books[event.book])card.append(element('span','note',books[event.book].album+' · '+books[event.book].year));
      card.append(element('small','note',new Date(event.at).toLocaleString(getLanguage())));
      list.append(card);
    }
    const actions=element('div','actions');
    const read=button(localized('Tout marquer comme lu','Mark all as read'),'',()=>{state=markNotificationsRead(state);saveNotifications(storage,uid,state);display();});
    read.disabled=!unreadCount(state);
    const refresh=button(localized('Actualiser','Refresh'),'',()=>refreshData());refresh.disabled=busy;
    actions.append(read,refresh,button(localized('Mes demandes','My requests'),'',()=>{modal.close();openRequests();}));
    if(moderator)actions.append(button(localized('Modérer','Review requests'),'primary',()=>{modal.close();openModeration();}));
    actions.append(button(localized('Fermer','Close'),'',()=>modal.close()));
    modal.replaceChildren(title,status,list,actions);
  }
  async function pages(loader){
    const rows=[];let cursor=null;
    for(let i=0;i<5;i++){
      const page=await loader(cursor);rows.push(...page.rows);cursor=page.next;
      if(!cursor)return {rows,capped:false};
    }
    return {rows,capped:!!cursor};
  }
  async function refreshData(){
    if(!uid||busy)return;
    const version=generation;busy=true;failure=false;display();
    try{
      const allowed=await client.isCatalogModerator();
      if(!active(version))return;
      moderator=allowed;
      if(!allowed)state={...state,events:state.events.filter(e=>e.audience!=='moderator')};
      const [reader,pending]=await Promise.all([pages(cursor=>client.catalogRequestHistory(cursor)),allowed?pages(cursor=>client.catalogModerationPage('pending',cursor)):Promise.resolve({rows:[],capped:false})]);
      if(!active(version))return;
      capped=reader.capped||pending.capped;
      state=observeNotifications(state,reader.rows,pending.rows);
      saveNotifications(storage,uid,state);
    }catch{if(active(version))failure=true;}
    finally{if(active(version)){busy=false;display();}}
  }
  function setUser(user){
    generation++;uid=user?.uid??null;moderator=false;busy=false;failure=false;capped=false;
    state=uid?readNotifications(storage,uid):emptyNotifications();
    // Moderator history is not displayed until the role was checked again.
    state={...state,events:state.events.filter(e=>e.audience!=='moderator')};
    if(modal.open)modal.close();header();
    if(uid){
      // Reload role-scoped cached data only after the current role is verified.
      const version=generation;
      client.isCatalogModerator().then(allowed=>{if(active(version)){moderator=allowed;if(allowed)state=readNotifications(storage,uid);refreshData();}}).catch(()=>refreshData());
    }
  }
  function open(){if(!uid)return;if(!modal.open)modal.showModal();display();refreshData();}
  bell.onclick=open;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshData();});
  window.addEventListener('online',refreshData);
  setInterval(()=>{if(!document.hidden&&navigator.onLine)refreshData();},refreshInterval);
  return {setUser,refresh:refreshData,refreshLanguage:display,open};
}
