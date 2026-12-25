// Server-only download boundary. Never returns a provider URL or marks a shot completed.
// Documented Atlas output example: https://www.atlascloud.ai/docs/en/webhooks
// Other CDN origins require explicit review before use; no wildcard hosts or redirects.
const HOST='atlas-media.oss-us-west-1.aliyuncs.com';
const MAX=32*1024*1024;
export function atlasOutputUrl(value){
 if(typeof value!=='string'||value.length>8192||/[\s\\]/.test(value))return null;
 try{const u=new URL(value);return u.protocol==='https:'&&u.hostname===HOST&&!u.port&&!u.username&&!u.password&&!u.hash&&u.pathname.startsWith('/videos/')&&u.pathname.endsWith('.mp4')?u.href:null;}catch{return null;}
}

// Call only with an owner-bound, current atlasStatus result. Decoder sandbox and private
// storage/CAS are separate mandatory steps; these bytes alone do not establish valid footage.
export async function downloadAtlasPilot(result,{fetchImpl=fetch,maxBytes=MAX}={}){
 const url=result?.kind==='ingest'&&result.video?.type==='url'?atlasOutputUrl(result.video.url):null;
 if(!url||!Number.isSafeInteger(maxBytes)||maxBytes<16||maxBytes>MAX)return {kind:'blocked'};
 let reader;
 try{
  const r=await fetchImpl(url,{method:'GET',redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
  if(r.body)reader=r.body.getReader();
  if(!r.ok||r.status!==200||r.redirected||r.url&&atlasOutputUrl(r.url)!==url||!reader)return {kind:'unavailable'};
  const type=r.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const length=r.headers.get('content-length');
  if(!['video/mp4','application/octet-stream'].includes(type)||length!==null&&(!/^\d+$/.test(length)||Number(length)<16||Number(length)>maxBytes))return {kind:'blocked'};
  const chunks=[];let total=0;
  while(true){const {done,value}=await reader.read();if(done)break;if(!(value instanceof Uint8Array)||value.length===0||total+value.length>maxBytes)return {kind:'blocked'};total+=value.length;chunks.push(Buffer.from(value));}
  if(total<16||length!==null&&Number(length)!==total)return {kind:'blocked'};
  const bytes=Buffer.concat(chunks,total);
  if(bytes.toString('ascii',4,8)!=='ftyp'||bytes.readUInt32BE(0)<16||bytes.readUInt32BE(0)>total)return {kind:'blocked'};
  return {kind:'downloaded',bytes,mediaType:'video/mp4'};
 }catch{return {kind:'unavailable'};}finally{if(reader){try{await reader.cancel();}catch{}reader.releaseLock();}}
}
