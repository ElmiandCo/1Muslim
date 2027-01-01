import test from "node:test";
import assert from "node:assert/strict";
import {savedPresentationPage} from "../app/lib/hudhud-saved-presentations.mjs";
const owner="11111111-1111-4111-8111-111111111111";
const q=content=>({role:"user",content});
const a=(content,presentation={kind:"text"},extra={})=>({role:"assistant",content,presentation,...extra});
const session=(lines,extra={})=>({id:"history-1",title:"Saved conversation",lines,...extra});
const page=(sessions,extra={})=>({signedIn:true,ownerId:owner,enabled:true,nextOffset:null,sessions,...extra});
test("every eligible completed history question has a stable, distinct card; assistant chunks are rejoined",()=>{
 const input=page([session([q("First question"),a("First "),a("answer"),q("Second question"),a("Second answer",{kind:"image",query:"cat"}),q("Unanswered")])]);
 const result=savedPresentationPage(input,owner,0);
 assert.deepEqual(result.cards.map(c=>[c.id,c.title,c.answer,c.kind]),[["history-1:0","First question","First answer","text"],["history-1:3","Second question","Second answer","image"]]);
 assert.deepEqual(savedPresentationPage(input,owner,0),result);
});
test("other accounts, guests and malformed pagination fail closed",()=>{
 assert.equal(savedPresentationPage(page([],{ownerId:"other"}),owner,0),null);
 assert.equal(savedPresentationPage(page([],{signedIn:false}),owner,0),null);
 assert.equal(savedPresentationPage(page([],{nextOffset:100}),owner,0),null);
 assert.equal(savedPresentationPage(page([],{nextOffset:50}),owner,0).nextOffset,50);
});
test("private credential placeholders, unanswered and nonpresentation turns never become cards",()=>{
 const lines=[q("[Private credentials excluded from saved HudHud history.]"),a("Hidden answer"),q("No card"),{role:"assistant",content:"answer"},q("Secret"),a("[Private credentials excluded from saved HudHud history.]"),q("Pending")];
 assert.equal(savedPresentationPage(page([session(lines)]),owner,0).cards.length,0);
 assert.equal(savedPresentationPage(page([session([q("Private"),a("answer")],{title:"Private conversation"})]),owner,0).cards.length,0);
});
test("saved image source is a deliberate HTTPS link, never an embedded arbitrary image",()=>{
 const image={imageUrl:"https://images.example.org/a.jpg",pageUrl:"https://example.org/photo",title:"Cat",source:"Example"};
 const card=savedPresentationPage(page([session([q("Cat"),a("A cat",{kind:"image"},{images:[image]})])]),owner,0).cards[0];
 assert.deepEqual(card.source,{url:image.pageUrl,title:"Cat",source:"Example"});
 assert.equal(card.source.imageUrl,undefined);
 const unsafe=savedPresentationPage(page([session([q("Cat"),a("A cat",{kind:"image"},{images:[{...image,pageUrl:"javascript:alert(1)"}]})])]),owner,0).cards[0];
 assert.equal(unsafe.source,null);
});
test("previous cards remain visible while future history is paused, deletion removes the projection",()=>{
 const r=savedPresentationPage(page([session([q("Question"),a("Answer")])],{enabled:false}),owner,0);
 assert.equal(r.enabled,false);assert.equal(r.cards.length,1);
 assert.equal(savedPresentationPage(page([]),owner,0).cards.length,0);
});
