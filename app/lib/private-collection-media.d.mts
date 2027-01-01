export const PRIVATE_COLLECTION_BUCKET:string;
export const PRIVATE_UPLOAD_MAX_BYTES:number;
export const PRIVATE_COLLECTION_MAX_BYTES:number;
export function privateMediaType(v:unknown):string|null;
export function privateMediaExtension(v:unknown):string|null;
export function validPrivateItemId(v:unknown):v is string;
export function privateObjectPath(owner:unknown,id:unknown,type:unknown):string|null;
export function privateMediaName(input:unknown,type:unknown):string|null;
