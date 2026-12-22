import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseDriveCommand,isDriveCommandRequest,readDriveCommand,DRIVE_COMMAND_MAX_BYTES} from "../app/lib/drive-metadata-command.ts";
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222";
const folder={kind:"folder",id:null,parent:null,name:"  Photos  ",before:null,revision:"0"};
const place={kind:"place",item:a,folder:b,before:null,revision:"9223372036854775806"};
const request=(body,origin="https://1muslim.live",type="application/json",extra={})=>new Request("https://1muslim.live/api/drive/metadata",{method:"POST",headers:{origin,"content-type":type,...extra},body});
test("metadata commands require exact shape, nullable targets and lossless revision",()=>{
 assert.deepEqual(parseDriveCommand(folder),{...folder,name:"Photos"});
 assert.deepEqual(parseDriveCommand(place),place);
 for(const v of [null,[],{}, {...folder,ownerId:a},{...folder,revision:1},{...folder,revision:"01"},{...folder,revision:"9223372036854775807"},{...folder,id:"invalid"},{...folder,id:a,parent:a},{...folder,id:a,before:a},{...folder,name:" \t "},{...folder,name:"x".repeat(81)},{...folder,name:"x\u0000"},{...place,before:a},{...place,objectPath:"x"},{...place,revision:"-1"}])assert.equal(parseDriveCommand(v),null);
 assert.equal(parseDriveCommand({...folder,name:"😀".repeat(80)}).name.length,160);
});
test("cookie-session mutation requests must be same origin and JSON",()=>{
 assert.equal(isDriveCommandRequest(request("{}")),true);
 assert.equal(isDriveCommandRequest(request("{}","https://evil.example")),false);
 assert.equal(isDriveCommandRequest(request("{}","null")),false);
 assert.equal(isDriveCommandRequest(request("{}","https://1muslim.live","text/plain")),false);
 assert.equal(isDriveCommandRequest(new Request("https://1muslim.live/api/drive/metadata",{method:"GET"})),false);
});
test("command reader validates syntax and actual byte budget",async()=>{
 assert.deepEqual(await readDriveCommand(request(JSON.stringify(place))),place);
 assert.equal(await readDriveCommand(request("{")),null);
 assert.equal(await readDriveCommand(request("x".repeat(DRIVE_COMMAND_MAX_BYTES+1))),null);
 assert.equal(await readDriveCommand(request(JSON.stringify(place),undefined,undefined,{"content-length":"999999"})),null);
 assert.equal(await readDriveCommand(request(new Uint8Array([0xff]))),null);
});
test("metadata route authenticates before owner-derived RPCs and never uses service credentials",()=>{
 const source=readFileSync(new URL("../app/api/drive/metadata/route.ts",import.meta.url),"utf8");
 assert.match(source,/auth\.getUser\(\)/);
 assert.match(source,/authError\|\|!user\|\|user\.is_anonymous/);
 assert.match(source,/one_muslim_drive_put_folder/);
 assert.match(source,/one_muslim_drive_place_item/);
 assert.match(source,/private, no-store/);
 assert.doesNotMatch(source,/SUPABASE_SERVICE_ROLE_KEY|localStorage|storage\.from/);
});
