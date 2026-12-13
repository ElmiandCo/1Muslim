import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pulseDisplayCopy,uniquePulsePosts,pulseAuthorProfileHref,pulseToggleExpanded} from "../app/lib/pulse.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const post=(body,extra={})=>({id:"p",author_id:"member",author_name:"Member",author_handle:"member",body,created_at:"2026-12-01",media_url:null,media_type:null,...extra});
test("legacy short text appears once, stored text remains unchanged",()=>{
 const source=post("It has way more people then the last time I was on");
 assert.deepEqual(pulseDisplayCopy(source),{title:source.body,body:""});
 assert.equal(source.body,"It has way more people then the last time I was on");
});
test("matching explicit title is not repeated; distinct body and legacy long lines are preserved",()=>{
 assert.deepEqual(pulseDisplayCopy(post("Original",{pulse_title:"Same title",pulse_text:"Same title"})),{title:"Same title",body:""});
 assert.deepEqual(pulseDisplayCopy(post("Title\n\nMore information.")),{title:"Title",body:"More information."});
 assert.deepEqual(pulseDisplayCopy(post("Original",{pulse_title:"Title",pulse_text:"Distinct content."})),{title:"Title",body:"Distinct content."});
 const long="This is a longer sentence with a lot of original words that should be displayed in full exactly once when expanded.";
 assert.deepEqual(pulseDisplayCopy(post(long+"\nExtra detail.")),{title:long,body:"Extra detail."});
});
test("deduplicate repeated IDs without deleting distinct posts; one row expands at a time",()=>{
 assert.deepEqual(uniquePulsePosts([{id:"a",value:1},{id:"b",value:2},{id:"a",value:3}]),[{id:"a",value:3},{id:"b",value:2}]);
 assert.equal(pulseToggleExpanded("a","a"),"");
 assert.equal(pulseToggleExpanded("a","b"),"b");
 assert.equal(pulseAuthorProfileHref("member/id"),"/profile?section=muslimeen&member=member%2Fid");
});
test("compact rows use one side thumbnail, independent avatar/name profile link, and actual back control",()=>{
 const page=read("app/pulse/PulseExperience.tsx"),css=read("app/pulse/pulse.module.css");
 const card=page.slice(page.indexOf(" function card("),page.indexOf(" function categoryRail("));
 assert.match(card,/styles\.editorialRow/);
 assert.match(card,/styles\.rowArt/);
 assert.match(card,/expanded\?copy\.title:heading/);
 assert.match(card,/copy\.body&&<p/);
 assert.doesNotMatch(card,/PulseImageCard/);
 assert.match(page,/className=\{styles\.authorLink\} href=\{pulseAuthorProfileHref\(p\.author_id\)\}/);
 assert.match(page,/aria-controls=\{region\}/);
 assert.match(page,/if\(expandedPostId&&view!=="detail"\)\{setExpandedPostId\(""/);
 assert.match(css,/\.editorialRow\{display:grid;grid-template-columns:/);
 assert.match(css,/\.post\[data-expanded=true\] \.editorialRow/);
});
test("legacy tailed launcher unmounts on listed pages, actual home remains untouched",()=>{
 const code=read("app/components/HudHudChatLauncher.tsx"),wrapper=code.slice(code.indexOf("const LEGACY_ORB_HIDDEN_ROUTES"),code.indexOf("function LegacyHudHudChatLauncher"));
 for(const route of ["/deepwatch","/pulse","/messages","/messenger","/posts","/ummah","/community","/profile","/qibla","/newsletter","/newsletters"])assert.ok(wrapper.includes('"'+route+'"'));
 assert.match(wrapper,/pathname===root\|\|pathname\.startsWith\(root\+"\/"\)/);
 assert.match(wrapper,/return <ProfileActivityTracker\/>/);
 assert.match(wrapper,/return <LegacyHudHudChatLauncher\/>/);
 assert.match(code,/hh-orb-living-tail/);
 assert.match(code,/pathname==="\/search"\|\|pathname==="\/hudhud"/);
});
