import test from "node:test";
import assert from "node:assert/strict";
import {favoriteStorageKey,readSavedFavorites,writeSavedFavorites} from "../app/lib/hudhud-saved-favorites.mjs";
const a="11111111-1111-4111-8111-111111111111";
const b="22222222-2222-4222-8222-222222222222";
test("favorites store only bounded per-owner IDs; no transcript or media",()=>{
 const data=new Map(),store={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 assert.equal(favoriteStorageKey("guest"),null);
 assert.notEqual(favoriteStorageKey(a),favoriteStorageKey(b));
 assert.equal(writeSavedFavorites(a,["topic-1","topic-1","wrong?query","topic-2"],store),true);
 assert.deepEqual(readSavedFavorites(a,store),["topic-1","topic-2"]);
 assert.deepEqual(readSavedFavorites(b,store),[]);
 assert.equal(writeSavedFavorites("guest",["topic-1"],store),false);
 assert.equal(data.size,1);
});
