/** Resolve only an unmistakable conversational greeting locally. Other
 * questions keep the normal contextual HudHud route and safety checks. */
export function hudHudQuickGreeting(input:string):string|null{
 const text=input.toLowerCase().replace(/[.,!?;:]+/g," ").replace(/\s+/g," ").trim();
 const address=text.replace(/^(?:hey |hi |hello )?hud ?hud(?: |$)/,"").replace(/ hud ?hud$/,"");
 if(/^(?:(?:hey|hi|hello) )?(?:are you (?:still )?there|are you (?:still )?listening|can you hear me|you there)$/.test(address))
  return "Yes, I’m here. What’s on your mind?";
 if(/^(?:hello(?: there)?|hi(?: there)?|hey|good (?:morning|afternoon|evening))$/.test(address)||
    /^(?:hey|hi|hello) hud ?hud$/.test(text))return "Hello! What’s on your mind?";
 if(/^(?:(?:as[ -]?)?sala+m(?:u)?(?: [ae]la[iy]k[uo]m)?|السلام عليكم)[؟]?$/.test(address))
  return "Wa alaykum as-salam! How can I help?";
 if(/^(?:thanks(?: so much)?|thank you(?: so much)?)$/.test(text))return "You’re welcome.";
 if(/^(?:that makes sense|got it|i understand)$/.test(text))return "Okay.";
 if(!/^(?:(?:hey|hi|hello|salaam|assalamu alaikum)\s+)?(?:(?:hudhud|hud hud)\s+)?(?:how\s+(?:are\s+you(?:\s+doing)?|you\s+doing|is\s+it\s+going)|what'?s\s+up)$/.test(text))return null;
 return "Alhamdulillah, I'm ready to help. How are you doing?";
}
