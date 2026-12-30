import type {ImageSearchResult} from "./one-muslim-image-search";
type BraveImageResult={title?:unknown;url?:unknown;thumbnail?:{src?:unknown};properties?:{url?:unknown;width?:unknown;height?:unknown};meta_url?:{hostname?:unknown}};
const httpsUrl=(value:unknown):string|null=>{
 if(typeof value!=="string"||value.length>1800)return null;
 try{
  const u=new URL(value);
  if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443"||
   /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)||
   /^172\.(?:1[6-9]|2\d|3[01])\./.test(u.hostname)||/(?:\.local|\.internal)$/i.test(u.hostname))return null;
  return u.href;
 }catch{return null;}
};
export function parseBravePhotos(raw:unknown):ImageSearchResult[]{
 const json=raw as {results?:BraveImageResult[]}|null;
 const result:ImageSearchResult[]=[];const seen=new Set<string>();
 for(const item of Array.isArray(json?.results)?json.results:[]){
  const thumbnailUrl=httpsUrl(item.thumbnail?.src);
  const imageUrl=httpsUrl(item.properties?.url)||thumbnailUrl;
  const pageUrl=httpsUrl(item.url);
  if(!thumbnailUrl||!imageUrl||!pageUrl)continue;
  const host=new URL(pageUrl).hostname.replace(/^www\./,"");
  const title=typeof item.title==="string"?
   item.title.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,160):"";
  if(!title)continue;
  // Preserve conflicting caption evidence until current-segment relevance checks.
  // Only identical source records may be discarded before that gate.
  const evidence=JSON.stringify([pageUrl,imageUrl,title]);
  if(seen.has(evidence))continue;
  seen.add(evidence);
  result.push({title,pageUrl,imageUrl,thumbnailUrl,source:host,
   ...(typeof item.properties?.width==="number"?{width:item.properties.width}:{}),
   ...(typeof item.properties?.height==="number"?{height:item.properties.height}:{})});
 }
 return result;
}
