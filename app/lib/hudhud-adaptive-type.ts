/** Adaptive emphasis for actual HudHud answer text only.
 * Preserve normal sizing for sourced Qur'an, hadith, narration and paragraphs.
 * Count visible code points so a long Arabic/English word cannot inherit
 * the oversized 39vw single-word treatment from the retired draft.
 */
export type HudHudAdaptiveScale="solo"|"solo-long"|"brief"|"compact"|"standard";
export function hudHudAdaptiveScale(
 text:string,
 context:"answer"|"narration"|"verse"|"hadith"="answer"
):HudHudAdaptiveScale{
 if(context!=="answer"||typeof text!=="string")return "standard";
 const clean=text.trim().replace(/\s+/g," ");
 if(!clean)return "standard";
 const words=clean.split(" ").length;
 const length=Array.from(clean).length;
 if(words===1)return length<=9?"solo":length<=24?"solo-long":"standard";
 if(words<=4&&length<=42)return "brief";
 if(words<=18&&length<=140)return "compact";
 return "standard";
}
