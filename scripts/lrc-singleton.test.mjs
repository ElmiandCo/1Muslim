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
