import test from 'node:test';
import { createAssistScales } from '../src/network-appearance.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connectionGeometry, playerObstacles, pointOnConnection } from '../src/network-geometry.js';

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
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pairs = layout => layout.links.map(link => [layout.players.find(player => player.id === link.source), layout.players.find(player => player.id === link.target)]);
const assistWidth = createAssistScales(10).width;
const routeFor = (layout, source, target, isolated = true) => {
  const link = layout.links.find(link => link.source === source.id && link.target === target.id);
  return connectionGeometry(source, target, { ...layout, height, isolated, strokeWidth: assistWidth(link.ast) + (isolated ? 1.5 : 0) });
};

test('isolated arrows stay attached to their portraits and point at the receiving player', () => {
  for (const layout of layouts) for (const [source, target] of pairs(layout)) {
    const route = routeFor(layout, source, target);
    const context = `${source.label} → ${target.label} at ${layout.width}px`;
    assert.ok(!/NaN|Infinity|undefined/.test(route.path), context);
    for (const point of [route.start, route.end, ...route.controls, route.label]) assert.ok(point.every(Number.isFinite), context);
    for (const [point, player] of [[route.start, source], [route.end, target]]) {
      assert.ok(Math.abs(distance(point, [player.x, player.y]) - (layout.radius + 6)) < 1e-6, `Arrow remains close to portrait: ${context}`);
      assert.ok(!inRect(point, playerObstacles(player, layout.radius).label, 3), `Port clears name: ${context}`);
    }
    const tangent = route.end.map((value, i) => value - route.controls[1][i]);
    const towardTarget = [target.x - route.end[0], target.y - route.end[1]];
    const cosine = (tangent[0] * towardTarget[0] + tangent[1] * towardTarget[1]) / (Math.hypot(...tangent) * Math.hypot(...towardTarget));
    assert.ok(cosine > .99, `Arrowhead aims toward its portrait: ${context}`);
  }
});

test('isolated counts clear the curve as well as every portrait and name', () => {
  for (const layout of layouts) for (const [source, target] of pairs(layout)) {
    const route = routeFor(layout, source, target);
    const context = `${source.label} → ${target.label} at ${layout.width}px`;
    const [x, y] = route.label;
    assert.ok(x >= 12 && x <= layout.width - 12 && y >= 12 && y <= height - 12, `Count stays in plot: ${context}`);
    for (const player of layout.players) {
      const obstacle = playerObstacles(player, layout.radius);
      assert.ok(distance(route.label, [player.x, player.y]) >= layout.radius + 12, `Count clears ${player.label}'s portrait: ${context}`);
      assert.ok(!inRect(route.label, obstacle.label, 12), `Count clears ${player.label}'s name: ${context}`);
    }
    const curveDistance = Math.min(...Array.from({ length: 101 }, (_, i) => distance(route.label, pointOnConnection(route, i / 100))));
    assert.ok(curveDistance >= 14 - 1e-6, `Count does not cover the line: ${context}`);
  }
});

test('tracked isolated curves avoid portraits and names throughout the route', () => {
  for (const layout of layouts) for (const [source, target] of pairs(layout)) {
    const route = routeFor(layout, source, target);
    for (let sample = 1; sample < 80; sample++) {
      const point = pointOnConnection(route, sample / 80);
      for (const player of layout.players) {
        const context = `${source.label} → ${target.label} clears ${player.label} at ${layout.width}px, t=${sample / 80}`;
        assert.ok(distance(point, [player.x, player.y]) >= layout.radius + 2, context);
        assert.ok(!inRect(point, playerObstacles(player, layout.radius).label, 2), context);
      }
    }
  }
});

test('reported adjacent and intervening-player cases use attached, non-self-intersecting curves', () => {
  for (const layout of layouts.filter(({ players }) => players.some(player => player.label === 'Bridges'))) {
    for (const [from, to] of [['Towns', 'Hart'], ['Towns', 'Bridges'], ['Bridges', 'Towns'], ['Bridges', 'Brunson']]) {
      const source = layout.players.find(player => player.label === from);
      const target = layout.players.find(player => player.label === to);
      const route = routeFor(layout, source, target);
      const points = Array.from({ length: 81 }, (_, i) => pointOnConnection(route, i / 80));
      const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      for (let a = 0; a < points.length - 1; a++) for (let b = a + 2; b < points.length - 1; b++) {
        const intersects = cross(points[a], points[a + 1], points[b]) * cross(points[a], points[a + 1], points[b + 1]) < 0 && cross(points[b], points[b + 1], points[a]) * cross(points[b], points[b + 1], points[a + 1]) < 0;
        assert.ok(!intersects, `${from} → ${to} has no loop at ${layout.width}px`);
      }
    }
  }
});

test('overview routes retain shallow finite forward curves close to the portraits', () => {
  for (const layout of layouts) for (const [source, target] of pairs(layout)) {
    const route = routeFor(layout, source, target, false);
    const context = `${source.label} → ${target.label} at ${layout.width}px`;
    assert.ok(!/NaN|Infinity|undefined/.test(route.path), context);
    assert.ok(route.control.every(Number.isFinite), context);
    assert.ok(Math.abs(distance(route.start, [source.x, source.y]) - (layout.radius + 4)) < 1e-6, context);
    assert.ok(Math.abs(distance(route.end, [target.x, target.y]) - (layout.radius + 6)) < 1e-6, context);
    const projection = (route.end[0] - route.start[0]) * (target.x - source.x) + (route.end[1] - route.start[1]) * (target.y - source.y);
    assert.ok(projection > 0, context);
  }
});
