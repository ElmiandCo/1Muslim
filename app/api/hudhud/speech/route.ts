import {NextRequest,NextResponse} from "next/server";
import {claimSearchQuota} from "../../../../lib/server/search-api-quota";
import {hudHudVoiceDirection} from "../../../lib/hudhud-voice-direction";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const json=(body:unknown,status:number)=>NextResponse.json(body,{status,headers});
/** Public voice uses the same atomic, globally shared budget guard as search.
 * No audio or private OpenAI credentials are ever stored on the client.
 * Built-in API voices cannot reproduce ChatGPT's Sol exactly.
 * Marin is a high-quality built-in voice, not a reproduction of any specific human or ChatGPT voice.
 */
export async function POST(req:NextRequest){
 const origin=req.headers.get("origin");
 if(origin&&origin!==req.nextUrl.origin)return json({error:"Cross-origin request refused"},403);
 const data=await req.json().catch(()=>null);
 const text=typeof data?.text==="string"?data.text.trim():"";
 const streamed=data?.stream===true;
 if(!text||text.length>1800||/[\u0000-\u0008\u000e-\u001f]/.test(text))return json({error:"Invalid spoken text"},400);
 const key=process.env.OPENAI_API_KEY;
 if(!key)return json({error:"AI voice is not configured"},503);
 const quota=await claimSearchQuota(req,"voice");
 if(quota==="limited")return json({error:"Voice is temporarily at capacity"},429);
 if(quota==="unavailable")return json({error:"Voice is temporarily unavailable"},503);
 try{
  const upstream=await fetch("https://api.openai.com/v1/audio/speech",{
   method:"POST",
   headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({
    model:"gpt-4o-mini-tts-2025-12-15",voice:"marin",input:text,
    instructions:hudHudVoiceDirection(text),
    response_format:streamed?"pcm":"mp3",speed:1.02
   }),
   signal:AbortSignal.timeout(20000),cache:"no-store"
  });
  if(!upstream.ok)return json({error:"HudHud voice generation failed"},502);
  if(streamed){
   if(!upstream.body)return json({error:"Voice stream unavailable"},502);
   return new NextResponse(upstream.body,{status:200,headers:{...headers,"Content-Type":"audio/L16;rate=24000;channels=1","X-HudHud-Voice":"stream"}});
  }
  const audio=await upstream.arrayBuffer();
  if(audio.byteLength===0||audio.byteLength>8_000_000)return json({error:"Invalid voice response"},502);
  return new NextResponse(audio,{status:200,headers:{...headers,"Content-Type":"audio/mpeg"}});
 }catch{return json({error:"AI voice is temporarily unavailable"},503)}
}
