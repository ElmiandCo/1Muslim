import {privateMediaExtension} from "./private-collection-media.mjs";
import type { DriveCommand } from "./drive-metadata-command";
export type DriveFolder = { id:string; name:string; position:number };
export type DriveItem = { id:string; mediaType:string; bytes:number; createdAt:string; position:number|null; displayName?:string };
export type DriveSnapshot = { revision:string; folderId:string|null; folders:DriveFolder[]; items:DriveItem[]; totalItems:number; nextOffset:number|null };
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==="string"&&UUID.test(v);
const integer=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
export function parseDriveSnapshot(value:unknown,folderId:string|null,offset=0):DriveSnapshot|null {
 if(!integer(offset)||offset>1000000||offset%100!==0)return null;
 if(!record(value)||value.folderId!==folderId||typeof value.revision!=="string"||!/^(0|[1-9][0-9]{0,18})$/.test(value.revision)||(value.revision.length===19&&value.revision>="9223372036854775807")||!Array.isArray(value.folders)||!Array.isArray(value.items)||value.items.length>100||!integer(value.totalItems)||value.totalItems<value.items.length||!(value.nextOffset===null||value.nextOffset===offset+100))return null;
 if(value.items.length!==Math.min(100,Math.max(0,value.totalItems-offset))||value.nextOffset!==(value.totalItems>offset+100?offset+100:null))return null;
 const folders:DriveFolder[]=[],items:DriveItem[]=[];
 for(const f of value.folders){if(!record(f)||!id(f.id)||f.id===folderId||typeof f.name!=="string"||!f.name.trim()||!integer(f.position)||folders.some(x=>x.id===f.id))return null;folders.push({id:f.id,name:f.name,position:f.position});}
 for(const f of value.items){if(!record(f)||!id(f.id)||typeof f.mediaType!=="string"||!integer(f.bytes)||typeof f.createdAt!=="string"||!Number.isFinite(Date.parse(f.createdAt))||!(f.position===null||integer(f.position))||items.some(x=>x.id===f.id))return null;items.push({id:f.id,mediaType:f.mediaType,bytes:f.bytes,createdAt:f.createdAt,position:f.position,...(typeof f.displayName==="string"&&Array.from(f.displayName).length<=112?{displayName:f.displayName}:{})});}
 return {revision:value.revision,folderId,folders,items,totalItems:value.totalItems,nextOffset:value.nextOffset as number|null};
}
/** Before-sibling commands use authoritative order, never an unplaced or unseen row. */
export function folderEdit(snapshot:DriveSnapshot,folder:DriveFolder,name:string):DriveCommand|null {
 const index=snapshot.folders.findIndex(x=>x.id===folder.id);if(index<0)return null;
 return {kind:"folder",id:folder.id,parent:snapshot.folderId,name,before:snapshot.folders[index+1]?.id??null,revision:snapshot.revision};
}
export function folderReorder(snapshot:DriveSnapshot,id:string,direction:-1|1):DriveCommand|null{
 const index=snapshot.folders.findIndex(x=>x.id===id),target=index+direction;if(index<0||target<0||target>=snapshot.folders.length)return null;
 const folder=snapshot.folders[index];return {kind:"folder",id,parent:snapshot.folderId,name:folder.name,before:direction===-1?snapshot.folders[target].id:snapshot.folders[target+1]?.id??null,revision:snapshot.revision};
}
/** Explicitly place an unordered root file at the end of the custom order.
 * Never guess an unplaced anchor or mutate a partial page. */
export function initialRootPlacement(snapshot:DriveSnapshot,id:string):DriveCommand|null{
 if(snapshot.folderId!==null||snapshot.nextOffset!==null||snapshot.totalItems!==snapshot.items.length||!snapshot.items.some(x=>x.id===id&&x.position===null))return null;
 return {kind:"place",item:id,folder:null,before:null,revision:snapshot.revision};
}
export function fileReorder(snapshot:DriveSnapshot,id:string,direction:-1|1):DriveCommand|null{
 if(snapshot.nextOffset!==null||snapshot.totalItems!==snapshot.items.length)return null;
 const placed=snapshot.items.filter(x=>x.position!==null),index=placed.findIndex(x=>x.id===id),target=index+direction;
 if(index<0||target<0||target>=placed.length)return null;
 return {kind:"place",item:id,folder:snapshot.folderId,before:direction===-1?placed[target].id:placed[target+1]?.id??null,revision:snapshot.revision};
}

/** Pointer drop over a displayed sibling moves into that sibling's slot.
 * Partial file pages cannot be reordered. Folder placement does not require
 * a complete file page, but both the source and destination must be visible. */
export function drivePointerDrop(snapshot:DriveSnapshot,source:{kind:"folder"|"file";id:string},target:{kind:"folder"|"file";id:string}):DriveCommand|null {
 if(source.kind===target.kind&&source.id===target.id)return null;
 if(source.kind==="folder"){
  if(target.kind!=="folder")return null;
  const i=snapshot.folders.findIndex(x=>x.id===source.id),j=snapshot.folders.findIndex(x=>x.id===target.id);
  if(i<0||j<0)return null;
  return {kind:"folder",id:source.id,parent:snapshot.folderId,name:snapshot.folders[i].name,before:i<j?snapshot.folders[j+1]?.id??null:target.id,revision:snapshot.revision};
 }
 if(!snapshot.items.some(x=>x.id===source.id))return null;
 if(target.kind==="folder"){
  if(!snapshot.folders.some(x=>x.id===target.id))return null;
  return {kind:"place",item:source.id,folder:target.id,before:null,revision:snapshot.revision};
 }
 if(snapshot.nextOffset!==null||snapshot.totalItems!==snapshot.items.length)return null;
 const placed=snapshot.items.filter(x=>x.position!==null),i=placed.findIndex(x=>x.id===source.id),j=placed.findIndex(x=>x.id===target.id);
 if(j<0)return null;
 // A visible unordered root item can be placed before an actual ordered sibling.
 if(i<0)return initialRootPlacement(snapshot,source.id)?{kind:"place",item:source.id,folder:null,before:target.id,revision:snapshot.revision}:null;
 return {kind:"place",item:source.id,folder:snapshot.folderId,before:i<j?placed[j+1]?.id??null:target.id,revision:snapshot.revision};
}

/** Move a visible folder into a visible sibling or one level up. The server
 * independently checks ownership, ancestry, root capacity and revision. */
export function folderMove(snapshot:DriveSnapshot,sourceId:string,destination:{kind:"sibling";id:string}|{kind:"parent";id:string|null}):DriveCommand|null {
 const source=snapshot.folders.find(f=>f.id===sourceId);if(!source)return null;
 if(destination.kind==="sibling"){
  if(destination.id===sourceId||!snapshot.folders.some(f=>f.id===destination.id))return null;
 }else if(snapshot.folderId===null||destination.id===snapshot.folderId||destination.id===sourceId||(destination.id!==null&&!id(destination.id)))return null;
 return {kind:"folder",id:sourceId,parent:destination.id,name:source.name,before:null,revision:snapshot.revision};
}

/** Only the shared signer's currently reviewed file types have previews. */
export function drivePreviewExtension(mediaType:string):string|null{
 return privateMediaExtension(mediaType);
}
/** Validate the exact private signer response before putting a bearer URL into
 * a media element. Never accept another origin, bucket, item, or TTL. */
export function parseDrivePreviewLink(value:unknown,item:DriveItem,storageUrl:string|undefined,ownerId?:string):string|null{
 const extension=drivePreviewExtension(item.mediaType);
 if(!extension||!id(item.id)||!storageUrl||!record(value)||value.expiresIn!==60||typeof value.signedUrl!=="string")return null;
 try{
  const base=new URL(storageUrl),url=new URL(value.signedUrl);
  if(base.protocol!=="https:"||url.protocol!=="https:"||url.origin!==base.origin||url.username||url.password||url.hash)return null;
  const segments=url.pathname.split("/");
  if(segments.length!==8||segments.slice(0,6).join("/")!=="/storage/v1/object/sign/hudhud-private-collections"||!id(segments[6])||(ownerId!==undefined&&segments[6]!==ownerId)||segments[7]!==item.id+extension)return null;
  if(url.searchParams.getAll("token").length!==1||!url.searchParams.get("token")||Array.from(url.searchParams.keys()).some(k=>k!=="token"))return null;
  return url.href;
 }catch{return null;}
}

/** Categories are a projection of the currently loaded authorized page, not
 * a global inventory. Unsupported types remain visible as Other files. */
export const DRIVE_GALLERY_CATEGORIES = ["all","photos","videos","other"] as const;
export type DriveGalleryCategory = typeof DRIVE_GALLERY_CATEGORIES[number];
function galleryCategory(item:DriveItem):Exclude<DriveGalleryCategory,"all">{
 if(item.mediaType==="image/png"||item.mediaType==="image/jpeg")return "photos";
 if(item.mediaType==="video/mp4")return "videos";
 return "other";
}
export function driveGalleryPage(items:readonly DriveItem[],category:DriveGalleryCategory){
 const counts={all:items.length,photos:0,videos:0,other:0};
 for(const item of items)counts[galleryCategory(item)]++;
 return {counts,items:items.filter(item=>category==="all"||galleryCategory(item)===category)};
}
