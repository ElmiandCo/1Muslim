/** Complete local movement instructions only; no inferred emotions or web search. */
export type HudHudMovement="roam"|"nearby"|"fixed"|"top"|"bottom"|"left"|"right"|"center"|"top-left"|"top-right"|"bottom-left"|"bottom-right"|"edge"|"nudge-up"|"nudge-down"|"nudge-left"|"nudge-right";
export function hudHudOrbMovementIntent(input:string):HudHudMovement|null{
 if(!input||input.length>260)return null;
 let q=input.toLowerCase().replace(/[’‘]/g,"'").replace(/[-–—,.!]+/g," ").replace(/\s+/g," ").trim();
 if(/[:"“”]/.test(q))return null;
 // Polite direct requests ending in a question mark are commands too.
 // Keep embedded questions, reported speech and unrelated tasks out.
 q=q.replace(/\?+$/,"").trim();if(q.includes("?"))return null;
 for(let i=0;i<8;i++){
  const next=q.replace(/^(?:(?:hey|hi|hello|hud\s*hud|so|well|yeah|yes|okay|ok|alright|all right|actually|now|please|it's okay|it's ok|it is okay|it is ok|its okay|its ok|that's okay|that's ok|that's fine|that's alright|that's all right|no worries|don't worry)\s+)/,"");
  if(next===q)break;q=next;
 }
 q=q.replace(/\s+(?:please|thanks|thank you|again|now|for now|if you want|as you like)$/,"").trim();
 // Address the orb, not the chat drawer or the page. All expressions
 // must match the completed utterance, including the destination.
 const addressed=q.replace(/^(?:(?:can|could|would|will) you(?: please)?|i (?:want|need|would like) you to|why don't you|you(?: can| may| should| need to)?|go ahead and|feel free to|(?:the )?orb(?: please)?)\s+/,"");
 // Relative requests have smaller, bounded travel and hold the new spot.
 const nudge=addressed.replace(/^(?:(?:move|go|fly|come|shift|nudge)(?: yourself| the orb)?\s+)?/,"");
 if(/^(?:a (?:little|bit) (?:up|higher|upward|upwards)|slightly (?:up|higher|upward|upwards)|(?:up|higher|upward|upwards) a (?:little|bit)|a (?:little|bit) closer to the top)$/.test(nudge))return "nudge-up";
 if(/^(?:a (?:little|bit) (?:down|lower|downward|downwards)|slightly (?:down|lower|downward|downwards)|(?:down|lower|downward|downwards) a (?:little|bit)|a (?:little|bit) closer to the bottom)$/.test(nudge))return "nudge-down";
 if(/^(?:a (?:little|bit) (?:to the )?left|slightly (?:to the )?left|left a (?:little|bit))$/.test(nudge))return "nudge-left";
 if(/^(?:a (?:little|bit) (?:to the )?right|slightly (?:to the )?right|right a (?:little|bit))$/.test(nudge))return "nudge-right";
 if(/^(?:move|fly|go|step|get)(?: yourself| the orb)? (?:out of the way|aside|away from (?:the )?(?:text|words|captions|image|picture|controls|buttons))$/.test(addressed))return "edge";
 if(/^(?:give (?:the )?(?:text|picture|image|captions) (?:some )?(?:room|space)|clear the view)$/.test(addressed))return "edge";
 const direction=addressed.replace(/^(?:please\s+)?(?:move|go|fly|come|head|travel|stay|remain|hover|settle|position)(?:\s+yourself|\s+the orb)?\s+/,"");
 if(direction!==addressed){
  const destination=direction.replace(/^(?:back\s+)?(?:(?:to|in|at|on|into|toward|towards)\s+)?(?:the\s+)?/,"");
  const spot=destination.replace(/(?: of (?:the |this |my )?(?:screen|page|display|home(?: screen)?|presentation))$/,"");
  const corner=spot.match(/^(?:top|upper|bottom|lower) (?:left|right)(?: (?:corner|edge|side|area|section|of (?:the )?(?:panel|pane|card)))?$/);
  if(corner){
   const vertical=/^(?:top|upper)/.test(spot)?"top":"bottom";
   const horizontal=/\bleft\b/.test(spot)?"left":"right";
   return (vertical+"-"+horizontal) as HudHudMovement;
  }
  if(/^(?:left|left hand)(?: (?:side|edge|half|area|panel|pane|screen|corner))?$/.test(spot))return "left";
  if(/^(?:right|right hand)(?: (?:side|edge|half|area|panel|pane|screen|corner))?$/.test(spot))return "right";
  if(/^(?:center|centre|middle)(?: (?:of (?:the )?(?:panel|pane|card)|area|spot))?$/.test(spot))return "center";
  if(/^(?:up(?:stairs)?|up top|above|(?:top|upper)(?: (?:part|half|screen|panel|pane|card|area|section))?(?: of (?:the |this |my )?(?:screen|page|display|home(?: screen)?|presentation))?)$/.test(destination))return "top";
  if(/^(?:down(?:stairs)?|down below|below|(?:bottom|lower)(?: (?:part|half|screen|panel|pane|card|area|section))?(?: of (?:the |this |my )?(?:screen|page|display|home(?: screen)?|presentation))?)$/.test(destination))return "bottom";
 }
 // Remove only a direct request prefix, not words from a general question.
 q=/^you (?:don't|do not) have to stay\b/.test(q)?q:addressed;
 if(/^(?:freeze|hold still|stay put|stay still|don't go anywhere|do not go anywhere)$/.test(q))return "fixed";
 if(/^(?:keep moving|keep roaming|keep flying|go anywhere(?: you (?:want|like))?|fly anywhere(?: you (?:want|like))?|move around both (?:panels|screens|panes)|resume flying)$/.test(q))return "roam";
 if(/^(?:stay close|stay nearby|hover nearby|hang around here|stay in the vicinity)$/.test(q))return "nearby";
 const free=/^(?:(?:you (?:can|may|are free to|have permission to)|feel free to|go ahead and|to|i (?:allow|permit) you to)\s+)?(?:move around(?: freely)?|roam(?: around| freely)?|fly around(?: freely)?|move freely|fly freely|move (?:up and down|down and up)|go (?:up and down|down and up)|move (?:around|across|between|through) (?:both (?:screens|panels|panes|cards)|the (?:two|upper and lower) (?:screens|panels|panes|cards))|(?:move|fly|roam) (?:wherever|anywhere)(?: you (?:want|like))?|resume (?:free movement|roaming)|(?:unpin|release) (?:yourself|the orb))$/;
 if(free.test(q)||/^(?:you (?:don't|do not) have to stay (?:here|there|in one place)|no need to stay (?:here|there|in one place))$/.test(q))return "roam";
 if(/^(?:(?:you can|you may|please|to)\s+)?(?:stay|hover|hang out|move around) (?:around (?:here|there|this area|that area)|near (?:here|there|this spot|that spot)|nearby|in this area|in that area|close (?:to here|to there|by))$/.test(q)||/^(?:you can )?(?:move|roam) around a little (?:here|there)$/.test(q))return "nearby";
 if(/^(?:(?:you can|you may|please|to)\s+)?(?:stay|stop moving|remain|hold (?:your )?position|keep (?:your )?position|(?:don't|do not) move(?: around)?)(?: (?:right |exactly )?(?:here|there|in this spot|in that spot|where you are))?$/.test(q))return "fixed";
 return null;
}
export function hudHudMovementAcknowledgment(mode:HudHudMovement,waiting=false){
 if(mode.startsWith("nudge-")){
  const where=mode.slice(6);
  return waiting?`I’ll move a little ${where} when this focused view closes.`:`Sure. I’ll move a little ${where} and hold that spot.`;
 }
 if(mode==="edge")return waiting?"I’ll find a clear edge when this focused view closes.":"I’ll move toward a clear edge and leave room for the presentation.";
 if(mode==="left"||mode==="right"||mode==="center"||mode.includes("-")){
  const where=mode.includes("-")?mode.replace("-"," ")+" corner":mode==="center"?"center":" "+mode+" side";
  return waiting?`I’ll move to the ${where.trim()} when this focused view closes.`:`Sure. I’ll move toward the ${where.trim()} and stay in that area.`;
 }
 if(mode==="top"||mode==="bottom"){
  const where=mode==="top"?"upper":"lower";
  return waiting?`I’ll move to the ${where} area when this focused view closes.`:`Sure. I’ll move to the ${where} area and stay there.`;
 }
 if(mode==="roam")return waiting?"Thanks. I’ll roam between both panels when this focused view closes.":"Thanks. I’ll move freely between both panels again.";
 if(mode==="nearby")return waiting?"I’ll stay nearby when we return to the presentation.":"Sure. I’ll stay around this area and move gently nearby.";
 return waiting?"I’ll hold my position when we return to the presentation.":"Of course. I’ll stay right here until you move me or let me roam.";
}
