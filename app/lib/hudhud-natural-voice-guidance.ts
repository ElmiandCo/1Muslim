import {hudHudQuietInterrupt,hudHudVoiceSearchQuery} from "./hudhud-voice-turn.ts";
import {hudHudLiveColorCue} from "./hudhud-live-color-intent.ts";

export type HudHudFloorAction="keep-sentence"|"finish-sentence"|"yield-now";
/** Preview public colors during HudHud's sentence without cutting its voice.
 * Explicit "wait"/"stop"/wake interrupts are urgent, not delayed.
 * Existing speech player owns actual transport and boundary-aware fade.
 */
export function hudHudVoiceFloorAction(raw:string):HudHudFloorAction{
 if(hudHudQuietInterrupt(raw))return "yield-now";
 if(/^(?:mm[-\s]?hmm|mhm|uh[-\s]?huh|right|okay|ok|yes|yeah|yep)[.!?\s]*$/i.test(raw.trim()))return "keep-sentence";
 if(hudHudLiveColorCue(raw))return "keep-sentence";
 return hudHudVoiceSearchQuery(raw)?"finish-sentence":"keep-sentence";
}
/** A nonurgent voice interruption yields at the NEXT completed spoken word,
 * not at the next sentence (which can be many seconds away). The existing
 * native TTS boundary or word-cursor estimate supplies its character offset.
 * Keep the legacy function name so the existing Home remains the one audio
 * and microphone owner. Explicit STOP continues to interrupt immediately.
 */
export function hudHudSpokenSentenceEnded(text:string,characterOffset:number):boolean{
 if(!text||!Number.isFinite(characterOffset)||characterOffset<=0)return false;
 const pos=Math.min(text.length,Math.floor(characterOffset));
 if(pos===text.length)return true;
 // Native word boundary offsets point at the START of the next word.
 // Never stop in the middle of that word or on an arbitrary elapsed timer.
 if(!/[\s,.!?;:]/u.test(text[pos-1]||"")||
    !/[\p{L}\p{N}]/u.test(text[pos]||""))return false;
 const previous=text.slice(0,pos).trimEnd().match(/\S+$/u)?.[0]?.toLowerCase()||"";
 return !/^(?:mr|mrs|ms|dr|prof|st|vs|etc)\.$/.test(previous);
}
/** Longer speaking turns and corrections deserve breathing room before
 * committing. UI may show provisional visuals during the full window.
 * No silent auto-submit of an ambiguous rambling transcript.
 */
export function hudHudAdaptiveSubmitPauseMs({words=0,corrections=0,explicitSend=false}:
 {words?:number;corrections?:number;explicitSend?:boolean}):number{
 if(explicitSend)return 0;
 const base=words>65?3000:words>24?2600:words>8?2100:1800;
 return Math.min(3500,base+Math.min(3,Math.max(0,corrections))*250);
}
export type HudHudCheckIn="none"|"listening"|"review";
/** A brief gentle check-in is permitted only after genuine silence. This
 * method never invokes TTS while the user is speaking or HudHud is mid-sentence.
 */
export function hudHudCheckInDecision({
 userSpeaking,assistantSpeaking,quietMs,interrupted,complexDraft,alreadyCheckedIn=false
}:{
 userSpeaking:boolean;assistantSpeaking:boolean;quietMs:number;
 interrupted:boolean;complexDraft:boolean;alreadyCheckedIn?:boolean
}):HudHudCheckIn{
 if(userSpeaking||assistantSpeaking||alreadyCheckedIn||!interrupted)return "none";
 if(complexDraft&&quietMs>=2800)return "review";
 if(quietMs>=2000)return "listening";
 return "none";
}

/** A simple grammatically correct introduction for verified media.
 * A caption/title is not evidence that an image actually depicts the subject.
 * Keep this phrasing downstream of source/semantic verification.
 */
const countable=new Set([
 "cat","dog","whale","elephant","giraffe","panda","gorilla","hyena",
 "cheetah","lion","tiger","fox","rabbit","eagle","horse","bird",
 "octopus","apple","grape","car","tree","flower","bear","butterfly"
]);
const irregularPlural:Record<string,string>={fox:"foxes",butterfly:"butterflies",octopus:"octopuses"};
const strippedSubject=(raw:string)=>raw.trim().replace(/^(?:show\s+me\s+)?(?:real\s+)?(?:photos?|pictures?|images?)\s+of\s+/i,"")
 .replace(/[.!?]+$/,"").replace(/\s+/g," ").slice(0,100);
function mediaNoun(subject:string,plural=false):string|null{
 const phrase=strippedSubject(subject);
 if(!phrase||/\b(?:password|account|email|address|private|secret|ssn)\b/i.test(phrase))return null;
 const word=phrase.toLowerCase();
 if(countable.has(word)){
  if(plural)return irregularPlural[word]||word+"s";
  return (/^[aeiou]/.test(word)?"an ":"a ")+word;
 }
 if(/^(?:a|an|the)\s+/i.test(phrase))return phrase;
 if(/^[a-z]+s$/i.test(phrase)&&!/^(?:higgs|news|physics)$/i.test(word))return phrase;
 if(/^[A-Z][a-zA-Z]+$/.test(phrase))return phrase; // Proper name, e.g. Makkah.
 return null; // Better a generic true introduction than incorrect grammar.
}
export function hudHudNaturalMediaIntro(kind:"featured"|"gallery"|"rundown",subject:string):string{
 const noun=mediaNoun(subject,kind==="gallery");
 if(kind==="featured")return noun?"Here's a photo of "+noun+".":"Here's a relevant photo.";
 if(kind==="gallery")return noun?"Here are photos of "+noun+".":"Here are the photos you requested.";
 return noun?"Here's a rundown on "+noun+".":"Here's a rundown of the topic.";
}
