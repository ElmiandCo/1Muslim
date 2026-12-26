// Private, read-only projection of the existing account history. No new storage
// writer, duplicate media, external requests, or claim of recorded audio.
const id=/^[a-zA-Z0-9-]{1,64}$/;
const kinds=new Set(["image","verse","text"]);
const hidden="[Private credentials excluded from saved HudHud history.]";
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const clean=v=>typeof v==="string"&&v.length>0&&!v.includes(hidden);
function sourceUrl(v){
 if(typeof v!=="string"||v.length>2048)return null;
 try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null}catch{return null}
}
export function savedPresentationPage(payload,ownerId,offset){
 if(!record(payload)||!id.test(ownerId)||payload.signedIn!==true||payload.ownerId!==ownerId||!Array.isArray(payload.sessions)||payload.sessions.length>50||!Number.isSafeInteger(offset)||offset<0)return null;
 if(payload.nextOffset!==null&&payload.nextOffset!==offset+50)return null;
 const cards=[],seen=new Set();
 for(const session of payload.sessions){
  if(!record(session)||typeof session.id!=="string"||!id.test(session.id)||!clean(session.title)||session.title==="Private conversation"||!Array.isArray(session.lines)||session.lines.length>40||seen.has(session.id))continue;
  seen.add(session.id);
  let question=null;
  for(let i=0;i<session.lines.length;){
   const line=session.lines[i];
   if(!record(line)){question=null;i++;continue}
   if(line.role==="user"){question=clean(line.content)&&line.content.length<=3000?{text:line.content,index:i}:null;i++;continue}
   if(line.role!=="assistant"){question=null;i++;continue}
   const first=line,parts=[];
   while(i<session.lines.length&&record(session.lines[i])&&session.lines[i].role==="assistant"){parts.push(session.lines[i].content);i++}
   const q=question;question=null;
   if(!q||!record(first.presentation)||!kinds.has(first.presentation.kind)||!parts.length||parts.some(v=>!clean(v)||v.length>3000))continue;
   const answer=parts.join("");
   if(answer.length>43000)continue;
   const kind=first.presentation.kind;
   const v=Array.isArray(first.verses)&&record(first.verses[0])?first.verses[0]:null;
   const verse=kind==="verse"&&v&&typeof first.presentation.verseKey==="string"&&/^\d{1,3}:\d{1,3}$/.test(first.presentation.verseKey)&&v.key===first.presentation.verseKey&&clean(v.arabic)&&clean(v.english)&&v.arabic.length+v.english.length<=7000?{key:v.key,arabic:v.arabic,english:v.english}:null;
   const p=Array.isArray(first.images)&&record(first.images[0])?first.images[0]:null;
   // No unverified source image is embedded or downloaded in Files. The
   // saved HTTPS source can be opened deliberately; the historical reply is
   // not a new licence to archive or rehost third-party photos.
   const url=kind==="image"&&p?sourceUrl(p.pageUrl):null;
   const source=url&&clean(p.title)&&clean(p.source)?{url,title:p.title.slice(0,160),source:p.source.slice(0,120)}:null;
   cards.push({id:session.id+":"+q.index,sessionId:session.id,turnIndex:q.index,title:q.text.slice(0,100),question:q.text,answer,kind,verse,source});
  }
 }
 return {cards,nextOffset:payload.nextOffset,enabled:payload.enabled===true};
}
