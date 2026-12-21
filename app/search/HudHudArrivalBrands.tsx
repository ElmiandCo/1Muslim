import NewsLogo from "../components/NewsLogo";
import OneShopLogo from "../components/OneShopLogo";

/** Decorative family marks share the spoken brand's lifetime. No extra timer. */
export default function HudHudArrivalBrands(){
 return <span className="hhArrivalBrands" data-arrival-brands="1Shop 1News" aria-hidden="true">
  <span data-brand="shop"><OneShopLogo size={150}/></span>
  <span data-brand="news"><NewsLogo size={150}/></span>
 </span>;
}
