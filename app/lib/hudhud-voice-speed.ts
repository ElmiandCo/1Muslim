"use client";

/** Voice playback is a per-browser, per-account preference. Guest settings do
 * not overwrite a signed-in member's setting. No audio or secrets are stored. */
export const HUDHUD_VOICE_SPEEDS=[1,1.25,1.5,1.75,2] as const;
export type HudHudVoiceSpeed=typeof HUDHUD_VOICE_SPEEDS[number];
export const HUDHUD_VOICE_SPEED_EVENT="1muslim:hudhud-voice-speed";
const STORAGE_PREFIX="1muslim:hudhud:voice-speed:";
let activeVoiceAccount:string|null=null;
/** Shared by the Home voice player and the chat routes on this browser tab. */
export function setHudHudVoiceAccount(userId:string|null){activeVoiceAccount=userId}

export function normalizeHudHudVoiceSpeed(value:unknown):HudHudVoiceSpeed{
 const numeric=typeof value==="number"?value:Number(value);
 return HUDHUD_VOICE_SPEEDS.find(speed=>speed===numeric)??1;
}
export function hudHudVoiceSpeedKey(userId:string|null):string{
 return STORAGE_PREFIX+(userId?"member:"+userId:"guest");
}
export function readHudHudVoiceSpeed(userId?:string|null):HudHudVoiceSpeed{
 if(typeof window==="undefined")return 1;
 try{return normalizeHudHudVoiceSpeed(window.localStorage.getItem(hudHudVoiceSpeedKey(userId===undefined?activeVoiceAccount:userId)))}catch{return 1}
}
export function saveHudHudVoiceSpeed(value:unknown,userId?:string|null):HudHudVoiceSpeed{
 const speed=normalizeHudHudVoiceSpeed(value);
 if(typeof window!=="undefined"){
  try{window.localStorage.setItem(hudHudVoiceSpeedKey(userId===undefined?activeVoiceAccount:userId),String(speed))}catch{}
  window.dispatchEvent(new CustomEvent(HUDHUD_VOICE_SPEED_EVENT,{detail:{speed,userId}}));
 }
 return speed;
}
