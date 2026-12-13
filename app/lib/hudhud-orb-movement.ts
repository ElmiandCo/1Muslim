/** Complete local movement instructions only; no inferred emotions or web search. */
export type HudHudMovement="roam"|"nearby"|"fixed";
export function hudHudOrbMovementIntent(input:string):HudHudMovement|null{
 if(!input||input.length>260)return null;
 let q=input.toLowerCase().replace(/[’‘]/g,"'").replace(/[,.!]+/g," ").replace(/\s+/g," ").trim();
 if(/[?:"“”]/.test(q))return null;
 for(let i=0;i<8;i++){
  const next=q.replace(/^(?:(?:hey|hi|hello|hud\s*hud|so|well|yeah|yes|okay|ok|alright|all right|actually|now|please|it's okay|it's ok|it is okay|it is ok|its okay|its ok|that's okay|that's ok|that's fine|that's alright|that's all right|no worries|don't worry)\s+)/,"");
  if(next===q)break;q=next;
 }
 q=q.replace(/\s+(?:please|thanks|thank you|again|now|for now|if you want|as you like)$/,"").trim();
 const free=/^(?:(?:you (?:can|may|are free to|have permission to)|feel free to|go ahead and|to|i (?:allow|permit) you to)\s+)?(?:move around(?: freely)?|roam(?: around| freely)?|fly around(?: freely)?|move freely|fly freely|move (?:up and down|down and up)|go (?:up and down|down and up)|move (?:around|across|between|through) (?:both (?:screens|panels|panes|cards)|the (?:two|upper and lower) (?:screens|panels|panes|cards))|(?:move|fly|roam) (?:wherever|anywhere)(?: you (?:want|like))?|resume (?:free movement|roaming)|(?:unpin|release) (?:yourself|the orb))$/;
 if(free.test(q)||/^(?:you (?:don't|do not) have to stay (?:here|there|in one place)|no need to stay (?:here|there|in one place))$/.test(q))return "roam";
 if(/^(?:(?:you can|you may|please|to)\s+)?(?:stay|hover|hang out|move around) (?:around (?:here|there|this area|that area)|near (?:here|there|this spot|that spot)|nearby|in this area|in that area|close (?:to here|to there|by))$/.test(q)||/^(?:you can )?(?:move|roam) around a little (?:here|there)$/.test(q))return "nearby";
 if(/^(?:(?:you can|you may|please|to)\s+)?(?:stay|stop moving|remain|hold (?:your )?position|keep (?:your )?position|(?:don't|do not) move(?: around)?)(?: (?:right |exactly )?(?:here|there|in this spot|in that spot|where you are))?$/.test(q))return "fixed";
 return null;
}
export function hudHudMovementAcknowledgment(mode:HudHudMovement,waiting=false){
 if(mode==="roam")return waiting?"Thanks. I’ll roam between both panels when this focused view closes.":"Thanks. I’ll move freely between both panels again.";
 if(mode==="nearby")return waiting?"I’ll stay nearby when we return to the presentation.":"Sure. I’ll stay around this area and move gently nearby.";
 return waiting?"I’ll hold my position when we return to the presentation.":"Of course. I’ll stay right here until you move me or let me roam.";
}
