// Signed URLs are bearer links. Track a conservative client deadline and never
// carry a link across a conversation/history scope or shorten server enforcement.
export type HomePhotoLink={url:string;scope:string;expiresAt:number};
export const HOME_PHOTO_RENEW_MS=15000;
export function homePhotoLink(url:string,scope:string,startedAt:number,ttlSeconds:number):HomePhotoLink{
 return {url,scope,expiresAt:startedAt+ttlSeconds*1000-5000};
}
export function homePhotoUrl(link:HomePhotoLink|undefined,scope:string,now:number):string|undefined{
 return link&&link.scope===scope&&now<link.expiresAt?link.url:undefined;
}
export function homePhotoNeedsRenewal(link:HomePhotoLink|undefined,scope:string,now:number):boolean{
 return !homePhotoUrl(link,scope,now)||link!.expiresAt-now<=HOME_PHOTO_RENEW_MS;
}
