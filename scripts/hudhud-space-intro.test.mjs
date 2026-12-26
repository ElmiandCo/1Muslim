import assert from "node:assert/strict";
import {isSpaceIntroQuestion,spaceIntroReachedEnd,SPACE_INTRO_VIDEO_ID,SPACE_INTRO_END_SECONDS} from "../app/lib/hudhud-space-intro.ts";
for(const prompt of ["Tell me about space","What is outer space?","How was the universe formed?","How did our solar system form?","How did the Sun form?","How were planets created?","Where did Earth come from?","Explain the birth of the solar system","Hey HudHud, teach me about astronomy","Show me how the solar system formed"]){
 assert.equal(isSpaceIntroQuestion(prompt),true,prompt);
}
for(const prompt of ["Open NASA map","Show me space","How big is Jupiter?","What is a black hole?","How did space travel begin?","Tell me about office space","How did the sun form? No video","How was the solar system formed without images?","How do I free disk space?","What is a space heater?","Tell me about the universe, text only"])assert.equal(isSpaceIntroQuestion(prompt),false,prompt);
assert.equal(SPACE_INTRO_VIDEO_ID,"hVu0MsauNNo");
assert.equal(SPACE_INTRO_END_SECONDS,44);
for(const time of [NaN,Infinity,-1,0,43.999])assert.equal(spaceIntroReachedEnd(time),false);
for(const time of [44,44.001,59])assert.equal(spaceIntroReachedEnd(time),true);
console.log("Space intro prompt and media-time guards passed.");
