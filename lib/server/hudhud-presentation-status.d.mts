export type HudHudPresentationStatus={id:string;stage:"queued"|"rendering"|"verifying"|"ready"|"failed"|"cancelled"|"unavailable";format:"landscape"|"story"|"square";revision:number;percent:100|null;itemId?:string};
export function readHudHudPresentationStatus(input:{accessToken:string;jobId:string},deps:{
 verifyUser:(token:string)=>Promise<{id:string;is_anonymous?:boolean}|null>;
 readJob:(ownerId:string,jobId:string)=>Promise<unknown>;
 findActiveItem:(ownerId:string,itemId:string)=>Promise<unknown>;
}):Promise<{kind:"unauthorized"|"not-found"}|{kind:"status";status:HudHudPresentationStatus}>;
export function isHudHudPresentationSameOrigin(origin:string|null,requestUrl:string):boolean;
export function cancelHudHudPresentation(input:{accessToken:string;jobId:string},deps:{
 verifyUser:(token:string)=>Promise<{id:string;is_anonymous?:boolean}|null>;
 readJob:(ownerId:string,jobId:string)=>Promise<unknown>;
 cancelJob:(ownerId:string,jobId:string,revision:number)=>Promise<unknown>;
}):Promise<{kind:"unauthorized"|"not-found"|"conflict"}|{kind:"status";status:HudHudPresentationStatus}>;

export function listHudHudPresentationStatuses(input:{accessToken:string},deps:{
 verifyUser:(token:string)=>Promise<{id:string;is_anonymous?:boolean}|null>;
 listJobIds:(ownerId:string)=>Promise<unknown>;
 readJob:(ownerId:string,jobId:string)=>Promise<unknown>;
 findActiveItem:(ownerId:string,itemId:string)=>Promise<unknown>;
}):Promise<{kind:"unauthorized"}|{kind:"list";jobs:HudHudPresentationStatus[]}>;
