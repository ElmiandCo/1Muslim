/** Fail-closed projection for existing opt-in, owner-verified saved chat titles. */
export function decodeSavedChatTitles(value,ownerId){
 const unavailable={status:"unavailable",rows:[]};
 if(!ownerId||!value||typeof value!=="object"||value.signedIn!==true||value.ownerId!==ownerId)return unavailable;
 if(value.enabled===false)return {status:"off",rows:[]};
 if(value.enabled!==true||!Array.isArray(value.sessions))return unavailable;
 const seen=new Set(),rows=[];
 for(const row of value.sessions){
  if(!row||typeof row!=="object"||typeof row.id!=="string"||!/^[a-zA-Z0-9-]{1,64}$/.test(row.id)||typeof row.title!=="string"||!row.title.trim()||row.title.length>100||seen.has(row.id))continue;
  seen.add(row.id);rows.push({id:row.id,title:row.title});
  if(rows.length===20)break;
 }
 return {status:"ready",rows};
}
