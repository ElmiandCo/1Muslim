import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("Stories has normal signed-in access without owner preview, retaining maintenance and identity guards",()=>{
 for(const path of ["app/stories/page.tsx","app/api/hudhud/stories-library/route.ts","app/api/hudhud/stories-portraits/route.ts"]){const s=read(path);assert.doesNotMatch(s,/NEXT_PUBLIC_HUDHUD_CREATOR_STUDIO|owner preview|getHudHudAccountAuthority/);assert.match(s,/auth\.getUser\(\)/);assert.match(s,/user\.is_anonymous/);assert.match(s,/GUEST_MAINTENANCE/)}
 assert.match(read("app/api/hudhud/stories-library/route.ts"),/matchesLibraryOwner\(user.id/);assert.match(read("app/api/hudhud/stories-portraits/route.ts"),/eq\("user_id",ctx.userId\)/);
});
test("Stories uses its own studio chrome, no global dock or legacy orb",()=>{
 assert.match(read("app/components/GlobalNavigation.tsx"),/pathname==="\/stories"\|\|pathname\?\.startsWith\("\/stories\/"\)/);
 assert.match(read("app/components/HudHudChatLauncher.tsx"),/LEGACY_ORB_HIDDEN_ROUTES=\["\/stories"/);
 assert.doesNotMatch(read("app/search/HudHudCreatorStudio.tsx"),/HUDHUD · EARLY PREVIEW/);
});
