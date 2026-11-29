import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {hudHudMessageRecipient,parseHudHudDictation,hudHudVoiceAffirmation} from "../app/lib/hudhud-messenger-intent.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("HudHud navigates safely from a named recipient command, not a casual question",()=>{
 assert.equal(hudHudMessageRecipient("HudHud, message Ahmed"),"Ahmed");
 assert.equal(hudHudMessageRecipient("I want to message Yasmin"),"Yasmin");
 assert.equal(hudHudMessageRecipient("Please text Yusuf"),"Yusuf");
 assert.equal(hudHudMessageRecipient("What did Yusuf say about messages?"),null);
 assert.equal(hudHudMessageRecipient("Show me pictures of cats"),null);
 const member=read("app/search/SearchMemberHome.tsx");
 const picker=read("app/messages/new/page.tsx");
 assert.match(member,/const recipient=hudHudMessageRecipient\(question\)/);
 assert.match(member,/exact\.length!==1/);
 assert.match(member,/dm_start_conversation/);
 assert.match(member,/\/messages\?conversation=/);
 assert.match(picker,/params\.get\("q"\)/);
 assert.match(picker,/params\.get\("hudhud"\)/);
});

test("Dictation writes words to a draft; voice-send requires a separate affirmation",()=>{
 assert.deepEqual(parseHudHudDictation("Hello Ahmed and send it"),{text:"Hello Ahmed",sendRequested:true});
 assert.deepEqual(parseHudHudDictation("send it, salam"),{text:"salam",sendRequested:true});
 assert.deepEqual(parseHudHudDictation("As-salamu alaykum"),{text:"As-salamu alaykum",sendRequested:false});
 assert.equal(hudHudVoiceAffirmation("Yes, send it"),"yes");
 assert.equal(hudHudVoiceAffirmation("cancel"),"no");
 assert.equal(hudHudVoiceAffirmation("Tell Ahmed tomorrow"),null);
 const agent=read("app/messages/HudHudMessengerAssistant.tsx");
 assert.match(agent,/current\.onresult/);
 assert.match(agent,/onChange\(\[initial,parsed\.text\]/);
 assert.match(agent,/setConfirming\(true\)/);
 assert.match(agent,/onConfirmedSend\(\)/);
});

test("Only server outbox stores pending bubbles and clock workers send after ten seconds",()=>{
 const db=read("supabase/migrations/20261129050000_dm_delayed_outbox.sql");
 const chat=read("app/messages/page.tsx");
 assert.match(db,/send_at timestamptz not null default \(clock_timestamp\(\)\+interval '10 seconds'\)/);
 assert.match(db,/create policy dm_delayed_outbox_own_read/);
 assert.match(db,/dm_can_contact/);
 assert.match(db,/FOR UPDATE SKIP LOCKED/i);
 assert.match(db,/cron\.schedule\('1muslim-hudhud-dm-outbox','2 seconds'/);
 assert.match(db,/revoke all on function public\.dm_dispatch_delayed_messages/);
 assert.match(chat,/dm_queue_delayed_message/);
 assert.match(chat,/dm_cancel_delayed_message/);
 assert.match(chat,/omPendingMessageBubble/);
 assert.match(chat,/Math\.ceil\(\(Date\.parse\(item\.send_at\)-nowTick\)\/1000\)/);
 assert.doesNotMatch(chat,/async function send\([^]*?from\("dm_messages"\)\.insert/);
});

test("White iPhone DM keeps the search bar and composer fixed within visualViewport",()=>{
 const chat=read("app/messages/page.tsx");
 const style=read("app/messages/hudhud-messenger-upgrade.css");
 const layout=read("app/messages/layout.tsx");
 assert.match(chat,/window\.visualViewport/);
 assert.match(chat,/--om-messenger-vv-height/);
 assert.match(chat,/HudHudMessengerAssistant draft=\{draft\}/);
 assert.match(style,/omHudMessengerSearch/);
 assert.match(style,/--om-messenger-vv-height/);
 assert.match(style,/transition:height \.14s/);
 assert.match(style,/font-size:16px!important/);
 assert.match(layout,/hudhud-messenger-upgrade\.css/);
});

test("Sender can unsend a delivered message without touching someone else's posts",()=>{
 const db=read("supabase/migrations/20261129052000_dm_message_unsend.sql");
 const page=read("app/messages/page.tsx");
 assert.match(db,/sender_id=auth\.uid\(\)/);
 assert.match(db,/deleted_at=clock_timestamp\(\)/);
 assert.match(db,/grant execute on function public\.dm_unsend_own_message\(uuid\) to authenticated/);
 assert.match(page,/dm_unsend_own_message/);
 assert.match(page,/m\.sender_id===uid&&unsendTarget===m\.id/);
 assert.match(page,/event:"\*",schema:"public",table:"dm_messages"/);
});
