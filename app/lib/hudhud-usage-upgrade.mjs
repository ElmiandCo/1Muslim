// UI only. Stripe session ownership, payment and entitlement are checked by server routes.
export const HUDHUD_MEMBERSHIP_ACTIVE="1muslim:hudhud-membership-active";
export const HUDHUD_PAYMENT_CHECK_MS=3500;
export const HUDHUD_PAYMENT_MAX_CHECKS=8;
export const isUpgradePlan=plan=>plan==="unlocked"||plan==="pro";
export const isCheckoutId=id=>typeof id==="string"&&/^cs_(?:test|live)_[A-Za-z0-9]{8,}$/.test(id);
export function checkoutOffer(payload,plan){
 if(!isUpgradePlan(plan)||!payload||payload.mode!=="subscription"||payload.currency!=="usd"||
  !Number.isSafeInteger(payload.amountCents)||payload.amountCents<=0||typeof payload.url!=="string")return null;
 // Exact HTTPS origin/path; reject userinfo, lookalike hosts and custom ports.
 const match=payload.url.match(/^https:\/\/checkout\.stripe\.com\/(?:[cg]\/)?pay\/(cs_(?:test|live)_[A-Za-z0-9]{8,})(?:[?#][^\s\\]*)?$/);
 if(!match||/[\u0000-\u0020\u007f]/.test(payload.url))return null;
 return {plan,sessionId:match[1],url:payload.url,amountCents:payload.amountCents};
}
export function parseUpgradeCatalog(data){
 if(!data||typeof data.enabled!=="boolean"||!Array.isArray(data.plans)||data.plans.length!==2)return null;
 const plans=data.plans.filter(p=>p&&isUpgradePlan(p.id)&&Number.isSafeInteger(p.cents)&&p.cents>0&&p.interval===(p.id==="pro"?"year":"month")&&(p.id==="pro"?p.firstMonthCents==null:Number.isSafeInteger(p.firstMonthCents)&&p.firstMonthCents>0&&p.firstMonthCents<p.cents));
 if(plans.length!==2||new Set(plans.map(p=>p.id)).size!==2||data.currency!=="usd")return null;
 return {enabled:data.enabled,reason:typeof data.reason==="string"?data.reason:"",plans};
}
export function paidUpgradeConfirmed(session,member,usage,expected){
 return isUpgradePlan(expected)&&session?.status==="paid"&&session.plan===expected&&
  member?.unlocked===true&&member.plan===expected&&member.subscriptionStatus==="active"&&
  usage?.signedIn===true&&usage.unlocked===true&&usage.accessTier==="unlimited"&&usage.allowance===null&&usage.remaining===null;
}
export function upgradeCongratulations(plan){
 if(!isUpgradePlan(plan))return "";
 return "Alhamdulillah! MashaAllah, your "+(plan==="pro"?"annual HudHud Pro":"monthly HudHud Unlocked")+
  " membership is confirmed. Enjoy unlimited HudHud during your active subscription. BarakAllahu feek! Let's keep exploring.";
}
