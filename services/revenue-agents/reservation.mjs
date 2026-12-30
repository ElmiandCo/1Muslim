// Offline reference implementation ONLY; never deploy this on ephemeral Vercel storage.
// All money is integer microdollars. No provider credentials, calls or refunds.
import {DatabaseSync} from 'node:sqlite';
import {openSync,closeSync,statSync} from 'node:fs';
import {isAbsolute} from 'node:path';
import {RESERVABLE_MICROS,ROLE_IDS} from './budget-policy.mjs';
import {paidBlocked} from './kill-switch.mjs';
export {TOTAL_MICROS,RESERVABLE_MICROS} from './budget-policy.mjs';
export {paidBlocked} from './kill-switch.mjs';
const validAmount=n=>Number.isSafeInteger(n)&&n>0&&n<=RESERVABLE_MICROS;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{16,100}$/.test(id);
const validRole=role=>ROLE_IDS.includes(role);
const pathCheck=path=>{if(typeof path!=='string'||!isAbsolute(path))throw Error('Absolute persistent ledger path required')};
const configure=db=>db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;');
const LEGACY_CAPS=Object.freeze([8_000_000,4_000_000]);
const auditText=audit=>{
 if(audit==null)return null;
 if(typeof audit!=='object'||Array.isArray(audit))return null;
 const allowed=['source','reason','requestKind'];
 if(Object.keys(audit).some(key=>!allowed.includes(key)))return null;
 if(allowed.some(key=>audit[key]!=null&&(typeof audit[key]!=='string'||audit[key].length>120)))return null;
 const text=JSON.stringify(audit);
 return text.length<=500?text:null;
};
const baseTable=cap=>`CREATE TABLE reservations(id TEXT PRIMARY KEY, micros INTEGER NOT NULL CHECK(micros BETWEEN 1 AND ${cap}), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP`;
const schema=(cap,kind)=>[
 ['table','reservations',kind==='current'
  ?`${baseTable(cap)}, role TEXT NOT NULL, audit TEXT NOT NULL) STRICT`
  :kind==='migrated'
   ?`${baseTable(cap)}, role TEXT, audit TEXT) STRICT`
   :`${baseTable(cap)}) STRICT`],
 ['trigger','cap_before_insert',`CREATE TRIGGER cap_before_insert BEFORE INSERT ON reservations WHEN NEW.micros+(SELECT COALESCE(SUM(micros),0) FROM reservations)>${cap} BEGIN SELECT RAISE(ABORT,'budget exhausted'); END`],
 ['trigger','no_update',"CREATE TRIGGER no_update BEFORE UPDATE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END"],
 ['trigger','no_delete',"CREATE TRIGGER no_delete BEFORE DELETE ON reservations BEGIN SELECT RAISE(ABORT,'immutable reservation'); END"]
];
function recognizedCaps(){
 return [...new Set([RESERVABLE_MICROS,...LEGACY_CAPS])];
}
function matchSchema(rows,cap,kind){
 return rows.length===4&&schema(cap,kind).every(([type,name,sql])=>rows.some(row=>row.type===type&&row.name===name&&row.tbl_name==='reservations'&&row.sql===sql));
}
function inspectLedger(db){
 const rows=db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE substr(name,1,7)<>'sqlite_'").all();
 for(const cap of recognizedCaps()){
  if(matchSchema(rows,cap,'current'))return {cap,kind:'current'};
  if(matchSchema(rows,cap,'migrated'))return {cap,kind:'migrated'};
  if(matchSchema(rows,cap,'legacy'))return {cap,kind:'legacy'};
 }
 return null;
}
function effectiveCap(schemaCap){
 return Math.min(schemaCap,RESERVABLE_MICROS);
}
function migrateLedger(db,info){
 if(info.kind!=='legacy')return info;
 db.exec('ALTER TABLE reservations ADD COLUMN role TEXT; ALTER TABLE reservations ADD COLUMN audit TEXT;');
 const migrated=inspectLedger(db);
 if(!migrated||migrated.kind!=='migrated'||migrated.cap!==info.cap)throw Error('Ledger migration failed');
 return migrated;
}
// Separate, explicit provisioning. Existing ledger cannot be overwritten or reset.
export function provisionLedger(path){
 pathCheck(path);closeSync(openSync(path,'wx',0o600));
 const db=new DatabaseSync(path);try{configure(db);db.exec('BEGIN IMMEDIATE;\n'+schema(RESERVABLE_MICROS,'current').map(([, ,sql])=>sql+';').join('\n')+'\nCOMMIT;')}finally{db.close()}
}
// Fail closed when missing, locked, invalid, duplicated, exhausted, or kill-switched.
// Kill switch is checked before every reservation. A successful commit reserves once
// and stays charged to the allowance even on crash/timeout.
export function reserve(path,id,micros,options={}){
 let db;try{
  if(paidBlocked(options?.killSwitch??options?.configPath??null))return false;
  const role=options?.role;
  const audit=auditText(options?.audit??{source:'reservation'});
  pathCheck(path);if(!validId(id)||!validAmount(micros)||!validRole(role)||audit===null||!statSync(path).isFile())return false;
  db=new DatabaseSync(path);configure(db);db.exec('BEGIN IMMEDIATE');
  const inspected=inspectLedger(db);
  if(inspected===null)throw Error('Unrecognized ledger schema');
  const info=migrateLedger(db,inspected);
  const cap=effectiveCap(info.cap);
  const {total}=db.prepare('SELECT COALESCE(SUM(micros),0) AS total FROM reservations').get();
  if(!Number.isSafeInteger(total)||total<0||total+micros>cap)throw Error('Budget exhausted or invalid ledger');
  db.prepare('INSERT INTO reservations(id,micros,role,audit) VALUES (?,?,?,?)').run(id,micros,role,audit);
  db.exec('COMMIT');return true;
 }catch{try{db?.exec('ROLLBACK')}catch{}return false}finally{db?.close()}
}
