import type {HudHudImage} from "../hudhud/HudHudFocusStage";
import {hudHudPhotoIsRelevant,hudHudSourceMatchesSubject} from "./hudhud-media-relevance";
import {hudHudNamedSceneSubject} from "./hudhud-scene-topics";
import {selectHudHudScenePhoto} from "./hudhud-scene-photo";

/** A deliberately bounded, public-domain vocabulary: never send a user's
 * answer, conversation or personal details to the image provider. Image
 * searches remain the existing consent/rate-limited safe-search requests.
 */
const ROCKET=/\b(?:rockets?|spacecraft|rocket\s+engines?|launch\s+vehicles?)\b/i;
const ROCKET_PHOTO=/\b(?:rocket|spacecraft|space\s+launch|launch\s+vehicle|space\s+shuttle|propulsion|thruster)\b/i;
const FOCUS=[
 {id:"combustion",spoken:/\b(?:ignit(?:e|ed|ion)|combust(?:ion|s|ing)|chambers?|burn(?:s|ing)?|flame)\b/i,
  title:/\b(?:ignit(?:e|ed|ion)|combust(?:ion|s|ing)|chambers?|burn(?:s|ing)?|firing|flame|engine\s+fire)\b/i,
  query:"rocket engine combustion chamber"},
 {id:"nozzle",spoken:/\b(?:thrust|nozzles?|exhaust|hot gases|push(?:es|ing)?|propulsion)\b/i,
  title:/\b(?:thrust|nozzles?|exhaust|plumes?|propulsion|thruster)\b/i,
  query:"rocket thrust nozzle"},
 {id:"fuel",spoken:/\b(?:fuels?|propellants?|oxidiz(?:er|ers|ing)|liquid oxygen|tanks?)\b/i,
  title:/\b(?:fuels?|propellants?|oxidiz(?:er|ers|ing)|liquid oxygen|tanks?|cryogenic)\b/i,
  query:"rocket fuel oxidizer"}
] as const;
type RocketFocus=typeof FOCUS[number];

function rocketFocus(passage:string):RocketFocus|null{
 // The numbered heading is the most specific signal. Words that occur later
 // in the paragraph (e.g. "burning fuel") cannot override "1. Fuel".
 const heading=passage.split(/\n/)[0].slice(0,105).replace(/^\s*(?:[-•*]\s*)?\d{1,2}[.)]\s*/,"");
 const short=heading.split(/[:.]/)[0].slice(0,48);
 const fromHeading=FOCUS.find(item=>item.spoken.test(short));
 return fromHeading||FOCUS.find(item=>item.spoken.test(passage))||null;
}

/** Public, focused photo searches for the numbered rocket explanation.
 * The primary rocket image is requested by the existing topic planner;
 * only relevant follow-up parts are added (up to three extra subjects).
 */
export function hudHudRocketBeatPhotoTopics(question:string,answer:string):string[]{
 if(!ROCKET.test(question)||!answer.trim())return [];
 const focuses=FOCUS.filter(item=>item.spoken.test(answer));
 // Use narration order rather than fixed vocabulary order.
 const first=[...answer.matchAll(/(?:^|\n)\s*(?:[-•*]\s*)?(?:\*\*)?\d{1,2}[.)]\s*([^\n]{3,120})/gm)];
 const priorities=first.map(match=>rocketFocus(match[1])).filter((item):item is RocketFocus=>Boolean(item));
 const seen=new Set<string>(),result:string[]=[];
 for(const item of [...priorities,...focuses]){
  if(seen.has(item.id))continue;
  seen.add(item.id);result.push(item.query);
 }
 return result.slice(0,3);
}

/** Return one evidence-backed photo for the beat spoken RIGHT NOW.
 * No unrelated site carousel fallback. Each numbered passage gets its own
 * image when the exact source caption supports it, otherwise retain an
 * on-topic visual (or show the neutral waiting state).
 */
export function selectHudHudNarratedPhoto(
 images:readonly HudHudImage[],passage:string,question:string,
 usedImages:ReadonlySet<string>=new Set()
):HudHudImage|null{
 const eligible=images.filter(image=>Boolean(image.imageUrl&&image.pageUrl&&
  hudHudPhotoIsRelevant(image.title,question,passage)));
 if(!eligible.length)return null;
 const named=hudHudNamedSceneSubject(passage);
 if(named){
  const exact=eligible.filter(item=>hudHudSourceMatchesSubject(item.title,named));
  return exact.find(item=>!usedImages.has(item.imageUrl))||exact[0]||null;
 }
 if(ROCKET.test(question)){
  const rockets=eligible.filter(item=>ROCKET_PHOTO.test(item.title));
  if(!rockets.length)return null; // Never put a Mustang, city or wildlife here.
  const focus=rocketFocus(passage);
  const specific=focus?rockets.filter(item=>focus.title.test(item.title)):[];
  if(specific.length)return specific.find(item=>!usedImages.has(item.imageUrl))||specific[0];
  // Reuse only an on-topic rocket photo, not a stale generic carousel photo.
  return rockets.find(item=>!usedImages.has(item.imageUrl))||rockets[0];
 }
 const chosen=selectHudHudScenePhoto(eligible,passage,question);
 if(chosen&&!usedImages.has(chosen.imageUrl))return chosen;
 // For equally relevant numbered steps, rotate through other real photos.
 // Never choose novelty over relevance or override an exact named landmark.
 return eligible.find(image=>!usedImages.has(image.imageUrl))||chosen||eligible[0];
}
