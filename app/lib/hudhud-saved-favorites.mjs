/** Only bounded, owner-scoped favorite IDs. Never prompts, photos, audio,
 * transcripts or credential data. This is a DEVICE preference, not AI memory. */
const USER=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID=/^[a-zA-Z0-9-]{1,64}$/;
export function favoriteStorageKey(owner){
 return USER.test(owner||"")?"1muslim:hudhud:favorite-ids:v1:"+owner.toLowerCase():null;
}
export function readSavedFavorites(owner,store=globalThis.localStorage){
 const key=favoriteStorageKey(owner);
 if(!key||!store)return [];
 try{
  const rows=JSON.parse(store.getItem(key)||"[]");
  if(!Array.isArray(rows))return [];
  return [...new Set(rows.filter(id=>typeof id==="string"&&ID.test(id)))].slice(0,100);
 }catch{return []}
}
export function writeSavedFavorites(owner,ids,store=globalThis.localStorage){
 const key=favoriteStorageKey(owner);
 if(!key||!store||!Array.isArray(ids))return false;
 try{
  store.setItem(key,JSON.stringify([...new Set(ids.filter(id=>typeof id==="string"&&ID.test(id)))].slice(0,100)));
  return true;
 }catch{return false}
}
