/** Merchant-published video must be reviewed and bound to the exact listing.
 * A public link or a moderated poster alone does not establish permission
 * or suitability to autoplay a third-party clip. */
export function approvedShopProductVideo(raw,productUrl,reviewed){
 try{
  if(typeof raw!=="string"||!raw||raw.length>1500||!reviewed||typeof reviewed!=="object")return null;
  const product=new URL(productUrl),url=new URL(raw,product.origin);
  if(product.protocol!=="https:"||product.username||product.password||product.port||
    url.protocol!=="https:"||url.username||url.password||url.port||url.hash)return null;
  if(!((url.hostname===product.hostname&&url.pathname.startsWith("/cdn/shop/videos/"))||
    (url.hostname==="cdn.shopify.com"&&url.pathname.startsWith("/videos/c/o/v/"))))return null;
  if(!/\.(?:mp4|webm)$/i.test(url.pathname)||Array.from(url.searchParams.keys()).some(k=>k!=="v"))return null;
  return Object.hasOwn(reviewed,productUrl)&&reviewed[productUrl]===url.href?url.href:null;
 }catch{return null}
}
