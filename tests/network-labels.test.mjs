import test from 'node:test';
import { createAssistScales } from '../src/network-appearance.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connectionGeometry, playerObstacles, pointOnConnection, splitArrow } from '../src/network-geometry.js';
import { topConnections } from '../src/network-metrics.js';
import { placeConnectionLabels } from '../src/network-labels.js';

const assistWidth = createAssistScales(10).width;

const { teams } = JSON.parse(readFileSync(new URL('../data/processed/pass_network.json', import.meta.url)));
const layouts = Object.entries(teams).flatMap(([team, network]) => [520, 750, 1000].map(width => {
  const radius = 24 + Math.min(6, Math.max(0, width - 750) / 25);
  const players = [...network.nodes].sort((a, b) => b.ast - a.ast || a.name.localeCompare(b.name)).map((player, i, roster) => ({
    ...player, label: player.name.split(' ').at(-1),
    x: width / 2 + Math.sin(i * Math.PI * 2 / roster.length) * (width / 2 - 75),
    y: 193 - Math.cos(i * Math.PI * 2 / roster.length) * 139,
  }));
  return { team, network, players, radius, width, height: 386 };
}));
const cases = layouts.flatMap(layout => ['repeated', 'concentration'].map(scene => {
  const strongest = Math.max(...layout.network.links.map(link => link.ast));
  const links = scene === 'repeated' ? layout.network.links.filter(link => link.ast === strongest) : topConnections(layout.network);
  const entries = links.map(link => {
    const source = layout.players.find(player => player.id === link.source);
    const target = layout.players.find(player => player.id === link.target);
    const strokeWidth = assistWidth(link.ast);
    return {
      key: `${link.source}-${link.target}`, value: link.ast, strokeWidth,
      preferOnLine: link.source === 1628973 && link.target === 1628404,
      route: connectionGeometry(source, target, { ...layout, avoidLabels: true, strokeWidth }),
    };
  });
  return { ...layout, scene, entries, labels: placeConnectionLabels(entries, layout), context: `${layout.team} ${scene} at ${layout.width}px` };
}));
const boxFor = (point, value, compact = false) => {
  const halfWidth = (String(value).length * (compact ? 11 : 13) + (compact ? 6 : 8)) / 2;
  const halfHeight = compact ? 9 : 13;
  return { left: point[0] - halfWidth, right: point[0] + halfWidth, top: point[1] - halfHeight, bottom: point[1] + halfHeight, compact };
};
const overlap = (a, b, gap = 0) => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
const inside = ([x, y], box, padding) => x > box.left - padding && x < box.right + padding && y > box.top - padding && y < box.bottom + padding;

test('story counts remain complete, separate, and inside the plot at every responsive size', () => {
  for (const { entries, labels, width, height, context } of cases) {
    assert.equal(labels.size, entries.length, context);
    const boxes = entries.map(entry => {
      const point = labels.get(entry.key);
      assert.ok(point?.length === 2 && point.every(Number.isFinite), context);
      const box = boxFor(point, entry.value, entry.preferOnLine);
      assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height, `Whole count stays in plot: ${context}`);
      return box;
    });
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      assert.ok(!overlap(boxes[i], boxes[j], (boxes[i].compact || boxes[j].compact ? 2 : 4) - 1e-6), `Counts ${entries[i].value} and ${entries[j].value} stay separate: ${context}`);
    }
  }
  for (const { entries, labels, context } of cases.filter(item => item.team === 'SAS' && item.scene === 'concentration')) {
    const tens = entries.filter(entry => entry.value === 10);
    assert.equal(tens.length, 2, context);
    assert.notDeepEqual(labels.get(tens[0].key), labels.get(tens[1].key), `Both ten-assist connections remain individually readable: ${context}`);
  }
});

test('story counts clear player portraits, names, and every neighboring arrow', () => {
  for (const { entries, labels, players, radius, context } of cases) for (const entry of entries) {
    const box = boxFor(labels.get(entry.key), entry.value, entry.preferOnLine);
    for (const player of players) {
      const obstacle = playerObstacles(player, radius);
      if (!entry.preferOnLine || !entry.key.split('-').includes(String(player.id))) assert.ok(!overlap(box, obstacle.label, 4 - 1e-6), `Count clears ${player.label}'s name: ${context}`);
      const x = Math.max(box.left, Math.min(player.x, box.right));
      const y = Math.max(box.top, Math.min(player.y, box.bottom));
      assert.ok(Math.hypot(x - player.x, y - player.y) >= radius + 4 - 1e-6, `Count clears ${player.label}'s portrait: ${context}`);
    }
    for (const neighbor of entries) {
      const arrow = splitArrow(neighbor.route, { length: 10, width: 10, strokeWidth: neighbor.strokeWidth });
      for (let i = 0; neighbor.key !== entry.key && i <= 160; i++) {
        assert.ok(!inside(pointOnConnection(arrow.shaft, i / 160), box, neighbor.strokeWidth / 2 + 2 - 1e-6), `Count ${entry.key} (${entry.value}) at ${labels.get(entry.key)} does not cover shaft ${neighbor.key} at t=${i / 160}: ${context}`);
      }
      for (let a = 0; !(entry.preferOnLine && neighbor.key === entry.key) && a <= 8; a++) for (let b = 0; b <= 8 - a; b++) {
        const u = a / 8, v = b / 8;
        const point = arrow.tip.map((value, i) => value * (1 - u - v) + arrow.left[i] * u + arrow.right[i] * v);
        assert.ok(!inside(point, box, 2 - 1e-6), `Count does not cover an arrowhead: ${context}`);
      }
    }
  }
});

test('counts remain associated with their connections and restore consistently after other findings', () => {
  for (const item of cases) {
    const { entries, labels, context } = item;
    for (const entry of entries) {
      const point = labels.get(entry.key);
      const near = Math.min(...Array.from({ length: 161 }, (_, i) => {
        const curve = pointOnConnection(entry.route, i / 160);
        return Math.hypot(curve[0] - point[0], curve[1] - point[1]);
      }));
      assert.ok(near <= 65, `Count remains close to its connection: ${context}`);
      if (entry.preferOnLine) assert.ok(near < 1e-6, `Brunson-to-Hart count stays on its arrow: ${context}`);
    }
    const other = cases.find(candidate => candidate.scene !== item.scene && candidate.team === item.team && candidate.width === item.width);
    placeConnectionLabels(other.entries, other);
    assert.deepEqual(placeConnectionLabels(entries, item), labels, `Returning to the finding restores a stable label layout: ${context}`);
  }
});
