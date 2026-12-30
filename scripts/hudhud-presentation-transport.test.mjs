import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {hudHudPresentationTransport} from '../lib/server/hudhud-presentation-transport.mjs';
const owner=randomUUID(),other=randomUUID(),job=randomUUID(),path=owner+'/'+randomUUID()+'.mp4',bucket='hudhud-private-collections';
const config={verifiedOwnerId:owner,serviceRoleKey:'fixture-only'};
test('fixed origin, explicit local fixture only, no untrusted project or credential URL',()=>{
 for(const supabaseUrl of ['http://example.com','https://example.com','https://abcdefghijklmnopqrst.supabase.co.evil.test','https://user@abcdefghijklmnopqrst.supabase.co','https://abcdefghijklmnopqrst.supabase.co/path','http://127.0.0.1:12345']){
  assert.throws(()=>hudHudPresentationTransport({...config,supabaseUrl}));
 }
 assert.doesNotThrow(()=>hudHudPresentationTransport({...config,supabaseUrl:'https://abcdefghijklmnopqrst.supabase.co'}));
});
test('actual local HTTP: scope, bounded responses, redirect rejection, abort and create-only upload',async()=>{
 const seen=[];let mode='normal';
 const server=createServer(async(req,res)=>{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  seen.push({url:req.url,method:req.method,auth:req.headers.authorization,upsert:req.headers['x-upsert'],bytes:Buffer.concat(chunks)});
  if(mode==='redirect'){res.writeHead(302,{Location:'/redirect-target'});res.end();return;}
  if(mode==='oversized'){res.writeHead(200,{'Content-Length':String(64*1024*1024)});res.end();return;}
  if(mode==='stream'){res.writeHead(200,{'Content-Type':'application/json'});res.write(' '.repeat(128*1024));res.end('null');return;}
  if(req.method==='POST'&&req.url.startsWith('/storage/v1/object/')){res.end(JSON.stringify({Key:bucket+'/'+path}));return;}
  if(req.url.startsWith('/storage/v1/object/authenticated/')){res.end(Buffer.alloc(20,7));return;}
  res.end(JSON.stringify({id:bucket,public:false}));
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const supabaseUrl='http://127.0.0.1:'+server.address().port;
 try{
  const t=hudHudPresentationTransport({...config,supabaseUrl,allowLocal:true});
  assert.deepEqual(await t.db.rpc('arbitrary_rpc',{p_owner:owner,p_job:job}),{error:true});
  assert.deepEqual(await t.db.rpc('hudhud_presentation_read',{p_owner:other,p_job:job}),{error:true});
  assert.deepEqual(await t.storage.getBucket('public'),{error:true});
  assert.deepEqual(await t.storage.from(bucket).download(other+'/'+randomUUID()+'.mp4'),{error:true});
  assert.deepEqual(await t.storage.from(bucket).download(owner+'/../'+randomUUID()+'.mp4'),{error:true});
  assert.deepEqual(await t.storage.from('public').download(path),{error:true});
  assert.deepEqual(await t.storage.from(bucket).upload(path,Buffer.alloc(20),{contentType:'video/mp4',upsert:true}),{error:true});
  const c=new AbortController();c.abort();
  const stopped=hudHudPresentationTransport({...config,supabaseUrl,allowLocal:true,signal:c.signal});
  assert.deepEqual(await stopped.storage.getBucket(bucket),{error:true});assert.equal(seen.length,0);
  assert.equal((await t.storage.getBucket(bucket)).data.public,false);
  assert.equal((await t.db.rpc('hudhud_presentation_read',{p_owner:owner,p_job:job})).data.id,bucket);
  const bytes=Buffer.alloc(20,7);
  assert.deepEqual(await t.storage.from(bucket).upload(path,bytes,{contentType:'video/mp4',upsert:false}),{data:{path}});
  assert.equal(seen.at(-1).upsert,'false');assert.deepEqual(seen.at(-1).bytes,bytes);
  assert.deepEqual(Buffer.from(await (await t.storage.from(bucket).download(path)).data.arrayBuffer()),bytes);
  mode='redirect';assert.deepEqual(await t.storage.getBucket(bucket),{error:true});
  assert.ok(!seen.some(x=>x.url==='/redirect-target'));
  mode='oversized';assert.deepEqual(await t.storage.from(bucket).download(path),{error:true});
  mode='stream';assert.deepEqual(await t.db.rpc('hudhud_presentation_read',{p_owner:owner,p_job:job}),{error:true});
  assert.ok(seen.every(x=>x.auth==='Bearer fixture-only'));
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
