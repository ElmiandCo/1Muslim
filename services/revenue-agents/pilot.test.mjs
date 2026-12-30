import test from "node:test";
import assert from "node:assert/strict";
import {buildDraft, analyzePeriod, runPilot} from "./pilot.mjs";
test("offline pilot generates four review-only campaigns and no paid calls",()=>{
 const report=runPilot();
 assert.equal(report.scout.length,4);
 assert.equal(report.apiCalls,0);
 assert.equal(report.paidModeEnabled,false);
 assert.equal(report.pilotBudgetCents,500);
 assert.equal(report.analyst.metrics,null);
 for(const draft of report.content){
  assert.equal(draft.status,"requires-owner-review");
  assert.equal(draft.published,false);
  assert.deepEqual(draft.productLinks,[]);
  assert.equal(draft.disclosure,"As an Amazon Associate, we earn from qualifying purchases.");
 }
});
test("offline pilot emits all five review-only roles",()=>{
 const report=runPilot();
 assert.deepEqual(report.roles,["scout","content","storefront","traffic","analyst"]);
 assert.equal(report.storefront.length,3);
 assert.ok(report.storefront.every(c=>c.published===false&&c.reviewRequired===true));
 assert.equal(report.traffic.length,4);
 assert.ok(report.traffic.every(plan=>plan.published===false&&plan.ownerApprovalRequired===true&&plan.destination==="standalone-buying-guide"&&/^\/guides\/[a-z0-9-]+\.html$/.test(plan.sitePath)));
 assert.ok(report.traffic.every(plan=>plan.channels.some(c=>c.channel==="pinterest")&&plan.channels.some(c=>c.channel==="email-newsletter")));
 assert.equal(report.paidModeEnabled,false);
 assert.equal(report.apiCalls,0);
});
test("unknown category is rejected",()=>assert.throws(()=>buildDraft("unknown")));
test("analyst calculates observed net after API, not estimated sales",()=>{
 const a=analyzePeriod({clicks:10,qualifyingOrders:2,netCommissionCents:300,apiSpendCents:50});
 assert.equal(a.netAfterApiCents,250);
 assert.equal(a.commissionPerClickCents,30);
});
test("zero clicks and negative commission adjustments are handled",()=>{
 assert.equal(analyzePeriod({clicks:0,qualifyingOrders:0,netCommissionCents:-50,apiSpendCents:0}).commissionPerClickCents,null);
});
test("invalid or personal fields are rejected",()=>{
 const m={clicks:10,qualifyingOrders:2,netCommissionCents:300,apiSpendCents:50};
 assert.throws(()=>analyzePeriod({...m,userId:"example"}));
 assert.throws(()=>analyzePeriod({...m,clicks:-1}));
 assert.throws(()=>analyzePeriod({...m,apiSpendCents:1.5}));
 assert.throws(()=>analyzePeriod({clicks:0}));
});
