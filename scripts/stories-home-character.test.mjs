import {test} from "node:test";
import assert from "node:assert/strict";
import {parseStoriesHomeCharacter as parse} from "../app/search/stories-home-character.mjs";
test("explicit private character lookup",()=>{assert.deepEqual(parse("HudHud, show my character Amara."),{kind:"show",name:"Amara"});assert.deepEqual(parse("Show me my character Elmi"),{kind:"show",name:"Elmi"})});
test("explicit spokesperson handoff",()=>{assert.deepEqual(parse("Let Amara explain this"),{kind:"present",name:"Amara"});assert.deepEqual(parse("Have my character Zack present the current answer"),{kind:"present",name:"Zack"})});
test("ordinary web and religious queries stay in HudHud",()=>{assert.equal(parse("Show me a character from a movie"),null);assert.equal(parse("Explain this verse"),null);assert.equal(parse("Show my character "+"x".repeat(61)),null);assert.equal(parse("Show my profile"),null)});
test("return does not imply deleting a character",()=>{assert.deepEqual(parse("Back to HudHud"),{kind:"return"});assert.equal(parse("Delete character Zack"),null)});
