/** Same canonical private collection used by Files and presentation exports. */
export const PRIVATE_COLLECTION_BUCKET="hudhud-private-collections";
export const PRIVATE_UPLOAD_MAX_BYTES=3*1024*1024;
export const PRIVATE_COLLECTION_MAX_BYTES=67108863;
const extensions=Object.freeze({"image/png":".png","image/jpeg":".jpg","video/mp4":".mp4","text/plain":".txt","audio/mp4":".m4a","audio/webm":".webm","audio/ogg":".ogg","audio/wav":".wav"});
export function privateMediaType(v){
 if(typeof v!=="string")return null;
 const t=v.split(";")[0].trim().toLowerCase();
 return Object.hasOwn(extensions,t)?t:null;
}
export function privateMediaExtension(v){const t=privateMediaType(v);return t?extensions[t]:null}
export function validPrivateItemId(v){return typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v)}
export function privateObjectPath(owner,id,type){
 const ext=privateMediaExtension(type);
 return validPrivateItemId(owner)&&validPrivateItemId(id)&&ext?owner+"/"+id+ext:null;
}
export function privateMediaName(input,type){
 const ext=privateMediaExtension(type);if(!ext||typeof input!=="string")return null;
 const clean=input.normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,"").replace(/[\\/]/g,"_").trim();
 const stem=(clean.replace(/\.[a-zA-Z0-9]{1,12}$/,"").trim()||"Private file").replace(/^\.+/,"")||"Private file";
 return Array.from(stem).slice(0,100).join("")+ext;
}
