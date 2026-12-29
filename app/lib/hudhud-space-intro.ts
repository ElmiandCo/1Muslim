/** Owner-curated YouTube intro. Only broad astronomy and local-origin questions
 * belong here; never infer that the solar-system clip depicts the Big Bang. */
export const SPACE_INTRO_VIDEO_ID="hVu0MsauNNo";
export const SPACE_INTRO_END_SECONDS=44;
export function isSpaceIntroQuestion(input:string){
 if(!input||input.length>200||/\b(?:private|confidential|password|no (?:video|images?|visuals?)|without (?:video|images?|visuals?)|text[- ]only|office space|storage space|disk space|parking space|personal space|white space|space bar|space heater|space travel|space mission|space station|galaxy phone)\b/i.test(input))return false;
 const q=input.toLowerCase().replace(/[.,!?]/g," ").replace(/\s+/g," ").trim().replace(/^(?:hey )?(?:hud ?hud )?(?:(?:can|could|would) you )?(?:please )?/,"").replace(/ please$/,"");
 const broad=/^(?:(?:tell me|teach me) about|explain|what is|what's|introduce me to|i want to learn about) (?:the )?(?:outer space|space|astronomy|solar system|universe)$/;
 const subject="(?:the |our )?(?:solar system|universe|sun|earth|planets|outer space|space)";
 const origins=new RegExp("^(?:(?:show me|explain|tell me) )?how (?:did "+subject+" (?:form|begin|start|originate|come (?:into existence|to be))|(?:was|were) "+subject+" (?:formed|created|made))$");
 const pastOrigin=new RegExp("^(?:(?:show me|explain|tell me) )?how "+subject+" (?:formed|began|started|originated|was created|were created)$");
 const nounOrigin=new RegExp("^(?:(?:tell me about|explain|show me|what (?:is|was)|what do we know about) )?(?:the )?(?:formation|origin|origins|birth|beginning) of "+subject+"$");
 const where=new RegExp("^where did "+subject+" come from$");
 return broad.test(q)||origins.test(q)||pastOrigin.test(q)||nounOrigin.test(q)||where.test(q);
}
export function spaceIntroReachedEnd(seconds:number){
 return Number.isFinite(seconds)&&seconds>=SPACE_INTRO_END_SECONDS;
}
