import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import "./hudhud-escape-route.test.mjs";
import {parseHudHudLocalAction,hudHudOwnAvatar}
 from "../app/lib/hudhud-member-actions.ts";
import {buildHudHudStoryboard} from "../app/lib/hudhud-storyboard.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("explicit spoken and typed HudHud commands launch only fixed Messenger/DeepWatch/Profile routes",()=>{
 const cases=[
  ["HudHud, open Messenger",{kind:"navigate",href:"/messages"}],
  ["Open the Messenger app",{kind:"navigate",href:"/messages"}],
  ["Could you take me to my messages?",{kind:"navigate",href:"/messages"}],
  ["Go to direct messages",{kind:"navigate",href:"/messages"}],
  ["Please open DeepWatch",{kind:"navigate",href:"/deepwatch"}],
  ["Hey, HudHud, take me to Deep Watch",{kind:"navigate",href:"/deepwatch"}],
  ["Navigate to the DeepWatch app",{kind:"navigate",href:"/deepwatch"}],
  ["open my profile",{kind:"navigate",href:"/profile"}],
  ["go to my profile",{kind:"navigate",href:"/profile"}]
 ];
 for(const [phrase,expected] of cases)assert.deepEqual(parseHudHudLocalAction(phrase),expected,phrase);
});
test("photo intent is distinct from navigating to profile or generic image search",()=>{
 for(const phrase of ["show my profile photo","show me my avatar","HudHud, show me my profile picture",
  "Can you show me a photo of my profile?","Let me see my account photo","display my avatar"]){
  assert.deepEqual(parseHudHudLocalAction(phrase),{kind:"my-avatar"},phrase);
 }
});
test("never interpret unrelated descriptions, questions, negative commands, or untrusted URL as navigation",()=>{
 for(const phrase of ["What is DeepWatch?","I really like Messenger","How can I open Messenger?",
  "Please don't open Messenger","Show me a photo of a dog","Open https://evil.example",
  "navigate to admin","Open /messages?token=private","Why don't you go to DeepWatch?",
  "tell me about my profile photo"]){
  assert.equal(parseHudHudLocalAction(phrase),null,phrase);
 }
});

test("member profile photo is selected from own saved avatar, and no-photo uses white initials",()=>{
 const real=hudHudOwnAvatar({
  display_name:"Abdirisaq Elmi",username:"1muslim_123",
  avatar_config:{selectedAvatarUrl:"https://example.org/avatar.jpg",adminAvatarUrl:"https://example.org/old.png"}
 });
 assert.deepEqual(real,{displayName:"Abdirisaq Elmi",initials:"AE",src:"https://example.org/avatar.jpg"});
 assert.deepEqual(hudHudOwnAvatar({display_name:"Abdirisaq Elmi",avatar_config:null}),{
  displayName:"Abdirisaq Elmi",initials:"AE",src:null
 });
 assert.equal(hudHudOwnAvatar({username:"Kareem"}).initials,"KA");
 assert.equal(hudHudOwnAvatar({avatar_config:{selectedAvatarUrl:"javascript:alert(1)"}}).src,null);
 assert.equal(hudHudOwnAvatar({avatar_config:{selectedAvatarUrl:"https://user:password@example.com/x.jpg"}}).src,null);
});
test("profile scene is exclusive: no AI images, forged quotation, or unrelated web query",()=>{
 const avatar={displayName:"Abdirisaq Elmi",initials:"AE",src:null};
 const story=buildHudHudStoryboard({role:"assistant",
  content:"This is your profile photo. Tap it to edit your avatar.",profileAvatar:avatar});
 assert.deepEqual(story.map(s=>s.kind),["profile-avatar"]);
 assert.equal(story[0].avatar,avatar);
 assert.match(story[0].narration,/Tap it to edit/);
});

test("full HudHud intercepts app navigation/photo before usage quotas or remote search",()=>{
 const page=read("app/hudhud/page.tsx");
 const i=page.indexOf("const action=parseHudHudLocalAction(message)");
 const exhausted=page.indexOf("if(exhausted){setError(",i);
 const web=page.indexOf("if(isHudHudOpenSelectedWebsiteCommand(message))",i);
 const ask=page.indexOf('fetch("/api/discover/ask"',i);
 assert.ok(i>=0&&i<exhausted&&exhausted<web&&web<ask);
 assert.match(page,/router\.push\(action\.href\)/);
 assert.match(page,/saveTabNow\(\);setDraft/);
 assert.match(page,/const avatar=await loadHudHudOwnAvatar\(\)/);
 assert.match(page,/if\(!avatar\)\{setError\("Sign in/);
 assert.match(page,/profileAvatar:avatar/);
 assert.match(page,/playHudHudStoryboard\(assistantLine,target,readAloud\)/);
});
test("Search Home routes to exact first-party apps via SPA and uses local account avatar",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 const stage=read("app/profile/ProfileImmersiveStage.tsx");
 assert.match(home,/const action=parseHudHudLocalAction\(question\)/);
 assert.match(home,/router\.push\(action\.href\)/);
 assert.match(home,/mode:"profile-avatar"/);
 assert.match(home,/if\(action\?\.kind==="my-avatar"\)/);
 assert.match(home,/if\(buildHudHudStoryboard\(line\)\.length\)playHomeImageStory\(line,index\)/);
 assert.match(home,/parseHudHudPointCommand\(question\)/);
 assert.match(stage,/if\(request\.mode==="profile-avatar"\)/);
 assert.match(stage,/const profileAvatar=await loadHudHudOwnAvatar\(\)/);
 assert.match(stage,/onReplyRef\.current\?\.\(assistant\.content,assistant,next\.length-1\)/);
 const loader=read("app/lib/hudhud-own-avatar-client.ts");
 assert.match(loader,/client\.auth\.getUser\(\)/);
 assert.match(loader,/\.eq\("id",user\.id\)\.maybeSingle\(\)/);
 assert.match(loader,/data\.id!==user\.id/);
});
test("tapping displayed avatar opens existing global settings directly on Avatars, including initials fallback",()=>{
 const stage=read("app/hudhud/HudHudFocusStage.tsx");
 const css=read("app/hudhud/hudhud-storyboard.css");
 const settings=read("app/components/GlobalSettingsCanvas.tsx");
 assert.match(stage,/scene\.kind==="profile-avatar"&&<HudHudAvatarPreview/);
 assert.match(stage,/profileAvatar\?:HudHudOwnAvatar/);
 assert.match(stage,/new CustomEvent\("1muslim:open-settings",\{detail:\{section:"avatar"\}\}\)/);
 assert.match(stage,/hudStoryAvatarInitials/);
 assert.match(stage,/onError=\{event=>\{event\.currentTarget\.style\.display="none"/);
 const tiles=read("app/components/profile-settings-tiles.ts");
 assert.match(settings,/import \{profileSettingsTiles as tabs,type ProfileSettingsPanel as Panel\} from "\.\/profile-settings-tiles"/);
 assert.match(tiles,/type ProfileSettingsPanel="home"\|"hudhud"\|"profile"\|"avatar"/);
 assert.match(tiles,/\{id:"avatar",title:"Avatars"/); // avatar remains a real first-party Settings panel
 assert.match(settings,/setPanel\(target as Panel\)/);
 assert.match(settings,/SettingsEmbedContext\.Provider value=\{panel as ProfileTab\}/);
 assert.match(css,/\.hudStoryAvatarInitials/);
 assert.match(css,/\.hudStoryAvatarInitials\[hidden\]\{display:none!important\}/);
});

test("real Search, Analytics and HudHud destinations execute as fixed page actions for guests and members",()=>{
 const routes=[
  ["HudHud, open Analytics",{kind:"navigate",href:"/analytics"}],
  ["Can you show me the Analytics page?",{kind:"navigate",href:"/analytics"}],
  ["Please take me to the HudHud Command Center",{kind:"navigate",href:"/hudhud"}],
  ["I want you to open the home screen",{kind:"navigate",href:"/search"}],
  ["Show me Search",{kind:"navigate",href:"/search"}]
 ];
 for(const [question,action] of routes)assert.deepEqual(parseHudHudLocalAction(question),action,question);
 for(const question of ["What is analytics?","Should I open Analytics?","Don't go to Analytics",
  "Open https://untrusted.example", "Open admin","How do I open analytics?"]){
  assert.equal(parseHudHudLocalAction(question),null,question);
 }
 const guest=read("app/search/SearchGuestHudHudHome.tsx");
 assert.match(guest,/const localAction=parseHudHudLocalAction\(q\)/);
 assert.match(guest,/router\.push\(localAction\.href\)/);
 const member=read("app/search/SearchMemberHome.tsx");
 assert.match(member,/router\.push\(action\.href\)/);
});
test("explicit study destinations leave verse requests to the verified reader",()=>{
 for(const [name,href] of [["practice","/quran-practice"],["recitations","/quran-recitals"],["library","/quran-library"],["studio","/quran-studio"]])
  assert.deepEqual(parseHudHudLocalAction("Please open Qur’an "+name),{kind:"navigate",href});
 for(const q of ["Open Quran 2:228","Open Quran Journey","What is Quran practice?","Open Quran studio https://example.com"])
  assert.equal(parseHudHudLocalAction(q),null);
});

import "./pulse.test.mjs";
