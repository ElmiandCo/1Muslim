/** Resolve only an unmistakable conversational greeting locally. Other
 * questions keep the normal contextual HudHud route and safety checks. */
export function hudHudQuickGreeting(input:string):string|null{
 const text=input.toLowerCase().replace(/[.,!?;:]+/g," ").replace(/\s+/g," ").trim();
 if(/^(?:thanks(?: so much)?|thank you(?: so much)?)$/.test(text))return "You’re welcome.";
 if(/^(?:that makes sense|got it|i understand)$/.test(text))return "Okay.";
 if(!/^(?:(?:hey|hi|hello|salaam|assalamu alaikum)\s+)?(?:(?:hudhud|hud hud)\s+)?(?:how\s+(?:are\s+you(?:\s+doing)?|you\s+doing|is\s+it\s+going)|what'?s\s+up)$/.test(text))return null;
 return "Alhamdulillah, I'm ready to help. How are you doing?";
}
