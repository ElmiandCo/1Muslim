import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("guest landing always uses the approved public Search Home instead of payment takeover",()=>{
 const page=read("app/search/page.tsx");
 const guest=read("app/search/SearchGuestLanding.tsx");
 assert.match(page,/if\(account==="guest"\)\{setChoiceForAccount\("guest"\);setAccessChoice\("done"\);return\}/);
 assert.doesNotMatch(page,/<HomeHudHudAccessGate/);
 assert.match(page,/if\(account==="member"&&!showAuth&&!fullResultsOpen\)return <HomeIntroBoundary/);
 assert.match(page,/if\(account==="guest"&&!showAuth&&homeMode\)return <HomeIntroBoundary[\s\S]*?<SearchGuestLanding/);
 assert.match(guest,/smhPage dsPage dsHomeMode smhEditorialFit smhGuestMemberParity/);
 assert.match(guest,/<SearchFeatureRails layout="editorial"/);
 assert.match(guest,/<SearchGuestHudHudHome/);
});

test("guest Home disables BOTH draggable cards, their persisted positions and overlay grips",()=>{
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const overlay=read("app/components/HudHudLayeredPresentation.tsx");
 const hook=read("app/components/useHudHudCardPositions.ts");
 assert.match(guest,/forceCommandCenter allowCardDrag=\{false\}/);
 assert.match(stack,/useHudHudCardPositions\(dragStorageKey,allowCardDrag\)/);
 assert.match(stack,/data-card-drag-enabled=\{allowCardDrag\?"true":"false"\}/);
 assert.match(stack,/\{allowCardDrag&&<button \{\.\.\.drag\.gripProps\("media"\)\}/);
 assert.match(stack,/\{allowCardDrag&&<button \{\.\.\.drag\.gripProps\("text"\)\}/);
 assert.match(stack,/cardDrag=\{drag\} allowCardDrag=\{allowCardDrag\}/);
 assert.match(overlay,/\{allowCardDrag&&<button \{\.\.\.drag\.gripProps\("media"\)\}/);
 assert.match(overlay,/\{allowCardDrag&&<button \{\.\.\.drag\.gripProps\("text"\)\}/);
 assert.match(hook,/useHudHudCardPositions\(storageKey:string,enabled=true\)/);
 assert.match(hook,/if\(enabled\)try\{/);
 assert.match(hook,/if\(!enabled\)return; \/\/ Guests keep natural scrolling/);
 assert.match(hook,/if\(!enabled\)return \{\}; \/\/ No persisted position/);
});

test("guest photo still swipes and scrolls, while signed-in Home preserves magnetic editing",()=>{
 const css=read("app/search/search-guest-member-parity.css");
 const member=read("app/search/SearchMemberHome.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(css,/data-card-drag-enabled="false"[\s\S]*?touch-action:pan-y/);
 assert.match(css,/data-card-drag-enabled="false"\] \.hldDragGrip\{\s*display:none!important/);
 assert.match(stack,/onTouchEnd=\{event=>\{const touch=event.changedTouches\[0\]/);
 assert.match(member,/<SearchHudHudCardStack line=\{cardReply\}/);
 assert.doesNotMatch(member,/allowCardDrag=\{false\}/);
});
