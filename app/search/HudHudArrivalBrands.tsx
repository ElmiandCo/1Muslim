import Link from "next/link";
import NewsLogo from "../components/NewsLogo";
import OneShopLogo from "../components/OneShopLogo";

/** Only the visible logo controls consume interaction, not the surrounding pane. */
export default function HudHudArrivalBrands({onShop,onNews}:{onShop:()=>void;onNews:()=>void}){
 return <span className="hhArrivalBrands" data-arrival-brands="1Shop 1News" role="group" aria-label="Explore 1Muslim">
  <Link href="/shop" prefetch={false} data-brand="shop" aria-label="Open 1Shop" onPointerDown={event=>event.stopPropagation()}
   onClick={event=>{event.stopPropagation();onShop()}}><OneShopLogo size={150} decorative/></Link>
  <Link href="/qibla/newsroom" prefetch={false} data-brand="news" aria-label="Open 1News" onPointerDown={event=>event.stopPropagation()}
   onClick={event=>{event.stopPropagation();onNews()}}><NewsLogo size={150} decorative/></Link>
 </span>;
}
