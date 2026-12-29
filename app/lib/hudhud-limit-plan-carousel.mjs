/** Presentation-only choices. Server-side quota and Stripe checkout own all
 * balances, price eligibility, fulfillment and payment authorization. */
export const HUDHUD_LIMIT_PLAN_CARDS=Object.freeze([
 Object.freeze({id:"free",title:"Free 1Muslim ID",price:"$0",period:"No payment",badge:"Start here",
   description:"Sign in to use 50 HudHud responses on your account.",
   features:["50 total account responses","Keep exploring with your 1Muslim ID","No card required"],
   href:"/auth?next=%2Fsearch",cta:"Sign in or join free"}),
 Object.freeze({id:"security",title:"Security Access",price:"$1",period:"One-time · lifetime",badge:"Keep going",
   description:"Add 100 HudHud responses to your free account, for 150 total.",
   features:["Lifetime Security Access","150 total HudHud responses","No recurring charge"],
   href:"/membership?plan=security",cta:"Explore lifetime access"}),
 Object.freeze({id:"unlocked",title:"HudHud Unlocked",price:"From $5.99",period:"Eligible first month · then $10.99/month",badge:"Most flexible",
   description:"Unlimited HudHud conversations and presentations while subscribed.",
   features:["Unlimited HudHud while subscribed","Lifetime Security Access included","Cancel future renewals anytime"],
   href:"/membership?plan=unlocked",cta:"Explore monthly access"}),
 Object.freeze({id:"pro",title:"HudHud Pro",price:"$100",period:"Per year · renews annually",badge:"Annual value",
   description:"Unlimited HudHud for a full year during your active subscription.",
   features:["Unlimited HudHud while subscribed","Lifetime Security Access included","Annual billing, $100/year"],
   href:"/membership?plan=pro",cta:"Explore annual access"})
]);
/** Never advertise the exhausted free tier as an upgrade. */
export function hudHudLimitPlanChoices(tier){
 if(tier==="unlimited")return [];
 if(tier==="guest")return HUDHUD_LIMIT_PLAN_CARDS;
 if(tier==="member")return HUDHUD_LIMIT_PLAN_CARDS.slice(1);
 if(tier==="security")return HUDHUD_LIMIT_PLAN_CARDS.slice(2);
 // An unverified tier cannot be presented as guest or as already entitled.
 return HUDHUD_LIMIT_PLAN_CARDS.slice(2);
}
export function hudHudLimitSpokenOffer(tier){
 if(tier==="guest")return "You've reached your guest response limit. Sign in free to continue with 50 account responses, or swipe to explore other options. No payment happens here.";
 if(tier==="member")return "You've reached your current free responses. Your conversation stays right here. Swipe to explore lifetime Security Access or an unlimited plan.";
 if(tier==="security")return "You've reached your current response allowance. You can swipe through unlimited membership options, or close this and return later.";
 return "You've reached your current HudHud allowance. Swipe through the available plans or come back later.";
}
export function hudHudLimitNextPlan(index,change,count){
 if(!Number.isInteger(count)||count<1)return 0;
 return ((Math.max(0,Math.min(count-1,Math.trunc(index)||0))+Math.trunc(change||0))%count+count)%count;
}
