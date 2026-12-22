export type GuestTestPlan="security"|"unlocked"|"pro";
export const GUEST_TEST_PLANS:Readonly<Record<GuestTestPlan,Readonly<{cents:number;interval:"month"|"year"|null;firstCents:number}>>>;
export function guestTestPreviewEnabled(env:Record<string,string|undefined>):boolean;
export function guestTestKeyAllowed(env:Record<string,string|undefined>):boolean;
export function guestTestPlan(value:unknown):GuestTestPlan|null;
export function guestTestSessionState(session:unknown,claimHash:string):{state:"expired"|"pending"|"paid";plan:GuestTestPlan;amountCents:number;testMode:true}|null;

export type GuestTestReceiptProof={claimHash?:string|null;accountFingerprint?:string|null;verifiedEmail?:string|null;recoveryMatches?:boolean};
export function guestTestReceiptLink(session:unknown,proof?:GuestTestReceiptProof):({state:"expired"|"pending"|"paid";plan:GuestTestPlan;amountCents:number;testMode:true;linked:boolean;conflict:boolean;canLink:boolean;access:"lifetime"|"unlimited"|null})|null;
