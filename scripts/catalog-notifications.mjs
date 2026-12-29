import { createHash } from 'node:crypto';
import { firebaseConfig } from '../src/firebase-config.js';
import { pushText, states } from '../src/push-model.js';
const project=firebaseConfig.projectId;
const database='projects/'+project+'/databases/(default)';
const base='https://firestore.googleapis.com/v1/'+database+'/documents';
const DAY=86400000;
async function json(url,options={}){
  const res=await fetch(url,{...options,signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw new Error('Remote request failed (HTTP '+res.status+')');
  return res.json();
}
const fields=doc=>Object.fromEntries(Object.entries(doc.fields??{}).map(([k,v])=>[k,v.stringValue??v.timestampValue??v.booleanValue]));
export function validDevice(device,now=Date.now()){
  return typeof device.token==='string'&&device.token.length>=20&&device.token.length<=4096&&
    /^[a-f0-9-]{36}$/.test(device.deviceId??'')&&['fr','en'].includes(device.language)&&
    Number.isFinite(Date.parse(device.updatedAt))&&Date.parse(device.updatedAt)>=now-30*DAY;
}
export function pushPayload(entry,device){
  if(!states.includes(entry.state)||!['reader','moderator'].includes(entry.audience))throw new Error('Invalid event');
  const event=createHash('sha256').update(entry.name+'|'+entry.eventAt).digest('hex');
  return {message:{token:device.token,data:{
    event,deviceId:device.deviceId,title:'Mon carnet Où est Charlie',
    body:pushText(entry.state,device.language)
  },webpush:{headers:{TTL:'86400',Urgency:'normal'}}}};
}
export async function deliverNotifications({entries,loadDevices,send,complete,now=Date.now()}){
  let delivered=0,sent=0,failed=0;
  for(const entry of entries.slice(0,20)){
    try{
      if(!states.includes(entry.state)||!['reader','moderator'].includes(entry.audience)||!Number.isFinite(Date.parse(entry.eventAt)))throw new Error('Invalid event');
      if(Date.parse(entry.eventAt)>=now-7*DAY){
        const devices=(await loadDevices(entry)).filter(d=>validDevice(d,now)).slice(0,5);
        for(const device of devices){await send(pushPayload(entry,device));sent++;}
      }
      await complete(entry);delivered++;
    }catch{failed++;}
  }
  return {delivered,sent,failed};
}
export function queueSummary(entries){
  if(!entries)return {queued:-1,queueCapped:false,oldestAt:null};
  const dates=entries.map(e=>Date.parse(e.eventAt)).filter(Number.isFinite);
  return {queued:entries.length,queueCapped:entries.length===20,oldestAt:dates.length?new Date(Math.min(...dates)).toISOString():null};
}
async function fcmAccessToken(){
  const {PUSH_WIF_PROVIDER:provider,PUSH_SERVICE_ACCOUNT:account,ACTIONS_ID_TOKEN_REQUEST_URL:url,ACTIONS_ID_TOKEN_REQUEST_TOKEN:token}=process.env;
  if(!provider||!account||!url||!token)throw new Error('Sender identity is not configured');
  if(!/^projects\/[0-9]+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(provider)||
    !/^[a-z0-9-]+@mon-carnet-charlie\.iam\.gserviceaccount\.com$/.test(account))throw new Error('Invalid sender configuration');
  const audience='//iam.googleapis.com/'+provider;
  const oidcUrl=new URL(url);oidcUrl.searchParams.set('audience','https://iam.googleapis.com/'+provider);
  const oidc=await json(oidcUrl,{headers:{Authorization:'Bearer '+token}});
  const exchange=await json('https://sts.googleapis.com/v1/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    audience,grantType:'urn:ietf:params:oauth:grant-type:token-exchange',
    requestedTokenType:'urn:ietf:params:oauth:token-type:access_token',
    scope:'https://www.googleapis.com/auth/cloud-platform',subjectTokenType:'urn:ietf:params:oauth:token-type:jwt',subjectToken:oidc.value
  })});
  const result=await json('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+encodeURIComponent(account)+':generateAccessToken',{
    method:'POST',headers:{Authorization:'Bearer '+exchange.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({scope:['https://www.googleapis.com/auth/firebase.messaging'],lifetime:'900s'})
  });
  if(typeof result.accessToken!=='string'||!result.accessToken)throw new Error('Invalid sender token response');
  return result.accessToken;
}
async function main(){
  const {RELAY_EMAIL,RELAY_PASSWORD,GITHUB_REPOSITORY,GITHUB_EVENT_NAME}=process.env;
  if(GITHUB_REPOSITORY!=='BenoitFlorimond/mon-carnet-charlie'||!RELAY_EMAIL||!RELAY_PASSWORD)throw new Error('Relay credentials missing');
  const auth=await json('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(firebaseConfig.apiKey),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:RELAY_EMAIL,password:RELAY_PASSWORD,returnSecureToken:true})
  });
  const headers={Authorization:'Bearer '+auth.idToken,'Content-Type':'application/json'};
  const config=fields(await json(base+'/catalogRequestConfig/relay',{headers}));
  if(config.enabled!==true||config.moderationEnabled!==true||config.uid!==auth.localId){console.log('Push delivery disabled.');return;}
  // Manual runs verify the sender before push is enabled without changing any queue.
  if(config.pushEnabled!==true){
    if(GITHUB_EVENT_NAME==='workflow_dispatch')await fcmAccessToken();
    console.log('Push delivery disabled.');return;
  }
  const loadQueue=async()=>{
    const rows=await json(base+':runQuery',{method:'POST',headers,body:JSON.stringify({structuredQuery:{
      from:[{collectionId:'catalogNotificationQueue'}],where:{fieldFilter:{field:{fieldPath:'pending'},op:'EQUAL',value:{booleanValue:true}}},limit:20
    }})});
    return rows.filter(r=>r.document).map(({document})=>({...fields(document),name:document.name,updateTime:document.updateTime}));
  };
  let result={delivered:0,sent:0,failed:0}, remaining=null, runResult='success';
  try {
    let token;
    if(GITHUB_EVENT_NAME==='workflow_dispatch'){
      token=await fcmAccessToken();
      console.log('FCM sender authentication verified.');
    }
    const entries=await loadQueue();
    if(entries.length){
      token??=await fcmAccessToken();
      let moderatorUid;
      result=await deliverNotifications({entries,
        async loadDevices(entry){
          if(entry.audience==='moderator'&&!moderatorUid)moderatorUid=fields(await json(base+'/catalogRequestAdmin/role',{headers})).uid;
          const uid=entry.audience==='moderator'?moderatorUid:entry.ownerUid;
          if(typeof uid!=='string'||!uid||uid.includes('/'))throw new Error('Invalid recipient');
          const docs=await json(base+'/catalogPushDevices/'+encodeURIComponent(uid)+':runQuery',{method:'POST',headers,body:JSON.stringify({structuredQuery:{from:[{collectionId:'slots'}],limit:5}})});
          return docs.filter(r=>r.document).map(({document})=>fields(document));
        },
        async send(payload){
          const response=await fetch('https://fcm.googleapis.com/v1/projects/'+project+'/messages:send',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
          if(response.ok)return;
          // The exact UNREGISTERED error is safe to skip; transient or permission errors retry.
          const error=await response.json().catch(()=>({}));
          if(error.error?.details?.some(d=>d.errorCode==='UNREGISTERED'))return;
          throw new Error('FCM delivery failed');
        },
        async complete(entry){
          await json('https://firestore.googleapis.com/v1/'+database+'/documents:commit',{method:'POST',headers,body:JSON.stringify({writes:[{
            update:{name:entry.name,fields:{pending:{booleanValue:false}}},updateMask:{fieldPaths:['pending']},
            updateTransforms:[{fieldPath:'deliveredAt',setToServerValue:'REQUEST_TIME'}],currentDocument:{updateTime:entry.updateTime}
          }]})});
        }
      });
      console.log('Notification delivery:',result.delivered,'events completed,',result.sent,'device attempts,',result.failed,'retained for retry.');
      if(result.failed)runResult='error';
    }
    remaining=await loadQueue();
  }catch{runResult='error';console.error('Push delivery failed; queued records retained.');}
  const summary=queueSummary(remaining);
  const number=integerValue=>({integerValue:String(integerValue)});
  const healthFields={result:{stringValue:runResult},delivered:number(result.delivered),sent:number(result.sent),
    failed:number(result.failed),queued:number(summary.queued),queueCapped:{booleanValue:summary.queueCapped},
    oldestAt:summary.oldestAt?{timestampValue:summary.oldestAt}:{nullValue:null}};
  const transforms=[{fieldPath:'lastRunAt',setToServerValue:'REQUEST_TIME'}];
  if(runResult==='success')transforms.push({fieldPath:'lastSuccessAt',setToServerValue:'REQUEST_TIME'});
  await json('https://firestore.googleapis.com/v1/'+database+'/documents:commit',{method:'POST',headers,body:JSON.stringify({writes:[{
    update:{name:database+'/documents/catalogRequestHealth/push',fields:healthFields},
    updateMask:{fieldPaths:Object.keys(healthFields)},updateTransforms:transforms
  }]})});
  if(runResult==='error')process.exitCode=1;
}

if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1])main().catch(()=>{console.error('Push delivery failed; queued records retained.');process.exitCode=1;});
