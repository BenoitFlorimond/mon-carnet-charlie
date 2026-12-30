// Fixed synthetic payload: never a catalog correction.
export const TEST_REQUEST_TYPE='pipeline-test';
export function isTestRequest(request){
  return !!request && typeof request==='object' && !Array.isArray(request)
    && Object.keys(request).length===1 && request.type===TEST_REQUEST_TYPE;
}
export function newTestRequestId(uid,random=crypto){
  if(typeof uid!=='string'||!uid)throw new Error('not-signed-in');
  const bytes=random.getRandomValues(new Uint8Array(32));
  return uid+'_'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
