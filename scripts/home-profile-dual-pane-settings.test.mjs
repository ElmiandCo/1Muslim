import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("Home avatar, Settings and voice share the local profile path",()=>{
 const home=read("app/search/SearchMemberHome.tsx");
 assert.match(home,/aria-label="Show my profile presentation" onClick=\{\(\)=>runQuestion\("show my profile","hudhud"\)\}/);
 assert.match(home,/aria-label="Settings"[\s\S]{0,180}if\(member\)runQuestion\("show my profile","hudhud"\)/);
 assert.match(home,/hudHudProfileSlideIntent\(text\)[\s\S]{0,200}setProfileSlideOpen\(true\)/);
 assert.match(home,/onClose=\{\(\)=>\{setProfileSlideOpen\(false\);clearHomeProfileMarker\(\)\}\}/);
 assert.match(home,/onFocus=\{event=>\{setProfileSlideOpen\(false\);setFocused\(true\);clearHomeProfileMarker\(\);if\(historyDraftMode\)/);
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
 assert.ok(world.indexOf('aria-label="Your Pulse"')<world.indexOf('className="hhWorldSection"'));assert.doesNotMatch(world,/className="hhWorldDisclosure"/);
 assert.match(slide,/className="hhProfileSettingsDisclosure"/);
 assert.match(slide,/openSettings\("profile"\)/);
 assert.match(slide,/profileSettingsTiles\.map/);
 const titles=["Messages","Notifications","DeepWatch","1Shop","Prayer & Qibla","Regions","Qur’an Analytics","Game World"];
 let previous=-1;
 for(const title of titles){const index=world.indexOf('title:"'+title+'"');assert.ok(index>previous,title);previous=index;}
 assert.match(world,/aria-expanded=\{expanded\}/);
 assert.match(css,/\.hhWorldSection \.hhWorldRail,\.hhWorldSection \.hhWorldExpanded\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(world,/expanded\?WORLD:WORLD\.slice\(0,6\)/);
 assert.doesNotMatch(world,/hudhud-messages\.PNG/);
 assert.match(css,/hhProfileSlide\[data-night=true\]/);
});
test("My Posts previews only authenticated owner's real posts and authorized thumbnails",()=>{
 const world=read("app/search/HudHudProfileWorld.tsx");
 assert.match(world,/user\?\.id!==memberId/);
 assert.match(world,/from\("posts"\)\.select\("id,body,created_at"\)\.eq\("user_id",memberId\)/);
 assert.match(world,/from\("post_media"\)[\s\S]{0,220}\.eq\("user_id",memberId\)[\s\S]{0,260}\.like\("mime_type","image\/%"\)/);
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

import {homeProfileDestination,privateUtilityPath} from "../app/lib/home-profile-navigation.ts";
test("private destinations suppress both global chrome surfaces and restore the Home profile",()=>{
 assert.equal(privateUtilityPath("/messages"),true);assert.equal(privateUtilityPath("/messages/new"),true);assert.equal(privateUtilityPath("/notifications"),true);assert.equal(privateUtilityPath("/messages-other"),false);
 assert.equal(homeProfileDestination("/messages"),"/messages?from=home-profile");
 const nav=read("app/components/GlobalNavigation.tsx"),orb=read("app/components/HudHudChatLauncher.tsx"),world=read("app/search/HudHudProfileWorld.tsx"),home=read("app/search/SearchMemberHome.tsx"),messages=read("app/messenger-design/MessengerDesignClient.tsx"),activity=read("app/notifications/page.tsx");
 assert.ok(nav.includes('(?:messages|notifications)'));assert.ok(orb.includes('(?:messages|notifications)'));
 assert.ok(world.includes("rememberHomeProfile(memberId)"));assert.ok(home.includes("wantsHomeProfile()"));assert.ok(messages.includes("<PrivateUtilityBack/>"));assert.ok(activity.includes('<PrivateUtilityBack className="nmBack"/>'));
});
test("profile shop and games reuse real launchers, Regions uses the existing atlas",()=>{
 const world=read("app/search/HudHudProfileWorld.tsx"),home=read("app/search/SearchMemberHome.tsx");
 assert.ok(world.includes('href:"/shop"'));assert.ok(home.includes('runQuestion("open games","hudhud")'));assert.ok(world.includes("/profile?section=muslimeen&filter=regions"));
});
test("My Posts deletion has a separate accessible X and confirmed owner-only deletion, then collapse",()=>{
 const world=read("app/search/HudHudProfileWorld.tsx"),css=read("app/search/hudhud-profile-slide.css");
 assert.ok(world.includes('className="hhMyPostRemove"'));assert.ok(world.includes('role="alertdialog"'));assert.ok(world.includes(">No</button>"));assert.ok(world.includes('"Yes"'));
 assert.ok(world.includes("user?.id!==memberId"));assert.ok(world.includes('method:"DELETE"'));assert.ok(world.includes('result?.ok!==true'));assert.ok(world.includes('setRemoving(target.id)'));assert.ok(world.includes('posts:old.posts.filter'));
 assert.ok(css.includes("data-removing=true"));assert.ok(css.includes("transform:scale(.96)"));assert.ok(world.includes("!post.community"));assert.ok(world.includes("ask.community"));assert.ok(world.includes('target.origin==="feed"'));assert.ok(css.includes("prefers-reduced-motion"));
});

test("1Shop is a real route reusing the verified retailer product flow",()=>{const page=read("app/shop/page.tsx"),shop=read("app/search/HudHudShopHome.tsx"),css=read("app/shop/shop.css");assert.match(page,/<HudHudShopHome standalone/);assert.match(page,/speakerOn=\{false\}/);assert.match(shop,/hudHudShoppingIntent\("shop for "\+search\.trim\(\)\)/);assert.match(shop,/<HudHudShopHero/);assert.match(shop,/useHudHudShopResults/);assert.match(css,/oneShopHero/);assert.doesNotMatch(page,/checkout|add to cart/i)});


test("news, community topics, posting promotion, shop and HudHud learning mount only inside open profile",()=>{
 const slide=read("app/search/HudHudProfileSlide.tsx"),home=read("app/search/SearchMemberHome.tsx"),discovery=read("app/search/HudHudProfileDiscovery.tsx");
 assert.match(slide,/<HudHudProfileDiscovery key=\{memberId\} memberId=\{memberId\}/);
 assert.match(home,/\{profileSlideOpen&&member&&<HudHudProfileSlide/);
 assert.doesNotMatch(home,/<HudHudProfileDiscovery/);
 assert.match(discovery,/\.eq\("published",true\)/);
 assert.match(discovery,/\.eq\("status","published"\)/);
 assert.match(discovery,/\/api\/community-posts\?pulse=1&post_type=pulse&limit=12/);
 assert.match(discovery,/row.author_id===owner/);
 assert.match(discovery,/user\?\.id!==memberId/);
 assert.match(discovery,/controller.abort\(\);subscription.unsubscribe\(\)/);
 assert.match(discovery,/state.owner===memberId/);
 for(const route of ["/qibla/newsroom","/pulse?compose=1","/shop","/features/hudhud-ai"])assert.ok(discovery.includes(route),route);
 const labels=["news","pulse","shop","hudhud"];let pos=-1;for(const label of labels){const next=discovery.indexOf('data-discovery="'+label+'"');assert.ok(next>pos,label);pos=next}
 assert.doesNotMatch(discovery,/\.insert\(|\.update\(|\.delete\(|localStorage|NEXT_PUBLIC_/);
});

import {profileVerificationChecklist,HUDHUD_TRAINING_LESSON_IDS,completedHudHudTrainingLessons} from "../app/lib/profile-verification-checklist.ts";
test("Complete your profile opens the existing private Verification editor from both actions",()=>{
 const world=read("app/search/HudHudProfileWorld.tsx"),slide=read("app/search/HudHudProfileSlide.tsx"),profile=read("app/profile/page.tsx"),checklist=read("app/components/ProfileVerificationChecklist.tsx");
 assert.ok(world.includes('label:"Verification",href:"/profile?edit=shahada"'));
 assert.equal(world.split("onClick={onOpenVerification}").length-1,2);
 assert.ok(slide.includes('onOpenVerification={()=>openSettings("shahada")}'));
 assert.ok(profile.includes('<ProfileVerificationChecklist key={profile.id} ownerId={profile.id}'));
 assert.ok(checklist.includes('user?.id!==ownerId'));
 assert.ok(checklist.includes('.eq("id",ownerId)'));
 assert.ok(checklist.includes('session?.user.id!==ownerId'));
 assert.ok(checklist.includes('subscription.unsubscribe()'));
 assert.ok(checklist.includes('does not grant a new public badge'));
 assert.doesNotMatch(checklist,/\.insert\(|\.update\(|\.delete\(|localStorage|sessionStorage/);
});
test("verification checklist measures saved profile fields and actual confirmed account contact without granting identity",()=>{
 const missing=profileVerificationChecklist({display_name:" ",username:null,bio:"",shahada_verified_at:null},{email:"person@example.com"});
 assert.equal(missing.length,6);assert.equal(missing.filter(item=>item.complete).length,0);
 const full=profileVerificationChecklist({display_name:"Member",username:"member",bio:"Hello",shahada_verified_at:"2026-12-20"},{email:"person@example.com",email_confirmed_at:"2026-12-20"});
 assert.equal(full.filter(item=>item.complete).length,5);
 const completed=profileVerificationChecklist({}, {user_metadata:{hudhud_training_v1:HUDHUD_TRAINING_LESSON_IDS}});
 assert.deepEqual(completed.filter(item=>item.complete).map(item=>item.id),["hudhud-training"]);
 assert.deepEqual(completedHudHudTrainingLessons({hudhud_training_v1:["ask","ask","unknown"]}),["ask"]);
 assert.equal(profileVerificationChecklist({}, {user_metadata:{hudhud_training_v1:["ask"]}}).find(item=>item.id==="hudhud-training").complete,false);
 const phone=profileVerificationChecklist({}, {phone:"+15555550100",phone_confirmed_at:"2026-12-20"});
 assert.deepEqual(phone.filter(item=>item.complete).map(item=>item.id),["contact"]);
 assert.equal(profileVerificationChecklist({}, {email_confirmed_at:"2026-12-20"}).find(item=>item.id==="contact").complete,false);
});

test("Live ReCents stays available on the inline Home profile without reopening or resetting it",()=>{
 const home=read("app/search/SearchMemberHome.tsx"),drawer=read("app/search/HomeAccountDrawer.tsx"),slide=read("app/search/HudHudProfileSlide.tsx");
 const start=home.indexOf("<HomeDrawerHeaderEntry"),end=home.indexOf("/>",start),entry=home.slice(start,end+2);
 assert.ok(start>=0&&end>start,"the existing shared drawer trigger must remain mounted");
 assert.ok(entry.includes('blocked={nameEditor||Boolean(imageStudioPrompt)}'),"only the actual editor/image dialog blocks this header");
 assert.doesNotMatch(entry,/blocked=\{[^}]*profileSlideOpen/);
 assert.ok(entry.includes('onOpenProfile={()=>{if(!profileSlideOpen)runQuestion("show my profile","hudhud")}}'),"selecting the already-visible profile must not reset the Home session");
 assert.ok(entry.includes("onSelectActivity={selectActivity}")&&entry.includes("onSelectHistory={openHistory}"),"retain both real activity and saved-history resolvers");
 assert.ok(end<home.indexOf("{profileSlideOpen&&member&&<HudHudProfileSlide"),"profile renders below the same persistent header");
 assert.match(drawer,/const toggle=\(\)=>\{if\(open\)\{setOpen\(false\);return\}if\(!blocked&&!homeDrawerIsBlocked\(\)\)/);
 assert.match(drawer,/onClose=\{\(\)=>setOpen\(false\)\}/);
 assert.match(drawer,/\.gscSheet\[aria-modal="true"\]/);
 assert.match(drawer,/dialog\[open\]/);
 assert.doesNotMatch(slide,/aria-modal="true"/,"the inline profile is not a blocking modal");
});


test("Cinematic profile keeps its draggable avatar and follows Home day/night and orbit design",()=>{
 const overlay=read("app/components/ProfileCinematicOverlay.tsx");
 const css=read("app/components/ProfileCinematicOverlay.module.css");
 const orbit=read("app/components/ProfileHomeOrbitBackdrop.tsx");
 assert.match(overlay,/onPointerDown=\{startAvatarDrag\}/);
 assert.match(overlay,/aria-label="Avatar horizontal position"/);
 assert.match(overlay,/onKeyDown=\{event=>\{if\(event\.key==="ArrowLeft"/);
 assert.match(overlay,/localStorage\.setItem\(avatarStorageKey,String\(position\)\)/);
 assert.doesNotMatch(overlay,/if\(!isOwner\|\|!event\.isPrimary/);
 assert.doesNotMatch(overlay,/className=\{styles\.avatarPositions\}/);
 assert.match(overlay,/data-theme=\{night\?"night":"day"\}/);
 assert.match(overlay,/root\.dataset\.oneChrome==="night"/);
 assert.match(overlay,/<ProfileHomeOrbitBackdrop\/>/);
 assert.match(orbit,/SPHERE_RINGS/);
 assert.match(orbit,/orbitalQuaternionPaths/);
 assert.match(orbit,/prefers-reduced-motion: reduce/);
 assert.match(css,/\.backdrop\[data-theme="day"\] \.screen\{background:#fff/);
 assert.match(css,/\.backdrop\[data-theme="night"\] \.screen\{background:#000/);
 assert.match(css,/\.ambientOrbit\{[\s\S]*?pointer-events:none/);
});
