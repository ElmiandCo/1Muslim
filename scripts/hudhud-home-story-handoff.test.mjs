import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudContinuousStory,hudHudStoryVoicePosition,hudHudSafeIllustrationPrompt}
 from "../app/lib/hudhud-story-handoff.ts";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
import {buildHudHudStoryboard,planHudHudSpokenPassages} from "../app/lib/hudhud-storyboard.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("HudHud tells an entire ordinary answer in three chapters without cutting sentences",()=>{
 const text=[
  "First, a cheetah is an extremely fast big cat native to Africa.",
  "Its flexible spine helps it extend its stride.",
  "A cheetah can sprint impressively, but only for short bursts.",
  "That is because high speeds use a great deal of energy.",
  "The spots help it blend into its environment.",
  "Overall, the cheetah is built for short, remarkable sprints."
 ].join(" ");
 const parts=planHudHudSpokenPassages(text);
 assert.equal(parts.length,3);
 assert.equal(parts.map(p=>p.text).join(" "),text);
 const scenes=buildHudHudStoryboard({role:"assistant",content:text});
 assert.equal(scenes.filter(s=>s.kind==="passage").length,3);
 const take=hudHudContinuousStory(scenes);
 assert.ok(take);
 assert.equal(take.text,text);
 assert.equal(take.beats.length,3);
 const middle=take.beats[1];
 assert.deepEqual(hudHudStoryVoicePosition(take.beats,middle.start+5),{sceneIndex:middle.index,activeChar:5});
 const last=take.beats.at(-1);
 assert.deepEqual(hudHudStoryVoicePosition(take.beats,99999),{sceneIndex:last.index,activeChar:last.end-last.start});
});
test("500 ms manual photo debounce retains HudHud stage after speech until user chooses membership review",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const card=read("app/search/SearchHudHudCardStack.tsx");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 const css=read("app/search/search-hudhud-cards.css");
 const micCss=read("app/search/search-member-home.css");
 assert.match(card,/shcStableRoot/);
 assert.match(card,/data-presenting=\{presentationVisible\?"true":"false"\}/);
 assert.match(card,/const showingMembership=hasReply&&membershipChoice\.open&&membershipChoice\.line===line/);
 // Evaluate the actual visibility guard; ordering must not weaken exclusions.
 const visibility=card.match(/const presentationVisible=([^;]+);/)?.[1];
 assert.ok(visibility);
 const gates=["conversationVisualActive","hasReply","showingMembership","quickPersonActive","pendingPhoto","rapidPhotoSubject","heldColorCue","quickReaction"];
 const evaluate=Function(...gates,"line","return ("+visibility+");");
 const baseline=gates.map(name=>name==="hasReply");
 assert.equal(evaluate(...baseline,{homeVisual:"photo"}),true);
 for(const gate of gates.filter(name=>name!=="quickReaction"||visibility.includes(name))){
  const values=baseline.map((value,i)=>gates[i]===gate?!value:value);
  assert.equal(evaluate(...values,{homeVisual:"photo"}),false,gate+" must block the presentation");
 }
 assert.equal(evaluate(...baseline,{homeVisual:"unavailable"}),false);
 assert.match(card,/setMembershipChoice\(\{line,open:true\}\)/);
 assert.match(card,/setMembershipChoice\(\{line,open:false\}\)/);
 assert.match(card,/View memberships/);
 assert.doesNotMatch(card,/setTimeout\(\(\)=>setMembershipChoice\(\{line,open:true\}\),1700\)/);
 assert.match(card,/HudHud owns the presentation stage after an answer completes/);
 assert.doesNotMatch(card,/manualReview===line/);
 assert.match(card,/onPlayFrom=\{index=>\{setMembershipChoice\(\{line,open:false\}\)/);
 assert.match(card,/Review HudHud\x27s story/);
 assert.doesNotMatch(card,/setTimeout\(\(\)=>setHoldPresentation\(false\),1800\)/);
 assert.doesNotMatch(card,/if\(live\|\|reviewPresentation\|\|!hasReply\)return/);
 assert.doesNotMatch(card,/presentationVisible=hasReply&&\(live\|\|holdPresentation\|\|reviewPresentation\)/);
 assert.match(css,/\.shcStableRoot\[data-presenting="true"\]>/);
 assert.match(css,/opacity:0;visibility:hidden;pointer-events:none/);
 // Manual review alone is debounced. Live speech uses the current scene in
 // the same render; a previous turn's pending selection cannot flash onscreen.
 assert.match(layered,/hudHudVisualIndexForPresentation\(visualSelection,presentationKey,chosen,browsing,scenes\.length\)/);
 assert.match(layered,/if\(!browsing\)\{setVisualSelection\(\{presentationKey,index:chosen\}\);return\}/);
 assert.match(layered,/window\.setTimeout\(\(\)=>setVisualSelection\(\{presentationKey,index:chosen\}\),500\)/);
 assert.match(layered,/return\(\)=>window\.clearTimeout\(timer\);\s*\},\[presentationKey,chosen,browsing\]\)/);
 const {spokenPhotos:{hudHudVisualIndexForPresentation}}=hudHudMediaTestModules();
 const earlier={presentationKey:"turn-a",index:0};
 assert.equal(hudHudVisualIndexForPresentation(earlier,"turn-a",3,false,5),3);
 assert.equal(hudHudVisualIndexForPresentation(earlier,"turn-a",3,true,5),0);
 assert.equal(hudHudVisualIndexForPresentation(earlier,"turn-b",3,true,5),3);
 assert.equal(hudHudVisualIndexForPresentation(earlier,"turn-b",3,false,5),3);
 assert.equal(hudHudVisualIndexForPresentation({presentationKey:"turn-b",index:9},"turn-b",1,true,4),3);
 assert.equal(hudHudVisualIndexForPresentation(null,"turn-b",2,true,0),0);
 assert.match(layered,/const automaticPhoto=perScenePhotos\[visualIndex\]/);
 assert.match(micCss,/\.smhWelcome>\.smhVoiceLine\{/);
 assert.ok(micCss.includes("bottom:calc(53px + 11px)!important"));
 assert.match(home,/if\(!revising\)\{\s*homeImageReply\.current=null;setHomeStoryboard\(null\);setCardReply\(null\)/);
 assert.match(home,/setGalleryReplyImages\(\[\]\);setClosingIllustration\(null\);setHomeWebResults\(null\)/);
 assert.match(home,/question=\{request\?\.mode==="chat"\?""\:thinking&&cardReply\?presentationQuestion:request\?\.query\|\|""\}/);
 assert.match(home,/setPresentationQuestion\(request\?\.query\|\|""\)/);
 assert.match(home,/hudHudContinuousStory\(scenes,first\)/);
 assert.match(home,/player\.play\(continuous\.text/);
 assert.match(home,/hudHudStoryVoicePosition\(continuous\.beats,char\)/);
});
test("Generated conclusion is a clearly labeled optional consented illustration, never source evidence",()=>{
 assert.ok(hudHudSafeIllustrationPrompt("Tell me how cheetahs hunt."));
 assert.ok(hudHudSafeIllustrationPrompt("What is an electric car?"));
 assert.equal(hudHudSafeIllustrationPrompt("Where did Prophet Muhammad receive the revelation?"),null);
 assert.equal(hudHudSafeIllustrationPrompt("How is my private account?"),null);
 assert.equal(hudHudSafeIllustrationPrompt("What is a fair business contract?"),null);
 const home=read("app/search/SearchMemberHome.tsx");
 const layered=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(home,/consent\.accepted/);
 assert.match(home,/fetch\("\/api\/hudhud\/image-consent"/);
 assert.match(home,/fetch\("\/api\/hudhud\/image-generate"/);
 assert.match(home,/controller\.abort\(\)/);
 assert.match(home,/setClosingIllustration/);
 // The canvas stays clean; accessible alt and user-opened image information
 // distinguish generated media even when its title is supplied.
 const generated=layered.match(/mediaKind==="generated"&&closingIllustration\?\s*<div className="hldGeneratedArtwork">([\s\S]*?)<\/div>:/)?.[1];
 assert.ok(generated);
 assert.match(generated,/alt=\{"AI-generated illustration, not a documentary photograph\. "\+\(closingIllustration\.title/);
 assert.doesNotMatch(generated,/<span|<p|<small/);
 assert.match(layered,/photos=\{mediaKind==="generated"&&closingIllustration\?\s*\[\{src:closingIllustration\.src,title:closingIllustration\.title\|\|"HudHud illustration",\s*source:"AI-generated illustration · HudHud · not a documentary photograph"\}\]:/);
 assert.match(layered,/mediaKind==="generated"/);
});
