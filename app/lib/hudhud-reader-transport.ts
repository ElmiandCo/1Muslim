import {createHomeQuranNarration,parseQuranVerseKey,reduceHomeQuranNarration,type HomeQuranNarrationState,type HomeQuranNarrationEvent} from "./quran-verse-navigation.ts";
import {homeQuranBoundaryFromUtterance,type HomeQuranChapter,type HomeQuranSourceBoundary} from "./hudhud-home-quran-reader.ts";

export type ReaderFrame={narration:HomeQuranNarrationState;sourceBoundary:HomeQuranSourceBoundary|null;error:boolean};
export type ReadSegment=(text:string,start:()=>void,word:(offset:number)=>void,signal:AbortSignal)=>Promise<boolean>;

/** Keep exact offsets in the licensed English source, including repeated words.
 * Never send Arabic to a speech model or truncate a source sentence. */
export function sourceSentences(text:string){
 const parts:{kind:"source";utterance:string;sourceStart:number;fragment?:true}[]=[];
 for(const match of text.matchAll(/\S[\s\S]*?(?:[.?!]+["'”’)]*(?=\s|$)|(?=\s*$))/gu)){
  const utterance=match[0],sourceStart=match.index!;
  if(utterance.length<=1800){
   parts.push({kind:"source",utterance,sourceStart});
   continue;
  }
  // A long verified sentence may exceed the voice provider's request limit.
  // Partition at real word boundaries; preserve every spoken word and its
  // original offset. A pathological over-limit single word still fails closed.
  const words=[...utterance.matchAll(/\S+/gu)];
  if(words.some(word=>word[0].length>1800)){
   parts.push({kind:"source",utterance,sourceStart});
   continue;
  }
  let start=words[0].index!,end=start;
  for(const word of words){
   const wordStart=word.index!,wordEnd=wordStart+word[0].length;
   if(wordEnd-start>1800){
    parts.push({kind:"source",utterance:utterance.slice(start,end),sourceStart:sourceStart+start,fragment:true});
    start=wordStart;
   }
   end=wordEnd;
  }
  parts.push({kind:"source",utterance:utterance.slice(start,end),sourceStart:sourceStart+start,fragment:true});
 }
 return parts;
}

/** One instance per presentation. Callback order, not estimated media time,
 * owns the bookmark. Cancelling invalidates the entire async chain at once. */
export function createReaderTransport(origin:string,notify:(frame:ReaderFrame)=>void){
 const initial=createHomeQuranNarration(origin);
 if(!initial)throw new Error("Invalid verse");
 let state:HomeQuranNarrationState=initial;
 let operation:AbortController|null=null;
 let activeBoundary:HomeQuranSourceBoundary|null=null;
 function send(event:HomeQuranNarrationEvent,boundary:HomeQuranSourceBoundary|null=null){
  const next=reduceHomeQuranNarration(state,event);
  if(next===state)return;
  state=next;
  // Browsing changes only the viewport. Retain the last real boundary while
  // the same audible segment owns it; the renderer hides it on other ayahs.
  // Every transport transition still clears it unless a real word arrives.
  if(event.type!=="browse"||state.phase!=="playing"||state.word===null){
   activeBoundary=boundary;
  }
  notify({narration:state,sourceBoundary:activeBoundary,error:event.type==="failed"});
 }
 function cancel(){const old=operation;operation=null;old?.abort()}
 function pause(){cancel();send({type:"pause"})}
 function browse(key:string){
  const ref=parseQuranVerseKey(key);
  if(!ref||ref.chapter!==parseQuranVerseKey(origin)?.chapter)return;
  send({type:"browse",key});
 }
 function select(key:string){
  const next=createHomeQuranNarration(key);
  if(!next||parseQuranVerseKey(key)?.chapter!==parseQuranVerseKey(origin)?.chapter)return;
  cancel();
  state={...next,token:state.token+1};
  activeBoundary=null;
  notify({narration:state,sourceBoundary:null,error:false});
 }
 async function play(chapter:HomeQuranChapter,read:ReadSegment){
  if(operation||chapter.chapter!==parseQuranVerseKey(origin)?.chapter)return;
  send({type:"play"});
  if(state.phase!=="starting")return;
  const owner=new AbortController();
  operation=owner;
  const live=()=>owner===operation&&!owner.signal.aborted;
  try{
   while(live()){
    const {token,bookmarkKey:key,recap,sentence}=state;
    const ref=parseQuranVerseKey(key)!;
    const row=chapter.verses[ref.verse-1];
    if(!row||row.key!==key)throw Error("Source changed");
    const parts=sourceSentences(row.english);
    if(!parts[sentence])throw Error("Missing sentence");
    const audible=()=>{if(live())send({type:"started",token,key})};
    if(recap){
     const previous=parts[sentence-1];
     const prior=previous?.fragment?undefined:previous?.utterance;
     const location="Returning to surah "+ref.chapter+", verse "+ref.verse+". ";
     const fallback=location+"Resuming the English translation.";
     const detailed=prior?location+"The previous sentence was: "+prior:fallback;
     // A valid source sentence can fit the provider limit while its recap does not.
     // Fall back to a short location recap, never truncate or misquote scripture.
     const summary=detailed.length<=1800?detailed:fallback;
     // A recap may finish or fail before the provider reports audio start.
     // Like source segments, it must own its callbacks only until settlement.
     let recapStarted=false,recapSettled=false,recapCompleted=false;
     try{
      if(summary.length<=1800)recapCompleted=await read(summary,()=>{
       if(!live()||recapStarted||recapSettled)return;
       recapStarted=true;audible();
      },()=>{},owner.signal);
     }finally{recapSettled=true}
     if(!recapCompleted||!recapStarted)throw Error("Recap interrupted");
    }
    for(let i=sentence;live()&&i<parts.length;i++){
     const part=parts[i];
     let started=false,settled=false;
     const start=()=>{
      if(!live()||started||settled)return;
      started=true;audible();send({type:"sentence",token,key,sentence:i});
     };
     const boundary=(offset:number)=>{
      if(!live()||!started||settled)return;
      const mark=homeQuranBoundaryFromUtterance(row,{token,key,sentence:i,word:offset,language:"en"},part,offset);
      if(mark)send({type:"boundary",token,key,sentence:i,word:offset},mark);
     };
     let completed=false;
     try{
      if(part.utterance.length<=1800)completed=await read(part.utterance,start,boundary,owner.signal);
     }finally{settled=true}
     if(!completed||!started)throw Error("Source audio unavailable");
     // The next sentence may still be buffering. A completed audio segment
     // owns no active source word, and its delayed callbacks must stay inert.
     // Preserve the real sentence bookmark until the next audible start.
     if(live()&&state.word!==null)send({type:"sentence",token,key,sentence:i});
    }
    if(!live())return;
    send({type:"ended",token,key});
    if(state.phase!=="starting"||state.token===token)break;
   }
  }catch{
   if(live())send({type:"failed",key:state.bookmarkKey,token:state.token});
  }finally{if(live())operation=null}
 }
 return {initial:{narration:initial,sourceBoundary:null,error:false} as ReaderFrame,
  play,pause,browse,select,cancel};
}
