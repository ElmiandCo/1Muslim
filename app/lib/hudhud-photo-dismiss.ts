/** The photo slideshow's dismissal policy, shared by full HudHud and
 * signed-in Search Home. Never dismiss during an active spoken scene. */
export const HUDHUD_PHOTO_IDLE_MS=8_000;
export const HUDHUD_PHOTO_FADE_MS=2_000;
export const HUDHUD_VOICE_INPUT_EVENT="1muslim:hudhud-voice-input";
export const HUDHUD_PHOTO_TOUCH_SELECTOR=[
 ".hudStoryGalleryPhoto",".hudStoryHero",".hudStoryImage",
 ".hudFocusImageButton",".hudImageInfoPanel"
].join(",");
export function isHudHudPhotoTarget(target:EventTarget|null):boolean{
 if(!target||typeof target!=="object"||!("closest" in target))return false;
 const closest=(target as {closest?:(selector:string)=>Element|null}).closest;
 return typeof closest==="function"&&Boolean(closest.call(target,HUDHUD_PHOTO_TOUCH_SELECTOR));
}
