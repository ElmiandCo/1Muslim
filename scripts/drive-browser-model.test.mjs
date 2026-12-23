import {readFileSync} from "node:fs";
import test from "node:test";import assert from "node:assert/strict";import {parseDriveSnapshot,folderEdit,folderReorder,fileReorder,drivePointerDrop,folderMove,initialRootPlacement,drivePreviewExtension,parseDrivePreviewLink,driveGalleryPage} from "../app/lib/drive-browser-model.ts";
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222",c="33333333-3333-4333-8333-333333333333";
const snapshot={revision:"4",folderId:null,folders:[{id:a,name:"Photos",position:0},{id:b,name:"Video",position:1}],items:[{id:a,mediaType:"image/png",bytes:4,createdAt:"2026-12-21T00:00:00Z",position:0},{id:b,mediaType:"image/png",bytes:4,createdAt:"2026-12-21T00:00:00Z",position:1},{id:c,mediaType:"image/png",bytes:4,createdAt:"2026-12-21T00:00:00Z",position:null}],totalItems:3,nextOffset:null};
test("validate scope, revision and first-page shape",()=>{assert.deepEqual(parseDriveSnapshot(snapshot,null),snapshot);for(const x of [{...snapshot,folderId:a},{...snapshot,revision:4},{...snapshot,totalItems:5},{...snapshot,items:[...snapshot.items,snapshot.items[0]]},{...snapshot,folders:[{id:a,name:"",position:0}]}])assert.equal(parseDriveSnapshot(x,null),null);});
test("folder rename preserves sibling order and move uses before sibling",()=>{assert.equal(folderEdit(snapshot,snapshot.folders[0],"New").before,b);assert.equal(folderReorder(snapshot,a,1).before,null);assert.equal(folderReorder(snapshot,b,-1).before,a);assert.equal(folderReorder(snapshot,a,-1),null);});
test("file reorder never targets unplaced or unseen item",()=>{assert.equal(fileReorder(snapshot,a,1).before,null);assert.equal(fileReorder(snapshot,b,-1).before,a);assert.equal(fileReorder(snapshot,c,-1),null);assert.equal(fileReorder({...snapshot,nextOffset:100},a,1),null);});

test("validate bounded subsequent pages and reject incomplete or forged counts",()=>{const last={...snapshot,items:[snapshot.items[0]],totalItems:101,nextOffset:null};assert.deepEqual(parseDriveSnapshot(last,null,100),last);assert.equal(parseDriveSnapshot(last,null,0),null);assert.equal(parseDriveSnapshot(last,null,101),null);assert.equal(parseDriveSnapshot({...last,nextOffset:200},null,100),null);assert.equal(parseDriveSnapshot({...last,totalItems:102},null,100),null);assert.equal(fileReorder({...snapshot,totalItems:103},a,1),null);assert.equal(parseDriveSnapshot({...snapshot,items:[],totalItems:3},null,100)?.items.length,0);});

test("touch drop uses only displayed sibling targets and authoritative revisions",()=>{
 const f=(id)=>({kind:"folder",id}),p=(id)=>({kind:"file",id});
 assert.deepEqual(drivePointerDrop(snapshot,f(a),f(b)),{kind:"folder",id:a,parent:null,name:"Photos",before:null,revision:"4"});
 assert.equal(drivePointerDrop(snapshot,f(b),f(a)).before,a);
 assert.equal(drivePointerDrop(snapshot,f(a),p(b)),null);
 assert.equal(drivePointerDrop(snapshot,p(b),p(a)).before,a);
 assert.equal(drivePointerDrop(snapshot,p(a),p(b)).before,null);
 assert.equal(drivePointerDrop(snapshot,p(a),p(c)),null);
 assert.equal(drivePointerDrop(snapshot,p(a),p(a)),null);
 assert.equal(drivePointerDrop({...snapshot,totalItems:101,nextOffset:100},p(a),p(b)),null);
 assert.deepEqual(drivePointerDrop({...snapshot,totalItems:101,nextOffset:100},p(c),f(a)),{kind:"place",item:c,folder:a,before:null,revision:"4"});
 assert.equal(drivePointerDrop(snapshot,p(c),f(c)),null);
});

test("folder move accepts only visible source and sibling or one-level parent intent",()=>{
 assert.deepEqual(folderMove(snapshot,a,{kind:"sibling",id:b}),{kind:"folder",id:a,parent:b,name:"Photos",before:null,revision:"4"});
 assert.equal(folderMove(snapshot,a,{kind:"sibling",id:a}),null);
 assert.equal(folderMove(snapshot,a,{kind:"sibling",id:c}),null);
 assert.equal(folderMove(snapshot,c,{kind:"sibling",id:a}),null);
 assert.equal(folderMove(snapshot,a,{kind:"parent",id:null}),null);
 const nested={...snapshot,folderId:c};
 assert.deepEqual(folderMove(nested,b,{kind:"parent",id:null}),{kind:"folder",id:b,parent:null,name:"Video",before:null,revision:"4"});
 assert.equal(folderMove(nested,b,{kind:"parent",id:c}),null);
 assert.equal(folderMove(nested,b,{kind:"parent",id:b}),null);
 assert.equal(folderMove(nested,b,{kind:"parent",id:"invalid"}),null);
});

test("unplaced root items can enter the custom order without a fabricated sibling",()=>{
 const p=id=>({kind:"file",id});
 const expected={kind:"place",item:c,folder:null,before:null,revision:"4"};
 assert.deepEqual(initialRootPlacement(snapshot,c),expected);
 assert.deepEqual(drivePointerDrop(snapshot,p(c),p(b)),{...expected,before:b});
 const unordered={...snapshot,items:snapshot.items.map(item=>({...item,position:null}))};
 assert.deepEqual(initialRootPlacement(unordered,c),expected);
 assert.equal(drivePointerDrop(unordered,p(c),p(b)),null);
 assert.equal(initialRootPlacement(snapshot,a),null);
 assert.equal(initialRootPlacement({...snapshot,folderId:a},c),null);
 assert.equal(initialRootPlacement({...snapshot,totalItems:101,nextOffset:100},c),null);
 assert.equal(drivePointerDrop({...snapshot,totalItems:101,nextOffset:100},p(c),p(a)),null);
 assert.equal(initialRootPlacement({...snapshot,revision:"5"},c).revision,"5");
});

test("private preview accepts only exact shared signer origin, bucket, item, type and TTL",()=>{
 const item=snapshot.items[0],base="https://example.supabase.co";
 const signedUrl=base+"/storage/v1/object/sign/hudhud-private-collections/"+b+"/"+a+".png?token=fixture";
 assert.equal(drivePreviewExtension("application/pdf"),null);
 assert.equal(drivePreviewExtension("audio/mpeg"),null);
 assert.equal(parseDrivePreviewLink({signedUrl,expiresIn:60},item,base,b),signedUrl);
 assert.equal(parseDrivePreviewLink({signedUrl,expiresIn:60},item,base,c),null);
 assert.equal(parseDrivePreviewLink({signedUrl,expiresIn:60},item,base,undefined),null);
 assert.equal(parseDrivePreviewLink({signedUrl,expiresIn:60},item,base,""),null);
 for(const bad of [
  signedUrl.replace(base,"https://other.example"),
  signedUrl.replace("https:","http:"),
  signedUrl.replace("hudhud-private-collections","public"),
  signedUrl.replace(a+".png",c+".png"),
  signedUrl.replace(a+".png",a+".mp4"),
  signedUrl.replace(b+"/","not-an-owner/"),
  signedUrl.replace("?token=fixture",""),
  signedUrl+"&token=second",signedUrl+"&redirect=1",signedUrl+"#frag",
  signedUrl.replace("https://","https://user@example.org@")
  ,signedUrl.replace(b+"/",c+"/")
 ])assert.equal(parseDrivePreviewLink({signedUrl:bad,expiresIn:60},item,base,b),null);
 assert.equal(parseDrivePreviewLink({signedUrl,expiresIn:600},item,base,b),null);
 assert.equal(parseDrivePreviewLink({signedUrl,expiresIn:60},item,undefined,b),null);
 assert.equal(parseDrivePreviewLink({signedUrl,expiresIn:60},{...item,mediaType:"application/pdf"},base,b),null);
 for(const [mediaType,ext] of [["image/jpeg",".jpg"],["video/mp4",".mp4"]]){
  const url=signedUrl.replace(".png?token",ext+"?token");
  assert.equal(parseDrivePreviewLink({signedUrl:url,expiresIn:60},{...item,mediaType},base,b),url);
 }
});

test("gallery filters only the authorized loaded page, preserves order and does not fabricate global counts",()=>{
 const items=[snapshot.items[0],{...snapshot.items[1],mediaType:"video/mp4"},{...snapshot.items[2],mediaType:"application/pdf"}];
 const expected={all:3,photos:1,videos:1,other:1};
 assert.deepEqual(driveGalleryPage(items,"all"),{counts:expected,items});
 for(const [i,c] of ["photos","videos","other"].entries())assert.deepEqual(driveGalleryPage(items,c),{counts:expected,items:[items[i]]});
 assert.deepEqual(driveGalleryPage([],"photos"),{counts:{all:0,photos:0,videos:0,other:0},items:[]});
 assert.equal(driveGalleryPage([{...items[0],mediaType:"image/svg+xml"}],"photos").items.length,0);
});


test("Drive uses its actual container width, not the mobile viewport, to keep controls legible",()=>{
 const css=readFileSync(new URL("../app/drive/DriveFolderBrowser.module.css",import.meta.url),"utf8");
 const jsx=readFileSync(new URL("../app/drive/DriveFolderBrowser.tsx",import.meta.url),"utf8");
 assert.match(css,/container:drive-browser \/ inline-size/);
 assert.match(css,/@container drive-browser \(max-width:380px\)\{\.grid\{grid-template-columns:1fr\}/);
 assert.match(css,/@container drive-browser \(min-width:320px\) and \(max-width:380px\)\{\.galleryGrid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
 assert.match(jsx,/styles\.galleryGrid/);
 assert.doesNotMatch(css,/@media\(max-width:320px\)\{\.grid/);
});

test("Private keeps real nested folder commands behind a single plus and an optional organization mode",()=>{const source=readFileSync(new URL("../app/drive/DriveFolderBrowser.tsx",import.meta.url),"utf8");assert.match(source,/<h2>Private<\/h2>/);assert.match(source,/aria-label="New folder" aria-expanded=\{newFolderOpen\}/);assert.match(source,/\(newFolderOpen\|\|rename\)&&<form/);assert.match(source,/parent:folderId,name,before:null,revision:current.revision/);assert.match(source,/organizing&&<div className=\{styles.actions\}/);assert.match(source,/setTrail\(next\)/);});
test("Centered private preview preserves validated signing and requires deliberate download",()=>{const source=readFileSync(new URL("../app/drive/DriveFolderBrowser.tsx",import.meta.url),"utf8");const css=readFileSync(new URL("../app/drive/DriveFolderBrowser.module.css",import.meta.url),"utf8");assert.match(source,/<dialog ref=\{dialog\}/);assert.match(source,/node\.showModal\(\)/);assert.match(source,/parseDrivePreviewLink\(await response\.json\(\),item,process\.env\.NEXT_PUBLIC_SUPABASE_URL,ownerId\)/);assert.match(source,/headers:\{"x-drive-owner":ownerId\},referrerPolicy:"no-referrer"/);assert.match(source,/ownerSessionKey\?<OwnerBrowser key=\{ownerSessionKey\} ownerId=\{ownerSessionKey\}/);assert.match(source,/onClick=\{\(\)=>void prepareDownload\(\)\}/);assert.match(source,/size>item\.bytes/);assert.match(source,/size!==item\.bytes/);assert.match(source,/URL\.revokeObjectURL/);assert.match(source,/download=\{item\.displayName\|\|"1Muslim-"\+item\.id/);assert.match(source,/<video src=\{link\} controls playsInline/);assert.match(css,/prefers-reduced-motion:reduce\)\{\.fileRows/);assert.match(css,/dialog\.preview\{position:fixed;inset:0/);});
