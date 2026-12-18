import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("conversation options escape clipped feed and retain existing actions",()=>{
 const page=read("app/messages/page.tsx"),menu=read("app/components/MessengerConversationMenu.tsx");
 assert.ok(page.includes("<MessengerConversationMenu key={selected}"));
 for(const action of ["Audio call","Video call","Block member","Report member"])assert.ok(page.includes(action));
 assert.ok(menu.includes("document.body"));assert.ok(menu.includes("pointerdown"));assert.ok(menu.includes('event.key==="Escape"'));assert.ok(menu.includes("visualViewport"));
});
test("inbox filters remove Communities and distinguish incoming requests",()=>{
 const inbox=read("app/messenger-design/MessengerDesignClient.tsx"),page=read("app/messages/page.tsx");
 assert.ok(inbox.includes('["All","Unread","Groups","Requests"]'));
 assert.ok(inbox.includes('filter!=="Requests"||row.request'));
 assert.ok(page.includes('row.request_status==="pending"&&row.requested_by!==uid'));
});

test("conversation identity is never inferred from display name, avatar or group UUID alone",()=>{
 const inbox=read("app/messenger-design/MessengerDesignClient.tsx"),page=read("app/messages/page.tsx");
 assert.ok(inbox.includes('key:"direct:"+t.id'));assert.ok(inbox.includes('key:"group:"+g.id'));
 assert.ok(inbox.includes('key={row.key}'));assert.ok(inbox.includes('onOpenThread(row.id)'));
 assert.ok(inbox.includes('encodeURIComponent(row.id)'));assert.ok(!inbox.includes("argumentsUnusedId"));
 assert.ok(page.includes('Array.from(new Set(threads.map(t=>t.conversation_id)))'));
 const live=page.slice(page.indexOf("<MessengerDesignDemo liveThreads={"),page.indexOf(" onOpenThread={setSelected}/>"));
 assert.ok(!live.includes("findIndex"));assert.ok(live.includes('activityAt:threadActivity[cid]'));
});
