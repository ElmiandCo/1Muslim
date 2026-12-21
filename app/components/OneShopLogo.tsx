/** Original owner-approved black-and-gold artwork; canonical local asset. */
export const ONE_SHOP_LOGO_SRC="/assets/1shop-logo.png";
export default function OneShopLogo({size=150,decorative=false}:{size?:number;decorative?:boolean}){
 return <img src={ONE_SHOP_LOGO_SRC} alt={decorative?"":"1Shop"} aria-hidden={decorative||undefined}
  width={size} height={Math.round(size*.6)} decoding="async"
  data-one-shop-logo="wordmark" style={{display:"inline-block",verticalAlign:"middle",width:size,maxWidth:"100%",height:"auto",aspectRatio:"5 / 3",objectFit:"contain",objectPosition:"center",background:"#fff",borderRadius:4,flexShrink:0}}/>;
}
