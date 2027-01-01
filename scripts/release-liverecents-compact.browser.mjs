// Scoped suite for the existing #1593 loopback-only release runner.
// Uses synthetic owner-bound device metadata; no real member records or paid requests.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {loopbackOrigin,allowedLocalRead} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
import {recentStorageKey,ACCOUNT_RECENTS_CHANGED} from "../app/lib/account-recents.mjs";
assert.equal(process.env.HUDHUD_RELEASE_FIXTURE,"1");
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,"http://127.0.0.1:3211");
assert.equal(process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE,"off");
const origin=loopbackOrigin(process.env.HUDHUD_SMOKE_URL);
const {webkit,chromium}=createRequire(import.meta.url)("playwright");
const owner="11111111-1111-4111-8111-111111111111";
const key=recentStorageKey(owner);
const auth=await startShopAuthFixture({appOrigin:origin});
const errors=[];
try{
 for(const [engine,mobile] of [[webkit,true],[chromium,false]]){
  const browser=await engine.launch();
  const tag=mobile?"WebKit phone":"Chromium desktop";
  try{
   for(const member of [false,true]){
    const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce",serviceWorkers:"block"});
    try{
     if(member)await ctx.addCookies([auth.cookie]);
     await ctx.routeWebSocket("**/*",ws=>ws.close());
     const forbidden=[],pageErrors=[];
     let denyUser=false, removeDuringAuthorization=false, removedDuringAuthorization=0;
     await ctx.route("**/*",async route=>{
      const req=route.request(),u=new URL(req.url()),method=req.method(),p=u.pathname;
      const json=(data,status=200)=>route.fulfill({status,json:data,headers:{"access-control-allow-origin":origin,"access-control-allow-credentials":"true","access-control-allow-headers":req.headers()["access-control-request-headers"]||"*","access-control-allow-methods":"GET, OPTIONS","cache-control":"no-store"}});
      if(u.origin===auth.url){
       if(denyUser&&method==="GET"&&p==="/auth/v1/user")return json({code:"fixture_forbidden",message:"Fixture authorization denied"},403);
       if(removeDuringAuthorization&&method==="GET"&&p==="/auth/v1/user"){
        removeDuringAuthorization=false;
        // Fetch the genuine synthetic owner's response, then remove ONLY the
        // clicked record before the mounted client receives authorization.
        const upstream=await route.fetch({maxRedirects:0});
        assert.equal(upstream.status(),200,tag+" fixture owner authorized");
        assert.equal((await upstream.json()).id,owner);
        removedDuringAuthorization=await page.evaluate(k=>{
         const rows=JSON.parse(localStorage.getItem(k)||"[]");
         const id="00000000-0000-4000-8000-000000000001";
         const kept=rows.filter(row=>row.id!==id);
         // Deliberately leave the mounted row stale while the async check is
         // pending; a second ID with the identical destination remains stored.
         if(!kept.some(row=>row.id==="00000000-0000-4000-8000-000000000002"&&row.target?.page==="hudhud"))throw Error("Missing same-destination fixture");
         localStorage.setItem(k,JSON.stringify(kept));
         return rows.length-kept.length;
        },key);
        return route.fulfill({response:upstream});
       }
       if(["GET","OPTIONS"].includes(method)&&["/auth/v1/user","/rest/v1/profiles"].includes(p))return route.continue();
       if(method==="GET"||method==="OPTIONS")return json([]);
       return route.abort();
      }
      if(u.origin!==origin)return route.abort();
      if(p.startsWith("/api/")){
       if(method!=="GET"){
        if(/discover\/ask|voice|transcrib|stories|hudhud\/memory|recents|messages|notifications/i.test(p))forbidden.push(method+" "+p);
        return route.abort();
       }
       return json({results:[],items:[],images:[],sessions:[],enabled:false});
      }
      if(allowedLocalRead(origin,req.url(),method))return route.continue();
      return route.abort();
     });
     const page=await ctx.newPage();page.setDefaultTimeout(15000);
     page.on("pageerror",e=>pageErrors.push(e.message));
     await page.addInitScript(()=>{
      localStorage.setItem("1muslim:hudhud:voice-read-aloud","off");
      localStorage.setItem("1muslim:hudhud:auto-listen","off");
      localStorage.setItem("1muslim:feedback-v2:later",String(Date.now()));
      // Real mounted controller, synthetic OS permission denial: no mic or provider.
      window.__fixtureDockMicStarts=0;
      class FixtureDeniedSpeech{
       start(){window.__fixtureDockMicStarts++;setTimeout(()=>this.onerror?.({error:"not-allowed"}),0)}
       stop(){this.onend?.()}
       abort(){this.onend?.()}
      }
      Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:FixtureDeniedSpeech});
      Object.defineProperty(window,"webkitSpeechRecognition",{configurable:true,value:FixtureDeniedSpeech});
     });
     const tap=loc=>mobile?loc.tap():loc.click();
     await page.goto(origin+"/search",{waitUntil:"domcontentloaded"});
     const host=page.locator(".hhEntryHost");await host.waitFor({state:"attached"});
     if(await host.getAttribute("data-ready")!=="true")await tap(page.locator(".hhEntryOverlay button.hhEntryContinue:visible").first());
     await page.locator(".hhEntryHost[data-ready=true]").waitFor({state:"attached"});
     if(!member){
      const later=page.getByRole("button",{name:"Not now, continue without microphone",exact:true});
      if(await later.isVisible()){await tap(later);await later.waitFor({state:"detached"})}
     }
     // Seed only versioned synthetic device metadata. Even the guest gets the
     // same seed so the actual private mount has to reject it.
     await page.evaluate(({key,owner,event})=>{
      const now=Date.now(),week=new Date(now);week.setHours(0,0,0,0);week.setDate(week.getDate()-((week.getDay()+6)%7));
      const at=now;
      const row=(n,time,page)=>({id:"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),at:time,target:{kind:"page",page}});
      localStorage.setItem(key,JSON.stringify([row(1,at,"hudhud"),row(2,at,"hudhud"),row(3,at,"messages"),row(4,week.getTime()-60000,"hudhud")]));
      localStorage.setItem(key+":consent:2026-12-22","accepted");
      localStorage.setItem(key+":paused","0");
      window.dispatchEvent(new CustomEvent(event,{detail:{ownerId:owner}}));
     },{key,owner,event:ACCOUNT_RECENTS_CHANGED});
     const open=()=>tap(page.getByRole("button",{name:"Open Home drawer",exact:true}));
     const close=()=>tap(page.getByRole("button",{name:"Close account menu",exact:true}));
     const drawer=page.getByRole("complementary",{name:"Live ReCents menu",exact:true});
     const groups=page.getByRole("region",{name:"Recent app activity",exact:true});
     const priorVisual=await page.evaluate(()=>{
      const nodes=Array.from(document.querySelectorAll("main.smhPage .hhPanes > .hhFlight > .shcNanoIdleLayer")).filter(el=>{
       const plane=el.parentElement,handle=plane?.parentElement?.querySelector(":scope > .hhOrbHandle");
       return plane&&handle&&!handle.disabled&&plane.dataset.exiting!=="true"&&getComputedStyle(plane).visibility!=="hidden"&&Number(getComputedStyle(plane).opacity)>.05&&Number(getComputedStyle(el).opacity)>.05&&el.style.transform.startsWith("translate3d(");
      });
      window.__fixtureRecentsOrb=nodes.length===1?nodes[0]:null;return Boolean(window.__fixtureRecentsOrb);
     });
     const micBefore=await page.evaluate(()=>window.__fixtureDockMicStarts);
     await open();await drawer.waitFor();
     assert.equal(await drawer.count(),1,tag+" one mounted drawer");
     assert.equal(await drawer.locator('img[src="/images/1liverecents-wordmark.png"]').count(),0,tag+" obsolete broken image removed");
     const dock=drawer.locator('[data-hudhud-drawer-dock="true"]');await dock.waitFor();
     assert.equal(await dock.count(),1,tag+" one accessible HudHud dock");
     assert.equal(await drawer.getByRole("button",{name:"Sign out",exact:true}).count(),member?1:0,tag+" member-only footer");
     if(priorVisual&&await page.evaluate(()=>typeof HTMLElement.prototype.showPopover==="function")){
      await page.waitForFunction(()=>window.__fixtureRecentsOrb?.matches(":popover-open"));
      await page.waitForFunction(()=>{const orb=window.__fixtureRecentsOrb,target=document.querySelector('[data-hudhud-drawer-dock="true"]');if(!orb||!target)return false;const a=orb.getBoundingClientRect(),b=target.getBoundingClientRect();return Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)<3});
      assert.equal(await page.locator('.hhPanes > .hhFlight > .shcNanoIdleLayer[data-hudhud-drawer-flight="true"]').count(),1,tag+" same visual directly docked in reduced motion");
     }
     assert.equal(await page.evaluate(()=>window.__fixtureDockMicStarts),micBefore,tag+" opening does not start recognition");
     await dock.waitFor({state:"visible"});
     if(await dock.isEnabled()){
      await tap(dock);
      await page.waitForFunction(n=>window.__fixtureDockMicStarts>n,micBefore);
      assert.equal(await page.evaluate(()=>window.__fixtureDockMicStarts),micBefore+1,tag+" one native controller start on explicit tap");
      await drawer.locator(".smhDrawerHudHudStatus").filter({hasText:/Microphone (?:access denied|unavailable)/}).waitFor();
     }
     if(member){
      const signout=drawer.getByRole("button",{name:"Sign out",exact:true});
      assert.equal(await drawer.locator("footer button").last().textContent(),"Sign out",tag+" sign out is final scrollable control");
      const confirmation=page.waitForEvent("dialog").then(async dialog=>{assert.equal(dialog.message(),"Sign out of 1Muslim?");await dialog.dismiss()});
      await Promise.all([confirmation,tap(signout)]);
      assert.equal(await drawer.isVisible(),true,tag+" canceled sign-out keeps drawer and session");
      await drawer.evaluate(el=>el.scrollTop=0);
     }
     const pinned=drawer.getByRole("navigation",{name:"Pinned",exact:true});
     await pinned.waitFor();
     const heights=await pinned.locator(".smhDrawerRow").evaluateAll(rows=>rows.map(r=>r.getBoundingClientRect().height));
     assert.ok(heights.length>=4&&heights.every(h=>h>=43.5),tag+" pinned touch targets "+JSON.stringify(heights));
     if(!member){
      assert.equal(await groups.count(),0,tag+" guest cannot read the seeded private activity");
      assert.equal(await drawer.getByText("Conversation studio",{exact:true}).count(),0);
     }else{
      await groups.waitFor();
      assert.equal(await groups.count(),1);
      assert.equal(await groups.getByText("This Week",{exact:true}).count(),1);
      assert.equal(await groups.getByText("Prior Week",{exact:true}).count(),1);
      const current=groups.locator('[data-recent-group="current:HudHud"]');
      const prior=groups.locator('[data-recent-group="prior:HudHud"]');
      await current.waitFor();await prior.waitFor();
      assert.equal(await current.count(),1);assert.equal(await prior.count(),1);
      const currentToggle=current.locator(".smhRecentGroupToggle"),priorToggle=prior.locator(".smhRecentGroupToggle");
      await tap(currentToggle);
      assert.equal(await currentToggle.getAttribute("aria-expanded"),"true");
      assert.equal(await priorToggle.getAttribute("aria-expanded"),"false");
      assert.equal(await current.locator(".smhRecentGroupRows button").count(),1,tag+" same-week duplicate deduped");
      await tap(priorToggle);
      assert.equal(await currentToggle.getAttribute("aria-expanded"),"true");
      assert.equal(await priorToggle.getAttribute("aria-expanded"),"true");
      assert.equal(await prior.locator(".smhRecentGroupRows button").count(),1);
      await tap(currentToggle);
      assert.equal(await currentToggle.getAttribute("aria-expanded"),"false");
      assert.equal(await priorToggle.getAttribute("aria-expanded"),"true");
      const search=groups.getByRole("searchbox",{name:"Search recent activity",exact:true});
      assert.equal(await search.count(),1);
      assert.equal(await drawer.locator('input[placeholder="Search your activity"]').count(),1,tag+" exactly one visible activity search");
      assert.equal(await drawer.locator(".smhRecentPrivacy").count(),1,tag+" exactly one activity privacy control");
      await search.fill("Conversation studio");
      await groups.locator('[data-recent-group="current:Messages"]').waitFor({state:"detached"});
      assert.equal(await current.count(),1);assert.equal(await prior.count(),1);
      await search.fill("No such fixture topic");
      await groups.getByText("No matching recent activity.",{exact:true}).waitFor();
      assert.equal(await groups.getByText("This Week",{exact:true}).count(),0);
      assert.equal(await groups.getByText("Prior Week",{exact:true}).count(),0);
     }
     await close();await page.locator(".smhDrawerHost").waitFor({state:"detached"});
     await open();await drawer.waitFor();
     assert.equal(await drawer.count(),1);
     if(member){
      await groups.waitFor();
      assert.equal(await groups.getByText("This Week",{exact:true}).count(),1);
      assert.equal(await groups.getByText("Prior Week",{exact:true}).count(),1);
      assert.equal(await groups.getByRole("searchbox",{name:"Search recent activity",exact:true}).inputValue(),"");
      // Exercise a mounted navigation race with a still-valid duplicate URL.
      // The row selected here is the first seeded current-week ID.
      const current=groups.locator('[data-recent-group="current:HudHud"]');
      await tap(current.locator(".smhRecentGroupToggle"));
      const selected=current.locator(".smhRecentGroupRows button");
      assert.equal(await selected.count(),1,tag+" one current destination before race");
      const beforeUrl=page.url(), navigations=[];
      const recordNavigation=frame=>{if(frame===page.mainFrame())navigations.push(frame.url())};
      page.on("framenavigated",recordNavigation);
      removeDuringAuthorization=true;
      const [authorized]=await Promise.all([
       page.waitForResponse(r=>{const u=new URL(r.url());return u.origin===auth.url&&u.pathname==="/auth/v1/user"&&r.request().method()==="GET"&&r.status()===200}),
       tap(selected)
      ]);
      await authorized.finished();
      assert.equal(removedDuringAuthorization,1,tag+" clicked row removed before auth reply");
      // Bounded observation of a forbidden side effect after the real response;
      // no forced click, and no fake navigation or skipped request.
      await page.waitForTimeout(500);
      page.off("framenavigated",recordNavigation);
      assert.equal(page.url(),beforeUrl,tag+" removed ID cannot navigate through duplicate URL");
      assert.equal(navigations.length,0,tag+" no main-frame navigation on removed ID");
      assert.equal(await drawer.isVisible(),true,tag+" rejected navigation leaves drawer open");
      await page.evaluate(({owner,event})=>window.dispatchEvent(new CustomEvent(event,{detail:{ownerId:owner}})),{owner,event:ACCOUNT_RECENTS_CHANGED});
      console.log("PASS mounted LiveReCents same-destination removed-ID rejection",tag);
      // Exercise the actual mounted mutation path, not a synthetic component call.
      // The denial may retire only the group or the entire private drawer.
      const storageSnapshot=()=>page.evaluate(k=>[localStorage.getItem(k),localStorage.getItem(k+":consent:2026-12-22"),localStorage.getItem(k+":paused")],key);
      const beforeDenial=await storageSnapshot();
      assert.equal(beforeDenial[2],"0",tag+" fixture activity initially enabled");
      await tap(groups.locator(".smhRecentPrivacy summary"));
      const pause=groups.getByRole("button",{name:"Pause activity",exact:true});
      await pause.waitFor({state:"visible"});
      denyUser=true;
      await Promise.all([
       page.waitForResponse(r=>{const u=new URL(r.url());return u.origin===auth.url&&u.pathname==="/auth/v1/user"&&r.request().method()==="GET"&&r.status()===403}),
       tap(pause)
      ]);
      await groups.waitFor({state:"hidden"});
      assert.deepEqual(await storageSnapshot(),beforeDenial,tag+" denied pause does not mutate consent or activity");
      assert.equal(await drawer.getByText("Conversation studio",{exact:true}).count(),0,tag+" denied owner history is no longer mounted");
      console.log("PASS mounted LiveReCents mutation authorization denial",tag);
     }else assert.equal(await groups.count(),0);
     if(await drawer.isVisible())await close();
     await page.locator(".smhDrawerHost").waitFor({state:"detached"});
     assert.deepEqual(forbidden,[],tag+" no private write or paid requests");
     assert.deepEqual(pageErrors,[],tag+" no uncaught page errors");
     console.log("PASS compact LiveReCents",tag,member?"member":"guest","synthetic device history, actual mounted UI");
    }catch(e){errors.push(e);console.error("FAIL compact LiveReCents",tag,member?"member":"guest",e)}
    finally{await ctx.close()}
   }
  }finally{await browser.close()}
 }
}finally{await auth.close()}
if(errors.length)throw new AggregateError(errors,"Compact drawer acceptance failed");
