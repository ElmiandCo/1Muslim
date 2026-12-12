import test from "node:test";
import assert from "node:assert/strict";
import {campaignCode,campaignFromSearch,readCampaignRecord,CAMPAIGN_TTL_MS} from "../lib/campaign-attribution.ts";
import {summarizeCampaign} from "./campaign-cac-math.mjs";
test("neutral opaque IDs only; reject arbitrary text and click IDs",()=>{
 assert.equal(campaignFromSearch("?utm_campaign=c_dec2601&gclid=private"),"c_dec2601");
 for(const value of ["some person","a@b.com","religion/faith","c_abc","c_"+"x".repeat(33),null,{}])assert.equal(campaignCode(value),null);
 const now=1_800_000_000_000;
 assert.equal(readCampaignRecord(JSON.stringify({code:"c_dec2601",expiresAt:now+1000}),now),"c_dec2601");
 for(const expiresAt of [now,now+CAMPAIGN_TTL_MS+1])assert.equal(readCampaignRecord(JSON.stringify({code:"c_dec2601",expiresAt}),now),null);
});
test("CAC deduplicates members; excludes sponsorships, renewals and untracked payments",()=>{
 const from="2026-12-01T00:00:00Z",to="2027-01-01T00:00:00Z",date="2026-12-12T00:00:00Z";
 const row=(id,user_id,plan,status="paid",paid_at=date)=>({id,user_id,plan,status,paid_at,created_at:paid_at,amount_paid_cents:599});
 const rows=[row("old","old-user","security","paid","2026-11-20T00:00:00Z"),row("repeat","old-user","unlocked"),row("one","new-user","security"),row("upgrade","new-user","pro","paid","2026-12-13T00:00:00Z"),row("sponsor","donor","sponsor"),row("pending","pending","pro","pending"),row("untagged","other","security")];
 const tags=new Map(["repeat","one","upgrade","sponsor","pending"].map(id=>[id,"c_dec2601"]));
 const result=summarizeCampaign(rows,tags,"c_dec2601",from,to,2000);
 assert.equal(result.first_observed_paid_v1_members,1);
 assert.equal(result.first_observed_paid_v1_subscribers,2);
 assert.equal(result.subscription_cac_cents,1000);
 assert.equal(result.checkout_sessions_started,5);
 assert.equal(result.paid_checkout_sessions,4);
 assert.equal(result.paid_cac_cents,2000);
 assert.equal(result.unattributed_paid_checkout_sessions_all_campaigns,1);
 assert.equal(summarizeCampaign(rows,tags,"c_dec2601",from,to,null).paid_cac_cents,null);
 assert.equal(summarizeCampaign(rows,tags,"c_missing",from,to,2000).paid_cac_cents,null);
});
