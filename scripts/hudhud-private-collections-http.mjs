// Adapted from #2199's successful disposable local HTTP test.
// Never targets a hosted project or uses production credentials.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const cfg=JSON.parse(readFileSync(process.argv[2],'utf8'));
const api=cfg.API_URL;
assert.match(api,/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const anon=cfg.ANON_KEY, service=cfg.SERVICE_ROLE_KEY;
assert.ok(anon&&service);
async function req(path,token,method='GET',body,extra={}){
 const headers={apikey:token===service?service:anon,Authorization:'Bearer '+token,...extra};
 if(body!==undefined&&!Buffer.isBuffer(body)){headers['Content-Type']='application/json';body=JSON.stringify(body);}
 const response=await fetch(api+path,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(20000)});
 const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 return {ok:response.ok,status:response.status,data};
}
function pass(r,label){assert.ok(r.ok,label+' HTTP '+r.status);return r.data;}
function denied(r,label){assert.ok(!r.ok&&r.status>=400&&r.status<500,label+' expected client denial, HTTP '+r.status);}
async function user(label){
 const email=label+'@example.test',password=randomUUID()+'Aa1!';
 const created=pass(await req('/auth/v1/admin/users',service,'POST',{email,password,email_confirm:true}),'create local user');
 const signed=pass(await req('/auth/v1/token?grant_type=password',anon,'POST',{email,password}),'sign in local user');
 assert.equal(signed.user.id,created.id);
 return {id:created.id,token:signed.access_token};
}
const a=await user('collection-a'), b=await user('collection-b');
const bucket='hudhud-private-collections', table='/rest/v1/hudhud_private_collection_items';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN9sAAAAASUVORK5CYII=','base64');
const key=u=>{const id=randomUUID();return {id,owner_id:u.id,media_type:'image/png',object_path:u.id+'/'+id+'.png',byte_count:png.length};};
const upload=(token,row)=>req('/storage/v1/object/'+bucket+'/'+row.object_path,token,'POST',png,{'Content-Type':'image/png','x-upsert':'false'});
const sign=(token,row)=>req('/storage/v1/object/sign/'+bucket+'/'+row.object_path,token,'POST',{expiresIn:60});
const download=(token,row)=>req('/storage/v1/object/authenticated/'+bucket+'/'+row.object_path,token);
const seed=async row=>{pass(await upload(service,row),'service private upload');pass(await req(table,service,'POST',row,{Prefer:'return=minimal'}),'service metadata');};
const one=key(a),two=key(b),orphan=key(a),spoof=key(b),direct=key(a);
await seed(one);await seed(two);pass(await upload(service,orphan),'unlinked private artifact');
for(const [owner,row,other,otherRow] of [[a,one,b,two],[b,two,a,one]]){
 assert.deepEqual(pass(await req(table+'?select=id',owner.token),'owner rows'),[{id:row.id}]);
 pass(await download(owner.token,row),'owner downloads');
 const signed=pass(await sign(owner.token,row),'owner signs');
 const rawUrl=signed.signedURL??signed.signedUrl;
 assert.equal(typeof rawUrl,'string');
 const signedUrl=new URL(rawUrl.startsWith('/object/')?'/storage/v1'+rawUrl:rawUrl,api);
 assert.equal(signedUrl.origin,api);
 assert.equal(signedUrl.pathname,'/storage/v1/object/sign/'+bucket+'/'+row.object_path);
 const bearerRead=await fetch(signedUrl,{redirect:'error',signal:AbortSignal.timeout(20000)});
 assert.ok(bearerRead.ok,'signed URL bytes are accessible before expiry');
 assert.deepEqual(Buffer.from(await bearerRead.arrayBuffer()),png);
 denied(await download(other.token,row),'cross-account download');
 denied(await sign(other.token,row),'cross-account sign');
 denied(await download(anon,row),'anonymous download');
 denied(await sign(anon,row),'anonymous sign');
 denied(await req('/storage/v1/object/public/'+bucket+'/'+row.object_path,anon),'public URL');
 const listed=pass(await req('/storage/v1/object/list/'+bucket,owner.token,'POST',{prefix:other.id,limit:100}),'cross-account list');
 assert.deepEqual(listed,[]);
 denied(await req(table,owner.token,'POST',key(other)),'client inserts other owner metadata');
 denied(await req(table,owner.token,'POST',key(owner)),'client inserts own metadata');
 const ownList=pass(await req('/storage/v1/object/list/'+bucket,owner.token,'POST',{prefix:owner.id,limit:100}),'owner list');
 assert.deepEqual(ownList.map(x=>x.name),[row.object_path.split('/')[1]]);
 const deletion=await req('/storage/v1/object/'+bucket,other.token,'DELETE',{prefixes:[row.object_path]});
 assert.ok(deletion.status<500,'delete endpoint did not fail server-side');
 pass(await download(owner.token,row),'cross-account deletion did not remove object');
 denied(await req(table+'?id=eq.'+row.id,owner.token,'PATCH',{deleted_at:new Date().toISOString()}),'client metadata mutation');
}
const anonymousRows=await req(table+'?select=id',anon);assert.ok((!anonymousRows.ok&&anonymousRows.status>=400&&anonymousRows.status<500)||Array.isArray(anonymousRows.data)&&anonymousRows.data.length===0);
denied(await upload(a.token,spoof),'spoofed owner path');
denied(await upload(a.token,direct),'direct owner upload');
denied(await upload(anon,key(a)),'anonymous upload');
denied(await sign(a.token,orphan),'unlinked artifact sign');
denied(await download(a.token,orphan),'unlinked artifact download');
pass(await req(table+'?id=eq.'+one.id,service,'PATCH',{deleted_at:new Date().toISOString()}),'service soft delete');
denied(await sign(a.token,one),'deleted artifact sign');
denied(await download(a.token,one),'deleted artifact download');
pass(await download(b.token,two),'other account unaffected');
console.log('PASS actual disposable Auth, REST and Storage HTTP: owner-only access, unlinked/deleted objects, cross-account and anonymous isolation. Prior bearer signed URLs remain valid until expiry.');
