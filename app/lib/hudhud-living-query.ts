import {imageQueryFromHudHud} from "./hudhud-presentation.ts";

const filler=/^(?:(?:u+h+|u+m+|erm+|hmm+|you know)[,.\s]+)+/i;
const reset=/\b(?:never\s*mind|scratch that|forget that|change (?:the )?(?:subject|topic) to|new topic|no[,\s]+i mean|no wait|i meant?)[,;:.!?\s]+/gi;
const action=/^(?:please\s+)?(?:show me|tell me|find|explain|search for|look up|compare|open|read|what|where|why|how|can you|who)\b/i;
const privateTerms=/\b(?:my|our|private|personal|password|passcode|account|address|email|medical|credit card|secret|ssn|api key)\b|https?:\/\//i;

/** Keep corrections local. The original transcript stays with the recognizer.
 * Ordinal edits, quoted language and unfinished cancellations have their own owners. */
export function latestSpokenTopic(input:string){
 const value=input.trim().replace(/\s+/gu," ").replace(filler,"")
  .replace(/^(show me|find|search for|tell me about|look up|explain)[,\s]+(?:um+|uh+|erm+)[,\s]+/i,"$1 ");
 if(/["“”]|\b(?:means?|define|definition of|phrase|translate|spell|lyrics|call(?:ed)?|say|saying|title)\s+(?:of\s+)?(?:never\s*mind|scratch that|forget that)\b/i.test(value))return value;
 // A title, quotation or grammatical object isn't a cancellation. In
 // unpunctuated recognition require an independent restart or repeated subject.
 const terminal=value.match(/^(.+?)[,\s]+(never\s*mind|scratch that|forget that)[.!?]*$/i);
 if(terminal&&/^(?:show me|find|explain|search for|colou?r)\s+\S/i.test(terminal[1])&&
    !/\b(?:of|about|to|called|titled|named|for|the|album|word|phrase|song|say|does|means?)$/i.test(terminal[1]))
  return "never mind";
 const cut=[...value.matchAll(reset)].at(-1);
 if(!cut||cut.index===undefined)return value;
 const before=value.slice(0,cut.index).trim();
 const next=value.slice(cut.index+cut[0].length).replace(filler,"").trim();
 if(/^what (?:do|does|did)\b/i.test(before)&&/^mean\b/i.test(next))return value;
 if(!next||/^(?:the\s+)?(?:first|second|third|fourth|last|that|it|part|one|what i said)\b/i.test(next))return value;
 const repeat=next.match(/^(.{1,85}?)[,;:.!?\s]+(show me|find|explain|tell me about|look up|search for)\s+(.+)$/i);
 const boundary=/[,;:.!?]$/.test(before)||/[,;:.!?]/.test(cut[0]);
 const deliberate=/^(?:change (?:the )?(?:subject|topic) to|no wait|no[,\s]+i mean)/i.test(cut[0])||
  /^i mean/i.test(cut[0])&&/^(?:show me|find|search for|tell me about)\s+\S/i.test(before);
 if(!boundary&&!deliberate){
  if(/\b(?:about|of|to|called|titled|named|for|how|album|word|phrase|the|song|say|does|means?)$/i.test(before))return value;
  if(!action.test(next)&&!repeat&&!/^colou?r\s+\S/i.test(before))return value;
 }
 if(repeat&&repeat[1].toLowerCase()===repeat[3].replace(/[.!?]+$/,"").toLowerCase()){
  const [,subject,verb]=repeat;
  if(/^show me$/i.test(verb)&&!privateTerms.test(subject)&&!/^(?:images?|pictures?|photos?|the|my|how|what|where|why|a|an)\b/i.test(subject))
   return "show me images of "+subject;
  return verb+" "+repeat[3];
 }
 if(!action.test(next)&&!/^(?:i|we|you|could|would|please|can|do|is|are)\b/i.test(next)&&!privateTerms.test(next)&&next.length<=85&&
    /^(?:no|i mean)/i.test(cut[0])&&/^(?:show me|find|search for) (?:images|photos|pictures) of /i.test(before))
  return "show me images of "+next;
 return next;
}

const wake=/^(?:(hey|hello|okay|ok)[,\s]+)?(head[ -]head|hood[ -]hood|hud[ -]hud|heart)(?=$|[\s,.:!?])/i;
const wakeCommand=/^(?:stop|wait|pause|listen|hold on|show me|tell me|look up|search for|open|can you|are you there|are you listening)\b/i;
export function correctWakeWord(input:string,confidence=0){
 const text=input.trim(),match=wake.exec(text);
 if(!match||!Number.isFinite(confidence)||confidence>1)return text;
 const rest=text.slice(match[0].length).replace(/^[\s,.:!?]+/,"");
 const command=wakeCommand.test(rest);
 if(rest&&!command)return text;
 // "Heart" is a common noun. A greeting AND an addressed command must agree.
 if(/^heart$/i.test(match[2])&&!(match[1]&&command&&confidence>=.9))return text;
 const threshold=command||match[1] ? .8 : .94;
 if(confidence<threshold)return text;
 return "HudHud"+(rest?", "+rest:"");
}

/** Use only the confidence of the first unconsumed, non-echo segment.
 * A high score from a subsequent noun must not authenticate a wake word. */
export function wakeConfidence(parts:{text:string;confidence?:number}[],fresh:string){
 let length=0;
 for(let i=parts.length-1;i>=0;i--){
  length+=parts[i].text.trim().length+(length?1:0);
  if(length>=fresh.length)return parts[i].confidence??0;
 }
 return 0;
}

export function queryProgress(query:string){
 const text=query.replace(/^(?:(?:hey\s+)?hud\s?hud[,\s]+)?(?:please\s+)?/i,"").replace(/[.!?]+$/,"").trim();
 if(!text||privateTerms.test(text)||text.length>150)return "Preparing your answer";
 const photo=imageQueryFromHudHud(text);
 if(photo)return "Searching for images of "+photo;
 const steps:[RegExp,string][]=[
  [/^compare\s+/i,"Comparing "],[/^open\s+/i,"Opening "],[/^explain\s+/i,"Explaining "],
  [/^(?:look up|find|search for|tell me about)\s+/i,"Looking up "],
  [/^(?:read|recite)\s+/i,"Preparing to read "]
 ];
 for(const [prefix,label] of steps)if(prefix.test(text))return label+text.replace(prefix,"");
 return "Looking up "+text;
}
