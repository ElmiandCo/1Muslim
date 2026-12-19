
import Link from "next/link";
import SponsorProduct from "./SponsorProduct";
import "../membership-product.css";
export const metadata={title:"Sponsor lifetime access | 1Muslim.Live",description:"Give or claim a sponsored $1 lifetime Security Access place."};
export default function SponsorPage(){
 return <main className="mp-page">
  <header className="mp-header"><Link href="/membership">← Membership</Link><Link href="/search" className="mp-brand">1Muslim<span>.Live</span></Link><Link href="/auth?next=%2Fmembership%2Fsponsor">Sign in ↗</Link></header>
  <SponsorProduct/>
  <footer className="mp-footer">1Muslim.Live · Secure payments by Stripe · No subscription or cash withdrawal from the sponsor pool.</footer>
 </main>;
}
