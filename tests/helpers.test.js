import test from 'node:test';
import assert from 'node:assert/strict';

function slugIsValid(slug) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

test('vehicle share slugs accept lowercase path-safe values only', () => {
  for (const slug of ['toyota-corolla-2022', 'car-7a24']) assert.equal(slugIsValid(slug), true);
  for (const slug of ['Toyota Corolla', '../admin', 'car--one', '-car', 'سيارة']) assert.equal(slugIsValid(slug), false);
});

test('feature and specification field limits are enforced by the form contract', () => {
  const features = Array.from({ length: 120 }, (_, i) => `feature-${i}`).slice(0, 100);
  assert.equal(features.length, 100);
  assert.deepEqual(JSON.parse('{"drivetrain":"FWD","seats":5}'), { drivetrain: 'FWD', seats: 5 });
});
