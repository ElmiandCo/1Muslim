export type MembershipPlanId="security"|"unlocked"|"pro";
export type MembershipPlan={
 id:MembershipPlanId;name:string;price:string;amountCents:number;period:string;
 frequency:"payment"|"month"|"year";eyebrow:string;description:string;includes:string[];
 note:string;color:"sage"|"deep"|"gold";image:string;
};
export const membershipPlans:Record<MembershipPlanId,MembershipPlan>={
 security:{
  id:"security",name:"Security Access",price:"$1.00",amountCents:100,period:"one-time · for life",
  frequency:"payment",eyebrow:"STEP INTO ONE MUSLIM",description:"A single admission payment for lifetime basic access.",
  includes:["One-time charge — not a subscription","Basic account and community access","Explore Search and HudHud without interruption"],
  note:"A $1 one-time payment. No recurring charge.",color:"sage",
  image:"https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=1200&q=85"
 },
 unlocked:{
  id:"unlocked",name:"1Muslim Unlocked",price:"$15.99",amountCents:1599,period:"per month",
  frequency:"month",eyebrow:"GO FURTHER WITH HUDHUD",
  description:"More HudHud conversations, submissions, and an expanded member experience.",
  includes:["Additional HudHud requests and submissions","Enhanced creator and exploration benefits","Cancel your monthly renewal whenever you choose"],
  note:"$15.99 every month until canceled. Basic access is separate.",color:"deep",
  image:"https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85"
 },
 pro:{
  id:"pro",name:"1Muslim Pro",price:"$100.00",amountCents:10000,period:"per year",
  frequency:"year",eyebrow:"THE ANNUAL EXPERIENCE",
  description:"Annual premium membership with a clear yearly renewal.",
  includes:["Annual Pro membership benefits","A single $100 yearly billing cycle","Manage renewal and cancellation through account settings"],
  note:"$100 every year until canceled. Security Access is separate.",color:"gold",
  image:"https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1200&q=85"
 }
};
export function membershipPlan(value:string):MembershipPlan|null{
 return Object.prototype.hasOwnProperty.call(membershipPlans,value)?
  membershipPlans[value as MembershipPlanId]:null;
}
