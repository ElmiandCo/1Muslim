import test from 'node:test';
import assert from 'node:assert/strict';
import {
 hudHudVisualConceptFor,hudHudVisualRelatedConcepts,hudHudVisualAssetHasProvenance
} from '../app/lib/hudhud-visual-concept-graph.ts';

test('animal pandas and pandas Python are never silently confused',()=>{
 assert.equal(hudHudVisualConceptFor('Show me pandas'),null);
 assert.equal(hudHudVisualConceptFor('Pandas library in Python')?.id,'python-pandas');
 assert.equal(hudHudVisualConceptFor('Show giant pandas eating bamboo')?.id,'panda-animal');
 assert.equal(hudHudVisualConceptFor('What do pandas eat in the wild?')?.id,'panda-animal');
 assert.equal(hudHudVisualConceptFor('Python pandas wildlife comparison'),null);
});
test('hyenas, elephants, cheetahs, dogs remain separate primary subjects',()=>{
 for(const [text,id] of [
  ['hyenas running','hyena'],['elephants','elephant'],
  ['cheetahs in Africa','cheetah'],['domestic dogs','dog']
 ])assert.equal(hudHudVisualConceptFor(text)?.id,id);
 assert.deepEqual(hudHudVisualRelatedConcepts('hyena').map(x=>x.id),['cheetah','elephant']);
 assert.notEqual(hudHudVisualConceptFor('Show a hyena')?.id,'elephant');
});
test('public places relate without replacing each other',()=>{
 assert.equal(hudHudVisualConceptFor('Kaaba')?.id,'kaaba');
 assert.equal(hudHudVisualConceptFor('Makkah')?.id,'makkah');
 assert.deepEqual(hudHudVisualRelatedConcepts('kaaba').map(x=>x.id),['makkah']);
 assert.equal(hudHudVisualRelatedConcepts('does-not-exist').length,0);
 assert.equal(hudHudVisualRelatedConcepts('kaaba',100).length,1);
});
test('religious icon requires Christian context, not generic crossroads',()=>{
 assert.equal(hudHudVisualConceptFor('Christianity cross')?.visual,'transparent-icon');
 assert.equal(hudHudVisualConceptFor('Compare Islam and Christianity')?.id,'christian-cross');
 assert.equal(hudHudVisualConceptFor('Crosswalk on an intersection'),null);
 assert.equal(hudHudVisualConceptFor('a cross'),null);
});
test('source metadata must be HTTPS and include credit and license',()=>{
 const valid={imageUrl:'https://cdn.example.org/asset.png',sourceUrl:'https://commons.wikimedia.org/wiki/File:Example.png',license:'CC BY 4.0',credit:'Creator Example'};
 assert.equal(hudHudVisualAssetHasProvenance(valid),true);
 assert.equal(hudHudVisualAssetHasProvenance({...valid,license:''}),false);
 assert.equal(hudHudVisualAssetHasProvenance({...valid,imageUrl:'http://bad.test/img'}),false);
 assert.equal(hudHudVisualAssetHasProvenance({...valid,credit:''}),false);
});
