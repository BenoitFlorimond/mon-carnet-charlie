import { phrase, getLanguage } from './i18n.js?v=notebook25';
import { byId as $, button, element } from './dom.js?v=notebook11';
import { books } from './books.js?v=notebook28';
import { readNotifications, saveNotifications, observeNotifications, unreadCount, markNotificationsRead, markNotificationRead, dismissNotification, emptyNotifications } from './notification-model.js?v=notebook32';
import { requestStatusText } from './request-view.js?v=notebook32';

const localized=(fr,en)=>phrase(fr,en);
const refreshInterval=120000;
export function createNotificationCenter({client,storage,openRequests,openModeration}){
  let stopPushMessage;
  let uid=null, moderator=false, generation=0, busy=false, state=emptyNotifications(), failure=false, capped=false, pushAvailable=false, pushEnabled=false, pushBusy=false, pushError='';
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
    const previousScroll=modal.querySelector('.notification-list')?.scrollTop??0;
    const pushOpen=modal.querySelector('.notification-push')?.open??false;
    const top=element('div','notification-heading');
    const title=element('h2','',localized('Notifications','Notifications'));title.id='notificationTitle';
    const iconButton=(symbol,label,action)=>{const control=button(symbol,'notification-icon-button',action);control.setAttribute('aria-label',label);control.title=label;return control;};
    const refresh=iconButton('↻',localized('Actualiser','Refresh'),()=>refreshData());refresh.disabled=busy;
    top.append(title,refresh,iconButton('×',localized('Fermer','Close'),()=>modal.close()));
    const list=element('div','notification-list');
    const status=element('p','note',failure?localized('Actualisation indisponible. Réessaie plus tard.','Refresh unavailable. Try again later.'):busy?localized('Actualisation…','Refreshing…'):capped?localized('Historique limité aux 100 premières demandes de chaque catégorie.','History limited to the first 100 requests in each category.'):'');
    status.setAttribute('role','status');
    const visible=state.events.filter(event=>event.audience!=='moderator'||moderator);
    if(!visible.length)list.append(element('p','note',localized('Aucune notification pour le moment.','No notifications yet.')));
    function updateEvent(next){
      state=next;saveNotifications(storage,uid,state);display();
    }
    for(const event of visible){
      const card=element('article','notification-card');card.dataset.unread=String(event.unread);
      const text=event.audience==='moderator'?event.test?localized('Nouvelle demande de test à modérer','New test request to review'):localized('Nouvelle demande à modérer','New request to review'):requestStatusText({test:event.test,status:['pending','approved','rejected'].includes(event.state)?event.state:'sent',issueState:event.state});
      const main=button('','notification-main',()=>updateEvent(markNotificationRead(state,event.id)));
      main.setAttribute('aria-label',text+' — '+localized(event.unread?'Marquer comme lue':'Lue',event.unread?'Mark as read':'Read'));
      main.append(element('strong','',text));
      if(event.book&&books[event.book])main.append(element('span','note',books[event.book].album+' · '+books[event.book].year));
      if(typeof event.name==='string')main.append(element('span','note',event.name));
      main.append(element('small','note',new Date(event.at).toLocaleString(getLanguage())));
      const dismiss=iconButton('×',localized('Effacer cette notification','Dismiss this notification')+' — '+text,()=>updateEvent(dismissNotification(state,event.id)));
      card.append(main,dismiss);list.append(card);
    }
    const toolbar=element('div','notification-toolbar');
    const read=button(localized('Tout marquer comme lu','Mark all as read'),'',()=>updateEvent(markNotificationsRead(state)));
    read.disabled=!unreadCount(state);toolbar.append(read);
    const actions=element('div','actions notification-footer');
    actions.append(button(localized('Mes demandes','My requests'),'',()=>{modal.close();openRequests();}));
    if(moderator)actions.append(button(localized('Modérer','Review requests'),'primary',()=>{modal.close();openModeration();}));
    const pushArea=element('details','notification-push');pushArea.open=pushOpen;
    pushArea.hidden=!client.push;
    pushArea.append(element('summary','',localized('Notifications système','System notifications')+(pushEnabled?' ✓':'')));
    if(client.push){
      const note=element('p','note',pushError||(!pushAvailable?localized('Notifications système en cours de configuration.','System notifications are being configured.'):pushEnabled?localized('Notifications système activées sur cet appareil.','System notifications enabled on this device.'):localized('Reçois des alertes même lorsque le carnet est fermé.','Receive alerts even when the notebook is closed.')));
      pushArea.append(note);
      if(pushAvailable||pushEnabled){
        const toggle=button(pushEnabled?localized('Désactiver sur cet appareil','Disable on this device'):localized('Activer les notifications système','Enable system notifications'),'',async()=>{
          const version=generation;pushBusy=true;pushError='';
          try{
            if(pushEnabled)await client.push.disable();else await client.push.enable(getLanguage());
            if(active(version)){pushEnabled=await client.push.enabled();if(pushEnabled)attachPush(version);else{stopPushMessage?.();stopPushMessage=null;}}
          }catch(error){if(active(version))pushError=error.message==='push-device-limit'?localized('Cinq appareils sont déjà enregistrés.','Five devices are already registered.'):localized('Activation impossible. Vérifie les autorisations du navigateur et ton compte.','Could not enable. Check browser permissions and your account.');}
          finally{if(active(version)){pushBusy=false;display();}}
        });toggle.disabled=pushBusy;pushArea.append(toggle);
      }
    }
    status.hidden=!status.textContent;
    modal.replaceChildren(top,toolbar,status,list,pushArea,actions);
    list.scrollTop=previousScroll;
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
  function attachPush(version){
    stopPushMessage?.();stopPushMessage=null;
    client.push?.onMessage(()=>{refreshData();}).then(stop=>{if(active(version))stopPushMessage=stop;else stop();});
  }
  function setUser(user){
    stopPushMessage?.();stopPushMessage=null;
    generation++;uid=user?.uid??null;pushAvailable=false;pushEnabled=false;pushBusy=false;pushError='';moderator=false;busy=false;failure=false;capped=false;
    state=uid?readNotifications(storage,uid):emptyNotifications();
    // Moderator history is not displayed until the role was checked again.
    state={...state,events:state.events.filter(e=>e.audience!=='moderator')};
    if(modal.open)modal.close();header();
    if(!uid)client.push?.refresh(getLanguage()).catch(()=>{});
    if(uid){
      // Reload role-scoped cached data only after the current role is verified.
      const version=generation;
      if(client.push){
        Promise.all([client.push.available().catch(()=>false),client.push.enabled().catch(()=>false)]).then(([available,enabled])=>{
          if(active(version)){pushAvailable=available;pushEnabled=enabled;if(enabled)attachPush(version);display();}
        });
        client.push.refresh(getLanguage()).catch(()=>{});
      }
      client.isCatalogModerator().then(allowed=>{if(active(version)){moderator=allowed;if(allowed)state=readNotifications(storage,uid);refreshData();}}).catch(()=>refreshData());
    }
  }
  function open(){if(!uid)return;if(!modal.open)modal.showModal();display();refreshData();}
  bell.onclick=open;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshData();});
  window.addEventListener('online',refreshData);
  setInterval(()=>{if(!document.hidden&&navigator.onLine)refreshData();},refreshInterval);
  return {setUser,refresh:refreshData,refreshLanguage:()=>{display();if(uid)client.push?.refresh(getLanguage()).catch(()=>{});},open};
}
