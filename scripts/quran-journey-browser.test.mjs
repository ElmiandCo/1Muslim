// Real local Supabase/PostgREST/Auth + real shared React components. Synthetic
// accounts only. Never run against a remote URL or production credentials.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {chromium,webkit,devices} from "playwright";
const {JOURNEY_API_URL:api,JOURNEY_SERVICE_KEY:key,JOURNEY_DB_URL:dbUrl,JOURNEY_WEB_URL:web}=process.env;
for(const url of [api,dbUrl,web]){
 if(!url||!["127.0.0.1","localhost"].includes(new URL(url).hostname))throw Error("Refusing non-local contract endpoint");
}
assert.ok(key,"Local service credential required");
const db=createClient(api,key,{auth:{persistSession:false,autoRefreshToken:false}});
const password="Isolated-"+randomUUID();
const users=[];
for(const label of ["a","b"]){
 const email="journey-"+label+"-"+randomUUID()+"@example.test";
 const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true});
 if(error||!data.user)throw Error("Local test-account creation failed");
 users.push({email,id:data.user.id});
}
const [A,B]=users;
const awaitState=async(page,testId,value)=>{await page.waitForFunction(({testId,value})=>document.querySelector('[data-testid="'+testId+'"]')?.textContent===value,{testId,value},{timeout:30000})};
const contains=async(page,testId,value)=>{await page.waitForFunction(({testId,value})=>document.querySelector('[data-testid="'+testId+'"]')?.textContent?.split(",").includes(value),{testId,value},{timeout:30000})};
const checkCount=async(table,filters,count)=>{let q=db.from(table).select("*",{head:true,count:"exact"});for(const [k,v] of Object.entries(filters))q=q.eq(k,v);const r=await q;if(r.error)throw r.error;assert.equal(r.count,count,table+" count")};
const waitCount=async(table,filters,count)=>{for(let n=0;n<60;n++){try{await checkCount(table,filters,count);return}catch(e){if(n===59)throw e;await new Promise(r=>setTimeout(r,500));}}};
const engines=[];
try{
 const mobile=await webkit.launch({headless:true});engines.push(mobile);
 const desktop=await chromium.launch({headless:true});engines.push(desktop);
 async function setup(browser,options={}){
  const context=await browser.newContext(options);
  await context.route("**/*",route=>{const u=new URL(route.request().url());return ["127.0.0.1","localhost"].includes(u.hostname)||["data:","blob:"].includes(u.protocol)?route.continue():route.abort()});
  const p=await context.newPage();
  p.on("pageerror",e=>{console.error("Browser exception:",e.message)});
  await p.goto(web);return {context,p};
 }
 const m=await setup(mobile,{...devices["iPhone 13"],viewport:{width:320,height:720}}),d=await setup(desktop,{viewport:{width:1280,height:900}}),b=await setup(desktop,{viewport:{width:900,height:800}});
 async function signIn(p,user){
  await p.getByLabel("Email",{exact:true}).fill(user.email);
  await p.getByLabel("Password",{exact:true}).fill(password);
  await p.getByRole("button",{name:"Sign in",exact:true}).click();
  await awaitState(p,"identity",user.id);await awaitState(p,"ready","ready");await awaitState(p,"schema","ready");
 }
 await signIn(m.p,A);await signIn(d.p,A);await signIn(b.p,B);
 assert.equal(await m.p.getByRole("button",{name:"↻ Start new journey",exact:true}).count(),0,"rollout is initially closed");
 await m.p.getByRole("button",{name:"Read 1:1",exact:true}).click();
 await m.p.getByRole("button",{name:"Read 1:2",exact:true}).click();
 await waitCount("quran_reading_events",{user_id:A.id},2);
 await b.p.getByRole("button",{name:"Read 1:3",exact:true}).click();
 await waitCount("quran_reading_events",{user_id:B.id},1);
 await d.p.getByRole("button",{name:"Refresh snapshot"}).click();await contains(d.p,"current-keys","1:1");
 // Offline second device captures a packet before the first device restarts.
 await d.context.setOffline(true);
 await d.p.getByRole("button",{name:"Read 1:4",exact:true}).click();await contains(d.p,"current-keys","1:4");
 assert.equal(await d.p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes(":event:")).length),1);
 execFileSync("psql",[dbUrl,"-v","ON_ERROR_STOP=1","-c","update quran_journey_private.rollout set enrollment_enabled=true where singleton"],{stdio:"ignore"});
 await m.p.getByRole("button",{name:"Refresh snapshot"}).click();
 await m.p.getByRole("button",{name:"↻ Start new journey",exact:true}).click();
 await m.p.getByRole("group",{name:"Confirm new journey"}).getByRole("button",{name:"Start new journey",exact:true}).click();
 await m.p.waitForFunction(()=>!["none","legacy"].includes(document.querySelector('[data-testid="current-run"]')?.textContent||""),null,{timeout:30000});
 const current=await m.p.getByTestId("current-run").textContent(),prior=await m.p.getByTestId("prior-run").textContent();
 assert.ok(current&&prior&&current!==prior&&prior!=="none");
 await awaitState(m.p,"current-keys","");await contains(m.p,"previous-keys","1:1");await contains(m.p,"previous-keys","1:2");
 await checkCount("quran_journey_events",{user_id:A.id,journey_id:current},0);
 await checkCount("quran_journey_events",{user_id:A.id,journey_id:prior},2);
 const chart=m.p.getByRole("region",{name:"Interactive analytics chart"});
 await chart.getByRole("button",{name:/Compare previous journey/}).waitFor();
 assert.equal(await chart.getByRole("button",{name:/Compare previous journey/}).getAttribute("aria-pressed"),"true");
 await chart.getByLabel("Metric",{exact:true}).selectOption("unique");
 await chart.getByRole("button",{name:"View exact data"}).click();
 const row=chart.getByRole("table").locator("tbody tr").first();
 assert.equal(await row.locator("td").nth(1).textContent(),"0");
 assert.equal(await row.locator("td").nth(3).textContent(),"2");
 const svg=chart.getByRole("img");await svg.focus();await svg.press("Home");
 await chart.getByRole("button",{name:"Hide data"}).click();
 await chart.getByRole("button",{name:/Compare previous period/}).click();
 assert.equal(await chart.getByRole("button",{name:/Compare previous period/}).getAttribute("aria-pressed"),"true");
 await chart.getByRole("button",{name:/Compare previous journey/}).click();
 await chart.getByRole("button",{name:"Custom",exact:true}).click();
 assert.ok(await chart.getByLabel("Start date").isVisible());assert.ok(await chart.getByLabel("End date").isVisible());
 await chart.getByRole("button",{name:"Apply range"}).click();
 assert.ok(await m.p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),"mobile horizontal overflow");
 // Reconnect; original packet must land in the original historical run.
 await d.context.setOffline(false);await d.p.getByRole("button",{name:"Refresh snapshot"}).click();
 await waitCount("quran_journey_events",{user_id:A.id,journey_id:prior},3);
 await checkCount("quran_journey_events",{user_id:A.id,journey_id:current},0);
 await m.p.getByRole("button",{name:"Refresh snapshot"}).click();await contains(m.p,"previous-keys","1:4");
 // Same verse and same day can be recorded in the new run.
 await m.p.getByRole("button",{name:"Read 1:1",exact:true}).click();await waitCount("quran_journey_events",{user_id:A.id,journey_id:current},1);
 await m.p.reload();await awaitState(m.p,"identity",A.id);await contains(m.p,"current-keys","1:1");
 await m.p.getByRole("button",{name:"Sign out",exact:true}).click();await awaitState(m.p,"identity","guest");await awaitState(m.p,"current-keys","");
 await signIn(m.p,B);await contains(m.p,"current-keys","1:3");assert.equal(await m.p.getByTestId("previous-keys").textContent(),"");
 await m.p.getByRole("button",{name:"Sign out",exact:true}).click();await awaitState(m.p,"identity","guest");await signIn(m.p,A);
 // Explicit erasure is separate; never runs without typed confirmation.
 await m.p.getByRole("button",{name:"Permanently delete reading history",exact:true}).click();
 const group=m.p.getByRole("group",{name:"Confirm permanent deletion"});
 assert.ok(await group.getByRole("button",{name:"Permanently delete history",exact:true}).isDisabled());
 await group.getByLabel("Type permanent deletion confirmation").fill("DELETE MY QURAN HISTORY");
 await group.getByRole("button",{name:"Permanently delete history",exact:true}).click();
 await waitCount("quran_journey_events",{user_id:A.id},0);await waitCount("quran_reading_events",{user_id:A.id},0);
 await checkCount("quran_reading_events",{user_id:B.id},1);
 console.log("Authenticated mobile WebKit + desktop Chromium journey contract passed");
}finally{
 for(const engine of engines)await engine.close();
}
