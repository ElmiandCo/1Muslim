import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudSupportItems,hudHudSocialOnlyQuery} from "../app/lib/hudhud-support-items.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const result=(title,url,extra={})=>({title,url,description:title+" is a real provider snippet",thumbnailUrl:"https://images.example.org/cat.jpg",kind:"web",...extra});
const cat=result("Cats: care and behavior","https://wildlife.example.org/cat-care");
const second=result("Cat breeds","https://animals.example.net/breeds");

test("Ordinary searches select the highest Brave-ranked real source, never a fabricated link",()=>{
 const items=hudHudSupportItems("show me a cat",[cat,second]);
 const sources=items.filter(i=>i.kind==="source");
 assert.equal(sources.length,1);
 assert.equal(sources[0].href,cat.url);
 assert.equal(sources[0].title,cat.title);
 assert.equal(sources[0].description,cat.description);
 assert.equal(sources[0].thumbnailUrl,cat.thumbnailUrl);
});

test("Explicit multiple-link requests retain provider ranking and a bounded number of sources",()=>{
 const sourceItems=hudHudSupportItems("show cat website links",[cat,second,result("Cat conservation","https://conservation.example.com/")])
  .filter(i=>i.kind==="source");
 assert.deepEqual(sourceItems.map(item=>item.href),[cat.url,second.url,"https://conservation.example.com/"]);
 assert.equal(hudHudSupportItems("learn about cats",[cat,second]).filter(i=>i.kind==="source").length,1);
});

test("No provider source is conjured for a greeting or an unavailable search",()=>{
 assert.equal(hudHudSocialOnlyQuery("Hello"),true);
 assert.deepEqual(hudHudSupportItems("Hi!",[cat]),[]);
 assert.deepEqual(hudHudSupportItems("show me a cat",[]),[]);
 assert.deepEqual(hudHudSupportItems("show me a cat",[{...cat,url:"http://wildlife.example.org"}]),[]);
});

test("Bottom answer shows the actual settled text, with safe fallback when Brave is down",()=>{
 const ui=read("app/search/SearchHomeTopResults.tsx");
 assert.match(ui,/answer\?:string/);
 assert.match(ui,/actualAnswer=typeof answer==="string"\?answer\.trim\(\):""/);
 assert.match(ui,/if\(!actualAnswer&&!items\.length\)return null/);
 assert.match(ui,/if\(!query\|\|hudHudSocialOnlyQuery\(query\)\)return null/);
 assert.match(ui,/data\?\.results\|\|\[\]/);
 assert.match(ui,/smhInlineHudHudResponse/);
 assert.match(ui,/smhInlineHudHudText/);
 assert.match(ui,/actualAnswer&&<div/);
 assert.match(ui,/showFullAnswer/);
 assert.match(ui,/Read full response/);
 assert.doesNotMatch(ui,/fetch\(|window\.localStorage|sessionStorage|new Audio\(/);
});

test("The best source card links to verified HTTPS and offers View links into existing browser",()=>{
 const ui=read("app/search/SearchHomeTopResults.tsx");
 assert.match(ui,/hudHudSupportItems\(query,entries\)/);
 assert.match(ui,/sources=items\.filter/);
 assert.match(ui,/source\.hostname\.replace/);
 assert.match(ui,/source\.href/);
 assert.match(ui,/Visit site/);
 assert.match(ui,/rel="noopener noreferrer"/);
 assert.match(ui,/referrerPolicy="no-referrer"/);
 assert.match(ui,/smhRelatedLinkThumb/);
 assert.match(ui,/onOpenResults\(query\)/);
 assert.match(ui,/View links/);
 assert.match(ui,/prophetQuery/);
 assert.match(ui,/u\.username\|\|u\.password/);
 assert.match(ui,/localhost/);
});

test("Guest and member routes reuse the same answer and source card without changing narrator or hero",()=>{
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 for(const source of [guest,member]){
  assert.match(source,/<SearchHomeTopResults/);
  assert.match(source,/answer=\{!thinking\?/);
 }
 assert.match(guest,/line\?\.content\|\|""/);
 assert.match(member,/cardReply\?\.content\|\|""/);
 assert.match(guest,/onOpenResults=\{onOpenResults\}/);
 assert.match(member,/onOpenResults\(query\)/);
 assert.match(member,/getPrefetchedMemberResults\(query\)\|\|prefetchMemberResults\(query\)/);
 assert.match(guest,/getPrefetchedMemberResults\(shortQuery\)\|\|prefetchMemberResults\(shortQuery\)/);
 assert.match(member,/<SearchFeatureRails layout="editorial"/);
 assert.match(guest,/<SearchHudHudCardStack/);
});

test("Visual source links animate smoothly but respect reduced motion and night modes",()=>{
 const css=read("app/search/hudhud-home-answers-links.css");
 assert.match(css,/@keyframes smhSupportRise/);
 assert.match(css,/smhRelatedLinkCard/);
 assert.match(css,/smhVisitSite/);
 assert.match(css,/smhInlineHudHudText/);
 assert.match(css,/smhPage\.smhNight/);
 assert.match(css,/smhPage\.smhCinematicNight/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
