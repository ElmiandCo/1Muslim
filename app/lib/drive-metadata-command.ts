/** Strict, metadata-only command boundary for the reviewed Drive RPCs. */
export const DRIVE_COMMAND_MAX_BYTES=4096;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
type FolderCommand={kind:"folder";id:string|null;parent:string|null;name:string;before:string|null;revision:string};
type PlaceCommand={kind:"place";item:string;folder:string|null;before:string|null;revision:string};
export type DriveCommand=FolderCommand|PlaceCommand;
const id=(v:unknown):v is string=>typeof v==="string"&&UUID.test(v);
const nullableId=(v:unknown):v is string|null=>v===null||id(v);
const revision=(v:unknown):v is string=>typeof v==="string"&&/^(0|[1-9][0-9]{0,18})$/.test(v)&&(v.length<19||v<"9223372036854775807");
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));

export function parseDriveCommand(value:unknown):DriveCommand|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if(!revision(v.revision)||!nullableId(v.before))return null;
 if(v.kind==="folder"&&exact(v,["kind","id","parent","name","before","revision"])&&nullableId(v.id)&&nullableId(v.parent)&&typeof v.name==="string"){
  const name=v.name.trim();
  if(/[\u0000-\u001f\u007f-\u009f]/.test(v.name)||Array.from(name).length<1||Array.from(name).length>80)return null;
  if(v.id!==null&&(v.id===v.parent||v.id===v.before))return null;
  return {kind:"folder",id:v.id,parent:v.parent,name,before:v.before,revision:v.revision};
 }
 if(v.kind==="place"&&exact(v,["kind","item","folder","before","revision"])&&id(v.item)&&nullableId(v.folder)&&v.item!==v.before){
  return {kind:"place",item:v.item,folder:v.folder,before:v.before,revision:v.revision};
 }
 return null;
}
export function isDriveCommandRequest(request:Request):boolean{
 const origin=request.headers.get("origin"),type=request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
 return request.method==="POST"&&origin===new URL(request.url).origin&&type==="application/json";
}
/** Cap actual streamed bytes, even when Content-Length is absent or dishonest. */
export async function readDriveCommand(request:Request):Promise<DriveCommand|null>{
 const declared=request.headers.get("content-length");
 if(declared!==null&&(!/^[0-9]+$/.test(declared)||Number(declared)>DRIVE_COMMAND_MAX_BYTES))return null;
 if(!request.body)return null;
 const reader=request.body.getReader();
 const decoder=new TextDecoder("utf-8",{fatal:true});let text="",bytes=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   bytes+=value.byteLength;
   if(bytes>DRIVE_COMMAND_MAX_BYTES){await reader.cancel().catch(()=>{});return null;}
   text+=decoder.decode(value,{stream:true});
  }
  text+=decoder.decode();
  return parseDriveCommand(JSON.parse(text));
 }catch{await reader.cancel().catch(()=>{});return null;}
 finally{reader.releaseLock();}
}
