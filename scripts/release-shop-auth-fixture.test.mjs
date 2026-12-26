import assert from 'node:assert/strict';
import test from 'node:test';
import {startShopAuthFixture} from './release-shop-auth-fixture.mjs';

test('fixture only accepts loopback app origins',async()=>{
 for(const appOrigin of ['https://1muslim.live','http://localhost:3210','http://127.0.0.1:3210/shop','http://127.0.0.1']) await assert.rejects(startShopAuthFixture({appOrigin,port:0}));
});
test('server-side member fixture authenticates only its synthetic read token',async()=>{
 const f=await startShopAuthFixture({port:0});
 try{
  const read=(p,h={},method='GET')=>fetch(f.url+p,{headers:h,method});
  const auth={Authorization:`Bearer ${f.token}`};
  assert.equal((await read('/auth/v1/user')).status,401);
  assert.equal((await read('/auth/v1/user',{Authorization:'Bearer wrong'})).status,401);
  assert.equal((await (await read('/auth/v1/user',auth)).json()).id,'11111111-1111-4111-8111-111111111111');
  assert.equal((await (await read('/rest/v1/profiles',auth)).json()).length,1);
  assert.equal((await (await read('/rest/v1/profiles',{...auth,Accept:'application/vnd.pgrst.object+json'})).json()).username,'shop-fixture');
  for(const method of ['POST','PUT','PATCH','DELETE'])assert.equal((await read('/rest/v1/profiles',auth,method)).status,405);
  assert.equal((await read('/rest/v1/private',auth)).status,404);
  const preflight=await read('/auth/v1/user',{},'OPTIONS');assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),'http://127.0.0.1:3210');
  assert.equal(f.cookie.name,'sb-127-auth-token');assert.equal(JSON.parse(Buffer.from(f.cookie.value.slice(7),'base64url')).access_token,f.token);
  assert.equal(f.calls.filter(x=>x.authorized&&x.method==='GET').length,4);
 } finally {await f.close()}
});

test('member auth version header is allowed by explicit read-only CORS preflight',async()=>{
 const f=await startShopAuthFixture({port:0});
 try{
  const headers={Origin:'http://127.0.0.1:3210','Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'apikey,authorization,x-client-info,x-supabase-api-version'};
  const response=await fetch(f.url+'/auth/v1/user',{method:'OPTIONS',headers});
  assert.equal(response.status,204);
  assert.equal(response.headers.get('access-control-allow-origin'),headers.Origin);
  assert.equal(response.headers.get('access-control-allow-credentials'),'true');
  const allowed=response.headers.get('access-control-allow-headers').split(',').map(s=>s.trim().toLowerCase());
  for(const name of headers['Access-Control-Request-Headers'].split(','))assert.ok(allowed.includes(name),`missing CORS header ${name}`);
  assert.ok(!allowed.includes('*'));
  assert.equal(response.headers.get('access-control-allow-methods'),'GET,OPTIONS');
 }finally{await f.close()}
});

test('member profile CORS preflight accepts pinned PostgREST read schema header only on fixture origin',async()=>{
 const f=await startShopAuthFixture({port:0});
 try{
  const path='/rest/v1/profiles';
  const headers={Origin:'http://127.0.0.1:3210','Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'accept-profile,apikey,authorization,x-client-info'};
  const preflight=(overrides={})=>fetch(f.url+path,{method:'OPTIONS',headers:{...headers,...overrides}});
  const response=await preflight();
  assert.equal(response.status,204);
  const allowed=response.headers.get('access-control-allow-headers').split(',').map(s=>s.trim().toLowerCase());
  for(const name of headers['Access-Control-Request-Headers'].split(','))assert.ok(allowed.includes(name),`missing CORS header ${name}`);
  assert.ok(!allowed.includes('*'));
  assert.equal((await preflight({'Access-Control-Request-Headers':'accept-profile,x-fixture-unknown'})).status,403);
  assert.equal((await preflight({Origin:'http://127.0.0.1:9999'})).status,403);
  assert.equal((await preflight({'Access-Control-Request-Method':'PATCH'})).status,403);
  assert.equal((await fetch(f.url+path,{headers:{'Accept-Profile':'public'}})).status,401);
  const read=await fetch(f.url+path,{headers:{'Accept-Profile':'public',Authorization:`Bearer ${f.token}`}});
  assert.equal(read.status,200);
  assert.equal((await read.json()).length,1);
 }finally{await f.close()}
});
