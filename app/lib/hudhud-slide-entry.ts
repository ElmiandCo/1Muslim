// The transport can briefly omit its cursor while audio is suspended.
// Only a new session or a real cursor movement constitutes a new slide.
export function slideCursor(previous:{session:string;index:number},session:string,
 index:number|undefined,count:number){
 const position=index??(previous.session===session?previous.index:0);
 return Math.max(0,Math.min(position,count-1));
}

export type CreditPhoto={
 src?:string;imageUrl?:string;title?:string;source?:string;pageUrl?:string;
 attribution?:string;license?:string;licenseUrl?:string;photographerUrl?:string;
};

export function imageProvider(photo:CreditPhoto){
 const source=(photo.source||"").trim();
 const known=source.match(/\b(Wikimedia Commons|Openverse|Unsplash|Pexels|Pixabay)\b/i);
 return known?.[0]||source.split(/\s+[·|]\s+/)[0]||"";
}

export function needsVisibleCredit(photo:CreditPhoto){
 // Retain creator and license when attribution applies or terms are unclear.
 const terms=photo.license||photo.source||"";
 // Only the static, directly sourced Pexels Home photographs have
 // optional bylines. API credits and unclear licenses remain visible.
 if(photo.source==="Pexels"&&!photo.license&&!photo.photographerUrl&&
  photo.imageUrl?.startsWith("https://images.pexels.com/")&&
  photo.pageUrl?.startsWith("https://www.pexels.com/photo/"))return false;
 return !!photo.photographerUrl||/\b(?:CC[ -]?)?BY(?:-SA)?\b/i.test(terms)||
  (!!(photo.attribution||photo.license)&&!/(?:public domain|\bCC0\b)/i.test(terms));
}

export function creditUrl(value?:string){
 if(!value)return undefined;
 try{
  const url=new URL(value);
  if(url.protocol==="https:"&&!url.username&&!url.password)return url.href;
 }catch{/* Never turn malformed metadata into a navigation target. */}
 return undefined;
}

export function creditBook(){
 return {shown:new Set<string>(),photos:new Map<string,CreditPhoto>()};
}
export type CreditBook=ReturnType<typeof creditBook>;
export function recordCredit(book:CreditBook,photo:CreditPhoto){
 const asset=photo.imageUrl||photo.src||photo.pageUrl;
 if(!asset||!photo.source)return "";
 const key=JSON.stringify([asset,photo.attribution,photo.license,photo.source]);
 book.photos.set(key,photo);
 const provider=imageProvider(photo);
 const id=provider.toLowerCase();
 if(!id||book.shown.has(id))return "";
 book.shown.add(id);
 return provider;
}
