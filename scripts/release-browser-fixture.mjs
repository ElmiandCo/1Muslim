// Release-only synthetic inputs. Never import from app/ or publish as listings.
export function loopbackOrigin(raw){
 const u=new URL(raw);
 if(u.protocol!=="http:"||u.hostname!=="127.0.0.1"||!u.port||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("Browser smoke requires an explicit http://127.0.0.1:PORT origin");
 return u.origin;
}
export function releaseShopFixture(now=Date.now()){
 return {products:[1,2,3].map(n=>({
  title:"Fixture Black Jersey Hijab "+n,merchant:"Haute Hijab",
  productUrl:"https://www.hautehijab.com/products/release-fixture-"+n,
  imageUrl:"https://www.hautehijab.com/cdn/shop/files/release-fixture-"+n+".png",
  price:"USD "+(10+n*5)+".00",availability:"In stock",checkedAt:new Date(now).toISOString(),comparison:null
 }))};
}
// Generated 24x24 PNG; served exclusively through browser interception.
export const fixturePngBase64="iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAAIklEQVR4nGN084thoAZgooopowaNGjRq0KhBowaNGkQRAAAUCwEg1tjd9gAAAABJRU5ErkJggg==";
export function allowedLocalRead(origin,raw,method){
 const u=new URL(raw);
 return u.origin===origin&&["GET","HEAD"].includes(method)&&!u.username&&!u.password&&
  (u.pathname==="/"||u.pathname==="/search"||u.pathname.startsWith("/_next/static/"));
}

// The submitted budgeted query is distinct from the canonical HomeShopExplore
// Newest/Hottest category requests. Keep the allowlist bounded to those lanes.
export const releaseShopRequestedQuery="shop for black hijab under $50";
const releaseShopBackgroundQueries=new Set([
 "shop for prayer mat","shop for Quran","shop for hijab","shop for Quran stand",
 "shop for prayer beads","shop for prayer clothing","shop for abaya",
 "shop for Islamic learning","shop for Islamic decor","shop for Islamic book",
 "shop for Islamic gift","shop for niqab"
]);
export function releaseShopRequestKind(method,query){
 if(method!=="GET")return "unexpected";
 if(query===releaseShopRequestedQuery)return "requested";
 return releaseShopBackgroundQueries.has(query)?"background":"unexpected";
}
