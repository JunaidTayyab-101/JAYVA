import test from 'node:test';
import assert from 'node:assert/strict';
import { observeAuthSession } from '../src/lib/auth-observer.js';

test('auth observer defers client calls and ignores work superseded by sign-out', async () => {
  let callback;
  let unsubscribed = false;
  let resolveStarted;
  let resolveFinished;
  let resume;
  const started = new Promise(resolve => { resolveStarted = resolve; });
  const finished = new Promise(resolve => { resolveFinished = resolve; });
  const hold = new Promise(resolve => { resume = resolve; });
  const auth = { onAuthStateChange(fn) {
    callback = fn;
    return { data: { subscription: { unsubscribe() { unsubscribed = true; } } } };
  } };
  const seen = [];
  const stop = observeAuthSession(auth, async (session, event, isCurrent) => {
    if (session) {
      resolveStarted();
      await hold;
    }
    if (isCurrent()) seen.push(event);
    if (!session) resolveFinished();
  }, error => { throw error; });
  callback('SIGNED_IN', { user: { id: 'old' } });
  assert.deepEqual(seen, []);
  await started;
  callback('SIGNED_OUT', null);
  resume();
  await finished;
  stop();
  assert.deepEqual(seen, ['SIGNED_OUT']);
  assert.equal(unsubscribed, true);
});
