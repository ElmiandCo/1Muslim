import test from "node:test";
import assert from "node:assert/strict";
import {parseParallelResearch,createParallelResearch} from "../app/lib/hudhud-parallel-research.mjs";
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
test("explicit commands and approved connector verticals",()=>{
 assert.deepEqual(parseParallelResearch("HudHud, research black holes in the background"),{kind:"start",query:"black holes",vertical:"all"});
 assert.deepEqual(parseParallelResearch("find news about NASA while we chat"),{kind:"start",query:"NASA",vertical:"news"});
 assert.equal(parseParallelResearch("find videos about Mars in the background").vertical,"video");
 assert.equal(parseParallelResearch("research "+"x".repeat(91)+" in the background").kind,"invalid");
 assert.equal(parseParallelResearch("tell me about black holes"),null);
});
test("parallel independent jobs, safe source links, cancel and late response isolation",async()=>{
 const pending=[];
 const queue=createParallelResearch(()=>{},(url,init)=>new Promise(resolve=>pending.push({url,init,resolve})));
 assert.equal(queue.start("NASA","news"),"started");assert.equal(queue.start("NASA","news"),"duplicate");
 assert.equal(queue.start("Mars","all"),"started");assert.equal(queue.start("third","all"),"full");await tick();
 assert.equal(pending[0].url,"/api/web-search?q=NASA&type=news");
 pending[1].resolve({ok:true,json:async()=>({query:"Mars",results:[{title:"Mars",url:"https://example.org/mars"},{title:"unsafe",url:"javascript:alert(1)"}]})});
 await tick();assert.equal(queue.snapshot().find(t=>t.query==="Mars").state,"ready");assert.equal(queue.snapshot().find(t=>t.query==="Mars").sources.length,1);
 assert.equal(queue.snapshot().find(t=>t.query==="NASA").state,"searching");queue.cancel();assert.equal(pending[0].init.signal.aborted,true);
 pending[0].resolve({ok:true,json:async()=>({query:"NASA",results:[{title:"Late",url:"https://example.org"}]})});await tick();
 assert.equal(queue.snapshot().find(t=>t.query==="NASA").state,"cancelled");queue.clear();assert.equal(queue.snapshot().length,0);queue.dispose();
});
test("errors, mismatches, empty results and timeouts never report success",async()=>{
 const replies=[{ok:false},{ok:true,json:async()=>({query:"other",results:[]})},{ok:true,json:async()=>({query:"empty",results:[]})}];
 const queue=createParallelResearch(()=>{},async()=>replies.shift(),100);
 queue.start("failed","all");await tick();queue.start("mismatch","all");await tick();queue.start("empty","all");await tick();
 assert.deepEqual(queue.snapshot().map(task=>task.state),["empty","failed","failed"]);
 const slow=createParallelResearch(()=>{},()=>new Promise(()=>{}),10);slow.start("slow","all");
 await new Promise(resolve=>setTimeout(resolve,25));assert.equal(slow.snapshot()[0].state,"failed");slow.dispose();queue.dispose();
});
