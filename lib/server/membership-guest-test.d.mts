export type GuestTestPlan="security"|"unlocked"|"pro";
export const GUEST_TEST_PLANS:Readonly<Record<GuestTestPlan,Readonly<{cents:number;interval:"month"|"year"|null;firstCents:number}>>>;
export function guestTestPreviewEnabled(env:Record<string,string|undefined>):boolean;
export function guestTestKeyAllowed(env:Record<string,string|undefined>):boolean;
export function guestTestPlan(value:unknown):GuestTestPlan|null;
export function guestTestSessionState(session:unknown,claimHash:string):{state:"expired"|"pending"|"paid";plan:GuestTestPlan;amountCents:number;testMode:true}|null;
