// Bound narration bytes during streaming, before the browser allocates a full response.
const MAX_NARRATION_BYTES=8_000_000;
export async function readHudHudNarrationBody(response:Response,maxBytes=MAX_NARRATION_BYTES):Promise<ArrayBuffer>{
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>MAX_NARRATION_BYTES||!response.body)throw Error("Invalid narration audio.");
 const reader=response.body.getReader();let complete=false;
 try{
  const declared=response.headers.get("content-length");
  if(declared!==null&&Number(declared)>maxBytes)throw Error("Invalid narration audio.");
  const bytes=new Uint8Array(maxBytes);let length=0;
  for(;;){
   const {done,value}=await reader.read();
   if(done){complete=true;break}
   if(value.byteLength>maxBytes-length)throw Error("Invalid narration audio.");
   bytes.set(value,length);length+=value.byteLength;
  }
  if(!length)throw Error("Invalid narration audio.");
  return bytes.buffer.slice(0,length);
 }finally{
  // Do not wait for an unresponsive stream's cancellation handshake. The caller
  // also aborts the underlying fetch on timeout, cancellation or rejection.
  if(!complete)void reader.cancel().catch(()=>{});
  reader.releaseLock();
 }
}
