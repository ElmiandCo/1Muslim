import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseLibrary,matchesLibraryOwner} from '../app/lib/stories-library-contract.ts';
const c={id:'character-1',name:'Amara',description:'Student',personality:'Curious',backstory:'',wardrobe:'Green tie'};
const payload=(characters=[c],revision=0)=>({characters,revision});
test('valid character snapshots keep canonical fields and discard forged owner data',()=>{
 assert.deepEqual(parseLibrary({...payload([{...c,user_id:'victim'}]),user_id:'victim'}),payload());
 assert.deepEqual(parseLibrary(payload([],3)),payload([],3));
});
test('reject malformed records, duplicates, reserved IDs and excessive library size',()=>{
 for(const items of [[c,c],[{...c,id:'self'}],[{...c,id:'../x'}],[{...c,name:' '}],[{...c,description:'x'.repeat(401)}],[null],Array.from({length:21},(_,i)=>({...c,id:String(i)}))])assert.equal(parseLibrary(payload(items)),null);
});
test('revision must be a nonnegative integer in the supported range',()=>{
 for(const revision of [-1,1.5,2147483647,NaN,'2',null])assert.equal(parseLibrary(payload([c],revision)),null);
});
test('owner matching fails closed on guest, account switch or missing expected owner',()=>{
 assert.equal(matchesLibraryOwner('one','one'),true);
 assert.equal(matchesLibraryOwner('one','two'),false);
 assert.equal(matchesLibraryOwner(null,'one'),false);
 assert.equal(matchesLibraryOwner('one',null),false);
});
