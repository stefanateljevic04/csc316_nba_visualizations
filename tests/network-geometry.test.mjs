import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connectionGeometry, playerObstacles } from '../src/network-geometry.js';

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

test('every isolated directed pair has finite geometry and readable count placement across responsive layouts', () => {
  for (const layout of layouts) {
    for (const source of layout.players) for (const target of layout.players) {
      if (source.id === target.id) continue;
      const context = `${source.label} → ${target.label} at ${layout.width}px`;
      const geometry = connectionGeometry(source, target, { ...layout, height, isolated: true });
      for (const point of [geometry.start, geometry.end, geometry.control, geometry.label]) {
        assert.equal(point.length, 2, context);
        assert.ok(point.every(Number.isFinite), context);
      }
      assert.ok(geometry.path.startsWith('M'), context);
      assert.ok(!/NaN|Infinity|undefined/.test(geometry.path), context);
      const [labelX, labelY] = geometry.label;
      assert.ok(labelX >= 12 && labelX <= layout.width - 12 && labelY >= 12 && labelY <= height - 12, `Count stays in plot: ${context}`);
      for (const player of layout.players) {
        const obstacle = playerObstacles(player, layout.radius);
        assert.ok(Math.hypot(labelX - obstacle.circle.x, labelY - obstacle.circle.y) >= obstacle.circle.r + 12, `Count clears ${player.label}'s portrait: ${context}`);
        assert.ok(!inRect(geometry.label, obstacle.label, 12), `Count clears ${player.label}'s name: ${context}`);
      }
      for (const [point, player] of [[geometry.start, source], [geometry.end, target]]) {
        const obstacle = playerObstacles(player, layout.radius);
        assert.ok(Math.hypot(point[0] - player.x, point[1] - player.y) >= layout.radius + 5 - 1e-8, `Endpoint clears portrait: ${context}`);
        assert.ok(!inRect(point, obstacle.label, 2), `Endpoint clears name: ${context}`);
      }
      const projection = (geometry.end[0] - geometry.start[0]) * (target.x - source.x) + (geometry.end[1] - geometry.start[1]) * (target.y - source.y);
      assert.ok(projection > 0, `Trimming preserves direction for adjacent portraits: ${context}`);
    }
  }
});

test('the reported adjacent and intervening-portrait cases route visibly through open space', () => {
  for (const layout of layouts.filter(({ players }) => players.some(player => player.label === 'Bridges'))) {
    const bridges = layout.players.find(player => player.label === 'Bridges');
    for (const surname of ['Towns', 'Brunson']) {
      const target = layout.players.find(player => player.label === surname);
      const geometry = connectionGeometry(bridges, target, { ...layout, height, isolated: true });
      const context = `Bridges → ${surname} at ${layout.width}px`;
      assert.ok(Math.hypot(geometry.start[0] - geometry.control[0], geometry.start[1] - geometry.control[1]) >= 17, `Source curve remains visible: ${context}`);
      assert.ok(Math.hypot(geometry.end[0] - geometry.control[0], geometry.end[1] - geometry.control[1]) >= 17, `Target curve accommodates the enlarged arrowhead: ${context}`);
    }
  }
});

test('isolated tracked connections clear unrelated portraits and names along the curve', () => {
  for (const layout of layouts) {
    for (const link of layout.links) {
      const source = layout.players.find(player => player.id === link.source);
      const target = layout.players.find(player => player.id === link.target);
      const geometry = connectionGeometry(source, target, { ...layout, height, isolated: true });
      for (let sample = 1; sample < 40; sample++) {
        const t = sample / 40;
        const point = geometry.start.map((value, i) => (1 - t) ** 2 * value + 2 * (1 - t) * t * geometry.control[i] + t ** 2 * geometry.end[i]);
        for (const player of layout.players) {
          if (player === source || player === target) continue;
          const obstacle = playerObstacles(player, layout.radius);
          const context = `${source.label} → ${target.label} clears ${player.label} at ${layout.width}px, t=${t}`;
          assert.ok(Math.hypot(point[0] - player.x, point[1] - player.y) >= layout.radius + 3, context);
          assert.ok(!inRect(point, obstacle.label, 3), context);
        }
      }
    }
  }
});

test('story and player overview connections retain finite forward paths after endpoint clipping', () => {
  for (const layout of layouts) for (const link of layout.links) {
    const source = layout.players.find(player => player.id === link.source);
    const target = layout.players.find(player => player.id === link.target);
    const geometry = connectionGeometry(source, target, { ...layout, height });
    const context = `${source.label} → ${target.label} at ${layout.width}px`;
    assert.ok(!/NaN|Infinity|undefined/.test(geometry.path), context);
    assert.ok([...geometry.start, ...geometry.end, ...geometry.control].every(Number.isFinite), context);
    const projection = (geometry.end[0] - geometry.start[0]) * (target.x - source.x) + (geometry.end[1] - geometry.start[1]) * (target.y - source.y);
    assert.ok(projection > 0, `Clipped overview link preserves direction: ${context}`);
    for (const [point, player] of [[geometry.start, source], [geometry.end, target]]) {
      const obstacle = playerObstacles(player, layout.radius);
      assert.ok(Math.hypot(point[0] - player.x, point[1] - player.y) >= layout.radius + 5 - 1e-8, `Endpoint clears portrait: ${context}`);
      assert.ok(!inRect(point, obstacle.label, 2), `Endpoint clears name: ${context}`);
    }
  }
});
