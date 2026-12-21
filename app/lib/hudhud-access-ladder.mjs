/** The allowance is an account lifetime total, not a client balance or monthly refill.
 * Guest cookies and signed-in accounts have separate server-owned usage keys.
 * Only verified membership_access can add the lifetime 100-response benefit.
 */
export const HUDHUD_ACCESS_LIMITS=Object.freeze({guest:10,member:50,security:150,unlimited:null});
export function hudHudAccessTier(signedIn,securityAccess,premium){
 return premium===true&&signedIn===true?"unlimited":signedIn!==true?"guest":securityAccess===true?"security":"member";
}
export function hudHudQuota(tier,turnsUsed){
 if(!Object.prototype.hasOwnProperty.call(HUDHUD_ACCESS_LIMITS,tier))throw Error("Invalid HudHud access tier");
 const allowance=HUDHUD_ACCESS_LIMITS[tier];
 if(allowance!==null&&(!Number.isSafeInteger(turnsUsed)||turnsUsed<0))throw Error("Invalid HudHud usage");
 const remaining=allowance===null?null:Math.max(0,allowance-turnsUsed);
 return {accessTier:tier,allowance,remaining,limitReached:remaining===0};
}
export function hudHudLimitOffer(tier){
 if(tier==="guest")return {heading:"Your 10 guest responses are complete",message:"Sign in free to receive 50 HudHud responses on your account.",href:"/auth?next=%2Fsearch",cta:"Sign in for 50 responses"};
 if(tier==="member")return {heading:"Your 50 free responses are complete",message:"One-time $1 lifetime Security Access adds 100 responses, for a total of 150. A verified sponsored place gives the same benefit when available.",href:"/membership?plan=security",cta:"Explore $1 lifetime access"};
 if(tier==="security")return {heading:"Your 150 responses are complete",message:"Choose HudHud Unlocked or Pro for unlimited conversations and presentations during your active subscription, subject to service availability.",href:"/membership?plan=unlocked",cta:"Explore unlimited HudHud"};
 return null;
}
export function verifiedHudHudQuota(payload){
 if(!payload||typeof payload!=="object")return null;
 const {accessTier,allowance,remaining}=payload;
 if(!Object.prototype.hasOwnProperty.call(HUDHUD_ACCESS_LIMITS,accessTier)||allowance!==HUDHUD_ACCESS_LIMITS[accessTier])return null;
 if(allowance===null?remaining!==null:(!Number.isSafeInteger(remaining)||remaining<0||remaining>allowance))return null;
 return {accessTier,allowance,remaining,limitReached:remaining===0};
}
