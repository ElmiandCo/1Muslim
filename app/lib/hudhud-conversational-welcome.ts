/** Short, truthful, rotating Home greetings for HudHud.
 * Avoid claiming a microphone test or repeatedly narrating product upgrades.
 * Only the current browser's prior visit can inform an absence reference.
 */
export function hudHudElapsedWelcome(lastVisitAt:number|null,now=Date.now()):string{
 if(lastVisitAt===null||!Number.isFinite(lastVisitAt)||lastVisitAt>now)return "";
 const days=Math.floor((now-lastVisitAt)/86400000);
 if(days<2)return "";
 if(days===2)return " It's been about two days since you last stopped by.";
 if(days<14)return " Welcome back after about "+days+" days.";
 if(days<45)return " Welcome back. It's been a few weeks.";
 return "";
}
const WELCOMES=[
 " Hey, what's going on? I'm HudHud. Got something interesting on your mind?",
 " Good to see you! What's the story today? Let's hear it.",
 " MashaAllah, you're here! What's one thing you're curious about?",
 " Hey, welcome back. Tell me what you're thinking; I'm listening when you turn on the mic.",
 " MashaAllah, a fresh day and a fresh question. What should we dive into?",
 " Hey there! Want to explore something surprising together?"
] as const;
export function hudHudConversationalWelcome(name:string,lastVisitAt:number|null,now=Date.now()):string{
 const first=(name||"").trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{N}'-]/gu,"").slice(0,28);
 const day=Math.floor(now/86400000);
 const greeting=day%3===0?
  "As-salamu alaykum wa rahmatullahi wa barakatuh":
  "As-salamu alaykum";
 // First spoken words are English; keep the signature Islamic greeting.
 const prefix="Hello! "+greeting+(first?", "+first:"")+".";
 const absence=hudHudElapsedWelcome(lastVisitAt,now);
 // Variation is stable for one visit but changes across days and people.
 // There is no repeated "we improved our voice" marketing script.
 const variant=(Math.floor(now/86400000)+(first?.length||0))%WELCOMES.length;
 return prefix+absence+WELCOMES[variant];
}
