export type SponsorIntent="give"|"receive";
export type SponsorPoolAvailability={enabled?:boolean;available?:number|null};
export type SponsorSpring={position:number;velocity:number};
export function parseSponsorIntent(value:string|null|undefined):SponsorIntent;
export function canClaimSponsoredAccess(pool:SponsorPoolAvailability|null|undefined):boolean;
export function sponsorDragPose(dx:number,dy:number,width:number):{yaw:number;pitch:number};
export function sponsorReleaseTarget(anchor:number,dx:number,velocity:number,width:number):number;
export function stepSponsorSpring(state:SponsorSpring,target:number,elapsedMs:number):SponsorSpring;
export function isSponsorSpringResting(state:SponsorSpring,target:number):boolean;

export function adjustSponsorCount(current:number,delta:number|"reset"):number;
