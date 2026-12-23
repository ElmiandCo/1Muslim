/** Validate browser-sampled, private visual frames before any AI call.
 * Only already-encoded JPEG pixels are accepted: no remote fetch URLs,
 * arbitrary files, SVG scripts, disk storage or user-supplied data paths.
 * Size limits keep the request within serverless input budgets.
 */
const PREFIX="data:image/jpeg;base64,";
export const HUDHUD_MAX_IMAGE_FRAME_CHARS=900000;
export const HUDHUD_MAX_VISUAL_CHARS=2700000;
export const HUDHUD_MAX_VIDEO_FRAMES=4;
export function parseHudHudVisualAttachment(input){
 if(input==null)return null;
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const kind=input.kind;
 if(kind!=="image"&&kind!=="video")return null;
 const frames=input.frames;
 if(!Array.isArray(frames)||frames.length<1||
  frames.length>(kind==="image"?1:HUDHUD_MAX_VIDEO_FRAMES))return null;
 let total=0;
 const valid=[];
 for(const frame of frames){
  if(typeof frame!=="string"||frame.length>HUDHUD_MAX_IMAGE_FRAME_CHARS||
   !frame.startsWith(PREFIX))return null;
  const encoded=frame.slice(PREFIX.length);
  if(encoded.length<128||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||
   encoded.length%4!==0)return null;
  total+=frame.length;
  if(total>HUDHUD_MAX_VISUAL_CHARS)return null;
  const pixels=Buffer.from(encoded,"base64");
  // Canonical base64 ensures invalid padding or trailing nonsense are rejected.
  if(pixels.length<120||pixels.toString("base64")!==encoded||
   pixels[0]!==0xff||pixels[1]!==0xd8||pixels[2]!==0xff||
   pixels[pixels.length-2]!==0xff||pixels[pixels.length-1]!==0xd9)return null;
  valid.push(frame);
 }
 const duration=Number(input.durationSeconds);
 if(kind==="video"&&(!Number.isFinite(duration)||duration<=0||duration>120))return null;
 return kind==="video"?{kind,frames:valid,durationSeconds:duration}:{kind,frames:valid};
}
export function hudHudVisionUserContent(message,media){
 const preface=media.kind==="video"
  ?"The user deliberately provided a video represented by "+media.frames.length+
   " chronological sampled frames from "+Math.round(media.durationSeconds)+" seconds. These are sampled video STILLS: do not claim you heard audio or saw unsampled moments.\n"
  :"The user deliberately attached one private photo for this turn.\n";
 return [
  {type:"text",text:preface+message},
  ...media.frames.map(url=>({type:"image_url",image_url:{url,detail:"low"}}))
 ];
}
