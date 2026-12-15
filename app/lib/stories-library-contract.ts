export type LibraryCharacter={id:string;name:string;description:string;personality:string;backstory:string;wardrobe:string};
export type LibrarySnapshot={revision:number;characters:LibraryCharacter[]};
const fields={id:80,name:60,description:400,personality:400,backstory:400,wardrobe:200} as const;
export function parseLibrary(value:unknown):LibrarySnapshot|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const input=value as Record<string,unknown>;
 const revision=input.revision;
 if(typeof revision!=="number"||!Number.isSafeInteger(revision)||revision<0||revision>=2147483647||!Array.isArray(input.characters)||input.characters.length>20)return null;
 const ids=new Set<string>(),characters:LibraryCharacter[]=[];
 for(const raw of input.characters){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const source=raw as Record<string,unknown>;
  const item={} as LibraryCharacter;
  for(const field of Object.keys(fields) as (keyof LibraryCharacter)[]){
   const value=source[field];
   if(typeof value!=="string"||value.length>fields[field])return null;
   item[field]=value.trim();
  }
  if(!/^[a-zA-Z0-9-]{1,80}$/.test(item.id)||item.id==="self"||ids.has(item.id)||!item.name||!item.description)return null;
  ids.add(item.id);characters.push(item);
 }
 return {revision,characters};
}
export function matchesLibraryOwner(authenticatedId:string|null,requestedId:string|null):boolean{
 return Boolean(authenticatedId&&requestedId&&authenticatedId===requestedId);
}
