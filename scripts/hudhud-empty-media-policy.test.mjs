import test from "node:test";
import assert from "node:assert/strict";
import {resolveEmptyMedia,emptyMediaCenter,advanceEmptyMediaFlight,publishEmptyMediaStageSignal,singleHeroEmptyMode,homePhotoAttemptMatches,emptyMediaExitTarget,emptyMediaStageMatches,findEmptyMediaStagePane,revalidateRetainedHeroPhoto,retainScopedHeroPhoto} from "../app/lib/hudhud-empty-media-policy.mjs";
import {readFileSync} from "node:fs";
const s={"turn":"t2","subject":"cats","scene":"s2"},old={"turn":"t1","subject":"cats","scene":"s1"},dogs={"turn":"t1","subject":"dogs","scene":"s1"},ready={"scope":{"turn":"t2","subject":"cats","scene":"s2"},"verified":true,"decoded":true,"readyToPaint":true},held={"scope":{"turn":"t1","subject":"cats","scene":"s1"},"verified":true,"decoded":true,"painted":true,"validatedFor":{"turn":"t2","subject":"cats","scene":"s2"}},base={"scope":{"turn":"t2","subject":"cats","scene":"s2"},"eligible":true},media={"left":0,"right":390,"top":0,"bottom":320},visible={"left":0,"right":390,"top":0,"bottom":700},geo={"mode":"center","media":{"left":0,"right":390,"top":0,"bottom":320},"visible":{"left":0,"right":390,"top":0,"bottom":700},"radius":34,"placementAllowed":true};
test("inactive specialized view",()=>assert.equal((()=>resolveEmptyMedia({...base,eligible:false})==="inactive")(),true));
test("no settled scope",()=>assert.equal((()=>resolveEmptyMedia({...base,scope:{...s,turn:""}})==="inactive")(),true));
test("missing or slow image",()=>assert.equal((()=>resolveEmptyMedia(base)==="center")(),true));
test("undecoded verified URL",()=>assert.equal((()=>resolveEmptyMedia({...base,current:{...ready,decoded:false}})==="center")(),true));
test("decoded unverified",()=>assert.equal((()=>resolveEmptyMedia({...base,current:{...ready,verified:false}})==="center")(),true));
test("not ready to paint",()=>assert.equal((()=>resolveEmptyMedia({...base,current:{...ready,readyToPaint:false}})==="center")(),true));
test("exact current scene decoded",()=>assert.equal((()=>resolveEmptyMedia({...base,current:ready})==="current")(),true));
test("late previous scene",()=>assert.equal((()=>resolveEmptyMedia({...base,current:{...ready,scope:old}})==="center")(),true));
test("stale different subject",()=>assert.equal((()=>resolveEmptyMedia({...base,current:{...ready,scope:dogs}})==="center")(),true));
test("explicit same subject retention",()=>assert.equal((()=>resolveEmptyMedia({...base,retained:held})==="retained")(),true));
test("unpainted late result cannot be retained",()=>assert.equal((()=>resolveEmptyMedia({...base,retained:{...held,painted:false}})==="center")(),true));
test("held different subject rejected",()=>assert.equal((()=>resolveEmptyMedia({...base,retained:{...held,scope:dogs}})==="center")(),true));
test("retained validation from obsolete scene rejected",()=>assert.equal((()=>resolveEmptyMedia({...base,retained:{...held,validatedFor:old}})==="center")(),true));
test("reduced motion exact center",()=>assert.equal((()=>{const p=emptyMediaCenter({...geo,reducedMotion:true,elapsedMs:731});return p.x===195&&p.y===160})(),true));
test("drift bounded for an entire minute",()=>assert.equal((()=>{for(let t=0;t<60000;t+=50){const p=emptyMediaCenter({...geo,elapsedMs:t});if(!p||Math.hypot(p.x-195,p.y-160)>4.78)return false}return true})(),true));
test("swapped pane uses actual card geometry",()=>assert.equal((()=>{const p=emptyMediaCenter({...geo,media:{left:0,right:390,top:330,bottom:650},reducedMotion:true});return p.x===195&&p.y===490})(),true));
test("respect manual placement",()=>assert.equal((()=>emptyMediaCenter({...geo,placementAllowed:false})===null)(),true));
test("avoid controls",()=>assert.equal((()=>emptyMediaCenter({...geo,blocked:[{left:180,right:210,top:145,bottom:175}]})===null)(),true));
test("do not target clipped center",()=>assert.equal((()=>emptyMediaCenter({...geo,visible:{...visible,top:200}})===null)(),true));
test("release fallback when real media ready",()=>assert.equal((()=>emptyMediaCenter({...geo,mode:"current"})===null)(),true));

test("center approach retains the actual starting point, settles in 700 ms",()=>{
 const from={x:33,y:45},target={x:195,y:160};
 let leg=advanceEmptyMediaFlight(null,from,target,0);
 assert.deepEqual(leg.position,from);
 for(let i=0;i<14;i++)leg=advanceEmptyMediaFlight(leg,leg.position,target,50);
 assert.deepEqual(leg.position,target);assert.equal(leg.ms,700);
});
test("a swapped pane retargets without teleporting and can settle",()=>{
 const from={x:195,y:160},target={x:195,y:490};
 let old=advanceEmptyMediaFlight(null,from,from,0,true);
 let leg=advanceEmptyMediaFlight(old,old.position,target,0);
 assert.deepEqual(leg.position,from);
 for(let i=0;i<14;i++)leg=advanceEmptyMediaFlight(leg,leg.position,target,50);
 assert.deepEqual(leg.position,target);
});
test("background pause does not jump the flight to its destination",()=>{
 const from={x:0,y:0},target={x:200,y:200};
 const leg=advanceEmptyMediaFlight(null,from,target,15000);
 assert.equal(leg.ms,50);assert.ok(leg.position.x>0&&leg.position.x<10);
});
test("reduced motion is immediate and the exit leaves the same flight position",()=>{
 const target={x:195,y:160};
 const leg=advanceEmptyMediaFlight(null,{x:10,y:10},target,0,true);
 assert.deepEqual(leg.position,target);
 assert.equal(advanceEmptyMediaFlight(leg,leg.position,null,16),null);
});
test("invalid target cannot move the orb",()=>{
 assert.equal(advanceEmptyMediaFlight(null,{x:0,y:0},{x:NaN,y:5},16),null);
});
test("settled small drift tracks target without restarting the approach",()=>{
 let leg=advanceEmptyMediaFlight(null,{x:0,y:0},{x:195,y:160},0,true);
 for(let i=0;i<100;i++){
  const target=emptyMediaCenter({...geo,elapsedMs:i*16});
  leg=advanceEmptyMediaFlight(leg,leg.position,target,16);
  assert.equal(leg.ms,700);assert.deepEqual(leg.position,target);
 }
});
test("mounted binding consumes only matching scoped pane and honors placement",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 assert.match(source,/emptyMediaStageMatches\(root,node,scope,"center"\)/);
 assert.match(source,/matches\.length===1/);
 assert.match(source,/!flight\.anchor&&!flight\.held&&!flight\.coast/);
 assert.match(source,/flight\.p=centerLeg\.position/);
 assert.match(source,/if\(centerLeg\)\{centerLeg=null;flight\.invalidate\(\)\}/);
 assert.match(source,/handle\.style\.transform/);
});

test("single hero fallback requests center only with settled eligible empty media",()=>{
 assert.equal(singleHeroEmptyMode({eligible:true,verifiedDecoded:false,existingVisual:false}),"center");
 assert.equal(singleHeroEmptyMode({eligible:false,verifiedDecoded:false,existingVisual:false}),"inactive");
 assert.equal(singleHeroEmptyMode({eligible:true,verifiedDecoded:true,existingVisual:true}),"current");
 assert.equal(singleHeroEmptyMode({eligible:true,verifiedDecoded:false,existingVisual:true}),"inactive");
});
test("stage marker is opaque and cleanup releases current scope",()=>{
 const pane={dataset:{}},root={dataset:{},contains:node=>node===pane};
 const dispose=publishEmptyMediaStageSignal(root,pane,"center");
 assert.match(root.dataset.hudhudMediaScope,/^hh-empty-[a-z0-9]+$/);
 assert.equal(pane.dataset.hudhudEmptyMediaScope,root.dataset.hudhudMediaScope);
 assert.equal(pane.dataset.hudhudEmptyMedia,"center");
 dispose();assert.deepEqual(root.dataset,{});assert.deepEqual(pane.dataset,{});
});
test("obsolete cleanup cannot remove the successor scene signal",()=>{
 const pane={dataset:{}},root={dataset:{},contains:node=>node===pane};
 const old=publishEmptyMediaStageSignal(root,pane,"center"),first=root.dataset.hudhudMediaScope;
 const next=publishEmptyMediaStageSignal(root,pane,"center");
 const token=root.dataset.hudhudMediaScope;assert.notEqual(token,first);
 old();assert.equal(root.dataset.hudhudMediaScope,token);assert.equal(pane.dataset.hudhudEmptyMediaScope,token);
 next();assert.deepEqual(root.dataset,{});assert.deepEqual(pane.dataset,{});
});
test("specialized, detached, ready or inert stage does not request center",()=>{
 for(const [mode,inert,attached] of [["current",false,true],["retained",false,true],["inactive",false,true],["center",true,true],["center",false,false]]){
  const pane={dataset:{},inert},root={dataset:{},contains:()=>attached};
  publishEmptyMediaStageSignal(root,pane,mode)();assert.deepEqual(root.dataset,{});assert.deepEqual(pane.dataset,{});
 }
});
test("actual shared stage uses exact decoded evidence and mounted stage refs",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 assert.match(source,/settledHomePhoto\?\.line===line&&\s*settledHomePhoto\.frameKey===frameKey&&settledHomePhoto\.src===imageUrl/);
 assert.match(source,/const emptyHeroScope=useMemo\(\(\)=>\(\{\}\),\[line,frameKey\]\)/);
 assert.match(source,/publishEmptyMediaStageSignal\(panes\.root\.current,drag\.stageRef\.current,emptyHeroMode==="current"&&!evidence\?"center":emptyHeroMode,emptyHeroScope,evidence\)/);
 assert.match(source,/existingVisual:emptyHeroDecoded\|\|Boolean\(previousPresentedUrl\)/);
 assert.match(source,/!layeredMedia&&!suspended&&!shopping/);
});

test("current decode has the exact committed image attempt",()=>{
 const line={},active={line,frameKey:"scene",src:"/cat.webp"};
 assert.equal(homePhotoAttemptMatches(active,active,line,"scene","/cat.webp"),true);
});
test("late decode from previous answer with identical question and URL is ignored",()=>{
 const line={},next={},old={line,frameKey:"scene",src:"/cat.webp"},active={line:next,frameKey:"scene",src:"/cat.webp"};
 assert.equal(homePhotoAttemptMatches(active,old,line,"scene","/cat.webp"),false);
});
test("late decode or timeout cannot affect a replacement image in the same scene",()=>{
 const line={},old={line,frameKey:"scene",src:"/cat-a.webp"},active={line,frameKey:"scene",src:"/cat-b.webp"};
 assert.equal(homePhotoAttemptMatches(active,old,line,"scene","/cat-a.webp"),false);
 assert.equal(homePhotoAttemptMatches(active,active,line,"scene","/cat-a.webp"),false);
});
test("return to the same URL creates a distinct attempt, not an ABA match",()=>{
 const line={},old={line,frameKey:"scene",src:"/cat.webp"},active={...old};
 assert.equal(homePhotoAttemptMatches(active,old,line,"scene","/cat.webp"),false);
 assert.equal(homePhotoAttemptMatches(active,active,line,"scene","/cat.webp"),true);
});
test("reset revokes the old attempt",()=>{
 const line={},old={line,frameKey:"scene",src:"/cat.webp"};
 assert.equal(homePhotoAttemptMatches(null,old,line,"scene","/cat.webp"),false);
});
test("a current token still cannot settle a different turn or scene",()=>{
 const line={},active={line,frameKey:"scene",src:"/cat.webp"};
 assert.equal(homePhotoAttemptMatches(active,active,{},"scene","/cat.webp"),false);
 assert.equal(homePhotoAttemptMatches(active,active,line,"next","/cat.webp"),false);
});
test("shared stage checks attempt before and after real decode and scopes timeout",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 assert.match(source,/homePhotoAttempt\.current=attempt/);
 assert.match(source,/if\(homePhotoAttempt\.current===attempt\)homePhotoAttempt\.current=null/);
 assert.match(source,/if\(!attempt\|\|homePhotoElement\.current!==img\|\|!isCurrentHomePhoto\(attempt,url\)\)return;/);
 assert.match(source,/homePhotoDecode\.current=\{attempt,img\};\s*const ready=await decodeHomePhoto\(img,url\);\s*if\(!img\.isConnected\|\|homePhotoElement\.current!==img\|\|currentFrame\.current!==frameKey\|\|!isCurrentHomePhoto\(attempt,url\)\)return;\s*if\(!ready\)\{failHomePhoto\(url,attempt\);return\}\s*if\(!presentationVisible\)fastPhoto\.onPhotoLoaded\(url\);\s*if\(hasReply\)homePhotoReady\(url,attempt\)/);
 assert.match(source,/onLoad=\{event=>\{void settleMountedHomePhoto\(event.currentTarget,imageUrl,homePhotoAttempt.current\)\}\}/);
 assert.match(source,/if\(imageUrl&&img\?\.complete&&img\.naturalWidth>0&&img\.naturalHeight>0\)\s*void settleMountedHomePhoto\(img,imageUrl,homePhotoAttempt.current\);/);
 assert.match(source,/homePhotoAttempt\.current===attempt&&settledHomePhotoAttempt\.current!==attempt\)failHomePhoto\(imageUrl,attempt\)/);
});

test("decoded-photo exit selects a safe edge, not the photo center",()=>{
 const p=emptyMediaExitTarget({position:{x:195,y:160},media,visible,radius:28});
 assert.ok(p);assert.ok(Math.hypot(Math.max(74.1-p.x,p.x-315.9,0),Math.max(57.6-p.y,p.y-262.4,0))>=28);
});
test("cramped photo pane exits to the other visible pane and honors blocked controls",()=>{
 const small={left:0,right:390,top:0,bottom:120},other={left:0,right:390,top:130,bottom:350};
 const p=emptyMediaExitTarget({position:{x:195,y:60},media:small,other,visible,radius:36,blocked:[{left:0,right:120,top:130,bottom:350}]});
 assert.ok(p);assert.ok(p.y>=166);assert.ok(p.x>=156);
});
test("unsafe or clipped exit does not create a target",()=>{
 assert.equal(emptyMediaExitTarget({position:{x:195,y:160},media,visible:{...visible,top:290,bottom:310},radius:28}),null);
 assert.equal(emptyMediaExitTarget({position:{x:195,y:160},media,visible,radius:28,blocked:[media]}),null);
});
test("mounted exit uses only the current ready image and yields to placement or new fallback",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 assert.match(source,/centerLeg&&!pane&&canAutoFlight&&centeredPane/);
 assert.match(source,/getEmptyMediaStageImage\(root,readyPane,centeredScope\)/);
 assert.match(source,/image\.complete&&image\.naturalWidth>0&&image\.naturalHeight>0/);
 assert.match(source,/exit&&\(!canAutoFlight\|\|pane\|\|!exit\.image\.isConnected/);
 assert.match(source,/exit\.image\.dataset\.ready!=="true"/);
 assert.match(source,/exit\.leg=advanceEmptyMediaFlight\(exit\.leg,flight\.p,target,elapsed,space\.reduce\)/);
});

test("explicit movement commands supersede automatic empty-media flight and stale departure",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 const apply=source.slice(source.indexOf(" const applyMovement="),source.indexOf(" const sample="));
 assert.match(source,/requestHudHudFlightMovement/);
 assert.match(apply,/if\(flight\.held\)\{pendingMovement\.set\(root,mode\);return\}/);
 assert.match(apply,/if\(mode!=="roam"\)\{centerLeg=null;centeredPane=null;centeredScope=null;exit=null;delete root\.dataset\.hudhudEmptyMediaFlight;\}/);
 assert.match(apply,/avatar\.returnToFlight\(\);flight\.setMovement\(mode,space\)/);
 assert.match(source,/\(!movement\|\|movement==="roam"\)&&\(!flight\.movement\|\|flight\.movement==="roam"\)/);
 assert.match(source,/if\(kind==="place"\|\|kind==="throw"\)delete root\.dataset\.orbMovement/);
 assert.match(source,/if\(flight\.movement&&!pendingMovement\.has\(root\)\)pendingMovement\.set\(root,flight\.movement\)/);
});

// A ready-stage fixture must actually contain decoded pixels; a marker alone
// must never make an empty pane authoritative.
function readyHeroPane(){
 const image={dataset:{ready:"true"},isConnected:true,complete:true,naturalWidth:100,naturalHeight:100,currentSrc:"/cat.webp"};
 return {dataset:{},isConnected:true,contains:node=>node===image,querySelector:()=>image};
}
test("verified-current departure is authorized only by the same opaque answer and scene",()=>{
 const pane=readyHeroPane(),root={dataset:{},isConnected:true,contains:node=>node===pane};
 const first={},next={};
 const stop=publishEmptyMediaStageSignal(root,pane,"center",first),scope=root.dataset.hudhudMediaScope;
 assert.ok(emptyMediaStageMatches(root,pane,scope,"center"));
 assert.equal(emptyMediaStageMatches(root,pane,scope,"current"),false);
 const ready=publishEmptyMediaStageSignal(root,pane,"current",first);
 assert.equal(root.dataset.hudhudMediaScope,scope);
 stop();
 assert.ok(emptyMediaStageMatches(root,pane,scope,"current"),"obsolete cleanup cannot erase same-scope readiness");
 const newer=publishEmptyMediaStageSignal(root,pane,"current",next);
 assert.notEqual(root.dataset.hudhudMediaScope,scope);
 assert.equal(emptyMediaStageMatches(root,pane,scope,"current"),false,"new answer's ready image cannot inherit old departure");
 ready();
 const current=root.dataset.hudhudMediaScope;
 assert.ok(emptyMediaStageMatches(root,pane,current,"current"));
 pane.inert=true;assert.equal(emptyMediaStageMatches(root,pane,current,"current"),false);
 pane.inert=false;pane.isConnected=false;assert.equal(emptyMediaStageMatches(root,pane,current,"current"),false);
 newer();assert.deepEqual(root.dataset,{});assert.deepEqual(pane.dataset,{});
});
test("mounted departure is revoked on new scope, changed source, or stale pane",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 assert.match(source,/centeredScope!==scope\|\|centeredPane!==pane/);
 assert.match(source,/findEmptyMediaStagePane\(root,\[upper,lower\],centeredScope,"current"\)/);
 assert.match(source,/scope:centeredScope,src:image\.currentSrc\|\|image\.src/);
 assert.match(source,/getEmptyMediaStageImage\(root,exit\.pane,exit\.scope\)!==exit\.image\|\|\(exit\.image\.currentSrc\|\|exit\.image\.src\)!==exit\.src/);
});

test("same-scene pane swap revokes the previous pane before delayed cleanup",()=>{
 const upper={dataset:{}},lower={dataset:{}},root={dataset:{},contains:n=>n===upper||n===lower},key={};
 const old=publishEmptyMediaStageSignal(root,upper,"center",key),scope=root.dataset.hudhudMediaScope;
 const next=publishEmptyMediaStageSignal(root,lower,"center",key);
 assert.equal(root.dataset.hudhudMediaScope,scope);
 assert.equal(emptyMediaStageMatches(root,upper,scope,"center"),false);
 assert.deepEqual(upper.dataset,{});
 assert.ok(emptyMediaStageMatches(root,lower,scope,"center"));
 old();assert.ok(emptyMediaStageMatches(root,lower,scope,"center"));
 next();assert.deepEqual(root.dataset,{});assert.deepEqual(lower.dataset,{});
});
test("same-scene pane swap to verified media cannot leave the former fallback active",()=>{
 const upper=readyHeroPane(),lower=readyHeroPane(),root={dataset:{},contains:n=>n===upper||n===lower},key={};
 const old=publishEmptyMediaStageSignal(root,upper,"center",key),scope=root.dataset.hudhudMediaScope;
 const ready=publishEmptyMediaStageSignal(root,lower,"current",key);
 assert.equal(emptyMediaStageMatches(root,upper,scope,"center"),false);
 assert.ok(emptyMediaStageMatches(root,lower,scope,"current"));
 old();assert.ok(emptyMediaStageMatches(root,lower,scope,"current"));
 ready();assert.deepEqual(root.dataset,{});
});
test("copied DOM attributes are not an active stage publication",()=>{
 const upper={dataset:{}},lower={dataset:{}},root={dataset:{},contains:n=>n===upper||n===lower},key={};
 const stop=publishEmptyMediaStageSignal(root,upper,"center",key),scope=root.dataset.hudhudMediaScope;
 Object.assign(lower.dataset,upper.dataset);
 assert.equal(emptyMediaStageMatches(root,lower,scope,"center"),false);
 assert.ok(emptyMediaStageMatches(root,upper,scope,"center"));
 stop();assert.equal(emptyMediaStageMatches(root,lower,scope,"center"),false);
});

test("same-scene decode after swapping panes selects the new actual departure pane",()=>{
 const upper=readyHeroPane(),lower=readyHeroPane(),root={dataset:{},contains:n=>n===upper||n===lower},key={};
 const old=publishEmptyMediaStageSignal(root,upper,"center",key),scope=root.dataset.hudhudMediaScope;
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"current"),null);
 const ready=publishEmptyMediaStageSignal(root,lower,"current",key);
 old();
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"current"),lower);
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"center"),null);
 lower.inert=true;assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"current"),null);
 lower.inert=false;ready();
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"current"),null);
});
test("new scene and copied ready attributes cannot authorize an old centered orb exit",()=>{
 const upper=readyHeroPane(),lower=readyHeroPane(),root={dataset:{},contains:n=>n===upper||n===lower};
 const old=publishEmptyMediaStageSignal(root,upper,"center",{}),scope=root.dataset.hudhudMediaScope;
 const ready=publishEmptyMediaStageSignal(root,lower,"current",{});
 Object.assign(upper.dataset,lower.dataset);
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"current"),null);
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],root.dataset.hudhudMediaScope,"current"),lower);
 old();ready();
});
test("mounted flight departs toward the current pane only after real decoded pixels",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 assert.match(source,/const readyPane=findEmptyMediaStagePane\(root,\[upper,lower\],centeredScope,"current"\)/);
 assert.match(source,/const image=getEmptyMediaStageImage\(root,readyPane,centeredScope\)/);
 assert.match(source,/if\(readyPane&&image\?\.isConnected&&image\.complete&&image\.naturalWidth>0&&image\.naturalHeight>0/);
 assert.match(source,/exit=\{pane:readyPane,image,scope:centeredScope/);
});

test("latest-main reconciliation preserves prayer, entry, local movement and NASA owners",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const guard=source.slice(source.indexOf("const emptyHeroEligible="),source.indexOf("const emptyHeroDecoded="));
 assert.match(guard,/!salahRequest&&!salahGuide&&!entryPreview/);
 assert.match(source,/prayerStep\?SALAH_ILLUSTRATIONS\[prayerStep.pose\]\.src:basePhotoUrl/);
 assert.match(source,/entryShop\?<HudHudShopHome/);
 assert.match(source,/HudHudNasaConversation listening=/);
 assert.ok(source.indexOf("requestHudHudFlightMovement(panes.root.current,movement)")<source.indexOf("if(parallel.command(words))return true;"));
 assert.match(source,/const parallelEnabled=dual&&!freeLimitReached&&!privateConversation&&!salahRequest&&!salahGuide&&!entryPreview/);
});

test("retained hero URL must remain verified in current subject/scene",()=>{
 const cat="https://images.example/cat.jpg",thumb="https://images.example/cat-small.jpg",dog="https://images.example/dog.jpg";
 assert.equal(revalidateRetainedHeroPhoto(cat,[cat,thumb]),cat);
 assert.equal(revalidateRetainedHeroPhoto(thumb,[cat,thumb]),thumb);
 assert.equal(revalidateRetainedHeroPhoto(cat,[dog]),null);
 assert.equal(revalidateRetainedHeroPhoto(cat,[]),null);
 assert.equal(revalidateRetainedHeroPhoto(null,[cat]),null);
 assert.equal(revalidateRetainedHeroPhoto(thumb,[cat]),null);
});
test("mounted public hero revalidates the outgoing image rather than the successor",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const guard=source.slice(source.indexOf("const previousPaintedCandidate="),source.indexOf("const mediaInfoTitle="));
 assert.match(guard,/departingHomePhoto\.line===line|departingHomePhoto\?\.line===line/);
 assert.match(guard,/revalidateRetainedHeroPhoto\(previousPaintedCandidate,sourceImages/);
 assert.match(guard,/\.filter\(photo=>!exactBeat\|\|matchesContext\(photo.title,exactBeat\)\)/);
 assert.match(guard,/safeGalleryUrl\(photo.imageUrl\),safeGalleryUrl\(photo.thumbnailUrl\)/);
 assert.match(guard,/!failedUrls\?\.includes/);
 assert.match(source,/previousPresentedUrl&&<img className="shcPresentPrevious"/);
});

test("same URL returning after a replacement cannot inherit prior decoded readiness",()=>{
 const line={},a={line,frameKey:"scene",src:"/a.webp"},b={line,frameKey:"scene",src:"/b.webp"},again={...a};
 assert.equal(homePhotoAttemptMatches(a,a,line,"scene","/a.webp"),true);
 assert.equal(homePhotoAttemptMatches(b,a,line,"scene","/b.webp"),false);
 assert.equal(homePhotoAttemptMatches(again,a,line,"scene","/a.webp"),false);
 assert.equal(singleHeroEmptyMode({eligible:true,verifiedDecoded:again===a,existingVisual:false}),"center");
 assert.equal(homePhotoAttemptMatches(again,again,line,"scene","/a.webp"),true);
});
test("mounted readiness is render-attempt scoped, including same-URL redecode",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 assert.match(source,/const renderPhotoAttempt=useMemo\(\(\)=>imageUrl&&mountedHomePhoto\?\{line,frameKey,src:imageUrl,node:mountedHomePhoto\.node\}:null,\[line,frameKey,imageUrl,mountedHomePhoto\]\)/);
 assert.match(source,/const attempt=renderPhotoAttempt;\s*homePhotoAttempt\.current=attempt\?\.node===homePhotoElement\.current\?attempt:null/);
 assert.equal((source.match(/settledHomePhoto\.src===imageUrl&&settledHomePhoto===renderPhotoAttempt/g)||[]).length,4);
 const ready=source.slice(source.indexOf("const homePhotoReady="),source.indexOf("const manualPhoto="));
 assert.match(ready,/!attempt\|\|!line\|\|!src\|\|currentFrame\.current!==frameKey\|\|!isCurrentHomePhoto\(attempt,src\)/);
 assert.ok(ready.indexOf("setSettledHomePhoto(attempt)")>=0&&ready.indexOf("setSettledHomePhoto(attempt)")<ready.indexOf("if(previous===src"));
});

test("selector gap retains only the exact still-approved decoded hero",()=>{
 const line={},next={},src="https://images.example/cat-small.jpg",painted={line,frameKey:"scene",src};
 assert.equal(retainScopedHeroPhoto(painted,line,"scene",[src]),src);
 assert.equal(retainScopedHeroPhoto(painted,next,"scene",[src]),null);
 assert.equal(retainScopedHeroPhoto(painted,line,"other",[src]),null);
 assert.equal(retainScopedHeroPhoto(painted,line,"scene",["https://images.example/cat.jpg"]),null);
 assert.equal(retainScopedHeroPhoto(painted,line,"scene",[]),null);
 assert.equal(retainScopedHeroPhoto(null,line,"scene",[src]),null);
 assert.equal(retainScopedHeroPhoto({...painted,line:null},null,"scene",[src]),null);
});
test("mounted single-hero selection fills a gap without changing its actual URL or credits",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const guard=source.slice(source.indexOf("const retainedHeroSource="),source.indexOf("const photoUrl="));
 assert.match(guard,/line\?\.homeVisual==="photo"&&!galleryPage&&!resetFading/);
 assert.match(guard,/retainScopedHeroPhoto\(paintedHomePhoto\.current,line,frameKey,sourceImages/);
 assert.match(guard,/\.filter\(photo=>!exactBeat\|\|matchesContext\(photo.title,exactBeat\)\)/);
 assert.match(guard,/!failedUrls\?\.includes\(url\)/);
 assert.match(guard,/\{\.\.\.retainedHeroMetadata,imageUrl:retainedHeroSource\}/);
 assert.match(guard,/\|\|retainedHeroPhoto\|\|null/);
 assert.match(source,/const photoUrl=safeGalleryUrl\(currentPhoto\?\.imageUrl\)/);
});

import {singleHeroPhotoUnavailable} from "../app/lib/hudhud-empty-media-policy.mjs";
test("explicit hero decode failure offers retry without pretending a visual is ready",()=>{
 const base={explicit:true,visual:"photo",preparing:false,hasCandidate:false,hasRetained:false,failedCount:1};
 assert.equal(singleHeroPhotoUnavailable(base),true);
 assert.equal(singleHeroPhotoUnavailable({...base,failedCount:0}),false);
 assert.equal(singleHeroPhotoUnavailable({...base,hasCandidate:true}),false);
 assert.equal(singleHeroPhotoUnavailable({...base,hasRetained:true}),false);
 assert.equal(singleHeroPhotoUnavailable({...base,preparing:true}),false);
 assert.equal(singleHeroPhotoUnavailable({...base,explicit:false}),false);
 assert.equal(singleHeroPhotoUnavailable({...base,visual:"reference"}),false);
 assert.equal(singleHeroPhotoUnavailable({...base,visual:"unavailable",failedCount:0}),true);
});
test("mounted exhausted hero retry uses scoped failures and stays outside centered orb",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 assert.match(source,/const photoUnavailable=singleHeroPhotoUnavailable\(\{explicit:explicitPhotoTurn,visual:line\?\.homeVisual,\s*preparing:Boolean\(preparing\),hasCandidate:Boolean\(imageUrl\),hasRetained:Boolean\(previousPresentedUrl\),failedCount:failedUrls\?\.length\?\?0\}\)/);
 assert.match(source,/failedSources\?\.turn===line&&failedSources\?\.session===readerSession/);
 assert.ok(source.includes('className="shcMissingSlidePhoto hhTopicPlaceholder"'));
 assert.ok(source.includes('aria-label="Retry topic image search"'));
 assert.ok(source.includes("onIdlePhotoQuery(question)"));assert.ok(!source.includes("Verified image unavailable"));
});

import {refreshEmptyMediaExit} from "../app/lib/hudhud-empty-media-policy.mjs";
test("mid-departure pane swap retargets only same decoded source and scene",()=>{
 const makeImage=()=>({dataset:{ready:"true"},isConnected:true,complete:true,naturalWidth:120,naturalHeight:80,currentSrc:"/cat.webp"});
 const first=makeImage(),second=makeImage();
 const upper={dataset:{},querySelector:()=>first,contains:n=>n===first},lower={dataset:{},querySelector:()=>second,contains:n=>n===second};
 const root={dataset:{},contains:n=>n===upper||n===lower},key={};
 const stop=publishEmptyMediaStageSignal(root,upper,"current",key);
 const exit={pane:upper,image:first,scope:root.dataset.hudhudMediaScope,src:first.currentSrc,leg:{ms:250}};
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),exit);
 const swap=publishEmptyMediaStageSignal(root,lower,"current",key);
 stop();
 const refreshed=refreshEmptyMediaExit(root,[upper,lower],exit);
 assert.equal(refreshed.pane,lower);
 assert.equal(refreshed.image,second);
 assert.equal(refreshed.scope,exit.scope);
 assert.equal(refreshed.leg,null);
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],refreshed),refreshed);
 second.complete=false;
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 second.complete=true;second.currentSrc="/dog.webp";
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 second.currentSrc=first.currentSrc;second.dataset.ready="false";
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 second.dataset.ready="true";second.isConnected=false;
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 second.isConnected=true;second.naturalWidth=0;
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 second.naturalWidth=120;lower.inert=true;
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 lower.inert=false;
 const other=publishEmptyMediaStageSignal(root,lower,"current",{});
 assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 swap();other();
});
test("mounted flight refreshes the authoritative exit before rejecting the old pane",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 assert.match(source,/if\(exit&&canAutoFlight&&!pane\)exit=refreshEmptyMediaExit\(root,\[upper,lower\],exit\)/);
 assert.ok(source.indexOf("exit=refreshEmptyMediaExit")<source.indexOf("if(exit&&(!canAutoFlight||pane"));
 assert.match(source,/exit\.leg=advanceEmptyMediaFlight\(exit\.leg,flight\.p,target,elapsed,space\.reduce\)/);
});

import {selectEmptyMediaAwareDock} from "../app/lib/hudhud-empty-media-policy.mjs";
test("foreground fallback and verified-image departure take priority over passive research docking",()=>{
 const cinema={},parallel={};let cinemaOn=false,parallelOn=true;
 const root={querySelector:selector=>selector==='[data-cinema-dock="true"]'?(cinemaOn?cinema:null):selector==='[data-parallel-dock="true"]'?(parallelOn?parallel:null):null};
 assert.equal(selectEmptyMediaAwareDock(root,false),parallel);
 assert.equal(selectEmptyMediaAwareDock(root,true),null);
 assert.equal(selectEmptyMediaAwareDock(root,false),parallel);
 cinemaOn=true;
 assert.equal(selectEmptyMediaAwareDock(root,true),cinema);
 assert.equal(selectEmptyMediaAwareDock(root,false),cinema);
 cinemaOn=false;parallelOn=false;
 assert.equal(selectEmptyMediaAwareDock(root,true),null);
 assert.equal(selectEmptyMediaAwareDock(root,false),null);
});
test("mounted flight remeasures immediately when foreground fallback ownership changes",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 assert.match(source,/lastFallbackDockPriority=Boolean\(emptyPane\(\)\|\|centerLeg\|\|exit\)/);
 assert.match(source,/const marker=selectEmptyMediaAwareDock\(root,lastFallbackDockPriority\)/);
 assert.match(source,/if\(Boolean\(emptyPane\(\)\|\|centerLeg\|\|exit\)!==lastFallbackDockPriority\)dirty=true;/);
 assert.match(source,/!dock&&!dockMix/);
 assert.match(source,/dockMix=Math.min\(1,Math.max\(0,dockMix\+\(dock\?dt:-dt\)\)\)/);
 assert.match(source,/!flight\.anchor&&!flight\.held&&!flight\.coast/);
});

import {emptyMediaGeometryKey} from "../app/lib/hudhud-empty-media-policy.mjs";
test("geometry invalidation detects same-scope pane swaps and current-image departure",()=>{
 const upper=readyHeroPane(),lower=readyHeroPane(),root={dataset:{mediaPane:"top"},contains:n=>n===upper||n===lower},scope={};
 const before=emptyMediaGeometryKey(root,upper,lower);
 const first=publishEmptyMediaStageSignal(root,upper,"center",scope);
 const centered=emptyMediaGeometryKey(root,upper,lower);
 assert.notEqual(centered,before);
 assert.equal(emptyMediaGeometryKey(root,upper,lower),centered);
 const swapped=publishEmptyMediaStageSignal(root,lower,"center",scope);
 first();
 const swappedKey=emptyMediaGeometryKey(root,upper,lower);
 assert.notEqual(swappedKey,centered);
 const ready=publishEmptyMediaStageSignal(root,lower,"current",scope);
 swapped();
 const readyKey=emptyMediaGeometryKey(root,upper,lower);
 assert.notEqual(readyKey,swappedKey);
 root.dataset.mediaPane="bottom";
 const layoutKey=emptyMediaGeometryKey(root,upper,lower);
 assert.notEqual(layoutKey,readyKey);
 const readySwap=publishEmptyMediaStageSignal(root,upper,"current",scope);
 ready();
 assert.notEqual(emptyMediaGeometryKey(root,upper,lower),layoutKey);
 const newSubject=publishEmptyMediaStageSignal(root,upper,"center",{});
 const newKey=emptyMediaGeometryKey(root,upper,lower);
 readySwap();
 assert.equal(emptyMediaGeometryKey(root,upper,lower),newKey);
 newSubject();
 const inactive=emptyMediaGeometryKey(root,upper,lower);
 upper.dataset.hudhudEmptyMedia="center";
 assert.equal(emptyMediaGeometryKey(root,upper,lower),inactive);
});
test("mounted flight measures new pane geometry before selecting fallback targets",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 const measure=source.slice(source.indexOf("function measure():Space"),source.indexOf("let space=measure()"));
 const tick=source.slice(source.indexOf("tick(now:number"),source.indexOf("dispose(){"));
 assert.match(measure,/lastMeasuredMediaGeometry=emptyMediaGeometryKey\(root,upper,lower\)/);
 assert.match(tick,/if\(emptyMediaGeometryKey\(root,upper,lower\)!==lastMeasuredMediaGeometry\)dirty=true;/);
 assert.ok(tick.indexOf("emptyMediaGeometryKey(root,upper,lower)")<tick.indexOf("space=measure()"));
 assert.ok(tick.indexOf("space=measure()")<tick.indexOf("const center=pane&&canAutoFlight"));
 assert.ok(tick.indexOf("space=measure()")<tick.indexOf("const target=exit?emptyMediaExitTarget"));
});

import {scopedPhotoCenterMask} from "../app/lib/hudhud-empty-media-policy.mjs";
test("ordinary flight avoids the decoded image in its actual pane after departure",()=>{
 const upper=readyHeroPane(),lower=readyHeroPane(),root={dataset:{},contains:n=>n===upper||n===lower},scope={};
 const top={left:0,right:400,top:0,bottom:300},bottom={left:0,right:400,top:320,bottom:620};
 const topMask={left:76,right:324,top:54,bottom:246},bottomMask={left:76,right:324,top:374,bottom:566};
 assert.deepEqual(scopedPhotoCenterMask(root,upper,lower,top,bottom,true),topMask);
 assert.equal(scopedPhotoCenterMask(root,upper,lower,top,bottom,false),null);
 const first=publishEmptyMediaStageSignal(root,upper,"current",scope);
 assert.deepEqual(scopedPhotoCenterMask(root,upper,lower,top,bottom,false),topMask);
 const swap=publishEmptyMediaStageSignal(root,lower,"current",scope);
 first();
 assert.deepEqual(scopedPhotoCenterMask(root,upper,lower,top,bottom,true),bottomMask);
 assert.deepEqual(scopedPhotoCenterMask(root,upper,lower,top,bottom,false),bottomMask);
 Object.assign(upper.dataset,lower.dataset);
 assert.deepEqual(scopedPhotoCenterMask(root,upper,lower,top,bottom,true),bottomMask);
 const pending=publishEmptyMediaStageSignal(root,upper,"center",{});
 swap();
 assert.equal(scopedPhotoCenterMask(root,upper,lower,top,bottom,false),null);
 pending();
 assert.deepEqual(scopedPhotoCenterMask(root,upper,lower,top,bottom,true),topMask);
});
test("mounted flight preserves the current image mask after exit without blocking empty-media centering",()=>{
 const source=readFileSync(new URL("../app/components/hudhud-flight-binding.ts",import.meta.url),"utf8");
 assert.match(source,/const photoMask=scopedPhotoCenterMask\(root,upper,lower,top,bottom,photo\)/);
 assert.match(source,/if\(photoMask\)blocked.push\(photoMask\)/);
 assert.ok(source.indexOf("fallbackBlocked=blocked.slice()")<source.indexOf("const photoMask="));
});


import {getEmptyMediaStageImage} from "../app/lib/hudhud-empty-media-policy.mjs";
test("renderer-owned layered evidence departs without selecting a decoy",()=>{
 const image={dataset:{ready:"true"},isConnected:true,complete:true,naturalWidth:200,naturalHeight:100,currentSrc:"/cat.webp"};
 const decoy={...image,currentSrc:"/other.webp"};
 const pane={dataset:{},contains:n=>n===image||n===decoy,querySelector:()=>decoy};
 const root={dataset:{},contains:n=>n===pane},key={};
 const stop=publishEmptyMediaStageSignal(root,pane,"current",key,{image,src:image.currentSrc});
 const scope=root.dataset.hudhudMediaScope;
 assert.equal(getEmptyMediaStageImage(root,pane,scope),image);
 const exit={pane,image,scope,src:"/cat.webp",leg:null};
 assert.equal(refreshEmptyMediaExit(root,[pane],exit),exit);
 image.currentSrc="/dog.webp";assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
 assert.equal(refreshEmptyMediaExit(root,[pane],exit),null);
 image.currentSrc="/cat.webp";image.dataset.ready="false";
 assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
 image.dataset.ready="true";image.isConnected=false;
 assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
 stop();assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
});
test("premature explicit evidence stays centered and ignores ready decoy",()=>{
 const image={dataset:{ready:"true"},isConnected:true,complete:false,naturalWidth:0,naturalHeight:0,currentSrc:"/cat.webp"};
 const decoy={...image,complete:true,naturalWidth:100,naturalHeight:100};
 const pane={dataset:{},contains:n=>n===image||n===decoy,querySelector:()=>decoy};
 const root={dataset:{},contains:n=>n===pane},key={};
 const stop=publishEmptyMediaStageSignal(root,pane,"current",key,{image,src:image.currentSrc});
 const scope=root.dataset.hudhudMediaScope;
 assert.ok(emptyMediaStageMatches(root,pane,scope,"center"));
 assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
 image.complete=true;image.naturalWidth=100;image.naturalHeight=100;
 assert.equal(getEmptyMediaStageImage(root,pane,scope),null,"late decode requires new publication");
 const next=publishEmptyMediaStageSignal(root,pane,"current",key,{image,src:image.currentSrc});
 stop();assert.equal(getEmptyMediaStageImage(root,pane,scope),image);
 next();assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
});
test("explicit pane swap retargets only a fresh publication for same scene and source",()=>{
 const make=()=>({dataset:{ready:"true"},isConnected:true,complete:true,naturalWidth:100,naturalHeight:100,currentSrc:"/cat.webp"});
 const first=make(),second=make(),rogue=make();
 const upper={dataset:{},contains:n=>n===first},lower={dataset:{},contains:n=>n===second||n===rogue,querySelector:()=>rogue};
 const root={dataset:{},contains:n=>n===upper||n===lower},key={};
 const old=publishEmptyMediaStageSignal(root,upper,"current",key,{image:first,src:first.currentSrc});
 const scope=root.dataset.hudhudMediaScope,exit={pane:upper,image:first,scope,src:first.currentSrc,leg:{ms:50}};
 const swapped=publishEmptyMediaStageSignal(root,lower,"current",key,{image:second,src:second.currentSrc});
 old();const refreshed=refreshEmptyMediaExit(root,[upper,lower],exit);
 assert.equal(refreshed.image,second);assert.equal(refreshed.leg,null);
 second.isConnected=false;assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);
 second.isConnected=true;const newSubject=publishEmptyMediaStageSignal(root,lower,"current",{},{image:second,src:second.currentSrc});
 swapped();assert.equal(refreshEmptyMediaExit(root,[upper,lower],exit),null);newSubject();
});

test("decoded full-bleed image yields to a clear off-photo resting point in either pane",()=>{
 const other={left:0,right:390,top:330,bottom:650};
 const upperExit=emptyMediaExitTarget({position:{x:195,y:160},media,other,visible,radius:28});
 assert.ok(upperExit);assert.ok(upperExit.y>=other.top+28);
 const lowerExit=emptyMediaExitTarget({position:{x:195,y:490},media:other,other:media,visible,radius:28});
 assert.ok(lowerExit);assert.ok(lowerExit.y<=media.bottom-28);
 const blockedExit=emptyMediaExitTarget({position:{x:195,y:160},media,other,visible,radius:28,blocked:[other]});
 assert.ok(blockedExit);assert.ok(blockedExit.y<=media.bottom-28);
});
test("off-photo departure respects caption obstacles and does not settle in clipped space",()=>{
 const other={left:0,right:390,top:330,bottom:650};
 const blocked=[{left:0,right:250,top:330,bottom:650}];
 const target=emptyMediaExitTarget({position:{x:195,y:160},media,other,visible,radius:28,blocked});
 assert.ok(target);assert.ok(target.x>=278&&target.y>=358);
 const clipped=emptyMediaExitTarget({position:{x:195,y:160},media,other,visible:{...visible,bottom:350},radius:28});
 assert.ok(clipped);assert.ok(clipped.y<=292);
});

test("revoked explicit decode recenters the same scoped pane until fresh verified publication",()=>{
 const failures=[
  image=>{image.currentSrc="/dog.webp"},
  image=>{image.dataset.ready="false"},
  image=>{image.isConnected=false},
  image=>{image.complete=false},
  image=>{image.naturalWidth=0},
  image=>{image.naturalHeight=0}
 ];
 for(const fail of failures){
  const make=()=>({dataset:{ready:"true"},isConnected:true,complete:true,naturalWidth:100,naturalHeight:100,currentSrc:"/cat.webp"});
  const image=make(),decoy=make();
  const pane={dataset:{},contains:n=>n===image||n===decoy,querySelector:()=>decoy};
  const root={dataset:{},contains:n=>n===pane},key={};
  const stop=publishEmptyMediaStageSignal(root,pane,"current",key,{image,src:image.currentSrc});
  const scope=root.dataset.hudhudMediaScope;
  const exit={pane,image,scope,src:image.currentSrc,leg:null};
  assert.equal(getEmptyMediaStageImage(root,pane,scope),image);
  fail(image);
  assert.equal(findEmptyMediaStagePane(root,[pane],scope,"center"),pane);
  assert.equal(pane.dataset.hudhudEmptyMedia,"center");
  assert.equal(root.dataset.hudhudMediaScope,scope);
  assert.equal(refreshEmptyMediaExit(root,[pane],exit),null);
  assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
  Object.assign(image,make());
  assert.equal(getEmptyMediaStageImage(root,pane,scope),null,"recovered pixels need a fresh relevance/decode publication");
  const fresh=publishEmptyMediaStageSignal(root,pane,"current",key,{image,src:image.currentSrc});
  stop();
  assert.equal(getEmptyMediaStageImage(root,pane,scope),image);
  assert.equal(findEmptyMediaStagePane(root,[pane],scope,"center"),null);
  fresh();
 }
});
test("decode revocation invalidates geometry in swapped pane and cannot revive an obsolete scope",()=>{
 const image={dataset:{ready:"true"},isConnected:true,complete:true,naturalWidth:100,naturalHeight:100,currentSrc:"/cat.webp"};
 const upper={dataset:{},contains:()=>false},lower={dataset:{},contains:n=>n===image};
 const root={dataset:{},contains:n=>n===upper||n===lower},key={};
 const first=publishEmptyMediaStageSignal(root,upper,"center",key);
 const scope=root.dataset.hudhudMediaScope;
 const current=publishEmptyMediaStageSignal(root,lower,"current",key,{image,src:image.currentSrc});
 first();
 const geometry=emptyMediaGeometryKey(root,upper,lower);
 image.complete=false;
 assert.notEqual(emptyMediaGeometryKey(root,upper,lower),geometry);
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"center"),lower);
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"current"),null);
 const other=publishEmptyMediaStageSignal(root,upper,"center",{});
 image.complete=true;current();
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],scope,"center"),null);
 assert.equal(findEmptyMediaStagePane(root,[upper,lower],root.dataset.hudhudMediaScope,"center"),upper);
 other();
});

test("legacy mounted hero requires decoded pixels at publication and cannot inherit late readiness",()=>{
 const image={dataset:{ready:"true"},isConnected:true,complete:false,naturalWidth:0,naturalHeight:0,currentSrc:"/cat.webp"};
 const pane={dataset:{},contains:n=>n===image,querySelector:()=>image};
 const root={dataset:{},contains:n=>n===pane},key={};
 const pending=publishEmptyMediaStageSignal(root,pane,"current",key);
 const scope=root.dataset.hudhudMediaScope;
 assert.equal(findEmptyMediaStagePane(root,[pane],scope,"center"),pane);
 assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
 image.complete=true;image.naturalWidth=100;image.naturalHeight=100;
 assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
 const ready=publishEmptyMediaStageSignal(root,pane,"current",key);
 pending();assert.equal(getEmptyMediaStageImage(root,pane,scope),image);
 ready();assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
});
test("legacy mounted hero loses readiness when its exact node or source is replaced",()=>{
 const make=()=>({dataset:{ready:"true"},isConnected:true,complete:true,naturalWidth:100,naturalHeight:100,currentSrc:"/cat.webp"});
 for(const fail of [image=>{image.currentSrc="/dog.webp"},image=>{image.isConnected=false},image=>{image.dataset.ready="false"},image=>{image.complete=false},image=>{image.naturalWidth=0}]){
  const image=make(),decoy=make();let visible=image;
  const pane={dataset:{},contains:n=>n===visible,querySelector:()=>visible};
  const root={dataset:{},contains:n=>n===pane},key={};
  const stop=publishEmptyMediaStageSignal(root,pane,"current",key);
  const scope=root.dataset.hudhudMediaScope;
  assert.equal(getEmptyMediaStageImage(root,pane,scope),image);
  fail(image);
  assert.equal(findEmptyMediaStagePane(root,[pane],scope,"center"),pane);
  visible=decoy;
  assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
  const fresh=publishEmptyMediaStageSignal(root,pane,"current",key);
  stop();assert.equal(getEmptyMediaStageImage(root,pane,scope),decoy);
  fresh();
 }
 const first=make(),replacement=make();let visible=first;
 const pane={dataset:{},contains:n=>n===visible,querySelector:()=>visible};
 const root={dataset:{},contains:n=>n===pane},key={};
 const old=publishEmptyMediaStageSignal(root,pane,"current",key);
 const scope=root.dataset.hudhudMediaScope;
 visible=replacement;
 assert.equal(findEmptyMediaStagePane(root,[pane],scope,"center"),pane);
 assert.equal(getEmptyMediaStageImage(root,pane,scope),null);
 const fresh=publishEmptyMediaStageSignal(root,pane,"current",key);
 old();assert.equal(getEmptyMediaStageImage(root,pane,scope),replacement);
 fresh();
});


test("member parallel public research does not take ownership from private Stories routing",()=>{
 const member=readFileSync(new URL("../app/search/SearchMemberHome.tsx",import.meta.url),"utf8");
 const route=member.slice(member.indexOf(" const runQuestion="));
 const privateCharacter=route.indexOf("if(storiesCommand&&storiesCommand.kind");
 const privateStudio=route.indexOf("if(storiesLaunch){");
 const parallel=route.indexOf("if(parseParallelResearch(text)&&fusionPort.current?.(text))");
 const profile=route.indexOf("if(hudHudProfileSlideIntent(text))");
 assert.ok(privateCharacter>=0&&privateCharacter<privateStudio&&privateStudio<parallel&&parallel<profile);
});

test("actual mounted hero attachment invalidates same-URL readiness before its own decode",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const callback=source.slice(source.indexOf(" const commitHomePhotoElement="),source.indexOf(" const isCurrentHomePhoto="));
 const element={current:null},attempt={current:null},settled={current:null},decode={current:null};
 const attachments=[];const commit=new Function("useCallback","homePhotoElement","homePhotoAttempt","settledHomePhotoAttempt","homePhotoDecode","setMountedHomePhoto",callback.replace("(node:HTMLImageElement|null)","(node)")+"\nreturn commitHomePhotoElement;")(fn=>fn,element,attempt,settled,decode,value=>attachments.push(value));
 const mount=()=>({dataset:{ready:"true"},currentSrc:"/cat.webp",isConnected:true,complete:true,naturalWidth:100,naturalHeight:100});
 const old=mount(),replacement=mount();
 commit(old);
 assert.equal(old.dataset.ready,"false");
 const first=attachments.at(-1);
 const oldAttempt={line:{},frameKey:"scene",src:old.currentSrc,node:old};
 attempt.current=oldAttempt;settled.current=oldAttempt;decode.current={attempt:oldAttempt,img:old};old.dataset.ready="true";
 commit(old);assert.equal(attachments.length,1);assert.equal(attempt.current,oldAttempt);assert.equal(settled.current,oldAttempt);
 commit(null);commit(replacement);
 assert.equal(element.current,replacement);assert.equal(attempt.current,null);assert.equal(settled.current,null);assert.equal(decode.current,null);
 assert.equal(replacement.dataset.ready,"false");
 assert.notEqual(attachments.at(-1),first);assert.equal(attachments.at(-1).node,replacement);
 const sameUrlAttempt={...oldAttempt,node:replacement};
 assert.equal(homePhotoAttemptMatches(sameUrlAttempt,oldAttempt,oldAttempt.line,"scene","/cat.webp"),false);
 assert.equal(homePhotoAttemptMatches(sameUrlAttempt,sameUrlAttempt,oldAttempt.line,"scene","/cat.webp"),true);
 assert.match(source,/image===homePhotoElement\.current&&homePhotoAttempt\.current===renderPhotoAttempt/);
 assert.match(source,/\},\[line,frameKey,imageUrl,mountedHomePhoto\]\);\s*const downloading=/);
 assert.match(source,/<img ref=\{commitHomePhotoElement\}/);
 const prior=attachments.at(-1);replacement.dataset.ready="true";
 commit(null);commit(replacement);
 assert.notEqual(attachments.at(-1),prior);assert.equal(replacement.dataset.ready,"false");
});

test("local identity dispatchers explicitly select the one official orb, not private chat imagery",()=>{
 const stack=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const guest=readFileSync(new URL("../app/search/SearchGuestHudHudHome.tsx",import.meta.url),"utf8");
 const member=readFileSync(new URL("../app/search/SearchMemberHome.tsx",import.meta.url),"utf8");
 const quick=readFileSync(new URL("../app/lib/hudhud-quick-greeting.ts",import.meta.url),"utf8");
 const greeting=new Function(quick.replace("export function hudHudLocalIdentityReply(reply:string):boolean","function hudHudLocalIdentityReply(reply)").replace("export function hudHudQuickGreeting(input:string","function hudHudQuickGreeting(input").replace("):string|null{","){")+"\nreturn {hudHudQuickGreeting,hudHudLocalIdentityReply};")();
 for(const words of ["Who are you?","I wanna know about you","What can you do?","Tell me what you look like","HudHud, what is your purpose?"]){
  for(const maintenance of [false,true])assert.equal(greeting.hudHudLocalIdentityReply(greeting.hudHudQuickGreeting(words,maintenance)),true,words);
 }
 for(const words of ["Hello","Are you listening?","Thank you","Show me cats","Who are you and show me dogs","What can you do about my account"]){
  const reply=greeting.hudHudQuickGreeting(words,false);
  assert.equal(reply!==null&&greeting.hudHudLocalIdentityReply(reply),false,words);
 }
 assert.match(guest,/languageReply\(greeting,dictation\.timing\.output\("answer"\),hudHudLocalIdentityReply\(greeting\)\)/);
 assert.match(guest,/localIdentity\?\{homeVisual:"identity" as const\}:\{\}/);
 assert.match(member,/hudHudLocalIdentityReply\(greeting\)\?\{homeVisual:"identity" as const\}:\{\}/);
 assert.match(stack,/const localIdentity=Boolean\(hasReply&&!preparing&&line\?\.homeVisual==="identity"\)/);
 assert.match(stack,/const singleHero=[^\n]+\|\|localIdentity;/);
 assert.match(stack,/const noWebPhotos=[^\n]+\|\|localIdentity;/);
 assert.match(stack,/if\(line\?\.homeVisual==="unavailable"\|\|salahGuide\|\|salahRequest\|\|localIdentity\)return \[\]/);
 assert.match(stack,/const displayedPreview=localIdentity\?null:/);
 assert.match(stack,/const imageUrl=localIdentity\?null:/);
 assert.match(stack,/const actAllowed=!localIdentity&&/);
 assert.match(stack,/\(!privateConversation\|\|localIdentity\|\|!!heldColorCue\|\|conversationOrb\)/);
 assert.match(stack,/HudHud · 1Muslim\.Live/);
 assert.equal((stack.match(/<HudHudNanoOrb\b/g)||[]).length,1);
 const guard=stack.slice(stack.indexOf("const emptyHeroEligible="),stack.indexOf("const emptyHeroDecoded="));
 const fields={dual:true,showOrb:true,hasReply:true,preparing:false,privateConversation:true,localIdentity:true,salahRequest:false,salahGuide:false,entryPreview:false,line:{homeVisual:"identity"},layeredMedia:false,suspended:false,shopping:false,showPrices:false,showingMembership:false,showingOffer:false,freeLimitReached:false,resetFading:false,pair:null,selectedGallery:[],displayedPreview:null,sourcePlayer:null,pillarCard:null,heldColorCue:null,quickPersonActive:false,directionMode:null,requestedVerseKey:null,quranAnalytics:false,prophetVisual:null,cinema:{open:false},nasa:{open:false},ambientImage:false,rapidPhotoSubject:"",inlineComposer:{active:false}};
 const evaluate=overrides=>{const p={...fields,...overrides};return new Function(...Object.keys(p),guard+"\nreturn emptyHeroEligible;")(...Object.values(p))};
 assert.equal(evaluate({}),true);
 assert.equal(evaluate({privateConversation:false}),true);
 assert.equal(evaluate({localIdentity:false,line:{homeVisual:"answer"}}),false);
 assert.equal(evaluate({localIdentity:false,line:{homeVisual:"photo"}}),false);
 assert.equal(evaluate({localIdentity:false,line:{homeVisual:"photo"},privateConversation:false}),true);
 for(const flag of ["preparing","salahRequest","salahGuide","entryPreview","layeredMedia","suspended","shopping","showPrices","showingMembership","showingOffer","freeLimitReached","resetFading","quickPersonActive","quranAnalytics","ambientImage"])assert.equal(evaluate({[flag]:true}),false,flag);
 for(const p of [{cinema:{open:true}},{nasa:{open:true}},{inlineComposer:{active:true}},{line:{homeVisual:"identity",profileAvatar:{}}},{pair:{}},{selectedGallery:[{}]},{displayedPreview:{}},{sourcePlayer:{}},{pillarCard:{}},{heldColorCue:{}},{requestedVerseKey:"2:1"},{directionMode:"qibla"},{prophetVisual:{}},{rapidPhotoSubject:"cats"}])assert.equal(evaluate(p),false,JSON.stringify(p));
 assert.equal(singleHeroEmptyMode({eligible:evaluate({}),verifiedDecoded:false,existingVisual:false}),"center");
 assert.match(guest,/!composer\?\.active&&!guestStoriesAction\(text,lastLine\.current\?\.content\|\|""\)&&parseParallelResearch\(text\)/);
 assert.ok(guest.indexOf("if(guestStoriesAction(spokenQuestion")<guest.indexOf("if(parseParallelResearch(spokenQuestion)"));
 assert.ok(member.indexOf("if(storiesLaunch){")<member.indexOf("if(parseParallelResearch(text)&&fusionPort.current?.(text))"));
});

test("centered drift never enters a diagonally adjacent control",()=>{
 const radius=40;
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const x=195+sx*30,y=160+sy*30;
  const control={left:sx>0?x:x-20,right:sx>0?x+20:x,top:sy>0?y:y-20,bottom:sy>0?y+20:y};
  for(let elapsedMs=0;elapsedMs<60000;elapsedMs+=16){
   const p=emptyMediaCenter({...geo,radius,blocked:[control],elapsedMs});
   assert.ok(p);
   const clearance=Math.hypot(Math.max(control.left-p.x,p.x-control.right,0),Math.max(control.top-p.y,p.y-control.bottom,0));
   assert.ok(clearance>=radius,`control clearance ${clearance} at ${elapsedMs} ms`);
  }
 }
});


test("decoded image departure finds a clear off-photo corridor between controls",()=>{
 const other={left:0,right:390,top:330,bottom:470};
 const visible={left:0,right:390,top:0,bottom:470},radius=30;
 const blocked=[{left:0,right:45,top:330,bottom:470},{left:177,right:213,top:330,bottom:470},{left:345,right:390,top:330,bottom:470}];
 const target=emptyMediaExitTarget({position:{x:195,y:160},media,other,visible,radius,blocked});
 const clearance=o=>Math.hypot(Math.max(o.left-target.x,target.x-o.right,0),Math.max(o.top-target.y,target.y-o.bottom,0));
 assert.ok(target);assert.ok(clearance(media)>=radius);assert.ok(blocked.every(o=>clearance(o)>=radius));
 assert.ok(target.y>=other.top+radius&&target.y<=other.bottom-radius);
 assert.equal(emptyMediaExitTarget({position:{x:195,y:160},media,other,visible,radius,blocked:[media,other]}),null);
});


test("a decoded Home photo cannot be rejected by the delayed load timeout",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 assert.match(source,/settledHomePhotoAttempt\.current=attempt;\s*setSettledHomePhoto\(attempt\)/);
 const guard=source.match(/if\((homePhotoAttempt\.current===attempt&&settledHomePhotoAttempt\.current!==attempt)\)failHomePhoto\(imageUrl,attempt\)/)?.[1];
 assert.ok(guard);
 const pending=new Function("homePhotoAttempt","settledHomePhotoAttempt","attempt","return "+guard);
 const active={},stale={};
 assert.equal(pending({current:active},{current:null},active),true);
 assert.equal(pending({current:active},{current:active},active),false);
 assert.equal(pending({current:active},{current:null},stale),false);
 assert.match(source,/sourceImages\.length>1\?8000:20000/);
});
test("an incoming photo without an approved predecessor does not fade from white",()=>{
 const source=readFileSync(new URL("../app/search/SearchHudHudCardStack.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/search/search-hudhud-stable-presentation.css",import.meta.url),"utf8");
 assert.match(source,/data-photo-blend=\{hasReply&&previousPresentedUrl&&previousPresentedUrl!==imageUrl/);
 assert.match(css,/data-ready="true"\]:not\(\[data-photo-blend="true"\]\)\{\s*animation:none!important;transition:none!important;opacity:1!important/);
 assert.match(css,/data-ready="false"\]\{\s*animation:none!important;transition:none!important;opacity:0!important;visibility:hidden!important/);
});
