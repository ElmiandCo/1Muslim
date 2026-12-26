import test from 'node:test';
import {summarizePilotWindow} from './aggregate-window.mjs';
// Synthetic fixtures only; not imported account data.
const fixture=()=>{
 const start="2025-01-01",end="2025-01-20",asOf="2025-01-21T20:39:00-08:00";
 return {start,end,snapshots:[{kind:"orders",trackingId:"1muslimshop-20",start,end,asOf,values:{clicks:2,orderedItems:0}},{kind:"earnings",trackingId:"1muslimshop-20",start,end,asOf,values:{shippedItems:0,returnedItems:null,productRevenueCents:0,netCommissionCents:0,bountyCents:0}}],cost:{start,end,apiCents:0,otherCents:0}};
};
test("same scope duplicate is not added",()=>{const a=fixture();a.snapshots.push({...a.snapshots[0]});if(summarizePilotWindow(a).orders.clicks!==2)throw Error("duplicate")});
test("latest revision replaces older even if count falls",()=>{const a=fixture();a.snapshots.push({...a.snapshots[0],asOf:"2025-01-22T07:00:00Z",values:{clicks:1,orderedItems:0}});if(summarizePilotWindow(a).orders.clicks!==1)throw Error("revision")});
test("unknown costs do not imply zero",()=>{const a=fixture();a.cost=null;if(summarizePilotWindow(a).netProfitCents!==null)throw Error("unknown cost")});
test("returns and all actual cost components",()=>{const a=fixture();a.snapshots[1].values.netCommissionCents=-20;a.cost.apiCents=10;a.cost.otherCents=30;if(summarizePilotWindow(a).netProfitCents!==-60)throw Error("profit")});
test("order without current-window click allowed",()=>{const a=fixture();a.snapshots[0].values={clicks:0,orderedItems:1};if(summarizePilotWindow(a).itemOrdersPerClick!==null)throw Error("ratio")});
test("missing earnings not zero",()=>{const a=fixture();a.snapshots.pop();if(summarizePilotWindow(a).netProfitCents!==null)throw Error("earnings")});
test("mixed window rejected",()=>{const a=fixture();a.snapshots[0].start="2025-01-20";let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("mixed window")});
test("combined tracking scope rejected",()=>{const a=fixture();a.snapshots[0].trackingId="all";let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("mixed tracking")});
test("same timestamp conflicts rejected",()=>{const a=fixture();a.snapshots.push({...a.snapshots[0],values:{clicks:4,orderedItems:0}});let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("conflict")});
test("unexpected personal field rejected",()=>{const a=fixture();a.snapshots[0].values.userId="synthetic";let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("privacy")});
test("bounties not product commissions",()=>{const a=fixture();a.snapshots[1].values.bountyCents=500;if(summarizePilotWindow(a).netProfitCents!==0)throw Error("bounty")});
test("mismatched expense window rejected",()=>{const a=fixture();a.cost.start="2025-01-21";let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("expense window")});
test("conflict in older revisions rejected even if latest arrived first",()=>{const a=fixture();const old=a.snapshots[0];a.snapshots.unshift({...old,asOf:"2025-01-22T07:00:00Z"});a.snapshots.push({...old,values:{clicks:4,orderedItems:0}});let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("old revision conflict")});
test("impossible calendar timestamp cannot replace a genuine revision",()=>{
 const a=fixture();a.snapshots.push({...a.snapshots[0],asOf:"2025-02-30T20:39:00-08:00",values:{clicks:100,orderedItems:25}});
 let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("normalized invalid timestamp");
});
test("noncanonical midnight rollover is rejected",()=>{
 const a=fixture();a.snapshots[0].asOf="2025-01-21T24:00:00Z";
 let rejected=false;try{summarizePilotWindow(a)}catch{rejected=true}if(!rejected)throw Error("normalized hour");
});
test("valid leap day and equivalent offset timestamps remain accepted",()=>{
 const a=fixture();a.snapshots[0].asOf="2028-02-29T20:00:00-08:00";a.snapshots.push({...a.snapshots[0],asOf:"2028-03-01T04:00:00Z"});
 if(summarizePilotWindow(a).orders.clicks!==2)throw Error("offset deduplication");
});
