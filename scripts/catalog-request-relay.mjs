import { isTestRequest } from '../src/catalog-test.js';
import { eventId } from '../src/push-model.js';
import { createHash } from 'node:crypto';
import { normalizeRequest, requestDetails, fingerprintInput } from '../src/request-model.js';
import { firebaseConfig } from '../src/firebase-config.js';

const MAX_NEW_PER_DAY=20;
const MAX_BATCH=10;
const MAX_TESTS_PER_DAY=10;
const testMarker='<!-- catalog-pipeline-test -->';
const markerPattern=/<!-- catalog-request:([a-f0-9]{64}) -->/;
export function issueFor(raw) {
  const request=normalizeRequest(raw);
  const marker=createHash('sha256').update(fingerprintInput(request)).digest('hex');
  // Encode names as literal Markdown text. The strict shared validator rejects
  // links, mentions, braces, tags, control characters, and arbitrary prose.
  const safe=value=>String(value).replace(/[\\`*_{}\[\]<>#!|]/g,'\\$&');
  const body=requestDetails(request).map(([key,value])=>'- **'+key+':** '+safe(value)).join('\n');
  const title='Catalog request: '+(request.type==='edition-add'?'new edition '+request.isbn:request.type+' · '+request.book);
  return { marker,title,body:body+'\n\nSubmitted through the guided catalog form. Maintainer verification required.\n\n<!-- catalog-request:'+marker+' -->' };
}
// A test has one stable marker per request record; retries deduplicate, new tests do not.
export function testIssueFor(entry){
  if(!isTestRequest(entry.request)||typeof entry.name!=='string'||!/^.+_[a-f0-9]{64}$/.test(entry.name.split('/').at(-1)))throw new Error('Invalid test record');
  const marker=createHash('sha256').update('pipeline-test:'+entry.name).digest('hex');
  return {marker,title:'[TEST] Catalog request pipeline',test:true,
    body:'**TEST ONLY — do not implement a catalog change.**\n\nSynthetic moderator request to verify moderation, GitHub publication and notifications. Close as completed to finish the test.\n\n'+testMarker+'\n\n<!-- catalog-request:'+marker+' -->'};
}
function decode(v){
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields??{}).map(([k,val])=>[k,decode(val)]));
  if ('timestampValue' in v) return v.timestampValue;
  throw new Error('Unsupported request field');
}
async function json(url, options={}){
  const res=await fetch(url,{...options,signal:AbortSignal.timeout(20000)});
  if(!res.ok) throw new Error('Remote request failed (HTTP '+res.status+')');
  return res.json();
}
export async function processBatch({loadQueue,loadIssues,mark,createIssue,now=new Date()}){
  const queue=(await loadQueue()).filter(entry=>entry.status==='approved');
  if(!queue.length)return {processed:0,created:0};
  const known=await loadIssues();
  let created=0,processed=0;
  const createdToday=known.filter(i=>markerPattern.test(i.body??'') && i.created_at?.slice(0,10)===now.toISOString().slice(0,10));
  let today=createdToday.filter(i=>!i.body.includes(testMarker)).length,testToday=createdToday.filter(i=>i.body.includes(testMarker)).length;
  const markers=new Map(known.map(i=>[markerPattern.exec(i.body??'')?.[1],i.number]).filter(([m,n])=>m&&Number.isInteger(n)));
  for(const entry of queue.slice(0,MAX_BATCH).sort((a,b)=>Number(isTestRequest(a.request))-Number(isTestRequest(b.request)))){
    let issue;
    try{issue=isTestRequest(entry.request)?testIssueFor(entry):issueFor(entry.request);}catch{await mark(entry,'rejected');processed++;continue;}
    const match=markers.get(issue.marker);
    if(match){await mark(entry,'sent',match);processed++;continue;}
    if(issue.test?testToday>=MAX_TESTS_PER_DAY:today>=MAX_NEW_PER_DAY) continue;
    // Do not retry POST on ambiguous failures. A later run first lists
    // existing issues and looks for the stable marker before creating.
    const number=await createIssue(issue);
    if(!Number.isInteger(number)||number<=0)throw new Error('Missing issue number');
    markers.set(issue.marker,number);if(issue.test)testToday++;else today++;created++;
    await mark(entry,'sent',number);processed++;
  }
  return {processed,created};
}

// A generic closure is not evidence that a catalog correction reached production.
export function issueLifecycle(issue) {
  if(!issue || issue.pull_request || issue.user?.login!=='github-actions[bot]' || !markerPattern.test(issue.body??'')) return null;
  const labels=new Set((issue.labels??[]).map(label=>typeof label==='string'?label:label.name));
  if(issue.state==='closed'){
    if(issue.state_reason==='completed' && (issue.body.includes(testMarker)||labels.has('catalog: deployed')))return 'resolved';
    return issue.state_reason==='not_planned' || issue.state_reason==='duplicate'?'closed-unresolved':'closed-unconfirmed';
  }
  if(issue.state!=='open')return null;
  return labels.has('catalog: in progress') || (issue.assignees??[]).length>0?'in-progress':'planned';
}
export async function syncPublished({loadPage,loadIssue,markState,issueNumber=null,maxPages=100}){
  let cursor=null,updated=0,scanned=0;
  const issues=new Map();
  for(let page=0;page<maxPages;page++){
    const rows=await loadPage(cursor,issueNumber);
    if(!rows.length)return {updated,scanned};
    for(const entry of rows){
      scanned++;
      if(entry.status!=='sent'||!Number.isInteger(entry.issueNumber)||entry.issueNumber<=0|| (issueNumber!==null&&entry.issueNumber!==issueNumber))continue;
      if(!issues.has(entry.issueNumber))issues.set(entry.issueNumber,issueLifecycle(await loadIssue(entry.issueNumber)));
      const state=issues.get(entry.issueNumber);
      if(state&&entry.issueState!==state){await markState(entry,state);updated++;}
    }
    cursor=rows.at(-1).name;
    if(rows.length<20)return {updated,scanned};
  }
  throw new Error('Lifecycle reconciliation page limit reached; reconcile individual issues');
}

async function main(){
  const {RELAY_EMAIL,RELAY_PASSWORD,GITHUB_TOKEN,GITHUB_REPOSITORY}=process.env;
  if(!RELAY_EMAIL||!RELAY_PASSWORD||!GITHUB_TOKEN){
    throw new Error('Relay credentials missing');
  }
  if(GITHUB_REPOSITORY!=='BenoitFlorimond/mon-carnet-charlie')throw new Error('Unexpected repository');
  const auth=await json('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(firebaseConfig.apiKey),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:RELAY_EMAIL,password:RELAY_PASSWORD,returnSecureToken:true})
  });
  const base='https://firestore.googleapis.com/v1/projects/'+firebaseConfig.projectId+'/databases/(default)/documents';
  const database='projects/'+firebaseConfig.projectId+'/databases/(default)';
  const dbHeaders={'Authorization':'Bearer '+auth.idToken,'Content-Type':'application/json'};
  const ghHeaders={'Authorization':'Bearer '+GITHUB_TOKEN,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'};
  const gh='https://api.github.com/repos/'+GITHUB_REPOSITORY+'/issues';
  const config=await json(base+'/catalogRequestConfig/relay',{headers:dbHeaders});
  if(config.fields?.enabled?.booleanValue!==true || config.fields?.uid?.stringValue!==auth.localId) {
    console.log('Relay disabled or UID mismatch.');return;
  }
  if(config.fields?.moderationEnabled?.booleanValue!==true) {
    throw new Error('Moderation not configured; delivery paused');
  }
  async function reportHealth(result, processed=0, created=0) {
    await json('https://firestore.googleapis.com/v1/'+database+'/documents:commit',{method:'POST',headers:dbHeaders,body:JSON.stringify({writes:[{
      update:{name:database+'/documents/catalogRequestHealth/relay',fields:{result:{stringValue:result},processed:{integerValue:String(processed)},created:{integerValue:String(created)}}},
      updateTransforms:[{fieldPath:'lastRunAt',setToServerValue:'REQUEST_TIME'}]
    }]})});
  }
  const commitUrl='https://firestore.googleapis.com/v1/'+database+'/documents:commit';
  function notificationWrites(entry,state){
    if(config.fields?.pushEnabled?.booleanValue!==true)return [];
    const id=entry.name.split('/').at(-1),ownerUid=id.slice(0,-65);
    const fields=Object.fromEntries(Object.entries({requestId:id,ownerUid,audience:'reader',state}).map(([key,value])=>[key,{stringValue:value}]));
    fields.pending={booleanValue:true};
    return [{update:{name:database+'/documents/catalogNotificationQueue/'+eventId(id,state),fields},updateTransforms:[{fieldPath:'eventAt',setToServerValue:'REQUEST_TIME'}]}];
  }
  async function synchronizeLifecycle(issueNumber=null){
    const summary=await syncPublished({
      issueNumber,
      async loadPage(cursor,number){
        const filter=(fieldPath,value)=>({fieldFilter:{field:{fieldPath},op:'EQUAL',value}});
        const sent=filter('status',{stringValue:'sent'});
        const query={from:[{collectionId:'catalogRequests'}],
          select:{fields:['status','issueNumber','issueState'].map(fieldPath=>({fieldPath}))},
          where:number===null?sent:{compositeFilter:{op:'AND',filters:[sent,filter('issueNumber',{integerValue:String(number)})]}},
          orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:20};
        if(cursor)query.startAt={values:[{referenceValue:cursor}],before:false};
        const rows=await json(base+':runQuery',{method:'POST',headers:dbHeaders,body:JSON.stringify({structuredQuery:query})});
        return rows.filter(r=>r.document).map(({document})=>({name:document.name,updateTime:document.updateTime,
          status:document.fields.status?.stringValue,issueNumber:Number(document.fields.issueNumber?.integerValue),
          issueState:document.fields.issueState?.stringValue}));
      },
      async loadIssue(number){
        return json(gh+'/'+number,{headers:ghHeaders});
      },
      async markState(entry,state){
        await json(commitUrl,{method:'POST',headers:dbHeaders,body:JSON.stringify({writes:[{
          update:{name:entry.name,fields:{issueState:{stringValue:state}}},
          updateMask:{fieldPaths:['issueState']},
          updateTransforms:[{fieldPath:'issueStateUpdatedAt',setToServerValue:'REQUEST_TIME'}],
          currentDocument:{updateTime:entry.updateTime}
        },...((entry.issueState??'planned')!==state?notificationWrites(entry,state):[])]})});
      }
    });
    console.log('Catalog lifecycle synchronized:',summary.scanned,'scanned,',summary.updated,'updated.');
  }
  if(process.env.GITHUB_EVENT_NAME==='issues'){
    const number=Number(process.env.ISSUE_NUMBER);
    if(!Number.isSafeInteger(number)||number<=0)throw new Error('Invalid issue event number');
    await synchronizeLifecycle(number);
    return;
  }
  const publishedNumbers=new Set();
  let result;
  try { result=await processBatch({
    async loadQueue(){
      const rows=await json(base+':runQuery',{method:'POST',headers:dbHeaders,body:JSON.stringify({structuredQuery:{
        from:[{collectionId:'catalogRequests'}],where:{fieldFilter:{field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:'approved'}}},limit:MAX_BATCH
      }})});
      return rows.filter(r=>r.document).map(({document})=>{
        let request;
        try{request=decode(document.fields.request);}catch{request=null;}
        return {name:document.name,updateTime:document.updateTime,status:decode(document.fields.status),request};
      });
    },
    async loadIssues(){
      const all=[];
      // Read all labeled requests including closed issues before any POST.
      // Fail closed rather than risk duplicates if this bound is exceeded.
      for(let page=1;page<=100;page++){
        const rows=await json(gh+'?state=all&labels=enhancement&per_page=100&page='+page,{headers:ghHeaders});
        all.push(...rows.filter(i=>!i.pull_request && i.user?.login==='github-actions[bot]'));
        if(rows.length<100)return all;
      }
      throw new Error('Issue history limit reached');
    },
    async createIssue(issue){
      if(issue.test){
        const labelUrl='https://api.github.com/repos/'+GITHUB_REPOSITORY+'/labels/test';
        const label=await fetch(labelUrl,{headers:ghHeaders,signal:AbortSignal.timeout(20000)});
        if(label.status===404)await json('https://api.github.com/repos/'+GITHUB_REPOSITORY+'/labels',{method:'POST',headers:ghHeaders,body:JSON.stringify({name:'test',color:'BFD4F2',description:'Synthetic pipeline test; no catalog change'})});
        else if(!label.ok)throw new Error('Cannot verify test label');
      }
      const response=await json(gh,{method:'POST',headers:ghHeaders,body:JSON.stringify({title:issue.title,body:issue.body,labels:issue.test?['enhancement','test']:['enhancement']})});
      return response.number;
    },
    async mark(entry,status,number){
      const fields={status:{stringValue:status}};
      const mask=['status'];
      if(status==='sent'){fields.issueNumber={integerValue:String(number)};mask.push('issueNumber');publishedNumbers.add(number);}
      await json('https://firestore.googleapis.com/v1/'+database+'/documents:commit',{method:'POST',headers:dbHeaders,body:JSON.stringify({writes:[{
        update:{name:entry.name,fields},updateMask:{fieldPaths:mask},
        updateTransforms:[{fieldPath:'processedAt',setToServerValue:'REQUEST_TIME'}],
        currentDocument:{updateTime:entry.updateTime}
      },...notificationWrites(entry,status==='sent'?'planned':'rejected')]})});
    }
  });
  // Report success only when the scheduled publication and its reconciliation finish.
  if(process.env.GITHUB_EVENT_NAME==='workflow_dispatch'||process.env.RECONCILE_LIFECYCLE==='true')await synchronizeLifecycle();
  else for(const number of publishedNumbers)await synchronizeLifecycle(number);
  await reportHealth('success',result.processed,result.created);
  } catch(error) {
    try { await reportHealth('error',result?.processed??0,result?.created??0); } catch { /* The stale heartbeat also signals failure. */ }
    throw error;
  }
  console.log('Catalog relay completed:',result.processed,'processed,',result.created,'new issues.');

}
if(process.argv[1] && new URL(import.meta.url).pathname===process.argv[1]){
  main().catch(()=>{console.error('Catalog relay or lifecycle synchronization failed; records are retained for retry.');process.exitCode=1;});
}
