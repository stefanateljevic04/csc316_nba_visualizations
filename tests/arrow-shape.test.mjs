import test from 'node:test';
import assert from 'node:assert/strict';
import { pointOnConnection, splitArrow } from '../src/network-geometry.js';

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const near = (actual, expected, message) => assert.ok(distance(actual, expected) < 1e-6, `${message}: ${actual} ≠ ${expected}`);
const routes = [
  { name: 'straight quadratic', route: { start: [0, 0], control: [60, 0], end: [120, 0] } },
  { name: 'curved quadratic', route: { start: [10, 90], control: [85, -35], end: [170, 60] } },
  { name: 'tight cubic', route: { start: [0, 65], controls: [[85, 65], [85, 0]], end: [0, 0] } },
];

// Find the original parameter corresponding to the shaft's new endpoint.
function parameterAt(route, point) {
  let best = 0;
  for (let i = 1; i <= 1000; i++) {
    if (distance(pointOnConnection(route, i / 1000), point) < distance(pointOnConnection(route, best), point)) best = i / 1000;
  }
  let low = Math.max(0, best - .001), high = Math.min(1, best + .001);
  for (let i = 0; i < 60; i++) {
    const a = low + (high - low) / 3, b = high - (high - low) / 3;
    if (distance(pointOnConnection(route, a), point) < distance(pointOnConnection(route, b), point)) high = b;
    else low = a;
  }
  return (low + high) / 2;
}

for (const { name, route } of routes) {
  test(`${name}: shaft ends at the head base and retains the original curve`, () => {
    const original = structuredClone(route);
    const arrow = splitArrow(route, { length: 12, width: 10, strokeWidth: 3 });
    near(arrow.tip, route.end, 'Arrow tip retains portrait attachment');
    near(arrow.shaft.end, arrow.base, 'Shaft stops at arrow base');
    assert.ok(Math.abs(distance(arrow.base, arrow.tip) - 12) < 1e-6);
    assert.ok(distance(arrow.shaft.end, route.end) > 11.99, 'Shaft does not continue underneath the arrowhead to its tip');
    const t = parameterAt(route, arrow.base);
    assert.ok(t > 0 && t < 1);
    for (const u of [0, .2, .5, .8, 1]) {
      near(pointOnConnection(arrow.shaft, u), pointOnConnection(route, t * u), 'Trimmed shaft preserves the Bézier prefix');
    }
    for (const point of [arrow.base, arrow.tip, arrow.left, arrow.right, arrow.shaft.start, arrow.shaft.end]) assert.ok(point.every(Number.isFinite));
    assert.ok(!/NaN|Infinity|undefined/.test(arrow.shaft.path + arrow.headPath));
    assert.deepEqual(route, original, 'Rendering does not modify the source geometry');
  });
}

test('arrow bases cover thick assist shafts with a small overlap at the join', () => {
  for (const strokeWidth of [1, 6, 7.5]) {
    const arrow = splitArrow(routes[2].route, { length: 12, width: 10, strokeWidth });
    assert.ok(distance(arrow.left, arrow.right) >= Math.max(10, strokeWidth + 4) - 1e-8);
    const center = arrow.left.map((value, i) => (value + arrow.right[i]) / 2);
    const axis = arrow.tip.map((value, i) => (value - arrow.base[i]) / distance(arrow.tip, arrow.base));
    const joinOverlap = arrow.base.reduce((sum, value, i) => sum + (value - center[i]) * axis[i], 0);
    assert.ok(joinOverlap > 0 && joinOverlap < 1, 'Triangle overlaps the shaft ending to prevent a seam');
    const halfBase = arrow.left.map((value, i) => value - arrow.right[i]);
    assert.ok(Math.abs(halfBase[0] * axis[0] + halfBase[1] * axis[1]) < 1e-6, 'Triangle base is perpendicular to its direction');
  }
});

test('very short connections keep a visible shaft and a finite proportional arrowhead', () => {
  const route = { start: [0, 0], control: [1, 0], end: [2, 0] };
  const arrow = splitArrow(route, { length: 10, width: 10, strokeWidth: 6 });
  near(arrow.tip, [2, 0], 'Short arrow preserves its tip');
  assert.ok(arrow.base[0] > 0 && arrow.base[0] < 2);
  assert.ok(distance(arrow.base, arrow.tip) <= .9 + 1e-8, 'Head uses at most 45% of the short connection');
  assert.ok(distance(arrow.shaft.start, arrow.shaft.end) > 1, 'A visible shaft remains');
  assert.ok(!/NaN|Infinity|undefined/.test(arrow.shaft.path + arrow.headPath));
});
