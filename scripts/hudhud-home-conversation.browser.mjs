// Run with Playwright installed against a localhost Next build using CI's
// example.supabase.co placeholders. All account, recognition and answer data
// are synthetic. Actual Home components and their fetch bodies are exercised.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {loopbackOrigin,allowedLocalRead} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
import {hudHudQuota,HUDHUD_ACCESS_LIMITS,hudHudLimitOffer} from "../app/lib/hudhud-access-ladder.mjs";
import {HUDHUD_FREE_LIMIT_CODE} from "../app/lib/hudhud-limit-upgrade.mjs";
const {webkit,chromium}=createRequire(import.meta.url)("playwright");
const url=loopbackOrigin("http://127.0.0.1:"+(process.env.PORT||"3203"));
const isolated=process.env.HUDHUD_RELEASE_FIXTURE==="1";
const nightSky=isolated&&process.env.HUDHUD_RELEASE_NIGHT_SKY==="1";
const auth=isolated?await startShopAuthFixture({appOrigin:url}):null;
const ark="Which prophet built the Ark? A) Musa B) Prophet Nuh (Noah) C) Yusuf D) Ibrahim";
const next="Correct. Prophet Nuh built the Ark. Which city is the Kaaba in? A) Makkah B) Cairo";
const account={id:"11111111-1111-4111-8111-111111111111",last_sign_in_at:"2026-12-01T00:00:00Z",user_metadata:{display_name:"Home Test"},app_metadata:{provider:"email"},aud:"authenticated",role:"authenticated"};
const session={access_token:"synthetic.local.test",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,refresh_token:"synthetic",user:account};
const cookie="base64-"+Buffer.from(JSON.stringify(session)).toString("base64url");
async function exercise(browser,member,mobile){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},
  isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?"no-preference":"reduce",serviceWorkers:"block"});
 if(member&&auth)await ctx.addCookies([auth.cookie]);
 await ctx.routeWebSocket("**/*",ws=>ws.close());
 const page=await ctx.newPage(),calls=[],outside=[],errors=[];
 const tier=member?"member":"guest";
 let exhausted=false;
 const quota=()=>({...hudHudQuota(tier,exhausted?HUDHUD_ACCESS_LIMITS[tier]:calls.length),unlocked:false,signedIn:member,securityAccess:false});
 page.setDefaultTimeout(12000);
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(({member,cookie,isolated,nightSky})=>{
  if(!location.hostname)return;
  localStorage.setItem("1muslim:hudhud:voice-read-aloud","off");
  localStorage.setItem("1muslim:hudhud:auto-listen","off");
  if(member&&!isolated)document.cookie="sb-example-auth-token="+cookie+"; path=/";
  if(nightSky){
   const status=new EventTarget();status.state="prompt";
   const originalQuery=navigator.permissions?.query?.bind(navigator.permissions);
   Object.defineProperty(navigator,"permissions",{configurable:true,value:{query:async descriptor=>{
    if(descriptor.name==="geolocation")return status;
    if(originalQuery)return originalQuery(descriptor);
    return {state:"prompt",addEventListener(){},removeEventListener(){}};
   }}});
   const probe={positionCalls:0,skyClears:0,permission:state=>{status.state=state;status.dispatchEvent(new Event("change"))}};
   Object.defineProperty(navigator,"geolocation",{configurable:true,value:{
    getCurrentPosition(_success,fail){probe.positionCalls++;fail?.({code:1,message:"Fixture location denied"})},
    watchPosition(_success,fail){probe.positionCalls++;fail?.({code:1,message:"Fixture location denied"});return 0},
    clearWatch(){}
   }});
   const clear=CanvasRenderingContext2D.prototype.clearRect;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){
    if(this.canvas.classList.contains("smhCinematicSky"))probe.skyClears++;
    return clear.apply(this,args);
   };
   window.releaseSkyProbe=probe;
  }
  window.SpeechRecognition=window.webkitSpeechRecognition=class {
   start(){window.mockMic=this;queueMicrotask(()=>this.onstart?.())}
   stop(){this.abort()}
   abort(){if(window.mockMic===this)window.mockMic=null;this.onend?.()}
   result(text,isFinal){this.onresult?.({results:[{0:{transcript:text,confidence:1},isFinal}]})}
  };
 },{member,cookie,isolated,nightSky});
 await ctx.route("**/*",async route=>{
  const req=route.request(),target=new URL(req.url()),path=target.pathname;
  const json=data=>route.fulfill({json:data,headers:{"access-control-allow-origin":url,"access-control-allow-credentials":"true",
   "access-control-allow-headers":req.headers()["access-control-request-headers"]||"*","access-control-allow-methods":"GET, POST, OPTIONS"}});
  if(auth&&target.origin===auth.url){
   if(["GET","OPTIONS"].includes(req.method())&&["/auth/v1/user","/rest/v1/profiles"].includes(path))return route.continue();
   if(req.method()==="GET")return json([]);
   return route.abort();
  }
  if(!isolated&&target.host==="example.supabase.co"){
   if(req.method()==="OPTIONS")return json({});
   if(path==="/auth/v1/user")return json(account);
   if(path.includes("/profiles"))return json([{id:account.id,display_name:"Home Test",first_name:"Home"}]);
   return json([]);
  }
  if(target.origin!==url)return route.abort();
  if(path==="/api/discover/ask"){
   // Status polling is a read, not a committed conversation turn.
   if(req.method()==="GET")return json(quota());
   if(req.method()!=="POST")return route.fulfill({status:405,json:{error:"Unsupported fixture method"}});
   let body;try{body=req.postDataJSON()}catch{body=null}
   if(typeof body?.message!=="string"||!body.message.trim())return route.fulfill({status:400,json:{error:"Invalid fixture question"}});
   calls.push(body);
   if(body.message==="Read another story"){
    exhausted=true;const offer=hudHudLimitOffer(tier);
    return route.fulfill({status:429,json:{code:HUDHUD_FREE_LIMIT_CODE,...quota(),upgradeUrl:offer.href,error:offer.message}});
   }
   const reply=calls.length===1?ark:calls.length===2?next:calls.length===3?"Right. Would you like another question?":"Here is another question. Would you like a clue?";
   return json({reply,images:[],matches:[],presentation:{kind:"text"},...quota()});
  }
  if(path.startsWith("/api/")){
   if(/web-search|discover\/search|deepwatch|approved-videos|content-discovery|hudhud\/shop/.test(path))outside.push(decodeURIComponent(target.pathname+target.search));
   if(path==="/api/stripe/status")return json({unlocked:true});
   return json({results:[],images:[],items:[]});
  }
  if(allowedLocalRead(url,req.url(),req.method()))return route.continue();
  return route.abort();
 });
 const tag=(mobile?"WebKit phone":"Chromium desktop")+" "+(member?"member":"guest");
 try{
  await page.goto(url+"/search",{waitUntil:"domcontentloaded"});
  // The entrance owns focus and keeps Home inert until the real Enter action.
  // Wait for the boundary, not the legacy hidden, readonly search textarea.
  const host=page.locator(".hhEntryHost");
  await host.waitFor({state:"attached"});
  if(await host.getAttribute("data-ready")!=="true"){
   await page.locator(".hhEntryOverlay button.hhEntryContinue:visible").first().click();
  }
  await page.locator(".hhEntryHost[data-ready=true]").waitFor({state:"attached"});
  await page.locator(member?".hhrOpen":".smhGuestListenControl").first().waitFor({state:"attached"});
  // Resolve the real optional guest microphone choice before typing. Never grant it by fixture setup.
  if(!member){
   const later=page.getByRole("button",{name:"Not now, continue without microphone",exact:true});
   if(await later.isVisible()){
    if(mobile)await later.tap();else await later.click();
    await later.waitFor({state:"detached"});
   }
  }
  // Test the mounted three-card composer when Home intentionally hides its legacy dock.
  const threeCard=await page.locator(".hhPanes[data-three-cards=true]").count()>0;
  const conversation=page.getByRole("region",{name:"Conversation and request card",exact:true});
  const ensureConversation=async()=>{
   if(!threeCard)return;
   await conversation.waitFor();
   const expand=conversation.getByRole("button",{name:"Expand conversation card",exact:true});
   if(await expand.isVisible()){if(mobile)await expand.tap();else await expand.click()}
  };
  await ensureConversation();
  const input=threeCard?conversation.getByRole("textbox",{name:"Ask a question",exact:true}):page.getByRole("textbox",{name:"Ask HudHud using your device keyboard",exact:true});
  await input.waitFor();
  const send=async s=>{
   await ensureConversation();
   if(isolated)await page.evaluate(({expected,threeCard})=>{
    // Observe real events only; never prevent, synthesize or retarget interaction.
    window.releaseSendTrace?.dispose();
    const events=[],types=["focusin","focusout","pointerdown","pointerup","touchstart","touchend","click","submit"];
    const formSelector=threeCard?"form.hhThirdComposer":"form.hhOpenChatBar";
    const buttonSelector=threeCard?'button[aria-label="Send question"]':'button[aria-label="Send message to HudHud"]';
    const fieldSelector=threeCard?'input[aria-label="Ask a question"]':'textarea[aria-label="Ask HudHud using your device keyboard"]';
    const label=node=>node?.closest?.(buttonSelector)?"send":
     node?.matches?.(fieldSelector)?"input":
     node?.matches?.(formSelector)?"composer":node?.closest?.(formSelector)?"composer-child":"other";
    const observe=event=>{
     if(events.length>=48)return;
     const form=document.querySelector(formSelector);
     const button=form?.querySelector(buttonSelector);
     const field=form?.querySelector(fieldSelector);
     const box=button?.getBoundingClientRect();
     const sample={type:event.type,target:label(event.target),active:label(document.activeElement),
      trusted:event.isTrusted,defaultPrevented:event.defaultPrevented,
      fieldMatchesFixture:field?.value===expected,formCount:document.querySelectorAll(formSelector).length,
      sendBox:box?[Math.round(box.x),Math.round(box.y),Math.round(box.width),Math.round(box.height)]:null};
     events.push(sample);
     queueMicrotask(()=>{sample.defaultPreventedAfter=event.defaultPrevented});
    };
    for(const type of types)document.addEventListener(type,observe,true);
    window.releaseSendTrace={events,dispose(){for(const type of types)document.removeEventListener(type,observe,true)}};
   },{expected:s,threeCard});
   await input.fill(s);
   const button=threeCard?conversation.getByRole("button",{name:"Send question",exact:true}):page.getByRole("button",{name:"Send message to HudHud",exact:true});
   try{
    if(mobile)await button.tap();else await button.click();
   }catch(error){
    // Record layout only (no user values, tokens or HTML). Preserve the failure.
    const geometry=await button.evaluate(async el=>{
     const sample=()=>{const out=[];for(let node=el;node&&out.length<8;node=node.parentElement){
      const rect=node.getBoundingClientRect(),css=getComputedStyle(node);
      out.push({tag:node.tagName,classes:typeof node.className==="string"?node.className.slice(0,180):"",
       x:rect.x,y:rect.y,width:rect.width,height:rect.height,animation:css.animationName,
       transform:css.transform,translate:css.translate,position:css.position,animationState:css.animationPlayState,transition:css.transitionProperty});
     }const vv=window.visualViewport,active=document.activeElement;return {viewport:{width:innerWidth,height:innerHeight,scrollX,scrollY,visual:vv?{width:vv.width,height:vv.height,offsetLeft:vv.offsetLeft,offsetTop:vv.offsetTop,scale:vv.scale}:null},activeClass:typeof active?.className==="string"?active.className.slice(0,180):"",ancestors:out};};
     const samples=[sample()];
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     samples.push(sample());return samples;
    }).catch(()=>null);
    console.error(tag,"Send actionability geometry",JSON.stringify(geometry));throw error;
   }
  };
  const history=page.locator(".shcSpeechHistoryEntry p");
  const drawer=async key=>page.locator(".shcSpeechShelfGrip").first().press(key);
  const style=(selector,property)=>page.locator(selector).first().evaluate((el,key)=>getComputedStyle(el)[key],property);
  const black="rgb(0, 0, 0)";
  const checkPane=async mode=>{
   await page.locator(`.shcSpeechShelf[data-mode=${mode}]`).waitFor({state:"attached"});
   const surfaces=[".shcRestoredCommandDock",".shcVoiceFloat"];
   if(mode!=="hidden")surfaces.push(".shcSpeechShelf");
   for(const selector of surfaces)assert.equal(await style(selector,"backgroundColor"),black,tag+" "+mode+" "+selector);
  };
  const readableOnBlack=async selector=>{
   const fill=await style(selector,"webkitTextFillColor");
   const [r,g,b]=fill.match(/\d+/g).map(n=>Number(n)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
   assert.ok((.2126*r+.7152*g+.0722*b+.05)/.05>=4.5,tag+" "+selector+" "+fill);
  };
  const done=async n=>{
   await drawer("End");
   await history.nth(n===5?1:n*2-1).waitFor({state:"attached"});
   assert.equal(calls.length,n,tag);
   if(n!==4)await drawer("Home");
  };
  const voice=async text=>{
   if(!await page.evaluate(()=>!!window.mockMic)){
    if(member){
     await page.locator(".hhrOpen").evaluate(el=>el.click());
     await page.locator(".hhrActionMic").evaluate(el=>el.click());
    }else await page.locator(".smhGuestListenControl").evaluate(el=>el.click());
   }
   await page.waitForFunction(()=>!!window.mockMic);
   await page.evaluate(text=>window.mockMic.result(text,false),text);
   await page.locator(".shcIntentCanvas").first().waitFor({state:"attached"});
   const before=calls.length;
   await page.waitForTimeout(380);
   assert.equal(calls.length,before);
   await readableOnBlack(".shcEditorialWord");
   await page.evaluate(text=>{window.mockMic.result(text,true);window.mockMic?.result(text,true)},text);
  };
  // The member drawer shares hhHomeTheme; select the actual day/night toggle by its accessible name.
  const theme=page.getByRole("button",{name:/^Switch to (?:day|night) mode$/});
  await theme.waitFor();
  if(!await page.locator(".hhPanes[data-night=true]").count())await theme.click();
  await page.locator(".hhPanes[data-night=true]").waitFor();
  if(nightSky){
   const sky=page.locator(".smhCinematicBackdrop>.smhCinematicSky"),layer=page.locator(".smhCinematicBackdrop");
   await sky.waitFor({state:"attached"});
   await page.waitForFunction(()=>{const c=document.querySelector(".smhCinematicSky");return c&&c.width>1&&c.height>1&&c.dataset.skyGeometry==="J2000"&&window.releaseSkyProbe.skyClears>0});
   assert.equal(await sky.getAttribute("data-sky-reference"),"reference");
   assert.match(await layer.locator(".smhCinematicSkyReference").textContent(),/Fridley, MN reference/);
   assert.equal(await layer.locator("[data-fluid-strand]").count(),5);
   assert.equal(await layer.locator(".smhCinematicDepthOrb").count(),3);
   assert.ok(await sky.evaluate(c=>{const pixels=c.getContext("2d").getImageData(0,0,c.width,c.height).data;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>0)return true;return false}),tag+" actual canvas pixels");
   for(const state of ["denied","granted","prompt"]){
    await page.evaluate(state=>window.releaseSkyProbe.permission(state),state);
    assert.equal(await sky.getAttribute("data-sky-reference"),"reference",tag+" "+state+" without cached consent");
   }
   if(!mobile){
    assert.equal(await layer.getAttribute("data-ambient-paused"),"true");
    await page.waitForTimeout(350);
    const before=await page.evaluate(()=>window.releaseSkyProbe.skyClears);
    await page.waitForTimeout(2200);
    assert.equal(await page.evaluate(()=>window.releaseSkyProbe.skyClears),before,tag+" no repeated static redraw");
   }else{
    assert.equal(await layer.getAttribute("data-ambient-paused"),"false");
    const tap=await page.evaluate(()=>{
     const host=document.querySelector(".smhCinematicBackdrop")?.parentElement;
     for(let y=50;y<innerHeight-90;y+=32)for(let x=18;x<innerWidth-18;x+=24){
      const el=document.elementFromPoint(x,y);
      if(el&&host?.contains(el)&&!el.closest("button,a,input,textarea,select,video,iframe,[role=button],[contenteditable=true]"))return {x,y};
     }return null;
    });
    assert.ok(tap,tag+" noninteractive backdrop region");
    for(let n=0;n<6;n++)await page.touchscreen.tap(tap.x,tap.y);
    await page.waitForFunction(()=>document.querySelectorAll(".smhCinematicRipples>.smhCinematicRipple").length>0);
    assert.ok(await layer.locator(".smhCinematicRipple").count()<=4);
    assert.equal(await layer.locator("[data-fluid-strand]").count(),5);
    assert.equal(await sky.count(),1);
    const max=await page.evaluate(()=>{const max=document.documentElement.scrollHeight-innerHeight;scrollTo(0,Math.min(350,Math.max(0,max)));return max});
    assert.ok(max>0,tag+" actual Home has scroll range");
    await page.waitForFunction(()=>scrollY>0&&parseFloat(document.querySelector(".smhCinematicBackdrop").style.getPropertyValue("--hh-scroll-depth"))<0);
    await page.evaluate(()=>scrollTo(0,0));
   }
   assert.equal(await page.evaluate(()=>window.releaseSkyProbe.positionCalls),0,tag+" no geolocation request");
   await theme.click();await page.locator(".hhPanes[data-night=false]").waitFor();
   await page.waitForFunction(()=>{const c=document.querySelector(".smhCinematicSky");return c&&c.width===1&&c.height===1});
   await theme.click();await page.locator(".hhPanes[data-night=true]").waitFor();
   await page.waitForFunction(()=>document.querySelector(".smhCinematicSky")?.width>1);
   console.log("PASS",tag,"reference sky, real canvas, theme, motion and location-free rendering");
  }
  // Collect real Send evidence before legacy shelf checks; preserve the latter.
  if(threeCard){
   await send("Quiz me on Islamic history");
   await conversation.locator(".hhThirdAssistant p").waitFor();
   assert.equal(calls.length,1,tag+" exactly one real question");
   assert.equal(calls[0].chat,true);assert.deepEqual(calls[0].history,[]);
   assert.equal(await input.inputValue(),"");
   assert.equal(await conversation.locator(".hhThirdAssistant p").innerText(),ark);
   if(isolated){
    const trace=await page.evaluate(()=>window.releaseSendTrace?.events??[]);
    assert.ok(trace.some(e=>e.type==="click"&&e.target==="send"&&e.trusted),tag+" trusted current composer click");
    assert.ok(trace.some(e=>e.type==="submit"&&e.target==="composer"),tag+" native current composer submit");
   }
   console.log("PASS",tag,"three-card current composer, real Send and fixture response");
  }else{await send("Quiz me on Islamic history")}
  await checkPane("hidden");
  await done(1);
  assert.equal(calls[0].chat,true);assert.deepEqual(calls[0].history,[]);
  await readableOnBlack(".shcCinemaNow");
  await drawer("Enter");await checkPane("half");
  await drawer("End");await checkPane("full");
  await readableOnBlack(".shcSpeechHistoryEntry[data-messenger-speaker=hudhud] p");
  await drawer("Home");await checkPane("hidden");
  await voice("B .. Noah");await done(2);
  assert.equal(calls[1].query,"");assert.equal(calls[1].chat,true);
  assert.equal(calls[1].message,"B .. Noah");assert.equal(calls[1].history.at(-1).content,ark);
  assert.equal(await input.inputValue(),"");
  await page.waitForTimeout(350);
  assert.equal(await page.locator(".shcIntentCanvas,.shcUserTopSpeech").count(),0);
  await send("A");await done(3);
  assert.equal(calls[2].history.at(-1).content,next);assert.equal(calls[2].chat,true);
  await send("yes");await done(4);
  assert.equal(calls[3].history.length,6);assert.equal(calls[3].query,"");
  assert.deepEqual((await history.allTextContents()).slice(0,6),["Quiz me on Islamic history",ark,"B .. Noah",next,"A","Right. Would you like another question?"]);
  assert.equal(await page.locator(".shcIntentCanvas,.shcUserTopSpeech").count(),0);
  assert.ok(!outside.some(q=>/noah|quiz|trivia|(?:\?|&)q=(?:yes|a)\b/i.test(q)),outside.join(","));
  await send("reset conversation");
  await page.waitForFunction(()=>!document.querySelector(".shcSpeechHistoryEntry"));
  await drawer("Home");await send("I earned a certificate");await done(5);
  assert.deepEqual(calls[4].history,[]);assert.equal(calls[4].chat,true);
  await send("Read another story");
  const card=".shcFreeLimitUpgrade";
  await page.locator(card).waitFor();
  await checkPane("hidden");
  assert.equal(await style(card,"backgroundColor"),black,tag);
  assert.equal(await style(card,"backgroundImage"),"none",tag);
  for(const selector of ["strong","p","small"])await readableOnBlack(card+" "+selector);
  await theme.click();await page.locator(".hhPanes[data-night=false]").waitFor();
  assert.notEqual(await style(".shcVoiceFloat","backgroundColor"),black,tag);
  assert.match(await style(card,"backgroundImage"),/gradient/,tag);
  assert.deepEqual(errors,[]);
  console.log("PASS",tag,calls.length,"committed requests");
 } catch(error){
  const sendTrace=isolated?await page.evaluate(()=>window.releaseSendTrace?.events??[]).catch(()=>[]):[];
  console.error(tag,"last real Send event trace (fixture equality only)",JSON.stringify(sendTrace));
  console.error(tag,{errors,calls,searches:outside.slice(-8),visible:(await page.locator("body").innerText()).slice(0,380)});
  throw error;
 }finally{await ctx.close()}
}
const mobile=process.argv[2]!=="chromium";
let browser;
async function exerciseAccounts(run, report) {
 const failures=[];
 for(const member of [false,true]){
  try{await run(member)}
  catch(error){const account=member?"member":"guest";failures.push(error);report(account,error)}
 }
 if(failures.length)throw new AggregateError(failures,"One or more Home account cases failed");
}
// Scoped location invitation evidence, independent of the generic composer.
// Auth and decisions are synthetic reads. Only pending-position cases tap consent against a held, synthetic geolocation callback; all writes and external requests remain blocked.
async function exerciseNightConsent(browser,mobile,mode){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:"block"});
 const reads=[],writes=[],declines=[];
 let signedOut=false;
 const cancelling=mode==="cancel-pending-position";
 const pendingPosition=cancelling||mode==="signout-pending-position"||mode==="switch-pending-position";
 // All account transitions are synthetic SDK notifications; never use hosted auth.
 // A distinct signed-in fixture identity is deliberately ineligible (declined).
 const initialSession=JSON.parse(Buffer.from(auth.cookie.value.slice("base64-".length),"base64url").toString("utf8"));
 const secondUser={...initialSession.user,id:"22222222-2222-4222-8222-222222222222",user_metadata:{display_name:"Second Fixture"}};
 let currentSession=initialSession;
 const makeSession=(user,kind)=>{
  const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims=JSON.parse(Buffer.from(initialSession.access_token.split(".")[1],"base64url").toString("utf8"));
  const token=initialSession.access_token.split(".")[0]+"."+encode({...claims,sub:user.id})+"."+Buffer.from("fixture-only-"+kind).toString("base64url");
  return {...initialSession,user,access_token:token,refresh_token:"fixture-only-"+kind};
 };
 try{
  await ctx.addCookies([auth.cookie]);
  await ctx.routeWebSocket("**/*",ws=>ws.close());
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(({pendingPosition})=>{
   localStorage.setItem("1muslim:hudhud:auto-listen","off");
   localStorage.setItem("1muslim:hudhud:voice-read-aloud","off");
   window.releaseConsentPositionCalls=0;
   Object.defineProperty(navigator,"geolocation",{configurable:true,value:{
    getCurrentPosition(ok,fail){window.releaseConsentPositionCalls++;if(pendingPosition){window.releaseConsentPendingPosition=()=>ok({coords:{latitude:0,longitude:0,accuracy:1},timestamp:Date.now()});return}fail?.({code:1,message:"fixture only"})},
    watchPosition(_ok,fail){window.releaseConsentPositionCalls++;fail?.({code:1,message:"fixture only"});return 0},clearWatch(){}
   }});
  },{pendingPosition});
  await ctx.route("**/*",async route=>{
   const req=route.request(),target=new URL(req.url()),path=target.pathname,method=req.method();
   const json=data=>route.fulfill({json:data,headers:{"access-control-allow-origin":url,"access-control-allow-credentials":"true","cache-control":"no-store"}});
   if(target.origin===auth.url){
    if(method==="OPTIONS")return route.continue();
    if(method!=="GET"){
      // Only the exact synthetic decline is acknowledged locally; all real writes remain impossible.
      if(cancelling&&method==="POST"&&path==="/rest/v1/profile_location_prompts"&&req.headers().authorization==="Bearer "+currentSession.access_token&&target.searchParams.get("on_conflict")==="user_id"){
       let body;try{body=req.postDataJSON()}catch{body=null}
       if(body&&body.user_id===currentSession.user.id&&body.decision==="declined"&&typeof body.decided_at==="string"&&Number.isFinite(Date.parse(body.decided_at))&&Object.keys(body).sort().join(",")==="decided_at,decision,user_id"){
        declines.push(body.decision);return route.fulfill({status:201,headers:{"access-control-allow-origin":url,"access-control-allow-credentials":"true","cache-control":"no-store"},body:""});
       }
      }
      if(["/rest/v1/profiles","/rest/v1/profile_location_prompts"].includes(path))writes.push(path);return route.abort()
     }
    if(signedOut){if(path==="/auth/v1/user")return route.fulfill({status:401,headers:{"access-control-allow-origin":url,"access-control-allow-credentials":"true","cache-control":"no-store"},json:{code:"bad_jwt",message:"fixture signed out"}});return route.abort()}
    if(path==="/rest/v1/profiles"&&target.searchParams.get("select")==="shahada_verified_at"){
     if(req.headers().authorization!=="Bearer "+currentSession.access_token||target.searchParams.get("id")!=="eq."+currentSession.user.id)return route.abort();
     reads.push("eligibility");return json([{shahada_verified_at:"2026-12-01T00:00:00Z"}]);
    }
    if(path==="/rest/v1/profile_location_prompts"){
     if(req.headers().authorization!=="Bearer "+currentSession.access_token||target.searchParams.get("user_id")!=="eq."+currentSession.user.id||target.searchParams.get("select")!=="decision")return route.abort();
     reads.push("decision");return json(mode==="declined"||currentSession.user.id===secondUser.id?[{decision:"declined"}]:[]);
    }
    if(currentSession!==initialSession&&["/auth/v1/user","/rest/v1/profiles"].includes(path)){
     if(req.headers().authorization!=="Bearer "+currentSession.access_token)return route.abort();
     if(path==="/auth/v1/user")return json(currentSession.user);
     const profile={id:currentSession.user.id,display_name:"Synthetic Fixture",first_name:"Synthetic",last_name:"Fixture",username:"synthetic-fixture",avatar_url:null,avatar_config:null};
     return json(req.headers().accept?.includes("vnd.pgrst.object")?profile:[profile]);
    }
    if(["/auth/v1/user","/rest/v1/profiles"].includes(path))return route.continue();
    return json([]);
   }
   if(target.origin!==url)return route.abort();
   if(method!=="GET"&&method!=="HEAD"){if(path==="/api/profile/reverse-geocode")writes.push(path);return route.abort()}
   if(path.startsWith("/api/"))return json({results:[],images:[],items:[]});
   if(allowedLocalRead(url,req.url(),method))return route.continue();
   return route.abort();
  });
  const decision=page.waitForResponse(r=>{const u=new URL(r.url());return u.origin===auth.url&&u.pathname==="/rest/v1/profile_location_prompts"&&r.request().method()==="GET"&&r.ok()});
  await page.goto(url+"/search",{waitUntil:"domcontentloaded"});
  const response=await decision;await response.finished();
  assert.ok(reads.includes("eligibility")&&reads.includes("decision"),"actual account eligibility and decision reads");
  const cue=page.getByRole("region",{name:"Make 1Muslim more local",exact:true});
  if(pendingPosition||["fresh","signout-visible","switch-visible","refresh-visible"].includes(mode)){
   await cue.waitFor({state:"visible",timeout:15000});
   assert.ok(await cue.getByRole("button",{name:"Use location",exact:true}).isVisible());
   assert.ok(await cue.getByRole("button",{name:"Not now",exact:true}).isVisible());
  }
  if(pendingPosition){
   await cue.getByRole("button",{name:"Use location",exact:true}).click();
   await page.locator(".locationConsentStatus").filter({hasText:"Finding your location"}).waitFor({state:"visible"});
   await page.waitForFunction(()=>typeof window.releaseConsentPendingPosition==="function");
   assert.equal(await page.evaluate(()=>window.releaseConsentPositionCalls),1,"one consented synthetic position request");
  }
  const deliverStalePosition=async()=>{
   if(!pendingPosition)return;
   await page.locator(".locationConsentStatus").waitFor({state:"detached",timeout:5000});
   await page.evaluate(()=>{const complete=window.releaseConsentPendingPosition;if(typeof complete!=="function")throw Error("Missing held position callback");delete window.releaseConsentPendingPosition;complete()});
  };
  if(cancelling){
    const declineResponse=page.waitForResponse(r=>{const u=new URL(r.url());return u.origin===auth.url&&u.pathname==="/rest/v1/profile_location_prompts"&&r.request().method()==="POST"&&r.ok()});
    const cancel=page.locator(".locationConsentStatus").getByRole("button",{name:"Not now",exact:true});
    if(mobile)await cancel.tap();else await cancel.click();
    const declined=await declineResponse;await declined.finished();
    assert.deepEqual(declines,["declined"],"exactly one fixture-only decline acknowledged");
    await deliverStalePosition();
    await page.waitForTimeout(10500);
    assert.equal(await cue.count(),0,"cancelled invitation must not reappear after stale coordinates");
   }else if(["switch-visible","switch-deferred","refresh-visible","switch-pending-position"].includes(mode)){
   const refresh=mode==="refresh-visible";
   if(mode==="switch-deferred")assert.equal(await cue.count(),0,"first account invitation must still be deferred");
   currentSession=makeSession(refresh?initialSession.user:secondUser,refresh?"refresh":"switch");
   const newDecision=page.waitForResponse(r=>{
    const u=new URL(r.url());
    return u.origin===auth.url&&u.pathname==="/rest/v1/profile_location_prompts"&&r.request().method()==="GET"&&r.request().headers().authorization==="Bearer "+currentSession.access_token&&u.searchParams.get("user_id")==="eq."+currentSession.user.id&&r.ok();
   });
   await ctx.addCookies([{...auth.cookie,value:"base64-"+Buffer.from(JSON.stringify(currentSession)).toString("base64url")}]);
   await page.evaluate(({key,event,session})=>{const channel=new BroadcastChannel(key);channel.postMessage({event,session});channel.close()},{key:auth.cookie.name,event:refresh?"TOKEN_REFRESHED":"SIGNED_IN",session:currentSession});
   if(!refresh)await cue.waitFor({state:"detached",timeout:2500});
   const result=await newDecision;await result.finished();
   assert.deepEqual(await result.json(),refresh?[]:[{decision:"declined"}],"new account decision was actually read");
   await deliverStalePosition();
   await page.waitForTimeout(10500);
   if(refresh)assert.ok(await cue.isVisible(),"same account refresh must preserve the invitation");
   else assert.equal(await cue.count(),0,"old account invitation must not reappear for declined second account");
  }else if(mode==="signout-visible"||mode==="signout-deferred"||mode==="signout-pending-position"){
   if(mode==="signout-deferred")assert.equal(await cue.count(),0,"invitation must still be deferred");
   // Exercise the actual browser SDK's cross-tab auth notification using only
   // the isolated synthetic session. Never call hosted sign-out or grant location.
   signedOut=true;
   await ctx.clearCookies({name:auth.cookie.name});
   await page.evaluate(key=>{const channel=new BroadcastChannel(key);channel.postMessage({event:"SIGNED_OUT",session:null});channel.close()},auth.cookie.name);
   await cue.waitFor({state:"detached",timeout:2500});
   await deliverStalePosition();
   await page.waitForTimeout(10500);
   assert.equal(await cue.count(),0,"signed-out invitation must not reappear");
  }else if(mode!=="fresh"){
   // Wait past the actual nine-second deferred invitation, not just initial mount.
   if(mode==="onboarding-route"){
    await page.waitForTimeout(500);
    await page.evaluate(()=>history.replaceState(history.state,"","/search?auth=shahada"));
    assert.equal(new URL(page.url()).searchParams.get("auth"),"shahada");
   }
   await page.waitForTimeout(10500);
   assert.equal(await cue.count(),0,"deferred location cue must stay absent: "+mode);
  }
  assert.equal(await page.evaluate(()=>window.releaseConsentPositionCalls),pendingPosition?1:0,"no unconsented or duplicate geolocation request");
  assert.deepEqual(declines,cancelling?["declined"]:[],"no unexpected fixture decline");
  assert.deepEqual(writes,[],"no coordinate, accepted decision, profile write or unexpected decline attempted");
  console.log("PASS scoped location invitation",mobile?"WebKit":"Chromium",mode);
 }finally{await ctx.close()}
}
try{
 browser=mobile?await webkit.launch():await chromium.launch({executablePath:process.env.HUDHUD_CHROME,args:["--disable-gpu"]});
 const failures=[];
 if(nightSky)for(const mode of ["fresh","declined","onboarding-route","signout-visible","signout-deferred","switch-visible","switch-deferred","refresh-visible","signout-pending-position","switch-pending-position","cancel-pending-position"]){
  try{await exerciseNightConsent(browser,mobile,mode)}
  catch(error){failures.push(error);console.error("FAIL scoped location invitation:",mode,error)}
 }
 try{await exerciseAccounts(member=>exercise(browser,member,mobile),(account,error)=>console.error("FAIL Home account case:",account,error))}
 catch(error){failures.push(error)}
 if(failures.length)throw new AggregateError(failures,"One or more Home or scoped location cases failed");
}finally{try{await browser?.close()}finally{await auth?.close()}}
