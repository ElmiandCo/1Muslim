/** Only explicit imperatives to change the whole 1Muslim experience
 * enter the Director review screen. Ordinary HudHud requests remain chats.
 * No global change is ever enacted by the parser itself.
 */
export function parseHudHudDirectorDirective(value:string):string|null{
 const text=value.trim().replace(/^(?:hey[,\s]+)?hud[\s-]?hud[,\s:]+/i,"").trim();
 if(text.length<12||text.length>900)return null;
 const trigger=/^(?:for everyone[,\s]+|for all (?:users|members)[,\s]+|from now on[,\s]+|(?:make|teach|change|set|configure|adjust|tell|instruct|update)\b)/i;
 const scope=/\b(?:for everyone|for all (?:users|members)|every(?:one|body) on 1muslim|globally|across (?:the whole )?(?:1muslim|the platform))\b/i;
 if(!trigger.test(text)||!scope.test(text))return null;
 return text.replace(/[\u0000-\u001f]/g," ").replace(/\s+/g," ").trim();
}
