import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildScreenplayReview,applyScreenplayReview,undoScreenplayReview} from '../lib/server/stories-pilot-screenplay.mjs';
function fixture(){
 const scene=(id,action)=>({id,action,dialogue:"Locked dialogue",camera:"medium",frames:96,castIds:["hero"],locationId:"room",assetSha256:"a".repeat(64)});
 const base={ownerId:"owner",projectId:"film",revision:4,fictional:true,brief:"Resolve misunderstanding",script:"Locked script",durationFrames:360,branded:true,cast:[{id:"hero",canon:"Blue coat"}],locations:[{id:"room",description:"Library"}],scenes:[scene("a","Arrives"),scene("b","Apologizes")]};
 const row=(after,supports,purpose,action)=>({after,supports,purpose,action,dialogue:"",camera:"close",frames:24,castIds:["hero"],locationId:"room",rationale:"Clarify adjacent beat"});
 const rows=[row(null,"a","setup","Establish room"),row("a","b","bridge","Find missing book"),row("a","a","reaction","Pause"),row("b","b","payoff","Return book")];
 return {base,rows}
}
function checks(a,test){
 test("ordered supporting scenes, original script/assets and monotonic undo",()=>{
  const {base,rows}=fixture(),r=buildScreenplayReview(base,JSON.stringify({notes:"Clarify",additions:rows}));
  a.deepEqual(r.next.scenes.map(s=>s.id),["support-r5-1","a","support-r5-2","support-r5-3","b","support-r5-4"]);
  a.equal(r.usedFrames,312);a.equal(r.remainingFrames,48);a.equal(r.next.script,base.script);a.deepEqual(r.next.cast,base.cast);
  a.deepEqual(r.next.scenes.filter(s=>["a","b"].includes(s.id)),base.scenes);a.ok(Object.isFrozen(r.next.scenes[0]));
  a.deepEqual(applyScreenplayReview(base,r,true),r.next);const u=undoScreenplayReview(r.next,r,true);a.deepEqual(u.scenes,base.scenes);a.equal(u.revision,6);
 });
 test("complete story remains unchanged",()=>{const {base}=fixture();a.deepEqual(buildScreenplayReview(base,JSON.stringify({notes:"Complete",additions:[]})).next,base)});
 test("stale, foreign, changed and tampered reviews fail closed",()=>{
  const {base,rows}=fixture(),r=buildScreenplayReview(base,JSON.stringify({notes:"Review",additions:rows}));
  a.throws(()=>applyScreenplayReview(base,r,false),/not-approved/);
  for(const p of [{...base,ownerId:"other"},{...base,projectId:"other"},{...base,revision:5},{...base,script:"Edit"},{...base,cast:[{id:"hero",canon:"Changed"}]}])a.throws(()=>applyScreenplayReview(p,r,true),/stale/);
  a.throws(()=>applyScreenplayReview(base,{...r,remainingFrames:999},true),/tampered/);
  a.throws(()=>undoScreenplayReview({...r.next,script:"Later edit"},r,true),/stale/);
 });
 test("duration, continuity, malformed output, duplication, factual mode and asset spoofing",()=>{
  const {base,rows}=fixture(),plan=additions=>JSON.stringify({notes:"Review",additions});
  a.throws(()=>buildScreenplayReview({...base,durationFrames:300},plan(rows)),/duration-exceeded/);
  a.equal(buildScreenplayReview({...base,durationFrames:300,branded:false},plan(rows)).usedFrames,288);
  a.throws(()=>buildScreenplayReview(base,plan([{...rows[0],castIds:["new"]}])),/continuity/);
  a.throws(()=>buildScreenplayReview(base,plan([{...rows[0],locationId:"new"}])),/continuity/);
  a.throws(()=>buildScreenplayReview(base,plan([{...rows[0],supports:"b"}])),/anchor/);
  a.throws(()=>buildScreenplayReview(base,plan([{...rows[0],action:"Arrives"}])),/duplicate/);
  a.throws(()=>buildScreenplayReview(base,plan([rows[0],{...rows[0],action:"Other"}])),/duplicate/);
  a.throws(()=>buildScreenplayReview({...base,fictional:false},plan(rows)),/factual/);
  a.throws(()=>buildScreenplayReview(base,"not json"),/json/);
  a.throws(()=>buildScreenplayReview(base,JSON.stringify({notes:"Review",additions:[],script:"rewrite"})),/shape/);
  a.throws(()=>buildScreenplayReview(base,plan([{...rows[0],assetSha256:"b".repeat(64)}])),/shape/);
 });
}
checks(assert,test);
test("format-only action variants are not additional story beats",()=>{
 const {base,rows}=fixture(),plan=additions=>JSON.stringify({notes:"Review",additions});
 base.scenes[0].action="Arrives at Café";
 for(const action of [" arrives at café ","Arrives   at Café","ARRIVES AT CAFE\u0301","Arrives\nat\tCafé"])
  assert.throws(()=>buildScreenplayReview(base,plan([{...rows[0],action}])),/duplicate-screenplay-action/);
 assert.throws(()=>buildScreenplayReview(base,plan([{...rows[0],action:"Find book"},{...rows[1],action:" FIND   BOOK "}])),/duplicate-screenplay-action/);
 const action="Arrives at Café?";
 const review=buildScreenplayReview(base,plan([{...rows[0],action}]));
 assert.equal(review.additions[0].scene.action,action);
 assert.deepEqual(review.next.scenes.find(s=>s.id==="a"),base.scenes[0]);
});
