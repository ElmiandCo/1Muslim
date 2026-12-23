/** Home media awareness: only the photo THIS client currently renders.
 * Never reads the whole screen, camera, microphone or another app. No
 * persistence, no external service, no fabricated visual understanding.
 */
export type HudHudVisibleScene={
 imageUrl:string;pageUrl:string;title:string;source:string;target?:string;
};
let visible:{scene:HudHudVisibleScene;owner:string;turn?:object|null;valid?:()=>boolean}|null=null;

export function setHudHudVisibleScene(owner:string,scene:HudHudVisibleScene|null,turn?:object|null,valid?:()=>boolean){
 if(!scene){if(visible?.owner===owner)visible=null;return}
 if(!/^https:\/\//.test(scene.imageUrl)||!/^https:\/\//.test(scene.pageUrl))return;
 visible={owner,scene,turn,valid};
}
export function currentHudHudVisibleScene():HudHudVisibleScene|null{
 return visible&&(!visible.valid||visible.valid())?visible.scene:null;
}
export function visiblePhotoFor(turn:object){
 return visible?.turn===turn?currentHudHudVisibleScene():null;
}
// A source lookup, a download and a decode can each outlast the display
// grace period. The owning stage bounds each operation and removes it on reset.
const pendingPhotos=new WeakMap<object,()=>boolean>();
export function trackHomePhotoWork(turn:object,pending:()=>boolean){
 pendingPhotos.set(turn,pending);
 return ()=>{if(pendingPhotos.get(turn)===pending)pendingPhotos.delete(turn)};
}
/** Wait only on an explicit picture request. Each distinct reply owns its
 * result, even if the next question and the provider URL are identical. */
// Allow the existing provider/download recovery to finish, but never let a
// stuck or continually rotating pending source hold the spoken reply forever.
export const HOME_PHOTO_MAX_WAIT_MS=25000;
export async function waitForHomePhoto(turn:object,current:()=>boolean,graceMs=1250,maxMs=HOME_PHOTO_MAX_WAIT_MS){
 const started=performance.now();
 const budget=Number.isFinite(maxMs)?Math.min(HOME_PHOTO_MAX_WAIT_MS,Math.max(0,maxMs)):HOME_PHOTO_MAX_WAIT_MS;
 let idleSince=started;
 while(current()&&!document.hidden){
  // The mounted stage publishes a live visibility validator after decode.
  // A URL or an unvalidated publication must never acknowledge a render.
  const now=performance.now();
  if(now-started>=budget)return "failed";
  if(visible?.turn===turn&&visible.valid&&visiblePhotoFor(turn))return "visible";
  if(pendingPhotos.get(turn)?.())idleSince=now;
  else if(now-idleSince>=graceMs)return "failed";
  await new Promise(resolve=>setTimeout(resolve,Math.min(50,Math.max(0,budget-(now-started)))));
 }
 return "cancelled";
}
export function isHudHudSceneQuestion(text:string){
 const normalized=text.trim().replace(/\s+/g," ").slice(0,240);
 return /^(?:what|which) (?:photo|image|picture)[?.! ]*$/i.test(normalized)||/^(?:hey\s+(?:hud\s?hud|hudhud)[, ]+)?(?:do you see|can you see|are you seeing|what do you see|what(?:'s| is) (?:on|in) (?:the|my) (?:screen|picture|photo|image)|what(?:'s| is) (?:in )?(?:this|that) (?:photo|picture|image)|describe (?:this|that|the) (?:photo|picture|image)|look at (?:this|the) (?:photo|picture|image)|see (?:this|the) (?:photo|picture|image))\b/i.test(normalized);
}
/** Exact simple screen-reference questions can be answered from the displayed
 * image's real source title instantly, without starting a redundant search.
 * Never claim full-screen vision or guess details outside the source caption.
 */
export function hudHudAnswerVisibleScene(text:string,scene=currentHudHudVisibleScene()):
 {answer:string;photo:HudHudVisibleScene|null}|null{
 if(!isHudHudSceneQuestion(text))return null;
 if(!scene)return {answer:"I don't have a visible image to describe right now.",photo:null};
 const subject=scene.title.trim().replace(/[<>\r\n]/g," ").slice(0,94);
 const wording=subject?"The source labels it “"+subject+".”":"The photo has no source caption.";
 return {answer:wording,photo:scene};
}

/** Answer against the frame present at submission. On guest Home the next
 * render changes the stage before the parent handles the submitted turn. */
export function captureHomeReference(text:string){
 const query=text.trim();
 const shown=hudHudAnswerVisibleScene(query);
 return shown?{query,shown}:null;
}
