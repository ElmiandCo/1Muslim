import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reconcileCharacters,createLibrarySync,sameCharacters} from '../app/search/stories-library-sync.ts';
const character=(id,name=id)=>({id,name,description:'Original fictional character',personality:'',backstory:'',wardrobe:''});
const snapshot=(revision,characters)=>({revision,characters});
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
function setup(local,base,remote){
 let cloud=remote,view,saves=0;
 const transport={load:async()=>cloud,save:async next=>{saves++;if(next.revision!==cloud.revision)throw Error('stale');cloud=snapshot(next.revision+1,next.characters);return cloud}};
 const controller=createLibrarySync({local,base,transport,persist:()=>true,onChange:v=>{view=v}});
 return {controller,transport,get view(){return view},get saves(){return saves},get cloud(){return cloud}};
}
test('remote account is loaded without an unnecessary write',async()=>{
 const x=setup([],null,snapshot(1,[character('a')]));await x.controller.start();assert.equal(x.saves,0);assert.equal(x.view.phase,'synced');assert.equal(x.view.characters[0].id,'a');
});
test('independent edits and additions merge without overwriting remote changes',()=>{
 const a=character('a'),b=character('b');
 const result=reconcileCharacters([character('a','local'),b],snapshot(1,[a,b]),snapshot(2,[a,character('b','remote'),character('c')]));
 assert.equal(result.kind,'merged');assert.deepEqual(result.characters.map(c=>c.name),['local','remote','c']);
});
test('concurrent edits to the same character require an explicit choice',async()=>{
 const a=character('a');const x=setup([character('a','mine')],snapshot(1,[a]),snapshot(2,[character('a','theirs'),character('b')]));
 await x.controller.start();assert.equal(x.saves,0);assert.equal(x.view.phase,'conflict');assert.equal(x.view.characters[0].name,'mine');
 x.controller.resolve('local');await tick();assert.equal(x.saves,1);assert.deepEqual(x.cloud.characters.map(c=>c.name),['mine','b']);
});
test('an unbased duplicate ID is never silently overwritten',()=>{
 const r=reconcileCharacters([character('a','mine')],null,snapshot(1,[character('a','theirs')]));assert.equal(r.kind,'conflict');
});
test('capacity overflow preserves both libraries instead of truncating',()=>{
 const local=Array.from({length:20},(_,i)=>character('a'+i));const remote=snapshot(1,[character('b')]);assert.equal(reconcileCharacters(local,null,remote).kind,'conflict');
});
test('account deletion propagates if the local character is unchanged',()=>{
 const a=character('a');const r=reconcileCharacters([a],snapshot(1,[a]),snapshot(2,[]));assert.deepEqual(r,{kind:'merged',characters:[]});
});
test('edits during an in-flight save are preserved and synced afterwards',async()=>{
 const a=character('a');const pending=deferred();let cloud=snapshot(0,[]),view,saves=0;
 const c=createLibrarySync({local:[a],base:null,persist:()=>true,onChange:v=>{view=v},transport:{load:async()=>cloud,save:async next=>{saves++;if(saves===1)await pending.promise;cloud=snapshot(next.revision+1,next.characters);return cloud}}});
 const first=c.start();await tick();c.replace([character('a','updated')]);pending.resolve();await first;
 assert.equal(saves,2);assert.equal(cloud.characters[0].name,'updated');assert.equal(view.phase,'synced');
});
test('failed load never triggers a write; local edits remain recoverable',async()=>{
 let view,saves=0;const local=[character('a')];const c=createLibrarySync({local,base:null,persist:()=>true,onChange:v=>{view=v},transport:{load:async()=>{throw Error('offline')},save:async s=>{saves++;return s}}});
 await c.start();assert.equal(saves,0);assert.equal(view.phase,'local');assert.ok(sameCharacters(view.characters,local));
});
test('dispose while loading prevents writes or later UI updates',async()=>{
 const pending=deferred();let writes=0,updates=0;const c=createLibrarySync({local:[character('a')],base:null,persist:()=>true,onChange:()=>{updates++},transport:{load:async()=>pending.promise,save:async s=>{writes++;return s}}});
 const first=c.start();c.dispose();pending.resolve(snapshot(0,[]));await first;assert.equal(writes,0);assert.equal(updates,1);
});
test('stale revision rejection requires a new read before any retry',async()=>{
 const a=character('a');let cloud=snapshot(1,[a]),view,saves=0;
 const c=createLibrarySync({local:[character('a','mine')],base:cloud,persist:()=>true,onChange:v=>{view=v},transport:{load:async()=>cloud,save:async()=>{saves++;cloud=snapshot(2,[character('a','theirs')]);throw Error('409')}}});
 await c.start();assert.equal(view.phase,'local');await c.retry();assert.equal(saves,1);assert.equal(view.phase,'conflict');assert.equal(cloud.characters[0].name,'theirs');
});
test('using the account version preserves unrelated local additions',async()=>{
 const a=character('a');const x=setup([character('a','mine'),character('b')],snapshot(1,[a]),snapshot(2,[character('a','theirs')]));
 await x.controller.start();x.controller.resolve('remote');await tick();assert.equal(x.view.phase,'synced');assert.deepEqual(x.cloud.characters.map(c=>c.name),['theirs','b']);
});
test('stale UI snapshots cannot replace newly loaded characters',async()=>{
 const x=setup([],null,snapshot(1,[character('a')]));await x.controller.start();
 assert.equal(x.controller.replace([character('b')],[]),false);assert.equal(x.saves,0);assert.deepEqual(x.view.characters.map(c=>c.id),['a']);
});
