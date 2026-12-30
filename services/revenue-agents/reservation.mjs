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
// Recognize only the exact schema created by this reference, including its
// immutable triggers. Historical $8 and $4 ledgers keep their original schema
// and rows; enforcement uses min(schema cap, current $5 reservable cap).
const LEGACY_CAPS=Object.freeze([8_000_000,4_000_000]);
const schema=cap=>[
 ['table','reservations',`CREATE TABLE reservations(id TEXT PRIMARY KEY, micros INTEGER NOT NULL CHECK(micros BETWEEN 1 AND ${cap}), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP) STRICT`],
 ['trigger','cap_before_insert',`CREATE TRIGGER cap_before_insert BEFORE INSERT ON reservations WHEN NEW.micros+(SELECT COALESCE(SUM(micros),0) FROM reservations)>${cap} BEGIN SELECT RAISE(ABORT,'budget exhausted'); END`],
 ['trigger','no_update',"CREATE TRIGGER no_update BEFORE UPDATE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END"],
 ['trigger','no_delete',"CREATE TRIGGER no_delete BEFORE DELETE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END"]
];
function recognizedCaps(){
 return [...new Set([RESERVABLE_MICROS,...LEGACY_CAPS])];
}
function ledgerCap(db){
 const rows=db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE substr(name,1,7)<>'sqlite_'").all();
 return recognizedCaps().find(cap=>rows.length===4&&schema(cap).every(([type,name,sql])=>rows.some(row=>row.type===type&&row.name===name&&row.tbl_name==='reservations'&&row.sql===sql)))??null;
}
function effectiveCap(schemaCap){
 return Math.min(schemaCap,RESERVABLE_MICROS);
}
// Separate, explicit provisioning. Existing ledger cannot be overwritten or reset.
export function provisionLedger(path){
 pathCheck(path);closeSync(openSync(path,'wx',0o600));
 const db=new DatabaseSync(path);try{configure(db);db.exec('BEGIN IMMEDIATE;\n'+schema(RESERVABLE_MICROS).map(([, ,sql])=>sql+';').join('\n')+'\nCOMMIT;')}finally{db.close()}
}
// Fail closed when missing, locked, invalid, duplicated, or exhausted. A successful
// commit reserves once and stays charged to the allowance even on crash/timeout.
export function reserve(path,id,micros){
 let db;try{
  pathCheck(path);if(!validId(id)||!validAmount(micros)||!statSync(path).isFile())return false;
  db=new DatabaseSync(path);configure(db);db.exec('BEGIN IMMEDIATE');
  const schemaCap=ledgerCap(db);
  if(schemaCap===null)throw Error('Unrecognized ledger schema');
  const cap=effectiveCap(schemaCap);
  const {total}=db.prepare('SELECT COALESCE(SUM(micros),0) AS total FROM reservations').get();
  if(!Number.isSafeInteger(total)||total<0||total+micros>cap)throw Error('Budget exhausted or invalid ledger');
  db.prepare('INSERT INTO reservations(id,micros) VALUES (?,?)').run(id,micros);
  db.exec('COMMIT');return true;
 }catch{try{db?.exec('ROLLBACK')}catch{}return false}finally{db?.close()}
}
