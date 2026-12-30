import { isTestRequest } from './catalog-test.js?v=notebook32';
import { books, bookIds } from './books.js?v=notebook28';
import { phrase, getLanguage } from './i18n.js?v=notebook25';
import { byId as $, button, element } from './dom.js?v=notebook11';
import { catalog, normalizeRequest, requestDetails } from './request-model.js?v=notebook28';
import { pageLabel, itemLabel } from './catalog-labels.js?v=notebook28';

const types = [
  ['book-title','Titre du livre incorrect','Incorrect book title'],
  ['spread-title','Titre de la double page incorrect','Incorrect spread title'],
  ['target-name','Nom d’un personnage ou objet incorrect','Incorrect character or object name'],
  ['target-add','Personnage ou objet manquant','Missing character or object'],
  ['target-remove','Personnage ou objet en trop','Extra character or object'],
  ['target-count','Quantité incorrecte','Incorrect quantity'],
  ['spread-add','Double page manquante','Missing spread'],
  ['spread-remove','Double page en trop','Extra spread'],
  ['edition-add','Livre ou édition manquante','Missing book or edition'],
];
const msg = (fr,en) => phrase(fr,en);
const labels = {
  Request:['Demande','Request'], Edition:['Édition','Edition'], ISBN:['ISBN','ISBN'], Title:['Titre','Title'],
  Region:['Pays','Region'], Year:['Année','Year'], 'Edition ID':['Référence','Edition ID'],
  Spread:['Double page','Spread'], 'Spread ID':['Référence de la page','Spread ID'],
  'Existing target':['Élément actuel','Existing target'], 'Target ID':['Référence de l’élément','Target ID'],
  'Existing quantity':['Quantité actuelle','Existing quantity'], 'Current title':['Titre actuel','Current title'],
  'Proposed name/title':['Nom ou titre proposé','Proposed name/title'], Category:['Catégorie','Category'],
  'Proposed quantity':['Quantité proposée','Proposed quantity'], 'Proposed position':['Position proposée','Proposed position'],
};
const displayValue = (key,value) => {
  if(key==='Request') {const type=types.find(t=>t[0]===value);return type?msg(type[1],type[2]):msg('Nouvelle édition','New edition');}
  if(key==='Category') return value==='character'?msg('Personnage','Character'):msg('Objet','Object');
  if(value==='Unknown') return msg('Inconnue','Unknown');
  return value;
};
export function localizedRequestDetails(request) {
  if(isTestRequest(request))return [[msg('Demande de test','Test request'),msg('Vérification du circuit de demandes — aucune modification du catalogue','Request pipeline check — no catalog change')]];
  return requestDetails(normalizeRequest(request)).filter(([key])=>!key.endsWith(' ID'))
    .map(([key,value])=>[msg(...labels[key]),String(displayValue(key,value))]);
}
export function requestDisplayState(row) {
  if(row.status!=='sent')return row.status;
  return ['planned','in-progress','resolved','closed-unresolved','closed-unconfirmed'].includes(row.issueState)?row.issueState:'planned';
}
export function groupRequestHistory(rows) {
  const groups={active:[],completed:[]};
  const terminal=new Set(['rejected','resolved','closed-unresolved','closed-unconfirmed']);
  const sorted=[...new Map(rows.map(row=>[row.id,row])).values()].sort((a,b)=>
    (b.submittedAt??0)-(a.submittedAt??0)||String(b.id).localeCompare(String(a.id)));
  for(const row of sorted){
    if(isTestRequest(row.request)){(groups.tests??=[]).push(row);continue;}
    groups[terminal.has(requestDisplayState(row))?'completed':'active'].push(row);
  }
  return groups;
}
export function requestStatusText(row) {
  if(isTestRequest(row.request)||row.test===true){
    const testLabels={pending:['Test en attente de validation.','Test awaiting review.'],approved:['Test validé, en attente de publication.','Test approved, awaiting publication.'],planned:['Test publié sur GitHub.','Test published on GitHub.'],'in-progress':['Test en cours.','Test in progress.'],resolved:['Test terminé !','Test completed!'],rejected:['Test refusé.','Test rejected.'],'closed-unresolved':['Test clôturé sans succès.','Test closed without success.'],'closed-unconfirmed':['Test clôturé.','Test closed.']};
    return msg(...(testLabels[requestDisplayState(row)]??testLabels.pending));
  }
  const labels={
    pending:['Demande reçue, en attente de validation.','Request received, awaiting review.'],
    approved:['Demande validée, en attente de publication.','Request approved, awaiting publication.'],
    rejected:['Demande non retenue.','Request rejected.'],
    planned:['Planifiée — issue créée sur GitHub.','Planned — GitHub issue created.'],
    'in-progress':['En cours de développement.','Development in progress.'],
    resolved:['Résolue — correction déployée !','Resolved — correction deployed!'],
    'closed-unresolved':['Issue fermée sans correction.','Issue closed without a fix.'],
    'closed-unconfirmed':['Issue fermée — déploiement non confirmé.','Issue closed — deployment not confirmed.']
  };
  return msg(...(labels[requestDisplayState(row)]??labels.pending));
}
function describe(error) {
  switch(error?.message) {
    case 'existing-isbn': return msg('Cet ISBN est déjà dans le catalogue.','This ISBN is already in the catalog.');
    case 'rate-limit': return msg('Attends 30 minutes entre deux demandes.','Wait 30 minutes between requests.');
    case 'not-verified': return msg('Vérifie ton adresse e-mail avant d’envoyer.','Verify your email address before sending.');
    case 'not-enabled': return msg('Les envois ne sont pas encore activés.','Submissions are not enabled yet.');
    case 'invalid-request': return msg('Vérifie les champs : nom court, ISBN valide et modification différente de la valeur actuelle.','Check the fields: short name, valid ISBN and a change different from the current value.');
    default: return msg('Envoi indisponible. Vérifie ta connexion et réessaie.','Submission unavailable. Check your connection and try again.');
  }
}
export function showRequest({ book, spread, newEdition=false, historyOnly=false, client, signIn, onChanged=()=>{} }) {
  const modal=$('requestDialog');
  if(modal.open) modal.close();
  const draft={type:newEdition?'edition-add':'',book:bookIds.includes(book)?book:'',spread:spread||''};
  let busy=false;
  const heading=element('h2','',historyOnly?msg('Mes demandes','My requests'):msg('Aide à améliorer le carnet','Help improve the notebook'));
  heading.id='requestTitle';
  const form=element('form','request-form');
  const status=element('p','account-message');
  status.setAttribute('role','status');
  const fieldArea=element('div','request-fields');
  const footer=element('div','actions');
  const receipt=element('div','request-latest');
  receipt.setAttribute('role','status');
  const history=element('details','request-history');
  history.append(element('summary','',msg('Mes demandes','My requests')));
  const historyList=element('div','request-history-list');
  const historyStatus=element('p','note');historyStatus.setAttribute('role','status');
  const historyActions=element('div','actions');
  const refreshHistory=button(msg('Actualiser','Refresh'),'',()=>loadHistory());
  const moreHistory=button(msg('Afficher plus','Show more'),'',()=>loadHistory(cursor));moreHistory.hidden=true;
  historyActions.append(refreshHistory,moreHistory);
  history.append(historyStatus,historyList,historyActions);
  let cursor=null,historySequence=0,historyRows=[];
  history.hidden=!client?.()?.requestUser();
  history.ontoggle=()=>{if(history.open)loadHistory();};

  const close=button(msg('Fermer','Close'),'',()=>modal.close());
  function controls(disabled) {busy=disabled; for(const node of modal.querySelectorAll('button,input,select')) node.disabled=disabled; }
  function select(key,label,options,change) {
    const control=element('select');
    control.id='request-'+key;
    control.required=true;
    const hint=element('option','',msg('Choisir…','Choose…'));hint.value='';control.append(hint);
    for(const [value,name] of options){const option=element('option','',name);option.value=value;control.append(option);}
    control.value=String(draft[key]??'');
    control.onchange=()=>{draft[key]=control.value;change?.();};
    const wrapper=element('div','request-field');
    const caption=element('label','',label);caption.htmlFor=control.id;wrapper.append(caption,control);fieldArea.append(wrapper);
  }
  function input(key,label,{type='text',maxLength=80,min=1,max=100,optional=false,placeholder=''}={}) {
    const control=element('input'); control.id='request-'+key;control.type=type;
    control.required=!optional;control.maxLength=maxLength;control.placeholder=placeholder;
    if(type==='number'){control.min=min;control.max=max;control.step=1;}
    control.value=draft[key]??'';control.oninput=()=>{draft[key]=control.value;};
    const wrapper=element('div','request-field');const caption=element('label','',label);caption.htmlFor=control.id;wrapper.append(caption,control);fieldArea.append(wrapper);
  }
  function payload(){
    const t=draft.type, result={type:t};
    if(t==='edition-add') return normalizeRequest({type:t,isbn:draft.isbn||'',name:draft.name||'',region:draft.region||'',year:Number(draft.year||0)});
    result.book=draft.book;
    if(t!=='book-title'&&t!=='spread-add') result.spread=draft.spread;
    if(['target-name','target-remove','target-count'].includes(t)) result.target=draft.target;
    if(['book-title','spread-title','target-name','target-add','spread-add'].includes(t)) result.name=draft.name||'';
    if(t==='target-add') result.category=draft.category;
    if(['target-add','target-count'].includes(t)) result.quantity=Number(draft.quantity);
    if(t==='spread-add') result.position=Number(draft.position);
    return normalizeRequest(result);
  }
  function showFields(){
    status.textContent='';fieldArea.replaceChildren();footer.replaceChildren();
    select('type',msg('Que souhaites-tu proposer ?','What would you like to suggest?'),types.map(([v,fr,en])=>[v,msg(fr,en)]),()=>{
      for(const key of ['target','name','category','quantity','position','isbn','region','year']) delete draft[key];showFields();
    });
    const t=draft.type;
    if(t==='edition-add'){
      input('isbn',msg('ISBN (au dos du livre)','ISBN (back of the book)'),{maxLength:22,placeholder:'978…'});
      input('name',msg('Titre du livre','Book title'));
      select('region',msg('Pays / édition','Country / edition'),[['FR','🇫🇷 France'],['GB','🇬🇧 UK'],['US','🇺🇸 USA'],['other',msg('Autre','Other')]]);
      input('year',msg('Année (facultative)','Year (optional)'),{type:'number',min:1900,max:2100,optional:true});
    }else if(t){
      select('book',msg('Édition du livre','Book edition'),bookIds.map(id=>[id,books[id].album+' · '+books[id].year+' · '+books[id].isbn]),()=>{draft.spread='';draft.target='';showFields();});
      const pages=catalog[draft.book]?.pages;
      if(pages){
        if(t==='spread-add') input('position',msg('Position de la double page','Spread position'),{type:'number',max:pages.length+1});
        else if(t!=='book-title'){
          select('spread',msg('Double page','Spread'),pages.map((p,i)=>[p.id,(i+1)+' · '+pageLabel(draft.book,p)]),()=>{draft.target='';showFields();});
          const page=pages.find(p=>p.id===draft.spread);
          if(page&&['target-name','target-remove','target-count'].includes(t))
            select('target',msg('Personnage ou objet du catalogue','Catalog character or object'),page.items.map(i=>[i.id,itemLabel(draft.book,page,i)+' ('+i.goal+')']),showFields);
          if(t==='target-add') select('category',msg('Catégorie','Category'),[['character',msg('Personnage','Character')],['object',msg('Objet','Object')]]);
        }
        if(['book-title','spread-title','target-name','target-add','spread-add'].includes(t)) input('name',msg('Nom ou titre correct (80 caractères max.)','Correct name or title (80 characters max.)'));
        if(['target-add','target-count'].includes(t)) input('quantity',msg('Quantité correcte','Correct quantity'),{type:'number'});
      }
    }
    const next=button(msg('Vérifier la demande','Review request'),'primary',()=>{
      if(!form.reportValidity()) return;
      try{preview(payload());}catch(e){status.textContent=describe(e);}
    });
    next.disabled=!t;footer.append(next,close);
  }
  function preview(request){
    fieldArea.replaceChildren();footer.replaceChildren();status.textContent='';
    fieldArea.append(element('h3','',msg('Vérifie ta demande','Review your request')));
    const dl=element('dl','request-preview');
    for(const [key,val] of localizedRequestDetails(request)){
      dl.append(element('dt','',key),element('dd','',val));
    }
    fieldArea.append(dl,element('p','note',msg('Ces informations seront publiques sur GitHub. N’indique aucune donnée personnelle ni emplacement de recherche.','These details will be public on GitHub. Do not include personal data or search locations.')));
    const submitted=async()=>{
      if(busy)return;
      if(!navigator.onLine){status.textContent=msg('Connecte-toi à Internet pour envoyer.','Connect to the internet to submit.');return;}
      if(!client?.()?.requestUser()){modal.close();signIn();return;}
      controls(true);
      try{
        const result=await client().submitCatalogRequest(request);
        renderStatus(receipt,result);
        onChanged();
        if(history.open)loadHistory();
        footer.replaceChildren(close);close.disabled=false;
      }catch(e){status.textContent=describe(e);
        if(e.message==='not-verified'){
          const verify=button(msg('Envoyer un e-mail de vérification','Send verification email'),'',async()=>{
            verify.disabled=true;
            try{await client().verifyRequestEmail();status.textContent=msg('E-mail envoyé. Vérifie ta boîte puis réessaie.','Email sent. Check your inbox and retry.');}
            catch(err){status.textContent=describe(err);} finally{verify.disabled=false;}
          });
          if(!footer.querySelector('.verify-request')){verify.classList.add('verify-request');footer.append(verify);}
        }
      }finally{controls(false);}
    };
    footer.append(button(msg('Modifier','Edit'),'',showFields),button(client?.()?.requestUser()?msg('Confirmer et envoyer','Confirm and send'):msg('Se connecter pour envoyer','Sign in to submit'),'primary',submitted),close);
  }
  function renderStatus(container,result){
    if(!result)return;
    const text=requestStatusText(result);
    container.replaceChildren(element('strong','',text));
    if(Number.isInteger(result.issueNumber)&&result.issueNumber>0){
      const link=element('a','',msg('Voir l’issue #','View issue #')+result.issueNumber);
      link.href='https://github.com/BenoitFlorimond/mon-carnet-charlie/issues/'+result.issueNumber;link.target='_blank';link.rel='noopener noreferrer';container.append(link);
    }
  }
  async function loadHistory(after=null){
    const session=client?.(),uid=session?.requestUser()?.uid,version=++historySequence;
    if(!uid)return;
    const active=()=>modal.open&&session.requestUser()?.uid===uid&&version===historySequence;
    historyStatus.textContent=msg('Chargement…','Loading…');refreshHistory.disabled=true;moreHistory.disabled=true;
    try{
      const page=await session.catalogRequestHistory(after);
      if(!active())return;
      if(!after)historyRows=[];
      historyRows.push(...page.rows);
      historyList.replaceChildren();
      cursor=page.next;moreHistory.hidden=!cursor;
      historyStatus.textContent=cursor?msg('Les demandes les plus récentes sont affichées. Affiche la suite pour voir les plus anciennes.','Newest requests are shown. Show more to see older requests.'):'';
      const groups=groupRequestHistory(historyRows);
      for(const [key,rows] of Object.entries(groups)){
        const section=element('section','request-history-section');section.dataset.group=key;
        const title=key==='tests'?msg('Demandes de test','Test requests'):key==='active'?msg('Demandes en cours','Active requests'):msg('Demandes terminées','Completed requests');
        section.append(element('h3','',title+' · '+rows.length+(cursor?'+':'')));
        if(!rows.length)section.append(element('p','note',cursor?msg('Aucune parmi les demandes chargées.','None among the loaded requests.'):msg('Aucune demande dans cette section.','No requests in this section.')));
        for(const row of rows){
        const card=element('article','request-history-card');
        if(Number.isFinite(row.submittedAt))card.append(element('p','note',new Date(row.submittedAt).toLocaleString(getLanguage())));
        const state=element('div','request-history-state');state.dataset.state=requestDisplayState(row);renderStatus(state,row);card.append(state);
        try{
          const fields=element('dl','request-preview');
          for(const [key,value] of localizedRequestDetails(row.request))fields.append(element('dt','',key),element('dd','',value));
          card.append(fields);
        }catch{card.append(element('p','note',msg('Détails non disponibles pour cette ancienne demande.','Details unavailable for this older request.')));}
        section.append(card);
        }
        historyList.append(section);
      }
    }catch{if(active())historyStatus.textContent=msg('Historique indisponible. Réessaie.','History unavailable. Try again.');}
    finally{if(active()){refreshHistory.disabled=false;moreHistory.disabled=false;}}
  }
  form.onsubmit=e=>e.preventDefault();
  form.append(fieldArea,status,footer);
  modal.replaceChildren(heading,element('p','note',msg('Choisis une correction précise d’après ton exemplaire. Tes trouvailles ne changeront pas. L’envoi nécessite un compte vérifié et un service de demandes actif.','Choose a specific correction based on your copy. Your finds will not change. Sending requires a verified account and an active request service.')),receipt,history,form);
  showFields();modal.showModal();
  if(historyOnly){history.querySelector('summary').hidden=true;history.open=true;form.hidden=true;receipt.hidden=true;modal.querySelector('p.note').hidden=true;modal.append(close);}
}
