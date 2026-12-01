/** A purely presentational rhythm for Search Home's HudHud storyteller.
 * This never generates a claim, fetches data, or alters the audio timeline.
 * Scene index is the trusted storyboard position; individual media sources
 * remain governed by the existing allowlist/ranking and source citations.
 */
export type HudHudVisualRhythm="cinematic"|"compact"|"split"|"reader";

const EXPLICIT_MEDIA=new Set(["image","image-expanded","gallery","video","profile-avatar"]);
const READING_SCENES=new Set(["verse","results"]);

export function hudHudNoImageRequest(question:string):boolean{
 return /\b(?:no\s+(?:photos?|images?|pictures?|visuals?)|without\s+(?:photos?|images?|pictures?|visuals?)|text[ -]?only|do\s+not\s+(?:show|include|use)\s+(?:photos?|images?|pictures?|visuals?)|don['’]?t\s+(?:show|include|use)\s+(?:photos?|images?|pictures?|visuals?))\b/i.test(question);
}

/** Visual tone alternates *within the same answer* without another AI pass.
 * On slides without relevant imagery we keep a readable text card, not a
 * random landscape. Qur'an text is always the priority when a verse appears.
 */
export function chooseHudHudVisualRhythm(
 sceneKind:string|undefined,sceneIndex:number,sceneCount:number,
 hasRelevantVisual:boolean,textLength=0
):HudHudVisualRhythm{
 if(!hasRelevantVisual)return "reader";
 if(EXPLICIT_MEDIA.has(sceneKind||""))return "cinematic";
 if(READING_SCENES.has(sceneKind||""))return "reader";
 if(sceneKind==="hadith")return "compact";
 if(sceneCount<=1)return textLength>150?"compact":"cinematic";
 const index=Number.isFinite(sceneIndex)?Math.max(0,Math.floor(sceneIndex)):0;
 return (["cinematic","compact","split"] as const)[index%3];
}

/** Only show curated illustrations when the subject is concrete and matched
 * to an existing editorial asset. Never use generic mosque/mountain scenery
 * as a substitute for a specific person, verse, animal or private question.
 */
export function hudHudSafeIllustrationTopic(
 topic:string|undefined,hasPublicSubject:boolean,requestedNoImages:boolean
):boolean{
 if(requestedNoImages||!hasPublicSubject)return false;
 return new Set([
  "cats","dogs","birds","sun","technology","car","travel",
  "finance","finance_banking","finance_digital","finance_value"
 ]).has(topic||"");
}
