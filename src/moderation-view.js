import { isTestRequest } from './catalog-test.js?v=notebook32';
import { phrase, getLanguage } from './i18n.js?v=notebook25';
import { byId as $, button, element } from './dom.js?v=notebook11';
import { localizedRequestDetails, requestStatusText } from './request-view.js?v=notebook32';

const workflowUrl='https://github.com/BenoitFlorimond/mon-carnet-charlie/actions/workflows/catalog-requests.yml';
const pushWorkflowUrl='https://github.com/BenoitFlorimond/mon-carnet-charlie/actions/workflows/catalog-notifications.yml';
const issueBase='https://github.com/BenoitFlorimond/mon-carnet-charlie/issues/';
export const healthState=(health, now=Date.now())=> !health?'unknown':!health.enabled?'disabled':
  !Number.isFinite(health.lastRunAt)?'unknown':now-health.lastRunAt>30*60*1000?'stale':
  health.result==='success'?'healthy':'error';
const labels={pending:['À valider','Awaiting review'],approved:['À publier','Approved'],sent:['Publiées','Published'],rejected:['Refusées','Rejected']};
const tr=(pair)=>phrase(...pair);
const date=value=>Number.isFinite(value)?new Date(value).toLocaleString(getLanguage()):'—';
function externalLink(label,href){const link=element('a','btn',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';return link;}

export function showModeration(client, onChanged=()=>{}) {
  const modal=$('moderationDialog');
  if(modal.open) modal.close();
  const uid=client.requestUser()?.uid;
  if(!uid)return;
  const heading=element('h2','',phrase('Gestion des demandes','Catalog requests'));heading.id='moderationTitle';
  const health=element('section','moderation-health');
  const status=element('p','account-message');status.setAttribute('role','status');
  const feedback=element('div','moderation-feedback');feedback.setAttribute('role','status');
  const testPanel=element('details','moderation-test');testPanel.hidden=true;
  const testStatus=element('p','note');testStatus.setAttribute('role','status');
  const testButton=button(phrase('Créer une demande de test','Create a test request'),'primary',async()=>{
    testButton.disabled=true;testStatus.textContent=phrase('Envoi du test…','Submitting test…');
    try{
      await client.submitCatalogTest();onChanged();
      if(active()){filter.value='pending';await load();loadHealth();testStatus.textContent=phrase('Test créé. Retrouve-le dans les demandes de test à valider.','Test created. Find it under test requests awaiting review.');}
    }catch{if(active())testStatus.textContent=phrase('Test indisponible. Vérifie les droits et la connexion.','Test unavailable. Check permissions and connection.');}
    finally{if(active())testButton.disabled=false;}
  });
  testPanel.append(element('summary','',phrase('Mode test administrateur','Administrator test mode')),
    element('p','note',phrase('Crée une demande fictive, répétable sans attendre 30 min. Elle déclenche le circuit réel sans modifier de livre. Limite de publication : 10 tests par jour.','Create a synthetic request repeatedly without waiting 30 minutes. It exercises the real pipeline and changes no books. Publication limit: 10 tests per day.')),testButton,testStatus);
  const filter=element('select');filter.id='moderationFilter';
  for(const [key,pair] of Object.entries(labels)){const option=element('option','',tr(pair));option.value=key;filter.append(option);}
  const label=element('label','',phrase('Statut','Status'));label.htmlFor=filter.id;
  const list=element('div','moderation-list');
  const more=button(phrase('Page suivante','Next page'),'',()=>load(cursor));more.hidden=true;
  const first=button(phrase('Première page','First page'),'',()=>load());first.hidden=true;
  const refresh=button(phrase('Actualiser','Refresh'),'',()=>{load();loadHealth();});
  const close=button(phrase('Fermer','Close'),'',()=>modal.close());
  const controls=element('div','actions');controls.append(first,more,refresh,close);
  let cursor=null, sequence=0;
  const active=()=>modal.open&&client.requestUser()?.uid===uid;
  const healthWords={disabled:['Désactivé','Disabled'],unknown:['État inconnu','Unknown'],stale:['Retard : plus de 30 min','Late: over 30 min'],healthy:['Opérationnel','Healthy'],error:['Dernier passage en erreur','Last run failed']};
  function healthCard(title,value,url,push=false){
    const card=element('article','moderation-health-card');const state=healthState(value);card.dataset.state=state;
    card.append(element('h4','',title),element('strong','health-badge',tr(healthWords[state])),
      element('p','note',phrase('Dernier passage : ','Last run: ')+date(value?.lastRunAt)));
    if(value?.result==='success'||value?.result==='error'){
      if(push){
        card.append(element('p','note',phrase('Dernier succès : ','Last success: ')+date(value.lastSuccessAt)),
          element('p','note',phrase('File au dernier passage : ','Queue at last run: ')+(value.queued<0?'—':value.queued+(value.queueCapped?'+':''))),
          element('p','note',phrase('Plus ancienne observée : ','Oldest observed: ')+date(value.oldestAt)),
          element('p','note',phrase('Événements traités : ','Events processed: ')+value.delivered+' · '+phrase('En échec : ','Failed: ')+value.failed));
      }else card.append(element('p','note',phrase('Demandes traitées : ','Processed: ')+value.processed+' · '+phrase('Issues créées : ','Issues created: ')+value.created));
    }
    card.append(externalLink(phrase('Voir GitHub Actions','View GitHub Actions'),url));return card;
  }
  let healthSequence=0;
  async function loadHealth(){
    const version=++healthSequence;
    health.replaceChildren(element('h3','',phrase('État des services','Service status')),element('p','note',phrase('Actualisation…','Refreshing…')));
    if(!await client.isCatalogModerator()||!active()||version!==healthSequence)return;
    const queue=async status=>{
      let cursor=null, count=0, oldest=null;
      for(let page=0;page<5;page++){
        const result=await client.catalogModerationPage(status,cursor);
        count+=result.rows.length;
        for(const row of result.rows){const at=status==='approved'?row.changedAt:row.submittedAt;if(Number.isFinite(at))oldest=oldest===null?at:Math.min(oldest,at);}
        cursor=result.next;if(!cursor)break;
      }
      return {count,oldest,capped:!!cursor};
    };
    const results=await Promise.allSettled([client.catalogRelayHealth(),client.catalogPushHealth(),queue('pending'),queue('approved')]);
    if(!active()||version!==healthSequence)return;
    const values=results.map(result=>result.status==='fulfilled'?result.value:null);
    const grid=element('div','moderation-health-grid');
    grid.append(healthCard(phrase('Publication GitHub','GitHub publication'),values[0],workflowUrl),
      healthCard(phrase('Notifications push','Push notifications'),values[1],pushWorkflowUrl,true));
    const queues=element('div','moderation-queue-summary');
    for(const [index,title] of [[2,phrase('À modérer','Awaiting review')],[3,phrase('À publier','Awaiting publication')]]){
      const value=values[index];
      const tile=element('div','');tile.append(element('strong','',value?String(value.count)+(value.capped?'+':''):'—'),element('span','',title));
      if(value?.oldest)tile.append(element('small','note',phrase(value.capped?'Plus ancienne observée : ':'Depuis : ',value.capped?'Oldest observed: ':'Since: ')+date(value.oldest)));
      queues.append(tile);
    }
    health.replaceChildren(element('h3','',phrase('État des services','Service status')),queues,grid,
      element('p','note',phrase('Passages prévus toutes les 10 min. Un retard supérieur à 30 min est signalé, sans garantie de délai. Pour relancer, ouvre GitHub Actions → Run workflow (master).','Runs are scheduled every 10 minutes. Delays over 30 minutes are flagged, without a timing guarantee. To rerun, open GitHub Actions → Run workflow (master).')),
      button(phrase('Actualiser les services','Refresh services'),'',()=>loadHealth()));
  }
  async function load(after=null){
    const version=++sequence;cursor=null;more.hidden=true;first.hidden=true;list.replaceChildren();status.textContent=phrase('Chargement…','Loading…');
    try{
      if(!await client.isCatalogModerator())throw new Error('forbidden');
      const page=await client.catalogModerationPage(filter.value,after);
      if(!active()||version!==sequence)return;
      testPanel.hidden=false;status.textContent='';cursor=page.next;more.hidden=!cursor;first.hidden=!after;
      if(!page.rows.length)list.append(element('p','note',phrase('Aucune demande dans cette catégorie.','No requests in this category.')));
      const real=page.rows.filter(row=>!isTestRequest(row.request)),tests=page.rows.filter(row=>isTestRequest(row.request));
      for(const [rows,title] of [[real,phrase('Demandes réelles','Real requests')],[tests,phrase('Demandes de test','Test requests')]]){
        if(!rows.length)continue;
        list.append(element('h3','moderation-group-heading',title));
      for(const row of rows){
        const card=element('article','moderation-card');let valid=true;
        if(isTestRequest(row.request))card.dataset.test='true';
        card.append(element('p','note',date(row.submittedAt)));
        try{const fields=element('dl','request-preview');for(const [key,val] of localizedRequestDetails(row.request))fields.append(element('dt','',key),element('dd','',val));card.append(fields);}
        catch{valid=false;card.append(element('p','note',phrase('Demande invalide ou catalogue modifié.','Invalid request or changed catalog.')));}
        if(Number.isInteger(row.issueNumber)&&row.issueNumber>0)card.append(externalLink(phrase('Voir l’issue #','View issue #')+row.issueNumber,issueBase+row.issueNumber));
        if(row.status!=='pending')card.append(element('p','note',requestStatusText(row)));
        if(row.status==='pending'){
          const actions=element('div','actions');
          async function review(decision){
            for(const b of actions.querySelectorAll('button'))b.disabled=true;
            try{
              await client.reviewCatalogRequest(row.id,decision);
              onChanged();
              if(active()){
                filter.value=decision;await load();loadHealth();
                if(!active())return;
                feedback.replaceChildren(element('strong','',decision==='approved'?phrase('Demande validée !','Request approved!'):phrase('Demande refusée.','Request rejected.')));
                if(decision==='approved')feedback.append(element('p','note',phrase('Elle est dans la file À publier. GitHub créera l’issue au prochain passage du relais, ou tu peux le lancer manuellement.','It is in the approved queue. GitHub will create the issue on the next relay run, or you can run it manually.')),externalLink(phrase('Publier via GitHub Actions','Publish via GitHub Actions'),workflowUrl));
              }
            }
            catch{if(active()){status.textContent=phrase('Action impossible. Actualise les demandes.','Action unavailable. Refresh requests.');for(const b of actions.querySelectorAll('button'))b.disabled=false;}}
          }
          if(valid)actions.append(button(phrase('Valider pour GitHub','Approve for GitHub'),'primary',()=>review('approved')));
          actions.append(button(phrase('Refuser','Reject'),'danger',()=>review('rejected')));card.append(actions);
        }
        list.append(card);
      }
      }
    }catch{if(active()&&version===sequence){status.textContent=phrase('Accès ou service indisponible.','Access or service unavailable.');}}
  }
  filter.onchange=()=>load();
  modal.replaceChildren(heading,health,testPanel,feedback,label,filter,status,list,controls);modal.showModal();load();loadHealth();
}
