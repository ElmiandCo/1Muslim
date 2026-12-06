/**
 * Immediate speech-to-search acknowledgement. Keep responses compact, accurate
 * and source-neutral. This never promises a fetched photo before it exists.
 */
const unsafe=/\b(?:password|passcode|bank|account|medical|health|ssn|social security|home address|private|confidential|secret)\b/i;
export function hudHudSearchAcknowledgement(raw,mode="hudhud"){
 const text=String(raw||"").replace(/\s+/gu," ").trim();
 if(mode==="chat"||!text||unsafe.test(text))return "";
 const photo=text.match(/\b(?:show|find|search(?: for)?|look(?: up)?|give me|see)\s+(?:me\s+)?(?:real\s+)?(?:photos?|pictures?|images?)\s+(?:of|from)\s+([^.!?]{2,70})/i);
 if(photo){
  const subject=photo[1].trim().replace(/\b(?:please|right now)\b/ig,"").trim().slice(0,54);
  if(subject)return "Okay, you want to see photos of "+subject+". I'm searching for a reliable image now.";
 }
 return /\b(?:search|find|look up|photos?|pictures?|images?)\b/i.test(text)
  ?"Okay, I'm looking for the best available source now."
  :"Okay, I'm looking into that now.";
}
export function hudHudReadyCue(){return "Yep, it's ready."}
/** Only *settled* high-confidence non-private speech uses one-second commit.
 * Unfinished, corrected, ambiguous and long turns retain the slower gate. */
export function hudHudVoiceCommitDelay({confidence,autoSubmit,words=0,corrected=false,baseMs=1800}){
 if(autoSubmit===true&&confidence==="high"&&!corrected&&words>0&&words<=25)return 1000;
 return Math.max(1000,baseMs);
}
