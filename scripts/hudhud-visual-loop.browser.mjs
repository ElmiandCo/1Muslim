// Run with Playwright installed against a localhost Next build using CI's
// example.supabase.co placeholders. All account, recognition and answer data
// are synthetic. Actual Home components and their fetch bodies are exercised.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {webkit,chromium}=createRequire(import.meta.url)("playwright");
const url="http://127.0.0.1:"+(process.env.PORT||"3203");
const account={id:"11111111-1111-4111-8111-111111111111",last_sign_in_at:"2026-12-01T00:00:00Z",user_metadata:{display_name:"Home Test"},app_metadata:{provider:"email"},aud:"authenticated",role:"authenticated"};
const session={access_token:"synthetic.local.test",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,refresh_token:"synthetic",user:account};
const cookie="base64-"+Buffer.from(JSON.stringify(session)).toString("base64url");
async function exercise(browser,member,mobile){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},
  isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?"no-preference":"reduce"});
 const page=await ctx.newPage(),calls=[],errors=[];
 const rows=[],pending=new Set();
 let version="baseline",holdCat=false;
 const common=()=>({owner:true,rows,status:{version,revision:version,pending:pending.size,updated:null,canRollback:version!=="baseline"}});
 const photos=topic=>["A","B"].map(id=>({title:topic+" "+id,imageUrl:url+"/test-"+topic+id+".webp",pageUrl:"https://example.org/"+id,
  source:"Fixture",candidate:id,ticket:id}));
 page.setDefaultTimeout(12000);
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(({member,cookie})=>{
  if(!location.hostname)return;
  localStorage.setItem("1muslim:hudhud:voice-read-aloud","off");
  localStorage.setItem("1muslim:hudhud:auto-listen","off");
  if(member)document.cookie="sb-example-auth-token="+cookie+"; path=/";
  window.SpeechRecognition=window.webkitSpeechRecognition=class {
   start(){window.mockMic=this;queueMicrotask(()=>this.onstart?.())}
   stop(){this.abort()}
   abort(){if(window.mockMic===this)window.mockMic=null;this.onend?.()}
   result(text,isFinal){this.onresult?.({results:[{0:{transcript:text,confidence:1},isFinal}]})}
  };
 },{member,cookie});
 await page.route("**/*",async route=>{
  const req=route.request(),target=new URL(req.url()),path=target.pathname;
  const json=data=>route.fulfill({json:data,headers:{"access-control-allow-origin":url,"access-control-allow-credentials":"true",
   "access-control-allow-headers":req.headers()["access-control-request-headers"]||"*","access-control-allow-methods":"GET, POST, OPTIONS"}});
  if(target.host==="example.supabase.co"){
   if(req.method()==="OPTIONS")return json({});
   if(path==="/auth/v1/user")return json(account);
   if(path.includes("/profiles"))return json([{id:account.id,display_name:"Home Test",first_name:"Home"}]);
   return json([]);
  }
  if(target.origin!==url)return route.abort();
  if(path.startsWith("/test-"))return route.fulfill({path:"public/assets/hudhud-security-guardian.webp",contentType:"image/webp"});
  if(path==="/api/admin/hudhud-visual"){
   if(!member)return route.fulfill({status:403,json:{error:"Forbidden"}});
   if(req.method()==="GET")return json(common());
   const entry=req.postDataJSON();calls.push(entry);
   if(entry.op==="find"){
    if(entry.target==="cat"&&holdCat)await new Promise(resolve=>setTimeout(resolve,1700));
    const options=photos(entry.target);
    return json({photos:version==="baseline"?options:options.reverse(),held:false,more:false,revision:version,path:"cache"});
   }
   if(entry.op==="rate"){
    const id=entry.id;
    const old=rows.findIndex(r=>r.id===entry.previous);
    if(old!==-1)rows.splice(old,1);
    rows.unshift({id,slide:entry.ticket,action:"rate",target:entry.target,round:entry.round,score:entry.score});
    pending.add(entry.ticket);
    return json({...common(),saved:id});
   }
   if(entry.op==="activate"){pending.clear();version="new-ranking"}
   if(entry.op==="rollback")version="baseline";
   return json(common());
  }
  if(path==="/api/stripe/status")return json({unlocked:false});
  if(path.startsWith("/api/"))return json({results:[],images:[],items:[]});
  if(path.startsWith("/_next/")||path==="/search"||path==="/")return route.continue();
  return route.abort();
 });
 const tag=(mobile?"WebKit phone":"Chromium desktop")+" "+(member?"owner fixture":"guest");
 try{
  await page.goto(url+"/search",{waitUntil:"domcontentloaded"});
  const launch=page.getByRole("button",{name:"Test Mode",exact:true});
  if(!member){
   await page.locator(".smhGuestListenControl").first().waitFor({state:"attached"});
   assert.equal(await launch.count(),0);
   console.log("PASS",tag,"no owner controls");return;
  }
  await page.getByRole("button",{name:"Continue to Search · free"}).click();
  await launch.click();
  const studio=page.getByRole("dialog",{name:"HudHud Test Mode"});
  const button=name=>studio.getByRole("button",{name,exact:true});
  const press=name=>button(name).click();
  const correction=studio.getByLabel("Correction",{exact:true});
  const photo=title=>studio.getByRole("img",{name:title,exact:true}).waitFor();
  const saved=()=>button("✓ Saved · Edit").waitFor();
  const search=async text=>{await studio.getByLabel("Search public subjects").fill(text);await press("Search")};
  if(await button("Night").isVisible())await press("Night");
  assert.equal(await studio.locator(".hvFrame").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(0, 0, 0)");
  await search("cats");await photo("cat A");
  assert.equal(await correction.count(),0);
  await press("3 stars");await correction.fill("Better for sleeping cats");
  assert.equal(await studio.locator(".hvCorrection select").inputValue(),"sleeping cat");
  await press("Confirm and save");await saved();
  assert.equal(await button("5 stars").count(),0);
  await press("Another image");await photo("cat B");await press("5 stars");await saved();
  await press("Back to previous slide");await photo("cat A");await saved();
  await press("✓ Saved · Edit");await press("2 stars");await press("Confirm and save");await saved();
  assert.equal(rows.length,2);assert.equal(rows[0].score,2);
  await press("Update Intelligence");
  await studio.getByText(/Active new-rank/).waitFor();
  await search("cat");await photo("cat B");
  await press("Roll back");await studio.getByText(/Active baseline/).waitFor();
  await press("Day");
  assert.equal(await studio.locator(".hvFrame").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(255, 255, 255)");
  await press("Skip →");assert.equal(rows.length,2);
  await press("Act First");await press("Start mic");
  await page.waitForFunction(()=>!!window.mockMic);
  const interim=text=>page.evaluate(text=>window.mockMic.result(text,false),text);
  await interim("the topic is red and I am still speaking");
  await studio.locator(".hudLiveColorStage").waitFor();
  await studio.getByText(/red · \d+ ms/).waitFor();
  assert.equal(await studio.locator(".hudLiveColorSurface").evaluate(node=>getComputedStyle(node).backgroundColor),"rgb(255, 0, 0)");
  holdCat=true;
  await interim("show me cats");await page.waitForTimeout(580);
  await interim("show me cats now dogs");await photo("dog A");
  await page.waitForTimeout(1600);await photo("dog A");
  assert.equal(await page.locator(".smhSearchForm textarea").first().inputValue(),"");
  assert.ok(calls.some(c=>c.op==="find"&&c.mode==="act"&&c.target==="cat"));
  assert.ok(!JSON.stringify(calls).includes("still speaking"));
  assert.ok(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(process.env.HUDHUD_QA_SHOTS)await page.screenshot({path:"../visual76-"+(mobile?"phone":"desktop")+".png"});
  await interim("never mind");
  await studio.locator(".hvFrame img").waitFor({state:"detached"});
  await press("Stop mic");await press("Exit");
  assert.deepEqual(errors,[]);
  console.log("PASS",tag,"edit, skip, activate, rollback, red, stale cancellation and reset");
 }catch(e){
  console.error(tag,errors,(await page.locator("body").innerText()).slice(-430));
  if(process.env.HUDHUD_QA_SHOTS)await page.screenshot({path:"../error76-"+(mobile?"phone":"desktop")+".png"});
  throw e;
 }finally{await ctx.close()}
}
const mobile=process.argv[2]!=="chromium";
const browser=mobile?await webkit.launch():await chromium.launch({executablePath:process.env.HUDHUD_CHROME,args:["--disable-gpu"]});
try{for(const member of [false,true])await exercise(browser,member,mobile)}finally{await browser.close()}
