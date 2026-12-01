import test from 'node:test';
import assert from 'node:assert/strict';
import { narrowReadingScene } from '../src/scroll-scene.js';

// A 390 × 844 viewport with a measured chart bottom of 455px leaves this
// reading window; these copy bounds include the Game 4 and Game 5 paragraphs.
const bounds = [
  { copyTop: -216, paragraphTop: -149, paragraphBottom: -91 },
  { copyTop: 126, paragraphTop: 193, paragraphBottom: 279 },
  { copyTop: 484, paragraphTop: 551, paragraphBottom: 666 },
  { copyTop: 885, paragraphTop: 924, paragraphBottom: 1011 },
];
const shifted = offset => bounds.map(step => Object.fromEntries(Object.entries(step).map(([key, value]) => [key, value - offset])));

test('Game 4 stays active while its explanation is visible below the pinned chart', () => {
  for (let scroll = 0; scroll < 199; scroll += 4) assert.equal(narrowReadingScene(shifted(scroll), 467, 828).active, 2);
});

test('Game 5 becomes active when its paragraph enters the reading area after Game 4', () => {
  for (let scroll = 200; scroll <= 500; scroll += 4) assert.equal(narrowReadingScene(shifted(scroll), 467, 828).active, 3);
});

test('the same Game 4–5 positions select identical scenes in both scroll directions', () => {
  const positions = Array.from({ length: 126 }, (_, i) => i * 4);
  const downward = positions.map(offset => narrowReadingScene(shifted(offset), 467, 828).active);
  const upward = [...positions].reverse().map(offset => narrowReadingScene(shifted(offset), 467, 828).active).reverse();
  assert.deepEqual(upward, downward);
  assert.ok(downward.includes(2) && downward.includes(3));
});

test('scene selection follows the measured chart bottom rather than a fixed viewport fraction', () => {
  const steps = [{ copyTop: 160, paragraphTop: 210, paragraphBottom: 310 }, { copyTop: 340, paragraphTop: 400, paragraphBottom: 510 }];
  assert.equal(narrowReadingScene(steps, 180, 700).active, 0);
  assert.equal(narrowReadingScene(steps, 330, 700).active, 1);
});
