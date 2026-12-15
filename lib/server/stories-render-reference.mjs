import {createHash} from "node:crypto";
import {isPortraitCharacterId,isPortraitVersion} from "../../app/lib/stories-portrait-contract.mjs";

// Server-only preparation for the limited pilot. No provider call or public URL.
// The calling route must supply trusted server policy and record explicit render consent.
export const PILOT_MODEL="alibaba/wan-v2.7-r2v";
export const PILOT_COST_CENTS_PER_SECOND=10;
export async function prepareStoriesRenderPilot(db,input,policy){
 if(policy?.enabled!==true||policy?.providerApproved!==true||policy?.referenceConsent!==true)return {ok:false,reason:"not-authorized"};
 if(!input||!isPortraitCharacterId(input.characterId)||!isPortraitVersion(input.version)||!Array.isArray(input.scenes)||input.scenes.length!==2||input.aspectRatio!=="16:9")return {ok:false,reason:"invalid-input"};
 const scenes=input.scenes.map(s=>({prompt:typeof s?.prompt==="string"?s.prompt.trim():"",seconds:s?.seconds}));
 if(scenes.some(s=>!s.prompt||s.prompt.length>4500||!Number.isInteger(s.seconds)||s.seconds<2||s.seconds>10)||scenes[0].prompt===scenes[1].prompt||scenes.reduce((sum,s)=>sum+s.seconds,0)!==15)return {ok:false,reason:"invalid-scenes"};
 // Reserve one targeted rerender of the longer shot; a future durable job must debit atomically.
 const reservedCents=(15+Math.max(...scenes.map(s=>s.seconds)))*PILOT_COST_CENTS_PER_SECOND;
 if(!Number.isSafeInteger(policy.maxAuthorizedCents)||policy.maxAuthorizedCents<reservedCents)return {ok:false,reason:"budget"};
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user||user.is_anonymous)return {ok:false,reason:"sign-in"};
 const {data:row,error}=await db.from("stories_character_portraits").select("user_id,character_id,version,webp_base64").eq("user_id",user.id).eq("character_id",input.characterId).eq("version",input.version).maybeSingle();
 if(error)return {ok:false,reason:"storage-unavailable"};
 if(!row||row.user_id!==user.id||row.character_id!==input.characterId||row.version!==input.version)return {ok:false,reason:"reference-changed"};
 const base64=row.webp_base64;
 if(typeof base64!=="string"||base64.length>350000||base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))return {ok:false,reason:"invalid-reference"};
 const bytes=Buffer.from(base64,"base64");
 if(bytes.length<20||bytes.length>262500||bytes.toString("base64")!==base64||bytes.subarray(0,4).toString()!=="RIFF"||bytes.subarray(8,12).toString()!=="WEBP"||bytes.readUInt32LE(4)+8!==bytes.length)return {ok:false,reason:"invalid-reference"};
 const reference={characterId:row.character_id,version:row.version,sha256:createHash("sha256").update(bytes).digest("hex")};
 const shots=scenes.map(s=>({model:PILOT_MODEL,prompt:"Image 1 is the approved character reference. Preserve the same character identity in this new scene. "+s.prompt,duration:s.seconds,resolution:"1280x720",aspectRatio:input.aspectRatio,inputReferences:[{data:base64,mediaType:"image/webp"}],providerOptions:{gateway:{only:["alibaba"],zeroDataRetention:true,disallowPromptTraining:true}}}));
 return {ok:true,reference,shots,estimatedCents:15*PILOT_COST_CENTS_PER_SECOND,reservedCents};
}
