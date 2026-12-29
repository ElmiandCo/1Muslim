import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {HUDHUD_LIMIT_PLAN_CARDS,hudHudLimitPlanChoices,hudHudLimitNextPlan,hudHudLimitSpokenOffer} from "../app/lib/hudhud-limit-plan-carousel.mjs";
import {isHudHudFreeLimitError} from "../app/lib/hudhud-limit-upgrade.mjs";
import {verifiedHudHudQuota} from "../app/lib/hudhud-access-ladder.mjs";

const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const ids=tier=>hudHudLimitPlanChoices(tier).map(x=>x.id);

test("verified tier gets correct swipe cards with no extra exhausted free tier",()=>{
 assert.deepEqual(ids("guest"),["free","security","unlocked","pro"]);
 assert.deepEqual(ids("member"),["security","unlocked","pro"]);
 assert.deepEqual(ids("security"),["unlocked","pro"]);
 assert.deepEqual(ids("unlimited"),[]);
 assert.deepEqual(ids(null),["unlocked","pro"]);
 assert.equal(HUDHUD_LIMIT_PLAN_CARDS.length,4);
});

test("prices are faithful to current checkout; no false guarantee of a welcome discount",()=>{
 const cards=Object.fromEntries(HUDHUD_LIMIT_PLAN_CARDS.map(card=>[card.id,card]));
 assert.equal(cards.free.price,"$0");
 assert.match(cards.free.description,/50 HudHud responses/);
 assert.equal(cards.security.price,"$1");
 assert.match(cards.security.description,/100 HudHud responses/);
 assert.equal(cards.unlocked.price,"From $5.99");
 assert.match(cards.unlocked.period,/Eligible first month.*\$10\.99\/month/);
 assert.equal(cards.pro.price,"$100");
 assert.match(cards.pro.period,/year/);
 for(const card of HUDHUD_LIMIT_PLAN_CARDS){
  assert.match(card.href,/^\/(?:auth\?next=%2Fsearch|membership\?plan=(?:security|unlocked|pro))$/);
  assert.equal(card.features.length,3);
  assert.doesNotMatch(card.description,/guaranteed|always free/i);
 }
 const checkout=source("app/membership/MembershipCheckoutPreview.tsx");
 assert.match(checkout,/amount:"\$10\.99"/);
 assert.match(checkout,/cents:599,amount:"\$5\.99"/);
 assert.match(checkout,/amount:"\$100"/);
 assert.match(checkout,/amount:"\$1"/);
});

test("arrow navigation wraps and never indexes outside the available cards",()=>{
 assert.equal(hudHudLimitNextPlan(0,-1,3),2);
 assert.equal(hudHudLimitNextPlan(2,1,3),0);
 assert.equal(hudHudLimitNextPlan(0,1,3),1);
 assert.equal(hudHudLimitNextPlan(5,1,3),1);
 assert.equal(hudHudLimitNextPlan(0,1,0),0);
});

test("HudHud copy is gentle and makes no false promise of permanent saved guest chats",()=>{
 for(const tier of ["guest","member","security",null]){
  const voice=hudHudLimitSpokenOffer(tier);
  assert.ok(voice.length>40);
  assert.doesNotMatch(voice,/saved forever|already charged|error code/i);
 }
 assert.match(hudHudLimitSpokenOffer("guest"),/Sign in free/);
});

test("the sheet is a modal with native touch swipe, close, replay, and no direct payment",()=>{
 const ui=source("app/components/HudHudLimitPlanCarousel.tsx");
 const css=source("app/components/hudhud-limit-plan-carousel.css");
 assert.match(ui,/createPortal\(/);
 assert.match(ui,/role="dialog" aria-modal="true"/);
 assert.match(ui,/aria-roledescription="carousel"/);
 assert.match(ui,/onScroll=\{event=>/);
 assert.match(ui,/hudHudLimitNextPlan\(/);
 assert.match(ui,/key==="Escape"/);
 assert.match(ui,/event\.key!=="Tab"/);
 assert.match(ui,/Reopen HudHud membership choices/);
 assert.match(ui,/disabled=\{!speakerOn\|\|!onHear\|\|speaking\|\|listening\}/);
 assert.match(ui,/onClick=\{\(\)=>onHear\?\.\(spoken\)\}/);
 assert.match(ui,/No payment happens here/);
 assert.doesNotMatch(ui,/fetch\(|stripe\.com|checkout\/route|navigator\.mediaDevices/);
 assert.match(css,/scroll-snap-type:x mandatory/);
 assert.match(css,/env\(safe-area-inset-bottom/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/\.hplSheet\{[^}]*max-height:/);
});

test("only real personal exhausted quotas open the sheet; other 429s and 503s cannot",()=>{
 assert.equal(isHudHudFreeLimitError({code:"HUDHUD_FREE_LIMIT_REACHED",limitReached:true},429),true);
 for(const [payload,status] of [
  [{code:"IMAGE_SEARCH_RATE_LIMIT",limitReached:true},429],
  [{code:"HUDHUD_FREE_LIMIT_REACHED",limitReached:true},503],
  [{limitReached:true},429],
  [{code:"HUDHUD_FREE_LIMIT_REACHED",limitReached:false},429]
 ])assert.equal(isHudHudFreeLimitError(payload,status),false);
 assert.equal(verifiedHudHudQuota({accessTier:"member",allowance:50,remaining:0}).limitReached,true);
 assert.equal(verifiedHudHudQuota({accessTier:"unlimited",allowance:null,remaining:null}).limitReached,false);
 assert.equal(verifiedHudHudQuota({accessTier:"member",allowance:50,remaining:-1}),null);
 const home=source("app/search/SearchHudHudCardStack.tsx");
 const full=source("app/hudhud/page.tsx");
 const member=source("app/search/SearchMemberHome.tsx");
 assert.match(home,/<HudHudLimitPlanCarousel active=\{freeLimitReached\}/);
 assert.match(full,/<HudHudLimitPlanCarousel active=\{exhausted\}/);
 assert.match(full,/const exhausted=remaining===0&&verifiedTier!==null&&verifiedTier!=="unlimited"/);
 assert.match(full,/response\.status===429&&data\.code==="HUDHUD_FREE_LIMIT_REACHED"&&data\.limitReached===true/);
 assert.match(full,/if\(response\.ok\|\|reached\)/);
 assert.match(member,/if\(exhausted\)\{\s*\/\/ The new swipeable membership sheet/);
});

test("the existing Home stage and conversation stay mounted; the old error row is gone",()=>{
 const home=source("app/search/SearchHudHudCardStack.tsx");
 assert.match(home,/\/\/ The verified limit now opens an overlay rather than a second grid pricing row/);
 assert.match(home,/const showPrices=false/);
 assert.match(home,/className="shcFreeLimitUpgrade"/);
 assert.match(home,/<HudHudLimitPlanCarousel/);
 assert.match(home,/className="shcStableRoot"/);
 assert.match(home,/className="shcRestoredCommandDock"/);
});
