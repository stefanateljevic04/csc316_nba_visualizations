import test from 'node:test';
import { createAssistScales } from '../src/network-appearance.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connectionGeometry, playerObstacles, pointOnConnection, splitArrow } from '../src/network-geometry.js';

const assistWidth = createAssistScales(10).width;

const { teams } = JSON.parse(readFileSync(new URL('../data/processed/pass_network.json', import.meta.url)));
const height = 386;
const layouts = Object.values(teams).flatMap(network => [520, 750, 1000].map(width => {
  const radius = 24 + Math.min(6, Math.max(0, width - 750) / 25);
  const players = [...network.nodes].sort((a, b) => b.ast - a.ast || a.name.localeCompare(b.name)).map((player, i, roster) => ({
    ...player,
    label: player.name.split(' ').at(-1),
    x: width / 2 + Math.sin(i * Math.PI * 2 / roster.length) * (width / 2 - 75),
    y: height / 2 - Math.cos(i * Math.PI * 2 / roster.length) * 139,
  }));
  return { players, radius, width, links: network.links };
}));
const inRect = ([x, y], rect, padding = 0) => x > rect.left - padding && x < rect.right + padding && y > rect.top - padding && y < rect.bottom + padding;
let cachedCases;
const cases = () => cachedCases ??= layouts.flatMap(layout => layout.links.map(link => {
  const source = layout.players.find(player => player.id === link.source);
  const target = layout.players.find(player => player.id === link.target);
  const strokeWidth = assistWidth(link.ast);
  const route = connectionGeometry(source, target, { ...layout, height, avoidLabels: true, strokeWidth });
  const arrow = splitArrow(route, { length: 10, width: 10, strokeWidth });
  return { ...layout, source, target, strokeWidth, route, arrow };
}));

test('all highlighted player-overview shafts clear player names at their rendered thickness', () => {
  for (const { source, target, players, radius, width, strokeWidth, arrow } of cases()) {
    for (let i = 0; i <= 120; i++) {
      const point = pointOnConnection(arrow.shaft, i / 120);
      for (const player of players) {
        assert.ok(!inRect(point, playerObstacles(player, radius).label, strokeWidth / 2 + 1),
          `${source.label} → ${target.label} crosses ${player.label}'s name at ${width}px, t=${i / 120}`);
      }
    }
  }
});

test('complete arrowhead triangles stay clear of every player name', () => {
  for (const { source, target, players, radius, width, arrow } of cases()) {
    for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12 - a; b++) {
      const c = 12 - a - b;
      const point = arrow.tip.map((value, i) => (value * a + arrow.left[i] * b + arrow.right[i] * c) / 12);
      for (const player of players) {
        assert.ok(!inRect(point, playerObstacles(player, radius).label, 1),
          `${source.label} → ${target.label} arrowhead overlaps ${player.label}'s name at ${width}px`);
      }
    }
  }
});

test('connections into Bridges, Brunson, and Robinson stay attached while clearing their names', () => {
  const incoming = cases().filter(({ target }) => ['Bridges', 'Brunson', 'Robinson'].includes(target.label));
  for (const name of ['Bridges', 'Brunson', 'Robinson']) assert.ok(incoming.some(({ target }) => target.label === name));
  for (const { source, target, radius, width, arrow } of incoming) {
    assert.ok(Math.hypot(arrow.tip[0] - target.x, arrow.tip[1] - target.y) <= radius + 8,
      `${source.label} → ${target.label} arrow tip detaches from the portrait at ${width}px`);
    assert.ok(!inRect(arrow.tip, playerObstacles(target, radius).label, 3),
      `${source.label} → ${target.label} arrow tip is hidden by its recipient's name at ${width}px`);
  }
});
