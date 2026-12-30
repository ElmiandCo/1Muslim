import test from "node:test";
import assert from "node:assert/strict";
import {buildTrafficPlans,TRAFFIC_CHANNELS,STANDALONE_HUB} from "./traffic-campaigns.mjs";

const topics=[{id:"prayer-essentials",title:"Prayer essentials"}];

test("traffic plans stay review-only and unpublished",()=>{
 const plans=buildTrafficPlans(topics);
 assert.equal(plans.length,1);
 assert.equal(plans[0].published,false);
 assert.equal(plans[0].paidPromotion,false);
 assert.equal(plans[0].ownerApprovalRequired,true);
 assert.equal(plans[0].destination,STANDALONE_HUB);
 assert.equal(plans[0].sitePath,"/guides/prayer-essentials.html");
 assert.deepEqual(plans[0].channels.map(c=>c.channel),[...TRAFFIC_CHANNELS]);
 assert.ok(plans[0].channels.every(c=>c.published===false&&c.ownerApprovalRequired===true&&c.destination===STANDALONE_HUB&&c.sitePath==="/guides/prayer-essentials.html"&&c.paidPromotion===false));
});

test("owner-chosen organic channels all route to the standalone hub",()=>{
 assert.deepEqual([...TRAFFIC_CHANNELS],[
  "standalone-buying-guide","pinterest","youtube-shorts","tiktok-shorts","instagram","x","email-newsletter"
 ]);
});

test("invalid traffic topics fail closed",()=>{
 assert.throws(()=>buildTrafficPlans(null));
 assert.throws(()=>buildTrafficPlans([{id:1,title:"x"}]));
 assert.throws(()=>buildTrafficPlans([{id:"unknown-topic",title:"Unknown"}]));
});
