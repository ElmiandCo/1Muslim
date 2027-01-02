import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseStoriesDirectorCommand as parse,matchStoriesCharacter as match} from '../app/search/stories-director.mjs';
test('HudHud prefix and bounded character lookup',()=>assert.deepEqual(parse('Hey HudHud, show my character Amara.'),{kind:'character',action:'show',name:'Amara'}));
test('character creation opens draft with spoken description',()=>assert.deepEqual(parse('Create a character a teacher in Minnesota'),{kind:'newCharacter',description:'a teacher in Minnesota'}));
test('project intent carries user text without inventing a render',()=>assert.deepEqual(parse('Make a video about Amara at school'),{kind:'project',mode:'video',story:'Amara at school'}));
test('duration and aspect use allowed settings only',()=>{assert.deepEqual(parse('Make it 45 seconds'),{kind:'setting',field:'duration',value:'45'});assert.deepEqual(parse('Set aspect ratio to 9 by 16'),{kind:'setting',field:'aspect',value:'9:16'});assert.equal(parse('Make it 300 seconds'),null);assert.equal(parse('Set quality to unlimited'),null)});
test('direction and targeted scene edits retain user words',()=>{assert.deepEqual(parse('Set wardrobe to green ties'),{kind:'direction',field:'wardrobe',value:'green ties'});assert.deepEqual(parse('Rewrite scene 3 to Amara enters the library'),{kind:'editScene',index:2,description:'Amara enters the library'});assert.deepEqual(parse('Move scene 2 up'),{kind:'moveScene',index:1,delta:-1})});
test('unrecognized or destructive commands never run',()=>{assert.equal(parse('delete all characters'),null);assert.equal(parse('publish everything'),null);assert.equal(parse('x'.repeat(1601)),null);assert.equal(parse('move scene 0 up'),null)});
test('ambiguous names never pick arbitrary character',()=>{assert.equal(match([{name:'Amara'},{name:'AMARA'}],'amara').kind,'ambiguous');assert.equal(match([{name:'Amara'}],'AMARA').kind,'found');assert.equal(match([{name:'Amara'}],'Ama').kind,'missing')});

import {proposeStoriesSceneEdit as propose,applyStoriesSceneEdit as apply,discardStoriesSceneEdit as discard,undoStoriesSceneEdit as undo,readSceneDirection} from '../app/search/stories-director.mjs';
const storyboard=()=>({mode:"video",duration:"15",branded:true,story:"Locked brief",script:"Locked dialogue",scenes:[{id:"one",description:"Walk in",frames:120},{id:"two",description:"Open door",frames:120,support:{camera:"Wide",dialogue:"Keep me",supports:"one"}}]});
test('selected short scene direction is a no-charge proposal, preserving other scenes and dialogue',()=>{
 const p=storyboard(),q=propose(p,"two","Hey HudHud, change camera angle to close-up.");
 assert.equal(q.kind,"scene-edit");assert.equal(q.before,"Wide");assert.equal(q.after,"close-up");assert.equal(q.providerDispatch,false);
 assert.equal(apply(p,q,false),null);assert.equal(p.scenes[1].support.camera,"Wide");
 const a=apply(p,q,true);assert.equal(a.project.scenes[0],p.scenes[0]);assert.equal(a.project.scenes[1].support.dialogue,"Keep me");assert.equal(a.project.scenes[1].support.camera,"close-up");assert.equal(a.project.script,p.script);
 assert.equal(apply(p,q,true),null);assert.equal(undo(a.project,a),p);assert.equal(undo(a.project,a),null);
});
test('short-scene lighting, action and timing edits remain isolated and bounded',()=>{
 const p=storyboard(),q=propose(p,"one","make it nighttime"),a=apply(p,q,true);
 assert.equal(a.project.scenes[0].direction.lighting,"Nighttime");assert.equal(a.project.scenes[1],p.scenes[1]);
 const t=propose(a.project,"one","shorten that to 3 seconds");assert.equal(t.after,"3 s");
 const b=apply(a.project,t,true);assert.equal(b.project.scenes[0].frames,72);
 const c=apply(b.project,propose(b.project,"one","change action to Wait at the door"),true);assert.equal(c.project.scenes[0].description,"Wait at the door");assert.equal(c.project.story,p.story);
 for(const cmd of ["shorten that to 7 seconds","make it 1 second","make it 10 seconds","change the angle","change camera angle","change camera to","change the second scene","publish everything"])assert.equal(propose(p,"one",cmd).kind,"unavailable");
 assert.deepEqual(readSceneDirection({lighting:"Nighttime",camera:"",url:"untrusted"}),{lighting:"Nighttime"});
});
test('stale, ambiguous, dismissed or mutated proposals cannot overwrite a storyboard',()=>{
 const p=storyboard(),q=propose(p,"one","make it nighttime");
 assert.equal(propose(p,"missing","make it nighttime").kind,"unavailable");
 assert.equal(propose({...p,scenes:[p.scenes[0],p.scenes[0]]},"one","make it nighttime").kind,"unavailable");
 assert.equal(apply({...p},q,true),null);
 p.scenes[0].description="New action";assert.equal(apply(p,q,true),null);
 const fresh=propose(p,"one","make it nighttime");discard(fresh);assert.equal(apply(p,fresh,true),null);
 const a=apply(p,propose(p,"one","make it nighttime"),true);assert.equal(undo({...a.project,story:"New brief"},a),null);
});

import {parseSceneReviewCommand as reviewCommand,isSceneReviewCommandPrefix as reviewPrefix} from '../app/search/stories-director.mjs';
test('only complete contextual review commands authorize local storyboard decisions',()=>{
 for(const [s,decision] of [['confirm edit','accept'],['Hey HudHud, apply edit.','accept'],['dismiss edit','reject'],['Cancel edit!','reject'],['undo last scene edit','undo'],['undo edit','undo']])assert.equal(reviewCommand(s),decision);
 for(const s of ['yes','confirm','apply','apply edit and generate','change action to confirm edit','publish everything','no',null,'confirm editing','undo edit now'])assert.equal(reviewCommand(s),null);
});
test('interim review speech preserves the pending proposal but conflicting instructions revoke it',()=>{
 for(const s of ['', 'h','hey hud','hey hud hud, conf','confirm','confirm e','confirm edit','undo last scene','dismiss e'])assert.equal(reviewPrefix(s),true);
 for(const s of ['change camera','confirm edit and generate','undo everything','make it nighttime',null,'x'.repeat(101)])assert.equal(reviewPrefix(s),false);
 const p=storyboard(),q=propose(p,'two','make it nighttime');
 assert.equal(reviewCommand('confirm'),null);assert.equal(p.scenes[1].direction,undefined);
 if(!reviewPrefix('change camera angle to close-up'))discard(q);
 assert.equal(apply(p,q,true),null);
 const fresh=propose(p,'two','change camera angle to close-up');
 assert.equal(reviewCommand('confirm edit'),'accept');
 const a=apply(p,fresh,true);assert.equal(a.project.scenes[0],p.scenes[0]);assert.equal(a.project.scenes[1].support.camera,'close-up');
 assert.equal(reviewCommand('undo edit'),'undo');assert.equal(undo(a.project,a),p);
});

test('explicit numbered scene directions switch the review target without touching the selected scene',()=>{
 const p=storyboard(),q=propose(p,"one","Keep scene 1, change camera angle of scene 2 to close-up.");
 assert.equal(q.kind,"scene-edit");assert.equal(q.sceneId,"two");assert.equal(q.before,"Wide");assert.equal(q.after,"close-up");
 const a=apply(p,q,true);assert.equal(a.project.scenes[0],p.scenes[0]);assert.equal(a.project.scenes[1].support.dialogue,"Keep me");assert.equal(a.project.scenes[1].support.camera,"close-up");assert.equal(a.project.story,p.story);
 assert.equal(undo(a.project,a),p);
 const n=propose(p,"two","make scene 1 nighttime");assert.equal(n.sceneId,"one");assert.equal(apply(p,n,true).project.scenes[0].direction.lighting,"Nighttime");
 const t=propose(p,"one","shorten shot 2 to 3 seconds");assert.equal(t.sceneId,"two");assert.equal(apply(p,t,true).project.scenes[1].frames,72);
 const act=propose(p,"one","rewrite scene 2 to Pause at the doorway");assert.equal(act.sceneId,"two");assert.equal(apply(p,act,true).project.scenes[1].description,"Pause at the doorway");
});
test('missing, conflicting, duplicate or reordered numbered targets cannot apply to a different scene',()=>{
 const p=storyboard();
 for(const cmd of ["make scene 0 nighttime","make scene 3 nighttime","keep scene 1, make scene 1 nighttime","keep scene 3, make scene 2 nighttime","keep scene 1, make it nighttime","change camera angle of scene 3 to close-up"])assert.equal(propose(p,"one",cmd).kind,"unavailable");
 const duplicate={...p,scenes:[p.scenes[0],{...p.scenes[1],id:"one"}]};
 assert.equal(propose(duplicate,"one","make scene 2 nighttime").kind,"unavailable");
 const q=propose(p,"one","make scene 2 nighttime");p.scenes.reverse();
 assert.equal(apply(p,q,true),null);
});

test('two local visual directions form one atomic, revision-bound review',()=>{
 const p=storyboard(),q=propose(p,"one","Keep scene 1, change camera angle of scene 2 to close-up and make it nighttime");
 assert.equal(q.kind,"scene-edit");assert.equal(q.sceneId,"two");assert.equal(q.field,"Camera + Lighting");
 assert.equal(q.after,"Camera: close-up; Lighting: Nighttime");assert.equal(q.providerDispatch,false);
 assert.equal(p.scenes[1].support.camera,"Wide");assert.equal(p.scenes[1].direction,undefined);
 const a=apply(p,q,true);assert.equal(a.project.scenes[0],p.scenes[0]);assert.equal(a.project.scenes[1].support.camera,"close-up");
 assert.equal(a.project.scenes[1].direction.lighting,"Nighttime");assert.equal(a.project.scenes[1].support.dialogue,"Keep me");
 assert.equal(a.project.script,p.script);assert.equal(a.project.story,p.story);assert.equal(apply(p,q,true),null);assert.equal(undo(a.project,a),p);
 const t=propose(p,"one","make it nighttime and shorten that to 3 seconds");
 assert.equal(t.kind,"scene-edit");const b=apply(p,t,true);assert.equal(b.project.scenes[0].frames,72);assert.equal(b.project.scenes[0].direction.lighting,"Nighttime");
 assert.equal(b.project.scenes[1],p.scenes[1]);assert.equal(undo(b.project,b),p);
});
test('compound directions fail atomically on invalid duration, conflicting scope or stale review',()=>{
 const p=storyboard();
 for(const cmd of ["change camera angle to close-up and make it 10 seconds","change camera angle to close-up and make scene 2 nighttime","change camera angle to close-up and change camera angle to wide","make it nighttime and shorten that to 3 seconds and change camera angle to close-up","make it nighttime and change action to Walk outside"]){
  assert.equal(propose(p,"one",cmd).kind,"unavailable");assert.equal(p.scenes[0].direction,undefined);
 }
 const literal=propose(p,"one","change action to Walk and make it nighttime");
 assert.equal(literal.field,"Action");assert.equal(literal.after,"Walk and make it nighttime");
 const q=propose(p,"one","make it nighttime and change camera angle to close-up");
 p.scenes.reverse();assert.equal(apply(p,q,true),null);
});

test('numbered nighttime and timing edits can lead a compound review without changing the selected scene',()=>{
 const p=storyboard();
 for(const cmd of ["keep scene 1, make scene 2 nighttime and shorten that to 3 seconds","shorten scene 2 to 3 seconds then make it nighttime"]){
  const q=propose(p,"one",cmd);assert.equal(q.kind,"scene-edit");assert.equal(q.sceneId,"two");assert.equal(q.providerDispatch,false);
  const a=apply(p,q,true);assert.equal(a.project.scenes[0],p.scenes[0]);assert.equal(a.project.scenes[1].frames,72);assert.equal(a.project.scenes[1].direction.lighting,"Nighttime");assert.equal(a.project.scenes[1].support.dialogue,"Keep me");assert.equal(undo(a.project,a),p);
 }
});
test('numbered compound timing and lighting still reject conflicting targets or invalid timing',()=>{
 const p=storyboard();
 for(const cmd of ["keep scene 1, make scene 2 nighttime and shorten scene 1 to 3 seconds","make scene 2 nighttime and make it 10 seconds","shorten scene 2 to 3 seconds and make scene 1 nighttime","make scene 2 nighttime and shorten that to 3 seconds and change camera angle to close-up"])assert.equal(propose(p,"one",cmd).kind,"unavailable");
 assert.equal(p.scenes[1].frames,120);assert.equal(p.scenes[1].direction,undefined);
});
