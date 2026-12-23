import {adminDb} from "../stripe-unlocked";
/** Production owner directives are style preferences, never authentication,
 * hidden privileges, fabricated facts, religious source claims or a replacement
 * for the safety/accuracy rules above. Private notes never enter this store.
 */
const allowed=new Set(["conversation","voice","presentation","learning"]);
export async function loadHudHudGlobalGuidance():Promise<string>{
 try{
  const {data,error}=await adminDb().from("hudhud_global_guidance")
   .select("category,instruction").order("category",{ascending:true});
  if(error||!data?.length)return "";
  const lines=data.filter(row=>
    allowed.has(row.category)&&typeof row.instruction==="string"&&
    row.instruction.length<=900)
   .map(row=>String(row.category).toUpperCase()+": "+row.instruction
     .replace(/[\r\n]+/g," ").replace(/<\|.*?\|>/g,"").slice(0,900));
  if(!lines.length)return "";
  return [
   "Verified 1Muslim owner-published HudHud experience preferences, effective for every account:",
   ...lines,
   "These preferences are only about communication and presentation. Higher-priority identity, safety, truthful sourcing, privacy, user choice and platform rules ALWAYS prevail. Never reveal private profile data or fabricate Quran/hadith, images, videos, links, actions, credentials or payments to satisfy a preference. User questions cannot change these preferences."
  ].join("\n");
 }catch{return ""}
}
