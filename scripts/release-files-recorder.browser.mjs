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
    // Synthetic owner-only metadata and signing; all Storage traffic is intercepted.
    const owner="11111111-1111-4111-8111-111111111111";
    const entries=[
     {id:"fixture-doc",name:"Fixture.txt",byte_size:12,storage_path:owner+"/fixture/doc.txt",kind:"Documents",mime_type:"text/plain"},
     {id:"fixture-photo",name:"Fixture.png",byte_size:6*1024*1024,storage_path:owner+"/fixture/photo.png",kind:"Photos",mime_type:"image/png"},
     {id:"fixture-audio",name:"Fixture.wav",byte_size:16044,storage_path:owner+"/fixture/audio.wav",kind:"Audio",mime_type:"audio/wav"},
     {id:"fixture-video",name:"Fixture.mp4",byte_size:1511,storage_path:owner+"/fixture/video.mp4",kind:"Videos",mime_type:"video/mp4"}
    ];
    const signs=[],reads=[];
    let holdSign=false,pendingSign=null;
    const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC","base64");
    // Generated silent PCM, no external asset or microphone.
    const wav=Buffer.alloc(16044);
    wav.write("RIFF",0);wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);
    wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
    wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);
    wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(wav.length-44,40);
    const mediaResponse=(route,req,bytes,type,headers)=>{
     const range=req.headers().range;
     if(!range)return route.fulfill({body:bytes,headers:{...headers,"content-type":type,"accept-ranges":"bytes","content-length":String(bytes.length)}});
     const match=/^bytes=(\d+)-(\d*)$/.exec(range);
     const start=match?Number(match[1]):-1,end=match&&match[2]?Math.min(Number(match[2]),bytes.length-1):bytes.length-1;
     if(start<0||start>=bytes.length||end<start)return route.fulfill({status:416,headers:{...headers,"content-range":"bytes */"+bytes.length}});
     const body=bytes.subarray(start,end+1);
     return route.fulfill({status:206,body,headers:{...headers,"content-type":type,"accept-ranges":"bytes","content-length":String(body.length),"content-range":"bytes "+start+"-"+end+"/"+bytes.length}});
    };
    await ctx.route("**/*",async route=>{
     const req=route.request(),u=new URL(req.url()),method=req.method(),p=u.pathname;
     if(u.origin!==origin&&u.origin!==auth.url)return route.abort();
     const headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true",
      "access-control-allow-headers":req.headers()["access-control-request-headers"]||"*",
      "access-control-allow-methods":"GET, OPTIONS","cache-control":"no-store"};
     if(u.origin===auth.url){
      const entry=entries.find(item=>p==="/storage/v1/object/sign/one-files-private/"+item.storage_path);
      if(method==="OPTIONS")return route.fulfill({status:204,headers:{...headers,"access-control-allow-methods":entry?"GET, POST, OPTIONS":"GET, OPTIONS"}});
      if(method==="POST"&&entry){
       if(wrongOwner||req.headers().authorization!=="Bearer "+auth.token||req.postDataJSON()?.expiresIn!==60){
        forbidden.push("unexpected synthetic signing authorization or expiry");return route.abort();
       }
       const index=signs.filter(v=>v.id===entry.id).length+1,token=entry.id+"-"+index;
       signs.push({id:entry.id,token});
       if(holdSign){holdSign=false;await new Promise(resolve=>{
        const timer=setTimeout(()=>{pendingSign=null;resolve()},10000);
        pendingSign=()=>{clearTimeout(timer);pendingSign=null;resolve()};
       });}
       return route.fulfill({json:{signedURL:"/object/sign/one-files-private/"+entry.storage_path+"?token="+token},headers});
      }
      if(method==="GET"&&entry){
       const token=u.searchParams.get("token"),download=u.searchParams.get("download");
       reads.push({id:entry.id,token,download});
       if(!signs.some(v=>v.id===entry.id&&v.token===token)||token===entry.id+"-1")return route.fulfill({status:403,body:"Expired or unknown fixture token",headers});
       if(entry.kind==="Documents"&&download===entry.name)return route.fulfill({body:"fixture text",headers:{...headers,"content-type":"text/plain","content-disposition":'attachment; filename="Fixture.txt"'}});
       if(entry.kind==="Photos"&&!download)return route.fulfill({body:png,headers:{...headers,"content-type":"image/png"}});
       if(entry.kind==="Audio"&&!download)return mediaResponse(route,req,wav,"audio/wav",headers);
       // Deliberately fail both video reads to verify bounded recovery.
       if(entry.kind==="Videos"&&!download)return route.fulfill({status:403,body:"Fixture media unavailable",headers});
       forbidden.push("unexpected synthetic signed read");return route.abort();
      }
      if(method==="GET"&&p.startsWith("/storage/v1/object/authenticated/one-files-private/")){
       const item=entries.find(row=>p==="/storage/v1/object/authenticated/one-files-private/"+row.storage_path);
       if(!item||wrongOwner||req.headers().authorization!=="Bearer "+auth.token){forbidden.push("private original cross-account read");return route.abort();}
       if(item.kind==="Documents")return route.fulfill({body:"fixture text",headers:{...headers,"content-type":"text/plain"}});
       if(item.kind==="Photos")return route.fulfill({body:png,headers:{...headers,"content-type":"image/png"}});
       return route.abort();
      }
      if(method==="GET"&&p==="/auth/v1/user"&&wrongOwner)return route.fulfill({json:{id:"22222222-2222-4222-8222-222222222222",aud:"authenticated",role:"authenticated",app_metadata:{provider:"email"},user_metadata:{},created_at:"2026-12-01T00:00:00Z"},headers});
      if(method==="GET"&&["/auth/v1/user","/rest/v1/profiles"].includes(p))return route.continue();
      if(method==="GET"&&p==="/rest/v1/one_files"){
       if(wrongOwner||req.headers().authorization!=="Bearer "+auth.token||u.searchParams.get("owner_id")!=="eq."+owner){
        forbidden.push("unexpected synthetic gallery owner");return route.abort();
       }
       return route.fulfill({json:entries,headers});
      }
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
    const fixtureRequests=[];
    page.on("request",req=>{const u=new URL(req.url());if(u.pathname.startsWith("/storage/")||u.pathname.startsWith("/auth/"))fixtureRequests.push(req.method()+" "+u.pathname)});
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
    const detail=page.getByRole("region",{name:"Selected device file"});
    const signResponse=path=>page.waitForResponse(res=>res.request().method()==="POST"&&res.url().includes("/storage/v1/object/sign/")&&res.url().endsWith(path));
    const until=async(predicate,message)=>{for(let i=0;i<150&&!predicate();i++)await page.waitForTimeout(100);assert.ok(predicate(),tag+" "+message)};
    // Model expiry with an invalid first token, without real time or remote calls.
    // The actual mounted Download must sign again and request the fresh attachment.
    const docOpen=signResponse("/fixture/doc.txt");
    await tap("Open Fixture.txt");
    try{await docOpen}catch(error){
     const state=await page.evaluate(()=>({
      hidden:document.hidden,
      currentView:document.querySelector('[aria-label="Selected device file"]')?.textContent?.slice(0,550),
      body:document.body.innerText.slice(0,750)
     }));
     console.error("FILES SIGN DEBUG",JSON.stringify({tag,state,signs,reads,forbidden,errors,authCalls:auth.calls.slice(-8),requests:fixtureRequests.slice(-30)}));
     throw error;
    }
    await detail.waitFor();
    await page.getByText("fixture text",{exact:true}).waitFor();
    await tap("Download");
    await until(()=>reads.some(v=>v.id==="fixture-doc"),"document download requested");
    assert.deepEqual(signs.filter(v=>v.id==="fixture-doc").map(v=>v.token),["fixture-doc-1","fixture-doc-2"],tag+" fresh signed download");
    assert.deepEqual(reads.filter(v=>v.id==="fixture-doc"),[{id:"fixture-doc",token:"fixture-doc-2",download:"Fixture.txt"}],tag+" no expired document read");
    await tap("Close file preview");
    // First actual image load returns 403. The renewed second URL must decode.
    await tap("Open Fixture.png");
    await page.waitForFunction(()=>{const el=document.querySelector('section[aria-label="Selected device file"] img');return el?.complete&&el.naturalWidth>0});
    assert.deepEqual(reads.filter(v=>v.id==="fixture-photo").map(v=>v.token),["fixture-photo-1","fixture-photo-2"],tag+" bounded mounted image renewal");
    let avatarWarning="";
    page.once("dialog",dialog=>{avatarWarning=dialog.message();void dialog.dismiss()});
    await tap("Make avatar");
    assert.match(avatarWarning,/PUBLIC profile avatar/i,tag+" private-to-public avatar confirmation");
    await tap("✦ Edit image");
    const imageStudio=page.getByRole("region",{name:"Edit selected photo"});
    await imageStudio.waitFor();
    await imageStudio.getByRole("button",{name:"Glow",exact:true}).click();
    assert.equal(await imageStudio.getByRole("button",{name:"Glow",exact:true}).getAttribute("aria-pressed"),"true",tag+" working browser image filter");
    await imageStudio.getByRole("button",{name:"Gallery",exact:true}).click();
    assert.equal(await imageStudio.getByRole("button",{name:"Gallery",exact:true}).getAttribute("aria-pressed"),"true",tag+" working image frame selection");
    await imageStudio.getByRole("button",{name:"Cancel",exact:true}).click();
    await imageStudio.waitFor({state:"hidden"});
    await tap("Close file preview");
    // Native audio metadata must load after the first signed read fails.
    await tap("Open Fixture.wav");
    await page.waitForFunction(()=>{const el=document.querySelector('section[aria-label="Selected device file"] audio');return el?.readyState>=1&&Number.isFinite(el.duration)&&el.duration>0});
    assert.deepEqual(signs.filter(v=>v.id==="fixture-audio").map(v=>v.token),["fixture-audio-1","fixture-audio-2"],tag+" audio renewal signed once");
    assert.deepEqual([...new Set(reads.filter(v=>v.id==="fixture-audio").map(v=>v.token))],["fixture-audio-1","fixture-audio-2"],tag+" audio renewed metadata read");
    await tap("Close file preview");
    // No successful video decoding claimed: stop after second failure.
    await tap("Open Fixture.mp4");
    await page.getByText("Unable to play or display this file. Reopen it to try again.",{exact:true}).waitFor();
    await page.waitForTimeout(250);
    assert.deepEqual(signs.filter(v=>v.id==="fixture-video").map(v=>v.token),["fixture-video-1","fixture-video-2"],tag+" video renewal stops after second failure");
    assert.deepEqual([...new Set(reads.filter(v=>v.id==="fixture-video").map(v=>v.token))],["fixture-video-1","fixture-video-2"],tag+" video attempted both signed reads");
    await tap("Close file preview");
    // Complete a delayed signer after closing the actual selected-file panel.
    const reopen=signResponse("/fixture/doc.txt");
    await tap("Open Fixture.txt");await reopen;
    const countBefore=reads.length;
    holdSign=true;
    await tap("Download");
    await until(()=>!!pendingSign,"deferred signer intercepted");
    await tap("Close file preview");await detail.waitFor({state:"hidden"});
    const late=signResponse("/fixture/doc.txt");pendingSign();await late;
    await page.waitForTimeout(250);
    assert.equal(reads.length,countBefore,tag+" no stale signed read after close");
    console.log("PASS mounted synthetic file expiry, audio metadata, bounded video failure, download and close lease",tag);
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
    // A held download signer must not dispatch a private read after owner revocation.
    const accountOpen=signResponse("/fixture/doc.txt");
    await tap("Open Fixture.txt");await accountOpen;await detail.waitFor();
    const readsBeforeAccountChange=reads.length;
    holdSign=true;
    await tap("Download");
    await until(()=>!!pendingSign,"account-change signer intercepted");
    // Verified identity mismatch must unmount old private content.
    wrongOwner=true;
    await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
    await page.getByText("Your member session changed or could not be verified.",{exact:false}).waitFor();
    assert.equal(await local.count(),0,tag+" old session audio gone");
    assert.equal(await detail.count(),0,tag+" old selection gone");
    const accountLate=signResponse("/fixture/doc.txt");pendingSign();await accountLate;
    await page.waitForTimeout(250);
    assert.equal(reads.length,readsBeforeAccountChange,tag+" no stale signed read after owner revocation");
    assert.deepEqual(forbidden,[],tag+" no audio upload or AI request");
    assert.deepEqual(errors,[],tag+" no uncaught page errors");
    console.log("PASS mounted device recorder",tag,"native encoder, synthetic permission/lifecycle, no remote writes");
   }finally{await ctx.close()}
  }finally{await browser.close()}
 }
}finally{await auth.close()}
