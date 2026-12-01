import Link from "next/link";
import {notFound} from "next/navigation";
import {membershipPlan,membershipPlans,type MembershipPlanId} from "../../plans";
import CheckoutAction from "./CheckoutAction";
import "../../membership-checkout.css";
export function generateStaticParams(){return Object.keys(membershipPlans).map(plan=>({plan}));}
export default async function MembershipCheckoutPage({params}:{params:Promise<{plan:string}>}){
 const {plan:slug}=await params;
 const plan=membershipPlan(slug);
 if(!plan)notFound();
 return <main className={"mcpPage mcp"+plan.color}>
   <header className="mcpHeader">
    <Link href="/membership" className="mcpBack">‹ <span>Memberships</span></Link>
    <Link href="/search" className="mcpBrand">1Muslim<span>.Live</span></Link>
    <Link href="/search" className="mcpClose" aria-label="Close checkout and return home">✕</Link>
   </header>
   <div className="mcpBody">
    <div className="mcpTopline">1MUSLIM · MEMBERSHIP</div>
    <h1>Make it yours.</h1>
    <p className="mcpLead">Review your plan. Keep exploring 1Muslim with or without a purchase.</p>
    <div className="mcpColumns">
     <section className="mcpPlan" aria-label={plan.name+" details"}>
      <div className="mcpImage"><img src={plan.image} alt="" loading="eager" referrerPolicy="no-referrer" />
       <div className="mcpImageShade"/><span>{plan.eyebrow}</span></div>
      <div className="mcpPlanContent">
       <span className="mcpEyebrow">YOUR SELECTED PLAN</span>
       <h2>{plan.name}</h2><p>{plan.description}</p>
       <div className="mcpFeatures">{plan.includes.map(item=><div key={item}><span className="mcpCheck" aria-hidden="true">✓</span>{item}</div>)}</div>
      </div>
     </section>
     <section className="mcpSummary" aria-label="Order summary">
      <div className="mcpEyebrow">ORDER SUMMARY</div>
      <h2>{plan.name}</h2>
      <div className="mcpAmount">{plan.price}<small> {plan.period}</small></div>
      <div className="mcpRule"/>
      <div className="mcpRow"><span>Plan</span><strong>{plan.price}</strong></div>
      <div className="mcpRow"><span>Billing</span><strong>{plan.frequency==="payment"?"One time":plan.frequency==="month"?"Monthly":"Yearly"}</strong></div>
      <div className="mcpRule"/>
      <div className="mcpRow mcpTotal"><span>Due at checkout</span><strong>{plan.price}</strong></div>
      <p className="mcpFine">{plan.note}</p>
      <CheckoutAction plan={plan.id as MembershipPlanId}/>
      <Link href="/search" className="mcpNoThanks">Not now · Return to 1Muslim</Link>
     </section>
    </div>
    <p className="mcpBottomNote">No hidden lockouts. You can continue searching and using available 1Muslim features without making a purchase.</p>
   </div>
  </main>
}
