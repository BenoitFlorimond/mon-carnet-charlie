import { phrase, getLanguage } from './i18n.js?v=notebook11';
import { byId as $, button, element } from './dom.js?v=notebook11';
import { localizedRequestDetails } from './request-view.js?v=4';

const workflowUrl='https://github.com/BenoitFlorimond/mon-carnet-charlie/actions/workflows/catalog-requests.yml';
const issueBase='https://github.com/BenoitFlorimond/mon-carnet-charlie/issues/';
export const healthState=(health, now=Date.now())=> !health?.enabled?'disabled':
  !Number.isFinite(health.lastRunAt)||now-health.lastRunAt>30*60*1000?'stale':
  health.result==='success'?'healthy':'error';
const labels={pending:['À valider','Awaiting review'],approved:['À publier','Approved'],sent:['Publiées','Published'],rejected:['Refusées','Rejected']};
const tr=(pair)=>phrase(...pair);
const date=value=>Number.isFinite(value)?new Date(value).toLocaleString(getLanguage()):'—';
function externalLink(label,href){const link=element('a','btn',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';return link;}

export function showModeration(client) {
  const modal=$('moderationDialog');
  if(modal.open) modal.close();
  const uid=client.requestUser()?.uid;
  if(!uid)return;
  const heading=element('h2','',phrase('Gestion des demandes','Catalog requests'));heading.id='moderationTitle';
  const health=element('section','moderation-health');
  const status=element('p','account-message');status.setAttribute('role','status');
  const feedback=element('div','moderation-feedback');feedback.setAttribute('role','status');
  const filter=element('select');filter.id='moderationFilter';
  for(const [key,pair] of Object.entries(labels)){const option=element('option','',tr(pair));option.value=key;filter.append(option);}
  const label=element('label','',phrase('Statut','Status'));label.htmlFor=filter.id;
  const list=element('div','moderation-list');
  const more=button(phrase('Page suivante','Next page'),'',()=>load(cursor));more.hidden=true;
  const first=button(phrase('Première page','First page'),'',()=>load());first.hidden=true;
  const refresh=button(phrase('Actualiser','Refresh'),'',()=>load());
  const close=button(phrase('Fermer','Close'),'',()=>modal.close());
  const controls=element('div','actions');controls.append(first,more,refresh,close);
  let cursor=null, sequence=0;
  const active=()=>modal.open&&client.requestUser()?.uid===uid;
  function displayHealth(value){
    const state=healthState(value);
    const words={disabled:['Relais désactivé','Relay disabled'],stale:['Aucun passage récent du relais','No recent relay run'],healthy:['Relais opérationnel','Relay healthy'],error:['Dernier passage en erreur','Last relay run failed']};
    health.replaceChildren(element('strong','',tr(words[state])),element('p','note',phrase('Dernier passage : ','Last run: ')+date(value.lastRunAt)));
    if(state==='healthy') health.append(element('p','note',phrase('Demandes traitées : ','Processed: ')+value.processed+' · '+phrase('Issues créées : ','Issues created: ')+value.created));
    health.append(element('p','note',phrase('La publication est différée. Pour traiter immédiatement : ouvre GitHub Actions, puis Run workflow sur master.','Publication is asynchronous. To process now: open GitHub Actions, then Run workflow on master.')),externalLink(phrase('Ouvrir GitHub Actions','Open GitHub Actions'),workflowUrl));
    health.dataset.state=state;
  }
  async function load(after=null){
    const version=++sequence;cursor=null;more.hidden=true;first.hidden=true;list.replaceChildren();status.textContent=phrase('Chargement…','Loading…');
    try{
      if(!await client.isCatalogModerator())throw new Error('forbidden');
      const [page,relay]=await Promise.all([client.catalogModerationPage(filter.value,after),client.catalogRelayHealth()]);
      if(!active()||version!==sequence)return;
      displayHealth(relay);status.textContent='';cursor=page.next;more.hidden=!cursor;first.hidden=!after;
      if(!page.rows.length)list.append(element('p','note',phrase('Aucune demande dans cette catégorie.','No requests in this category.')));
      for(const row of page.rows){
        const card=element('article','moderation-card');let valid=true;
        card.append(element('p','note',date(row.submittedAt)));
        try{const fields=element('dl','request-preview');for(const [key,val] of localizedRequestDetails(row.request))fields.append(element('dt','',key),element('dd','',val));card.append(fields);}
        catch{valid=false;card.append(element('p','note',phrase('Demande invalide ou catalogue modifié.','Invalid request or changed catalog.')));}
        if(Number.isInteger(row.issueNumber)&&row.issueNumber>0)card.append(externalLink(phrase('Voir l’issue #','View issue #')+row.issueNumber,issueBase+row.issueNumber));
        if(row.status==='approved')card.append(element('p','note',phrase('Validée — en attente de publication sur GitHub.','Approved — awaiting publication on GitHub.')));
        if(row.status==='pending'){
          const actions=element('div','actions');
          async function review(decision){
            for(const b of actions.querySelectorAll('button'))b.disabled=true;
            try{
              await client.reviewCatalogRequest(row.id,decision);
              if(active()){
                filter.value=decision;await load();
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
    }catch{if(active()&&version===sequence){health.replaceChildren();status.textContent=phrase('Accès ou service indisponible.','Access or service unavailable.');}}
  }
  filter.onchange=()=>load();
  modal.replaceChildren(heading,health,feedback,label,filter,status,list,controls);modal.showModal();load();
}
