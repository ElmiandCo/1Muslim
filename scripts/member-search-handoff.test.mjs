import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {prefetchMemberResults,getPrefetchedMemberResults} from "../app/lib/member-search-handoff.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("Home prefetches once, and a full search reuses the in-flight provider results",async()=>{
 const original=globalThis.fetch;
 const calls=[];
 let release;
 const response=new Promise(resolve=>{release=resolve});
 globalThis.fetch=(url,init)=>{calls.push({url,init});return response};
 try{
  const pending=prefetchMemberResults("image of cat");
  assert.ok(pending);
  assert.strictEqual(getPrefetchedMemberResults(" IMAGE of CAT "),pending);
  assert.strictEqual(prefetchMemberResults("image of cat"),pending);
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,"/api/web-search?q=image%20of%20cat&type=all");
  release({ok:true,json:async()=>({query:"image of cat",total:1,provider:"Brave Search",
   results:[{kind:"web",title:"Cat",url:"https://example.org/cat",description:"Photo sources",source:"example.org",score:80}]})});
  const data=await pending;
  assert.equal(data.results[0].title,"Cat");
  assert.strictEqual(await getPrefetchedMemberResults("image of cat"),data);
  assert.equal(calls.length,1);
 }finally{globalThis.fetch=original}
});

test("Failed search warmups are not cached and can be retried",async()=>{
 const original=globalThis.fetch;
 let calls=0;
 globalThis.fetch=async()=>{calls++;return {ok:false}};
 try{
  assert.equal(await prefetchMemberResults("search that fails"),null);
  assert.equal(getPrefetchedMemberResults("search that fails"),null);
  assert.equal(await prefetchMemberResults("search that fails"),null);
  assert.equal(calls,2);
 }finally{globalThis.fetch=original}
});

test("All-results click commits the Home query into the shared search view",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const page=read("app/search/page.tsx");
 const panel=read("app/components/WebSearchPanel.tsx");
 assert.match(home,/onOpenResults\(request\.query\)/);
 assert.match(home,/href=\{\"\/search\?q=\"\+encodeURIComponent\(request\.query\)\}/);
 assert.match(home,/const resolvedPhoto=homePhotoRequest\(turn\)/);
 assert.match(home,/const shortQuery=resolvedPhoto\|\|\(turn\.photoReference\?question:displayTopic\.trim\(\)\.slice\(0,90\)\|\|question\)/);
 assert.match(home,/if\(mode!=="chat"&&!turn\.photoReference\)void prefetchMemberResults\(shortQuery\)/);
 assert.match(home,/request\?\.turn\?\.photoReference\)\{setHomeWebResults\(null\);return\}/);
 assert.match(home,/prefetchMemberResults\(shortQuery\)/);
 assert.match(page,/onOpenResults=\{term=>commit\(term,\"push\"\)\}/);
 assert.match(page,/setSubmitted\(clean\);setTab\(\"All\"\)/);
 assert.match(page,/history\.pushState/);
 assert.match(page,/popstate/);
 assert.match(panel,/getPrefetchedMemberResults\(query\)/);
 assert.match(panel,/if\(warm\)return warm as SearchData/);
 assert.match(panel,/mode!==\"All\"&&mode!==\"AI Overview\"/);
 assert.match(panel,/\/api\/web-search\/summary/);
 assert.match(page,/<WebSearchPanel query=\{submitted\} mode=\{tab as GlobalSearchMode\}/);
});
