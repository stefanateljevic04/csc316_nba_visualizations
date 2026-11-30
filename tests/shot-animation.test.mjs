import test from 'node:test';
import assert from 'node:assert/strict';
import { shotAnimation } from '../src/shot-animation.js';

test('recorded action types distinguish quick dunks, layups and jump shots', () => {
  const dunk = shotAnimation({ shotType: 'Alley Oop Dunk Shot', distance: 1, made: true });
  const layup = shotAnimation({ shotType: 'Driving Finger Roll Layup Shot', distance: 3, made: true });
  const jumper = shotAnimation({ shotType: 'Turnaround Fadeaway Jump Shot', distance: 16, made: true });
  assert.deepEqual([dunk.category, layup.category, jumper.category], ['dunk', 'layup', 'jump shot']);
  assert.ok(dunk.durationMs < layup.durationMs && layup.durationMs < jumper.durationMs);
  assert.equal(shotAnimation({ shotType: 'Finger Roll Shot' }).category, 'layup');
  assert.equal(shotAnimation({ shotType: 'Tip Dunk Shot' }).category, 'dunk');
});

test('distance creates a visible spatial difference without collapsing near-rim shots', () => {
  const close = shotAnimation({ shotType: 'Jump Shot', distance: 0, made: true });
  const far = shotAnimation({ shotType: 'Jump Shot', distance: 24, made: true });
  assert.ok(far.startX < close.startX);
  assert.ok(close.hoopX - close.startX >= 80);
  assert.ok(Math.hypot(close.endX - close.startX, close.endY - close.startY) >= 75);
  assert.ok(shotAnimation({ shotType: 'Dunk Shot', distance: 0 }).startY < close.hoopY);
});

test('made shots pass through the rim and drop; misses never invent a rebound', () => {
  const made = shotAnimation({ shotType: 'Pullup Jump Shot', distance: 15, made: true });
  const missed = shotAnimation({ shotType: 'Pullup Jump Shot', distance: 15, made: false });
  assert.match(made.path, /380,110 L380,142$/);
  assert.equal(made.endX, made.hoopX);
  assert.ok(made.endY > made.hoopY);
  assert.ok(made.arrivalMs > 0 && made.arrivalMs < made.durationMs);
  assert.equal(missed.path.match(/[MLCQ]/g).length, 2);
  assert.ok(missed.endX < missed.hoopX && missed.endY < missed.hoopY);
  assert.equal(missed.arrivalMs, missed.durationMs);
});

test('all illustration geometry remains inside the inset for missing and extreme distances', () => {
  const distances = [undefined, null, NaN, Infinity, -3, 0, 1, 12, 24, 999];
  for (const shotType of [undefined, 'Jump Shot', 'Driving Layup Shot', 'Running Dunk Shot']) {
    for (const distance of distances) {
      for (const made of [false, true]) {
        const animation = shotAnimation({ shotType, distance, made });
        const coordinates = animation.path.match(/-?\d+(?:\.\d+)?/g).map(Number);
        assert.ok(coordinates.every(Number.isFinite));
        for (let index = 0; index < coordinates.length; index += 2) {
          assert.ok(coordinates[index] >= 0 && coordinates[index] <= 480, `x: ${coordinates[index]}`);
          assert.ok(coordinates[index + 1] >= 0 && coordinates[index + 1] <= 210, `y: ${coordinates[index + 1]}`);
        }
        assert.ok(Number.isFinite(animation.arrivalMs));
      }
    }
  }
});
