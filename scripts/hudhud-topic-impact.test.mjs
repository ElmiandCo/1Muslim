import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {topicImpactFrame,TOPIC_FLIGHT_MS,TOPIC_REVEAL_MS,topicImpactSubjectKey,reconcileTopicPhotoMetadata} from "../app/lib/hudhud-topic-impact.ts";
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
