import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {messengerAvatarUrl,messengerInitials} from "../app/lib/messenger-avatar.ts";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("selected avatar is preferred and missing profile photos use the correct existing assets",()=>{
 assert.equal(messengerAvatarUrl({avatar_url:"https://example.org/p.png"}),"https://example.org/p.png");
 assert.equal(messengerAvatarUrl({avatar_config:{adminAvatarUrl:"/assets/avatars/custom.png"},avatar_url:"https://example.org/p.png"}),"/assets/avatars/custom.png");
 assert.equal(messengerAvatarUrl({avatar_config:{adminAvatarUrl:"/assets/avatars/old.png",selectedAvatarUrl:"/assets/avatars/equipped.png"}}),"/assets/avatars/equipped.png");
 assert.equal(messengerAvatarUrl({avatar_config:{selectedAvatarUrl:"javascript:alert(1)"},avatar_gender:"female"}),"/assets/avatars/Default-women.png");
 assert.equal(messengerAvatarUrl({}),"/assets/avatars/default-male.jpg");
 assert.equal(messengerInitials("  Test Member  "),"TM");
 const css=read("app/messages/messenger-native-unified.css"),component=read("app/components/MessengerAvatar.tsx"),inbox=read("app/messenger-design/MessengerDesignClient.tsx"),dm=read("app/messages/page.tsx");
 assert.ok(css.includes("position:absolute!important;inset:0!important;width:100%!important;height:100%!important"));
 assert.ok(css.includes("object-fit:cover!important;object-position:center!important"));
 assert.ok(component.includes("onError={()=>setFailed(src)}"));
 assert.equal((inbox.match(/<MessengerAvatar className="mmPortrait"/g)||[]).length,2);
 assert.ok(dm.includes('className="omChatPeerAvatar"'));assert.ok(dm.includes('className="omMessageSenderAvatar"'));
});
test("empty direct and group conversations fill the viewport, use the same blue and gray, and keep group details separate",()=>{
 const css=read("app/messages/messenger-native-unified.css"),group=read("app/messages/groups/page.tsx"),create=read("app/messages/new/page.tsx");
 assert.ok(css.includes("height:100dvh!important;min-height:0!important;max-height:100dvh!important"));
 assert.ok(css.includes("flex:1 1 0!important;height:auto!important;min-height:0!important"));
 assert.ok(css.includes("--native-paper:#fff"));assert.ok(css.includes("--native-soft:#f2f3f5"));assert.ok(css.includes("--native-blue:#2878fa"));
 assert.ok(css.includes(".gmNativeRow.mine .gmNativeBubble{background:var(--native-blue)"));
 assert.ok(group.includes('className={"gmNativeRow "+(own?"mine":"theirs")}'));
 assert.ok(group.includes('{detailsOpen&&<aside className="gmNativeDetails"'));
 assert.ok(group.includes('className="gm-compose gmNativeComposer"'));
 assert.ok(group.includes("roomDataVisible?roomMessages.filter"));assert.ok(group.includes("if(valid()){setRoomDataId(id);setRoomDataOwner(scope.uid)}"));
 assert.ok(group.includes('dm_group_messages").insert'));assert.ok(group.includes('dm_set_group_role'));assert.ok(group.includes('dm_remove_group_member'));
 assert.ok(group.includes('new MediaRecorder(stream,{mimeType:supported})'));assert.ok(group.includes('allowedAudio=["audio/webm","audio/mp4","audio/mpeg"]'));assert.ok(group.includes('if(!allowedAudio.includes(mime))'));assert.ok(group.includes('dm-group-attachments'));
 assert.ok(!group.includes('Your group is ready. Say Assalamu Alaikum!'));
 assert.ok(create.includes('/messages/groups?group='));
 assert.ok(css.includes("body:has(.muslimMessengerFrame) .hh-orb-living-tail{display:none!important}"));assert.ok(dmHasPortal());
});

function dmHasPortal(){return read("app/messages/page.tsx").includes("<MessengerConversationMenu")&&read("app/messenger-design/MessengerDesignClient.tsx").includes("MessengerSwipeRow key={row.key}")}

test("direct and group profile fallbacks retain separately readable real avatar fields",()=>{
 for(const path of ["app/messages/page.tsx","app/messages/groups/page.tsx"]){
  const source=read(path);
  assert.ok(source.includes('select("id,avatar_config").in("id",ids)'));
  assert.ok(source.includes('select("id,avatar_url").in("id",ids)'));
  assert.ok(source.includes("avatar_config:configById.get(p.id),avatar_url:photoById.get(p.id)"));
 }
 assert.equal(messengerAvatarUrl({avatar_config:null,avatar_url:"https://example.org/uploaded.png"}),"https://example.org/uploaded.png");
 assert.equal(messengerAvatarUrl({avatar_config:{selectedAvatarUrl:"/assets/avatars/GoldenSister-female.jpg"}}),"/assets/avatars/GoldenSister-female.jpg");
});

test("embedded Messenger retains actual profile photo fields in inbox and member search",()=>{
 const source=read("app/components/HomeMessagesChooser.tsx");
 assert.ok(source.includes('select("id,display_name,username,gender,avatar_gender,avatar_config,avatar_url")'));
 assert.ok(source.includes('select("id,avatar_url").in("id",ids)'));
 assert.ok(source.includes('select("id,avatar_config").in("id",ids)'));
 assert.ok(source.includes("setCandidates(await enrichHomeAvatarProfiles(db,rows))"));
 assert.ok(source.includes("const avatar=(p?:Profile)=>messengerAvatarUrl(p??{})"));
 assert.equal(messengerAvatarUrl({avatar_url:"https://example.org/stored-photo.png"}),"https://example.org/stored-photo.png");
});
