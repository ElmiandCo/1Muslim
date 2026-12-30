import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {provisionLedger,reserve,RESERVABLE_MICROS,TOTAL_MICROS} from './reservation.mjs';
import {ROLE_IDS,ROLE_INITIAL_MICROS,ONEMUSLIM_DEVELOPMENT_MICROS,ONEMUSLIM_DEVELOPMENT_TRANSFERABLE} from './budget-policy.mjs';
import {paidBlocked} from './kill-switch.mjs';
const OPEN={killSwitch:{killSwitchEnabled:false},role:'scout',audit:{source:'reservation-test'}};
const fixture=t=>{const dir=mkdtempSync(join(tmpdir(),'revenue-pilot-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return join(dir,'ledger.sqlite')};
const reserveOpen=(path,id,micros,extra={})=>reserve(path,id,micros,{...OPEN,...extra});
const worker=(path,id,amount)=>new Promise((resolve,reject)=>{
 const p=spawn(process.execPath,['--input-type=module','-e',`import {reserve} from ${JSON.stringify(new URL('./reservation.mjs',import.meta.url).href)}; console.log(reserve(process.argv[1],process.argv[2],Number(process.argv[3]),{killSwitch:{killSwitchEnabled:false},role:'scout',audit:{source:'reservation-test'}}));`,path,id,String(amount)]);
 let out='';p.stdout.on('data',b=>out+=b);p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()==='true'):reject(Error('worker exit '+code)));
});
test('owner-approved offline allowance is $5 combined for five roles',()=>{
 assert.equal(TOTAL_MICROS,5_000_000);assert.equal(RESERVABLE_MICROS,5_000_000);
 assert.deepEqual([...ROLE_IDS],['scout','content','storefront','traffic','analyst']);
 assert.equal(ROLE_INITIAL_MICROS,1_000_000);assert.equal(ROLE_IDS.length*ROLE_INITIAL_MICROS,TOTAL_MICROS);
 assert.equal(ONEMUSLIM_DEVELOPMENT_MICROS,5_000_000);assert.equal(ONEMUSLIM_DEVELOPMENT_TRANSFERABLE,false);
 assert.equal(TOTAL_MICROS+ONEMUSLIM_DEVELOPMENT_MICROS,10_000_000);
});
test('kill switch defaults on and fails closed unless config explicitly disables it',t=>{
 assert.equal(paidBlocked(null),true);
 assert.equal(paidBlocked(undefined),true);
 assert.equal(paidBlocked({}),true);
 assert.equal(paidBlocked({killSwitchEnabled:true}),true);
 assert.equal(paidBlocked({killSwitchEnabled:'false'}),true);
 assert.equal(paidBlocked({killSwitchEnabled:false}),false);
 const dir=mkdtempSync(join(tmpdir(),'revenue-kill-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const missing=join(dir,'missing.json');
 const invalid=join(dir,'invalid.json');
 const disabled=join(dir,'disabled.json');
 writeFileSync(invalid,'{not-json');
 writeFileSync(disabled,JSON.stringify({killSwitchEnabled:false}));
 assert.equal(paidBlocked(missing),true);
 assert.equal(paidBlocked(invalid),true);
 assert.equal(paidBlocked(disabled),false);
 const path=fixture(t);provisionLedger(path);
 assert.equal(reserve(path,'request-00000001',1_000_000,{role:'scout',audit:{source:'reservation-test'}}),false);
 assert.equal(reserve(path,'request-00000001',1_000_000,{...OPEN,killSwitch:{killSwitchEnabled:true}}),false);
 assert.equal(reserveOpen(path,'request-00000001',1_000_000),true);
});
test('missing ledger, invalid cost, and repeated provisioning fail closed',t=>{
 const path=fixture(t);assert.equal(reserveOpen(path,'request-00000001',1),false);provisionLedger(path);assert.throws(()=>provisionLedger(path));for(const n of [0,-1,NaN,1.5,RESERVABLE_MICROS+1])assert.equal(reserveOpen(path,'request-00000001',n),false);
});
test('duplicate request and over-cap denied, full reservation persists across reopen',t=>{
 const path=fixture(t);provisionLedger(path);assert.equal(reserveOpen(path,'request-00000001',4_000_000),true);assert.equal(reserveOpen(path,'request-00000001',1),false);assert.equal(reserveOpen(path,'request-00000002',1_000_001),false);assert.equal(reserveOpen(path,'request-00000002',1_000_000,{role:'content'}),true);assert.equal(reserveOpen(path,'request-00000003',1),false);
 const db=new DatabaseSync(path);try{
  assert.throws(()=>db.exec('DELETE FROM reservations'));
  assert.throws(()=>db.exec('UPDATE reservations SET micros=1'));
  assert.equal(db.prepare('SELECT SUM(micros) AS total FROM reservations').get().total,RESERVABLE_MICROS);
  const rows=db.prepare('SELECT id,role,audit FROM reservations ORDER BY id').all().map(row=>({id:row.id,role:row.role,audit:row.audit}));
  assert.equal(rows[0].role,'scout');assert.match(rows[0].audit,/reservation-test/);
  assert.equal(rows[1].role,'content');
 }finally{db.close()}
});
test('independent processes competing for remaining lifetime budget cannot oversubscribe',async t=>{
 const path=fixture(t);provisionLedger(path);const results=await Promise.all(Array.from({length:12},(_,i)=>worker(path,'concurrent-'+String(i).padStart(8,'0'),1_000_000)));assert.equal(results.filter(Boolean).length,5);assert.equal(reserveOpen(path,'request-00000099',1),false);
});
test('older ledger with stricter cap remains intact; never reset old reservations',t=>{
 const path=fixture(t);const db=new DatabaseSync(path);try{db.exec(`CREATE TABLE reservations(id TEXT PRIMARY KEY, micros INTEGER NOT NULL CHECK(micros BETWEEN 1 AND 4000000), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
 CREATE TRIGGER cap_before_insert BEFORE INSERT ON reservations WHEN NEW.micros+(SELECT COALESCE(SUM(micros),0) FROM reservations)>4000000 BEGIN SELECT RAISE(ABORT,'budget exhausted'); END;
 INSERT INTO reservations(id,micros) VALUES ('legacy-request-001',4000000);`)}finally{db.close()}
 assert.throws(()=>provisionLedger(path));assert.equal(reserveOpen(path,'request-00000001',1),false);
 const verify=new DatabaseSync(path);try{assert.equal(verify.prepare('SELECT SUM(micros) AS total FROM reservations').get().total,4_000_000)}finally{verify.close()}
});
for(const trigger of ['cap_before_insert','no_update','no_delete'])test('reject missing '+trigger,t=>{
 const path=fixture(t);provisionLedger(path);assert.equal(reserveOpen(path,'request-00000001',1_000_000),true);
 const db=new DatabaseSync(path);try{db.exec('DROP TRIGGER '+trigger)}finally{db.close()}
 assert.equal(reserveOpen(path,'request-00000002',1),false);
 const verify=new DatabaseSync(path);try{assert.equal(verify.prepare('SELECT SUM(micros) AS total FROM reservations').get().total,1_000_000)}finally{verify.close()}
});
test('reject a same-named but ineffective cap trigger',t=>{
 const path=fixture(t);provisionLedger(path);const db=new DatabaseSync(path);try{db.exec('DROP TRIGGER cap_before_insert; CREATE TRIGGER cap_before_insert BEFORE INSERT ON reservations BEGIN SELECT 1; END;')}finally{db.close()}
 assert.equal(reserveOpen(path,'request-00000001',1),false);
});
test('recognize a complete legacy ledger without raising its $4 ceiling',t=>{
 const path=fixture(t);const db=new DatabaseSync(path);try{db.exec(`CREATE TABLE reservations(id TEXT PRIMARY KEY, micros INTEGER NOT NULL CHECK(micros BETWEEN 1 AND 4000000), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
 CREATE TRIGGER cap_before_insert BEFORE INSERT ON reservations WHEN NEW.micros+(SELECT COALESCE(SUM(micros),0) FROM reservations)>4000000 BEGIN SELECT RAISE(ABORT,'budget exhausted'); END;
 CREATE TRIGGER no_update BEFORE UPDATE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END;
 CREATE TRIGGER no_delete BEFORE DELETE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END;
 INSERT INTO reservations(id,micros) VALUES ('legacy-request-001',3000000);`)}finally{db.close()}
 assert.equal(reserveOpen(path,'request-00000001',1_000_001),false);assert.equal(reserveOpen(path,'request-00000002',1_000_000),true);assert.equal(reserveOpen(path,'request-00000003',1),false);
});
const completeLegacy=(path,cap,rows)=>{
 const db=new DatabaseSync(path);try{
  db.exec(`CREATE TABLE reservations(id TEXT PRIMARY KEY, micros INTEGER NOT NULL CHECK(micros BETWEEN 1 AND ${cap}), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
 CREATE TRIGGER cap_before_insert BEFORE INSERT ON reservations WHEN NEW.micros+(SELECT COALESCE(SUM(micros),0) FROM reservations)>${cap} BEGIN SELECT RAISE(ABORT,'budget exhausted'); END;
 CREATE TRIGGER no_update BEFORE UPDATE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END;
 CREATE TRIGGER no_delete BEFORE DELETE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END;`);
  const insert=db.prepare('INSERT INTO reservations(id,micros) VALUES (?,?)');
  for(const [id,micros] of rows)insert.run(id,micros);
 }finally{db.close()}
};
const snapshotRows=path=>{
 const db=new DatabaseSync(path);try{return db.prepare('SELECT id,micros FROM reservations ORDER BY id').all().map(row=>({id:row.id,micros:row.micros}))}finally{db.close()}
};
test('legacy $8 ledger enforces min($8,$5) inside the transaction and preserves rows',t=>{
 const path=fixture(t);completeLegacy(path,8_000_000,[['legacy-request-008',3_000_000]]);
 const before=snapshotRows(path);
 assert.throws(()=>provisionLedger(path));
 assert.equal(reserveOpen(path,'request-00000001',2_000_001),false);
 assert.equal(reserveOpen(path,'request-00000002',2_000_000,{role:'traffic'}),true);
 assert.equal(reserveOpen(path,'request-00000003',1),false);
 const after=snapshotRows(path);
 assert.deepEqual(after.filter(row=>row.id==='legacy-request-008'),before);
 assert.equal(after.reduce((sum,row)=>sum+row.micros,0),5_000_000);
 const verify=new DatabaseSync(path);try{
  assert.match(verify.prepare("SELECT sql FROM sqlite_schema WHERE name='reservations'").get().sql,/BETWEEN 1 AND 8000000/);
  assert.equal(verify.prepare('SELECT COUNT(*) AS n FROM reservations').get().n,2);
  const preserved=verify.prepare("SELECT id,micros,role,audit FROM reservations WHERE id='legacy-request-008'").get();
  assert.equal(preserved.micros,3_000_000);assert.equal(preserved.role,null);assert.equal(preserved.audit,null);
  const added=verify.prepare("SELECT role,audit FROM reservations WHERE id='request-00000002'").get();
  assert.equal(added.role,'traffic');assert.match(added.audit,/reservation-test/);
 }finally{verify.close()}
});
test('legacy $8 ledger already above $5 cannot reserve more and is never reset',t=>{
 const path=fixture(t);completeLegacy(path,8_000_000,[['legacy-request-008',6_000_000]]);
 assert.equal(reserveOpen(path,'request-00000001',1),false);
 assert.deepEqual(snapshotRows(path),[{id:'legacy-request-008',micros:6_000_000}]);
});
test('legacy $4 ledger enforces min($4,$5) and preserves existing rows',t=>{
 const path=fixture(t);completeLegacy(path,4_000_000,[['legacy-request-004',2_000_000]]);
 const before=snapshotRows(path);
 assert.equal(reserveOpen(path,'request-00000001',2_000_001),false);
 assert.equal(reserveOpen(path,'request-00000002',2_000_000,{role:'analyst'}),true);
 assert.equal(reserveOpen(path,'request-00000003',1),false);
 const after=snapshotRows(path);
 assert.deepEqual(after.filter(row=>row.id==='legacy-request-004'),before);
 assert.equal(after.reduce((sum,row)=>sum+row.micros,0),4_000_000);
 const verify=new DatabaseSync(path);try{assert.match(verify.prepare("SELECT sql FROM sqlite_schema WHERE name='reservations'").get().sql,/BETWEEN 1 AND 4000000/)}finally{verify.close()}
});
test('reservation rejects unknown roles and personal audit fields',t=>{
 const path=fixture(t);provisionLedger(path);
 assert.equal(reserveOpen(path,'request-00000001',1_000_000,{role:'publisher'}),false);
 assert.equal(reserveOpen(path,'request-00000002',1_000_000,{audit:{source:'reservation-test',userId:'nope'}}),false);
 assert.equal(reserveOpen(path,'request-00000003',1_000_000),true);
});
