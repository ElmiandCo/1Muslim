import type {DriveItem} from "./drive-browser-model";
import type {HudHudVisualAttachment} from "./hudhud-visual-media";
export type PrivateFileDestination="hudhud"|"stories";
export type PrivateFileSource={kind:"device";file:File}|{kind:"cloud";item:DriveItem};
export const PRIVATE_FILE_HANDOFF_TTL:number;
export function visualFileAllowed(type:unknown,bytes:unknown):boolean;
export function validFileSource(source:unknown):source is PrivateFileSource;
export type LeaseOptions={now?:()=>number;schedule?:(fn:()=>void,ms:number)=>ReturnType<typeof setTimeout>;unschedule?:(id:ReturnType<typeof setTimeout>)=>void};
export function createPrivateFileHandoff(options?:LeaseOptions):{stage:(owner:string,destination:PrivateFileDestination,nonce:string,source:PrivateFileSource)=>boolean;take:(owner:string,destination:PrivateFileDestination,nonce:string)=>PrivateFileSource|null;clear:()=>void};
export const privateFileHandoff:ReturnType<typeof createPrivateFileHandoff>;
export type PrivateVisualRequest={take:()=>{owner:string;media:HudHudVisualAttachment}|null;cancel:()=>void};
export function createPrivateVisualRequest(owner:string,media:HudHudVisualAttachment,options?:LeaseOptions):PrivateVisualRequest;
export function privateVisualPayload(owner:string,message:string,media:HudHudVisualAttachment,responseLanguage?:string):{message:string;query:string;history:never[];chat:boolean;media:HudHudVisualAttachment;mediaOwner:string;mediaConsent:boolean;responseLanguage:string};

export type PrivateVisualSubmission={signal:AbortSignal;result:Promise<boolean>;settle:(ok:boolean)=>void};
export function createPrivateVisualSubmission(signal:AbortSignal,onAbort:()=>void):PrivateVisualSubmission;
