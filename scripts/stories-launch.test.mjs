import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseStoriesLaunch,storiesLaunchMode,storiesHandoffKey,readStoriesHandoff} from '../app/search/stories-launch.ts';
test('explicit Stories commands launch the correct workspace',()=>{
 assert.deepEqual(parseStoriesLaunch('HudHud, open Stories by HudHud'),{mode:'studio',prompt:''});
 assert.deepEqual(parseStoriesLaunch('create a character'),{mode:'character',prompt:''});
 assert.deepEqual(parseStoriesLaunch('make me a new character named Layla'),{mode:'character',prompt:'named Layla'});
 assert.deepEqual(parseStoriesLaunch('create a 45-second AI movie about a farmer'),{mode:'video',prompt:'about a farmer'});
});
test('ordinary searches and questions do not launch creation',()=>{
 for(const q of ['what is a character','show me a movie','search movies','how to create a character','what are stories by HudHud'])assert.equal(parseStoriesLaunch(q),null);
});
test('handoff requires matching nonce, mode, and fresh timestamp',()=>{
 const raw=JSON.stringify({mode:'character',prompt:'Layla',nonce:'abc-123',createdAt:1000});
 assert.deepEqual(readStoriesHandoff(raw,'abc-123','character',2000),{mode:'character',prompt:'Layla'});
 assert.equal(readStoriesHandoff(raw,'wrong','character',2000),null);
 assert.equal(readStoriesHandoff(raw,'abc-123','video',2000),null);
 assert.equal(readStoriesHandoff(raw,'abc-123','character',121001),null);
 assert.equal(readStoriesHandoff(raw,'abc-123','character',999),null);
 assert.equal(readStoriesHandoff('{bad','abc-123','character',2000),null);
 assert.notEqual(storiesHandoffKey('a'),storiesHandoffKey('b'));
 assert.equal(storiesLaunchMode('unknown'),'studio');
});
