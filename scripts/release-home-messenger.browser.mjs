// Feature-side mounted Home Messenger acceptance for the existing #1593 runner.
// Synthetic loopback projections only: never use hosted credentials or data.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {loopbackOrigin,allowedLocalRead,fixturePngBase64} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
assert.equal(process.env.HUDHUD_RELEASE_FIXTURE,"1");
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,"http://127.0.0.1:3211");
assert.equal(process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE,"off");
const origin=loopbackOrigin(process.env.HUDHUD_SMOKE_URL);
const {webkit,chromium}=createRequire(import.meta.url)("playwright");
const owner="11111111-1111-4111-8111-111111111111";
const peerA="22222222-2222-4222-8222-222222222222",peerB="33333333-3333-4333-8333-333333333333";
const a="44444444-4444-4444-8444-444444444444",b="55555555-5555-4555-8555-555555555555";
const at="2026-12-25T00:00:00Z",avatarA="/assets/avatars/messenger-release-alpha.png",avatarB="/assets/avatars/messenger-release-beta.png";
const photo=b+"/"+peerB+"/fixture.png";
const peers=[{id:peerA,display_name:"Fixture Alpha",username:"fixture-alpha",avatar_url:avatarA},{id:peerB,display_name:"Fixture Beta",username:"fixture-beta",avatar_url:avatarB}];
const participants=[{conversation_id:a,user_id:owner},{conversation_id:a,user_id:peerA},{conversation_id:b,user_id:owner},{conversation_id:b,user_id:peerB}];
const message=(thread,body,attachment=false)=>({id:thread===a?"66666666-6666-4666-8666-666666666666":"77777777-7777-4777-8777-777777777777",conversation_id:thread,sender_id:thread===a?peerA:peerB,body,created_at:at,attachment_path:attachment?photo:null,attachment_type:attachment?"image":null});
const auth=await startShopAuthFixture({appOrigin:origin});
try{
 for(const [engine,mobile] of [[webkit,true],[chromium,false]]){
  const browser=await engine.launch();
  const tag=mobile?"WebKit phone":"Chromium desktop";
  try{
   for(const member of [false,true]){
    const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce",serviceWorkers:"block"});
    let releaseHeld,held=false,holdInbox=false,releaseInbox;
    try{
     if(member)await ctx.addCookies([auth.cookie]);
     await ctx.routeWebSocket("**/*",ws=>ws.close());
     const privateCalls=[],unexpectedWrites=[],errors=[],inboxNavigations=[];
     const png=Buffer.from(fixturePngBase64,"base64");
     const betaPng=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGOUzT3JAANMDEgANwcAQo4BW/exEiQAAAAASUVORK5CYII=","base64");
     await ctx.route("**/*",async route=>{
      const req=route.request(),u=new URL(req.url()),method=req.method(),p=u.pathname;
      const headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true","access-control-allow-headers":req.headers()["access-control-request-headers"]||"*","access-control-allow-methods":"GET, HEAD, OPTIONS, PATCH, POST","cache-control":"no-store"};
      const json=(data,status=200)=>route.fulfill({status,json:data,headers});
      if(u.origin===auth.url){
       if(p==="/auth/v1/user"&&["GET","OPTIONS"].includes(method))return route.continue();
       if(p==="/rest/v1/profiles"){
        if(method==="OPTIONS")return route.fulfill({status:204,headers});
        if(method!=="GET"){unexpectedWrites.push(method+" "+p);return route.abort()}
        if(u.searchParams.get("id")?.startsWith("in.(")){
         privateCalls.push({method,p});
         if(!member||req.headers().authorization!=="Bearer "+auth.token)return json({message:"fixture auth required"},401);
         return json(peers.filter(x=>u.searchParams.get("id").includes(x.id)));
        }
        return route.continue();
       }
       if(p==="/rest/v1/dm_participants"||p==="/rest/v1/dm_messages"||p.startsWith("/storage/v1/object/sign/dm-attachments/")){
        privateCalls.push({method,p});
        if(method==="OPTIONS")return route.fulfill({status:204,headers});
        if(!member||req.headers().authorization!=="Bearer "+auth.token)return json({message:"fixture auth required"},401);
        if(p==="/rest/v1/dm_participants"&&method==="PATCH"){
         const body=req.postDataJSON();
         if(u.searchParams.get("user_id")==="eq."+owner&&[a,b].some(id=>u.searchParams.get("conversation_id")==="eq."+id)&&Object.keys(body).length===1&&typeof body.last_read_at==="string")return route.fulfill({status:204,headers});
         unexpectedWrites.push(method+" "+p);return route.abort();
        }
        if(p==="/storage/v1/object/sign/dm-attachments/"+photo&&method==="POST")return json({signedURL:"/object/sign/dm-attachments/"+photo+"?token=fixture-only"});
        if(method!=="GET"){unexpectedWrites.push(method+" "+p);return route.abort()}
        if(p==="/rest/v1/dm_participants"){
         if(holdInbox&&u.searchParams.get("select")==="conversation_id,user_id"){
          holdInbox=false;await new Promise(resolve=>{releaseInbox=resolve});return json(participants).catch(()=>{});
         }
         return json(u.searchParams.get("select")?.includes("last_read_at")?[{conversation_id:a,last_read_at:null},{conversation_id:b,last_read_at:null}]:participants);
        }
        if(p==="/rest/v1/dm_messages"){
         // Model the real PostgREST predicate; the unsent row would otherwise
         // become the newest preview and appear in the selected conversation.
         const unsent={...message(a,"Unsent private fixture"),id:"88888888-8888-4888-8888-888888888888",created_at:"2026-12-25T00:01:00Z",deleted_at:"2026-12-25T00:02:00Z"};
         const includeActive=rows=>[unsent,...rows].filter(row=>u.searchParams.get("deleted_at")==="is.null"?!row.deleted_at:true);
         const thread=u.searchParams.get("conversation_id");
         if(thread==="eq."+a){
          if(!held){held=true;await new Promise(resolve=>{releaseHeld=resolve});return json([message(a,"Stale Alpha response")]).catch(()=>{})}
          return json(includeActive([message(a,"Fresh Alpha conversation")]));
         }
         if(thread==="eq."+b)return json([message(b,"Beta photo",true)]);
         return json(includeActive([message(a,"Alpha preview"),message(b,"Beta preview")]));
        }
        return route.abort();
       }
       if(method==="OPTIONS")return route.fulfill({status:204,headers});
       if(method==="GET")return json([]);
       return route.abort();
      }
      if(u.origin!==origin)return route.abort();
      if([avatarA,avatarB].includes(p)&&method==="GET")return route.fulfill({status:200,contentType:"image/png",body:p===avatarA?png:betaPng});
      if(p==="/messages"||p.startsWith("/messages/")){
       if(req.isNavigationRequest())inboxNavigations.push(p);
       return route.fulfill({status:409,contentType:"text/plain",body:"Home acceptance must not navigate to the full inbox"});
      }
      if(p.startsWith("/api/"))return method==="GET"?json({results:[],items:[],images:[]}):route.abort();
      if(allowedLocalRead(origin,req.url(),method))return route.continue();
      return route.abort();
     });
     // A signed photo is returned only from the synthetic storage origin.
     await ctx.route(auth.url+"/storage/v1/object/sign/dm-attachments/"+photo+"?token=fixture-only",route=>route.request().method()==="GET"?route.fulfill({status:200,contentType:"image/png",body:png}):route.fallback());
     const page=await ctx.newPage();page.setDefaultTimeout(15000);page.on("pageerror",e=>errors.push(e.message));
     await page.addInitScript(()=>{
      if(location.hostname!=="127.0.0.1")return;
      localStorage.setItem("1muslim:hudhud:voice-read-aloud","off");
      localStorage.setItem("1muslim:hudhud:auto-listen","off");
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
     const open=()=>tap(page.getByRole("button",{name:"Open Home drawer",exact:true}));
     await open();
     const drawer=page.getByRole("complementary",{name:"Live ReCents menu"});
     await drawer.waitFor();
     await tap(drawer.getByRole("button",{name:"Messages",exact:true}));
     // Both guest and member must mount the actual Home surface.
     const heading=page.getByText("CONNECT WITH THE UMMAH",{exact:true});
     await heading.waitFor({state:"visible"});
     assert.ok(["/","/search"].includes(new URL(page.url()).pathname),tag+" still on Home");
     const panel=heading.locator("xpath=../..");
     if(!member){
      await panel.getByText("Sign in to view and send messages.",{exact:true}).waitFor({state:"visible"});
      // In the compact view the composer is hidden, but must still be disabled.
      assert.equal(await panel.locator('input[aria-label="Write a message"]').isDisabled(),true,tag+" guest cannot compose");
      assert.equal(await panel.locator('button[aria-label="Send message"]').isDisabled(),true,tag+" guest cannot send");
      await page.waitForTimeout(500);
      assert.deepEqual(privateCalls,[],tag+" guest private traffic");
      assert.equal(await page.getByText("Fixture Alpha",{exact:true}).count(),0);
      assert.equal(await page.getByText("Fixture Beta",{exact:true}).count(),0);
     }else{
      // Fail closed on the currently missing mounted Home entry. No isolated
      // component, forced clicks or /messages navigation can pass this test.
      const width=await panel.evaluate(el=>el.getBoundingClientRect().width);
      const compact=mobile||width<=600;
      if(compact){
       const grid=heading.locator("xpath=../following-sibling::*[1]");
       const columns=await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/));
       assert.equal(columns.length,1,tag+" narrow mounted Messenger uses one pane");
      }
      const rowA=panel.getByRole("button",{name:/Fixture Alpha/}),rowB=panel.getByRole("button",{name:/Fixture Beta/});
      await rowA.waitFor({state:"visible"});await rowB.waitFor({state:"visible"});
      await rowA.getByText("Alpha preview",{exact:true}).waitFor({state:"visible"});
      assert.equal(await panel.getByText("Unsent private fixture",{exact:true}).count(),0);
      for(const [row,expectedAvatar] of [[rowA,avatarA],[rowB,avatarB]]){
       const portrait=row.locator("img");
       await portrait.waitFor({state:"visible"});
       await portrait.evaluate(img=>img.decode());
       const crop=await portrait.evaluate(img=>({src:img.getAttribute("src"),fit:getComputedStyle(img).objectFit,radius:getComputedStyle(img.parentElement).borderRadius,loaded:img.naturalWidth>0}));
       assert.equal(crop.src,expectedAvatar,tag+" stored avatar belongs to its own row");assert.equal(crop.fit,"cover");assert.equal(crop.radius,"50%");assert.equal(crop.loaded,true);
      }
      const all=panel.getByRole("button",{name:"All",exact:true}),unread=panel.getByRole("button",{name:"Unread",exact:true});
      assert.equal(await all.getAttribute("aria-pressed"),"true");
      await tap(unread);assert.equal(await unread.getAttribute("aria-pressed"),"true");
      await tap(all);assert.equal(await all.getAttribute("aria-pressed"),"true");
      const draft=panel.getByRole("textbox",{name:"Write a message",exact:true});
      await tap(rowA);
      for(let i=0;i<100&&!releaseHeld;i++)await page.waitForTimeout(100);
      assert.equal(typeof releaseHeld,"function",tag+" held Alpha read");
      await draft.fill("Alpha unsent draft");
      if(compact)await tap(panel.getByRole("button",{name:"Back to conversations"}));
      await tap(rowB);assert.equal(await draft.inputValue(),"");
      const img=panel.getByRole("img",{name:"Shared photo",exact:true});
      await img.waitFor({state:"visible"});await img.evaluate(el=>el.decode());
      if(compact)await tap(panel.getByRole("button",{name:"Back to conversations"}));
      await tap(rowA);
      await panel.getByText("Fresh Alpha conversation",{exact:true}).waitFor({state:"visible"});
      assert.equal(await panel.getByText("Unsent private fixture",{exact:true}).count(),0);
      releaseHeld();releaseHeld=undefined;
      await page.waitForTimeout(300);
      assert.equal(await panel.getByText("Stale Alpha response",{exact:true}).count(),0);
      assert.equal(await img.count(),0);assert.equal(await draft.inputValue(),"");

      // Closing the actual drawer must destroy private UI, not merely hide it.
      // Verify that reopening starts with clean thread, filter and draft state.
      await draft.fill("Private draft before close");
      if(compact)await tap(panel.getByRole("button",{name:"Back to conversations"}));
      await tap(rowB);
      await img.waitFor({state:"visible"});
      await draft.fill("Private Beta draft before close");
      await tap(drawer.getByRole("button",{name:"Close account menu",exact:true}));
      await heading.waitFor({state:"detached"});
      assert.equal(await panel.count(),0);
      assert.equal(await page.getByRole("img",{name:"Shared photo",exact:true}).count(),0);
      // Both intervals (5s message/12s inbox) must be torn down while closed.
      // Ignore requests already in flight before unmount, then measure new traffic.
      await page.waitForTimeout(500);
      const afterClose=privateCalls.filter(x=>x.p==="/rest/v1/dm_messages"&&x.method==="GET").length;
      await page.waitForTimeout(12500);
      assert.equal(privateCalls.filter(x=>x.p==="/rest/v1/dm_messages"&&x.method==="GET").length,afterClose,tag+" no private chooser polling while closed");
      await open();
      await drawer.waitFor({state:"visible"});
      await tap(drawer.getByRole("button",{name:"Messages",exact:true}));
      await heading.waitFor({state:"visible"});
      await rowB.waitFor({state:"visible"});
      assert.equal(await all.getAttribute("aria-pressed"),"true");
      assert.equal(await img.count(),0);
      if(!compact)assert.equal(await draft.inputValue(),"");
      await tap(rowB);
      await img.waitFor({state:"visible"});
      assert.equal(await draft.inputValue(),"",tag+" fresh draft after reopening");
      assert.ok(privateCalls.some(x=>x.p==="/rest/v1/dm_messages"&&x.method==="GET"));
      // Closing during a pending inbox membership read must not initiate a new
      // profile/read-marker/message request when the old response finally arrives.
      await tap(drawer.getByRole("button",{name:"Close account menu",exact:true}));
      await heading.waitFor({state:"detached"});
      holdInbox=true;
      await open();await drawer.waitFor({state:"visible"});
      await tap(drawer.getByRole("button",{name:"Messages",exact:true}));
      for(let i=0;i<100&&!releaseInbox;i++)await page.waitForTimeout(100);
      assert.equal(typeof releaseInbox,"function",tag+" held membership read");
      await tap(drawer.getByRole("button",{name:"Close account menu",exact:true}));
      await heading.waitFor({state:"detached"});
      await page.waitForTimeout(500);
      const beforeLateInbox=privateCalls.length;
      releaseInbox();releaseInbox=undefined;
      await page.waitForTimeout(750);
      assert.equal(privateCalls.length,beforeLateInbox,tag+" no follow-up private reads after delayed closed inbox");
     }
     assert.deepEqual(inboxNavigations,[],tag+" must never navigate to the full inbox");
     assert.ok(["/","/search"].includes(new URL(page.url()).pathname),tag+" remains on Home");
     assert.deepEqual(unexpectedWrites,[],tag+" only synthetic read markers and signed reads");
     assert.deepEqual(errors,[],tag+" no uncaught page errors");
     console.log("PASS mounted Home Messenger",tag,member?"member":"guest","synthetic fixture");
    }finally{releaseHeld?.();releaseInbox?.();await ctx.close()}
   }
  }finally{await browser.close()}
 }
}finally{await auth.close()}
