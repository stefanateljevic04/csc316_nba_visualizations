import test from 'node:test';
import { createAssistScales } from '../src/network-appearance.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connectionGeometry, playerObstacles, pointOnConnection, splitArrow } from '../src/network-geometry.js';

const assistWidth = createAssistScales(10).width;

const network = JSON.parse(readFileSync(new URL('../data/processed/pass_network.json', import.meta.url))).teams.NYK;
const layouts = [520, 750, 1000].map(width => {
  const radius = 24 + Math.min(6, Math.max(0, width - 750) / 25);
  const players = [...network.nodes].sort((a, b) => b.ast - a.ast || a.name.localeCompare(b.name)).map((player, i, roster) => ({
    ...player,
    label: player.name.split(' ').at(-1),
    labelAbove: player.name === 'Jalen Brunson',
    x: width / 2 + Math.sin(i * Math.PI * 2 / roster.length) * (width / 2 - 75),
    y: 193 - Math.cos(i * Math.PI * 2 / roster.length) * 139,
  }));
  const source = players.find(player => player.labelAbove);
  return { width, radius, players, source };
});

const cases = layouts.flatMap(layout => network.links.filter(link => link.source === layout.source.id).map(link => {
  const target = layout.players.find(player => player.id === link.target);
  const strokeWidth = assistWidth(link.ast);
  const route = connectionGeometry(layout.source, target, { ...layout, height: 386, fan: true, avoidLabels: true, strokeWidth });
  return { ...layout, target, strokeWidth, route, context: `Brunson → ${target.label} at ${layout.width}px` };
}));
const inRect = ([x, y], box, padding) => x > box.left - padding && x < box.right + padding && y > box.top - padding && y < box.bottom + padding;

test('Brunson’s nine assisted connections form a downward fan at every responsive size', () => {
  assert.equal(cases.length, 27);
  for (const { source, target, radius, route, context } of cases) {
    assert.ok(!/NaN|Infinity|undefined/.test(route.path), context);
    assert.ok(route.controls?.length === 2, context);
    let previous = route.start;
    for (let i = 0; i <= 120; i++) {
      const point = pointOnConnection(route, i / 120);
      assert.ok(point.every(Number.isFinite), context);
      assert.ok(point[1] >= source.y - 1e-6, `No loop above Brunson: ${context}`);
      assert.ok(point[1] >= previous[1] - .5, `No upward reversal: ${context}`);
      previous = point;
    }
    const departure = route.controls[0].map((value, i) => value - route.start[i]);
    assert.ok(departure[1] >= -1e-6, `Arrow initially flows downward: ${context}`);
    assert.ok(departure[0] * (target.x - source.x) + departure[1] * (target.y - source.y) > 0, `Arrow initially points toward its teammate: ${context}`);
    assert.ok(Math.abs(Math.hypot(route.end[0] - target.x, route.end[1] - target.y) - (radius + 6)) < 1e-6, `Arrow stays attached to recipient: ${context}`);
  }
});

test('the coordinated fan keeps its full shafts and arrowheads clear of player names', () => {
  for (const { players, radius, strokeWidth, route, context } of cases) {
    const arrow = splitArrow(route, { length: 10, width: 10, strokeWidth });
    for (const player of players) {
      const box = playerObstacles(player, radius).label;
      for (let i = 0; i <= 120; i++) {
        const point = pointOnConnection(arrow.shaft, i / 120);
        assert.ok(!inRect(point, box, strokeWidth / 2 + 1 - 1e-6), `Shaft clears ${player.label}: ${context}`);
      }
      for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8 - a; b++) {
        const u = a / 8, v = b / 8;
        const point = arrow.tip.map((value, i) => value * (1 - u - v) + arrow.left[i] * u + arrow.right[i] * v);
        assert.ok(!inRect(point, box, 1), `Head clears ${player.label}: ${context}`);
      }
    }
  }
});

test('Brunson’s moved name is above his portrait without leaving the plot', () => {
  for (const { source, radius } of layouts) {
    const box = playerObstacles(source, radius).label;
    assert.ok(box.top >= 0);
    assert.ok(box.bottom < source.y - radius);
  }
});
