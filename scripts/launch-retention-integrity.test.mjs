import test from "node:test";
import assert from "node:assert/strict";
import {exactDayCohort,utcDayPlus} from "../lib/server/retention-cohort.ts";
const a=(id,day)=>({id,created_at:day+"T12:00:00Z"});
const activity=new Map([["old",new Set(["2026-11-11"])],["a",new Set(["2026-12-09"])],["b",new Set(["2026-12-10"])],["d",new Set(["2026-12-08"])]]);
test("only fully observed return days are included",()=>{
 const accounts=[a("old","2026-11-10"),a("a","2026-12-08"),a("b","2026-12-09"),a("c","2026-12-08"),a("d","2026-12-08")];
 assert.deepEqual(exactDayCohort(accounts,activity,1,"2026-11-20","2026-12-10"),{eligible:3,retained:1,rate:33.3});
});
test("no fully eligible cohort reports null, not zero percent",()=>{
 assert.deepEqual(exactDayCohort([a("a","2026-12-08")],activity,7,"2026-11-20","2026-12-10"),{eligible:0,retained:0,rate:null});
});
test("day arithmetic spans month/year boundaries",()=>{
 assert.equal(utcDayPlus("2026-12-31",1),"2027-01-01");
 assert.deepEqual(exactDayCohort([a("a","2026-11-09")],new Map([["a",new Set(["2026-12-09"])]]),30,"2026-11-01","2026-12-10"),{eligible:1,retained:1,rate:100});
});
