// Scoped case in the existing isolated release runner. Test only, no affiliate navigation.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {loopbackOrigin,allowedLocalRead,releaseShopFixture,fixturePngBase64} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
assert.equal(process.env.HUDHUD_RELEASE_FIXTURE,"1");
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,"http://127.0.0.1:3211");
assert.equal(process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE,"off");
const origin=loopbackOrigin(process.env.HUDHUD_SMOKE_URL);
const playwright=createRequire(import.meta.url)("playwright");
const auth=await startShopAuthFixture({appOrigin:origin});
const fixture=releaseShopFixture();
const images=new Set(fixture.products.map(p=>p.imageUrl));
const priority=["ramadan-prayer-space","ramadan-quran-reading","ramadan-modest-essentials"];
try{
 for(const [engine,width,height,mobile] of [["webkit",390,844,true],["chromium",1440,900,false]]){
  const browser=await playwright[engine].launch();
  try{
   const guest=await browser.newContext({serviceWorkers:"block"});
   try{
    const denied=await guest.request.get(origin+"/shop",{maxRedirects:0});
    assert.ok([302,303,307,308].includes(denied.status()),"Guest Shop must redirect");
    assert.equal(new URL(denied.headers().location,origin).pathname,"/auth");
   }finally{await guest.close()}
   for(const theme of ["light","dark"]){
    const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
    try{
     await context.addCookies([auth.cookie]);
     await context.routeWebSocket("**/*",ws=>ws.close());
     const affiliateAttempts=[];
     await context.route("**/*",async route=>{
      const req=route.request(),u=new URL(req.url()),method=req.method(),path=u.pathname;
      if(/(^|\.)amazon\.com$/.test(u.hostname)){affiliateAttempts.push(u.origin);return route.abort()}
      if(images.has(req.url())&&method==="GET")return route.fulfill({body:Buffer.from(fixturePngBase64,"base64"),contentType:"image/png"});
      if(u.origin===auth.url){
       if(["GET","OPTIONS"].includes(method)&&["/auth/v1/user","/rest/v1/profiles"].includes(path))return route.continue();
       if(method==="GET")return route.fulfill({json:[],headers:{"access-control-allow-origin":origin}});
       return route.abort();
      }
      if(u.origin!==origin)return route.abort();
      if(path==="/api/hudhud/shop")return route.fulfill({json:fixture});
      if(path.startsWith("/api/"))return route.fulfill({json:{results:[],images:[],items:[]}});
      if(["GET","HEAD"].includes(method)&&path==="/shop")return route.continue();
      if(allowedLocalRead(origin,req.url(),method))return route.continue();
      return route.abort();
     });
     // No browser has loaded application scripts yet: this GET verifies server middleware,
     // not a client-side mocked login.
     const before=auth.calls.length;
     const response=await context.request.get(origin+"/shop",{maxRedirects:0});
     assert.equal(response.status(),200,"Synthetic member must reach Shop through middleware");
     assert.ok(auth.calls.slice(before).some(c=>c.path==="/auth/v1/user"&&c.authorized),"Actual server getUser accepted fixture token");
     const page=await context.newPage();
     await page.goto(origin+"/shop",{waitUntil:"domcontentloaded"});
     const section=page.getByRole("region",{name:"Amazon shopping collections"});
     await section.waitFor();
     assert.match(await section.locator(".oneShopAmazonDisclosure").innerText(),/As an Amazon Associate I earn from qualifying purchases/);
     assert.match(await section.locator(".oneShopAmazonNote").innerText(),/external search results, not individually reviewed listings/);
     const cards=section.locator(".oneShopAmazonCard");
     assert.equal(await cards.count(),6);
     assert.deepEqual(await cards.evaluateAll(nodes=>nodes.slice(0,3).map(n=>n.dataset.campaign)),priority);
     await section.getByRole("button",{name:"View all 13 collections"}).click();
     await page.waitForFunction(()=>document.querySelectorAll(".oneShopAmazonCard").length===13);
     const links=await section.locator(".oneShopAmazonCard a").all();
     const queries=new Set();
     for(const link of links){
      const u=new URL(await link.getAttribute("href"));
      assert.equal(u.origin,"https://www.amazon.com");assert.equal(u.pathname,"/s");
      assert.deepEqual([...u.searchParams.keys()].sort(),["k","tag"]);
      assert.equal(u.searchParams.get("tag"),"1muslimshop-20");queries.add(u.searchParams.get("k"));
      assert.match(await link.innerText(),/Paid link/);assert.match(await link.getAttribute("rel"),/sponsored/);
      assert.match(await link.getAttribute("rel"),/noopener/);assert.equal(await link.getAttribute("target"),"_blank");
     }
     assert.equal(queries.size,13);
     await section.getByRole("button",{name:"Show fewer collections"}).click();
     await page.waitForFunction(()=>document.querySelectorAll(".oneShopAmazonCard").length===6);
     const departments=page.getByRole("navigation",{name:"Product departments"});
     await departments.getByRole("button",{name:"Style",exact:true}).click();
     await page.waitForFunction(()=>document.querySelectorAll(".oneShopAmazonCard").length===4);
     assert.equal(await cards.first().getAttribute("data-campaign"),priority[2]);
     await departments.getByRole("button",{name:"All",exact:true}).click();
     await page.waitForFunction(()=>document.querySelectorAll(".oneShopAmazonCard").length===6);
     const first=cards.first().locator("a");
     await first.focus();await page.keyboard.press("Shift+Tab");await page.keyboard.press("Tab");
     assert.ok(await first.evaluate(el=>document.activeElement===el&&el.matches(":focus-visible")&&parseFloat(getComputedStyle(el).outlineWidth)>=2&&getComputedStyle(el).outlineStyle!=="none"),"Visible keyboard focus");
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"No horizontal overflow");
     assert.deepEqual(affiliateAttempts,[],"Affiliate links must never be requested");
     console.log("PASS mounted Shop campaigns",engine,theme);
    }finally{await context.close()}
   }
  }finally{await browser.close()}
 }
}finally{await auth.close()}
