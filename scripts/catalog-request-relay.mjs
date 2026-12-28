import { createHash } from 'node:crypto';
import { normalizeRequest, requestDetails, fingerprintInput } from '../src/request-model.js';
import { firebaseConfig } from '../src/firebase-config.js';

const MAX_NEW_PER_DAY=20;
const MAX_BATCH=10;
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
  let today=known.filter(i=>markerPattern.test(i.body??'') && i.created_at?.slice(0,10)===now.toISOString().slice(0,10)).length;
  const markers=new Map(known.map(i=>[markerPattern.exec(i.body??'')?.[1],i.number]).filter(([m,n])=>m&&Number.isInteger(n)));
  for(const entry of queue.slice(0,MAX_BATCH)){
    let issue;
    try{issue=issueFor(entry.request);}catch{await mark(entry,'rejected');processed++;continue;}
    const match=markers.get(issue.marker);
    if(match){await mark(entry,'sent',match);processed++;continue;}
    if(today>=MAX_NEW_PER_DAY) break;
    // Do not retry POST on ambiguous failures. A later run first lists
    // existing issues and looks for the stable marker before creating.
    const number=await createIssue(issue);
    if(!Number.isInteger(number)||number<=0)throw new Error('Missing issue number');
    markers.set(issue.marker,number);today++;created++;
    await mark(entry,'sent',number);processed++;
  }
  return {processed,created};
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
      const response=await json(gh,{method:'POST',headers:ghHeaders,body:JSON.stringify({title:issue.title,body:issue.body,labels:['enhancement']})});
      return response.number;
    },
    async mark(entry,status,number){
      const fields={status:{stringValue:status}};
      const mask=['status'];
      if(status==='sent'){fields.issueNumber={integerValue:String(number)};mask.push('issueNumber');}
      await json('https://firestore.googleapis.com/v1/'+database+'/documents:commit',{method:'POST',headers:dbHeaders,body:JSON.stringify({writes:[{
        update:{name:entry.name,fields},updateMask:{fieldPaths:mask},
        updateTransforms:[{fieldPath:'processedAt',setToServerValue:'REQUEST_TIME'}],
        currentDocument:{updateTime:entry.updateTime}
      }]})});
    }
  });
  await reportHealth('success',result.processed,result.created);
  } catch(error) {
    try { await reportHealth('error',result?.processed??0,result?.created??0); } catch { /* The stale heartbeat also signals failure. */ }
    throw error;
  }
  console.log('Catalog relay completed:',result.processed,'processed,',result.created,'new issues.');
}
if(process.argv[1] && new URL(import.meta.url).pathname===process.argv[1]){
  main().catch(()=>{console.error('Catalog relay failed; approved requests are retained for retry.');process.exitCode=1;});
}
