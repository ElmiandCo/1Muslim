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
type NetworkHints={saveData?:boolean;effectiveType?:string;downlink?:number};

/** The spoken intro also works over a lightweight title if the game is skipped. */
export function welcomeCanLoadGame(connection?:NetworkHints,reduceData=false,online=true){
 if(!online||reduceData||connection?.saveData)return false;
 if(/^(?:slow-2g|2g|3g)$/i.test(connection?.effectiveType||""))return false;
 return connection?.downlink===undefined||connection.downlink>=1.5;
}

export const welcomeDemo=" Welcome to One Muslim. I'm HudHud. Take a look at 1Shop. Discover products for everyday life. In our game, Future City, explore a living world. Open Space takes you through our solar system. Nature brings the world to your screen. Explore Qur’an verses, in Arabic and English. Meet PuLsE, where the community shares posts and ideas. Read 1News for published reporting and perspectives. Browse the web with the Halal filter for family-friendly discovery. Meet Stories by HudHud. Sign in to use the studio when account services are available. Ask me anything to begin.";
const WELCOMES=[
 " I'm HudHud. I'm learning to be more helpful. Challenge me with a question, or tell me what you'd like to explore.",
 " Good to see you! Ask me anything, or challenge me with a new perspective.",
 " MashaAllah, you're here! What's one thing you're curious about?",
 " Welcome back. Turn on the mic whenever you're ready to talk. You can challenge my answers, too.",
 " MashaAllah, a fresh day and a fresh question. What should we dive into?",
 " Hey there! Want to explore something surprising together?"
] as const;
export function hudHudConversationalWelcome(name:string,lastVisitAt:number|null,now=Date.now()):string{
 const cleaned=(name||"").normalize("NFC").trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{M}\p{N}'’-]/gu,"")||"";
 const first=Array.from(cleaned).slice(0,28).join("");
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
