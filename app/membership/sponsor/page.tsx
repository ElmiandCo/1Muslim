
import SponsorProduct from "./SponsorProduct";
import "../membership-product.css";
export const metadata={title:"Sponsor lifetime access | 1Muslim.Live",description:"Give or claim a sponsored $1 lifetime Security Access place."};
export default function SponsorPage(){
 return <main className="mp-page mp-sponsorPage">
  <SponsorProduct/>
  <footer className="mp-footer">1Muslim.Live · Secure payments by Stripe</footer>
 </main>;
}
