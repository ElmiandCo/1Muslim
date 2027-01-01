// Manual full-Home browser smoke. Account/session responses are synthetic;
// HUDHUD_SHOP_FIXTURE must be a captured public /api/hudhud/shop response.
// Product images are fetched once from that response, then served locally.
// HUDHUD_RELEASE_FIXTURE=1 uses synthetic listings and PNG, strict loopback
// routes, no vendor fetch. UI fixture evidence only; not retail proof.
// No provider, microphone, payment or account writes are made by this test.
import assert from "node:assert/strict";
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {join} from "node:path";
import {loopbackOrigin,releaseShopFixture,fixturePngBase64,allowedLocalRead,releaseShopRequestedQuery,releaseShopRequestKind} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
import {hudHudQuota} from "../app/lib/hudhud-access-ladder.mjs";

const require=createRequire(import.meta.url);
const playwright=require(process.env.HUDHUD_PLAYWRIGHT||"playwright");
const isolated=process.env.HUDHUD_RELEASE_FIXTURE==="1";
const iconSaves=isolated&&process.env.HUDHUD_RELEASE_ICON_SAVES==="1";
const origin=isolated?loopbackOrigin(process.env.HUDHUD_SMOKE_URL||"http://127.0.0.1:3210"):(process.env.HUDHUD_SMOKE_URL||"http://127.0.0.1:3210");
const fixturePath=process.env.HUDHUD_SHOP_FIXTURE;
assert.ok(isolated||fixturePath,"Set HUDHUD_SHOP_FIXTURE to a real public shop response snapshot.");
const fixture=isolated?releaseShopFixture():JSON.parse(readFileSync(fixturePath,"utf8"));
assert.ok(fixture.products?.length>=3,"At least three retrieved products are needed.");
const output=process.env.HUDHUD_SMOKE_OUTPUT;
if(output)mkdirSync(output,{recursive:true});
const account={id:"11111111-1111-4111-8111-111111111111",last_sign_in_at:"2026-12-01T00:00:00Z",
 user_metadata:{display_name:"Shop Smoke"},app_metadata:{provider:"email"},aud:"authenticated",role:"authenticated"};
const session={access_token:"synthetic.local.test",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,
 expires_in:3600,refresh_token:"synthetic",user:account};
const cookie="base64-"+Buffer.from(JSON.stringify(session)).toString("base64url");
const images=new Map();
await Promise.all(fixture.products.map(async product=>{
 if(!product.imageUrl||images.has(product.imageUrl))return;
 if(isolated){images.set(product.imageUrl,{body:Buffer.from(fixturePngBase64,"base64"),contentType:"image/png"});return}
 const response=await fetch(product.imageUrl,{signal:AbortSignal.timeout(20000)});
 assert.ok(response.ok,"Retrieved product image must be accessible: "+product.imageUrl);
 images.set(product.imageUrl,{body:Buffer.from(await response.arrayBuffer()),
  contentType:response.headers.get("content-type")||"image/jpeg"});
}));

const cases=[
 {name:"phone-guest",engine:"chromium",width:390,height:844,member:false,mobile:true,reduce:false},
 {name:"phone-member-webkit",engine:"webkit",width:390,height:844,member:true,mobile:true,reduce:false},
 {name:"landscape-guest-webkit",engine:"webkit",width:844,height:390,member:false,mobile:true,reduce:false},
 {name:"desktop-member-reduced",engine:"chromium",width:1440,height:900,member:true,mobile:false,reduce:true},
 {name:"phone-failed-image",engine:"webkit",width:390,height:844,member:false,mobile:true,reduce:false,broken:true},
];
const selected=process.env.HUDHUD_SMOKE_CASE;
const report=[];
const auth=isolated?await startShopAuthFixture({appOrigin:origin}):null;
try{
for(const config of cases.filter(test=>!selected||test.name===selected)){
 const engine=process.env.HUDHUD_SMOKE_ENGINE||config.engine;
 const browser=await playwright[engine].launch(engine==="chromium"?{
  ...(process.env.HUDHUD_CHROME?{executablePath:process.env.HUDHUD_CHROME}:{}),args:["--disable-gpu"]}:{});
 const context=await browser.newContext({viewport:{width:config.width,height:config.height},
  isMobile:config.mobile,hasTouch:config.mobile,reducedMotion:config.reduce?"reduce":"no-preference",serviceWorkers:"block"});
 if(config.member&&auth)await context.addCookies([auth.cookie]);
 if(isolated)await context.routeWebSocket("**/*",ws=>ws.close());
 const page=await context.newPage(),errors=[],shopRequests=[],backgroundShopRequests=[],unexpected=[];
 let statusReads=0;
 page.setDefaultTimeout(20000);
 page.on("pageerror",error=>errors.push(error.message));
 await page.addInitScript(({member,cookie,isolated})=>{
  if(!location.hostname)return;
  localStorage.setItem("1muslim:hudhud:voice-read-aloud","off");
  localStorage.setItem("1muslim:hudhud:auto-listen","off");
  if(member&&!isolated)document.cookie="sb-example-auth-token="+cookie+"; path=/";
 },{member:config.member,cookie,isolated});
 await context.route("**/*",async route=>{
  const req=route.request(),target=new URL(req.url()),path=target.pathname;
  const json=data=>route.fulfill({json:data,headers:{"access-control-allow-origin":origin,
   "access-control-allow-credentials":"true","access-control-allow-headers":req.headers()["access-control-request-headers"]||"*",
   "access-control-allow-methods":"GET, POST, OPTIONS"}});
  if(config.broken&&req.url()===fixture.products[0].imageUrl)return route.abort();
  if(images.has(req.url()))return route.fulfill(images.get(req.url()));
  if(auth&&target.origin===auth.url){
   if(["GET","OPTIONS"].includes(req.method())&&["/auth/v1/user","/rest/v1/profiles"].includes(path))return route.continue();
   if(req.method()==="GET")return json([]);
   return route.abort();
  }
  if(!isolated&&target.host==="example.supabase.co"){
   if(req.method()==="OPTIONS")return json({});
   if(path==="/auth/v1/user")return json(account);
   if(path.includes("/profiles"))return json([{id:account.id,display_name:"Shop Smoke",first_name:"Shop"}]);
   return json([]);
  }
  if(target.origin!==origin)return route.abort();
  if(path==="/api/hudhud/shop"){
   const query=target.searchParams.get("q"),kind=releaseShopRequestKind(req.method(),query);
   if(kind==="requested"){shopRequests.push(query);return json(fixture)}
   if(kind==="background"){backgroundShopRequests.push(query);return json({products:[]})}
   unexpected.push(req.method()+" "+path+" (unexpected query)");return route.abort();
  }
  if(path==="/api/discover/ask"&&req.method()==="GET"){
   // The mounted composer reads its allowance on entry. Match the canonical
   // Home fixture without allowing a conversation POST or any provider call.
   statusReads++;
   return json({...hudHudQuota(config.member?"member":"guest",0),unlocked:false,signedIn:config.member,securityAccess:false});
  }
  if(path.startsWith("/api/")){
   if(/discover\/ask|voice|checkout/.test(path))unexpected.push(req.method()+" "+path);
   if(path==="/api/stripe/status")return json({unlocked:true});
   return json({results:[],images:[],items:[]});
  }
  if(isolated&&!allowedLocalRead(origin,req.url(),req.method()))return route.abort();
  return route.continue();
 });
 try{
  await page.goto(origin+"/search",{waitUntil:"domcontentloaded",timeout:120000});
  // Follow the mounted Home entry and real editable composer, not the legacy
  // readonly search field. Match the existing Home acceptance path.
  const host=page.locator(".hhEntryHost");
  await host.waitFor({state:"attached",timeout:90000});
  if(await host.getAttribute("data-ready")!=="true"){
   await page.locator(".hhEntryOverlay button.hhEntryContinue:visible").first().click();
  }
  await page.locator(".hhEntryHost[data-ready=true]").waitFor({state:"attached"});
  await page.locator(config.member?".hhrOpen":".smhGuestListenControl").first().waitFor({state:"attached"});
  if(!config.member){
   const later=page.getByRole("button",{name:"Not now, continue without microphone",exact:true});
   if(await later.isVisible()){
    if(config.mobile)await later.tap();else await later.click();
    await later.waitFor({state:"detached"});
   }
  }
  const conversation=page.getByRole("region",{name:"Conversation and request card",exact:true});
  const activeComposer=async()=>{
   // Shop changes Home to two-pane mode. Re-read the mounted layout for each submission.
   const threeCard=await page.locator(".hhPanes[data-three-cards=true]").count()>0;
   if(threeCard){
    await conversation.waitFor();
    const expand=conversation.getByRole("button",{name:"Expand conversation card",exact:true});
    if(await expand.isVisible()){if(config.mobile)await expand.tap();else await expand.click()}
   }
   const input=threeCard?conversation.getByRole("textbox",{name:"Ask a question",exact:true}):page.getByRole("textbox",{name:"Ask HudHud using your device keyboard",exact:true});
   const button=threeCard?conversation.getByRole("button",{name:"Send question",exact:true}):page.getByRole("button",{name:"Send message to HudHud",exact:true});
   await input.waitFor();
   return {input,button,threeCard};
  };
  const initialComposer=await activeComposer();
  const send=async text=>{
   const {input,button}=await activeComposer();
   await input.fill(text);
   if(config.mobile)await button.tap();else await button.click();
  };
  assert.equal(shopRequests.length,0,"No budgeted product request before submission");
  await send("shop for black hijabs under $50");
  const hero=page.locator(".shcShopHero");
  await hero.locator("h2").waitFor();
  if(config.broken)await hero.locator(".shcShopPhotoHero .shcShopPhotoMissing").waitFor();
  else await page.waitForFunction(()=>{
    const photo=document.querySelector(".shcShopPhotoHero img");
    return photo&&photo.complete&&photo.naturalWidth>0&&Number(getComputedStyle(photo).opacity)>.95;
   });
  await page.waitForTimeout(config.reduce?50:950);
  assert.match(await hero.locator("h2").innerText(),new RegExp(fixture.products[0].title.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  assert.equal(shopRequests.length,1,"One canonical product request");
  assert.equal(shopRequests[0],releaseShopRequestedQuery);
  const geometry=await hero.evaluate(element=>{
   const rect=element.getBoundingClientRect();
   const image=element.querySelector(".shcShopPhotoHero").getBoundingClientRect();
   const dock=document.querySelector(document.querySelector(".hhPanes[data-three-cards=true]")?".hhThirdCard":".shcRestoredCommandDock")?.getBoundingClientRect();
   return {x:rect.x,y:rect.y,width:rect.width,height:rect.height,imageHeight:image.height,
    dockHeight:dock?.height,viewportWidth:innerWidth,viewportHeight:innerHeight,
    bodyWidth:document.documentElement.scrollWidth};
  });
  assert.ok(geometry.bodyWidth<=geometry.viewportWidth+1,"No page horizontal overflow");
  assert.ok(geometry.width<=geometry.viewportWidth,"Product stays inside the viewport");
  assert.ok(geometry.dockHeight>=60,"HudHud's lower pane remains visible");
  assert.ok(await hero.locator(".shcShopOther").count()>=3,"Similar products visible by default");
  for(const link of await hero.locator(".shcShopActions a").all()){
   assert.match(await link.getAttribute("href"),/^https:\/\//);
   assert.equal(await link.getAttribute("target"),"_blank");
   assert.match(await link.getAttribute("rel"),/noopener/);
  }
  if(output)await page.screenshot({path:join(output,config.name+".png"),fullPage:false});
  const choices=hero.locator(".shcShopOther");
  if(iconSaves){
   const cards=hero.locator(".shcShopOtherCard");
   assert.equal(await cards.count(),fixture.products.length);
   const controls=(scope,title)=>({
    like:scope.getByRole("button",{name:"Like "+title,exact:true}),
    list:scope.getByRole("button",{name:"Add to To-Buy List: "+title,exact:true})
   });
   const title=fixture.products[0].title,other=fixture.products[1].title;
   const first=controls(cards.nth(0),title),second=controls(cards.nth(1),other);
   const main=controls(hero.locator(".oneShopSaveActions:not(.shcShopOtherCard .oneShopSaveActions)"),title);
   for(const b of [first.like,first.list,second.like,second.list,main.like,main.list]){
    await b.waitFor();
    assert.equal(await b.innerText(),"");
    assert.equal(await b.locator("svg[aria-hidden=true]").count(),1);
    const size=await b.boundingBox();
    assert.ok(size&&size.width>=44&&size.height>=44,"Icon touch target >=44px");
   }
   const currentUrl=page.url();
   await second.like.click();
   assert.equal(await second.like.getAttribute("aria-pressed"),"true");
   assert.equal(await second.list.getAttribute("aria-pressed"),"false");
   assert.equal(await first.like.getAttribute("aria-pressed"),"false");
   assert.equal(await hero.locator("h2").innerText(),title,"Saving another card does not select it");
   assert.equal(page.url(),currentUrl,"Saving does not navigate");
   await first.list.click();
   assert.equal(await first.list.getAttribute("aria-pressed"),"true");
   assert.equal(await main.list.getAttribute("aria-pressed"),"true","Same product action syncs");
   assert.equal(await first.like.getAttribute("aria-pressed"),"false");
   await first.list.click();await second.like.click();
   assert.equal(await first.list.getAttribute("aria-pressed"),"false");
   assert.equal(await second.like.getAttribute("aria-pressed"),"false");
   assert.equal(shopRequests.length,1,"Save actions use local state");
   const persisted=await page.evaluate(()=>{
    const matching=storage=>Object.keys(storage).filter(k=>k.startsWith("1muslim:shop:saved:"));
    return {member:matching(localStorage),guest:matching(sessionStorage)};
   });
   assert.equal(persisted.member.length,config.member?1:0);
   assert.equal(persisted.guest.length,config.member?0:1);
   console.log("PASS",config.name,"icon-only independent saves, selection preservation and scope");
  }
  await choices.nth(1).click();
  await page.waitForFunction(title=>document.querySelector(".shcShopHero h2")?.textContent===title,fixture.products[1].title);
  assert.equal(await hero.locator(".shcShopPrice").getAttribute("aria-label"),fixture.products[1].price||"See store price");
  assert.equal(await choices.nth(1).getAttribute("aria-pressed"),"true");
  assert.equal(shopRequests.length,1,"Selection reuses verified listings");
  await page.waitForFunction(()=>!document.querySelector(".shcShopPriorPhoto"));
  if(config.broken)assert.equal(await hero.locator(".shcShopPriorPhoto img").count(),0,"Failed initial photo never becomes outgoing content");
  // Both selections arrive before either asynchronous decode can commit.
  await choices.evaluateAll(elements=>{elements[0].click();elements[2].click()});
  await page.waitForFunction(title=>document.querySelector(".shcShopHero h2")?.textContent===title,fixture.products[2].title);
  assert.equal(await hero.locator(".shcShopPrice").getAttribute("aria-label"),fixture.products[2].price||"See store price");
  await page.waitForFunction(()=>!document.querySelector(".shcShopPriorPhoto"));
  await send("How much is this?");
  const contextual=page.locator(".shcVisualConfirmation[data-static=true] p").first();
  await contextual.waitFor();
  const answer=await contextual.getAttribute("aria-label");
  assert.ok(answer.includes(fixture.products[2].title)&&answer.includes(fixture.products[2].price),"Context answer follows the displayed selection");
  assert.equal(await hero.locator("h2").innerText(),fixture.products[2].title,"Context answer keeps the product visible");
  assert.equal(shopRequests.length,1,"Context answer does not restart product discovery");
  if(config.name==="phone-guest"){
   // Hold only the off-DOM selection decode; ordinary displayed images still
   // decode normally. A question during this wait belongs to the old item.
   await page.evaluate(url=>{
    const decode=HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode=async function(...args){
     if(!this.isConnected&&this.src===url)await new Promise(resolve=>{
      window.releaseShopDecode=()=>{HTMLImageElement.prototype.decode=decode;resolve()};
     });
     return decode.apply(this,args);
    };
   },fixture.products[1].imageUrl);
   await choices.nth(1).click();
   await hero.locator('.shcShopOther[aria-busy="true"]').waitFor();
   await send("How much is this?");
   await contextual.waitFor();
   assert.ok((await contextual.getAttribute("aria-label")).includes(fixture.products[2].price));
   await page.waitForFunction(()=>typeof window.releaseShopDecode==="function");
   await page.evaluate(()=>window.releaseShopDecode());
   await page.waitForFunction(title=>document.querySelector(".shcShopHero h2")?.textContent===title,fixture.products[1].title);
   await contextual.waitFor({state:"detached"});
   assert.equal(await hero.locator(".shcShopPrice").getAttribute("aria-label"),fixture.products[1].price);
  }
  const expand=hero.getByRole("button",{name:/expand product photo/i});
  if(await expand.count()){
   await expand.click();
   await hero.getByRole("button",{name:/reduce product photo|shrink product photo|restore product photo|close expanded photo/i}).waitFor();
   await hero.getByRole("button",{name:/reduce product photo|shrink product photo|restore product photo|close expanded photo/i}).click();
  }
  if(config.reduce)assert.equal(await hero.evaluate(element=>getComputedStyle(element).transitionDuration),"0s");
  if(config.name==="phone-guest"){
   const theme=page.locator(".hhHomeTheme");
   if(!await page.locator(".hhPanes[data-night=true]").count())await theme.click();
   await page.locator(".hhPanes[data-night=true]").waitFor();
   assert.equal(await hero.evaluate(element=>getComputedStyle(element).backgroundColor),"rgb(16, 17, 23)");
   assert.equal(await hero.evaluate(element=>getComputedStyle(element).color),"rgb(240, 241, 250)");
   if(output)await page.screenshot({path:join(output,"phone-night.png"),fullPage:false});
  }
  await hero.getByRole("button",{name:"Close shopping",exact:true}).click();
  await hero.waitFor({state:"detached"});
  const restoredComposer=await activeComposer();
  assert.equal(restoredComposer.threeCard,initialComposer.threeCard,"Closing restores the original Home layout");
  assert.ok(await restoredComposer.input.isVisible(),"Closing restores the visible Home composer");
  assert.deepEqual(errors,[],"No uncaught browser errors");
  assert.deepEqual(unexpected,[],"Muted shopping makes no voice, answer or checkout requests");
  report.push({name:config.name,engine,pass:true,geometry,shopRequests:shopRequests.length,backgroundShopRequests:backgroundShopRequests.length});
  console.log("PASS",config.name,engine,JSON.stringify(geometry));
 }catch(error){
  if(output)await page.screenshot({path:join(output,config.name+"-failure.png"),fullPage:true}).catch(()=>{});
  console.error(config.name,{errors,shopRequests,backgroundShopRequests,statusReads,unexpected,body:(await page.locator("body").innerText()).slice(0,1200)});
  throw error;
 }finally{await context.close();await browser.close()}
}
if(output)writeFileSync(join(output,"report.json"),JSON.stringify(report,null,2));

}finally{await auth?.close()}
