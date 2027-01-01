import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {savePrivateCloudUpload} from "../lib/server/private-cloud-upload.mjs";
import {privateMediaName,privateObjectPath,PRIVATE_UPLOAD_MAX_BYTES} from "../app/lib/private-collection-media.mjs";
const owner="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",id="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",bytes=new TextEncoder().encode("Private note\n");
const input={owner,bytes,mediaType:"text/plain",filename:"note.txt"};
function fixture(overrides={}){
 let pending=false,aborted=false,stored=null,row=null;const calls=[];
 const deps={newId:()=>id,digest:b=>createHash("sha256").update(b).digest("hex"),verifyImage:async()=>true,decodeText:b=>new TextDecoder("utf-8",{fatal:true}).decode(b),bucketReady:async()=>true,
 reserve:async()=>{calls.push("reserve");pending=true;return true},findReservation:async()=>null,put:async(_,b)=>{calls.push("put");stored=b;return true},read:async()=>stored,
 finish:async b=>{calls.push("finish");row={id:b.id,owner_id:b.owner,object_path:b.path,media_type:b.mediaType,byte_count:b.bytes,content_sha256:b.sha,display_name:b.displayName,deleted_at:null,created_at:"2026-12-22T21:00:00Z"};pending=false;return true},
 findPublished:async()=>row,abort:async()=>{calls.push("abort");if(!pending||row)return false;aborted=true;return true},
 remove:async()=>{assert.equal(aborted,true);calls.push("remove")},forget:async()=>{calls.push("forget");return true},...overrides};
 return {deps,calls};
}
test("confirmed real bytes and committed metadata",async()=>{const f=fixture(),r=await savePrivateCloudUpload(input,f.deps);assert.equal(r.kind,"saved");assert.equal(r.item.displayName,"note.txt");assert.deepEqual(f.calls,["reserve","put","finish"])});
test("invalid files fail before storage",async()=>{const f=fixture();for(const bad of [{...input,mediaType:"text/html"},{...input,bytes:new Uint8Array([0,1])},{...input,bytes:new Uint8Array(PRIVATE_UPLOAD_MAX_BYTES+1)},{...input,mediaType:"image/png"}])assert.equal((await savePrivateCloudUpload(bad,f.deps)).kind,"invalid");assert.deepEqual(f.calls,[])});
test("quota or missing private bucket never uploads",async()=>{let f=fixture({bucketReady:async()=>false});assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"unavailable");assert.deepEqual(f.calls,[]);f=fixture({reserve:async()=>false});assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"limit");assert.deepEqual(f.calls,[])});
test("failed readback aborts unpublished reservation before cleanup",async()=>{const f=fixture({read:async()=>new Uint8Array([3])});assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"unavailable");assert.deepEqual(f.calls,["reserve","put","abort","remove","forget"])});
test("uncertain or unexpected published row never deleted",async()=>{for(const findPublished of [async()=>{throw Error("network")},async()=>({id:"unexpected"})]){const f=fixture({findPublished});assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"unavailable");assert.equal(f.calls.includes("remove"),false)}});
test("canonical paths and safe names",()=>{assert.equal(privateObjectPath(owner,id,"text/plain"),owner+"/"+id+".txt");assert.equal(privateObjectPath("other",id,"image/png"),null);assert.equal(privateMediaName("../private\\file.html","image/png"),"_private_file.png");assert.equal(privateMediaName("take.webm","audio/webm;codecs=opus"),"take.webm")});

function reservationRow(b){return {id:b.id,owner_id:b.owner,media_type:b.mediaType,byte_count:b.bytes,content_sha256:b.sha,display_name:b.displayName,aborted_at:null,attempt_id:b.attempt}}
test("lost reserve reply recovers only the exact committed binding",async()=>{
 let binding;
 const f=fixture({reserve:async b=>{binding=b;throw Error("lost reply")},findReservation:async()=>reservationRow(binding)});
 assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"saved");
 assert.deepEqual(f.calls,["put","finish"]);
});
test("uncertain, wrong-owner, altered or aborted reservation never touches storage",async()=>{
 for(const row of [()=>null,()=>{throw Error("lookup unavailable")},b=>({...reservationRow(b),owner_id:id}),b=>({...reservationRow(b),id:owner}),b=>({...reservationRow(b),media_type:"image/png"}),b=>({...reservationRow(b),byte_count:b.bytes+1}),b=>({...reservationRow(b),content_sha256:"b".repeat(64)}),b=>({...reservationRow(b),display_name:"other.txt"}),b=>({...reservationRow(b),aborted_at:"2026-12-23T00:00:00Z"})]){
  let binding;const f=fixture({reserve:async b=>{binding=b;throw Error("lost reply")},findReservation:async()=>row(binding)});
  assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"unavailable");assert.deepEqual(f.calls,[]);
 }
});
test("known reserve refusal never becomes a recovered upload",async()=>{
 let reads=0;const f=fixture({reserve:async()=>false,findReservation:async()=>{reads++;return null}});
 assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"limit");assert.equal(reads,0);assert.deepEqual(f.calls,[]);
});

test("unconfirmed Storage POST retains an aborted reservation for late-write reconciliation",async()=>{
 for(const put of [async()=>false,async()=>{throw Error("lost Storage response")}]) {
  const f=fixture({put});
  assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"unavailable");
  assert.deepEqual(f.calls,["reserve","abort"]);
 }
});

test("same explicit operation recovers committed receipt after lost confirmation without duplicate upload",async()=>{
 const f=fixture(),op={...input,operationId:id};let reads=0;
 const real=f.deps.findPublished;f.deps.findPublished=async b=>{if(++reads===2)throw Error("lost confirmation");return real(b)};
 assert.equal((await savePrivateCloudUpload(op,f.deps)).kind,"unavailable");
 const result=await savePrivateCloudUpload(op,f.deps);assert.equal(result.kind,"saved");assert.equal(result.item.id,id);
 assert.deepEqual(f.calls,["reserve","put","finish"]);
 assert.equal((await savePrivateCloudUpload({...op,filename:"different.txt"},f.deps)).kind,"unavailable");
 assert.deepEqual(f.calls,["reserve","put","finish"]);
});
test("same operation cannot adopt a reservation made by a different transport attempt",async()=>{
 let binding;const other="cccccccc-cccc-cccc-cccc-cccccccccccc";
 const f=fixture({reserve:async b=>{binding=b;throw Error("lost reply")},findReservation:async()=>({...reservationRow(binding),attempt_id:other})});
 assert.equal((await savePrivateCloudUpload({...input,operationId:id},f.deps)).kind,"unavailable");assert.deepEqual(f.calls,[]);
});
test("explicit operation racing a prior publisher rechecks committed receipt without writing",async()=>{
 const f=fixture();const op={...input,operationId:id};
 assert.equal((await savePrivateCloudUpload(op,f.deps)).kind,"saved");
 let reads=0;const real=f.deps.findPublished;f.deps.findPublished=async b=>++reads===1?null:real(b);
 f.deps.reserve=async()=>false;
 assert.equal((await savePrivateCloudUpload(op,f.deps)).kind,"saved");
 assert.deepEqual(f.calls,["reserve","put","finish"]);
});
test("cleanup failure retains the reservation rather than forgetting an unremoved object",async()=>{
 const f=fixture({read:async()=>new Uint8Array([3]),remove:async()=>{throw Error("cleanup failed")}});
 assert.equal((await savePrivateCloudUpload(input,f.deps)).kind,"unavailable");assert.deepEqual(f.calls,["reserve","put","abort"]);
});

test("cloud upload backgrounding retains only the attempted owner-bound operation and restores it after verification",async()=>{
 const source=readFileSync(new URL("../app/drive/cloud/CloudFilesWorkspace.tsx",import.meta.url),"utf8");
 const start=source.indexOf(" useEffect(()=>{"),end=source.indexOf(" },[ownerId]);",start);
 assert.ok(start>=0&&end>start);
 const effect=source.slice(start+" useEffect(()=>{".length,end)
  .replace("verification:AbortController|null","verification").replace("authTimer:number|undefined","authTimer");
 const ref=current=>({current});
 const ownerId="owner-a",file={name:"fixture.txt"},pending={ownerId,operationId:"operation-a",file};
 let user={id:ownerId,is_anonymous:false},error=null,throwAuth=false,snapshotStatus=200,authCallback,fetchCount=0,unsubscribed=false;
 const windowEvents=new Map(),documentEvents=new Map();
 const window={addEventListener:(k,f)=>windowEvents.set(k,f),removeEventListener:k=>windowEvents.delete(k),clearTimeout(){},setTimeout:f=>{f();return 1}};
 const document={hidden:false,addEventListener:(k,f)=>documentEvents.set(k,f),removeEventListener:k=>documentEvents.delete(k)};
 const db={auth:{getUser:async()=>{if(throwAuth)throw Error("auth transport failed");return {data:{user},error}},onAuthStateChange:f=>{authCallback=f;return {data:{subscription:{unsubscribe:()=>{unsubscribed=true}}}}}}};
 const states={file,authorized:true,ready:true,busy:true,notice:""};
 const active=ref(true),epoch=ref(0),request=ref(new AbortController()),verifyRef=ref(()=>{}),operation=ref(pending.operationId),pendingSelection=ref(pending);
 const revokeRef=ref(()=>{});
 const oldRequest=request.current;
 const env={ownerId,active,epoch,request,verifyRef,revokeRef,operation,pendingSelection,window,document,AbortController,createClient:()=>db,
  fetch:async()=>{fetchCount++;return {ok:snapshotStatus===200,status:snapshotStatus,json:async()=>({snapshot:{}})}},parseDriveSnapshot:()=>true,
  ...Object.fromEntries(["file","authorized","ready","busy","notice"].map(k=>["set"+k[0].toUpperCase()+k.slice(1),v=>{states[k]=v}]))};
 const cleanup=Function(...Object.keys(env),effect)(...Object.values(env));
 const settle=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
 await settle();
 document.hidden=true;documentEvents.get("visibilitychange")();
 assert.equal(oldRequest.signal.aborted,true);assert.equal(states.file,null);assert.equal(states.authorized,false);assert.equal(states.ready,false);
 assert.equal(operation.current,null);assert.equal(pendingSelection.current,pending);
 document.hidden=false;error=Error("temporary auth error");documentEvents.get("visibilitychange")();await settle();
 assert.equal(states.file,null);assert.equal(pendingSelection.current,pending);assert.equal(states.authorized,false);
 error=null;verifyRef.current();await settle();
 assert.equal(operation.current,pending.operationId);assert.equal(states.file,file);assert.equal(states.authorized,true);assert.equal(states.ready,true);
 assert.match(states.notice,/Retry the same selection/);assert.equal(fetchCount,2);
 // A verification rejection while already visible must also revoke mounted private access.
 throwAuth=true;verifyRef.current();await settle();
 assert.equal(states.authorized,false);assert.equal(active.current,false);assert.equal(states.file,null);assert.equal(operation.current,null);assert.equal(pendingSelection.current,pending);
 throwAuth=false;verifyRef.current();await settle();assert.equal(states.authorized,true);assert.equal(states.file,file);
 for(const status of [401,403]){snapshotStatus=status;verifyRef.current();await settle();assert.equal(states.authorized,false);assert.equal(active.current,false);assert.equal(states.file,null);assert.equal(pendingSelection.current,pending);snapshotStatus=200;verifyRef.current();await settle();assert.equal(states.authorized,true);assert.equal(states.file,file);}
 assert.equal(fetchCount,7);
 document.hidden=true;documentEvents.get("visibilitychange")();
 authCallback("SIGNED_OUT",null);assert.equal(pendingSelection.current,null);assert.equal(operation.current,null);
 document.hidden=false;user={id:"owner-b"};documentEvents.get("visibilitychange")();await settle();
 assert.equal(states.file,null);assert.equal(states.authorized,false);assert.equal(operation.current,null);assert.equal(fetchCount,7);
 cleanup();assert.equal(unsubscribed,true);assert.equal(windowEvents.size,0);assert.equal(documentEvents.size,0);
 assert.match(source,/pendingSelection\.current=\{ownerId,operationId,file:selected\}/);
 assert.match(source,/pendingSelection\.current=null;operation\.current=null;setFile\(null\);setRevision/);
 assert.match(source,/if\(!selected\|\|!active\.current\|\|!ready\|\|request\.current\|\|pendingSelection\.current\)return/);
});

test("upload authorization failure revokes private render before allowing retry",async()=>{
 const source=readFileSync(new URL("../app/drive/cloud/CloudFilesWorkspace.tsx",import.meta.url),"utf8");
 const start=source.indexOf(" const save=async()=>{"),end=source.indexOf("\n return <main",start);
 assert.ok(start>=0&&end>start);
 const body=source.slice(start,end)+"\nreturn save;";
 for(const scenario of ["auth-error","auth-throw","wrong-owner","anonymous","no-user","401","403","network","ok","stale"]){
  const ownerId="owner-a",file={name:"fixture.txt",type:"text/plain"},busy=false;
  const ref=current=>({current});
  const request=ref(null),pendingSelection=ref(null),operation=ref("operation-a"),epoch=ref(0),active=ref(true);
  let calls=0,revoked=[],notice="",chosen=file,revision=0;
  const revokeRef=ref(preserve=>{revoked.push(preserve);active.current=false;epoch.current++;request.current?.abort();request.current=null;operation.current=null;chosen=null;if(!preserve)pendingSelection.current=null});
  const env={ownerId,file,busy,ready:true,request,pendingSelection,operation,epoch,active,revokeRef,AbortController,privateMediaType:x=>x,
   setBusy(){},setNotice:v=>{notice=v},setFile:v=>{chosen=v},setRevision:f=>{revision=f(revision)},
   createClient:()=>({auth:{getUser:async()=>{
    if(scenario==="auth-throw")throw Error("auth transport");
    if(scenario==="stale"){epoch.current++;active.current=false;request.current.abort()}
    return {data:{user:scenario==="no-user"?null:{id:scenario==="wrong-owner"?"owner-b":ownerId,is_anonymous:scenario==="anonymous"}},error:scenario==="auth-error"?Error("auth"):null}
   }}}),fetch:async()=>{calls++;if(scenario==="network")throw Error("network");const status=Number(scenario)||200;return {status,ok:status===200,json:async()=>{if(status!==200)throw Error("non-JSON denial");return {ok:true,item:{id:"operation-a"}}}}}};
  await Function(...Object.keys(env),body)(...Object.values(env))();
  if(["auth-error","auth-throw","401","403"].includes(scenario)){assert.deepEqual(revoked,[true]);assert.equal(active.current,false);assert.equal(pendingSelection.current?.ownerId,ownerId);assert.equal(chosen,null)}
  else if(["wrong-owner","anonymous","no-user"].includes(scenario)){assert.deepEqual(revoked,[false]);assert.equal(active.current,false);assert.equal(pendingSelection.current,null);assert.equal(chosen,null)}
  else {assert.deepEqual(revoked,[]);if(scenario==="ok"){assert.equal(revision,1);assert.equal(pendingSelection.current,null)}if(scenario==="network"){assert.equal(pendingSelection.current?.operationId,"operation-a");assert.match(notice,/Save not confirmed/)}}
  assert.equal(calls,["401","403","network","ok"].includes(scenario)?1:0);
 }
 assert.match(source,/revokeRef\.current=\(preserve\)=>\{ticket\+\+;clear\(preserve\)/);
});
