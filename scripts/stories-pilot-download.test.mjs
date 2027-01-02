import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atlasOutputUrl,downloadAtlasPilot} from '../lib/server/stories-pilot-download.mjs';
const url='https://atlas-media.oss-us-west-1.aliyuncs.com/videos/fixture.mp4?signature=fixture';
const result={kind:'ingest',video:{type:'url',url}};
const fixture=Buffer.from('000000106674797069736f6d00000000','hex');
const reply=(bytes=fixture,headers={'content-type':'video/mp4'})=>new Response(bytes,{headers});
test('only the documented exact CDN path, never credentials, IPs or lookalikes',()=>{
 assert.equal(atlasOutputUrl(url),url);
 for(const u of ['http://'+new URL(url).host+'/videos/a.mp4','https://127.0.0.1/videos/a.mp4',url.replace('.com/','.com.evil.net/'),url.replace('https://','https://user@'),url.replace('/videos/','/other/'),url+'#x',url.replace('.com/','.com:444/')])assert.equal(atlasOutputUrl(u),null);
});
test('downloads bounded bytes without provider authorization or URL disclosure',async()=>{
 const out=await downloadAtlasPilot(result,{fetchImpl:async(u,o)=>{assert.equal(u,url);assert.equal(o.redirect,'error');assert.equal(o.credentials,'omit');assert.equal(o.headers,undefined);return reply();}});
 assert.deepEqual(out,{kind:'downloaded',bytes:fixture,mediaType:'video/mp4'});
});
test('rejects bad MIME, length, signature, and oversized streams',async()=>{
 for(const response of [reply(fixture,{'content-type':'text/html'}),reply(fixture,{'content-type':'video/mp4','content-length':'999'}),reply(Buffer.alloc(16)),reply(Buffer.concat([fixture,fixture]))])assert.equal((await downloadAtlasPilot(result,{maxBytes:16,fetchImpl:async()=>response})).kind,'blocked');
});
test('rejects redirects, pending result, HTTP failures and partial content',async()=>{
 assert.equal((await downloadAtlasPilot({kind:'pending'},{fetchImpl:async()=>{throw Error('must not fetch')}})).kind,'blocked');
 for(const status of [302,404,206])assert.equal((await downloadAtlasPilot(result,{fetchImpl:async()=>new Response(null,{status})})).kind,'unavailable');
});
