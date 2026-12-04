import test from 'node:test';
import assert from 'node:assert/strict';
import {planHudHudConversationalIntent as plan} from '../app/lib/hudhud-conversational-intent.mjs';

const mayans={activeSubject:'the Mayans',subjectVerified:true};

test('implicit pronoun-led information request becomes an actual topical presentation',()=>{
 const p=plan({utterance:"Hey, wow, what's the deal with them?",...mayans});
 assert.equal(p.mode,'presentation');
 assert.equal(p.visual,'storyboard');
 assert.match(p.query,/what's the deal with the Mayans/i);
 assert.doesNotMatch(p.query,/\bthem\b/i);
});
test('information intent works without exact words explain, photo, or presentation',()=>{
 for(const utterance of ["How did they live?","What about their culture?","I'm curious about their history.","What happened to them?"]){
  const p=plan({utterance,...mayans});
  assert.equal(p.mode,'presentation',utterance);
  assert.match(p.query,/the Mayans/i,utterance);
  if(utterance.includes('their culture'))assert.match(p.query,/the Mayans' culture/i);
 }
});
test('lightweight conversation can leave presentation idle yet allow relevant ambient visuals',()=>{
 for(const utterance of ['Wow, they were fascinating.','I love their architecture.']){
  const p=plan({utterance,...mayans});
  assert.equal(p.mode,'conversation');
  assert.equal(p.visual,'ambient');
 }
});
test('social acknowledgements do not force a new presentation or search',()=>{
 for(const utterance of ['Cool!',"That's interesting",'Thank you','Can you hear me?','Are you listening?']){
  const p=plan({utterance,...mayans});
  assert.equal(p.mode,'conversation',utterance);
  assert.equal(p.visual,'none',utterance);
  assert.equal(p.query,null,utterance);
 }
});
test('unresolved they/them does not silently guess people from prior photos',()=>{
 const p=plan({utterance:"What's the deal with them?"});
 assert.equal(p.mode,'clarify');
 assert.equal(p.query,null);
 assert.equal(p.visual,'none');
});
test('unverified slideshow caption is not a conversational referent',()=>{
 const p=plan({utterance:"What's their history?",activeSubject:'the Mayans',subjectVerified:false});
 assert.equal(p.mode,'clarify');
});
test('photo request is presentation intent but this pure helper never fetches an image',()=>{
 const p=plan({utterance:'Can you show me pictures of them?',...mayans});
 assert.equal(p.mode,'presentation');
 assert.equal(p.visual,'storyboard');
 assert.match(p.query,/pictures of the Mayans/i);
});
test('an explicit named query is valid with no prior topic',()=>{
 const p=plan({utterance:'Wow, what is going on with the Mayans?'});
 assert.equal(p.mode,'presentation');
 assert.match(p.query,/Mayans/);
});
test('private and personally identifying speech cannot trigger public photo/search plans',()=>{
 for(const utterance of ['Show photos of my home address','Tell me about my bank account']){
  const p=plan({utterance,...mayans});
  assert.equal(p.mode,'conversation');
  assert.equal(p.visual,'none');
 }
 const p=plan({utterance:'What happened to them?',...mayans,privateContext:true});
 assert.equal(p.mode,'conversation');
 assert.equal(p.visual,'none');
});
test('media control interruption does not start a second slideshow',()=>{
 for(const utterance of ["Okay that's enough",'Stop right there','Continue','Next slide']){
  const p=plan({utterance,...mayans});
  assert.equal(p.mode,'control');
  assert.equal(p.visual,'none');
 }
});
test('does not invent a topic from private/unsafe active subject metadata',()=>{
 const p=plan({utterance:'What is their history?',activeSubject:'my bank account',subjectVerified:true});
 assert.equal(p.mode,'clarify');
 assert.equal(p.query,null);
});

test('ordinary I see remarks do not accidentally trigger formal presentation',()=>{
 const p=plan({utterance:'I see them in the slideshow.',...mayans});
 assert.equal(p.mode,'conversation');
 assert.equal(p.visual,'ambient');
});

import {hudHudSmartSpeechPlan} from '../app/lib/hudhud-smart-speech.mjs';

test('both live voice finalizers use the connected shared intent planner',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
 assert.match(source('app/search/SearchMemberHome.tsx'),/hudHudSmartSpeechPlan\(raw\)/);
 assert.match(source('app/lib/use-hudhud-guest-voice-caption.ts'),/hudHudSmartSpeechPlan\(/);
});
test('implicit historical curiosity routes through existing public answer lane',()=>{
 const p=hudHudSmartSpeechPlan("Hey wow, what's the deal with the Mayans");
 assert.equal(p.kind,'search');
 assert.equal(p.autoSubmit,true);
 assert.match(p.topic,/Mayans/i);
});
test('known current topic resolves them without requiring show or explain',()=>{
 const p=hudHudSmartSpeechPlan("Hey wow, what's the deal with them?",mayans);
 assert.equal(p.kind,'search');
 assert.equal(p.autoSubmit,true);
 assert.match(p.context,/the Mayans/);
 assert.doesNotMatch(p.context,/\bthem\b/i);
});
test('unknown them is handled as chat, not a speculative image lookup',()=>{
 const p=hudHudSmartSpeechPlan("Hey wow, what's the deal with them?");
 assert.equal(p.kind,'chat');
 assert.equal(p.topic,'');
 assert.equal(p.context,"Hey wow, what's the deal with them?");
});
test('natural image request resolves verified public pronoun, never a private asset',()=>{
 const p=hudHudSmartSpeechPlan('Can you show me photos of them?',mayans);
 assert.equal(p.kind,'search');
 assert.equal(p.autoSubmit,true);
 assert.match(p.context,/photos of the Mayans/i);
 assert.equal(hudHudSmartSpeechPlan('Show me photos of my home address',mayans).autoSubmit,false);
});
test('existing speech pauses and social reactions are not forced into paid presentation',()=>{
 for(const raw of ['I was reading about the Mayans, but',"That's cool.",'Hmm']){
  const p=hudHudSmartSpeechPlan(raw,mayans);
  assert.equal(p.autoSubmit,false,raw);
 }
});

test('a self-contained public Egypt question stays an information query despite them',()=>{
 const raw='Did ancient Egyptians actually worship cats or just respect them?';
 const p=hudHudSmartSpeechPlan(raw);
 assert.equal(p.kind,'search');
 assert.equal(p.autoSubmit,true);
 assert.match(p.context,/ancient Egyptians/);
});
