import test from 'node:test';
import assert from 'node:assert/strict';
import {hudHudNarrationMatches as matches} from '../lib/server/hudhud-narration-verification.mjs';
const voice=(freq)=>{const b=Buffer.alloc(24000*2);for(let i=0;i<24000;i++)b.writeInt16LE(Math.round(7000*Math.sin(2*Math.PI*freq*i/24000)+1800*Math.sin(2*Math.PI*(freq+127)*i/24000)),i*2);return b;};
test('recognizes matching narration at its scene offset',()=>{const a=voice(440),b=voice(880);assert.equal(matches(a,Buffer.concat([b,a]),24000),true);assert.equal(matches(b,Buffer.concat([b,a]),0),true);});
test('rejects equally audible wrong narration, a missing window and silence',()=>{const a=voice(440),b=voice(880),missing=Buffer.from(a);missing.fill(0,12000,24000);assert.equal(matches(a,b,0),false);assert.equal(matches(a,missing,0),false);assert.equal(matches(a,Buffer.alloc(a.length),0),false);assert.equal(matches(Buffer.alloc(a.length),a,0),false);});
test('rejects invalid input and offset',()=>{const a=voice(440);assert.equal(matches(null,a,0),false);assert.equal(matches(a,a,-1),false);assert.equal(matches(a,a,24000),false);});
