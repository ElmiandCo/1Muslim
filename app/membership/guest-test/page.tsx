import Link from "next/link";
import {notFound} from "next/navigation";
import GuestCheckoutTest from "./GuestCheckoutTest";
import {guestTestPreviewEnabled} from "../../../lib/server/membership-guest-test.mjs";
import "../membership-product.css";
export const dynamic="force-dynamic";
export const metadata={title:"Guest payment test | 1Muslim.Live",robots:{index:false,follow:false}};
export default function GuestCheckoutTestPage(){
 if(!guestTestPreviewEnabled(process.env))notFound();
 return <main className="mp-page mp-checkoutPage">
  <header className="mp-header"><Link href="/membership">← Membership</Link><span className="mp-brand">1Muslim<span>.Live</span></span><span className="mp-secureLabel">TEST ONLY</span></header>
  <section className="mp-mainHero"><div className="mp-kicker">ISOLATED GUEST CHECKOUT</div><h1>Try checkout safely.</h1><p>Payment testing without signing in or touching live member data.</p></section>
  <GuestCheckoutTest/>
 </main>;
}
