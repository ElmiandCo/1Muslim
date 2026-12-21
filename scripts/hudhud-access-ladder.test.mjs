import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudAccessTier,hudHudQuota,hudHudLimitOffer,verifiedHudHudQuota} from "../app/lib/hudhud-access-ladder.mjs";
test("guest 10, member 50, verified security 150, paid unlimited",()=>{
 assert.equal(hudHudAccessTier(false,false,false),"guest");
 assert.equal(hudHudAccessTier(false,true,true),"guest");
 assert.equal(hudHudAccessTier(true,false,false),"member");
 assert.equal(hudHudAccessTier(true,true,false),"security");
 assert.equal(hudHudAccessTier(true,true,true),"unlimited");
 for(const [tier,limit] of [["guest",10],["member",50],["security",150]]){
  assert.equal(hudHudQuota(tier,0).remaining,limit);
  assert.equal(hudHudQuota(tier,limit-1).remaining,1);
  assert.equal(hudHudQuota(tier,limit).limitReached,true);
  assert.equal(hudHudQuota(tier,limit+10).remaining,0);
 }
 assert.equal(hudHudQuota("security",50).remaining,100);
 assert.equal(hudHudQuota("unlimited",150).remaining,null);
 assert.equal(hudHudLimitOffer("guest").href,"/auth?next=%2Fsearch");
 assert.equal(hudHudLimitOffer("member").href,"/membership?plan=security");
 assert.equal(hudHudLimitOffer("security").href,"/membership?plan=unlocked");
 assert.equal(verifiedHudHudQuota({accessTier:"security",allowance:150,remaining:151}),null);
 assert.equal(verifiedHudHudQuota({accessTier:"unlimited",allowance:null,remaining:0}),null);
});
test("SQL is additive, checks paid lifetime entitlement and only server role reserves",()=>{
 const sql=readFileSync(new URL("../docs/engineering/hudhud-access-ladder-migration.sql",import.meta.url),"utf8");
 assert.match(sql,/turns_used <= 150/);
 assert.match(sql,/p_limit=10/);
 assert.match(sql,/p_limit IN \(50,150\)/);
 assert.match(sql,/security_access IS TRUE/);
 assert.match(sql,/ON CONFLICT\(usage_key\) DO UPDATE/);
 assert.match(sql,/turns_used<p_limit/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.reserve_hudhud_tier_turn\(text,integer\) FROM PUBLIC,anon,authenticated/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.reserve_hudhud_tier_turn\(text,integer\) TO service_role/);
 assert.doesNotMatch(sql,/DELETE FROM public\.discover_hudhud_usage|TRUNCATE|SET turns_used\s*=\s*0/i);
});
