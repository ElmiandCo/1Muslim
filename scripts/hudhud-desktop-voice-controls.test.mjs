import test from "node:test";
import assert from "node:assert/strict";
import {isHudHudDirectTypingKey} from "../app/lib/hudhud-desktop-typing.ts";
import {HUDHUD_VOICE_SPEEDS,normalizeHudHudVoiceSpeed,hudHudVoiceSpeedKey,readHudHudVoiceSpeed,saveHudHudVoiceSpeed,setHudHudVoiceAccount} from "../app/lib/hudhud-voice-speed.ts";

const key=(overrides={})=>({key:"a",defaultPrevented:false,isComposing:false,ctrlKey:false,altKey:false,metaKey:false,...overrides});

test("direct desktop typing respects shortcuts, composition and nonprintable keys",()=>{
 assert.equal(isHudHudDirectTypingKey(key()),true);
 assert.equal(isHudHudDirectTypingKey(key({key:" "})),true);
 for(const blocked of [{key:"Enter"},{key:"Backspace"},{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{defaultPrevented:true}]){
  assert.equal(isHudHudDirectTypingKey(key(blocked)),false,JSON.stringify(blocked));
 }
});
test("voice speed accepts only the five supported rates",()=>{
 assert.deepEqual([...HUDHUD_VOICE_SPEEDS],[1,1.25,1.5,1.75,2]);
 for(const speed of HUDHUD_VOICE_SPEEDS)assert.equal(normalizeHudHudVoiceSpeed(String(speed)),speed);
 for(const invalid of [0,0.9,2.5,NaN,"bad",null])assert.equal(normalizeHudHudVoiceSpeed(invalid),1);
});
test("member and guest voice speed storage is isolated",()=>{
 const values=new Map();
 const old=globalThis.window;
 globalThis.window={localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},dispatchEvent:()=>{}};
 const CustomEventBackup=globalThis.CustomEvent;
 globalThis.CustomEvent=class CustomEvent{constructor(type,options){this.type=type;this.detail=options?.detail}};
 try{
  setHudHudVoiceAccount(null);assert.equal(saveHudHudVoiceSpeed(1.5),1.5);
  setHudHudVoiceAccount("member-one");assert.equal(saveHudHudVoiceSpeed(2),2);
  setHudHudVoiceAccount("member-two");assert.equal(readHudHudVoiceSpeed(),1);
  saveHudHudVoiceSpeed(1.75);
  setHudHudVoiceAccount("member-one");assert.equal(readHudHudVoiceSpeed(),2);
  assert.equal(readHudHudVoiceSpeed(null),1.5);
  assert.notEqual(hudHudVoiceSpeedKey(null),hudHudVoiceSpeedKey("member-one"));
 }finally{
  setHudHudVoiceAccount(null);
  if(old===undefined)delete globalThis.window;else globalThis.window=old;
  if(CustomEventBackup===undefined)delete globalThis.CustomEvent;else globalThis.CustomEvent=CustomEventBackup;
 }
});
