import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countUp,
  enter,
  exit,
  prefersReducedMotion,
  setReducedMotionPreference,
  staggerIn,
} from '../lib/motion';

test('prefersReducedMotion defaults safely on SSR and honors explicit override', () => {
  setReducedMotionPreference(null);
  assert.equal(prefersReducedMotion(), true);
  setReducedMotionPreference(false);
  assert.equal(prefersReducedMotion(), false);
  setReducedMotionPreference(true);
  assert.equal(prefersReducedMotion(), true);
  setReducedMotionPreference(null);
});

test('reduced-motion mode applies end states immediately for enter, exit, countUp, staggerIn', async () => {
  setReducedMotionPreference(true);
  const el = { style: {} as Record<string, string>, textContent: '' } as unknown as HTMLElement;

  const h1 = enter(el, 'dialog');
  await h1.finished;
  assert.equal(el.style.opacity, '1');
  assert.equal(el.style.transform, 'none');

  const h2 = countUp(el, 0, 1250);
  await h2.finished;
  assert.equal(el.textContent, '1,250');

  const h3 = exit(el, 'fade');
  await h3.finished;
  assert.equal(el.style.opacity, '0');

  const h4 = staggerIn([el]);
  await h4.finished;
  assert.equal(el.style.opacity, '1');

  h1.cancel();
  setReducedMotionPreference(null);
});
