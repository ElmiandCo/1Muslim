import test from "node:test";
import assert from "node:assert/strict";
import {buildDraft, analyzePeriod, runPilot} from "./pilot.mjs";
test("offline pilot generates four review-only campaigns and no paid calls",()=>{
 const report=runPilot();
 assert.equal(report.scout.length,4);
 assert.equal(report.apiCalls,0);
 assert.equal(report.paidModeEnabled,false);
 assert.equal(report.pilotBudgetCents,1000);
 assert.equal(report.analyst.metrics,null);
 for(const draft of report.content){
  assert.equal(draft.status,"requires-owner-review");
  assert.equal(draft.published,false);
  assert.deepEqual(draft.productLinks,[]);
  assert.match(draft.disclosure,/Amazon Associate/);
 }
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
