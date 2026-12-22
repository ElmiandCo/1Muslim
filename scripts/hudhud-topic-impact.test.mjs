import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {topicImpactFrame,TOPIC_FLIGHT_MS,TOPIC_REVEAL_MS,topicImpactSubjectKey,reconcileTopicPhotoMetadata,selectTopicImpactPhoto,rememberTopicPhotoRejections,topicImpactRejectedUrls} from "../app/lib/hudhud-topic-impact.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("real flight starts from actual position and lands once inside the presentation pane",()=>{
 const a={x:22,y:40},b={x:460,y:230};
 assert.deepEqual(topicImpactFrame(a,b,0),{...a,spin:0,scale:1,done:false});
 const half=topicImpactFrame(a,b,540);assert.equal(half.done,false);assert.ok(half.x>a.x&&half.x<b.x);
 const end=topicImpactFrame(a,b,TOPIC_FLIGHT_MS);
 assert.ok(Math.abs(end.x-b.x)<.0001&&Math.abs(end.y-b.y)<.0001);
 assert.equal(end.done,true);assert.ok(TOPIC_FLIGHT_MS+TOPIC_REVEAL_MS<2000);
 assert.equal(topicImpactFrame(a,b,0,true).done,true);
 assert.equal(topicImpactSubjectKey(" Basketball  "),"basketball");
});
test("decoded source must wait for the actual orb impact; user grabs defer rather than reveal",()=>{
 const hero=read("app/search/HudHudTopicImpact.tsx"),flight=read("app/components/hudhud-flight-binding.ts"),css=read("app/search/hudhud-topic-impact.css"),home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(hero,/await decodeHomePhoto\(node,current\.src\)/);
 assert.match(hero,/requestHudHudTopicImpact\(host,id,point=>/);
 assert.match(hero,/old\.phase==="flight"\?\{\.\.\.old,phase:"shown",point\}/);
 assert.match(flight,/flight\.held\|\|pointer!==null\|\|flight\.coast>0/);
 assert.match(flight,/topicImpacts\.get\(root\)===pendingTopic/);
 assert.match(css,/visibility:hidden;opacity:0/);
 assert.match(css,/clip-path:circle\(0 at var\(--hh-impact-x/);
 assert.match(home,/topicHero\.active\?\(topicHero\.photo\?/);
 assert.match(home,/actAllowed&&!topicHero\.active/);
 assert.match(hero,/prefetchHudHudTopicPhotos\(subject,ctrl\.signal\)/);
 assert.match(hero,/reconcileTopicPhotoMetadata\(current\.photo,current\.src,current\.origin,photos,prefetched/);
 assert.match(hero,/old\?\.id===current\.id\?\{\.\.\.old,photo:revision\.photo,origin:revision\.origin\}/);
 assert.match(hero,/revision\.action==="reject"\)\{fail\(current\.id,current\.src\)/);
});
test("first production-only notice uses a global primary key and no personal data",()=>{
 const route=read("app/api/hudhud/topic-impact-notice/route.ts"),migration=read("supabase/migrations/20261222032633_hudhud_launch_notice_claims.sql");
 assert.match(route,/VERCEL_ENV!=="production"/);
 assert.match(route,/req\.nextUrl\.hostname!=="1muslim\.live"/);
 assert.match(route,/error\?\.code==="23505"/);
 assert.match(migration,/release_key text primary key/);
 assert.match(migration,/enable row level security/);
 assert.match(migration,/revoke all on table .* from public, anon, authenticated, service_role/);
 assert.doesNotMatch(migration,/user_id|email|transcript/);
});

test("the visible impact photograph inherits the existing media and camera gesture contracts",()=>{
 const media=read("app/search/hudhud-dual-media.css"),camera=read("app/search/hudhud-dual-home.css");
 const stage=read("app/search/HudHudTopicImpact.tsx"),home=read("app/search/SearchHudHudCardStack.tsx");
 assert.match(stage,/<div className="hhTopicImpactStage"[\s\S]*?<img ref=\{image\}/);
 assert.match(home,/className="shcStableRoot"[\s\S]*?\{topicHero\.stage\}/);
 const matches=[...media.matchAll(/\.hhPanes>\[data-media-(?:gestures|framing=true)\]\s*:is\(([^}]*?)\)\{([^}]+)\}/g)].filter(m=>m[1].includes(".hhTopicImpactStage>img"));
 assert.equal(matches.length,3,"transform, active framing, and reduced-motion contracts");
 assert.match(matches[0][2],/translate3d\(var\(--hh-media-x,0px\),var\(--hh-media-y,0px\),0\)\s*rotate\(var\(--hh-media-angle,0deg\)\) scale\(var\(--hh-media-scale,1\)\)/);
 for(const m of matches.slice(1))assert.match(m[2],/transition:none!important/);
 assert.match(camera,/\.hhPanes :is\([^}]*?\.hhTopicImpactStage>img[^}]*?\)\{\s*transform-origin:var\(--hh-origin,center\)!important;scale:var\(--hh-zoom,1\)!important/);
 for(const m of matches)assert.doesNotMatch(m[1],/hhTopicImpact(?:Pulse|Bird|Credit)/);
});

test("retained topic pixels accept corrected same-asset metadata without replaying flight",()=>{
 const original={src:"https://example.test/1.jpg",title:"old",source:"old-credit",valid:true};
 const correction={...original,title:"corrected",source:"new-credit"};
 const invalid={...correction,valid:false};
 const unrelated={...original,src:"https://example.test/2.jpg"};
 const run=(current=original,origin="lookup",home=[],lookup=[],blocked=[])=>reconcileTopicPhotoMetadata(current,current.src,origin,home,lookup,p=>p.src,p=>p.valid,blocked);
 assert.deepEqual(run(),{action:"retain"});
 assert.deepEqual(run(original,"lookup",[unrelated]),{action:"retain"});
 assert.deepEqual(run(original,"lookup",[correction],[original]),{action:"correct",photo:correction,origin:"home"});
 assert.deepEqual(run(original,"lookup",[],[correction]),{action:"correct",photo:correction,origin:"lookup"});
 assert.deepEqual(run(correction,"home",[],[original]),{action:"retain"});
 assert.deepEqual(run(original,"home",[invalid],[original]),{action:"reject"});
 assert.deepEqual(run(original,"lookup",[correction,invalid],[original]),{action:"reject"});
 assert.deepEqual(run(original,"lookup",[],[invalid]),{action:"reject"});
 assert.deepEqual(run(invalid,"home",[],[]),{action:"reject"});
 assert.deepEqual(run(original,"home",[correction],[],[original.src]),{action:"reject"});
 assert.deepEqual(run(original,"home",[original,correction]),{action:"correct",photo:correction,origin:"home"});
});

test("global notice claim rejects spoofed origins without verified owner authorization",async()=>{
 const source=read("app/api/hudhud/topic-impact-notice/route.ts")
  .replace(/^import .*;$/gm,"").replace(/export (const|async function)/g,"$1")
  .replace("notice:string|null","notice").replace("req:NextRequest","req");
 const calls=[];
 let claimed=false;
 async function invoke({env="production",hostname="1muslim.live",origin="https://1muslim.live",site=null,user=null,authError=null,owner=false,authorityError=false,insertError=null}={}){
  const header={origin,"sec-fetch-site":site};
  const context={
   process:{env:{VERCEL_ENV:env,NEXT_PUBLIC_SUPABASE_URL:"https://fixture.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture"}},
   NextResponse:{json:(body,options)=>({body,...options})},AbortSignal,
   createSessionClient:async()=>({auth:{getUser:async()=>{calls.push("auth");return {data:{user},error:authError}}}}),
   getHudHudAccountAuthority:async id=>{calls.push("authority:"+id);if(authorityError)throw Error("fixture");return {isOwner:owner}},
   createClient:()=>({from:table=>({insert:row=>({abortSignal:async()=>{
    calls.push("insert:"+table+":"+Object.keys(row).join(","));
    if(insertError)return {error:insertError};
    if(claimed)return {error:{code:"23505"}};
    claimed=true;return {error:null};
   }})})})
  };
  const post=runInNewContext(source+"\nPOST",context);
  return post({nextUrl:{hostname},headers:{get:k=>header[k]??null}});
 }
 const identity={id:"fixture-owner",is_anonymous:false};
 const check=async(options,status,expectedCalls,notice=false)=>{
  calls.length=0;
  const result=await invoke(options);
  assert.equal(result.status,status);
  assert.deepEqual(calls,expectedCalls);
  assert.equal(typeof result.body.notice==="string",notice);
  assert.equal(result.headers["Cache-Control"],"private, no-store");
 };
 await check({env:"preview",user:identity,owner:true},200,[]);
 await check({hostname:"preview.invalid",user:identity,owner:true},200,[]);
 await check({origin:"https://evil.invalid",user:identity,owner:true},200,[]);
 await check({site:"cross-site",user:identity,owner:true},200,[]);
 await check({},401,["auth"]);
 await check({user:{...identity,is_anonymous:true},owner:true},401,["auth"]);
 await check({user:identity,authError:new Error("fixture"),owner:true},401,["auth"]);
 await check({user:identity},403,["auth","authority:fixture-owner"]);
 await check({user:identity,authorityError:true},503,["auth","authority:fixture-owner"]);
 const authorized=["auth","authority:fixture-owner","insert:hudhud_launch_notice_claims:release_key"];
 await check({user:identity,owner:true,insertError:{code:"XX000"}},503,authorized);
 await check({user:identity,owner:true,site:"same-origin"},200,authorized,true);
 await check({user:identity,owner:true,site:"same-origin"},200,authorized);
});

test("the topic image acquisition deadline releases the stage and rejects late results",()=>{
 const hero=read("app/search/HudHudTopicImpact.tsx");
 const effect=hero.match(/const waiting=!current\|\|current\.phase==="decoding";\s*useLayoutEffect\(\(\)=>\{([\s\S]*?)\n \},\[key,active,waiting\]\);/);
 assert.ok(effect,"deadline is stable across failed decoding candidates");
 const activeExpression=hero.match(/const active=([^;]+);/)[1];
 const activeFor=(key,unavailable)=>runInNewContext(activeExpression,{key,unavailable});
 const key={subjectKey:"cats"},next={subjectKey:"dogs"},repeat={subjectKey:"cats"};
 let unavailable=null,activeKey={current:key},pending=null,clears=0;
 const window={setTimeout(fn,ms){assert.equal(ms,12000);pending=fn;return 1}};
 const clearTimeout=()=>{pending=null;clears++};
 const arm=(key,active,waiting)=>runInNewContext("(function(){"+effect[1]+"})()",{key,active,waiting,activeKey,window,clearTimeout,setUnavailable:v=>{unavailable=v}});
 assert.equal(activeFor(key,unavailable),true);
 const cleanup=arm(key,true,true);assert.equal(typeof pending,"function");
 pending();assert.equal(activeKey.current,null);assert.equal(unavailable,key);
 assert.equal(activeFor(key,unavailable),false);cleanup();assert.equal(clears,1);
 assert.equal(arm(key,false,true),undefined);assert.equal(pending,null);
 assert.equal(activeFor(repeat,unavailable),true);
 activeKey.current=next;const cancelOld=arm(key,true,true);pending();
 assert.equal(activeKey.current,next);assert.equal(unavailable,key);cancelOld();
 assert.equal(arm(next,true,false),undefined);assert.equal(pending,null);
 assert.match(hero,/useMemo<TopicLease\|null>\(\(\)=>subjectKey\?\{subjectKey,requestScope\}:null,\[subjectKey,requestScope\]\)/);
 assert.match(hero,/activeKey\.current=active\?key:null/);
 assert.match(hero,/!ctrl\.signal\.aborted&&activeKey\.current===key\)setLookup/);
 assert.match(hero,/if\(!active\|\|!key\)\{if\(frame\)setFrame\(null\);return\}/);
 assert.match(hero,/const current=active&&frame\?\.key===key\?frame:null/);
 assert.match(hero,/const stage=active\?<div/);
});


test("initial topic acquisition never leases a stale lookup copy against authoritative Home metadata",()=>{
 const a={src:"https://fixture.invalid/a.jpg",title:"old",valid:true,preferred:true};
 const bad={...a,valid:false},corrected={...a,title:"corrected",preferred:false};
 const b={...a,src:"https://fixture.invalid/b.jpg",preferred:false};
 const select=(home,lookup,blocked=[])=>selectTopicImpactPhoto(home,lookup,p=>p.src,p=>p.valid,p=>p.preferred,blocked);
 assert.deepEqual(select([], [a]),{photo:a,src:a.src,origin:"lookup"});
 assert.deepEqual(select([bad,b],[a]),{photo:b,src:b.src,origin:"home"});
 assert.equal(select([bad],[a]),null);
 assert.deepEqual(select([corrected],[a]),{photo:corrected,src:a.src,origin:"home"});
 assert.deepEqual(select([a,b],[bad]),{photo:a,src:a.src,origin:"home"});
 assert.deepEqual(select([a,b],[a],[a.src]),{photo:b,src:b.src,origin:"home"});
 assert.deepEqual(select([corrected,bad,b],[a]),{photo:b,src:b.src,origin:"home"});
 assert.deepEqual(select([],[a,bad,b]),{photo:b,src:b.src,origin:"lookup"});
 assert.deepEqual(select([],[b,a]),{photo:a,src:a.src,origin:"lookup"});
 assert.equal(select([b],[],[b.src]),null);
 const hero=read("app/search/HudHudTopicImpact.tsx");
 assert.match(hero,/selectTopicImpactPhoto\(photos,prefetched,photoSrc/);
 assert.match(hero,/if\(selected\)setFrame\(\{key,id:"topic-"\+\(\+\+nextId\),\.\.\.selected,phase:"decoding"\}\)/);
});


test("explicit Home rejection remains blocked across partial feed updates within the request",()=>{
 const a={src:"https://fixture.invalid/a",valid:true,preferred:true};
 const bad={...a,valid:false},b={src:"https://fixture.invalid/b",valid:true,preferred:false};
 const remember=(previous,home)=>rememberTopicPhotoRejections(previous,home,p=>p.src,p=>p.valid);
 const select=(home,lookup,blocked=[])=>selectTopicImpactPhoto(home,lookup,p=>p.src,p=>p.valid,p=>p.preferred,blocked);
 const empty=[];assert.equal(remember(empty,[a]),empty);
 const blocked=remember(empty,[bad]);assert.deepEqual(blocked,[a.src]);
 assert.equal(remember(blocked,[]),blocked);
 assert.equal(remember(blocked,[bad]),blocked);
 assert.equal(remember(blocked,[a]),blocked);
 assert.equal(select([],[a],blocked),null);
 assert.deepEqual(select([],[a,b],blocked),{photo:b,src:b.src,origin:"lookup"});
 assert.equal(select([],[a],remember([],[])).photo,a,"new lease starts independently");
 const full=Array.from({length:40},(_,i)=>"https://fixture.invalid/"+i);
 assert.equal(remember(full,[]),full);
 assert.equal(remember(full,[bad]),null,"overflow must not forget earlier rejections");
 const hero=read("app/search/HudHudTopicImpact.tsx");
 assert.match(hero,/homeRejections\?\.key===key\?homeRejections\.urls:\[\]/);
 assert.match(hero,/if\(!observed\)\{activeKey\.current=null;setUnavailable\(key\);return\}/);
 assert.match(hero,/if\(observed!==previous\)setHomeRejections\(\{key,urls:observed\}\)/);
 assert.match(hero,/const blocked=\[\.\.\.\(rejected\.key===key\?rejected\.urls:\[\]\),\.\.\.observed\]/);
});

test("explicit scene navigation relinquishes topic hero for this request only",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const sessionExpression=home.match(/const presentationSession=([^;]+);/)?.[1];
 const manualExpression=home.match(/const manualTopicSelection=([^;]+);/)?.[1];
 const selectBody=home.match(/const selectManualSlide=useCallback\(\(index:number\)=>\{([\s\S]*?)\n\s*\},/)?.[1];
 const playBody=home.match(/const playSelectedSlide=useCallback\(\(index:number,preserveSound\?:boolean\)=>\{([\s\S]*?)\n\s*\},/)?.[1];
 assert.ok(sessionExpression&&manualExpression&&selectBody&&playBody);
 const scope=(readerSession,storyboard,question)=>runInNewContext(sessionExpression,{readerSession,storyboard,question});
 const first=scope("guest-1-0",null,"cats"),repeat=scope("guest-2-0",null,"cats");
 assert.notEqual(first,repeat);
 assert.equal(scope("member-1",{sessionId:"auto-scene-2"},"cats"),"member-1");
 let manualTopicSession=null;const calls=[];
 const selected=presentationSession=>runInNewContext(manualExpression,{manualTopicSession,presentationSession});
 const select=(index,presentationSession=first)=>runInNewContext("(function(){"+selectBody+"})()",{index,presentationSession,scenes:[1,2,3],selectSlideFromOwner:i=>calls.push(i),setManualTopicSession:v=>{manualTopicSession=v}});
 assert.equal(selected(first),false);
 select(-1);select(3);select(1.5);assert.deepEqual(calls,[]);
 assert.equal(selected(first),false);
 select(1);assert.deepEqual(calls,[1]);assert.equal(selected(first),true);
 select(0);assert.deepEqual(calls,[1,0]);assert.equal(selected(first),true);
 assert.equal(selected(repeat),false);
 const play=(index,sceneIndex)=>runInNewContext("(function(){"+playBody+"})()",{index,sceneIndex,preserveSound:true,presentationSession:repeat,scenes:[1,2,3],playSlideFromOwner:(i,s)=>calls.push(i,s),setManualTopicSession:v=>{manualTopicSession=v}});
 play(0,0);assert.equal(selected(repeat),false);
 play(2,0);assert.equal(selected(repeat),true);assert.deepEqual(calls.slice(-2),[2,true]);
 assert.match(home,/impactSubject&&!manualTopicSelection&&!manualPhoto&&!activeDirectedPhoto\?\.pinned&&showOrb/);
 assert.match(home,/useHudHudTopicImpact\(\{root:panes\.root,subject:impactSubject,enabled:impactEnabled,requestScope:presentationSession,/);
 assert.match(home,/togglePause=\{onPause\} playFrom=\{onPlayFrom\} select=\{onSelectSlide\}/);
 assert.match(home,/onPause=\{onPause\} onSelectSlide=\{onSelectSlide\} onReset=\{requestPresentationReset\}/);
 assert.match(home,/select=\{onSelectSlide\} playFrom=\{onPlayFrom\} togglePause=\{onPause\}/);
 assert.match(home,/if\(next!==sceneIndex\)onSelectSlide\(next\)/);
 const guest=read("app/search/SearchGuestHudHudHome.tsx"),member=read("app/search/SearchMemberHome.tsx");
 assert.match(guest,/readerSession=\{"guest-"\+requestId\+"-"\+\(activeVoice\?\.id\?\?0\)\}/);
 assert.match(member,/readerSession=\{"member-"\+\(request\?\.token\?\?0\)\}/);
});

test("authoritative pre-filtered Home metadata rejects old lookup and retained assets",()=>{
 const a={src:"https://fixture.invalid/a",thumb:"https://fixture.invalid/t",valid:true,preferred:true};
 const bad={...a,valid:false},b={src:"https://fixture.invalid/b",thumb:null,valid:true,preferred:false};
 const negative=rows=>topicImpactRejectedUrls(rows,p=>[p.src,p.thumb],p=>p.valid);
 const remember=(old,rows,explicit=[])=>rememberTopicPhotoRejections(old,rows,p=>p.src,p=>p.valid,explicit);
 const select=(rows,lookup,blocked=[])=>selectTopicImpactPhoto(rows,lookup,p=>p.src,p=>p.valid,p=>p.preferred,blocked);
 const raw=[bad,b],filtered=raw.filter(p=>p.valid);
 assert.equal(select(filtered,[a]).photo,a,"old filtered-only behavior reproduces the bug");
 assert.deepEqual(negative(raw),[a.src,a.thumb]);
 const blocked=remember([],filtered,negative(raw));
 assert.deepEqual(blocked,[a.src,a.thumb]);
 assert.equal(select(filtered,[a],blocked).photo,b);
 assert.equal(select([],[{...a,src:a.thumb}],blocked),null);
 assert.deepEqual(reconcileTopicPhotoMetadata(a,a.src,"lookup",filtered,[a],p=>p.src,p=>p.valid,blocked),{action:"reject"});
 assert.deepEqual(negative([a,a,b]),[],"duplicates are not revocation");
 assert.deepEqual(negative([]),[],"missing rows are not revocation");
 assert.equal(remember(blocked,[a]),blocked,"negative observation survives partial feed and ambiguous later correction");
 assert.equal(remember([],[],Array.from({length:41},(_,i)=>"https://fixture.invalid/"+i)),null);
 assert.equal(select([a],[],remember([],[])).photo,a,"new request gets fresh lease");
 const home=read("app/search/SearchHudHudCardStack.tsx"),hero=read("app/search/HudHudTopicImpact.tsx");
 assert.match(home,/useHomeSourcedPhotos\(committedImpactMetadata\?question:""\)/);
 assert.match(home,/impactEnabled&&committedImpactTopic&&impactSubject===committedImpactTopic/);
 assert.match(home,/topicImpactRejectedUrls\(\[\.\.\.\(preparing\?\[\]:line\?\.images\|\|\[\]\),\.\.\.topicImages,\.\.\.rawHomeTopicPhotos\]/);
 assert.match(home,/sourceImageEligible\(image\)/);
 assert.match(home,/authoritativeRejectedUrls:authoritativeTopicRejections/);
 assert.match(hero,/rememberTopicPhotoRejections\(previous,photos,photoSrc,p=>suitable\(p,subject\),authoritativeRejectedUrls\)/);
});

test("shared actual Home eligibility callback keeps existing safety gates before duplicate filtering",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const body=home.match(/const sourceImageEligible=useCallback\(\(image:HudHudImage\)=>\{([\s\S]*?)\n\s*\},\[/)?.[1];
 assert.ok(body&&body.includes("hudHudFamilyPhotoMetadataAllowed(image)"));
 const a={imageUrl:"https://fixture.invalid/a",thumbnailUrl:"https://fixture.invalid/t",pageUrl:"https://fixture.invalid/p",title:"cat",valid:true};
 const eligible=(image,blockedByOwner=[])=>runInNewContext("(function(){"+body+"})()",{
  image,blockedByOwner,compound:null,africa:false,question:"cats",keywordCues:[],scenes:[],
  safeGalleryUrl:v=>typeof v==="string"&&v.startsWith("https://")?v:null,
  visualEvidence:()=>true,hudHudPhotoIsRelevant:title=>title==="cat",hudHudPhotoMatchesSpokenCue:()=>false,
  topicalTitle:()=>true,hudHudHeelEvidence:()=>true,historicalImageEvidence:()=>true,
  hudHudFamilyPhotoMetadataAllowed:p=>p.valid,hudHudPhotoIsSuitableDisplayFormat:()=>true
 });
 assert.equal(eligible(a),true);
 assert.equal(eligible({...a,valid:false}),false);
 assert.equal(eligible({...a,pageUrl:""}),false);
 assert.equal(eligible({...a,title:"dog"}),false);
 assert.equal(eligible(a,[a.thumbnailUrl]),false);
 const actual=home.match(/const sourceImages=useMemo\(\(\)=>\{([\s\S]*?)\n\s*\},\[/)?.[1]?.replace("new Set<string>()","new Set()");
 assert.ok(actual);
 const render=rows=>runInNewContext("(function(){"+actual+"})()",{
  line:{images:rows},topicImages:[],question:"cats",requestedVerseKey:null,salahGuide:false,salahRequest:false,localIdentity:false,failedUrls:[],
  hudHudConversationNeedsNoWebPhotos:()=>false,safeGalleryUrl:v=>v||null,sourceImageEligible:eligible
 });
 assert.equal(render([a,a]).length,1);
 assert.equal(render([{...a,valid:false},a]).length,1);
 assert.equal(render([{...a,valid:false}]).length,0);
});
