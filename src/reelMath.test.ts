import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  lin,
  mix,
  easeOut,
  easeIn,
  easeIO,
  reelToFilm,
  visibleFrame,
  planFit,
} from './reelMath';

test('easing helpers stay bounded and monotonic', () => {
  assert.equal(clamp(-2), 0);
  assert.equal(clamp(0.4), 0.4);
  assert.equal(clamp(5), 1);
  assert.equal(lin(1, 2, 4), 0);
  assert.equal(lin(3, 2, 4), 0.5);
  assert.equal(lin(5, 2, 4), 1);
  assert.equal(mix(10, 20, 0.25), 12.5);
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.ok(easeOut(0.5) > 0.5);
  assert.equal(easeIn(0), 0);
  assert.equal(easeIn(1), 1);
  assert.ok(easeIn(0.5) < 0.5);
  assert.equal(easeIO(0), 0);
  assert.equal(easeIO(0.5), 0.5);
  assert.equal(easeIO(1), 1);
});

test('reelToFilm maps all keyframes accurately and clamps bounds', () => {
  assert.equal(reelToFilm(-1), 0);
  assert.equal(reelToFilm(0), 0);
  assert.equal(reelToFilm(4.3), 3.62);
  assert.equal(reelToFilm(6.0), 3.95);
  assert.equal(reelToFilm(7.0), 4.3);
  assert.equal(reelToFilm(7.6), 4.45);
  assert.equal(reelToFilm(8.6), 5.96);
  assert.equal(reelToFilm(9.8), 6.12);
  assert.equal(reelToFilm(12), 6.12);
  const mid = reelToFilm(2.15);
  assert.ok(Math.abs(mid - 1.81) < 1e-6);
});

test('visibleFrame and planFit keep cards on screen at 1440x900, 768x1024, and 390x844', () => {
  for (const [w, h] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ]) {
    const vf = visibleFrame(w, h);
    const zoneX = vf.fx(170, 330);
    assert.ok(zoneX >= vf.VX0 + 24 - 1e-6);
    assert.ok(zoneX + 330 <= vf.VX0 + vf.VW - 24 + 1e-6);

    const pf = planFit(w, h);
    assert.ok(pf.left >= vf.VX0 + 20 - 1e-6);
    assert.ok(pf.right <= vf.VX0 + vf.VW - 20 + 1e-6);
    assert.ok(pf.pfit > 0 && pf.pfit <= 1);
  }
  assert.equal(visibleFrame(1440, 900).narrow, false);
  assert.equal(visibleFrame(768, 1024).narrow, true);
  assert.equal(visibleFrame(390, 844).tight, true);
});
