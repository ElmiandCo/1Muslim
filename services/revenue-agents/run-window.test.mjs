import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const path=fileURLToPath(new URL('./run-window.mjs',import.meta.url));
const run=(input,args=[])=>spawnSync(process.execPath,[path,...args],{input,encoding:'utf8',timeout:5000});
const fixture=()=>{
 const start='2025-01-01',end='2025-01-20',asOf='2025-01-21T20:39:00-08:00';
 return {start,end,snapshots:[{kind:'orders',trackingId:'1muslimshop-20',start,end,asOf,values:{clicks:9,orderedItems:1}},{kind:'earnings',trackingId:'1muslimshop-20',start,end,asOf,values:{shippedItems:1,returnedItems:null,productRevenueCents:1200,netCommissionCents:100,bountyCents:0}}],cost:{start,end,apiCents:10,otherCents:15}};
};
function rejected(result){assert.equal(result.status,1);assert.equal(result.stdout,'');assert.match(result.stderr,/Aggregate report rejected/);}
test('synthetic same-window report returns net commission less all actual costs',()=>{const r=run(JSON.stringify(fixture()));assert.equal(r.status,0);assert.equal(r.stderr,'');const a=JSON.parse(r.stdout);assert.equal(a.netProfitCents,75);assert.equal(a.paidModeEnabled,false);assert.match(a.attribution,/not independently verified/);});
test('unknown costs remain unknown',()=>{const f=fixture();f.cost=null;const r=run(JSON.stringify(f));assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).netProfitCents,null);});
test('duplicate snapshots are not counted twice',()=>{const f=fixture();f.snapshots.push({...f.snapshots[0]});const r=run(JSON.stringify(f));assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).orders.clicks,9);});
test('unexpected personal fields and parse failures never echo raw data',()=>{const f=fixture();f.snapshots[0].values.email='synthetic-secret@example.invalid';for(const s of [JSON.stringify(f),'synthetic-secret invalid JSON']){const r=run(s);rejected(r);assert.doesNotMatch(r.stderr,/synthetic-secret/);}});
test('oversized, empty, invalid UTF-8 and extra arguments are rejected',()=>{for(const s of [' '.repeat(65537),'',Buffer.from([0xff])])rejected(run(s));rejected(run(JSON.stringify(fixture()),['unexpected']));});
test('mixed tracking or mismatched periods fail closed',()=>{for(const key of ['trackingId','start']){const f=fixture();f.snapshots[0][key]='other';rejected(run(JSON.stringify(f)));}});
