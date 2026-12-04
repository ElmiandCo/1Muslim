import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudNaturalMediaIntro} from "../app/lib/hudhud-natural-voice-guidance.ts";

test("sourced cat, Egypt, and car photos have conversational, grammatical introductions",()=>{
 for(const [mode,subject,expected] of [
  ["featured","cat","Here's a photo of a cat."],
  ["gallery","cat","Here are photos of cats."],
  ["gallery","images of a cat","Here are photos of a cat."],
  ["gallery","images of Egypt","Here are photos of Egypt."],
  ["gallery","green cars","Here are the photos you requested."],
  ["featured","whale","Here's a photo of a whale."],
 ]){
  // Unknown descriptions must use a safe generic sentence rather than
  // manufacture claims about an object's breed, maker, model, or identity.
  const actual=hudHudNaturalMediaIntro(mode,subject);
  assert.equal(actual,expected,mode+": "+subject);
  assert.doesNotMatch(actual,/^Here is (?:cat|dog|Egypt|photos?)\b/i);
 }
});

test("live storyboard uses already-verified images and existing cinematic presentation unchanged",()=>{
 const src=readFileSync(new URL("../app/lib/hudhud-storyboard.ts",import.meta.url),"utf8");
 assert.match(src,/import \{hudHudNaturalMediaIntro\} from "\.\/hudhud-natural-voice-guidance\.ts"/);
 assert.match(src,/narration:hudHudNaturalMediaIntro\(verifiedImages\.length>1\?"gallery":"featured",spokenSubject\)/);
 assert.doesNotMatch(src,/narration:"Here is "\+spokenSubject/);
 assert.match(src,/https\(image\.imageUrl\)&&https\(image\.thumbnailUrl\)&&https\(image\.pageUrl\)/);
 assert.match(src,/hudHudFamilyPhotoMetadataAllowed\(image\)/);
 assert.match(src,/hudHudConversationNeedsNoWebPhotos\(/);
 assert.match(src,/scenes\.push\(\{kind:"image-expanded",image:verifiedImages\[1\]\|\|verifiedImages\[0\]/);
 assert.match(src,/scenes\.push\(\{kind:"gallery",images:verifiedImages/);
 assert.match(src,/scenes\.push\(\{kind:"verse",verse,narration:verse\.english\}/);
});
