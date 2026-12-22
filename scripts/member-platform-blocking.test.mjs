import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("restrictive database guards are viewer-relative and preserve existing permissions",()=>{
 const sql=read("supabase/schema-review/member-platform-blocking.sql");
 assert.match(sql,/member_safety_private\.pair_blocked\(auth\.uid\(\),target\)/);
 assert.match(sql,/revoke all on all functions in schema member_safety_private from public, anon, authenticated/);
 assert.match(sql,/where auth\.uid\(\) is not null and b\.blocker_id=auth\.uid\(\)/);
 for(const table of ["profiles","profile_follows","ummah_feed_posts","posts","community_posts","ummah_post_comments","post_media","dm_group_messages","notifications"]){
  assert.ok(sql.includes("on public."+table+" as restrictive for select to authenticated"),table);
 }
 assert.match(sql,/delete from public\.profile_follows f where/);
 assert.match(sql,/member_safety_guard_direct_message before insert/);
 assert.match(sql,/member_safety_guard_call before insert/);
 assert.match(sql,/member_safety_guard_notification before insert/);
 assert.doesNotMatch(sql,/drop table|alter table .*disable row level security|delete from public\.(?:dm_messages|posts|ummah_feed_posts)/i);
});
test("privileged member-region and call APIs cannot skip the member block check",()=>{
 const map=read("app/api/member-regions/people/route.ts"),calls=read("app/api/dm-calls/route.ts"),links=read("app/api/dm-call-links/route.ts");
 assert.ok(map.includes('auth.from("profiles")'));
 assert.ok(!map.includes('db.from("profiles")'));
 assert.ok(calls.includes('if(contact.data!==true)return NextResponse.json({call:null})'));
 assert.ok(calls.includes("if(blockError)return"));
 assert.ok(links.includes("return !error&&Array.isArray(data)&&data.length===0"));
 assert.equal((links.match(/if\(!await linkMembersAllowed\(/g)||[]).length,3);
});
