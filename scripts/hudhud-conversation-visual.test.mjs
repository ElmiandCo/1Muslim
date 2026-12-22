import test from "node:test";
import assert from "node:assert/strict";
import {hudHudConversationVisualSubject,hudHudConversationVisualQueryAllowed,hudHudConversationVisualCaptionMatches} from "../app/lib/hudhud-conversation-visual.mjs";
test("fail closed for private and no-visual conversations",()=>{for(const [input,expected] of [["What do you think about space exploration?","space exploration spacecraft"],["Do you like tigers?","tiger wildlife"],["How do you feel about wolves?","wolf nature wildlife"],["What are your thoughts on the solar system?","solar system planets"],["Do you enjoy mountains?","mountain nature landscape"],["How are you?",""],["What do you think about my medical report on tigers?",""],["What do you think about tigers without pictures?",""],["Do you like tigers? My address is private.",""],["What do you think about my tigers?",""],["What do you think about tigers and my family?",""],["What do you think about my private account?",""],["Do you like Prophet Muhammad?",""],["Show me photos of tigers",""],["Do you like tigers https://example.com?",""]]){assert.equal(hudHudConversationVisualSubject(input),expected,input);if(expected)assert.ok(hudHudConversationVisualQueryAllowed(expected))}assert.equal(hudHudConversationVisualQueryAllowed("private"),false)});
test("reject unrelated captions",()=>{for(const [query,title,expected] of [["tiger wildlife","Bengal tiger in a forest",true],["tiger wildlife","Domestic cat in a garden",false],["tiger wildlife","Tiger Woods on a golf course",false],["tiger wildlife","Tiger shark in the sea",false],["wolf nature wildlife","Gray wolf in forest",true],["wolf nature wildlife","Wolf-like husky dog",false],["space exploration spacecraft","Astronaut on the International Space Station",true],["space exploration spacecraft","Mountain at sunset",false],["lion wildlife safari","Mountain lion",false],["lion wildlife safari","African lion on savannah",true],["private","Bengal tiger",false]])assert.equal(hudHudConversationVisualCaptionMatches(query,title),expected,title)});

import {readFileSync} from "node:fs";
test("single chat companion reuses verified fetch without changing explicit-photo recovery or narration",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const hook=read("app/search/useHudHudTopicImages.ts"),still=read("app/search/HudHudConversationStill.tsx"),stage=read("app/search/SearchHudHudCardStack.tsx"),guest=read("app/search/SearchGuestHudHudHome.tsx"),member=read("app/search/SearchMemberHome.tsx");
 assert.ok(hook.includes("return sourcePhotos(publicSubject,signal);"));
 assert.ok(hook.includes("return sourcePhotos(publicSubject,signal,false);"));
 assert.ok(still.includes("prefetchHudHudConversationStill(subject,controller.signal)"));
 assert.ok(still.includes("controller.abort()"));
 assert.ok(still.includes("await decodeHomePhoto(image,src)"));
 assert.ok(stage.includes("!conversationVisualActive&&!singleHero"));
 assert.ok(stage.includes("presentationVisible||conversationVisualActive"));
 assert.ok(stage.includes('conversationVisualActive?"conversation":(storyboard?.sceneIndex??"answer")'));
 assert.ok(guest.includes("conversationVisual.current?.line===line"));
 assert.ok(member.includes("conversationVisual.current?.line===cardReply"));
 assert.ok(member.includes('session:"member-"+member?.id'));
});
