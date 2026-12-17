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
 assert.ok(inbox.includes('filter!=="Requests"||requestIds.has'));
 assert.ok(page.includes('row.request_status==="pending"&&row.requested_by!==uid'));
});
