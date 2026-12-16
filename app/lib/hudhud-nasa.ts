/** NASA documents ordinary Eyes links as supported website iframe sources.
 * https://science.nasa.gov/eyes/museums/
 * Keep the native UI: embed=true adds an extra "View 3D" interaction gate. */
export const NASA_SOLAR_SYSTEM_URL="https://eyes.nasa.gov/apps/solar-system/#/home";
export const NASA_PREVIEW_MS=10_000;
export const NASA_LOAD_TIMEOUT_MS=12_000;
export const NASA_EXIT_MS=700;
export const NASA_REMINDER='Ask for “NASA map” or “space” anytime.';

const words=(input:string)=>input.toLowerCase().replace(/[.,!?]/g," ").trim().replace(/\s+/g," ")
 .replace(/^(?:hey )?(?:hud ?hud )?(?:(?:can|could|would) you )?(?:please )?/,"").replace(/ please$/,"");
const target="(?:nasa(?:['’]s)?(?: (?:map|eyes|space|solar system))?|space(?: map)?|solar system(?: map)?)";
const open=new RegExp("^(?:(?:show(?: me)?|open|bring up|let me see|explore) (?:the )?)?"+target+"$");
const expand=new RegExp("^(?:expand|enlarge|make bigger) (?:the )?"+target+"$");
const close=new RegExp("^(?:close|hide|dismiss) (?:the )?"+target+"$");
export function nasaCommand(input:string):"open"|"expand"|"continue"|null{
 if(!input||input.length>160)return null;
 const text=words(input);
 if(open.test(text))return "open";
 if(expand.test(text))return "expand";
 if(close.test(text)||/^(?:continue|resume) (?:the )?presentation$/.test(text))return "continue";
 return null;
}
/** Hold short local command drafts out of the destructive voice-interruption path. */
export function nasaCommandDraft(input:string){
 const text=words(input);
 return !!nasaCommand(input)||/^(?:(?:show(?: me)?|open|bring up|explore|expand|enlarge|close) (?:the )?)?nasa\b/.test(text)||
  ["show me space","open space","continue presentation","resume presentation"].some(command=>text.length>=4&&command.startsWith(text));
}
/** Scientific subjects only: office/storage space, product names and celebrities
 * must not introduce a solar-system map into an unrelated presentation. */
export function isBroadSpaceExploration(input:string){
 if(!input||input.length>160||/\b(?:private|confidential|my|mine|our|ours|password|account|secret|no images|without images|text[- ]only)\b|@/i.test(input))return false;
 // Require a complete scientific discovery request, not a prefix of a product,
 // game, travel-price or furniture query. All three media producers share this.
 return /^(?:(?:show(?: me)?|let me see|explor(?:e|ing)|explain|tell me about|teach me about|i (?:want|would like) to explore) (?:the )?)?(?:outer space|space exploration|space)(?: (?:in 3d|and (?:the )?planets))?$/.test(words(input));
}
/** Caption evidence for broad scientific discovery only; never replaces
 * normal relevance, source, safety or decode checks. Ambiguous labels fail closed. */
export function hudHudBroadSpaceCaptionMatches(title:string){
 if(!title.trim()||/\b(?:heaters?|furniture|wallpaper|screensavers?|posters?|toys?|models?|figurines?|games?|gaming|smartphones?|phones?|fitness|gym|chewing gum|office space|storage space|for rent|for sale|merchandise|costumes?|logo|stock illustrations?)\b/i.test(title))return false;
 return /\b(?:astronauts?|spacewalks?|international space station|solar system|outer space|earth from space|earth orbit|lunar surface|moon surface|mars surface|mars rover|nebulae?|nebulas?|milky way|andromeda galaxy|galaxy cluster|spiral galaxy|elliptical galaxy|galaxies|saturn(?:['’]s)? rings|jupiter(?:['’]s)? (?:clouds|great red spot|moons)|planetary orbit|exoplanets?|hubble space telescope|james webb space telescope|star formation|supernovae?|black holes?)\b/i.test(title);
}
export function isNasaPresentationTopic(input:string){
 if(/\b(?:office|storage|disk|personal|parking|living|workspace|white|design) space\b|\b(?:galaxy (?:phone|s\d)|mars bar|mercury (?:poison|thermometer))\b/i.test(input))return false;
 return /\b(?:explor(?:e|ing) (?:outer )?space|solar system|outer space|space (?:exploration|travel|missions?|science)|nasa|astronomy|planets?|jupiter|saturn|neptune|uranus|asteroids?|comets?|earth['’]?s? orbit|moon['’]?s? orbit|lunar (?:orbit|mission)|mars (?:rover|mission)|orbit(?:s|ing)? (?:the )?(?:sun|earth))\b/i.test(input);
}

type Phase="off"|"loading"|"preview"|"offer"|"failed"|"unavailable"|"closing";
export type NasaSnapshot={phase:Phase;expanded:boolean;revision:number;frame:boolean};
type Playback={session:string;owner:unknown;playing:boolean;paused:boolean;canPause:boolean};
type Environment={
 now:()=>number;later:(callback:()=>void,ms:number)=>number;cancel:(id:number)=>void;
 playback:()=>Playback;togglePause:()=>void;frame:(expanded:boolean)=>void;exitMs:()=>number;canRender?:()=>boolean;
};

/** A bounded preview clock and pause owner, separate from React render cadence.
 * No playback restarts: Continue can release only the exact pause acquired here. */
export function createNasaPresentation(env:Environment){
 let state:NasaSnapshot={phase:"off",expanded:false,revision:0,frame:false};
 let timer:number|null=null,clockAt:number|null=null,remaining=NASA_PREVIEW_MS,suspended=false;
 let held:{session:string;owner:unknown;resume:boolean}|null=null;
 const listeners=new Set<()=>void>();
 const publish=(patch:Partial<NasaSnapshot>)=>{state={...state,...patch};listeners.forEach(fn=>fn())};
 const stopClock=()=>{
  if(timer!==null)env.cancel(timer);
  timer=null;
  if(clockAt!==null)remaining=Math.max(0,remaining-(env.now()-clockAt));
  clockAt=null;
 };
 const arm=()=>{
  stopClock();
  if(state.expanded||suspended||!["preview","offer","failed","unavailable"].includes(state.phase))return;
  clockAt=env.now();timer=env.later(()=>close(),remaining);
 };
 const load=()=>{
  stopClock();
  if(env.canRender&&!env.canRender()){
   publish({phase:"unavailable",frame:false});arm();return;
  }
  publish({phase:"loading",revision:state.revision+1,frame:true});
  const revision=state.revision;
  timer=env.later(()=>failed(revision),NASA_LOAD_TIMEOUT_MS);
 };
 function begin(loadFrame=true){
  if(state.phase!=="off")return;
  remaining=NASA_PREVIEW_MS;held=null;
  if(loadFrame)load();else {publish({phase:"offer"});arm()}
 }
 function loaded(revision:number){
  if(revision!==state.revision||state.phase!=="loading")return;
  stopClock();publish({phase:"preview"});arm();
 }
 function failed(revision:number){
  if(revision!==state.revision||!['loading','preview'].includes(state.phase))return;
  stopClock();remaining=NASA_PREVIEW_MS;publish({phase:"failed",frame:false});arm();
 }
 function expand(){
  if(state.phase==="off"||state.phase==="closing"||state.expanded)return;
  stopClock();
  const current=env.playback();
  held={session:current.session,owner:current.owner,resume:current.playing&&!current.paused&&current.canPause};
  publish({expanded:true});env.frame(true);
  if(held.resume)env.togglePause();
  // Expansion is an explicit request to load the interactive view on a
  // reduced-motion or data-saving device. Native NASA controls stay intact.
  if(state.phase==="offer")load();
  else if(state.phase==="loading")timer=env.later(()=>failed(state.revision),NASA_LOAD_TIMEOUT_MS);
 }
 function close(){
  if(state.phase==="off"||state.phase==="closing")return;
  stopClock();publish({phase:"closing"});env.frame(false);
  const saved=held;held=null;
  const current=env.playback();
  // Safari needs resume within the Continue button's user activation. The
  // visual outro may finish later, but audio must not wait for its timer.
  if(saved?.resume&&saved.session===current.session&&saved.owner===current.owner&&current.paused&&current.canPause)
   env.togglePause();
  timer=env.later(()=>{
   timer=null;
   publish({phase:"off",expanded:false,frame:false});
  },env.exitMs());
 }
 function reset(){
  stopClock();held=null;remaining=NASA_PREVIEW_MS;env.frame(false);
  publish({phase:"off",expanded:false,revision:state.revision+1,frame:false});
 }
 return {
  snapshot:()=>state,subscribe:(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}},
  begin,loaded,failed,expand,close,reset,
  retry:()=>{if(state.phase==="failed"||state.phase==="offer"){remaining=NASA_PREVIEW_MS;load()}},
  suspend:(value:boolean)=>{if(value===suspended)return;suspended=value;
   if(["preview","offer","failed","unavailable"].includes(state.phase))arm()},
 };
}
