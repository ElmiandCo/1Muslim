import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readCharacters,mergeCharacters,readLibrary,characterLibraryKey,nextCharacterName,characterDirection,characterPortraitPrompt} from '../app/search/stories-character-draft.ts';
const original={id:'character-1',name:'Amara',description:'Student in Minnesota',personality:'Curious',backstory:'Lives near campus',wardrobe:'Green tie'};
test('restores existing characters without requiring new optional fields',()=>{
 assert.deepEqual(readCharacters([{id:'old',name:'Zack',description:'Teacher'}]),[{id:'old',name:'Zack',description:'Teacher',personality:'',backstory:'',wardrobe:''}]);
});
test('library takes precedence over old projects, keeping stable IDs',()=>{
 const edited={...original,personality:'Patient'};
 assert.deepEqual(mergeCharacters([edited],[original,{id:'second',name:'Zack',description:'Teacher'}]).map(c=>[c.id,c.personality]),[['character-1','Patient'],['second','']]);
});
test('invalid and duplicate IDs, reserved self and over-limit entries are rejected',()=>{
 const many=Array.from({length:30},(_,i)=>({...original,id:String(i)}));
 const result=readCharacters([null,{}, {...original,id:'self'}, original,original,...many]);
 assert.equal(result.length,20);assert.equal(new Set(result.map(c=>c.id)).size,20);assert.ok(!result.some(c=>c.id==='self'));
 assert.deepEqual(readLibrary('{broken'),[]);
});
test('session keys are scoped to the signed-in member and default names do not collide',()=>{
 assert.notEqual(characterLibraryKey('a'),characterLibraryKey('b'));
 assert.equal(nextCharacterName([{...original,name:'CHARACTER 1'}]),'Character 2');
});
test('portrait prompt is bounded and does not include private backstory or character name',()=>{
 const prompt=characterPortraitPrompt({...original,description:'x'.repeat(400),wardrobe:'y'.repeat(200)});
 assert.ok(prompt.length<=600);assert.ok(prompt.includes('fictional character portrait'));assert.ok(!prompt.includes('Amara'));assert.ok(!prompt.includes('Lives near campus'));
 assert.match(characterDirection(original),/Personality: Curious/);assert.match(characterDirection(original),/Wardrobe: Green tie/);
});
