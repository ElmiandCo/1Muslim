export type HudHudPresentationStatus={id:string;stage:"queued"|"rendering"|"verifying"|"ready"|"failed"|"cancelled"|"unavailable";format:"landscape"|"story"|"square";revision:number;percent:100|null;itemId?:string};
export function readHudHudPresentationStatus(input:{accessToken:string;jobId:string},deps:{
 verifyUser:(token:string)=>Promise<{id:string;is_anonymous?:boolean}|null>;
 readJob:(ownerId:string,jobId:string)=>Promise<unknown>;
 findActiveItem:(ownerId:string,itemId:string)=>Promise<unknown>;
}):Promise<{kind:"unauthorized"|"not-found"}|{kind:"status";status:HudHudPresentationStatus}>;
