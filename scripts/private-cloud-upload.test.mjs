import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {savePrivateCloudUpload} from "../lib/server/private-cloud-upload.mjs";
import {privateMediaName,privateObjectPath,PRIVATE_UPLOAD_MAX_BYTES} from "../app/lib/private-collection-media.mjs";
const owner="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",id="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",bytes=new TextEncoder().encode("Private note\n");
const input={owner,bytes,mediaType:"text/plain",filename:"note.txt"};
function fixture(overrides={}){
 let pending=false,aborted=false,stored=null,row=null;const calls=[];
 const deps={newId:()=>id,digest:b=>createHash("sha256").update(b).digest("hex"),verifyImage:async()=>true,decodeText:b=>new TextDecoder("utf-8",{fatal:true}).decode(b),bucketReady:async()=>true,
 reserve:async()=>{calls.push("reserve");pending=true;return true},put:async(_,b)=>{calls.push("put");stored=b;return true},read:async()=>stored,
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
