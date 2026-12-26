// Feature-scoped suite for the existing #1593 isolated release runner.
// Requires its shared loopback auth fixture; never run against a hosted deployment.
// Native MediaRecorder receives a generated silent Web Audio stream, NOT a physical mic.
// Permission denial and late permission delivery are deliberately synthetic.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {loopbackOrigin,allowedLocalRead} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
assert.equal(process.env.HUDHUD_RELEASE_FIXTURE,"1");
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,"http://127.0.0.1:3211");
assert.equal(process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE,"off");
const origin=loopbackOrigin(process.env.HUDHUD_SMOKE_URL);
const {webkit,chromium}=createRequire(import.meta.url)("playwright");
const auth=await startShopAuthFixture({appOrigin:origin});
try{
 for(const [engine,mobile] of [[webkit,true],[chromium,false]]){
  const browser=await engine.launch();
  const tag=mobile?"WebKit phone":"Chromium desktop";
  try{
   const guest=await browser.newContext({serviceWorkers:"block"});
   try{
    const denied=await guest.request.get(origin+"/drive",{maxRedirects:0});
    assert.ok([302,303,307,308].includes(denied.status()),tag+" guest Files denied");
    assert.equal(new URL(denied.headers().location,origin).pathname,"/auth");
   }finally{await guest.close()}
   const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce",serviceWorkers:"block"});
   try{
    await ctx.addCookies([auth.cookie]);
    await ctx.routeWebSocket("**/*",ws=>ws.close());
    const forbidden=[],errors=[];
    let wrongOwner=false;
    await ctx.route("**/*",async route=>{
     const req=route.request(),u=new URL(req.url()),method=req.method(),p=u.pathname;
     if(u.origin!==origin&&u.origin!==auth.url)return route.abort();
     const headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true",
      "access-control-allow-headers":req.headers()["access-control-request-headers"]||"*",
      "access-control-allow-methods":"GET, OPTIONS","cache-control":"no-store"};
     if(u.origin===auth.url){
      if(method==="OPTIONS")return route.fulfill({status:204,headers});
      if(method==="GET"&&p==="/auth/v1/user"&&wrongOwner)return route.fulfill({json:{id:"22222222-2222-4222-8222-222222222222",aud:"authenticated",role:"authenticated",app_metadata:{provider:"email"},user_metadata:{},created_at:"2026-12-01T00:00:00Z"},headers});
      if(method==="GET"&&["/auth/v1/user","/rest/v1/profiles"].includes(p))return route.continue();
      if(method==="GET"&&p==="/rest/v1/one_files")return route.fulfill({json:[],headers});
      if(method==="GET")return route.fulfill({json:[],headers});
      if(/one_files|storage\/v1/.test(p))forbidden.push(method+" "+p);
      return route.abort();
     }
     if(p.startsWith("/api/")){
      if(method!=="GET"&&/discover\/ask|hudhud|drive|upload|stories|voice|transcrib/i.test(p))forbidden.push(method+" "+p);
      return method==="GET"?route.fulfill({json:{results:[],items:[]}}):route.abort();
     }
     if(["GET","HEAD"].includes(method)&&p==="/drive")return route.continue();
     if(allowedLocalRead(origin,req.url(),method))return route.continue();
     return route.abort();
    });
    const before=auth.calls.length;
    const response=await ctx.request.get(origin+"/drive",{maxRedirects:0});
    assert.equal(response.status(),200,tag+" member server route");
    assert.ok(auth.calls.slice(before).some(c=>c.path==="/auth/v1/user"&&c.authorized),tag+" server checked fixture identity");
    const page=await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(()=>{
     if(location.hostname!=="127.0.0.1")return;
     const probe={mode:"defer",calls:0,pending:null,tracks:[],contexts:[]};
     // Never access the machine's microphone. MediaRecorder, Blob, URL
     // and playback implementations remain native.
     Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async constraints=>{
      if(!constraints?.audio||constraints.video)throw Error("Unexpected capture request");
      probe.calls++;
      if(probe.mode==="deny")throw new DOMException("Fixture denied","NotAllowedError");
      const Ctx=window.AudioContext||window.webkitAudioContext;
      const ctx=new Ctx(),dest=ctx.createMediaStreamDestination(),osc=ctx.createOscillator(),gain=ctx.createGain();
      gain.gain.value=0;osc.connect(gain);gain.connect(dest);osc.start();
      probe.contexts.push(ctx);probe.tracks.push(...dest.stream.getTracks());
      for(const track of dest.stream.getTracks()){
       const nativeStop=track.stop.bind(track);
       track.stop=()=>{nativeStop();try{osc.stop()}catch{};void ctx.close().catch(()=>{})};
      }
      void ctx.resume().catch(()=>{});
      if(probe.mode==="defer")return new Promise(resolve=>{probe.pending=()=>{probe.pending=null;resolve(dest.stream)}});
      return dest.stream;
     }});
     window.releaseRecorderProbe=probe;
    });
    await page.goto(origin+"/drive",{waitUntil:"domcontentloaded"});
    const button=name=>page.getByRole("button",{name,exact:true});
    const tap=async name=>mobile?button(name).tap():button(name).click();
    const status=async name=>page.getByRole("status").filter({hasText:name}).first().waitFor({state:"visible"});
    await tap("Voice recorder");
    assert.equal(await page.evaluate(()=>window.releaseRecorderProbe.calls),0,tag+" no automatic capture");
    await tap("Record");await status("Waiting for microphone permission");
    await tap("Cancel microphone request");await status("Ready to record");
    await tap("Gallery");await tap("Voice recorder");await tap("Record");
    await page.getByRole("alert").filter({hasText:"previous microphone request"}).waitFor();
    assert.equal(await page.evaluate(()=>window.releaseRecorderProbe.calls),1,tag+" no overlapping request");
    await page.evaluate(()=>window.releaseRecorderProbe.pending());
    await page.waitForFunction(()=>window.releaseRecorderProbe.tracks[0]?.readyState==="ended");
    await page.evaluate(()=>{window.releaseRecorderProbe.mode="deny"});
    await tap("Record");await page.getByRole("alert").filter({hasText:"Microphone permission was denied"}).waitFor();
    await page.evaluate(()=>{window.releaseRecorderProbe.mode="allow"});
    await tap("Record");await status("Recording on this device");
    await tap("Pause");await status("Recording paused");
    await tap("Resume");await status("Recording on this device");
    // Allow native encoder to produce a chunk; no provider, no real mic.
    await page.waitForTimeout(1300);
    await tap("Stop & keep take");await status("Recording ready");
    await page.waitForFunction(()=>window.releaseRecorderProbe.tracks.every(t=>t.readyState==="ended"));
    const audio=page.getByLabel("Play your recording",{exact:true});
    await audio.waitFor();
    const bytes=await audio.evaluate(async el=>(await (await fetch(el.src)).blob()).size);
    assert.ok(bytes>0&&bytes<=16*1024*1024,tag+" native encoded audio bytes");
    await tap("Add recording to session");
    const local=page.getByRole("region",{name:"Recordings on this device"});
    await local.waitFor();await local.getByLabel("Play local recording",{exact:true}).waitFor();
    assert.match(await local.getByRole("link",{name:"Download recording"}).getAttribute("href"),/^blob:/);
    await tap("Voice recorder");await tap("Record");await status("Recording on this device");
    // Browser lifecycle simulation: stop/cancel and reverify on return.
    await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    await page.waitForFunction(()=>window.releaseRecorderProbe.tracks.every(t=>t.readyState==="ended"));
    await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
    await status("Ready to record");
    await tap("Gallery");await local.waitFor();
    // Verified identity mismatch must unmount old private content.
    wrongOwner=true;
    await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
    await page.getByText("Your member session changed or could not be verified.",{exact:false}).waitFor();
    assert.equal(await local.count(),0,tag+" old session audio gone");
    assert.deepEqual(forbidden,[],tag+" no audio upload or AI request");
    assert.deepEqual(errors,[],tag+" no uncaught page errors");
    console.log("PASS mounted device recorder",tag,"native encoder, synthetic permission/lifecycle, no remote writes");
   }finally{await ctx.close()}
  }finally{await browser.close()}
 }
}finally{await auth.close()}
