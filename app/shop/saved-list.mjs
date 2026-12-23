// Browser-local saved references; never persist prices, stock or order claims.
// Match the existing public merchant allowlist before rendering stored links.
const stores=Object.freeze({
 "www.hautehijab.com":"Haute Hijab","veiled.com":"Veiled","www.islamicplace.com":"The Islamic Place",
 "furqaanbookstore.com":"Furqaan Bookstore","darussalamus.com":"Darussalam US","handmadepalestine.com":"Handmade Palestine",
 "www.mybatua.com":"MyBatua","www.mymodefa.com":"Modefa","www.learningroots.us":"Learning Roots USA","www.mysalahmat.com":"My Salah Mat"
});
export const MAX_SAVED=100;
function reference(value){
 if(!value||typeof value.productUrl!=="string"||value.productUrl.length>600||/[\\\s]/.test(value.productUrl))return null;
 let url;try{url=new URL(value.productUrl)}catch{return null}
 if(url.protocol!=="https:"||url.username||url.password||url.port||url.search||url.hash||
  !Object.hasOwn(stores,url.hostname)||!/^\/products\/[a-z0-9][a-z0-9_-]{0,155}$/i.test(url.pathname)||url.href!==value.productUrl)return null;
 if(typeof value.title!=="string"||!value.title.trim()||value.title.length>500||value.merchant!==stores[url.hostname])return null;
 const checkedAt=typeof value.checkedAt==="string"&&value.checkedAt.length<=40&&Number.isFinite(Date.parse(value.checkedAt))?value.checkedAt:"";
 let imageUrl=null;
 if(checkedAt&&typeof value.imageUrl==="string"&&value.imageUrl.length<=1500){
  try{const img=new URL(value.imageUrl);
   if(img.protocol==="https:"&&!img.username&&!img.password&&!img.port&&!img.hash&&
    ((img.hostname===url.hostname&&img.pathname.startsWith("/cdn/shop/"))||(img.hostname==="cdn.shopify.com"&&img.pathname.startsWith("/s/files/")))&&
    /\.(?:jpe?g|webp|png|avif)$/i.test(img.pathname)&&Array.from(img.searchParams.keys()).every(k=>["v","width","height","crop","format"].includes(k)))imageUrl=img.href;
  }catch{}
 }
 return {productUrl:url.href,title:value.title.trim(),merchant:stores[url.hostname],imageUrl,checkedAt};
}
export function parseSavedList(raw){
 if(typeof raw!=="string"||raw.length>300000)return [];
 try{
  const data=JSON.parse(raw);if(!Array.isArray(data))return [];
  const rows=[],seen=new Set();
  for(const item of data.slice(0,MAX_SAVED)){
   const product=reference(item);
   if(!product||seen.has(product.productUrl)||!(item.liked===true||item.toBuy===true))continue;
   seen.add(product.productUrl);rows.push({...product,liked:item.liked===true,toBuy:item.toBuy===true});
  }return rows;
 }catch{return []}
}
export function changeSavedList(rows,product,kind,enabled){
 if(!["liked","toBuy"].includes(kind)||typeof enabled!=="boolean")return null;
 const entry=reference(product);if(!entry)return null;
 const index=rows.findIndex(row=>row.productUrl===entry.productUrl);
 if(index<0&&!enabled)return rows;
 if(index<0&&rows.length>=MAX_SAVED)return null;
 const previous=index>=0?rows[index]:{liked:false,toBuy:false};
 const updated={...entry,liked:previous.liked,toBuy:previous.toBuy,[kind]:enabled};
 if(!updated.liked&&!updated.toBuy)return rows.filter(row=>row.productUrl!==entry.productUrl);
 if(index<0)return [updated,...rows];
 return rows.map((row,i)=>i===index?updated:row);
}
export function savedImage(row,now=Date.now()){
 const checked=Date.parse(row.checkedAt);
 return row.imageUrl&&Number.isFinite(checked)&&checked<=now&&now-checked<=86400000?row.imageUrl:null;
}
export function matchingSaved(rows,kind,query){
 const q=query.trim().toLowerCase().slice(0,140);
 return rows.filter(row=>row[kind]&&(!q||(row.title+" "+row.merchant).toLowerCase().includes(q)));
}
