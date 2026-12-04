"use client";

import {createHudHudAiVoicePlayer} from "./hudhud-ai-voice-player";
import {hudHudVoiceEnabled} from "./hudhud-voice-preference";

/** One bounded introductory sentence can follow a user's route selection.
 * The access card may unmount, but its sound transport is intentionally
 * page-independent for this single sentence only. No microphone, chat
 * memory, or persistent audio service is created. */
type GateVoicePlayer=ReturnType<typeof createHudHudAiVoicePlayer>;
type GateVoiceSession={
 player:GateVoicePlayer;finished:Promise<boolean>;
 handedOff:boolean;started:boolean;ended:boolean;
};
let session:GateVoiceSession|null=null;

export function hudHudStartAccessWelcome(text:string,onStart:()=>void,onDone:(played:boolean)=>void){
 hudHudStopAccessWelcome();
 if(typeof window==="undefined"||!hudHudVoiceEnabled())return;
 const player=createHudHudAiVoicePlayer({allowNativeFallback:false});
 const entry:GateVoiceSession={
  player,finished:Promise.resolve(false),handedOff:false,started:false,ended:false
 };
 session=entry;
 // Called synchronously from a real button gesture where available.
 player.prime();
 entry.finished=player.play(text,()=>{
  entry.started=true;
  if(!entry.ended)onStart();
 }).then(played=>{
  entry.ended=true;
  const wasHeard=played||entry.started;
  if(session===entry)session=null;
  player.dispose();
  onDone(played);
  return wasHeard;
 }).catch(()=>{
  entry.ended=true;
  if(session===entry)session=null;
  player.dispose();
  onDone(false);
  return entry.started;
 });
}
export function hudHudStopAccessWelcome(){
 if(!session)return;
 const old=session;session=null;
 old.player.stop();old.player.dispose();
}
/** The next route is entered immediately: do NOT await synthesis or audio.
 * Keeping the session alive preserves its currently playing sample position.
 */
export function hudHudHandOffAccessWelcome(){
 if(session&&!session.ended&&hudHudVoiceEnabled())session.handedOff=true;
}
/** Returns null when no sound is in flight; otherwise allows the next page to
 * defer its own greeting until the inherited sentence finishes. */
export function hudHudWaitForAccessWelcome():Promise<boolean>|null{
 return session?.handedOff&&!session.ended?session.finished:null;
}
export function hudHudAccessWelcomeInProgress(){
 return Boolean(session&&!session.ended);
}
