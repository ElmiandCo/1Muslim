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
 " MashaAllah, glad you're here. I'm HudHud. What shall we explore today?",
 " Welcome! I'm here to help you find answers, discover interesting photos, and explore 1Muslim. What are you curious about?",
 " It's good to see you. Ask me anything, or move the photo and my speech card wherever they feel comfortable.",
 " MashaAllah. Look around, make yourself at home, and ask me whatever is on your mind.",
 " Want to explore something new? Ask me a question, and I'll guide you through the answer with matching visuals.",
 " Here we are! You can move the picture and speech box around. Or just ask me a question and we'll get started."
] as const;
export function hudHudConversationalWelcome(name:string,lastVisitAt:number|null,now=Date.now()):string{
 const first=(name||"").trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{N}'-]/gu,"").slice(0,28);
 const prefix="As-salamu alaykum"+(first?", "+first:"")+".";
 const absence=hudHudElapsedWelcome(lastVisitAt,now);
 // Variation is stable for one visit but changes across days and people.
 // There is no repeated "we improved our voice" marketing script.
 const variant=(Math.floor(now/86400000)+(first?.length||0))%WELCOMES.length;
 return prefix+absence+WELCOMES[variant];
}
