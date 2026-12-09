// Run with Playwright installed against a localhost Next build using CI's
// example.supabase.co placeholders. All account, recognition and answer data
// are synthetic. Actual Home components and their fetch bodies are exercised.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {webkit,chromium}=createRequire(import.meta.url)("playwright");
const url="http://127.0.0.1:"+(process.env.PORT||"3203");
const ark="Which prophet built the Ark? A) Musa B) Prophet Nuh (Noah) C) Yusuf D) Ibrahim";
const next="Correct. Prophet Nuh built the Ark. Which city is the Kaaba in? A) Makkah B) Cairo";
const account={id:"11111111-1111-4111-8111-111111111111",last_sign_in_at:"2026-12-01T00:00:00Z",user_metadata:{display_name:"Home Test"},app_metadata:{provider:"email"},aud:"authenticated",role:"authenticated"};
const session={access_token:"synthetic.local.test",token_type:"bearer",expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,refresh_token:"synthetic",user:account};
const cookie="base64-"+Buffer.from(JSON.stringify(session)).toString("base64url");
async function exercise(browser,member,mobile){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},
  isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?"no-preference":"reduce"});
 const page=await ctx.newPage(),calls=[],outside=[],errors=[];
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
  if(path==="/api/discover/ask"){
   const body=req.postDataJSON();calls.push(body);
   const reply=calls.length===1?ark:calls.length===2?next:calls.length===3?"Right. Would you like another question?":"Here is another question. Would you like a clue?";
   return json({reply,images:[],matches:[],presentation:{kind:"text"},remaining:80});
  }
  if(path.startsWith("/api/")){
   if(/web-search|discover\/search|deepwatch|approved-videos|content-discovery|hudhud\/shop/.test(path))outside.push(decodeURIComponent(target.pathname+target.search));
   if(path==="/api/stripe/status")return json({unlocked:true});
   return json({results:[],images:[],items:[]});
  }
  if(path.startsWith("/_next/")||path==="/search"||path==="/")return route.continue();
  return route.abort();
 });
 const tag=(mobile?"WebKit phone":"Chromium desktop")+" "+(member?"member":"guest");
 try{
  await page.goto(url+"/search",{waitUntil:"domcontentloaded"});
  const input=page.locator(".smhSearchForm textarea:not([disabled])").first();
  await input.waitFor();
  await page.locator(member?".hhrOpen":".smhGuestListenControl").first().waitFor({state:"attached"});
  const send=async s=>{await input.fill(s);await input.evaluate(el=>el.form.requestSubmit())};
  const history=page.locator(".shcSpeechHistoryEntry p");
  const drawer=async key=>page.locator(".shcSpeechShelfGrip").first().press(key);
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
   await page.evaluate(text=>{window.mockMic.result(text,true);window.mockMic?.result(text,true)},text);
  };
  await send("Quiz me on Islamic history");await done(1);
  assert.equal(calls[0].chat,true);assert.deepEqual(calls[0].history,[]);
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
  assert.deepEqual(errors,[]);
  console.log("PASS",tag,calls.length,"committed requests");
 } catch(error){
  console.error(tag,{errors,calls,searches:outside.slice(-8),visible:(await page.locator("body").innerText()).slice(0,380)});
  throw error;
 }finally{await ctx.close()}
}
const mobile=process.argv[2]!=="chromium";
const browser=mobile?await webkit.launch():await chromium.launch({executablePath:process.env.HUDHUD_CHROME,args:["--disable-gpu"]});
try{for(const member of [false,true])await exercise(browser,member,mobile)}finally{await browser.close()}
