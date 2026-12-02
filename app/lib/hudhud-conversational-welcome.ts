/** One truthful, conversational welcome, not a fake microphone diagnostic.
 * Do not infer or remember audio contents. Last visit is LOCAL browser time;
 * if unavailable, never guess how many days the member was away.
 */
export function hudHudElapsedWelcome(lastVisitAt:number|null,now=Date.now()):string{
 if(lastVisitAt===null||!Number.isFinite(lastVisitAt)||lastVisitAt>now)return "";
 const days=Math.floor((now-lastVisitAt)/86400000);
 if(days<2)return "";
 if(days===2)return " I checked your last visit on this browser. It's been about two days.";
 if(days<14)return " I checked your last visit on this browser. Looks like it's been about "+days+" days.";
 if(days<45)return " I checked your last visit on this browser. It's been a few weeks.";
 return "";
}
export function hudHudConversationalWelcome(name:string,lastVisitAt:number|null,now=Date.now()):string{
 const first=(name||"").trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{N}'-]/gu,"").slice(0,28);
 const greeting="As-salamu alaykum"+(first?", "+first:"")+". Hey, welcome back.";
 const absence=hudHudElapsedWelcome(lastVisitAt,now);
 // The statement is conditional: browser output activation is not a real
 // physical microphone / speaker test; never report one as completed.
 return greeting+absence+
  " Hmm, give me a moment. I'm getting the voice going. Okay, if you can hear me, we're connected."+
  " We've made the presentation cards more flexible. You can drag the photo and the speech cards wherever they work best for you."+
  " Ask me about something, and I'll talk you through it while the relevant photos change. What would you like to explore?";
}
