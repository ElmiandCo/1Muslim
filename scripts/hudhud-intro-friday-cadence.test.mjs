import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {
 hudHudReminderKey,isHudHudReminderDue,nextFridayAfter
} from "../app/lib/hudhud-intro-cadence.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const home=read("app/search/page.tsx");
const intro=read("app/preview/shutdown/HudHudShutdownScene.tsx");
const css=read("app/preview/shutdown/shutdown-scene.css");

test("a dismissal stays quiet through Thursday and renews exactly on next local Friday",()=>{
 const wed=new Date(2026,11,2,11,10);
 const fri=new Date(2026,11,4,0,0);
 const next=nextFridayAfter(wed.getTime());
 assert.equal(next,fri.getTime());
 assert.equal(isHudHudReminderDue(new Date(2026,11,3,23,59,59),wed.getTime()),false);
 assert.equal(isHudHudReminderDue(fri,wed.getTime()),true);
 assert.equal(isHudHudReminderDue(fri,null),true);
});
test("a visitor who completed on Friday is not reminded again until the FOLLOWING Friday",()=>{
 const fri=new Date(2026,11,4,16,13);
 const next=new Date(2026,11,11,0,0);
 assert.equal(nextFridayAfter(fri.getTime()),next.getTime());
 assert.equal(isHudHudReminderDue(new Date(2026,11,10,23,59),fri.getTime()),false);
 assert.equal(isHudHudReminderDue(next,fri.getTime()),true);
});
test("corrupt or future timestamps cannot cause indefinite suppression",()=>{
 const now=new Date(2026,11,8,9,0);
 assert.equal(nextFridayAfter(0),null);
 assert.equal(nextFridayAfter(Number.NaN),null);
 assert.equal(isHudHudReminderDue(now,now.getTime()+86400000),true);
 assert.equal(isHudHudReminderDue(now,-1),true);
});
test("weekly dismissal is per local user; browser visitor has separate storage",()=>{
 assert.notEqual(hudHudReminderKey("alice"),hudHudReminderKey("bob"));
 assert.notEqual(hudHudReminderKey("alice"),hudHudReminderKey(null));
 assert.match(hudHudReminderKey(null),/guest$/);
 assert.doesNotMatch(hudHudReminderKey("alice"),/password|token/);
});
test("Search Home does not interrupt a visitor again until due; paid Unlocked members bypass",()=>{
 assert.match(home,/isHudHudReminderDue\(now,last\)/);
 assert.match(home,/readHudHudReminderDismissal\(key\)/);
 assert.match(home,/markHudHudReminderDismissed\(introReminderKey\)/);
 assert.match(home,/const \[accountUserId,setAccountUserId\]=useState<string\|null>\(null\)/);
 assert.match(home,/fetch\("\/api\/stripe\/status",\{cache:"no-store",credentials:"same-origin"\}\)/);
 assert.match(home,/status\.unlocked===true\?"done":"open"/);
 assert.match(home,/if\(!r\.ok\)return \{unlocked:true\}/);
 assert.match(home,/params\.get\("intro"\)==="0"/);
 assert.match(home,/onWelcomeReached=\{rememberIntroCompletion\}/);
 assert.match(home,/weeklyReminder=\{weeklyReminder\}/);
});
test("reaching bright white welcome records the weekly snooze before navigation",()=>{
 assert.match(intro,/if\(phase==="unlocked"&&!welcomeRecorded\.current\)/);
 assert.match(intro,/onWelcomeRef\.current\?\.\(\)/);
 assert.match(intro,/Friday check-in · No payment needed to continue/);
 assert.match(css,/\.hsDemo\.hs-open\{background:#fff!important/);
 assert.match(css,/\.hsDemo\.hs-open \.hsBackdropCinematic\{opacity:0!important/);
 assert.match(css,/\.hsWeeklyNotice\{/);
 assert.doesNotMatch(intro,/Notification\.requestPermission\(|new Notification\(/);
});
