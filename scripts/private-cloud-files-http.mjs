// Disposable Auth, Storage and REST only. Never use hosted credentials.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {randomUUID,createHash} from "node:crypto";
import {savePrivateCloudUpload} from "../lib/server/private-cloud-upload.mjs";
import {issuePrivateMediaLink} from "../lib/server/hudhud-private-media-sign.mjs";
const cfg=JSON.parse(readFileSync(process.argv[2],"utf8")),api=cfg.API_URL,anon=cfg.ANON_KEY,service=cfg.SERVICE_ROLE_KEY;
assert.match(api,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);assert.ok(anon&&service);
const bucket="hudhud-private-collections",table="/rest/v1/hudhud_private_collection_items",ledger="/rest/v1/hudhud_private_collection_uploads";
async function req(path,token,method="GET",body,extra={}){
 const headers={apikey:token===service?service:anon,Authorization:"Bearer "+token,...extra};
 if(body!==undefined&&!Buffer.isBuffer(body)){headers["Content-Type"]="application/json";body=JSON.stringify(body)}
 const res=await fetch(api+path,{method,headers,body,redirect:"error",signal:AbortSignal.timeout(20000)});const raw=await res.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 return {ok:res.ok,status:res.status,data};
}
function pass(r,label){assert.ok(r.ok,label+" "+r.status);return r.data}
function deny(r,label){assert.ok(!r.ok&&r.status>=400&&r.status<500,label+" "+r.status)}
async function user(label){
 const email=label+"@example.test",password=randomUUID()+"Aa1!";
 const created=pass(await req("/auth/v1/admin/users",service,"POST",{email,password,email_confirm:true}),"create");
 const signed=pass(await req("/auth/v1/token?grant_type=password",anon,"POST",{email,password}),"sign in");assert.equal(created.id,signed.user.id);
 return {id:created.id,token:signed.access_token};
}
const a=await user("drive-a"),b=await user("drive-b"),body=Buffer.from("Private test note\n");
const rpc=(name,args,token=service)=>req("/rest/v1/rpc/"+name,token,"POST",args);
function deps(){
 return {
  newId:randomUUID,digest:bytes=>createHash("sha256").update(bytes).digest("hex"),decodeText:bytes=>new TextDecoder("utf-8",{fatal:true}).decode(bytes),verifyImage:async()=>false,
  bucketReady:async()=>true,
  reserve:async x=>pass(await rpc("hudhud_private_upload_reserve",{p_owner:x.owner,p_id:x.id,p_attempt:x.attempt,p_type:x.mediaType,p_bytes:x.bytes,p_sha:x.sha,p_name:x.displayName}),"reserve")===true,
  findReservation:async x=>pass(await req(ledger+"?id=eq."+x.id+"&owner_id=eq."+x.owner,service),"reservation lookup")[0]??null,
  put:async(path,bytes,type)=>(await req("/storage/v1/object/"+bucket+"/"+path,service,"POST",Buffer.from(bytes),{"Content-Type":type,"x-upsert":"false"})).ok,
  read:async path=>{const res=await fetch(api+"/storage/v1/object/authenticated/"+bucket+"/"+path,{headers:{apikey:service,Authorization:"Bearer "+service}});assert.ok(res.ok);return new Uint8Array(await res.arrayBuffer())},
  finish:async x=>pass(await rpc("hudhud_private_upload_finish",{p_owner:x.owner,p_id:x.id,p_attempt:x.attempt}),"finish")===true,
  findPublished:async x=>pass(await req(table+"?id=eq."+x.id+"&owner_id=eq."+x.owner,service),"lookup")[0]??null,
  abort:async x=>pass(await rpc("hudhud_private_upload_abort",{p_owner:x.owner,p_id:x.id,p_attempt:x.attempt}),"abort")===true,
  remove:async path=>{pass(await req("/storage/v1/object/"+bucket,service,"DELETE",{prefixes:[path]}),"remove")},
  forget:async x=>pass(await rpc("hudhud_private_upload_forget",{p_owner:x.owner,p_id:x.id,p_attempt:x.attempt}),"forget")===true
 };
}
const firstDeps=deps();let firstBinding;const firstReserve=firstDeps.reserve;firstDeps.reserve=async x=>{firstBinding=x;return firstReserve(x)};
const result=await savePrivateCloudUpload({owner:a.id,bytes:body,mediaType:"text/plain",filename:"My note.txt"},firstDeps);
assert.equal(result.kind,"saved");const item=result.item,path=a.id+"/"+item.id+".txt";
assert.equal(item.displayName,"My note.txt");
assert.deepEqual(pass(await req(table+"?select=id",a.token),"own rows"),[{id:item.id}]);
assert.deepEqual(pass(await req(table+"?select=id",b.token),"other rows"),[]);
const snap=pass(await rpc("one_muslim_drive_snapshot",{p_folder:null,p_offset:0},a.token),"owner snapshot");
assert.equal(snap.items[0].displayName,"My note.txt");assert.equal(snap.items[0].id,item.id);
assert.equal(pass(await rpc("one_muslim_drive_snapshot",{p_folder:null,p_offset:0},b.token),"other snapshot").totalItems,0);
for(const token of [a.token,b.token,anon]){
 deny(await rpc("hudhud_private_upload_reserve",{p_owner:a.id,p_id:randomUUID(),p_attempt:randomUUID(),p_type:"text/plain",p_bytes:1,p_sha:"a".repeat(64),p_name:"x.txt"},token),"client reserve");
 deny(await req("/storage/v1/object/sign/"+bucket+"/"+path,token,"POST",{expiresIn:3600}),"direct sign");
 deny(await req("/storage/v1/object/authenticated/"+bucket+"/"+path,token),"direct read");
 deny(await req("/storage/v1/object/"+bucket+"/"+a.id+"/"+randomUUID()+".txt",token,"POST",body,{"Content-Type":"text/plain"}),"direct write");
}
const signDeps={verifyUser:async token=>{const x=await req("/auth/v1/user",token);return x.ok?x.data:null},
 findActiveItem:async(owner,id)=>pass(await req(table+"?owner_id=eq."+owner+"&id=eq."+id+"&deleted_at=is.null",service),"active")[0]??null,
 signObject:async(_,p,ttl)=>{assert.equal(ttl,60);const signed=pass(await req("/storage/v1/object/sign/"+bucket+"/"+p,service,"POST",{expiresIn:ttl}),"sign");return signed.signedURL??signed.signedUrl}};
assert.equal(await issuePrivateMediaLink({accessToken:b.token,itemId:item.id},signDeps),null);
assert.equal(await issuePrivateMediaLink({accessToken:anon,itemId:item.id},signDeps),null);
const link=await issuePrivateMediaLink({accessToken:a.token,itemId:item.id},signDeps);assert.equal(link.expiresIn,60);
const signedUrl=new URL(link.signedUrl.startsWith("/object/")?"/storage/v1"+link.signedUrl:link.signedUrl,api);assert.equal(signedUrl.origin,api);
const download=await fetch(signedUrl,{redirect:"error"});assert.ok(download.ok);assert.deepEqual(Buffer.from(await download.arrayBuffer()),body);
assert.equal(pass(await rpc("hudhud_private_upload_abort",{p_owner:a.id,p_id:item.id,p_attempt:firstBinding.attempt}),"published abort"),false);
const fail=await savePrivateCloudUpload({owner:a.id,bytes:body,mediaType:"text/plain",filename:"fail.txt"},{...deps(),read:async()=>new Uint8Array([0])});
assert.equal(fail.kind,"unavailable");
assert.deepEqual(pass(await req(ledger+"?select=id",service),"clean reservation"),[]);
assert.equal(pass(await req(table+"?select=id",a.token),"published unaffected").length,1);
// Simulate transport failure AFTER the real disposable reservation committed.
const recovery=deps(),realReserve=recovery.reserve;
recovery.reserve=async x=>{assert.equal(await realReserve(x),true);throw Error("simulated lost reserve reply")};
const recovered=await savePrivateCloudUpload({owner:a.id,bytes:body,mediaType:"text/plain",filename:"recovered.txt"},recovery);
assert.equal(recovered.kind,"saved");
assert.deepEqual(pass(await req(ledger+"?select=id",service),"no orphan reservation"),[]);
assert.equal(pass(await req(table+"?select=id",a.token),"recovered row").length,2);
assert.deepEqual(pass(await req(table+"?select=id",b.token),"other rows after recovery"),[]);
console.log("Private cloud disposable Auth, Storage, owner snapshot, guarded cleanup, lost reserve reply and 60-second signer acceptance passed.");

const op={owner:a.id,operationId:randomUUID(),bytes:body,mediaType:"text/plain",filename:"Retry note.txt"};
const uncertain=deps(),published=uncertain.findPublished;let reads=0;
uncertain.findPublished=async x=>{if(++reads===2)throw Error("simulated lost published confirmation");return published(x)};
assert.equal((await savePrivateCloudUpload(op,uncertain)).kind,"unavailable");
const retry=await savePrivateCloudUpload(op,deps());assert.equal(retry.kind,"saved");assert.equal(retry.item.id,op.operationId);
assert.equal((await savePrivateCloudUpload({...op,filename:"different.txt"},deps())).kind,"unavailable");
assert.equal(pass(await req(table+"?select=id",a.token),"one replay row").length,3);
assert.deepEqual(pass(await req(table+"?select=id",b.token),"other rows after replay"),[]);
console.log("Disposable same-operation receipt recovery passed.");
