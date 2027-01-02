// Scoped #1786 acceptance for the existing #2278 isolated runner.
// Silent native Web Audio media; synthetic permission and speech; no physical mic or vault.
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
const failures=[];
const owner="11111111-1111-4111-8111-111111111111";
async function exercise(browser,mobile,path,returnCase=null,historyCase="initial"){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce",serviceWorkers:"block"});
 const tag=(mobile?"WebKit phone":"Chromium desktop")+" "+path+(returnCase?" "+returnCase:"");
 const writes=[],historyReads=[],before=auth.calls.length;
 try{
  await ctx.addCookies([auth.cookie]);
  await ctx.routeWebSocket("**/*",ws=>ws.close());
  await ctx.route("**/*",async route=>{
   const req=route.request(),u=new URL(req.url()),method=req.method(),p=u.pathname;
   if(u.origin!==origin&&u.origin!==auth.url)return route.abort();
   if(!["GET","HEAD","OPTIONS"].includes(method)){writes.push(method+" "+p);return route.abort()}
   if(u.origin===auth.url){
    if(method==="OPTIONS"||p==="/auth/v1/user")return route.continue();
    const headers={"access-control-allow-origin":origin,"access-control-allow-credentials":"true","cache-control":"no-store"};
    if(p==="/rest/v1/profiles"){
     if(req.headers().authorization!=="Bearer "+auth.token)return route.fulfill({status:401,headers,json:{message:"fixture authentication required"}});
     const profile={id:owner,shahada_verified_at:returnCase==="verified-resume"?"2026-12-01T00:00:00.000Z":null,display_name:"Fixture",first_name:"Release",last_name:"Fixture",username:"release-fixture"};
     return route.fulfill({headers,json:req.headers().accept?.includes("vnd.pgrst.object")?profile:[profile]});
    }
    if(p==="/rest/v1/hudhud_memory_preferences"){
     const scoped=req.headers().authorization==="Bearer "+auth.token&&u.searchParams.get("user_id")==="eq."+owner&&u.searchParams.get("select")==="enabled";
     historyReads.push(scoped);
     if(!scoped||historyCase==="denied")return route.fulfill({status:403,headers,json:{message:"fixture preference read denied"}});
     const rows=historyCase==="initial"?[]:[{enabled:historyCase==="enabled"}];
     return route.fulfill({headers,json:req.headers().accept?.includes("vnd.pgrst.object")?(rows[0]??null):rows});
    }
    return route.fulfill({headers,json:[]});
   }
   if(p.startsWith("/api/"))return route.fulfill({json:{items:[],results:[]}});
   if(returnCase&&p==="/profile"&&["GET","HEAD"].includes(method))return route.continue();
   if(p==="/onboarding"||allowedLocalRead(origin,req.url(),method))return route.continue();
   return route.abort();
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(({profileReturn})=>{
   if(location.hostname!=="127.0.0.1")return;
   if(profileReturn&&location.pathname==="/onboarding")sessionStorage.setItem("1muslim:auth-return","/search");
   const probe={mode:"defer",calls:0,pending:null,tracks:[],recognizer:null,rejectPreferred:false,discardData:false,preferredRejected:0,nativeFallbacks:0};
   // Use the actual native recorder and silent fixture stream. Only the
   // explicitly selected capability or empty-output fault is injected.
   const NativeRecorder=window.MediaRecorder;
   if(NativeRecorder){
    class FixtureRecorder extends NativeRecorder {
     static isTypeSupported(type){
      if(probe.rejectPreferred&&type==="audio/mp4")return true;
      return typeof NativeRecorder.isTypeSupported==="function"&&NativeRecorder.isTypeSupported(type);
     }
     constructor(stream,options){
      if(probe.rejectPreferred&&options?.mimeType){
       probe.preferredRejected++;
       throw new DOMException("Fixture preferred format rejected","NotSupportedError");
      }
      super(stream,options);
      if(probe.rejectPreferred)probe.nativeFallbacks++;
      if(probe.discardData)this.addEventListener("dataavailable",event=>event.stopImmediatePropagation(),true);
     }
    }
    Object.defineProperty(window,"MediaRecorder",{configurable:true,value:FixtureRecorder});
   }
   class FixtureRecognition {
    start(){probe.recognizer=this}
    stop(){}
    abort(){if(probe.recognizer===this)probe.recognizer=null}
    emit(text,isFinal=false){this.onresult?.({results:[{0:{transcript:text},isFinal}]})}
   }
   Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:FixtureRecognition});
   Object.defineProperty(window,"webkitSpeechRecognition",{configurable:true,value:FixtureRecognition});
   Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async constraints=>{
    if(!constraints?.audio||constraints.video)throw Error("Unexpected capture request");
    probe.calls++;
    if(probe.mode==="deny")throw new DOMException("Fixture denied","NotAllowedError");
    const Ctx=window.AudioContext||window.webkitAudioContext;
    const audio=new Ctx(),dest=audio.createMediaStreamDestination(),osc=audio.createOscillator(),gain=audio.createGain();
    gain.gain.value=0;osc.connect(gain);gain.connect(dest);osc.start();
    for(const track of dest.stream.getTracks()){
     probe.tracks.push(track);
     const nativeStop=track.stop.bind(track);
     track.stop=()=>{nativeStop();try{osc.stop()}catch{};void audio.close().catch(()=>{})};
    }
    void audio.resume().catch(()=>{});
    if(probe.mode==="defer")return new Promise(resolve=>{probe.pending=()=>{probe.pending=null;resolve(dest.stream)}});
    return dest.stream;
   }});
   window.releaseShahadaProbe=probe;
  },{profileReturn:Boolean(returnCase)});
  await page.goto(origin+path,{waitUntil:"domcontentloaded"});
  const root=page.locator('section[aria-label="HudHud Shahada"]');
  const button=name=>root.getByRole("button",{name,exact:typeof name==="string"});
  const tap=async name=>mobile?button(name).tap():button(name).click();
  const start=/^(Start recording|Restart microphone)$/;
  const terms=root.getByRole("checkbox",{name:/I agree to the/});
  const status=text=>root.getByRole("status").filter({hasText:text}).waitFor();
  const signal=root.locator(".hudV2LiveWords");
  if(returnCase){
   if(returnCase==="exit"){
    await root.waitFor();
    await button(start).waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("1muslim:auth-return")),"/search",tag+" stale return fixture");
    assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),0,tag+" no automatic capture before exit");
    await tap("Back to 1Muslim");
   }
   await page.waitForURL(url=>url.origin===origin&&url.pathname==="/profile",{waitUntil:"domcontentloaded"});
   assert.equal(new URL(page.url()).pathname,"/profile",tag+" canonical Profile destination");
   assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),0,tag+" no capture");
   assert.deepEqual(writes,[],tag+" no application writes");
   assert.deepEqual(auth.calls.slice(before).filter(c=>!["GET","HEAD","OPTIONS"].includes(c.method)),[],tag+" no fixture mutation");
   console.log("PASS mounted Shahada Profile navigation",tag,"real destination, no capture or persistence");
   return;
  }
  await root.waitFor();
  if(historyCase==="denied"){
   await root.getByRole("alert").waitFor();
   assert.equal(await button(start).count(),0,tag+" no capture when preference read fails");
   assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),0);
   assert.ok(historyReads.length>0&&historyReads.every(Boolean),tag+" owner-scoped preference lookup");
   assert.deepEqual(writes,[],tag+" no application writes");
   return;
  }
  await button(start).waitFor();
  const historyBox=root.getByRole("checkbox",{name:/Save my HudHud history to my account/});
  if(historyCase==="initial"){
   await historyBox.waitFor();
   assert.equal(await historyBox.isChecked(),false,tag+" initial history opt-in defaults off");
  }else{
   await root.getByRole("status").filter({hasText:`Last checked: account history ${historyCase==="enabled"?"on":"off"}.`}).waitFor();
   assert.equal(await historyBox.count(),0,tag+" existing consent cannot be edited on Shahada");
   await tap("Help");
   await root.getByRole("heading",{name:"Ask HudHud about this step"}).waitFor();
   assert.equal(await historyBox.count(),0,tag+" Help cannot override existing consent");
   await tap("← Back");
   await button(start).waitFor();
   assert.equal(await historyBox.count(),0,tag+" returning cannot reset existing consent");
   assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),0);
   assert.ok(historyReads.length>0&&historyReads.every(Boolean),tag+" owner-scoped preference lookup");
   assert.deepEqual(writes,[],tag+" no application writes");
   console.log("PASS mounted Shahada existing history",tag,historyCase);
   return;
  }
  assert.ok(historyReads.length>0&&historyReads.every(Boolean),tag+" owner-scoped preference lookup");
  assert.equal(await button(start).isEnabled(),false,tag+" explicit terms required");
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),0,tag+" no automatic capture");
  await terms.check();
  await tap("English");
  await tap(start);
  await button("Cancel microphone request").waitFor();
  await tap("Cancel microphone request");
  await status("Microphone request cancelled");
  await tap(start);
  await status("The previous microphone request is still open");
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),1,tag+" only one unsettled permission");
  await page.evaluate(()=>window.releaseShahadaProbe.pending());
  await page.waitForFunction(()=>window.releaseShahadaProbe.tracks[0]?.readyState==="ended");
  await page.evaluate(()=>{window.releaseShahadaProbe.mode="deny"});
  await tap(start);
  await status("Allow microphone access in your browser");
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),2);
  await page.evaluate(()=>{window.releaseShahadaProbe.mode="allow"});
  await tap(start);
  await button("Pause").waitFor();
  await page.waitForFunction(()=>Boolean(window.releaseShahadaProbe.recognizer));
  await page.evaluate(()=>window.releaseShahadaProbe.recognizer.emit("I bear witness that there is no god",false));
  await root.locator('.hudV2LiveWords[data-shahada-signal="partial"]').waitFor();
  assert.equal(await signal.getAttribute("data-confirmed"),"false",tag+" partial words are not verification");
  await tap("Pause");
  await page.waitForFunction(()=>window.releaseShahadaProbe.tracks.every(t=>t.readyState==="ended"));
  await tap(start);
  await button("Pause").waitFor();
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),4,tag+" second recording started");
  // Help must stop the active recorder, and procedural questions stay local.
  let questionTransmitted=false;
  const marker="release-help-private-741";
  const observeRequest=req=>{
   if(req.url().includes(marker)||(req.postData()??"").includes(marker))questionTransmitted=true;
  };
  page.on("request",observeRequest);
  try{
   await tap("Help");
   await page.waitForFunction(()=>window.releaseShahadaProbe.tracks.every(t=>t.readyState==="ended")&&window.releaseShahadaProbe.recognizer===null);
   await root.getByRole("heading",{name:"Ask HudHud about this step"}).waitFor();
   await root.getByRole("textbox",{name:"Your question"}).fill("What happens to my recording? "+marker);
   await tap("Ask");
   await root.getByRole("status").filter({hasText:"private Shahada vault"}).waitFor();
   assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),4,tag+" Help must not reopen capture");
   await tap("← Back");
   await button(start).waitFor();
   assert.equal(await button(start).isEnabled(),true,tag+" explicit terms retained in same account");
   assert.equal(questionTransmitted,false,tag+" local Help question never transmitted");
  }finally{page.off("request",observeRequest)}
  await tap(start);
  await button("Pause").waitFor();
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),5,tag+" restart after private Help");
  // Simulate a microphone removed by the browser; stop() itself does not emit ended.
  await page.evaluate(()=>{const p=window.releaseShahadaProbe,t=p.tracks.at(-1);t.stop();t.dispatchEvent(new Event("ended"))});
  await status("Recording was interrupted");
  await page.waitForFunction(()=>window.releaseShahadaProbe.tracks.every(t=>t.readyState==="ended")&&window.releaseShahadaProbe.recognizer===null);
  await tap(start);
  await button("Pause").waitFor();
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),6,tag+" fresh recording after track loss");
  await page.evaluate(()=>window.releaseShahadaProbe.tracks.at(-2).dispatchEvent(new Event("ended")));
  await button("Pause").waitFor();
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.tracks.at(-1).readyState),"live",tag+" stale ended event cannot stop current attempt");
  await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
  await page.waitForFunction(()=>window.releaseShahadaProbe.tracks.every(t=>t.readyState==="ended"));
  await button(start).waitFor();
  assert.equal(await button(start).isEnabled(),false,tag+" no implicit consent after suspension");
  assert.equal(await signal.getAttribute("data-confirmed"),"false");
  // The initial preference is unknown after pagehide; re-check before any new capture.
  await terms.check();
  assert.equal(await button(start).isEnabled(),false,tag+" unknown history cannot start capture");
  await tap("Check history preference");
  await historyBox.waitFor();
  assert.equal(await historyBox.isChecked(),false,tag+" interrupted unsaved opt-in stays off");
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),6,tag+" preference check does not capture");
  // A listed format can still be rejected by the constructor. Recover
  // using the already granted stream, not another permission request.
  await page.evaluate(()=>{window.releaseShahadaProbe.rejectPreferred=true});
  await tap(start);
  await button("Pause").waitFor();
  await page.waitForFunction(()=>Boolean(window.releaseShahadaProbe.recognizer));
  const fallback=await page.evaluate(()=>{const p=window.releaseShahadaProbe;return {calls:p.calls,rejected:p.preferredRejected,native:p.nativeFallbacks,live:p.tracks.at(-1)?.readyState}});
  assert.deepEqual(fallback,{calls:7,rejected:1,native:1,live:"live"},tag+" preferred rejection reuses a single granted stream");
  await tap("Pause");
  await page.waitForFunction(()=>window.releaseShahadaProbe.tracks.every(t=>t.readyState==="ended"));
  // Native stop still fires, but no audio chunks reach the application.
  // Final synthetic recognition must not initiate any private write.
  await page.evaluate(()=>{const p=window.releaseShahadaProbe;p.rejectPreferred=false;p.discardData=true});
  await tap(start);
  await button("Pause").waitFor();
  await page.waitForFunction(()=>Boolean(window.releaseShahadaProbe.recognizer));
  await page.evaluate(()=>window.releaseShahadaProbe.recognizer.emit("I bear witness that there is no deity worthy of worship except Allah, and I bear witness that Muhammad is the Messenger of Allah.",true));
  await status(/Couldn't identify the recorded audio format|We couldn't capture your audio/);
  await page.waitForFunction(()=>window.releaseShahadaProbe.tracks.every(t=>t.readyState==="ended")&&window.releaseShahadaProbe.recognizer===null);
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),8,tag+" no implicit restart after empty recording");
  assert.deepEqual(writes,[],tag+" empty recording does not finalize or persist history");
  await page.evaluate(()=>{window.releaseShahadaProbe.discardData=false});
  await tap(start);
  await button("Pause").waitFor();
  assert.equal(await page.evaluate(()=>window.releaseShahadaProbe.calls),9,tag+" can restart after empty recording");
  await tap("Type declaration");
  await page.waitForFunction(()=>window.releaseShahadaProbe.tracks.every(t=>t.readyState==="ended"));
  await root.getByRole("textbox",{name:/Type your Shahada/}).waitFor();
  assert.equal(await button("Continue →").isEnabled(),false,tag+" incomplete typed fallback cannot submit");
  assert.deepEqual(writes,[],tag+" no app API, profile, or vault writes");
  assert.deepEqual(auth.calls.slice(before).filter(c=>!["GET","HEAD","OPTIONS"].includes(c.method)),[],tag+" no fixture mutation");
  console.log("PASS mounted Shahada",tag,"synthetic permissions and speech; native silent media; no persistence");
 }finally{await ctx.close()}
}
try{
 for(const [engine,mobile] of [[webkit,true],[chromium,false]]){
  const browser=await engine.launch();
  try{
   for(const [path,returnCase,historyCase] of [["/search?auth=shahada",null],["/onboarding",null],["/onboarding?return=profile","exit"],["/onboarding?return=profile","verified-resume"],["/onboarding",null,"enabled"],["/onboarding",null,"disabled"],["/onboarding",null,"denied"]]){
    try{await exercise(browser,mobile,path,returnCase,historyCase)}catch(e){failures.push(e);console.error("FAIL Shahada",mobile?"WebKit":"Chromium",path,returnCase,historyCase,e.message)}
   }
  }finally{await browser.close()}
 }
 if(failures.length)throw new AggregateError(failures,"Shahada mounted acceptance failed");
}finally{await auth.close()}
