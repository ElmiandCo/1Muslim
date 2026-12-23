import {hudHudImageSubject} from "./hudhud-image-subject";

/** Unambiguous one-word acknowledgements should wait for a deliberate send.
 * The search arrow animates instead of silently spending an AI request. */
export type HudHudChoice="yes"|"no";
export function hudHudBriefChoice(raw:string):HudHudChoice|null{
 const text=raw.trim().toLowerCase().replace(/[.,!?]+$/g,"").replace(/\s+/g," ");
 if(/^(?:yes|yeah|yep|yup|sure|okay|ok|absolutely|please do|show me|do it)$/.test(text))return "yes";
 if(/^(?:no|nope|nah|not now|no thanks|no thank you|don't|do not)$/.test(text))return "no";
 return null;
}
/** Explicit confirmation is permitted by voice, including an accumulated
 * recognition transcript ("yes HudHud confirm it") on iOS Web Speech. */
export function hudHudVoiceConfirmRequest(raw:string,pending:HudHudChoice|null):HudHudChoice|null{
 const text=raw.toLowerCase().replace(/[.!?]+/g,"").replace(/\s+/g," ").trim();
 const said=text.match(/(?:^|\s)(?:hey )?hud\s?hud[, ]+(?:i said |i meant |that was )?(yes|yeah|yep|yup|no|nope|nah)\b/);
 if(said)return /^(?:no|nope|nah)$/.test(said[1])?"no":"yes";
 if(pending&&/(?:^|\s)(?:hey )?hud\s?hud[, ]+(?:confirm|send|submit)(?: it| that| my answer)?$/.test(text))return pending;
 if(pending&&new RegExp("^(?:yes|yeah|yep|yup|no|nope|nah) (?:hey )?hud\\s?hud[, ]+(?:confirm|send|submit)(?: it| that)?$").test(text))return pending;
 return null;
}
/** Ground an affirmative photo follow-up in the ORIGINAL query's entity.
 * "Savannah cats" must never be replaced by the biome "savannas", even
 * when the assistant's last question was imprecisely worded. */
export function hudHudPhotoFollowup(heard:string,priorQuestion:string,priorAnswer:string):string|null{
 const choice=hudHudBriefChoice(heard);
 if(!choice||!priorQuestion.trim()||!priorAnswer.trim())return null;
 const offered=/\b(?:would you like|want to|do you want|shall i|should i|can i|like to|may i)\b[\s\S]{0,120}\b(?:see|show|photos?|pictures?|images?|gallery)\b/i.test(priorAnswer)||
  /\b(?:see|show|photos?|pictures?|images?|gallery)\b[\s\S]{0,95}\b(?:would you like|want to|do you want)\b/i.test(priorAnswer);
 if(!offered)return null;
 const subject=hudHudImageSubject(priorQuestion);
 if(choice==="no")return "No thanks. Please continue without photos.";
 if(!subject)return null;
 return "Show me real photographs of "+subject+".";
}
