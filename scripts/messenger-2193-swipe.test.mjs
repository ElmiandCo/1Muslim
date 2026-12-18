import test from 'node:test';
import assert from 'node:assert/strict';
import {swipeAxis, swipeOffset, clampSwipe, settleSwipe, SWIPE_REVEAL} from '../app/lib/messenger-swipe.ts';
test('tap and diagonal motion do not steal vertical scroll', () => {
  assert.equal(swipeAxis(4, 5), 'pending');
  assert.equal(swipeAxis(14, 13), 'pending');
  assert.equal(swipeAxis(13, 40), 'vertical');
  assert.equal(swipeAxis(-45, 12), 'horizontal');
  assert.equal(swipeAxis(45, 12), 'horizontal');
});
test('right and left gestures reveal opposing rails without full-swipe actions', () => {
  assert.equal(settleSwipe(null, 42), 'start');
  assert.equal(settleSwipe(null, -42), 'end');
  assert.equal(settleSwipe(null, 41), null);
  assert.equal(clampSwipe(1000), SWIPE_REVEAL);
  assert.equal(clampSwipe(-1000), -SWIPE_REVEAL);
});
test('an open rail closes on an opposing swipe; a short drag preserves it', () => {
  assert.equal(settleSwipe('start', -60), null);
  assert.equal(settleSwipe('end', 60), null);
  assert.equal(settleSwipe('end', 15), 'end');
  assert.equal(swipeOffset(null), 0);
  assert.equal(swipeOffset('start'), SWIPE_REVEAL);
  assert.equal(swipeOffset('end'), -SWIPE_REVEAL);
});
