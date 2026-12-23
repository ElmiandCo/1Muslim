/** Optional still intent for an already settled public chat turn.
 * Reply format is not a privacy permission. Keep existing private/chat
 * guards; independently establish public eligibility. Never supply interim
 * transcripts, private history or assistant prose. This module starts no
 * provider, recorder, storage, presentation or audio; mount in existing Home.
 */
import {HUDHUD_PUBLIC_PHOTO_TOPICS} from "./hudhud-public-scene-topics.ts";
import {hudHudFamilyPhotoMetadataAllowed,hudHudPhotoIsSuitableDisplayFormat} from "./hudhud-family-visual-safety.ts";

const topics=new Map(HUDHUD_PUBLIC_PHOTO_TOPICS.map(t=>[t.id,t]));
// Reviewed whole noun phrases, not a substring detector in arbitrary prose.
const vocabulary=[
 ["tigers",["tiger","tigers"]],["wolves",["wolf","wolves"]],
 ["cats",["cat","cats","domestic cat","domestic cats"]],
 ["dogs",["dog","dogs","domestic dog","domestic dogs"]],
 ["lions",["lion","lions"]],["cheetahs",["cheetah","cheetahs"]],
 ["elephants",["elephant","elephants"]],["giraffes",["giraffe","giraffes"]],
 ["penguins",["penguin","penguins"]],["whales",["whale","whales"]],
 ["dolphins",["dolphin","dolphins"]],["zebras",["zebra","zebras"]],
 ["dinosaurs",["dinosaur","dinosaurs"]],["butterflies",["butterfly","butterflies"]],
 ["volcanoes",["volcano","volcanoes"]],["waterfalls",["waterfall","waterfalls"]],
 ["glaciers",["glacier","glaciers"]],["robots",["robot","robots","robotics"]],
 ["solar-panels",["solar panel","solar panels"]],
 ["Mars",["planet mars","the planet mars"]],["Saturn",["planet saturn","the planet saturn"]],
 ["space-exploration",["space exploration","human space exploration"]]
];
topics.set("space-exploration",{
 id:"space-exploration",query:"NASA spacecraft space exploration",
 caption:/\b(?:spacecraft|space shuttle|international space station|astronauts? in space|lunar rover|moon mission|rocket launch|space exploration)\b/i
});
const byAlias=new Map(),byId=new Map();
for(const [id,aliases] of vocabulary){
 const topic=topics.get(id);
 if(!topic)continue;
 const descriptor=Object.freeze({kind:"public-conversation-still",topicId:id,query:topic.query});
 byId.set(id,descriptor);
 for(const alias of aliases)byAlias.set(alias,descriptor);
}
const animalIds=new Set(["tigers","wolves","cats","dogs","lions","cheetahs","elephants","giraffes","penguins","whales","dolphins","zebras","dinosaurs","butterflies"]);
const misleadingAnimal=/\b(?:sports? team|baseball|basketball|football|hockey|mascot|logo|toy|toys|plush|stuffed animal|cartoon|costume|figurine|tiger sharks?|tiger lilies?|wolfdogs?|wolf spiders?|catfish|dogfish)\b/i;
function canonical(value){
 const known=value&&byId.get(value.topicId);
 return known&&known.kind===value.kind&&known.query===value.query?known:null;
}
const publicOpinion=/^(?:what do you think about|what are your thoughts (?:on|about)|what(?:'s| is) your (?:take|opinion) (?:on|about)|how do you feel about|do you (?:like|enjoy))\s+(.+)$/i;
const noVisual=/\b(?:without (?:any )?(?:images?|pictures?|photos?|visuals?)|no (?:images?|pictures?|photos?|visuals?)|text[- ]only|voice[- ]only|(?:do not|don't|never) (?:show|display|use|send|fetch) (?:any )?(?:images?|pictures?|photos?|visuals?))\b/i;

/** Fixed public catalog ID/query only. Missing eligibility is denial. */
export function hudHudPublicConversationVisual(raw,eligibility){
 if(eligibility?.settled!==true||eligibility.replyKind!=="chat"||
    eligibility.visualsAllowed!==true||eligibility.privateContext!==false||
    typeof raw!=="string"||!raw.trim()||raw.length>180||
    /[\r\n\t\u0000-\u001f\u007f@:/\\]/.test(raw))return null;
 const text=raw.trim().replace(/[’‘]/g,"'").replace(/ +/g," ")
  .replace(/^(?:hey|hi)\s+hud\s?hud[,!.]?\s+/i,"")
  .replace(/[?.!]+$/,"").trim();
 if(noVisual.test(text))return null;
 const match=publicOpinion.exec(text);
 if(!match)return null;
 const subject=match[1].trim().toLowerCase().replace(/^(?:a |an )/,"");
 return byAlias.get(subject)||null;
}

/** Metadata relevance is necessary, not proof of unseen pixels or rights. */
export function hudHudConversationStillMetadataMatches(descriptor,photo){
 const known=canonical(descriptor);
 if(!known||!photo||typeof photo.title!=="string"||
    !photo.title.trim()||photo.title.length>500||
    typeof photo.imageUrl!=="string"||!photo.imageUrl||
    typeof photo.pageUrl!=="string"||!photo.pageUrl||
    typeof photo.source!=="string"||!photo.source.trim())return false;
 if(!topics.get(known.topicId)?.caption.test(photo.title))return false;
 if(animalIds.has(known.topicId)){
  if(misleadingAnimal.test(photo.title))return false;
  for(const id of animalIds){
   if(id!==known.topicId&&topics.get(id)?.caption.test(photo.title))return false;
  }
 }
 return hudHudFamilyPhotoMetadataAllowed(photo)&&
  hudHudPhotoIsSuitableDisplayFormat(photo,known.query);
}

/** Single ephemeral turn lease. New turn, begin(null), owner change, opt-out
 * or unmount must cancel the previous lease. Caller owns lifecycle and the
 * existing quota-guarded source verifier and actual image decode.
 */
export function createHudHudConversationStillLease(){
 let current=null,sequence=0;
 function cancel(){
  if(current)current.controller.abort();
  current=null;
 }
 function begin(descriptor){
  cancel();
  const known=canonical(descriptor);
  if(!known)return null;
  const controller=new AbortController();
  const lease=Object.freeze({generation:++sequence,descriptor:known,signal:controller.signal});
  current={lease,controller,claimed:false};
  return lease;
 }
 function isCurrent(lease){return Boolean(lease&&current?.lease===lease&&!lease.signal.aborted)}
 function claimDecoded(lease,photo,evidence){
  if(!isCurrent(lease)||current.claimed||evidence?.sourceVerified!==true||
     evidence?.decoded!==true||!hudHudConversationStillMetadataMatches(lease.descriptor,photo))return false;
  current.claimed=true;
  return true;
 }
 return {begin,cancel,isCurrent,claimDecoded};
}
