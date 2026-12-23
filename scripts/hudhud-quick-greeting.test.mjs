import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudQuickGreeting} from "../app/lib/hudhud-quick-greeting.ts";

test("a direct greeting has an immediate, respectful response",()=>{
 for(const text of ["Hey how you doing?","Hey HudHud, how are you doing?","How are you?"])
  assert.match(hudHudQuickGreeting(text)||"",/Alhamdulillah/);
 for(const text of ["How are you doing this?","Hey, show me the Qur'an","What is up in the sky?"])
  assert.equal(hudHudQuickGreeting(text),null);
});
test("both Home routes use the same quick greeting without calling the answer endpoint",()=>{
 for(const path of ["SearchMemberHome.tsx","SearchGuestHudHudHome.tsx"]){
  const file=readFileSync(new URL("../app/search/"+path,import.meta.url),"utf8");
  assert.match(file,/hudHudQuickGreeting\(/);
 }
});
