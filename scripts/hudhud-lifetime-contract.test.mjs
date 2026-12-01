import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("HudHud server layout gates the real Companion using verified lifetime entitlement",()=>{
 const src=read("app/hudhud/layout.tsx");
 assert.match(src,/membership_entitlements/);
 assert.match(src,/plan","lifetime"/);
 assert.match(src,/if\(paid\)return/);
 assert.match(src,/HudHudLifetimeGate/);
});
test("Lifetime checkout only selects server-verified one-time $1 price",()=>{
 const src=read("app/api/stripe/hudhud-lifetime/checkout/route.ts");
 assert.match(src,/isLifetimePrice\(price\)/);
 assert.match(src,/mode:"payment"/);
 assert.match(src,/allow_promotion_codes:false/);
 assert.doesNotMatch(src,/priceId\s*=\s*body/);
});
test("Lifetime access only follows signed paid Stripe webhook",()=>{
 const src=read("app/api/stripe/webhook/route.ts");
 assert.match(src,/constructEvent/);
 assert.match(src,/syncHudHudLifetime/);
 assert.match(src,/session.payment_status!=="paid"/);
 assert.match(src,/listLineItems/);
});
test("The unpaid HudHud entry shows exactly one membership card",()=>{
 const src=read("app/hudhud/HudHudLifetimeGate.tsx");
 assert.match(src,/Lifetime Basic/);
 assert.doesNotMatch(src,/(Monthly|Annual|Business|Unlocked)\s*<\/h/);
});
