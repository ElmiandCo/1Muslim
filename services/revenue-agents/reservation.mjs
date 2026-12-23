// Offline reference implementation ONLY; never deploy this on ephemeral Vercel storage.
// All money is integer microdollars. No provider credentials, calls or refunds.
import {DatabaseSync} from 'node:sqlite';
import {openSync,closeSync,statSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {RESERVABLE_MICROS} from './budget-policy.mjs';
export {TOTAL_MICROS,RESERVABLE_MICROS} from './budget-policy.mjs';
const validAmount=n=>Number.isSafeInteger(n)&&n>0&&n<=RESERVABLE_MICROS;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{16,100}$/.test(id);
const pathCheck=path=>{if(typeof path!=='string'||!isAbsolute(path))throw Error('Absolute persistent ledger path required')};
const configure=db=>db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;');
// Separate, explicit provisioning. Existing ledger cannot be overwritten or reset.
export function provisionLedger(path){
 pathCheck(path);closeSync(openSync(path,'wx',0o600));
 const db=new DatabaseSync(path);try{configure(db);db.exec(`BEGIN IMMEDIATE;
 CREATE TABLE reservations(id TEXT PRIMARY KEY, micros INTEGER NOT NULL CHECK(micros BETWEEN 1 AND ${RESERVABLE_MICROS}), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT;
 CREATE TRIGGER cap_before_insert BEFORE INSERT ON reservations WHEN NEW.micros+(SELECT COALESCE(SUM(micros),0) FROM reservations)>${RESERVABLE_MICROS} BEGIN SELECT RAISE(ABORT,'budget exhausted'); END;
 CREATE TRIGGER no_update BEFORE UPDATE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END;
 CREATE TRIGGER no_delete BEFORE DELETE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END;
 COMMIT;`)}finally{db.close()}
}
// Fail closed when missing, locked, invalid, duplicated, or exhausted. A successful
// commit reserves once and stays charged to the allowance even on crash/timeout.
export function reserve(path,id,micros){
 let db;try{
  pathCheck(path);if(!validId(id)||!validAmount(micros)||!statSync(path).isFile())return false;
  db=new DatabaseSync(path);configure(db);db.exec('BEGIN IMMEDIATE');
  db.prepare('INSERT INTO reservations(id,micros) VALUES (?,?)').run(id,micros);
  db.exec('COMMIT');return true;
 }catch{try{db?.exec('ROLLBACK')}catch{}return false}finally{db?.close()}
}
