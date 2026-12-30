import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {avatarDragPosition,snapAvatarPosition} from "../app/components/profileAvatarPosition.ts";
import {messengerAvatarUrl} from "../app/lib/messenger-avatar.ts";

test("avatar drag stays within the track and can move from either side",()=>{
 assert.equal(avatarDragPosition(0,500,100),1);
 assert.equal(avatarDragPosition(0,-500,100),-1);
 assert.equal(avatarDragPosition(-1,100,100),0);
 assert.equal(avatarDragPosition(1,-200,100),-1);
 assert.equal(avatarDragPosition(1,-50,0),1);
});

test("release snaps to the nearest position",()=>{
 assert.equal(snapAvatarPosition(-0.51),-1);
 assert.equal(snapAvatarPosition(-0.5),0);
 assert.equal(snapAvatarPosition(0.5),0);
 assert.equal(snapAvatarPosition(0.51),1);
});

test("signed-in Home avatar uses a fixed square border box and a full-bleed centered circular crop",()=>{
 const css=readFileSync(new URL("../app/search/search-member-home.css",import.meta.url),"utf8");
 const selector=".smhPage .smhSearchForm > button.smhAvatar:not(.smhGuestAvatar)";
 const button=css.split(selector+"{")[1]?.split("}")[0]||"";
 const image=css.split(selector+" > img{")[1]?.split("}")[0]||"";
 for(const rule of ["-webkit-appearance:none","box-sizing:border-box","width:var(--smh-avatar-size)","height:var(--smh-avatar-size)","padding:0","border:0","border-radius:50%","overflow:hidden","aspect-ratio:1 / 1"])assert.ok(button.includes(rule),rule);
 for(const rule of ["position:absolute","inset:0","width:100%","height:100%","object-fit:cover","object-position:center"])assert.ok(image.includes(rule),rule);
 assert.ok(css.includes("--smh-avatar-size:38px"));
});

import {memberSince,memberDirectoryHref,validMemberId,ownMembershipLabels} from "../app/lib/member-profile-view.ts";
test("member relationship links use fixed destinations and UUIDs",()=>{const member="12345678-1234-1234-1234-123456789abc",subject="12345678-1234-1234-1234-123456789def";assert.equal(validMemberId(member),true);assert.equal(memberDirectoryHref("following",subject,member),"/profile?section=muslimeen&filter=following&subject="+subject+"&member="+member);assert.equal(memberDirectoryHref("all","https://evil.test","//evil.test"),"/profile?section=muslimeen")});
test("member tenure and verified owner membership use real data",()=>{assert.deepEqual(memberSince("2026-12-01T00:00:00Z",Date.parse("2026-12-22T00:00:00Z")),{date:"Dec 1, 2026",days:21});assert.equal(memberSince("invalid",0),null);assert.equal(ownMembershipLabels({plan:"pro"}),null);assert.equal(ownMembershipLabels({unlocked:true,securityAccess:true,plan:"pro"}).tier,"HudHud Pro")});
test("cinematic visitors close to People and use subject-scoped relationships and existing DM blocking",()=>{const p=readFileSync(new URL("../app/profile/page.tsx",import.meta.url),"utf8"),o=readFileSync(new URL("../app/components/ProfileCinematicOverlay.tsx",import.meta.url),"utf8");assert.ok(p.includes("if(!isOwner)return cinematicView"));assert.ok(p.includes("onVisitorClose={closeMember}"));assert.ok(!p.includes("memberProfile?<ProfileOverview"));assert.ok(p.includes(".eq(sourceColumn,subjectId)"));assert.ok(o.includes("Membership status is private"));assert.ok(o.includes("user?.id!==profile.id"));assert.ok(o.includes("dm_can_contact"));assert.ok(o.includes('db.from("dm_blocks").insert({blocker_id:viewerId,blocked_id:memberId})'));assert.ok(o.includes("Public feed blocking is not yet available"))});

test("Home Messenger keeps saved profile photos and accessible compact filters",()=>{
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/components/home-messenger.module.css",import.meta.url),"utf8");
 assert.equal(messengerAvatarUrl({avatar_url:"https://example.org/user-photo.png"}),"https://example.org/user-photo.png");
 assert.equal(messengerAvatarUrl({avatar_config:{selectedAvatarUrl:"/assets/avatars/GoldenSister-female.jpg"}}),"/assets/avatars/GoldenSister-female.jpg");
 assert.equal(messengerAvatarUrl({avatar_url:"javascript:alert(1)"}),"/assets/avatars/default-male.jpg");
 assert.ok(source.includes('select("id,avatar_url").in("id",ids)'));
 assert.ok(source.includes('const enriched=await enrichHomeAvatarProfiles(db,rows,valid)'));
 assert.ok(source.includes('setCandidates(enriched)'));
 assert.ok(source.includes('aria-pressed={filter===x}'));
 assert.ok(source.includes('Sign in to view and send messages.'));
 assert.ok(css.includes("object-position:center;border-radius:50%"));
 assert.ok(css.includes("flex-shrink:0;overflow-x:auto;overscroll-behavior-inline:contain"));
 assert.ok(css.includes(".tabs button{flex:1 0 auto;min-width:40px;min-height:40px;padding:8px 6px;"));
});

import {createHomeThreadScope,isCurrentHomeThreadScope,homeVisibleMessages,homeMemberId,homeViewerDenied,advanceHomeViewerScope,isCurrentHomeViewerScope} from "../app/lib/home-messenger-thread-scope.ts";
test("Home Messenger drops stale thread responses, including A-B-A, and filters rows to the selected thread",()=>{
 const a=createHomeThreadScope("a"),b=createHomeThreadScope("b"),reopened=createHomeThreadScope("a"),closed=createHomeThreadScope(null);
 assert.equal(isCurrentHomeThreadScope(a,a),true);
 assert.equal(isCurrentHomeThreadScope(b,a),false);
 assert.equal(isCurrentHomeThreadScope(reopened,a),false);
 assert.equal(isCurrentHomeThreadScope(closed,closed),false);
 assert.equal(isCurrentHomeThreadScope(closed,b),false);
 const rows=[{conversation_id:"a",id:"1"},{conversation_id:"b",id:"2"}];
 assert.deepEqual(homeVisibleMessages(rows,"b"),[rows[1]]);
 assert.deepEqual(homeVisibleMessages(rows,null),[]);
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 assert.ok(source.includes('HomeMessagesForViewer key={viewer.epoch}'));
 assert.ok(source.includes("db.auth.onAuthStateChange"));
 assert.ok(source.includes('scope.current=createHomeThreadScope(id);setMessages([]);setDraft("");setPhotoUrls({})'));
 assert.ok(source.includes("if(!valid())return;"));
 assert.ok(source.includes("uid&&selected?visibleMessages.map"));
 assert.ok(!source.includes("selected?messages.map"));
 assert.ok(source.includes("isCurrentHomeThreadScope(scope.current,request)"));
});


test("Home Messenger stops chained inbox reads when the owner-scoped chooser unmounts",()=>{
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 const inbox=source.slice(source.indexOf("const loadThreads=useCallback"),source.indexOf("const loadMessages=useCallback"));
 assert.ok(inbox.includes("user?.id!==uid||user?.is_anonymous||!valid()"));
 for(const checkpoint of ["if(!valid())return;\n  if(err)","if(!valid())return;\n   if(profileError)","if(!valid())return;\n    if(basic.error)","as Profile[],valid);if(!valid())return;","if(!valid())return;\n   const {data:recent}","if(!valid())return;\n   const last="])assert.ok(inbox.includes(checkpoint),checkpoint);
 const enrichment=source.slice(source.indexOf("async function enrichHomeAvatarProfiles"),source.indexOf("export default function HomeMessagesChooser"));
 assert.equal(enrichment.split("if(!valid())return rows;").length-1,3);
});


test("Home Messenger member search retires pending requests on query change or owner teardown",()=>{
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 const search=source.slice(source.indexOf("const findPeople=async"),source.indexOf("const start=async"));
 for(const checkpoint of ["if(!uid||!valid())return","user?.id!==uid","await request;\n  if(!valid())return;","limit(200);\n   if(!valid())return;","enrichHomeAvatarProfiles(db,rows,valid);\n  if(!valid())return;","alive&&viewerValid()","alive=false;clearTimeout(t)"])assert.ok(search.includes(checkpoint),checkpoint);
});


test("Home Messenger retires viewer scope synchronously across sign-out, anonymous auth and batched A-B-A",()=>{
 const guest={uid:null,epoch:0},a=advanceHomeViewerScope(guest,homeMemberId({id:"a"}));
 assert.equal(homeMemberId({id:"anonymous",is_anonymous:true}),null);
 assert.equal(homeMemberId(null),null);
 assert.equal(advanceHomeViewerScope(a,"a"),a);
 const b=advanceHomeViewerScope(a,"b"),again=advanceHomeViewerScope(b,"a"),out=advanceHomeViewerScope(again,null);
 assert.equal(isCurrentHomeViewerScope(a,a),true);
 assert.equal(isCurrentHomeViewerScope(b,a),false);
 assert.equal(isCurrentHomeViewerScope(again,a),false);
 assert.equal(isCurrentHomeViewerScope(again,again),true);
 assert.equal(isCurrentHomeViewerScope(out,again),false);
 assert.equal(isCurrentHomeViewerScope(out,out),false);
 assert.equal(again.epoch,3);
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 assert.ok(source.includes("current.current=next;setViewer(next)"));
 assert.ok(source.includes('event==="SIGNED_OUT"?null:homeMemberId(session?.user)'));
 assert.ok(source.includes("viewerActive.current&&isViewerCurrent()"));
 assert.ok(source.includes("if(!uid||!viewerValid())return;let alive=true;"));
 assert.ok(!source.includes("const valid=()=>viewerActive.current;"));
});


test("Home Messenger revokes cached private state on definitive Auth denial but preserves transient retry",()=>{
 const member={id:"a"},guest={uid:null,epoch:0},a=advanceHomeViewerScope(guest,"a");
 for(const [user,error,denied] of [[member,null,false],[null,null,true],[{id:"b"},null,true],[{id:"a",is_anonymous:true},null,true],[null,{status:401},true],[null,{status:403},true],[null,{name:"AuthSessionMissingError"},true],[null,{code:"session_not_found"},true],[null,{code:"refresh_token_not_found"},true],[null,{status:503},false],[null,{name:"AuthRetryableFetchError"},false]]){
  assert.equal(homeViewerDenied("a",user,error),denied);
  const current=denied?advanceHomeViewerScope(a,null):a;
  assert.equal(isCurrentHomeViewerScope(current,a),!denied);
  if(denied){const fresh=advanceHomeViewerScope(current,"a");assert.equal(isCurrentHomeViewerScope(fresh,a),false);assert.equal(isCurrentHomeViewerScope(fresh,fresh),true)}
 }
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 assert.equal(source.split("denyIfRevoked(user,authError);").length-1,4);
 assert.ok(source.includes("if(!isCurrentHomeViewerScope(current.current,viewer))return;"));
 assert.ok(source.includes("revokeViewer={revokeViewer}"));
 assert.ok(source.includes("viewerValid()&&homeViewerDenied(uid,user,error)"));
});


test("Home Messenger excludes unsent messages before preview, unread count and selected-thread limits",()=>{
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 const reads=source.split("\n").filter(line=>line.includes('db.from("dm_messages").select('));
 assert.equal(reads.length,2);
 for(const read of reads)assert.match(read,/\.is\("deleted_at",null\)\.order\(/);
});
