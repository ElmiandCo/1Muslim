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

test("Home Messenger keeps saved profile photos and accessible compact filters",()=>{
 const source=readFileSync(new URL("../app/components/HomeMessagesChooser.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/components/home-messenger.module.css",import.meta.url),"utf8");
 assert.equal(messengerAvatarUrl({avatar_url:"https://example.org/user-photo.png"}),"https://example.org/user-photo.png");
 assert.equal(messengerAvatarUrl({avatar_config:{selectedAvatarUrl:"/assets/avatars/GoldenSister-female.jpg"}}),"/assets/avatars/GoldenSister-female.jpg");
 assert.equal(messengerAvatarUrl({avatar_url:"javascript:alert(1)"}),"/assets/avatars/default-male.jpg");
 assert.ok(source.includes('select("id,avatar_url").in("id",ids)'));
 assert.ok(source.includes('setCandidates(await enrichHomeAvatarProfiles(db,rows))'));
 assert.ok(source.includes('aria-pressed={filter===x}'));
 assert.ok(source.includes('Sign in to view and send messages.'));
 assert.ok(css.includes("object-position:center;border-radius:50%"));
 assert.ok(css.includes("flex-shrink:0;overflow-x:auto;overscroll-behavior-inline:contain"));
 assert.ok(css.includes(".tabs button{flex:1 0 auto;min-width:40px;min-height:40px;padding:8px 6px;"));
});
