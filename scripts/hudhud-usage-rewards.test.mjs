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

import {checkoutOffer,parseUpgradeCatalog,paidUpgradeConfirmed,upgradeCongratulations,HUDHUD_PAYMENT_MAX_CHECKS} from "../app/lib/hudhud-usage-upgrade.mjs";
test("progress is a local explicit command",()=>{
 assert.equal(isHudHudUsageIntent("HudHud, show me my progress"),true);
 assert.equal(isHudHudUsageIntent("Tell me about progress in astronomy"),false);
});
test("only verified Stripe-hosted recurring checkout links are offered",()=>{
 const payload={url:"https://checkout.stripe.com/c/pay/cs_live_12345678#example",amountCents:1099,currency:"usd",mode:"subscription"};
 assert.equal(checkoutOffer(payload,"unlocked").sessionId,"cs_live_12345678");
 assert.equal(checkoutOffer({...payload,url:"https://checkout.stripe.com/g/pay/cs_test_12345678#example"},"unlocked").sessionId,"cs_test_12345678");
 for(const bad of [{...payload,url:"https://checkout.stripe.com.evil.test/c/pay/cs_live_12345678"},{...payload,url:"https://evil.test@checkout.stripe.com/c/pay/cs_live_12345678"},{...payload,mode:"payment"},{...payload,currency:"eur"},{...payload,amountCents:0},{...payload,url:"https://checkout.stripe.com/unknown"}])assert.equal(checkoutOffer(bad,"unlocked"),null);
 assert.equal(checkoutOffer(payload,"security"),null);
});
test("disabled catalog stays disabled and prices come from the server",()=>{
 const catalog={enabled:false,reason:"Pending verification",currency:"usd",plans:[{id:"unlocked",cents:1099,firstMonthCents:599,interval:"month"},{id:"pro",cents:10000,firstMonthCents:null,interval:"year"}]};
 assert.equal(parseUpgradeCatalog(catalog).enabled,false);
 assert.equal(parseUpgradeCatalog(catalog).plans[0].cents,1099);
 assert.equal(parseUpgradeCatalog(catalog).plans[0].firstMonthCents,599);
 assert.equal(parseUpgradeCatalog({...catalog,plans:[catalog.plans[0],catalog.plans[0]]}),null);
});
test("celebrate only exact paid plan plus verified active entitlement and unlimited quota",()=>{
 const paid={status:"paid",plan:"pro"},member={unlocked:true,plan:"pro",subscriptionStatus:"active"},usage={signedIn:true,unlocked:true,accessTier:"unlimited",allowance:null,remaining:null};
 assert.equal(paidUpgradeConfirmed(paid,member,usage,"pro"),true);
 for(const args of [[{...paid,status:"pending"},member,usage,"pro"],[paid,{...member,subscriptionStatus:"trialing"},usage,"pro"],[paid,{...member,plan:"unlocked"},usage,"pro"],[paid,member,{...usage,remaining:0},"pro"],[paid,member,{...usage,signedIn:false},"pro"],[paid,member,usage,"unlocked"]])assert.equal(paidUpgradeConfirmed(...args),false);
 assert.match(upgradeCongratulations("unlocked"),/Alhamdulillah.*monthly/);
 assert.match(upgradeCongratulations("pro"),/annual/);
 assert.equal(upgradeCongratulations("security"),"");
 assert.equal(HUDHUD_PAYMENT_MAX_CHECKS,8);
});
test("upgrade card reuses guarded endpoints and does not navigate the active presentation",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const ui=read("app/search/HudHudUsageUpgrade.tsx");
 assert.match(ui,/fetch\("\/api\/membership\/checkout",\{method:"POST"/);
 assert.match(ui,/fetch\("\/api\/membership\/status\?session_id="/);
 assert.match(ui,/m\.ok&&u\.ok&&paidUpgradeConfirmed/);
 assert.match(ui,/target="_blank" rel="noopener noreferrer" onClick=\{start\}/);
 assert.match(ui,/if\(preparing\.current\|\|activeSession\.current\|\|offer\|\|!catalog\?\.enabled/);
 assert.doesNotMatch(ui,/window\.location\.(assign|replace)/);
 const offers=read("app/api/membership/hudhud-offers/route.ts");
 assert.match(offers,/membershipConfig\(\)/);
 assert.match(offers,/MEMBERSHIP_PRICES\[id\]\.cents/);
});
