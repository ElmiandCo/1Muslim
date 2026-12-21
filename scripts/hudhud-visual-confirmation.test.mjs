import test from 'node:test';
import assert from 'node:assert/strict';
import {hudHudVisualConfirmationProposal,hudHudVisualConfirmationFollowup,hudHudTwoWordCaption}
  from '../app/lib/hudhud-visual-confirmation.ts';

test('conversational visual requests ask for confirmation, not automatic execution',()=>{
  for(const spoken of [
    'Can we see images of a dog?',
    'All right, I see images of a dog',
    'We would like to see pictures of a dog.'
  ]){
    const pending=hudHudVisualConfirmationProposal(spoken);
    assert.equal(pending?.query,'images of a dog',spoken);
    assert.match(pending.prompt,/Would you like me to show them\?/);
  }
  assert.equal(hudHudVisualConfirmationProposal('Show me pictures of dogs'),null);
  assert.equal(hudHudVisualConfirmationProposal('Could you show me photos of a dog?'),null);
  assert.equal(hudHudVisualConfirmationProposal('Are you listening?'),null);
  assert.equal(hudHudVisualConfirmationProposal('I see a dog running'),null);
});

test('a follow-up yes submits only the pending image query',()=>{
  const pending=hudHudVisualConfirmationProposal('Can we see images of dogs?');
  assert.ok(pending);
  for(const yes of ['yes','Yeah!','Yes please','Go ahead','Show them','Okay now']) {
    assert.deepEqual(hudHudVisualConfirmationFollowup(pending,yes),
      {kind:'submit',query:'images of dogs'},yes);
  }
  assert.deepEqual(hudHudVisualConfirmationFollowup(null,'yes'),{kind:'new-turn'});
});

test('declining, interruption and changing topics never send stale images',()=>{
  const pending=hudHudVisualConfirmationProposal('Can we see images of cats?');
  assert.ok(pending);
  for(const no of ['No','Not yet','Never mind','Cancel'])
    assert.deepEqual(hudHudVisualConfirmationFollowup(pending,no),{kind:'cancel'},no);
  for(const hold of ['Wait','One second',''])
    assert.deepEqual(hudHudVisualConfirmationFollowup(pending,hold),{kind:'await'},hold);
  for(const changed of ['Actually, show me New York', 'Yes, but I want pandas instead', 'Tell me about cats'])
    assert.deepEqual(hudHudVisualConfirmationFollowup(pending,changed),{kind:'new-turn'},changed);
});

test('sensitive or overly broad subjects never create search proposals',()=>{
  for(const raw of [
    'Can we see images of my password?',
    'Can we see photos of my home address?',
    'Could we see images of my API key?',
    'Can we see images of it?',
    'Can we see images of dogs and',
    'Can we see images of '+ 'A'.repeat(90)
  ])assert.equal(hudHudVisualConfirmationProposal(raw),null,raw);
});

test('speech-boundary captions use one or two words, never leak the whole sentence',()=>{
 const text='Yes I can show pictures of a dog';
 assert.equal(hudHudTwoWordCaption(text,-1),'');
 assert.equal(hudHudTwoWordCaption(text,0),'Yes I');
 assert.equal(hudHudTwoWordCaption(text,7),'can show');
 assert.equal(hudHudTwoWordCaption(text,19),'pictures of');
 assert.equal(hudHudTwoWordCaption(text,999,false),'a dog');
 assert.equal(hudHudTwoWordCaption(text,-1,true),'a dog');
 assert.equal(hudHudTwoWordCaption('',999),'');
 assert.equal(hudHudTwoWordCaption(text,NaN),'');
});

test('a mid-speech change of subject never confirms the stale cat or mixed cat-plus-Egypt request',()=>{
 const direct=[
   'OK can we see photos of a cat Actually I wanna see Egypt',
   'Could you show me images of a cat No wait show me pictures of Egypt',
 ];
 for(const raw of direct){
  // An explicit corrected image command goes to the existing search route.
  assert.equal(hudHudVisualConfirmationProposal(raw),null,raw);
 }
 // A newly corrected *question* should ask about Egypt, not the old cat.
 const newQuestion=hudHudVisualConfirmationProposal('Can we see photos of a cat. Actually can we see photos of Egypt?');
 assert.equal(newQuestion?.query,'images of Egypt');
 assert.ok(!/cat/i.test(newQuestion?.prompt||''));
 const original=hudHudVisualConfirmationProposal('Can we see photos of a cat?');
 assert.ok(original);
 assert.deepEqual(hudHudVisualConfirmationFollowup(original,'Actually I wanna see Egypt'),{kind:'new-turn'});
});
