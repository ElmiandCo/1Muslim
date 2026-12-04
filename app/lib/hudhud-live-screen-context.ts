/** Home media awareness: only the photo THIS client currently renders.
 * Never reads the whole screen, camera, microphone or another app. No
 * persistence, no external service, no fabricated visual understanding.
 */
export type HudHudVisibleScene={
 imageUrl:string;pageUrl:string;title:string;source:string;
};
let visible:{scene:HudHudVisibleScene;owner:string}|null=null;

export function setHudHudVisibleScene(owner:string,scene:HudHudVisibleScene|null){
 if(!scene){if(visible?.owner===owner)visible=null;return}
 if(!/^https:\/\//.test(scene.imageUrl)||!/^https:\/\//.test(scene.pageUrl))return;
 visible={owner,scene};
}
export function currentHudHudVisibleScene():HudHudVisibleScene|null{
 return visible?.scene||null;
}
/** Exact simple screen-reference questions can be answered from the displayed
 * image's real source title instantly, without starting a redundant search.
 * Never claim full-screen vision or guess details outside the source caption.
 */
export function hudHudAnswerVisibleScene(text:string,scene=currentHudHudVisibleScene()):
 {answer:string;photo:HudHudVisibleScene|null}|null{
 const normalized=text.trim().replace(/\s+/g," ").slice(0,240);
 if(!/^(?:hey\s+(?:hud\s?hud|hudhud)[, ]+)?(?:do you see|can you see|are you seeing|what do you see|what(?:'s| is) (?:on|in) (?:the|my) (?:screen|picture|photo|image)|look at (?:this|the) (?:photo|picture|image)|see (?:this|the) (?:photo|picture|image))\b/i.test(normalized))return null;
 if(!scene)return {answer:"I can describe the image HudHud is displaying, but I can't see your entire screen. Tell me what you want to examine.",photo:null};
 const subject=scene.title.trim().replace(/[<>\r\n]/g," ").slice(0,94);
 const wording=subject?"Yes, I can see the photo I'm showing. It's labeled “"+subject+".” What would you like to know about it?":
  "Yes, I can see the photo HudHud is displaying. What would you like to know about it?";
 return {answer:wording,photo:scene};
}
