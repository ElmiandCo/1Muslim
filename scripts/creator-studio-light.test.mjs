import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const page=read("app/create/page.tsx"),css=read("app/create/creator-studio.module.css"),orb=read("app/components/HudHudChatLauncher.tsx");
test("Creator Studio has four content options and routes Pulse to the existing composer",()=>{
 for(const label of ["Posts","PuLsE","Story","Live"])assert.ok(page.includes("<strong>"+label+"</strong>"));
 assert.ok(page.includes('router.push("/pulse?compose=1")'));
 assert.ok(page.includes('disabled aria-label="Live, coming soon"'));
 assert.ok(!page.includes('href="/streaming/go-live"'));
});
test("Camera is user-initiated with native capture and desktop cleanup",()=>{
 assert.ok(page.includes('accept="image/*" capture="environment"'));
 assert.ok(page.includes('accept="video/*" capture="environment"'));
 assert.ok(page.includes('onClick={openPhotoCamera}'));
 assert.ok(page.includes('navigator.mediaDevices.getUserMedia'));
 assert.ok(page.includes('capturePendingRef.current'));
 assert.ok(page.includes('streamRef.current?.getTracks().forEach(t=>t.stop())'));
 assert.ok(page.includes('addPickedFiles([new File([blob]'));
});
test("Accurate four-stage progress and review before publishing",()=>{
 assert.ok(page.includes('select:1,edit:2,post:3,share:4'));
 assert.ok(page.includes('Step {stepNumber} of {stepNames.length}'));
 assert.ok(page.includes('aria-current={index+1===stepNumber?"step":undefined}'));
 assert.ok(page.includes('else if(step==="post")setStep("share");else void publish()'));
 assert.ok(page.includes('disabled={busy||!canContinue||mode==="camera"}'));
});
test("Stories use existing story storage and authenticated ownership, posts retain canonical API",()=>{
 assert.ok(page.includes('kind==="story"?1:10'));
 assert.ok(page.includes('kind==="story"?500:2000'));
 assert.ok(page.includes('db.from("stories").insert({user_id:user.id'));
 assert.ok(page.includes('fetch("/api/community-posts"'));
 assert.ok(page.includes('kind==="story"?"stories":"studio-posts/'));
 assert.ok(page.includes('if(!user)throw Error("Sign in before publishing.")'));
});
test("White studio, reduced motion and route-local avatar suppression",()=>{
 assert.ok(css.includes('--paper:#fff'));
 assert.ok(css.includes('.stepTracker li[data-state=current]'));
 assert.ok(css.includes('@media(prefers-reduced-motion:reduce){.lightCreator'));
 assert.ok(css.includes('.lightCreator button:focus-visible'));
 assert.ok(orb.includes('if(pathname==="/create"||pathname.startsWith("/create/"))return <ProfileActivityTracker/>;'));
});
