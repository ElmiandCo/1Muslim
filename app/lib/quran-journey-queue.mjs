// Persist each event under its own key so tabs do not overwrite a shared array.
// Never read a previous account's queue; never change the original journey ID.
const PREFIX="1muslim:quran-journey-v1:";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid=(v)=>typeof v==="string"&&UUID.test(v);
function assertIds(...ids){if(!ids.every(uuid))throw Error("Invalid journey queue identity")}
function ownerPrefix(ownerId){assertIds(ownerId);return PREFIX+ownerId+":"}
function packetKey(ownerId,journeyId,packetId){assertIds(journeyId,packetId);return ownerPrefix(ownerId)+"event:"+journeyId+":"+packetId}
function restartKey(ownerId,expectedId,requestId){assertIds(expectedId,requestId);return ownerPrefix(ownerId)+"restart:"+expectedId+":"+requestId}
function readJson(storage,key){const raw=storage.getItem(key);if(raw===null)return null;try{return JSON.parse(raw)}catch{throw Error("Saved reading queue could not be decoded. Do not discard it.")}}
function writeImmutable(storage,key,value){
 const old=readJson(storage,key),encoded=JSON.stringify(value);
 if(old!==null&&JSON.stringify(old)!==encoded)throw Error("Reading queue ID collision");
 storage.setItem(key,encoded);
 if(storage.getItem(key)!==encoded)throw Error("Reading queue could not be saved");
 return value;
}
function keysFor(storage,prefix){const keys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(prefix))keys.push(key)}return keys.sort()}
function normalizePacket(packet){
 if(!packet||typeof packet!=="object")throw Error("Invalid reading packet");
 const {ownerId,journeyId,packetId,capturedAt,verses}=packet;
 assertIds(ownerId,journeyId,packetId);
 if(typeof capturedAt!=="string"||!Number.isFinite(Date.parse(capturedAt))||!Array.isArray(verses)||!verses.length||verses.length>200||verses.some(k=>typeof k!=="string"||!/^([1-9]\d{0,2}):([1-9]\d{0,2})$/.test(k)))throw Error("Invalid reading packet");
 return {ownerId,journeyId,packetId,capturedAt,verses:[...new Set(verses)].sort()};
}
function enqueueReading(storage,packet){const p=normalizePacket(packet);return writeImmutable(storage,packetKey(p.ownerId,p.journeyId,p.packetId),p)}
function pendingReadings(storage,ownerId){
 const prefix=ownerPrefix(ownerId)+"event:";
 return keysFor(storage,prefix).map(key=>{const p=normalizePacket(readJson(storage,key));if(p.ownerId!==ownerId||key!==packetKey(p.ownerId,p.journeyId,p.packetId))throw Error("Reading queue identity mismatch");return p}).sort((a,b)=>Date.parse(a.capturedAt)-Date.parse(b.capturedAt)||a.packetId.localeCompare(b.packetId));
}
function acknowledgeReading(storage,ownerId,packet,ack){
 const p=normalizePacket(packet);
 if(p.ownerId!==ownerId||!ack||ack.accepted!==true||ack.journey_id!==p.journeyId)throw Error("Reading acknowledgment does not match original journey");
 const key=packetKey(p.ownerId,p.journeyId,p.packetId),stored=readJson(storage,key);
 if(stored===null)return;
 if(JSON.stringify(normalizePacket(stored))!==JSON.stringify(p))throw Error("Reading queue entry changed");
 storage.removeItem(key);
}
function pendingRestart(storage,ownerId,expectedId,requestId){
 assertIds(ownerId,expectedId,requestId);if(expectedId===requestId)throw Error("Invalid restart request");
 const prefix=ownerPrefix(ownerId)+"restart:"+expectedId+":";
 const pending=keysFor(storage,prefix);
 if(pending.length){const p=readJson(storage,pending[0]);if(!p||p.ownerId!==ownerId||p.expectedId!==expectedId||pending[0]!==restartKey(ownerId,expectedId,p.requestId))throw Error("Restart identity mismatch");return p}
 return writeImmutable(storage,restartKey(ownerId,expectedId,requestId),{ownerId,expectedId,requestId});
}
function acknowledgeRestart(storage,ownerId,request,ack){
 if(!request||request.ownerId!==ownerId||!ack||ack.request_id!==request.requestId)throw Error("Restart acknowledgment mismatch");
 const key=restartKey(ownerId,request.expectedId,request.requestId),stored=readJson(storage,key);
 if(stored===null)return;
 if(JSON.stringify(stored)!==JSON.stringify(request))throw Error("Restart request changed");
 storage.removeItem(key);
}
// Call only after separately confirmed server-side history erasure; never
// on journey restart or sign-out. Remove this account's queue only.
function clearErasedOwnerQueue(storage,ownerId){for(const key of keysFor(storage,ownerPrefix(ownerId)))storage.removeItem(key)}
function listPendingRestarts(storage,ownerId){
 return keysFor(storage,ownerPrefix(ownerId)+"restart:").map(key=>{
  const p=readJson(storage,key);
  if(!p||p.ownerId!==ownerId||key!==restartKey(ownerId,p.expectedId,p.requestId))throw Error("Restart identity mismatch");
  return p;
 });
}
export {enqueueReading,pendingReadings,acknowledgeReading,pendingRestart,acknowledgeRestart,clearErasedOwnerQueue,listPendingRestarts};
