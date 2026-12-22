import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {provisionLedger,reserve,RESERVABLE_MICROS} from './reservation.mjs';
const fixture=t=>{const dir=mkdtempSync(join(tmpdir(),'revenue-pilot-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return join(dir,'ledger.sqlite')};
const worker=(path,id,amount)=>new Promise((resolve,reject)=>{
 const p=spawn(process.execPath,['--input-type=module','-e',`import {reserve} from ${JSON.stringify(new URL('./reservation.mjs',import.meta.url).href)}; console.log(reserve(process.argv[1],process.argv[2],Number(process.argv[3])));`,path,id,String(amount)]);
 let out='';p.stdout.on('data',b=>out+=b);p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()==='true'):reject(Error('worker exit '+code)));
});
test('missing ledger, invalid cost, and repeated provisioning fail closed',t=>{
 const path=fixture(t);assert.equal(reserve(path,'request-00000001',1),false);provisionLedger(path);assert.throws(()=>provisionLedger(path));for(const n of [0,-1,NaN,1.5,RESERVABLE_MICROS+1])assert.equal(reserve(path,'request-00000001',n),false);
});
test('duplicate request and over-cap denied, full reservation persists across reopen',t=>{
 const path=fixture(t);provisionLedger(path);assert.equal(reserve(path,'request-00000001',3_000_000),true);assert.equal(reserve(path,'request-00000001',1),false);assert.equal(reserve(path,'request-00000002',1_000_001),false);assert.equal(reserve(path,'request-00000002',1_000_000),true);assert.equal(reserve(path,'request-00000003',1),false);
 const db=new DatabaseSync(path);try{assert.throws(()=>db.exec('DELETE FROM reservations'));assert.throws(()=>db.exec('UPDATE reservations SET micros=1'));assert.equal(db.prepare('SELECT SUM(micros) AS total FROM reservations').get().total,RESERVABLE_MICROS)}finally{db.close()}
});
test('independent processes competing for remaining lifetime budget cannot oversubscribe',async t=>{
 const path=fixture(t);provisionLedger(path);const results=await Promise.all(Array.from({length:8},(_,i)=>worker(path,'concurrent-'+String(i).padStart(8,'0'),1_000_000)));assert.equal(results.filter(Boolean).length,4);assert.equal(reserve(path,'request-00000009',1),false);
});
