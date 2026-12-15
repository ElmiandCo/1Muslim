import type {LibraryCharacter,LibrarySnapshot} from "../lib/stories-library-contract";

type Preference="local"|"remote";
type MergeResult={kind:"merged";characters:LibraryCharacter[]}|{kind:"conflict";reason:"edits"|"capacity";ids:string[]};
export type LibrarySyncView={characters:LibraryCharacter[];phase:"loading"|"saving"|"synced"|"local"|"conflict";message:string;canResolve:boolean;canKeepLocal:boolean};
type Transport={load:(signal:AbortSignal)=>Promise<LibrarySnapshot>;save:(snapshot:LibrarySnapshot,signal:AbortSignal)=>Promise<LibrarySnapshot>};
const equal=(a:LibraryCharacter|undefined,b:LibraryCharacter|undefined)=>a===b||Boolean(a&&b&&a.id===b.id&&a.name===b.name&&a.description===b.description&&a.personality===b.personality&&a.backstory===b.backstory&&a.wardrobe===b.wardrobe);
export function sameCharacters(a:LibraryCharacter[],b:LibraryCharacter[]):boolean{
 return a.length===b.length&&a.every(item=>equal(item,b.find(c=>c.id===item.id)));
}
export function reconcileCharacters(local:LibraryCharacter[],base:LibrarySnapshot|null,remote:LibrarySnapshot,preference?:Preference):MergeResult{
 const byId=(items:LibraryCharacter[])=>new Map(items.map(c=>[c.id,c]));
 const l=byId(local),r=byId(remote.characters),b=byId(base?.characters??[]);
 const ids=new Set([...r.keys(),...l.keys(),...b.keys()]);
 const characters:LibraryCharacter[]=[],conflicts:string[]=[];
 for(const id of ids){
  const left=l.get(id),right=r.get(id),prior=b.get(id);
  let chosen:LibraryCharacter|undefined;
  if(equal(left,right))chosen=left;
  else if(equal(left,prior))chosen=right;
  else if(equal(right,prior))chosen=left;
  else if(preference)chosen=preference==="local"?left:right;
  else{conflicts.push(id);continue}
  if(chosen)characters.push(chosen);
 }
 if(conflicts.length)return {kind:"conflict",reason:"edits",ids:conflicts};
 if(characters.length>20)return {kind:"conflict",reason:"capacity",ids:characters.map(c=>c.id)};
 return {kind:"merged",characters};
}

export function createLibrarySync(options:{local:LibraryCharacter[];base:LibrarySnapshot|null;transport:Transport;persist:(local:LibraryCharacter[],base:LibrarySnapshot|null)=>boolean;onChange:(view:LibrarySyncView)=>void}){
 let local=options.local,base=options.base;
 let closed=false,queued=false,flight:Promise<void>|null=null;
 let conflict:{remote:LibrarySnapshot;reason:"edits"|"capacity"}|null=null;
 const controller=new AbortController();
 const persist=()=>options.persist(local,base);
 const publish=(phase:LibrarySyncView["phase"],message:string)=>{
  if(!closed)options.onChange({characters:local,phase,message,canResolve:Boolean(conflict),canKeepLocal:conflict?.reason==="edits"});
 };
 const sync=():Promise<void>=>{
  if(closed)return Promise.resolve();
  if(flight){queued=true;return flight}
  const run=async()=>{
   try{
    do{
     queued=false;conflict=null;
     publish("loading","Checking your private character library…");
     const remote=await options.transport.load(controller.signal);
     if(closed)return;
     const result=reconcileCharacters(local,base,remote);
     if(result.kind==="conflict"){
      conflict={remote,reason:result.reason};
      const stored=persist();
      publish("conflict",(result.reason==="capacity"?"The combined library exceeds 20 characters.":"A character was changed on another device.")+(stored?" Your browser draft is preserved.":" Download a backup before closing."));return;
     }
     local=result.characters;base=remote;persist();
     if(!sameCharacters(local,remote.characters)){
      const sent=local;
      publish("saving","Saving characters to your account…");
      const saved=await options.transport.save({revision:remote.revision,characters:sent},controller.signal);
      if(closed)return;
      if(saved.revision!==remote.revision+1||!sameCharacters(saved.characters,sent))throw new Error("Unexpected save acknowledgement");
      base=saved;persist();
      if(!sameCharacters(local,sent))queued=true;
     }
     if(!queued)publish("synced","Character details saved to your account.");
    }while(queued&&!closed);
   }catch{
    if(!closed){const stored=persist();publish("local",stored?"Account sync unavailable. Changes are kept in this browser session; retry when ready.":"Account sync and browser storage are unavailable. Download a backup before closing.")}
   }
  };
  flight=run().finally(()=>{flight=null});
  return flight;
 };
 return {
  start:sync,
  retry:sync,
  replace(characters:LibraryCharacter[],expected?:LibraryCharacter[]){
   if(closed||(expected&&!sameCharacters(local,expected)))return false;
   local=characters;const stored=persist();
   publish("saving",stored?"Character details saved in this session; syncing account…":"Syncing character details; browser storage unavailable.");
   void sync();return true;
  },
  resolve(preference:Preference){
   if(closed||!conflict||flight)return;
   const {remote,reason}=conflict;
   const result=reason==="capacity"&&preference==="remote"?{kind:"merged" as const,characters:remote.characters}:reconcileCharacters(local,base,remote,preference);
   if(result.kind==="conflict"){conflict={remote,reason:result.reason};publish("conflict","The combined library exceeds 20 characters. Download a backup before using the account library.");return}
   local=result.characters;base=remote;conflict=null;persist();void sync();
  },
  dispose(){closed=true;controller.abort()}
 };
}
