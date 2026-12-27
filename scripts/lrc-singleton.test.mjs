import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const drawer=readFileSync("app/search/HomeAccountDrawer.tsx","utf8");
const groups=readFileSync("app/search/AccountRecentGroups.tsx","utf8");
test("closed LiveReCents drawers do not mount duplicate activity sections",()=>{
 assert.match(drawer,/if\(!mounted\|\|!open\)return null/);
 assert.match(drawer,/1muslim:liverecents-open/);
 assert.match(drawer,/drawerInstance=useRef\(Symbol\("liverecents-owner"\)\)/);
 assert.match(drawer,/detail:\{owner:drawerInstance.current\}/);
 assert.match(drawer,/detail\?\.owner!==drawerInstance.current/);
 assert.equal((drawer.match(/<AccountRecentGroups/g)||[]).length,1);
 assert.equal((groups.match(/<label className="smhLrcSearch"/g)||[]).length,1);
});

test("empty activity categories and saved-chat headings stay hidden without records",()=>{
 const saved=readFileSync("app/search/HomeSavedChats.tsx","utf8");
 assert.match(groups,/rows\.length>0&&<label className="smhLrcSearch"/);
 assert.match(groups,/groups\.length>0&&<div className="smhRecentGroupIntro"><strong>This Week<\/strong>/);
 assert.match(groups,/priorGroups\.length>0&&<div className="smhRecentGroupIntro"><strong>Prior Week<\/strong>/);
 assert.equal((groups.match(/<strong>This Week<\/strong>/g)||[]).length,1);
 assert.equal((groups.match(/<strong>Prior Week<\/strong>/g)||[]).length,1);
 assert.match(saved,/if\(view\.status!=="ready"\|\|\(!view\.rows\.length&&!hasMore\)\)return null/);
 assert.doesNotMatch(saved,/(No recent saved conversations|Your conversations will appear here)/);
 assert.match(saved,/\/settings#hudhud-ai/);
});
