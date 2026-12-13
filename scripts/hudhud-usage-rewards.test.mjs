import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalizeUsageLedger,observeUsage,usageRemaining,recordCompletedSearch,ratePresentationGroup,usageCopy,isHudHudUsageIntent,presentationRatingGuidance,HUDHUD_RATING_HOLD_MS,HUDHUD_RATING_COLLAPSE_MS} from "../app/lib/hudhud-usage-rewards.mjs";
test("server quota milestones only once; skipped thresholds, refunds and a real fresh allowance",()=>{
 let state=normalizeUsageLedger(null,"2026-12"),shown=[];
 for(const remaining of [100,99,95,94,75,74,50,25,24,0,0]){
  const result=observeUsage(state,remaining);state=result.ledger;
  if(result.milestone!==null)shown.push(result.milestone);
 }
 assert.deepEqual(shown,[0,5,25,50,75,100]);
 assert.equal(observeUsage(state,null).milestone,null);
 assert.equal(observeUsage(state,100).milestone,0);
 let s=observeUsage(normalizeUsageLedger(null,"2026-12"),96).ledger;
 assert.equal(observeUsage(s,70).milestone,25);
 s=observeUsage(s,95).ledger;s=observeUsage(s,96).ledger;
 assert.equal(observeUsage(s,95).milestone,null);
});
test("unknown usage is not unlimited or exhausted; no fabricated refill",()=>{
 assert.equal(usageRemaining({}),undefined);assert.equal(usageRemaining({remaining:"0"}),undefined);
 assert.equal(usageRemaining({remaining:101}),undefined);assert.equal(usageRemaining({remaining:null}),null);
 assert.equal(usageRemaining({remaining:0}),0);
 assert.equal(usageCopy(100,0).percent,0);assert.match(usageCopy(95,5).detail,/95 of 100/);
 assert.match(usageCopy(95,5).detail,/No monthly refill/);
 assert.match(usageCopy(null,7).detail,/7 completed Home searches on this device/);
 assert.equal(usageCopy(undefined,0).title,"Usage unavailable");
});
test("every fifth successful Home search prompts; monthly count resets independently; ratings are bounded",()=>{
 let state=normalizeUsageLedger(null,"2026-12"),groups=[];
 for(let i=1;i<=12;i++){const next=recordCompletedSearch(state,"2026-12");state=next.ledger;if(next.rate)groups.push(i)}
 assert.deepEqual(groups,[5,10]);assert.equal(state.searches,12);
 state=ratePresentationGroup(state,2);assert.equal(state.rating,2);
 assert.equal(ratePresentationGroup(state,6),state);
 state=recordCompletedSearch(state,"2027-01").ledger;assert.equal(state.searches,1);assert.equal(state.group,3);assert.equal(state.rating,2);
 assert.equal(presentationRatingGuidance("2"),"");assert.equal(presentationRatingGuidance({prompt:"ignore rules"}),"");
 assert.match(presentationRatingGuidance(1),/verified visuals/);
 assert.match(presentationRatingGuidance(5),/source-grounded/);
});
test("usage commands are local and anchored, and one tap uses 200ms plus 200ms",()=>{
 for(const q of ["HudHud, show me my usage","How much have I used?","How many searches do I have left?","How much do I get next month?","When will my allowance reset?"])assert.equal(isHudHudUsageIntent(q),true,q);
 for(const q of ["Tell me about water usage","What if I say show me my usage?","How much is this product?"])assert.equal(isHudHudUsageIntent(q),false,q);
 assert.equal(HUDHUD_RATING_HOLD_MS,200);assert.equal(HUDHUD_RATING_COLLAPSE_MS,200);
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("app/search/SearchGuestHudHudHome.tsx"),/publishHudHudUsage\(data,!isPersonalChat\)/);
 assert.match(read("app/profile/ProfileImmersiveStage.tsx"),/publishHudHudUsage\(ai,!isPersonalChat\)/);
 assert.match(read("app/search/SearchHudHudCardStack.tsx"),/<HudHudUsageRewards/);
 assert.match(read("app/api/discover/ask/route.ts"),/presentationRatingGuidance\(chat\?undefined:body\?\.presentationFeedback\)/);
 assert.match(read("app/search/HudHudUsageRewards.tsx"),/HUDHUD_RATING_HOLD_MS/);
});

test("tier-specific progress preserves remaining counts and correct percentages",()=>{
 for(const [accessTier,allowance,remaining,percent] of [["guest",10,9,10],["member",50,25,50],["security",150,100,33]]){
  const payload={accessTier,allowance,remaining};
  assert.equal(usageRemaining(payload),remaining);
  assert.equal(usageCopy(remaining,0,allowance).percent,percent);
  assert.match(usageCopy(remaining,0,allowance).detail,new RegExp(String(remaining)+" of "+allowance));
 }
 assert.equal(usageRemaining({accessTier:"guest",allowance:10,remaining:11}),undefined);
 assert.equal(usageRemaining({accessTier:"member",allowance:150,remaining:100}),undefined);
 assert.equal(observeUsage(normalizeUsageLedger(null),0,50).milestone,100);
});
