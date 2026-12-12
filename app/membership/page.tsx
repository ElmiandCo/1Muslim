
import Link from "next/link";
import MembershipCheckoutPreview from "./MembershipCheckoutPreview";
import "./membership-product.css";
export const metadata={title:"Membership | 1Muslim.Live",description:"Choose lifetime Security Access, HudHud Unlocked or Pro."};
export default function MembershipPage(){
 return <main className="mp-page">
  <header className="mp-header"><Link href="/search">← Explore</Link><Link href="/search" className="mp-brand">1Muslim<span>.Live</span></Link><Link href="/auth?next=%2Fmembership">Sign in ↗</Link></header>
  <section className="mp-mainHero"><div className="mp-kicker">HUDHUD · 1MUSLIM</div><h1>Make it yours.</h1><p>Choose the access that fits your journey. Lifetime membership starts at $1. Unlock more HudHud with a monthly or annual plan, or continue exploring for free.</p></section>
  <MembershipCheckoutPreview/>
  <footer className="mp-footer">Secure payment by Stripe · Membership only activates after verified payment or a verified sponsored place. <Link href="/terms">Terms</Link></footer>
 </main>;
}
