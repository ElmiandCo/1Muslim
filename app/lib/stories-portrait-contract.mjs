export const isPortraitCharacterId=value=>typeof value==="string"&&/^[a-zA-Z0-9-]{1,80}$/.test(value)&&value!=="self";
export const isPortraitVersion=value=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function parsePortraitSave(value){
 if(!value||typeof value!=="object"||Array.isArray(value)||value.approved!==true||!isPortraitCharacterId(value.character)||!(value.expectedVersion===null||isPortraitVersion(value.expectedVersion))||typeof value.image!=="string"||value.image.length>850000)return null;
 const m=value.image.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
 if(!m||m[2].length%4!==0||m[2].length<16)return null;
 return {character:value.character,expectedVersion:value.expectedVersion,mime:m[1],base64:m[2]};
}
export function readPortraitVersions(value){
 const result={};
 if(!Array.isArray(value))return result;
 for(const row of value.slice(0,20))if(row&&isPortraitCharacterId(row.character_id)&&isPortraitVersion(row.version))Object.defineProperty(result,row.character_id,{value:row.version,enumerable:true,writable:true,configurable:true});
 return result;
}
