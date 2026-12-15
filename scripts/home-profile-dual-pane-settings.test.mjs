import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("Home avatar, Settings and voice share the local profile path",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/aria-label="Show my profile presentation" onClick=\{\(\)=>runQuestion\("show my profile","hudhud"\)\}/);
 assert.match(home,/aria-label="Settings"[\s\S]{0,180}if\(member\)runQuestion\("show my profile","hudhud"\)/);
 assert.match(home,/hudHudProfileSlideIntent\(text\)[\s\S]{0,200}setProfileSlideOpen\(true\)/);
 assert.match(home,/onClose=\{\(\)=>setProfileSlideOpen\(false\)\}/);
 assert.match(home,/onFocus=\{\(\)=>\{setProfileSlideOpen\(false\);setFocused\(true\)/);
 assert.match(home,/1muslim:profile-saved/);
});
test("Profile overview and posts are stacked above the normal Home search with real data",()=>{
 const slide=read("app/search/HudHudProfileSlide.tsx"),css=read("app/search/hudhud-profile-slide.css"),home=read("app/search/SearchMemberHome.tsx");
 assert.match(slide,/hhProfilePane hhProfileOverview/);
 assert.match(slide,/hhProfilePane hhProfileSettings/);
 assert.doesNotMatch(slide,/limit\(3\)|select\("id,body,created_at"\)/);
 for(const field of ["followers","following","posts","videos","articles"])assert.match(slide,new RegExp("counts\\."+field));
 assert.match(home,/xp_total,city,state,country/);
 assert.match(slide,/<ProfileNextPrayer initialLocation=\{\{city,state,country\}\}/);
 assert.match(css,/grid-template-rows:auto auto/);
 assert.ok(home.indexOf("{profileSlideOpen&&member&&<HudHudProfileSlide")<home.indexOf('<section className="smhWelcome"'));
 assert.ok(home.indexOf('<section className="smhWelcome"')<home.indexOf("<SearchHudHudCardStack line="));
 assert.doesNotMatch(home,/profileSlideOpen&&member\?<HudHudProfileSlide/);
 assert.match(css,/@media\(orientation:landscape\)/);
 assert.match(css,/prefers-reduced-motion/);
});
test("All eight settings use the existing editor and return to Home on back",()=>{
 const slide=read("app/search/HudHudProfileSlide.tsx"),sheet=read("app/components/GlobalSettingsCanvas.tsx"),tiles=read("app/components/profile-settings-tiles.ts");
 for(const id of ["profile","avatar","header","live","shahada","analytics","hudhud","app"])assert.match(tiles,new RegExp('id:"'+id+'"'));
 assert.match(slide,/profileSettingsTiles\.map/);
 assert.match(slide,/new CustomEvent\("1muslim:open-settings",\{detail:\{section,returnToHomeProfile:true\}\}\)/);
 assert.match(sheet,/returnToHomeProfile\?setOpen\(false\):onOpenTab\("home"\)/);
 assert.match(sheet,/<SettingsEmbedContext.Provider/);
 assert.match(sheet,/<SettingsHudHudCenter\/>/);
 assert.match(sheet,/<AppSettings embedded\/>/);
});

test("Your World replaces the promotional strip without removing existing settings",()=>{
 const slide=read("app/search/HudHudProfileSlide.tsx"),world=read("app/search/HudHudProfileWorld.tsx"),css=read("app/search/hudhud-profile-slide.css");
 assert.match(slide,/HudHudProfileWorld key=\{memberId\}/);
 assert.doesNotMatch(slide,/hhProfileAsk/);
 assert.ok(world.indexOf('aria-label="Your Pulse"')<world.indexOf('className="hhWorldDisclosure"'));
 assert.match(slide,/className="hhProfileSettingsDisclosure"/);
 assert.match(slide,/openSettings\("profile"\)/);
 assert.match(slide,/profileSettingsTiles\.map/);
 const titles=["Messages","Notifications","DeepWatch","Qur’an Analytics","Shop","Prayer & Qibla","Regions","Game World"];
 let previous=-1;
 for(const title of titles){const index=world.indexOf('title:"'+title+'"');assert.ok(index>previous,title);previous=index;}
 assert.match(world,/aria-expanded=\{expanded\}/);
 assert.match(css,/grid-template-columns:repeat\(4,clamp\(138px,44%,214px\)\)/);
 assert.match(css,/grid-template-rows:repeat\(2,auto\)/);
 assert.match(css,/overflow-x:auto/);
 assert.match(css,/hhProfileSlide\[data-night=true\]/);
});
test("My Posts previews only authenticated owner's real posts and authorized thumbnails",()=>{
 const world=read("app/search/HudHudProfileWorld.tsx");
 assert.match(world,/user\?\.id!==memberId/);
 assert.match(world,/from\("posts"\)\.select\("id,body,created_at"\)\.eq\("user_id",memberId\)/);
 assert.match(world,/from\("post_media"\)[\s\S]{0,220}\.eq\("user_id",memberId\)[\s\S]{0,180}\.like\("mime_type","image\/%"\)/);
 assert.match(world,/createSignedUrls\(paths,600\)/);
 assert.match(world,/subscription\.unsubscribe\(\)/);
 assert.match(world,/state\.owner===memberId/);
 assert.match(world,/onError=\{\(\)=>setBroken\(true\)\}/);
 assert.match(world,/Loading your posts/);
 assert.match(world,/Posts are unavailable/);
 assert.match(world,/Create your first post/);
 assert.doesNotMatch(world,/3 unread|2 new alerts|128 likes|continue watching at/);
});

test("Compact Your Pulse uses square thumbnails and typed destinations",()=>{
 const world=read("app/search/HudHudProfileWorld.tsx"),css=read("app/search/hudhud-profile-slide.css"),home=read("app/search/SearchMemberHome.tsx");
 assert.match(world,/post\.post_type==="pulse"/);
 assert.match(world,/isPulse\?"\/pulse\?post=":"\/posts\//);
 assert.match(world,/pulse_title,pulse_tags/);
 assert.match(world,/pulseGradient\(/);
 assert.match(world,/View all/);
 assert.match(css,/\.hhMyPost\{[^}]*grid-template-columns:clamp\(100px,28%,164px\)/);
 assert.match(css,/\.hhMyPostArt\{[^}]*aspect-ratio:1/);
 assert.match(home,/composerOpen&&createdImage&&<div className="smhCompanionComposer">/);
});

test("Your Pulse rotates real posts and clearly labeled discovery cards, with accessible expansion and privacy guards",()=>{
 const world=read("app/search/HudHudProfileWorld.tsx");
 assert.match(world,/from\("profile_follows"\)\.select\("following_id"\)\.eq\("follower_id",memberId\)/);
 assert.match(world,/\.in\("user_id",ids\)/);
 assert.match(world,/community:true/);
 assert.match(world,/post\.community\?undefined:urls\.get/);
 assert.match(world,/Math\.min\(3,count\)/);
 assert.match(world,/prefers-reduced-motion: reduce/);
 assert.match(world,/paused\|\|interacting\|\|pulseOpen/);
 assert.match(world,/aria-expanded=\{open\}/);
 assert.match(world,/hhPulseCompact\{grid-template-columns:46px/);
 assert.match(world,/post_likes/);
 assert.match(world,/ummah_post_comments/);
 assert.doesNotMatch(world,/localStorage\.getItem/);
 for(const route of ["/messages","/deepwatch","/stories","/search?q="])assert.ok(world.includes(route));
});
