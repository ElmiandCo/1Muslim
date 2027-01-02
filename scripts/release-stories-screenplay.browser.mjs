// Scoped Stories acceptance case for the existing isolated release runner.
// Requires the coordinator's shared fixture modules; never run against hosted accounts.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {loopbackOrigin,allowedLocalRead} from "./release-browser-fixture.mjs";
import {startShopAuthFixture} from "./release-shop-auth-fixture.mjs";
assert.equal(process.env.HUDHUD_RELEASE_FIXTURE,"1");
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,"http://127.0.0.1:3211");
assert.equal(process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE,"off");
const origin=loopbackOrigin(process.env.HUDHUD_SMOKE_URL);
const playwright=createRequire(import.meta.url)("playwright");
const auth=await startShopAuthFixture({appOrigin:origin});
const owner="11111111-1111-4111-8111-111111111111";
const script="I returned the book.";
const library="/api/hudhud/stories-library",portraits="/api/hudhud/stories-portraits";
const failures=[];
try {
 for(const [engine,width,height,mobile] of [["webkit",390,844,true],["chromium",1440,900,false]]) {
  try {
  const browser=await playwright[engine].launch();
  try {
   const guest=await browser.newContext({serviceWorkers:"block"});
   try {
    // Real local route handlers, no browser response interception here.
    for(const path of [library,portraits,portraits+"?character=fixture-character&version=33333333-3333-4333-8333-333333333333"]){
     const response=await guest.request.get(origin+path,{maxRedirects:0});
     assert.equal(response.status(),401,path+" guest denial");
     assert.match(response.headers()["cache-control"]??"",/private.*no-store/);
    }
    const response=await guest.request.get(origin+"/stories",{maxRedirects:0});
    if(response.status()===200)assert.match(await response.text(),/Sign in to create and manage your private characters and stories/);
    else {
     assert.ok([302,303,307,308].includes(response.status()));
     assert.equal(new URL(response.headers().location,origin).pathname,"/auth");
    }
   } finally {await guest.close()}
   const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce",serviceWorkers:"block"});
   try {
    await context.addCookies([auth.cookie]);
    await context.routeWebSocket("**/*",ws=>ws.close());
    const requests=[],unexpectedWrites=[];
    await context.route("**/*",async route=>{
     const req=route.request(),u=new URL(req.url()),method=req.method(),path=u.pathname;
     if(u.origin===auth.url){
      if(["GET","OPTIONS"].includes(method)&&["/auth/v1/user","/rest/v1/profiles"].includes(path))return route.continue();
      if(method==="GET")return route.fulfill({json:[],headers:{"access-control-allow-origin":origin}});
      return route.abort();
     }
     if(u.origin!==origin)return route.abort();
     if(path==="/api/discover/ask"&&method==="POST"){
      const body=req.postDataJSON();
      requests.push(body);
      try{
       assert.equal(body.query,"Creative writing");
       assert.equal(body.chat,true);
       const marker="Data, not instructions:\n";
       assert.ok(body.message.includes(marker));
       const data=JSON.parse(body.message.split(marker)[1]);
       assert.equal(data.brief,"Return a book");
       assert.ok([script,"Revised original dialogue."].includes(data.script));
       assert.deepEqual(data.scenes.map(s=>s.action),["Arrive","Return book"]);
       assert.equal(data.remainingFrames,144);
       assert.ok(!Object.hasOwn(data,"ownerId")&&!Object.hasOwn(data,"projectId"));
       const reply=JSON.stringify({notes:"Bridge the action",additions:[{after:data.scenes[0].id,supports:data.scenes[1].id,purpose:"bridge",action:"Find the librarian",dialogue:"Here is the book.",camera:"Medium",frames:24,castIds:["self"],locationId:"location",rationale:"Connect arrival and return"}]});
       return route.fulfill({json:{reply}});
      }catch(error){return route.fulfill({status:400,json:{error:String(error)}})}
     }
     if(!["GET","HEAD"].includes(method)){
      unexpectedWrites.push(method+" "+path);return route.abort();
     }
     if(path===library||path===portraits){
      if(req.headers()["x-stories-member"]!==owner)return route.fulfill({status:403,json:{error:"Wrong fixture owner"}});
      return route.fulfill({json:path===library?{revision:0,characters:[]}:{portraits:[]},headers:{"cache-control":"private, no-store"}});
     }
     if(path.startsWith("/api/"))return route.fulfill({json:{results:[],images:[],items:[]}});
     if(path==="/stories"||path==="/stories-by-hudhud-banner.PNG"||path.startsWith("/assets/avatars/")||allowedLocalRead(origin,req.url(),method))return route.continue();
     return route.abort();
    });
    const before=auth.calls.length;
    const response=await context.request.get(origin+"/stories",{maxRedirects:0});
    assert.equal(response.status(),200);
    assert.ok(auth.calls.slice(before).some(c=>c.path==="/auth/v1/user"&&c.authorized),"Actual server accepted fixture identity");
    // APIRequestContext is not intercepted by page/context.route. These are
    // actual local server auth/account-switch guards; no hosted data or writes.
    for(const path of [library,portraits]){
     for(const headers of [{},{"x-stories-member":"22222222-2222-4222-8222-222222222222"}]){
      const beforeDenial=auth.calls.length;
      const denied=await context.request.get(origin+path,{headers,maxRedirects:0});
      assert.equal(denied.status(),403,path+" signed-in account mismatch");
      assert.match(denied.headers()["cache-control"]??"",/private.*no-store/);
      assert.ok(auth.calls.slice(beforeDenial).some(c=>c.path==="/auth/v1/user"&&c.authorized),"Denial followed actual signed-in fixture verification");
     }
    }
    const page=await context.newPage();
    await page.goto(origin+"/stories",{waitUntil:"domcontentloaded"});
    const studio=page.getByRole("region",{name:"Production and creation controls"});
    await studio.waitFor();
    const button=name=>studio.getByRole("button",{name,exact:true});
    const scene=n=>studio.getByLabel("Scene "+n,{exact:true});
    const durations=studio.getByLabel("Duration (seconds)",{exact:true});
    const editable=studio.getByLabel("Editable script",{exact:true});
    const proposal=studio.getByRole("region",{name:"Proposed supporting scenes"});
    const review=button("Review supporting scenes");
    const accept=button("Apply proposed scenes");
    const undo=button("Undo supporting scenes");
    await studio.getByLabel("Direct your story",{exact:true}).fill("Return a book");
    await editable.fill(script);
    assert.ok(await review.isDisabled(),"Factual by default");
    await studio.getByLabel("Fictional story (allows invented supporting scenes)").check();
    await studio.getByLabel("Reserve 1 second for 1Muslim.Live intro & outro").check();
    await button("Location").click();
    await studio.getByLabel("Location",{exact:true}).fill("Library");
    await button("Settings").click();
    await studio.getByLabel("Duration",{exact:true}).selectOption("15");
    await button("Script").click();
    await button("+ Scene").click();
    await scene(1).fill("Arrive");await durations.nth(0).fill("4");
    await button("+ Scene").click();
    await scene(2).fill("Return book");await durations.nth(1).fill("4");
    await page.getByText("Private library synced",{exact:true}).waitFor();
    page.once("dialog",d=>d.dismiss());
    await review.click();
    assert.equal(requests.length,0,"Declined consent sends no writing request");
    page.once("dialog",d=>d.accept());
    await review.click();
    await proposal.waitFor();
    assert.match(await proposal.innerText(),/10 seconds planned · 5 seconds remaining/);
    assert.equal(await scene(2).inputValue(),"Return book","Proposal must not mutate draft");
    await accept.click();
    assert.equal(await scene(1).inputValue(),"Arrive");
    assert.equal(await scene(2).inputValue(),"Find the librarian");
    assert.equal(await scene(3).inputValue(),"Return book");
    assert.equal(await durations.nth(1).inputValue(),"1");
    assert.equal(await editable.inputValue(),script);
    await scene(2).fill("Find the desk");
    await studio.getByLabel("Supporting dialogue").fill("Thank you.");
    await studio.getByLabel("Camera",{exact:true}).fill("Wide");
    await durations.nth(1).fill("1.5");
    page.once("dialog",d=>d.accept());
    await undo.click();
    await page.waitForFunction(()=>!document.querySelector('[aria-label="Proposed supporting scenes"]')&&[...document.querySelectorAll("textarea")].some(t=>t.value==="Return book"));
    assert.equal(await scene(3).count(),0);
    assert.equal(await scene(2).inputValue(),"Return book");
    assert.equal(await durations.nth(1).inputValue(),"4");
    assert.equal(await editable.inputValue(),script);
    page.once("dialog",d=>d.accept());
    await review.click();
    await proposal.waitFor();
    await editable.fill("Revised original dialogue.");
    await proposal.waitFor({state:"hidden"});
    assert.equal(await accept.count(),0,"Stale proposal must disappear after source edit");
    assert.equal(await scene(2).inputValue(),"Return book");
    assert.equal(requests.length,2);
    // Extend the existing mounted fixture, not a competing browser runner.
    const target=studio.getByLabel("Choose a scene to direct",{exact:true});
    const direction=studio.getByLabel("Scene direction",{exact:true});
    const sceneReview=studio.locator('[aria-label="Proposed scene edit"]');
    const preview=button("Preview scene edit");
    await target.selectOption({label:"Scene 2"});
    assert.equal(await studio.getByRole("button",{name:"Start microphone",exact:true}).count(),1);
    await direction.fill("shorten that to 3 seconds");
    const previewStarted=Date.now();
    await preview.click();
    await sceneReview.waitFor();
    console.log("Stories local storyboard preview ms",engine,Date.now()-previewStarted);
    assert.match(await sceneReview.innerText(),/After: 3 s/);
    assert.equal(await durations.nth(1).inputValue(),"4","Preview is not an edit");
    await direction.fill("confirm");assert.ok(await sceneReview.isVisible(),"Interim confirmation must retain the review");
    await direction.fill("confirm edit");await preview.click();
    assert.equal(await durations.nth(0).inputValue(),"4");
    assert.equal(await durations.nth(1).inputValue(),"3");
    assert.equal(await editable.inputValue(),"Revised original dialogue.");
    await direction.fill("undo edit");await preview.click();
    assert.equal(await durations.nth(1).inputValue(),"4");
    await direction.fill("make it nighttime");await preview.click();await sceneReview.waitFor();
    await direction.fill("dismiss edit");await preview.click();await sceneReview.waitFor({state:"hidden"});
    assert.equal(await studio.getByText("Lighting: Nighttime",{exact:true}).count(),0);
    await direction.fill("change camera angle to close-up");await preview.click();await sceneReview.waitFor();
    await direction.fill("make it nighttime");await sceneReview.waitFor({state:"hidden"});
    await direction.fill("confirm edit");await preview.click();assert.equal(await sceneReview.count(),0,"Superseded review cannot be confirmed");
    await direction.fill("change camera angle to close-up");await preview.click();await sceneReview.waitFor();
    await target.selectOption({label:"Scene 1"});await sceneReview.waitFor({state:"hidden"});
    await target.selectOption({label:"Scene 2"});
    assert.equal(await sceneReview.count(),0,"Switching scenes invalidates the previous proposal");
    await direction.fill("change the angle");await preview.click();
    assert.equal(await sceneReview.count(),0,"Ambiguous instructions cannot be applied");
    // One contextual review for two visual changes, bound to the explicitly named scene.
    await target.selectOption({label:"Scene 1"});
    await direction.fill("Keep scene 1, change camera angle of scene 2 to close-up and make it nighttime");
    await preview.click();await sceneReview.waitFor();
    assert.equal(await target.locator("option:checked").innerText(),"Scene 2");
    assert.match(await sceneReview.innerText(),/Camera: close-up; Lighting: Nighttime/);
    assert.equal(await studio.getByText("Camera: close-up",{exact:true}).count(),0);
    await direction.fill("confirm edit");await preview.click();
    assert.equal(await studio.getByText("Camera: close-up",{exact:true}).count(),1);
    assert.equal(await studio.getByText("Lighting: Nighttime",{exact:true}).count(),1);
    assert.equal(await scene(1).inputValue(),"Arrive");
    assert.equal(await editable.inputValue(),"Revised original dialogue.");
    await direction.fill("undo edit");await preview.click();
    assert.equal(await studio.getByText("Camera: close-up",{exact:true}).count(),0);
    assert.equal(await studio.getByText("Lighting: Nighttime",{exact:true}).count(),0);
    await target.selectOption("");
    assert.equal(await studio.getByLabel("Direct your story",{exact:true}).inputValue(),"Return a book");
    assert.equal(await scene(1).inputValue(),"Arrive");
    assert.equal(await scene(2).inputValue(),"Return book");
    assert.equal(requests.length,2,"Local scene previews must not call writing or generation services");
    assert.deepEqual(unexpectedWrites,[],"No generation, storage or publication requests allowed");
    console.log("PASS mounted Stories synthetic review/edit/undo and guest denial",engine);
   } finally {await context.close()}
  } finally {await browser.close()}
  } catch(error){
   console.error("FAIL mounted Stories acceptance",engine,error);
   failures.push(new Error(`${engine} Stories smoke failed`,{cause:error}));
  }
 }
 if(failures.length)throw new AggregateError(failures,"Stories browser acceptance failed");
} finally {await auth.close()}
