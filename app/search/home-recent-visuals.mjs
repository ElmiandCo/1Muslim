/** Only real image cards in existing, opted-in, owner-verified saved HudHud chats.
 * Never invent a topic/photo or request a provider. Nothing is persisted here. */
const safeUrl=value=>{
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
export function selectSavedTopicVisual(data,ownerId,id,title){
 if(!ownerId||!id||typeof title!=="string"||!title.trim()||data?.signedIn!==true||
  data?.enabled!==true||data?.ownerId!==ownerId||data?.session?.id!==id||
  !Array.isArray(data.session.lines))return null;
 const photos=[],seen=new Set();
 for(const line of data.session.lines.slice(0,50)){
  if(line?.role!=="assistant"||line?.presentation?.kind!=="image"||!Array.isArray(line.images))continue;
  for(const item of line.images.slice(0,8)){
   const imageUrl=safeUrl(item?.imageUrl),pageUrl=safeUrl(item?.pageUrl);
   const thumbnailUrl=safeUrl(item?.thumbnailUrl)||imageUrl;
   if(!imageUrl||!pageUrl||!thumbnailUrl||seen.has(imageUrl)||
    typeof item.title!=="string"||!item.title.trim()||
    typeof item.source!=="string"||!item.source.trim())continue;
   seen.add(imageUrl);
   photos.push({imageUrl,thumbnailUrl,pageUrl,title:item.title.slice(0,160),source:item.source.slice(0,120)});
   if(photos.length>=8)break;
  }
  if(photos.length>=8)break;
 }
 return photos.length?{id,title:title.trim().slice(0,100),photos}:null;
}
export function uniqueSavedTopics(input,max=6){
 const result=[],titles=new Set(),images=new Set();
 for(const item of Array.isArray(input)?input:[]){
  if(!item?.photos?.length)continue;
  const title=item.title.toLocaleLowerCase().replace(/\s+/g," ").trim(),image=item.photos[0].imageUrl;
  if(!title||titles.has(title)||images.has(image))continue;
  titles.add(title);images.add(image);result.push(item);
  if(result.length>=Math.min(8,Math.max(1,max)))break;
 }
 return result;
}
