/** Decide whether a physical key can start a HudHud draft. Do not steal
 * shortcuts, composition, or typing from another editable control. */
export function isHudHudDirectTypingKey(event:{
 key:string;defaultPrevented:boolean;isComposing?:boolean;
 ctrlKey:boolean;altKey:boolean;metaKey:boolean;
}):boolean{
 return !event.defaultPrevented&&!event.isComposing&&!event.ctrlKey&&!event.altKey&&!event.metaKey
  &&event.key.length===1;
}
