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

export function isHudHudGameLaunchRequest(raw:string):boolean{
 const text=raw.toLowerCase().replace(/[’']/g,"'").replace(/[^\p{L}\p{N}.'\s-]/gu," ").replace(/\s+/g," ").trim();
 const name=/(?:1\s*muslim(?:\.live)?|one[\s-]+muslim(?:\.live)?|keemy(?:'s)?[\s-]+adventure)/;
 if(!name.test(text))return false;
 // A named game request may omit the verb ("One Muslim game").
 if(/^(?:(?:the|our|a)\s+)?(?:1\s*muslim(?:\.live)?|one[\s-]+muslim(?:\.live)?|keemy(?:'s)?[\s-]+adventure)\s+(?:game|world|adventure(?:\s+world)?)[.!?]*$/.test(text))return true;
 const commands=/(?:\b(?:play|open|start|launch|enter|load|try|explore)\b|\btake\s+me\s+(?:to|into)\b|\bi\s+want\s+to\s+play\b)/;
 const namedGame=/(?:1\s*muslim(?:\.live)?|one[\s-]+muslim(?:\.live)?)\s+(?:game|adventure(?:\s+world)?|world)\b|keemy(?:'s)?[\s-]+adventure(?:\s+world)?\b/;
 if(/\b(?:don't|do not|can't|cannot|won't|stop|avoid)\s+(?:\w+\s+){0,3}(?:play|open|start|launch)\b/.test(text))return false;
 return commands.test(text)&&namedGame.test(text)&&!/^\s*(?:why|how|what|when|where|who|tell|explain|describe)\b/.test(text);
}
export function launchHudHudGame():void{
 if(typeof window!=="undefined")window.dispatchEvent(new Event(HUDHUD_GAME_OPEN_EVENT));
}
export function sendHudHudGameControl(control:HudHudGameControl):void{
 if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent<HudHudGameControl>(HUDHUD_GAME_CONTROL_EVENT,{detail:control}));
}
