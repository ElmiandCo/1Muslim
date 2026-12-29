/** The already-consented saved HudHud presentation keeps the actual source
 * images (max six) rather than silently reducing every original gallery to one.
 * Metadata only: no bytes, signed URLs, private hosts or provider requests. */
const safeHttps=value=>{
 if(typeof value!=="string"||value.length>2048)return null;
 try{
  const url=new URL(value),host=url.hostname.toLowerCase();
  if(url.protocol!=="https:"||url.username||url.password||!host||
    host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||
    host.endsWith(".internal")||/^(?:127|10|0|192\.168|169\.254)\./.test(host)||
    /^172\.(?:1[6-9]|2\d|3[01])\./.test(host))return null;
  if([...url.searchParams.keys()].some(k=>/^(?:token|access_token|authorization|apikey|api_key|signature|sig|secret|password)$/i.test(k)))return null;
  return url.href;
 }catch{return null}
};
export function sanitizeSavedPhotoManifest(value){
 if(!Array.isArray(value))return [];
 const result=[],seen=new Set();
 for(const item of value.slice(0,18)){
  const imageUrl=safeHttps(item?.imageUrl),thumbnailUrl=safeHttps(item?.thumbnailUrl);
  const pageUrl=safeHttps(item?.pageUrl);
  if(!imageUrl||!thumbnailUrl||!pageUrl||seen.has(imageUrl)||
   typeof item?.title!=="string"||!item.title.trim()||
   typeof item?.source!=="string"||!item.source.trim())continue;
  seen.add(imageUrl);
  result.push({imageUrl,thumbnailUrl,pageUrl,title:item.title.trim().slice(0,160),
   source:item.source.trim().slice(0,120),
   ...(typeof item.width==="number"&&Number.isFinite(item.width)?{width:item.width}:{}),
   ...(typeof item.height==="number"&&Number.isFinite(item.height)?{height:item.height}:{})});
  if(result.length===6)break;
 }
 return result;
}
