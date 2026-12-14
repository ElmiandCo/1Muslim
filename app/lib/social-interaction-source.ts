// Attribution is analytics metadata, not an authorization signal.
// Do not store the actual URL, query, referrer, or private message text.
export const INTERACTION_SOURCES=["pulse","profile","community","home","hudhud","unknown"] as const;
export type InteractionSource=typeof INTERACTION_SOURCES[number];
export const isInteractionSource=(value:unknown):value is InteractionSource=>
 typeof value==="string"&&INTERACTION_SOURCES.some(source=>source===value);
export function interactionSourceForPath(path:string):InteractionSource{
 const p=path.toLowerCase().replace(/\/+$/,"")||"/";
 if(/^\/pulse(?:\/|$)/.test(p))return "pulse";
 if(/^\/profile(?:\/|$)/.test(p))return "profile";
 if(/^\/(?:posts|community|ummah)(?:\/|$)/.test(p))return "community";
 if(/^\/hudhud(?:\/|$)/.test(p))return "hudhud";
 if(p==="/"||/^\/search(?:\/|$)/.test(p))return "home";
 return "unknown";
}
export function resolveInteractionSource(request:Request,reported:unknown):InteractionSource{
 if(isInteractionSource(reported)&&reported!=="unknown")return reported;
 try{
  const raw=request.headers.get("referer");if(!raw)return "unknown";
  const from=new URL(raw),target=new URL(request.url);
  if(from.origin!==target.origin)return "unknown";
  return interactionSourceForPath(from.pathname);
 }catch{return "unknown"}
}
export function currentInteractionSource(explicit?:InteractionSource):InteractionSource{
 if(explicit&&explicit!=="unknown")return explicit;
 if(typeof window==="undefined")return "unknown";
 try{
  if(window.parent!==window&&window.parent.location.origin===window.location.origin){
   const parent=interactionSourceForPath(window.parent.location.pathname);
   if(parent!=="unknown")return parent;
  }
 }catch{/* Cross-origin frames cannot read parent location. */}
 return interactionSourceForPath(window.location.pathname);
}
