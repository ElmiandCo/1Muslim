import {NextRequest,NextResponse} from "next/server";
import sharp from "sharp";
import {hudHudChoosePhotoBrandZone} from "../../../lib/hudhud-photo-brand-space";
import {hudHudPhotoBrandRemoteSource,hudHudPhotoBrandSampleSize} from "../../../lib/hudhud-photo-brand-source";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const responseHeaders={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const MAX_BYTES=2_000_000;
const MAX_ACTIVE=4;
const MAX_STARTS_PER_MINUTE=70;
const ttl=12*60*1000;
const results=new Map<string,{until:number;placement:ReturnType<typeof hudHudChoosePhotoBrandZone>}>();
let active=0,windowStart=0,started=0;

function reply(placement:ReturnType<typeof hudHudChoosePhotoBrandZone>,status=200){
 return NextResponse.json({placement},{status,headers:responseHeaders});
}
async function readBoundedImage(response:Response):Promise<Buffer|null>{
 if(!response.ok||!/^image\/(?:jpeg|png|webp)(?:\s*;|$)/i.test(response.headers.get("content-type")||""))return null;
 const advertised=Number(response.headers.get("content-length"));
 if(Number.isFinite(advertised)&&advertised>MAX_BYTES)return null;
 const reader=response.body?.getReader();
 if(!reader)return null;
 let size=0;
 const parts:Buffer[]=[];
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>MAX_BYTES){await reader.cancel();return null}
   parts.push(Buffer.from(value));
  }
 }finally{reader.releaseLock()}
 return size?Buffer.concat(parts,size):null;
}
/** A same-origin *analysis-only* endpoint for remote image origins that deny
 * browser canvas pixel access (Brave/Getty/iStock etc.). No decoded image,
 * stored photo or external URL is ever returned; no AI model costs.
 * Restricted domains, content types, binary size, decoder formats, redirects,
 * simultaneous work and request rate prevent a generic SSRF/media proxy.
 */
export async function GET(req:NextRequest){
 const source=hudHudPhotoBrandRemoteSource(req.nextUrl.searchParams.get("src"));
 const frame=hudHudPhotoBrandSampleSize(req.nextUrl.searchParams.get("frame"));
 const fit=req.nextUrl.searchParams.get("fit");
 if(!source||!frame||(fit!=="cover"&&fit!=="contain"))return reply(null,400);
 const key=source.href+"|"+frame.width+"x"+frame.height+"|"+fit;
 const cached=results.get(key);
 if(cached&&cached.until>Date.now())return reply(cached.placement);
 const now=Date.now();
 if(now-windowStart>60_000){windowStart=now;started=0}
 if(active>=MAX_ACTIVE||started>=MAX_STARTS_PER_MINUTE)return reply(null,429);
 active++;started++;
 let placement:ReturnType<typeof hudHudChoosePhotoBrandZone>=null;
 try{
  const remote=await fetch(source.href,{
   method:"GET",redirect:"error",cache:"no-store",
   signal:AbortSignal.timeout(4000),
   headers:{"Accept":"image/jpeg,image/png,image/webp"}
  });
  const image=await readBoundedImage(remote);
  if(image){
   // Only formats with a current supported decoder are accepted. Sharp
   // downscales BEFORE sending pixels to the existing conservative scorer.
   const pipeline=sharp(image,{limitInputPixels:16_000_000,failOn:"error"});
   const meta=await pipeline.metadata();
   if(["jpeg","png","webp"].includes(meta.format||"")){
    const {data,info}=await pipeline.rotate().resize(frame.width,frame.height,{
     fit,position:"centre",background:{r:0,g:0,b:0,alpha:0}
    }).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    placement=hudHudChoosePhotoBrandZone(new Uint8ClampedArray(data),info.width,info.height);
   }
  }
 }catch{/* Invalid, blocked, too large or timed-out image: never stamp it. */}
 finally{active--}
 if(results.size>160)results.clear();
 results.set(key,{until:Date.now()+ttl,placement});
 return reply(placement);
}
