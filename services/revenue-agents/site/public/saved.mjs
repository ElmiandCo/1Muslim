// Favorites and shopping list live only in the browser. No accounts and no server copy.
export const FAVORITES_KEY="muslim-shop-favorites";
export const LIST_KEY="muslim-shop-shopping-list";
const ID=/^[a-z0-9-]{1,80}$/;

export function normalizeIds(value){
 if(!Array.isArray(value))return [];
 const out=[];
 for(const id of value){
  if(typeof id==="string"&&ID.test(id)&&!out.includes(id))out.push(id);
 }
 return out;
}

export function readIds(storage,key){
 try{
  return normalizeIds(JSON.parse(storage.getItem(key)||"[]"));
 }catch{
  return [];
 }
}

export function writeIds(storage,key,ids){
 const next=normalizeIds(ids);
 storage.setItem(key,JSON.stringify(next));
 return next;
}

export function toggleId(ids,id){
 const current=normalizeIds(ids);
 if(!ID.test(id))return current;
 return current.includes(id)?current.filter(item=>item!==id):normalizeIds([...current,id]);
}

export function addId(ids,id){
 if(!ID.test(id))return normalizeIds(ids);
 return normalizeIds([...normalizeIds(ids),id]);
}

export function removeId(ids,id){
 return normalizeIds(ids).filter(item=>item!==id);
}
