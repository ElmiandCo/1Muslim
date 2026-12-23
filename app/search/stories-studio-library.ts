/** Browser-session drafts only; character portraits remain in the private account library. */
export type SavedStoryDraft={id:string;title:string;savedAt:number;draft:string};
export const STORY_DRAFT_LIMIT=12;
function parse(value:unknown):SavedStoryDraft|null{
 if(!value||typeof value!=="object")return null;
 const v=value as Record<string,unknown>;
 if(typeof v.id!=="string"||!(/^[a-zA-Z0-9-]{1,80}$/).test(v.id)||typeof v.title!=="string"||!v.title.trim()||v.title.length>100||typeof v.savedAt!=="number"||!Number.isFinite(v.savedAt)||v.savedAt<0||typeof v.draft!=="string"||!v.draft||v.draft.length>180000)return null;
 try{const raw=JSON.parse(v.draft);if(!raw||!["message","video","image"].includes(raw.mode)||typeof raw.story!=="string"||typeof raw.script!=="string")return null}catch{return null}
 return {id:v.id,title:v.title,savedAt:v.savedAt,draft:v.draft};
}
export function readStoryDraftIndex(raw:string|null):SavedStoryDraft[]{
 try{const rows=JSON.parse(raw||"[]");if(!Array.isArray(rows))return [];const seen=new Set<string>();return rows.slice(0,24).map(parse).filter((v):v is SavedStoryDraft=>Boolean(v)).sort((a,b)=>b.savedAt-a.savedAt).filter(v=>{if(seen.has(v.id))return false;seen.add(v.id);return true}).slice(0,STORY_DRAFT_LIMIT)}catch{return []}
}
export function putStoryDraft(rows:SavedStoryDraft[],id:string,title:string,draft:string,savedAt:number):SavedStoryDraft[]{
 const item=parse({id,title:title.trim().slice(0,100)||"Untitled story",draft,savedAt});if(!item)throw Error("Draft exceeds the session limit.");
 const prior=rows.filter(row=>row.id!==id);if(prior.length>=STORY_DRAFT_LIMIT)throw Error("Library is full. Remove a saved draft before saving another.");
 return [item,...prior];
}
