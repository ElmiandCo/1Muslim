import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ENTRY_TOPICS,ENTRY_ORBIT_TOPICS,ENTRY_ORBIT_STEP,entrySpinStep,entryOrbitDelta,entryOrbitPoint,ENTRY_KAABA_WALLPAPER} from "../app/lib/hudhud-entry-launch.ts";
import {SHOP_HOME_CATEGORIES,SHOP_HOME_FEATURED} from "../app/lib/hudhud-shop-home.ts";
import {AMAZON_COLLECTIONS,AMAZON_ASSOCIATE_TAG,AMAZON_AFFILIATE_DISCLOSURE,amazonCollectionUrl,amazonProductAffiliateUrl} from "../app/lib/one-shop-amazon.ts";
import {hudHudShoppingIntent} from "../app/lib/hudhud-shopping-intent.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("spin is continuous in both directions, wraps around and prefers the real Kaaba stop",()=>{
 assert.equal(ENTRY_ORBIT_TOPICS.length,6);assert.equal(ENTRY_ORBIT_STEP,60);
 assert.equal(entryOrbitDelta(179,-179),2);assert.equal(entryOrbitDelta(-179,179),-2);
 assert.equal(entrySpinStep(0,0,33),0);assert.equal(entrySpinStep(0,0,40),1);
 assert.equal(entrySpinStep(1,0,25),1);assert.equal(entrySpinStep(5,0,-25),-1);
 assert.equal(entrySpinStep(0,0,360),6);
 assert.ok(entryOrbitPoint(2,0,"kaaba",17).x!==entryOrbitPoint(2,0,"kaaba").x);
 const menu=read("app/search/HomeEntryOrbitMenu.tsx"),css=read("app/search/hudhud-entry.css");
 assert.ok(menu.includes("onPointerDown={start} onPointerMove={move}"));
 assert.ok(menu.includes("setPointerCapture(e.pointerId)"));
 assert.ok(menu.includes("suppressClickUntil"));
 assert.ok(menu.includes('strokeWidth="100"'));
 assert.ok(css.includes("touch-action:none!important"));
 assert.ok(css.includes("background:none!important;border:0!important;box-shadow:none!important"));
});
test("every selected feature owns its orb lens photo and credits; photo decodes before a 200ms handoff",()=>{
 const gate=read("app/search/HomeIntroBoundary.tsx"),wall=read("app/search/HomeEntryTopicWallpaper.tsx"),css=read("app/search/hudhud-entry.css");
 assert.ok(gate.includes("chooseManually();setSelectedTopic(topic)"));
 assert.ok(gate.includes("topic={selectedTopic} active={open&&!exiting} showCredit lens"));
 assert.ok(!gate.includes("setPhoto(index)"));
 for(const {id} of ENTRY_TOPICS)assert.ok(wall.includes(id+":["),id);
 assert.ok(wall.includes("img.decode"));
 assert.ok(wall.includes("previous:old.current"));
 assert.ok(wall.includes("displayed.photo.pageUrl"));
 assert.ok(wall.includes("if(!alive)return"));assert.ok(wall.includes("state.current?.topic===topic"));assert.ok(wall.includes("peekHudHudShopPreview"));
 assert.ok(css.includes("hhEntryWallpaperIn .2s"));
 assert.ok(ENTRY_KAABA_WALLPAPER.pageUrl.includes("Kaaba_at_night_in_2024.jpg"));
});
test("shop landing has all supported categories and bounded verified mixed results",()=>{
 assert.equal(SHOP_HOME_CATEGORIES.length,17);assert.equal(SHOP_HOME_FEATURED.length,3);
 for(const item of SHOP_HOME_CATEGORIES)assert.ok(hudHudShoppingIntent("shop for "+item.query),item.query);
 const home=read("app/search/HudHudShopHome.tsx"),stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.ok(home.includes("SHOP_HOME_FEATURED.map"));
 assert.ok(home.includes("useHudHudShopResults"));
 assert.ok(home.includes("initialProductUrl={selection.productUrl}"));
 assert.ok(stack.includes("entryShop?<HudHudShopHome"));
 assert.ok(!stack.includes('onIdlePhotoQuery("Shop for prayer mats")'));
});

test("Amazon collections are bounded editorial links with the approved tracking ID",()=>{
 assert.equal(AMAZON_ASSOCIATE_TAG,"1muslimshop-20");
 assert.equal(AMAZON_AFFILIATE_DISCLOSURE,"As an Amazon Associate I earn from qualifying purchases.");
 assert.equal(AMAZON_COLLECTIONS.length,13);
 assert.equal(new Set(AMAZON_COLLECTIONS.map(x=>x.id)).size,AMAZON_COLLECTIONS.length);
 for(const item of AMAZON_COLLECTIONS){
  const url=new URL(amazonCollectionUrl(item.id));
  assert.equal(url.origin,"https://www.amazon.com");
  assert.equal(url.pathname,"/s");
  assert.equal(url.searchParams.get("tag"),AMAZON_ASSOCIATE_TAG);
  assert.equal(url.searchParams.get("k"),item.query);
  assert.deepEqual([...url.searchParams.keys()].sort(),["k","tag"]);
  assert.ok(item.tip.length>20);
  assert.ok(!("price" in item)&&!("imageUrl" in item)&&!("availability" in item));
 }
 assert.equal(amazonCollectionUrl("https://example.com/?tag=wrong"),null);
 assert.equal(amazonCollectionUrl("private user query"),null);
 const home=read("app/search/HudHudShopHome.tsx");
 assert.ok(home.includes("AMAZON_AFFILIATE_DISCLOSURE"));
 assert.ok(home.includes('rel="sponsored noopener"'));
 assert.ok(home.includes("Paid link"));
 assert.ok(home.includes("not individually reviewed listings"));
 assert.ok(home.includes("<AmazonCollections filter={filter}"));
 assert.ok(home.includes("useHudHudShopResults"));
 assert.ok(!home.includes("Checking stores…"));
 assert.ok(home.includes("<AmazonBuyNow/>"));
 assert.ok(!home.includes("Browse on Amazon"));
 assert.ok(!home.includes("Shop now on Amazon")&&!home.includes("Buy on Amazon")&&!home.includes("Shop on Amazon"));
});

test("merchant-specific Amazon CTA accepts only direct US product destinations",()=>{
 const valid=amazonProductAffiliateUrl("https://www.amazon.com/Example/dp/B00003CWT6?tag=other-20","Amazon");
 assert.equal(valid,"https://www.amazon.com/dp/B00003CWT6?tag=1muslimshop-20");
 assert.equal(amazonProductAffiliateUrl("https://amazon.com/gp/product/B00003CWT6","Amazon.com"),valid);
 for(const url of ["http://www.amazon.com/dp/B00003CWT6","https://amazon.com.example.org/dp/B00003CWT6","https://www.amazon.com/s?k=books","https://www.amazon.com/dp/short","https://user@amazon.com/dp/B00003CWT6","https://amazon.com:8443/dp/B00003CWT6"])assert.equal(amazonProductAffiliateUrl(url,"Amazon"),null,url);
 assert.equal(amazonProductAffiliateUrl("https://www.amazon.com/dp/B00003CWT6","Other store"),null);
 const hero=read("app/search/HudHudShopHero.tsx");
 const mark=read("app/components/AmazonBuyNow.tsx");
 const logo=readFileSync(new URL("../public/assets/amazon/amazon-logo.png",import.meta.url));
 assert.ok(hero.includes("<AmazonBuyNow/>"));
 assert.ok(!hero.includes("Available at Amazon"));
 assert.ok(!hero.includes("Shop now on Amazon")&&!hero.includes("Buy on Amazon")&&!hero.includes("Shop on Amazon"));
 assert.ok(hero.includes("Shop at "));
 assert.ok(hero.includes("sponsored noopener noreferrer"));
 assert.ok(hero.includes("AMAZON_AFFILIATE_DISCLOSURE"));
 assert.ok(hero.includes('href={amazonHref||product.productUrl}'));
 assert.ok(mark.includes('alt="Amazon"')&&mark.includes("Buy now")&&mark.includes('AMAZON_LOGO_SRC="/assets/amazon/amazon-logo.png"'));
 assert.equal(logo.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
 assert.equal(amazonProductAffiliateUrl("https://www.amazon.com/dp/B00003CWT6","Amazon"),"https://www.amazon.com/dp/B00003CWT6?tag=1muslimshop-20");
});

test("standalone 1Shop owns navigation and expanded retailer shelves, with reviewed product video playback",async()=>{
 const {approvedShopProductVideo}=await import("../app/lib/one-shop-media.mjs");
 const product="https://www.hautehijab.com/products/example";
 const video="https://cdn.shopify.com/videos/c/o/v/example.mp4";
 assert.equal(approvedShopProductVideo(video,product,{[product]:video}),video);
 assert.equal(approvedShopProductVideo(video,product,{}),null);
 for(const bad of ["http://cdn.shopify.com/videos/c/o/v/example.mp4","https://cdn.shopify.com.evil.test/videos/c/o/v/example.mp4","https://cdn.shopify.com/videos/c/o/v/example.mp4?track=1","https://cdn.shopify.com/videos/c/o/v/example.html","https://169.254.169.254/video.mp4"])assert.equal(approvedShopProductVideo(bad,product,{[product]:bad}),null);
 const {SHOP_STOREFRONT_FEATURED}=await import("../app/lib/hudhud-shop-home.ts");
 assert.equal(SHOP_STOREFRONT_FEATURED.length,6);
 assert.equal(new Set(SHOP_STOREFRONT_FEATURED.map(x=>x.query)).size,6);
 for(const item of SHOP_STOREFRONT_FEATURED)assert.ok(hudHudShoppingIntent("shop for "+item.query));
 const ui=read("app/search/HudHudShopHome.tsx"),css=read("app/shop/shop.css"),media=read("app/search/ShopListingMedia.tsx");
 const nav=read("app/components/GlobalNavigation.tsx"),orb=read("app/components/HudHudChatLauncher.tsx");
 assert.ok(nav.includes('if(pathname==="/shop"||pathname?.startsWith("/shop/"))return null;'));
 assert.ok(orb.includes('if(route==="/shop"||route?.startsWith("/shop/"))return null;'));
 assert.ok(ui.includes("products.slice(0,standalone?9:3)"));
 assert.ok(ui.includes("IntersectionObserver"));
 assert.ok(ui.includes("SHOP_STOREFRONT_FEATURED"));
 assert.ok(css.includes("flex-wrap:nowrap"));
 assert.ok(css.includes("grid-template-columns:repeat(2,minmax(0,1fr))"));
 assert.ok(media.includes("muted playsInline loop"));
 assert.ok(media.includes("prefers-reduced-motion: reduce"));
 assert.ok(media.includes("entry.intersectionRatio>=.55"));
 assert.ok(media.includes("document.hidden"));
 assert.ok(media.includes("Pause product video"));
 const server=read("lib/server/hudhud-merchant-search.ts");
 assert.ok(server.includes("approvedShopProductVideo"));
 assert.ok(server.includes("seen.size>=9"));
 assert.ok(server.includes("moderateHudHudPublicImages"));
});


test("1Shop category searches reuse verified public results and expose retry",()=>{
 const route=read("app/api/hudhud/shop/route.ts");
 const hook=read("app/search/useHudHudShopResults.ts");
 const home=read("app/search/HudHudShopHome.tsx");
 assert.ok(route.includes("publicCategories.has(subject)"));
 assert.ok(route.includes("claimSearchQuota(quotaRequest,\"shop\")"));
 assert.ok(route.indexOf("const quotaRequest=")<route.indexOf("const fresh="));
 assert.ok(!route.includes("claimSearchQuota(req,\"shop\")"));
 assert.ok(route.includes("revalidate:1800"));
 assert.ok(route.includes("GUEST_MAINTENANCE||process.env.HUDHUD_SHOP"));
 assert.ok(route.includes("approvedShopProductVideo(p.videoUrl,p.productUrl,reviewed)"));
 assert.ok(hook.includes("res.status===429"));
 assert.ok(hook.includes("300_000"));
 assert.ok(home.includes("onClick={retry}"));
});

test("1Shop snapshots only quota headers before the public cache callback",()=>{
 const route=read("app/api/hudhud/shop/route.ts");
 const start=route.indexOf(" const quotaHeaders=new Headers();");
 const end=route.indexOf(" const fresh=async()=>");
 assert.ok(start>=0&&end>start&&end<route.indexOf("await unstable_cache"));
 let inCache=false;
 const incoming={nextUrl:{origin:"https://1muslim.live"},get headers(){
  if(inCache)throw new Error("Next request headers forbidden in cache");
  return new Headers({"x-vercel-forwarded-for":"203.0.113.10, 203.0.113.11","x-real-ip":"203.0.113.12","x-forwarded-for":"203.0.113.13","cookie":"private","authorization":"private"});
 }};
 const capture=new Function("req","NextRequest",route.slice(start,end)+"return quotaRequest;");
 const request=capture(incoming,Request);
 inCache=true;
 assert.throws(()=>incoming.headers,/forbidden in cache/);
 assert.equal(request.headers.get("x-vercel-forwarded-for"),"203.0.113.10, 203.0.113.11");
 assert.equal(request.headers.get("x-real-ip"),"203.0.113.12");
 assert.equal(request.headers.get("x-forwarded-for"),"203.0.113.13");
 assert.equal(request.headers.get("cookie"),null);
 assert.equal(request.headers.get("authorization"),null);
 assert.equal(request.url,"https://1muslim.live/api/hudhud/shop");
 assert.ok(route.includes("claimSearchQuota(quotaRequest,\"shop\")"));
 assert.ok(route.indexOf("if(quota!==\"allowed\")")<route.indexOf("return merchantProducts(subject)"));
});


test("1Shop standalone top is a native product slideshow, reusing the first real shelf",()=>{
 const ui=read("app/search/HudHudShopHome.tsx"),css=read("app/shop/shop.css");
 assert.ok(ui.includes('category={storefrontLanes[0]} onChoose={select} standalone layout="hero" eager'));
 assert.ok(ui.includes("storefrontLanes.slice(1).map"));
 assert.ok(ui.indexOf("<ShopSearchPill")<ui.indexOf('layout="hero" eager'));
 assert.ok(!ui.includes('className="oneShopHero"'));
 const slide=ui.slice(ui.indexOf("function ProductSlideshow("),ui.indexOf("function FeaturedLane("));
 assert.ok(slide.includes("listings.map((product,index)"));
 assert.ok(slide.includes("key={product.productUrl}"));
 assert.ok(slide.includes("onChoose(category,product)"));
 assert.ok(slide.includes("ShopListingMedia product={product}"));
 assert.ok(slide.includes("price(product.price)"));
 assert.ok(slide.includes("product.merchant"));
 assert.ok(slide.includes("onScroll="));
 assert.ok(slide.includes("ArrowLeft")&&slide.includes("ArrowRight")&&slide.includes('event.key==="Home"')&&slide.includes('event.key==="End"'));
 assert.ok(slide.includes("aria-current={current===index"));
 assert.ok(slide.includes('prefers-reduced-motion: reduce'));
 assert.ok(!/setInterval|setTimeout|fetch\(|useHudHudShopResults\(/.test(slide));
 assert.equal((ui.match(/useHudHudShopResults\("shop for "/g)||[]).length,1);
 assert.ok(css.includes("grid-auto-columns:100%")&&css.includes("scroll-snap-type:x mandatory"));
 assert.ok(css.includes("touch-action:pan-x pan-y")&&css.includes("scroll-snap-align:start"));
 assert.ok(ui.includes("Browse categories")&&ui.includes("onClick={retry}"));
});


test("1Shop To-Buy and Liked are distinct, validated local saved references",async()=>{
 const {changeSavedList,parseSavedList,matchingSaved,savedImage,MAX_SAVED}=await import("../app/shop/saved-list.mjs");
 const now=Date.now(),product={title:"Prayer mat fixture",merchant:"My Salah Mat",productUrl:"https://www.mysalahmat.com/products/mat",imageUrl:"https://cdn.shopify.com/s/files/1/mat.png",checkedAt:new Date(now).toISOString(),price:"USD 12.00"};
 let rows=changeSavedList([],product,"liked",true);
 assert.equal(rows.length,1);assert.equal(rows[0].liked,true);assert.equal(rows[0].toBuy,false);assert.equal("price" in rows[0],false);
 rows=changeSavedList(rows,product,"toBuy",true);
 assert.equal(rows.length,1);assert.equal(rows[0].toBuy,true);assert.equal(rows[0].liked,true);
 assert.deepEqual(parseSavedList(JSON.stringify(rows)),rows);
 assert.equal(matchingSaved(rows,"toBuy","salah").length,1);
 assert.equal(matchingSaved(rows,"liked","unrelated").length,0);
 assert.equal(savedImage(rows[0],now),product.imageUrl);assert.equal(savedImage(rows[0],now+86400001),null);
 rows=changeSavedList(rows,product,"toBuy",false);
 assert.equal(rows[0].liked,true);assert.equal(rows[0].toBuy,false);
 assert.deepEqual(changeSavedList(rows,product,"liked",false),[]);
 for(const url of ["javascript:alert(1)","https://evil.example/products/mat","https://www.mysalahmat.com.evil.test/products/mat","https://www.mysalahmat.com/products/mat?tracking=1","https://user@www.mysalahmat.com/products/mat","https://www.mysalahmat.com/checkout"]){
  assert.equal(changeSavedList([],{...product,productUrl:url},"liked",true),null);
 }
 assert.equal(changeSavedList([],{...product,imageUrl:"https://evil.example/a.png"},"liked",true)[0].imageUrl,null);
 assert.equal(changeSavedList([],{...product,merchant:"Fake"},"toBuy",true),null);
 assert.deepEqual(parseSavedList("{"),[]);
 assert.equal(parseSavedList(JSON.stringify([...rows,...rows])).length,1);
 assert.equal(changeSavedList(Array.from({length:MAX_SAVED},(_,i)=>({...rows[0],productUrl:"https://www.mysalahmat.com/products/mat-"+i})),product,"liked",true),null);
 const provider=read("app/shop/ShopSavedLists.tsx"),list=read("app/shop/to-buy/page.tsx"),header=read("app/shop/ShopHeader.tsx");
 assert.ok(provider.includes("client.auth.getUser()")&&provider.includes("user.id!==id"));
 assert.ok(provider.includes("window.sessionStorage")&&provider.includes("window.localStorage"));
 assert.ok(provider.includes("publish(null);setAvatar(null)")&&provider.includes("run!==version"));
 assert.ok(provider.indexOf("storage.setItem(")<provider.indexOf("setSnapshot(updated)"));
 assert.ok(list.includes("Put Back")&&list.includes("I Bought It")&&list.includes("Leave"));
 assert.ok(list.includes('matchingSaved(snapshot.rows,"toBuy",query)')&&list.includes('matchingSaved(snapshot.rows,"liked",query)'));
 assert.ok(header.includes('href="/shop/to-buy"')&&header.includes("homeSearchComposerHeight"));
 assert.ok(read("app/search/HudHudShopHero.tsx").includes("<ShopSaveButtons product={product}/>"));
});

test("Home 1Shop uses real category photo slides and the existing To-Buy route",()=>{
 const ui=read("app/search/HomeShopExplore.tsx"),css=read("app/search/home-shop-explore.css");
 assert.ok(ui.includes('useHudHudShopResults("shop for "+item.query,true,true)'));
 assert.ok(ui.includes("new IntersectionObserver")&&ui.includes("distinctProductSlides"));
 assert.ok(ui.includes("merchants.has(p.merchant)")&&ui.includes("images.has(src)"));
 assert.ok(ui.includes("img.decode")&&ui.includes("prefers-reduced-motion: reduce"));
 assert.ok(ui.includes('href="/shop/to-buy"')&&ui.includes("Open cart")&&ui.includes("Save what you love"));
 assert.ok(!ui.includes("Choose interests")&&!ui.includes("Browse collection")&&!ui.includes("CategoryArt"));
 assert.ok(css.includes("homeShopCategoryCaption")&&css.includes("linear-gradient(transparent"));
 const wall=read("app/search/HomeEntryTopicWallpaper.tsx");
 assert.ok(wall.includes('className="hhEntryLensCredits"')&&wall.includes('aria-label="Image credits"'));
 assert.ok(wall.includes("displayed.photo.licenseUrl")&&wall.includes("displayed.photo.attribution"));
});

test("Home 1Shop banner is a real accessible shopping slideshow with bounded pinch resizing",()=>{
 const ui=read("app/search/HomeShopExplore.tsx"),css=read("app/search/home-shop-explore.css");
 for(const id of [38879791,4046983,11792247,4199255])assert.ok(ui.includes("pexels-photo-"+id+".jpeg"),id);
 assert.ok(ui.includes("pinchRef")&&ui.includes("touches.length>=2")&&ui.includes("Math.max(.5,Math.min(1,value))"));
 assert.ok(ui.includes("Math.round(240*zoom)")&&ui.includes("Math.round(440*zoom)"));
 assert.ok(ui.includes("setRequest(old=>")&&ui.includes("onTouchEnd="));
 assert.ok(ui.includes("advance(request!.direction,true)")&&ui.includes("!manual&&!allowed()"));
 assert.ok(ui.includes("suppressLinkUntil")&&ui.includes("event.preventDefault();event.stopPropagation()"));
 assert.ok(ui.includes('href="/shop"')&&ui.includes('href="/shop/to-buy"'));
 assert.ok(ui.includes("Prices and availability are shown by the retailer."));
 assert.ok(!ui.includes("AMAZON_AFFILIATE_DISCLOSURE")&&!ui.includes("not a sales ranking"));
 assert.ok(css.includes(".homeShopFullStore .homeShopSlide{z-index:0")&&css.includes(".homeShopFullStore::after{"));
 assert.ok(css.includes(".homeShopFullStore::after{display:none}")&&css.includes(".homeShopFullStore .homeShopStoreSign"));
 assert.ok(css.includes(".homeShopExplore a.homeShopCart{")&&css.includes("color:#fff!important"));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
});

test("1Shop uses accessible icon-only saves across actual product cards",()=>{
 const provider=read("app/shop/ShopSavedLists.tsx"),css=read("app/shop/shop-save-actions.css"),storeCss=read("app/shop/shop.css");
 const actions=provider.slice(provider.indexOf("export function ShopSaveButtons("));
 assert.equal((actions.match(/<SaveIcon /g)||[]).length,2);
 assert.ok(actions.includes('kind="liked" active={liked}')&&actions.includes('kind="toBuy" active={toBuy}'));
 assert.ok(actions.includes('aria-pressed={liked}')&&actions.includes('aria-pressed={toBuy}'));
 assert.ok(actions.includes('aria-label={"Like "+product.title}')&&actions.includes('aria-label={"Add to To-Buy List: "+product.title}'));
 assert.ok(!actions.includes("Add to List</")&&!actions.includes('>Like</')&&!actions.includes('>Liked</'));
 assert.ok(provider.includes('fill={active?"currentColor":"none"}')&&provider.includes('focusable="false"'));
 assert.ok(css.includes('min-width:44px')&&css.includes('min-height:44px')&&css.includes('[aria-pressed=true]')&&css.includes('prefers-reduced-motion'));
 assert.ok(!storeCss.includes('.oneShopPage .oneShopSaveActions button{flex:1'));
 assert.ok(provider.includes('<ShopSavedProvider includeAvatar={false}>')&&provider.includes('if(!includeAvatar)return'));
 assert.ok(provider.includes('storageFor(current.scope).getItem(current.scope.key)')&&provider.includes('window.dispatchEvent(new Event(SAVED_CHANGED))'));
 const home=read("app/search/HomeShopExplore.tsx"),shop=read("app/search/HudHudShopHome.tsx"),hero=read("app/search/HudHudShopHero.tsx");
 assert.ok(home.includes('</Link><ShopSaveButtons product={product}/></article>')&&home.includes('<ShopSavedBoundary><ShopSaveNotice/>'));
 assert.equal((shop.match(/<ShopSaveButtons product={product}\/>/g)||[]).length,3);
 assert.ok(shop.includes('</button><ShopSaveButtons product={product}/></article>'));
 assert.ok(hero.includes('</button><ShopSaveButtons product={item}/></article>'));
 assert.ok(shop.includes('<ShopSavedBoundary><HudHudShopHomeContent')&&hero.includes('<ShopSavedBoundary><HudHudShopHeroContent'));
});

test("Home shop prepares all category cards independently of scroll, and does not reveal loading tiles",()=>{
 const ui=read("app/search/HomeShopExplore.tsx"),hook=read("app/search/useHudHudShopResults.ts");
 assert.ok(ui.includes('useHudHudShopResults("shop for "+item.query,true,true)'));
 assert.ok(ui.includes("newestCategories.every(item=>prepared[item.query])")&&ui.includes("hottestCategories.every(item=>prepared[item.query])"));
 assert.ok(ui.includes("data-prepared={ready}")&&!ui.includes("Checking retailer photos"));
 assert.ok(hook.includes("preloadsActive<3")&&hook.includes("productsFor(subject).then(resolve,reject)"));
 assert.ok(ui.includes("warming<4")&&ui.includes("warmShopPhoto(candidate.src,()=>alive)"));
});
test("Shop carousels use native momentum and reversible right-side reveal; all photos fit",()=>{
 const ui=read("app/search/HomeShopExplore.tsx"),css=read("app/search/home-shop-explore.css");
 assert.ok(ui.includes("window.addEventListener(\"scroll\",schedule,{capture:true,passive:true})"));
 assert.ok(ui.includes("((1-ease)*distance)")&&ui.includes("Math.max(0,Math.min(1,raw))"));
 assert.ok(css.includes("-webkit-overflow-scrolling:touch")&&css.includes("scroll-snap-stop:normal"));
 assert.ok(css.includes("object-fit:contain;object-position:center;animation:none;transform:none"));
 assert.ok(css.includes(".homeShopCategories button{border:0;background:transparent"));
 assert.ok(css.includes("data-frame=pending]{opacity:0;visibility:hidden"));
 const promote=ui.match(/return ok\?\{\.\.\.old,outgoing:old\.front,front:candidate,pending:null\}:\{\.\.\.old,pending:null,failed:\[\.\.\.old\.failed,candidate\.src\]\}/)?.[0];
 assert.ok(promote);
 const apply=new Function("ok","old","candidate",promote);
 const a={src:"a"},b={src:"b"},old={front:a,pending:b,failed:[]};
 assert.equal(apply(false,old,b).front,a);
 assert.equal(apply(true,old,b).outgoing,a);
 assert.equal(apply(true,old,b).front,b);
});

test("Home shop has no empty photo slot for unavailable categories or the lifestyle banner",()=>{
 const ui=read("app/search/HomeShopExplore.tsx"),css=read("app/search/home-shop-explore.css");
 assert.ok(ui.includes("data-has-photo={bannerPhoto.hasPhoto}")&&ui.includes("onSettled={bannerSettled}"));
 assert.ok(css.includes(".homeShopStoreMedia[data-has-photo=false]{height:0!important"));
 assert.ok(css.includes(".homeShopCategoryCard[data-no-photo=true]{min-height:")&&css.includes("justify-content:center"));
 assert.ok(ui.includes("old.pending===candidate?{...old,pending:null,failed:"));
});
