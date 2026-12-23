import {createHash} from "node:crypto";
import {adminDb} from "../stripe-unlocked";
import {visualVersion,type Review} from "../../app/lib/hudhud-visual-training";
import {compileRules,type VisualRule} from "../../app/lib/hudhud-visual-learning";

// The service-only review ledger already supports immutable versions and JSON
// constraints. New reviews are staged. A release is one versioned copy of a
// real review carrying the compiled policy, never a fabricated owner vote.
// No new tables, grants or writes to old reviews are needed.
export const edits=visualVersion+"/edits";
const publications=visualVersion+"/published";
const table=()=>adminDb().from("hudhud_visual_reviews");
export const initial="baseline";
export const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export function revisionId(s:string){
 const h=digest(s);
 return [h.slice(0,8),h.slice(8,12),"5"+h.slice(13,16),"a"+h.slice(17,20),h.slice(20,32)].join("-");
}
type Policy={parent:string;rules:VisualRule[];applied:string[];baseline:boolean};
type Published={id:string;created_at:string;constraints:{release:Policy}};
export async function publication(id?:string){
 if(id===initial)return null;
 const base=table().select("id,created_at,constraints").eq("version",publications);
 const {data,error}=await (id?base.eq("id",id):base).order("created_at",{ascending:false}).limit(1)
   .abortSignal(AbortSignal.timeout(1500));
 if(error)throw error;
 const current=data?.[0] as Published|undefined;
 if(id&&!current||current&&!Array.isArray(current.constraints?.release?.rules))throw Error("Invalid published revision");
 return current||null;
}
export async function publicRevision(){
 const {data,error}=await table().select("id").eq("version",publications)
  .order("created_at",{ascending:false}).limit(1).abortSignal(AbortSignal.timeout(1200));
 if(error)throw error;
 return data?.[0]?.id||initial;
}

type Stored=Review&{undone_at?:string|null;constraints?:{originalRound?:string;slide?:string;better?:string;revision?:string;metrics?:Record<string,number|string>}};
const fields="id,undone_at,round,target,candidate,action,score,created_at,mode,version,latency_ms,blank_ms,repeated,switched,held_out,correction,constraints";
async function votes(id:string,version:string){
 const rows:Stored[]=[];
 for(let start=0;;start+=500){
  const query=table().select(fields).eq("owner_id",id).eq("version",version);
  if(version!==edits)query.is("undone_at",null);
  const {data,error}=await query.order("created_at",{ascending:false}).order("id",{ascending:false}).range(start,start+499);
  if(error||!data)throw error||Error("Missing votes");
  rows.push(...data as Stored[]);
  if(data.length<500)break;
 }
 return rows;
}
export async function reviewState(owner:string){
 const [changes,legacy,current]=await Promise.all([votes(owner,edits),votes(owner,visualVersion),publication()]);
 const version=current?.id||initial,applied=current?.constraints.release.applied||[];
 const latest=new Map<string,Review>(),lastRevision=new Map<string,string>();
 for(const {constraints:c,undone_at,...row} of changes){
  const slide=c?.slide||row.id;
  if(!lastRevision.has(slide))lastRevision.set(slide,row.id);
  if(undone_at)continue;
  if(!latest.has(slide))latest.set(slide,{...row,round:c?.originalRound||row.round,slide,better:c?.better,metrics:c?.metrics,revision:c?.revision,version:visualVersion});
 }
 const rows=[...latest.values(),...legacy.map(({constraints:_constraints,...r})=>r)];
 const applicable=[...latest.values()].filter(r=>!r.held_out&&r.action!=="skip");
 const ids=applicable.map(r=>r.id),signatures=applicable.map(r=>r.slide+":"+r.id);
 const before=new Set(applied),now=new Set(signatures);
 const changed=[...signatures.filter(s=>!before.has(s)),...applied.filter(s=>!now.has(s))];
 const pending=new Set(changed.map(s=>s.split(":")[0])).size;
 const revision=digest(version+":"+ids.join(","));
 const status={version,revision,pending,updated:current?.created_at||null,canRollback:!!current&&!current.constraints.release.baseline};
 return {rows,ids,signatures,status,current,lastRevision};
}
export type ReviewState=Awaited<ReturnType<typeof reviewState>>;
export const forStudio=({rows,status}:ReviewState)=>({rows:rows.slice(0,500),status});
export async function publish(owner:string,op:"activate"|"rollback",revision:string){
 const {rows,ids,signatures,status,current}=await reviewState(owner);
 if(status.revision!==revision||process.env.HUDHUD_VISUAL_RANKING==="off")return null;
 if(op==="activate"&&!status.pending||op==="rollback"&&!status.canRollback)return null;
 const previous=op==="rollback"?await publication(current!.constraints.release.parent):null;
 const policy:Policy=op==="activate"?{parent:status.version,rules:compileRules(rows),applied:signatures,baseline:false}:
   previous?.constraints.release||{parent:initial,rules:[],applied:[],baseline:true};
 // The same predecessor always yields the same new primary key, serializing
 // concurrent updates, including a rollback racing a publish from another tab.
 const id=revisionId("publish:"+owner+":"+status.version);
 const {data:source,error:readError}=await table().select("context_key,target,candidate,action,mode,score")
  .eq("owner_id",owner).eq("id",ids[0]||current?.id).maybeSingle();
 if(readError||!source)throw readError||Error("No source vote");
 const {error}=await table().insert({...source,id,owner_id:owner,round:id,version:publications,
  constraints:{release:policy},provenance:{operation:op,previous:status.version,review:ids[0]||current?.id}});
 if(error?.code==="23505")return null;
 if(error)throw error;
 return forStudio(await reviewState(owner));
}
