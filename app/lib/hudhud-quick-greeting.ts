/** Resolve unmistakable greetings and first-party identity questions locally. Other
 * questions keep the normal contextual HudHud route and safety checks. */
export function hudHudQuickGreeting(input:string):string|null{
 const text=input.toLowerCase().replace(/[.,!?;:]+/g," ").replace(/\s+/g," ").trim();
 const address=text.replace(/^(?:hey |hi |hello )?hud ?hud(?: |$)/,"").replace(/ hud ?hud$/,"");
 // A complete assistant-identity question is a first-party conversation,
 // not an image-search subject named "you". Keep this anchored: requests
 // about a third party or a separate action must continue normally.
 const self=address.replace(/[’‘]/g,"'").replace(/^(?:hey |hi |hello )/,"").replace(/^please /,"").replace(/ please$/,"");
 if(/^(?:who are you|what are you|what is your name|what's your name|introduce yourself|tell me (?:a little |more )?about (?:you|yourself)|(?:can|could|would) you tell me (?:a little |more )?about (?:you|yourself)|i (?:wanna|want to|would like to|need to) (?:know|learn) (?:a little |more )?about (?:you|yourself)|what (?:can|could) you do(?: for me)?|how can you help(?: me)?|what (?:are your capabilities|do you do))$/.test(self))
  return "I’m HudHud, the AI assistant on 1Muslim.Live. I can answer questions, explain topics with visual presentations, help you explore the Qur’an, and guide you to features on the platform. What would you like to explore?";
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
