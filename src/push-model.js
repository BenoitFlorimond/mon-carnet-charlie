export const PUSH_CACHE='charlie-push-preferences-v1';
export const PUSH_BINDING='push-binding';
export const states=['pending','approved','rejected','planned','in-progress','resolved','closed-unresolved','closed-unconfirmed'];
export function eventId(requestId,state){
  if(typeof requestId!=='string'||!/^.+_[a-f0-9]{64}$/.test(requestId)||!states.includes(state))throw new Error('invalid-notification');
  return requestId+'_'+state;
}
export function pushText(state,locale){
  const en=locale==='en';
  const messages={
    pending:['Nouvelle demande à modérer','New request to review'],
    approved:['Ta demande a été acceptée','Your request was accepted'],
    rejected:['Ta demande n’a pas été retenue','Your request was not accepted'],
    planned:['Ta demande est planifiée','Your request is planned'],
    'in-progress':['Ta demande est en cours de traitement','Your request is being implemented'],
    resolved:['Ta demande est résolue !','Your request is resolved!'],
    'closed-unresolved':['Ta demande a été clôturée sans correction','Your request was closed without a fix'],
    'closed-unconfirmed':['Ta demande a été clôturée','Your request was closed'],
  };
  return messages[state]?.[en?1:0]??(en?'Request update':'Mise à jour d’une demande');
}
export function validBinding(binding){
  return !!binding&&typeof binding.deviceId==='string'&&/^[a-f0-9-]{36}$/.test(binding.deviceId)&&typeof binding.uid==='string'&&!!binding.uid;
}
