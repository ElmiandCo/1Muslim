import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readCharacters,mergeCharacters,readLibrary,characterLibraryKey,nextCharacterName,parseCharacterBrief,characterDirection,characterPortraitPrompt,discardPortraitPreview} from '../app/search/stories-character-draft.ts';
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

test('one-prompt character names are extracted only with explicit leading markers; preserve ambiguous canon',()=>{
 for(const [input,expected] of [["named Amara, a student in Minnesota",{"name":"Amara","description":"a student in Minnesota"}],["Name: Layla Hassan\nA quiet researcher",{"name":"Layla Hassan","description":"A quiet researcher"}],["called محمد علي; a kind teacher",{"name":"محمد علي","description":"a kind teacher"}],["named Amara who teaches science",{"name":"Amara","description":"who teaches science"}],["a teacher named Amara in Minnesota",{"name":"","description":"a teacher named Amara in Minnesota"}],["named Amara",{"name":"Amara","description":""}],["",{"name":"","description":""}],["a student with a green tie",{"name":"","description":"a student with a green tie"}]])assert.deepEqual(parseCharacterBrief(input),expected);
 assert.deepEqual(parseCharacterBrief(null),{name:'',description:''});
 assert.equal(parseCharacterBrief('x'.repeat(500)).description.length,400);
});

test('undelimited natural-language phrases are not mistaken for multiword names',()=>{
 assert.deepEqual(parseCharacterBrief('named Amara a teacher'),{name:'',description:'named Amara a teacher'});
 assert.deepEqual(parseCharacterBrief('Name: Layla Hassan'),{name:'Layla Hassan',description:''});
});

test('a failed or approved portrait only clears the matching preview, never a newer portrait or another character',()=>{
 const one={src:'data:image/png;base64,old',title:'old'},two={src:'data:image/png;base64,new',title:'new'},other={src:'other'};
 const previews={amara:one,zack:other},newer={amara:two,zack:other};
 assert.deepEqual(discardPortraitPreview(previews,'amara',one.src),{zack:other});
 assert.equal(previews.amara,one);assert.equal(discardPortraitPreview(newer,'amara',one.src),newer);
 assert.equal(discardPortraitPreview(newer,'unknown',one.src),newer);assert.equal(discardPortraitPreview(newer,'constructor',one.src),newer);
});
