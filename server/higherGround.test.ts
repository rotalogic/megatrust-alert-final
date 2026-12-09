import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_SAMPLES, compassLabel, distanceKm, pickHigherGround, samplePoints } from '../shared/higherGround';

const origin = { lat: -8.7, lng: 115.17 };

test('sample points stay within one request and around the user', () => {
  const points = samplePoints(origin);
  assert.ok(points.length <= MAX_SAMPLES);
  for (const p of points) assert.ok(distanceKm(origin, p) <= 3.05);
});

test('ignores ground below the safe height, unknown answers and sea', () => {
  const samples = samplePoints(origin);
  const none = pickHigherGround(origin, samples, samples.map(() => 12), 3);
  assert.deepEqual(none, []);
  assert.deepEqual(pickHigherGround(origin, samples, samples.map(() => null), 3), []);
  assert.deepEqual(pickHigherGround(origin, samples, samples.map(() => 0), null), []);
});

test('requires a clear gain over the user, not just the safe height', () => {
  const samples = samplePoints(origin);
  const heights = samples.map(() => 45);
  assert.deepEqual(pickHigherGround(origin, samples, heights, 41), []);
  assert.ok(pickHigherGround(origin, samples, heights, 30).length > 0);
});

test('returns the nearest points, in different directions', () => {
  const samples = samplePoints(origin);
  const heights = samples.map(() => 80);
  const picks = pickHigherGround(origin, samples, heights, 2);
  assert.equal(picks.length, 3);
  assert.ok(picks[0].jarakKm <= picks[1].jarakKm && picks[1].jarakKm <= picks[2].jarakKm);
  assert.ok(picks[0].jarakKm <= 0.5);
  const arahs = picks.map((p) => p.arah);
  for (let i = 0; i < arahs.length; i++) {
    for (let j = i + 1; j < arahs.length; j++) {
      const gap = Math.abs(arahs[i] - arahs[j]);
      assert.ok(Math.min(gap, 360 - gap) >= 60);
    }
  }
});

test('names the direction of the high ground', () => {
  const samples = samplePoints(origin);
  const east = samples.map((p) => (p.lng > origin.lng + 0.02 && Math.abs(p.lat - origin.lat) < 0.005 ? 90 : 5));
  const [best] = pickHigherGround(origin, samples, east, 5);
  assert.equal(compassLabel(best.arah), 'Timur');
});
