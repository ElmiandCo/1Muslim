import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 HUDHUD_FREE_LIMIT_CODE,HUDHUD_UNLOCKED_MESSAGE,HUDHUD_UNLOCKED_HEADING,
 HUDHUD_UNLOCKED_URL,HUDHUD_UNLOCKED_PRICE,isHudHudFreeLimitError
} from "../app/lib/hudhud-limit-upgrade.mjs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("only verified personal 429 free quota triggers the HudHud upgrade",()=>{
 assert.equal(isHudHudFreeLimitError({code:HUDHUD_FREE_LIMIT_CODE,limitReached:true},429),true);
 for(const [payload,status] of [
  [{error:"HudHud couldn't complete that answer. Please try again. No turn was used.",code:"HUDHUD_REPLY_UNAVAILABLE"},503],
  [{limitReached:true,remaining:0},503],
  [{limitReached:true,remaining:0},200],
  [{limitReached:true,remaining:0,code:"IMAGE_SEARCH_RATE_LIMIT"},429],
  [{code:HUDHUD_FREE_LIMIT_CODE,limitReached:true},503],
  [{code:HUDHUD_FREE_LIMIT_CODE,limitReached:false},429],
  [null,429]
 ])assert.equal(isHudHudFreeLimitError(payload,status),false,JSON.stringify(payload));
});

test("upgrade copy accurately advertises full monthly access and actual billing",()=>{
 assert.equal(HUDHUD_UNLOCKED_URL,"/membership?plan=unlocked");
 assert.match(HUDHUD_UNLOCKED_HEADING,/free HudHud access is complete/i);
 assert.match(HUDHUD_UNLOCKED_MESSAGE,/HudHud allowance/);
 assert.match(HUDHUD_UNLOCKED_MESSAGE,/unlimited HudHud conversations and presentations/);
 assert.match(HUDHUD_UNLOCKED_MESSAGE,/entertainment/i);
 assert.match(HUDHUD_UNLOCKED_MESSAGE,/regular improvements/i);
 assert.match(HUDHUD_UNLOCKED_PRICE,/\$5\.99/);
 assert.match(HUDHUD_UNLOCKED_PRICE,/\$10\.99\/month/);
 const payment=read("lib/server/membership-payment.ts");
 assert.match(payment,/unlocked:\{name:"HudHud Unlocked",cents:1099,interval:"month"\}/);
 assert.match(payment,/const FIRST_MONTH_DISCOUNT=500/);
 assert.match(payment,/resolveMembershipCatalog\(s:Stripe\)/);
 assert.match(payment,/price,quantity:plan==="sponsor"\?sponsorCount:1/);
});

test("premium bypasses the personal free-turn reservation, with anti-abuse service budgets intact",()=>{
 const api=read("app/api/discover/ask/route.ts");
 assert.match(api,/HUDHUD_ACCESS_LIMITS\[accessTier\]/);
 assert.match(api,/if \(!auth\.premium\) \{/);
 assert.match(api,/dbAdmin\.rpc\("reserve_hudhud_tier_turn", \{ p_key: usageKey,p_limit:auth\.allowance \}\)/);
 assert.match(api,/code: HUDHUD_FREE_LIMIT_CODE,\.\.\.quotaResponse\(auth,auth\.allowance\)/);
 assert.match(api,/upgradeUrl:offer\?\.href/);
 assert.match(api,/quotaResponse\(auth,data\?\.turns_used\?\?0\)/);
 assert.match(api,/hudHudQuota\(auth\.accessTier,used\)/);
 assert.match(api,/claim_search_api_quota/);
 assert.match(api,/HUDHUD_REPLY_UNAVAILABLE/);
 assert.doesNotMatch(api,/if \(!data\) return asResponse\(\{ limitReached: true, remaining: 0, error: PROMO \}/);
});

test("member and guest show the same upgrade in the original Command Center, not an extra pricing row",()=>{
 const stage=read("app/profile/ProfileImmersiveStage.tsx");
 const member=read("app/search/SearchMemberHome.tsx");
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/search-hudhud-stable-presentation.css");
 assert.match(stage,/isHudHudFreeLimitError\(payload,response\.status\)/);
 assert.match(stage,/\{freeLimitReached:true\}/);
 assert.match(stage,/freeLimitReached:ai\.limitReached===true&&ai\.unlocked!==true/);
 assert.match(member,/setFreeLimitReached\(exhausted\)/);
 assert.match(member,/freeLimitReached=\{freeLimitReached\}/);
 assert.match(guest,/isHudHudFreeLimitError\(data,response\.status\)/);
 assert.match(guest,/freeLimitReached=\{freeLimitReached\}/);
 assert.match(card,/className="shcFreeLimitUpgrade"/);
 assert.match(card,/href=\{limitOffer\?\.href\?\?HUDHUD_UNLOCKED_URL\}/);
 assert.equal((card.match(/<nav className="shcTierChooser"/g)||[]).length,1);
 assert.doesNotMatch(card,/<nav className="shcEditorialOffers"/);
 assert.match(css,/\.shcRestoredCommandDock \.shcFreeLimitUpgrade\{/);
 assert.match(css,/\.shcRestoredCommandDock \.shcCommandCopy\{/);
 assert.match(css,/overflow-y:auto!important/);
});

test("chat launcher also upgrades correctly and does not block active Unlocked accounts",()=>{
 const chat=read("app/components/HudHudChatLauncher.tsx");
 assert.doesNotMatch(chat,/if\(hudhudRemaining===0&&!hudhudUnlocked\)/);
 assert.match(chat,/isHudHudFreeLimitError\(data,response\.status\)/);
 assert.match(chat,/title:offer\.cta,href:offer\.href/);
 assert.match(chat,/data\.limitReached===true&&data\.unlocked!==true&&data\.remaining===0/);
});
