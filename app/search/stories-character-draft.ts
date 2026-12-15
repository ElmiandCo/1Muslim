export type StoryCharacter={id:string;name:string;description:string;personality:string;backstory:string;wardrobe:string};
export const CHARACTER_LIMIT=20;
const clean=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";

export function readCharacters(value:unknown):StoryCharacter[]{
 if(!Array.isArray(value))return [];
 const result:StoryCharacter[]=[];
 const ids=new Set<string>();
 for(const raw of value){
  if(!raw||typeof raw!=="object")continue;
  const id=clean(raw.id,80),name=clean(raw.name,60),description=clean(raw.description,400);
  if(!id||id==="self"||!name||!description||ids.has(id))continue;
  ids.add(id);
  result.push({id,name,description,personality:clean(raw.personality,400),backstory:clean(raw.backstory,400),wardrobe:clean(raw.wardrobe,200)});
  if(result.length===CHARACTER_LIMIT)break;
 }
 return result;
}

// The most recent library wins; legacy project characters only fill missing IDs.
export function mergeCharacters(library:unknown,legacy:unknown):StoryCharacter[]{
 return readCharacters([...readCharacters(library),...readCharacters(legacy)]);
}

export function readLibrary(raw:string|null):StoryCharacter[]{
 try{return readCharacters(raw?JSON.parse(raw):[])}catch{return []}
}

export function characterLibraryKey(memberId:string):string{
 return "1muslim:stories:character-library:session:v1:"+memberId;
}

export function nextCharacterName(characters:StoryCharacter[]):string{
 const names=new Set(characters.map(c=>c.name.toLowerCase()));
 for(let n=1;n<=CHARACTER_LIMIT+1;n++)if(!names.has("character "+n))return "Character "+n;
 return "New character";
}

export function characterDirection(character:StoryCharacter):string{
 return [character.name+": "+character.description,character.personality&&"Personality: "+character.personality,character.backstory&&"Backstory: "+character.backstory,character.wardrobe&&"Wardrobe: "+character.wardrobe].filter(Boolean).join(". ");
}

export function characterPortraitPrompt(character:StoryCharacter):string{
 const prefix="One original fictional character portrait, consistent outfit, neutral background. Follow HudHud's image advisory. ";
 const brief=[character.description,character.wardrobe&&"Wardrobe: "+character.wardrobe].filter(Boolean).join(". ");
 return (prefix+brief).slice(0,600);
}

export function parseCharacterBrief(raw:unknown) {
 const description=typeof raw==="string"?raw.trim().slice(0,400):"";
 // Only extract a clearly delimited name. Never guess from free-form prose.
 const match=description.match(/^(?:named\s+|called\s+|name\s*:\s*)([\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .’'-]{0,59}?)(?:\s*[,;:\n]\s*|\s+(?=who\b|with\b)|$)([\s\S]*)$/iu);
 if(!match)return {name:"",description};
 const name=match[1].trim(),brief=match[2].trim();
 // Without a delimiter, a multiword natural-language phrase could be a description.
 if(!brief&&!/^name\s*:/i.test(description)&&/\s/u.test(name))return {name:"",description};
 // A name-only prompt still needs a description before a portrait can be requested.
 return {name,description:brief};
}

// Remove only the preview that actually failed or was approved; preserve newer generations.
export function discardPortraitPreview<T extends {src:string}>(previews:Record<string,T>,id:string,src:string):Record<string,T>{
 if(!Object.hasOwn(previews,id)||previews[id].src!==src)return previews;
 const next={...previews};delete next[id];return next;
}
