/** Only an explicit HudHud request opens the embedded One Muslim game.
 * This helper is shared by guest dictation, guest typed input and member turns.
 * Merely mentioning games in a history, slideshow or question never launches.
 */
export const HUDHUD_GAME_OPEN_EVENT="1muslim:hudhud-game-open";
export const HUDHUD_GAME_CONTROL_EVENT="1muslim:hudhud-game-control";
export type HudHudGameControl =
 | {type:"key";key:"w"|"a"|"s"|"d"|"Space"|"ascend"|"c";down:boolean}
 | {type:"action";action:"fly"|"boost"|"fire"|"shield"|"hand"}
 | {type:"analog";x:number;y:number;active:boolean};

/** Conversational game-launch commands, with no login or paid AI call.
 * The Home has ONE featured game: generic requests therefore open that game.
 * A question ABOUT games, a quotation, or a negated/future command does not.
 * Keep this as a shared deterministic predicate for member, guest and stage.
 */
export function isHudHudGameLaunchRequest(raw:string):boolean{
 const text=raw.toLowerCase()
  .replace(/[’‘]/g,"'")
  .replace(/\b(?:wanna|wanta)\b/g,"want to")
  .replace(/\blemme\b/g,"let me")
  .replace(/\blet's\b/g,"let us")
  .replace(/\bgimme\b/g,"give me")
  .replace(/[,.!?;:]+/g," ")
  .replace(/[^\p{L}\p{N}'\s-]/gu," ")
  .replace(/\s+/g," ").trim();
 if(!text)return false;

 // "Don't play", "I don't want to play", and "not now" are not launches.
 // Negation within a command takes priority over any positive keyword.
 if(/\b(?:do not|don't|dont|never|not|stop|avoid|without|can't|cannot|won't)\s+(?:(?:really|please|want|to|me|you|us|the|a|any|game|games|one|muslim|now)\s+){0,5}(?:play|playing|open|start|launch|load|enter|run)\b/.test(text)||
    /\b(?:not now|maybe later|next time|tomorrow|someday|later on|in a while)\b/.test(text))return false;

 // Requests to explain a phrase, discuss the product or recommend a game
 // remain conversational questions; they must not switch the live media.
 if(/^(?:(?:hey|hi|hudhud|okay|ok)\s+)*(?:what|why|how|when|where|who|tell me|explain|describe|is there|are there|which|what if|if i say|when i say|i said|what happens|i wonder|i want to know|i was wondering)\b/.test(text)||
    /\b(?:if i say|when i say|how do i say|keyword to|phrase to|what does|what would happen if|how to open|how to play|how can i play|(?:can|could|would|will) you (?:please )?(?:tell|explain|describe|teach)(?: me)?(?: if| how| what| about)?)\b/.test(text))return false;

 // "One Muslim game", "the 1Muslim game" and Keemy's Adventure work alone.
 // Do not treat a bare brand mention as a command to leave HudHud.
 const branded=String.raw`(?:1\s*muslim|one\s+muslim)(?:\s+(?:dot\s+)?live)?`;
 const namedGame=String.raw`(?:${branded}\s+(?:games?|adventure(?:\s+world)?|world)|keemy(?:'s|s)?\s+adventure(?:\s+world)?)`;
 const standalone=new RegExp(String.raw`^(?:(?:hey|hudhud|okay|ok|please|the|our|a)\s+)*${namedGame}(?:\s+(?:please|now))?$`);
 if(standalone.test(text))return true;

 // The user has requested that a generic play request open the ONE available
 // game; "play music", "play Qur'an" and a specific unrelated title are not
 // game launch commands. The object must be game, something, or the brand.
 const gameObject=String.raw`(?:(?:(?:a|an|the|some|any|our|your|this|that|one|another)\s+)?(?:video\s+)?games?\b|(?:(?:the|our|a)\s+)?${namedGame}\b)`;
 const playfulObject=String.raw`(?:${gameObject}|something\b(?:\s+(?:fun|interactive|with\s+(?:me|you|us)))?)`;
 const gameVerb=String.raw`(?:open(?:\s+up)?|launch|start(?:\s+up)?|load(?:\s+up)?|enter|run|pull\s+up|bring\s+up|show\s+me)`;
 if(new RegExp(String.raw`\b${gameVerb}\s+${gameObject}`).test(text)||
    new RegExp(String.raw`\b(?:play|try)\s+${playfulObject}`).test(text)||
    new RegExp(String.raw`\b(?:i|we)\s+(?:feel\s+like|would\s+like\s+to|want\s+to)\s+playing\s+${playfulObject}`).test(text))return true;
 if(new RegExp(String.raw`\b(?:take|bring|send)\s+me\s+(?:to|into)\s+(?:(?:the|our|a)\s+)?(?:games?\b|${namedGame})`).test(text))return true;

 // "Let's play", "Can I play?", "I wanna play" and "Let me play"
 // without an object are requests, not accidental game mentions.
 const gentleTail=String.raw`(?:\s+(?:now|please|together|with\s+you|with\s+me|here|today|already|for\s+a\s+bit))?$`;
 if(new RegExp(String.raw`\b(?:let\s+us\s+play|let\s+me\s+play|(?:i|we)\s+(?:(?:really\s+)?want\s+to|would\s+like\s+to|would\s+love\s+to|feel\s+like|am\s+ready\s+to|are\s+ready\s+to)\s+play|(?:can|could|may)\s+(?:i|we)\s+(?:please\s+)?play|(?:can|could|would|will)\s+you\s+(?:please\s+)?play)${gentleTail}`).test(text))return true;

 // Natural "I want a game" / "Do you have a game we can play?" requests.
 if(/\b(?:i|we)\s+(?:want|need|would\s+like)\s+(?:a|the|some|any)\s+games?\b/.test(text))return true;
 if(/\b(?:do\s+you|have\s+you|have\s+we)\s+(?:have|got)?\s*(?:a|any|some)\s+games?\s+(?:(?:that|which)\s+)?(?:i|we)\s+can\s+play\b/.test(text))return true;
 return false;
}

export function launchHudHudGame():void{
 if(typeof window!=="undefined")window.dispatchEvent(new Event(HUDHUD_GAME_OPEN_EVENT));
}
export function sendHudHudGameControl(control:HudHudGameControl):void{
 if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent<HudHudGameControl>(HUDHUD_GAME_CONTROL_EVENT,{detail:control}));
}
