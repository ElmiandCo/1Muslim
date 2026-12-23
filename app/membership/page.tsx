import Link from "next/link";
import MembershipCheckoutPreview from "./MembershipCheckoutPreview";
import "./membership-product.css";
export const metadata={title:"Membership | 1Muslim.Live",description:"Choose lifetime Security Access, HudHud Unlocked or Pro."};
export default function MembershipPage(){
 return <main className="mp-page mp-checkoutPage">
  <header className="mp-header"><Link href="/search" aria-label="Back to 1Muslim">← Explore</Link><Link href="/search" className="mp-brand">1Muslim<span>.Live</span></Link><span className="mp-secureLabel">Secure</span></header>
  <section className="mp-mainHero"><div className="mp-kicker">HUDHUD MEMBERSHIP</div><h1>Choose your access.</h1><p>One community. Three ways to belong.</p></section>
  <MembershipCheckoutPreview/>
  <footer className="mp-footer">Secure payment by Stripe · Verified membership activation · <Link href="/terms">Terms</Link></footer>
 </main>;
}
