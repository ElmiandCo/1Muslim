// Feature scope for the existing #1593 isolated runner. No hosted calls.
// Browser projections are synthetic; backend RLS/filtering is tested separately.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {loopbackOrigin,allowedLocalRead} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
assert.equal(process.env.HUDHUD_RELEASE_FIXTURE,"1");
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,"http://127.0.0.1:3211");
assert.equal(process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE,"off");
const origin=loopbackOrigin(process.env.HUDHUD_SMOKE_URL);
const {webkit,chromium}=createRequire(import.meta.url)("playwright");
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const thread="33333333-3333-4333-8333-333333333333",message="44444444-4444-4444-8444-444444444444";
const notice="55555555-5555-4555-8555-555555555555",at="2026-12-25T00:00:00Z";
const endpoint="/api/recents/incoming";
const messageHref="/messages?conversation="+thread+"&message="+message;
const fixture=(identity=owner,title="Fixture sender")=>({owner:identity,partial:false,groups:[
 {kind:"messages",unread:1,rows:[{id:message,title,body:"Fixture allowed message",avatar:null,at,unread:true,href:messageHref}]},
 {kind:"notifications",unread:null,rows:[{id:notice,title:"Fixture notice",body:"Fixture notification",avatar:null,at,unread:true,href:"/notifications"}]}
]});
const auth=await startShopAuthFixture({appOrigin:origin});
try{
 for(const [engine,mobile] of [[webkit,true],[chromium,false]]){
  const browser=await engine.launch();
  const tag=mobile?"WebKit phone":"Chromium desktop";
  try{
   for(const member of [false,true]){
    const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce",serviceWorkers:"block"});
    let releasePending;
    try{
     if(member)await ctx.addCookies([auth.cookie]);
     // Real Next endpoint identity guard: never intercept these request-context GETs.
     const wrong=await ctx.request.get(origin+endpoint,{headers:{"x-recents-owner":member?other:owner},maxRedirects:0});
     assert.equal(wrong.status(),401,tag+" unauthorized incoming endpoint");
     assert.match(wrong.headers()["cache-control"]||"",/no-store/);
     const missing=await ctx.request.get(origin+endpoint,{maxRedirects:0});
     assert.equal(missing.status(),401);
     await ctx.routeWebSocket("**/*",ws=>ws.close());
     const calls=[],forbidden=[],errors=[];
     let mode="normal",navigation=null;
     await ctx.route("**/*",async route=>{
      const req=route.request(),u=new URL(req.url()),method=req.method(),p=u.pathname;
      const json=(data,status=200)=>route.fulfill({status,json:data,headers:{"access-control-allow-origin":origin,"access-control-allow-credentials":"true","access-control-allow-headers":req.headers()["access-control-request-headers"]||"*","access-control-allow-methods":"GET, OPTIONS","cache-control":"no-store"}});
      if(u.origin===auth.url){
       if(["GET","OPTIONS"].includes(method)&&["/auth/v1/user","/rest/v1/profiles"].includes(p))return route.continue();
       if(method==="OPTIONS"||method==="GET")return json([]);
       return route.abort();
      }
      if(u.origin!==origin)return route.abort();
      if(p===endpoint){
       calls.push({method,owner:req.headers()["x-recents-owner"]});
       if(!member||method!=="GET"||req.headers()["x-recents-owner"]!==owner){forbidden.push(method+" "+p);return route.abort()}
       if(mode==="hold"||mode==="hold-timeout"){
        const staleTitle=mode==="hold"?"Stale closed drawer":"Stale timed-out drawer";
        await new Promise(resolve=>{releasePending=resolve});
        return json(fixture(owner,staleTitle)).catch(()=>{});
       }
       if(mode==="temporary")return json({error:"Unavailable"},503);
       if(mode==="denied")return json({error:"Unauthorized"},401);
       return json(mode==="wrong"?fixture(other,"Wrong owner secret"):fixture());
      }
      if(p==="/messages"){
       navigation=u.pathname+u.search;
       return route.fulfill({contentType:"text/html",body:"<!doctype html><title>Isolated navigation sink</title>"});
      }
      if(p.startsWith("/api/")){
       if(method!=="GET"&&/recents|messages|notifications|discover\/ask|voice|transcrib|stories/i.test(p))forbidden.push(method+" "+p);
       return method==="GET"?json({results:[],items:[],images:[]}):route.abort();
      }
      if(allowedLocalRead(origin,req.url(),method))return route.continue();
      return route.abort();
     });
     const page=await ctx.newPage();
     page.setDefaultTimeout(15000);page.on("pageerror",e=>errors.push(e.message));
     await page.addInitScript(()=>{
      if(location.hostname!=="127.0.0.1")return;
      localStorage.setItem("1muslim:hudhud:voice-read-aloud","off");
      localStorage.setItem("1muslim:hudhud:auto-listen","off");
     });
     const tap=async loc=>mobile?loc.tap():loc.click();
     await page.goto(origin+"/search",{waitUntil:"domcontentloaded"});
     const host=page.locator(".hhEntryHost");await host.waitFor({state:"attached"});
     if(await host.getAttribute("data-ready")!=="true")await tap(page.locator(".hhEntryOverlay button.hhEntryContinue:visible").first());
     await page.locator(".hhEntryHost[data-ready=true]").waitFor({state:"attached"});
     if(!member){
      const later=page.getByRole("button",{name:"Not now, continue without microphone",exact:true});
      if(await later.isVisible()){await tap(later);await later.waitFor({state:"detached"})}
     }
     const open=()=>tap(page.getByRole("button",{name:"Open Home drawer",exact:true}));
     const close=()=>tap(page.getByRole("button",{name:"Close account menu",exact:true}));
     const incoming=page.getByRole("region",{name:"Incoming activity",exact:true});
     await open();
     if(!member){
      await page.getByRole("complementary",{name:"Live ReCents menu"}).waitFor();
      assert.equal(await incoming.count(),0,tag+" guest has no private projection");
      assert.deepEqual(calls,[]);
     }else{
      await incoming.getByLabel("1 unread",{exact:true}).waitFor();
      await tap(incoming.getByRole("button",{name:"Messages 1 unread"}));
      await incoming.getByText("Fixture allowed message",{exact:true}).waitFor();
      await tap(incoming.getByRole("button",{name:/^Notifications/}));
      await incoming.getByText("Unread total unavailable; showing verified recent activity.").waitFor();
      await close();await incoming.waitFor({state:"detached"});
      // A pending response from a closed drawer must not populate the next mount.
      mode="hold";await open();
      for(let i=0;i<150&&!releasePending;i++)await page.waitForTimeout(100);
      assert.equal(typeof releasePending,"function",tag+" pending projection requested");
      await close();await incoming.waitFor({state:"detached"});
      mode="wrong";await open();
      await incoming.getByRole("status").filter({hasText:"Some incoming activity is unavailable"}).waitFor();
      releasePending();releasePending=undefined;
      await page.waitForTimeout(200);
      assert.equal(await page.getByText("Wrong owner secret",{exact:true}).count(),0);
      assert.equal(await page.getByText("Stale closed drawer",{exact:true}).count(),0);
      assert.equal(await incoming.getByLabel("1 unread",{exact:true}).count(),0);
      await close();mode="normal";await open();
      await incoming.getByLabel("1 unread",{exact:true}).waitFor();
      // Transient endpoint failures clear previews, but the existing poll recovers.
      const unavailable=incoming.getByRole("status").filter({hasText:"Some incoming activity is unavailable"});
      mode="temporary";
      await unavailable.waitFor({timeout:22000});
      assert.equal(await incoming.getByLabel("1 unread",{exact:true}).count(),0,tag+" no stale badge during 503");
      assert.equal(await incoming.getByText("Fixture sender",{exact:true}).count(),0,tag+" no stale sender during 503");
      mode="normal";
      await incoming.getByLabel("1 unread",{exact:true}).waitFor({timeout:22000});
      await unavailable.waitFor({state:"detached"});
      // Keep the same mounted drawer open during an actual stalled poll.
      // No focus/visibility/auth event is injected: deadline and recovery are native.
      mode="hold-timeout";
      for(let i=0;i<220&&!releasePending;i++)await page.waitForTimeout(100);
      assert.equal(typeof releasePending,"function",tag+" held-open poll requested");
      const late=releasePending;releasePending=undefined;
      try{
       mode="normal";
       assert.equal(await incoming.getByLabel("1 unread",{exact:true}).count(),1,tag+" original badge visible before deadline");
       await unavailable.waitFor({timeout:12500});
       assert.equal(await incoming.getByLabel("1 unread",{exact:true}).count(),0,tag+" timeout clears unread badge");
       assert.equal(await incoming.getByText("Fixture sender",{exact:true}).count(),0,tag+" timeout clears private preview");
       await incoming.getByLabel("1 unread",{exact:true}).waitFor({timeout:22000});
       await unavailable.waitFor({state:"detached"});
       await incoming.getByText("Fixture sender",{exact:true}).waitFor();
       late();
       await page.waitForTimeout(200);
       assert.equal(await incoming.getByText("Stale timed-out drawer",{exact:true}).count(),0,tag+" late response cannot replace recovered projection");
       assert.equal(await incoming.getByLabel("1 unread",{exact:true}).count(),1,tag+" recovered badge remains");
      }finally{late()}
      // A definitive denial must not be undone merely by a successful later endpoint.
      mode="denied";
      await unavailable.waitFor({timeout:22000});
      assert.equal(await incoming.getByLabel("1 unread",{exact:true}).count(),0,tag+" no stale badge during 401");
      const deniedCalls=calls.length;
      mode="normal";
      await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
      // Observe a complete production polling period without injecting an Auth event.
      await page.waitForTimeout(16000);
      assert.equal(calls.length,deniedCalls,tag+" revoked lease cannot fetch on focus or poll");
      assert.equal(await incoming.getByText("Fixture sender",{exact:true}).count(),0,tag+" revoked lease cannot restore rows");
      await close();await incoming.waitFor({state:"detached"});
      await open();
      await incoming.getByLabel("1 unread",{exact:true}).waitFor();
      await tap(incoming.getByRole("button",{name:"Messages 1 unread"}));
      await tap(incoming.getByRole("button",{name:/Fixture sender.*Fixture allowed message/}));
      await page.waitForURL(u=>u.pathname==="/messages"&&u.searchParams.get("conversation")===thread&&u.searchParams.get("message")===message);
      assert.ok(calls.length>=3&&calls.every(c=>c.method==="GET"&&c.owner===owner));
      // Navigation may use client-side history rather than the isolated HTTP sink.
      if(navigation)assert.equal(navigation,messageHref);
     }
     assert.deepEqual(forbidden,[],tag+" no incoming acknowledgement or paid requests");
     assert.deepEqual(errors,[],tag+" no uncaught page errors");
     console.log("PASS mounted incoming activity",tag,member?"member":"guest","synthetic projections; real unauthorized endpoint checks");
    }finally{releasePending?.();await ctx.close()}
   }
  }finally{await browser.close()}
 }
}finally{await auth.close()}
