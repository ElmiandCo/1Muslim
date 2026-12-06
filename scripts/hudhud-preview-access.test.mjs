import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const proxy=readFileSync(new URL("../utils/supabase/proxy.ts",import.meta.url),"utf8");
test("only the owner-approved celebration preview is public; all other previews remain protected",()=>{
 assert.match(proxy,/pathname === "\/preview\/nanotech-qibla"/);
 assert.doesNotMatch(proxy,/pathname\.startsWith\("\/preview"/);
 assert.match(proxy,/if \(!guestAllowed\)/);
 assert.match(proxy,/supabase\.auth\.getUser\(\)/);
});
