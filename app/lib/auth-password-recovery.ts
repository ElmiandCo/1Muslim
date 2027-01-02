export type LinkState="error"|"pending"|"clear";
export function recoveryLinkState(href:string):LinkState{
 try{
  const url=new URL(href),hash=new URLSearchParams(url.hash.slice(1));
  const has=(key:string)=>url.searchParams.has(key)||hash.has(key);
  if(["error","error_code","error_description"].some(has))return "error";
  if(["code","token_hash","access_token","refresh_token"].some(has))return "pending";
  return "clear";
 }catch{return "error"}
}
export function sameRecoveryAccount(expected:string|null,actual:string|null){
 return Boolean(expected&&actual&&expected===actual);
}
export function recoveryView(initial:LinkState,current:LinkState,verified:string|null,eventUser:string|null){
 if(initial==="error"||current==="error")return "expired" as const;
 if(eventUser)return sameRecoveryAccount(eventUser,verified)?"ready" as const:"expired" as const;
 if(current==="pending"||!verified)return "expired" as const;
 // An existing session alone never proves the recovery link worked.
 return "confirm" as const;
}
