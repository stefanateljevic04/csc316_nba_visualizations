import { playerObstacles, pointOnConnection, splitArrow } from './network-geometry.js';

const rect = (point, value, compact = false) => ({ left: point[0] - (String(value).length * (compact ? 11 : 13) + (compact ? 6 : 8)) / 2, right: point[0] + (String(value).length * (compact ? 11 : 13) + (compact ? 6 : 8)) / 2, top: point[1] - (compact ? 9 : 13), bottom: point[1] + (compact ? 9 : 13), compact });
const overlaps = (a, b, gap = 0) => a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
function crosses(box, a, b, padding) {
  let near = 0, far = 1;
  for (const [axis, low, high] of [[0, box.left - padding, box.right + padding], [1, box.top - padding, box.bottom + padding]]) {
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < 1e-9) {
      if (a[axis] < low || a[axis] > high) return false;
    } else {
      const from = (low - a[axis]) / delta, to = (high - a[axis]) / delta;
      near = Math.max(near, Math.min(from, to));
      far = Math.min(far, Math.max(from, to));
      if (near > far) return false;
    }
  }
  return true;
}

// Story counts share a layout: one label must not cover another connection.
export function placeConnectionLabels(entries, { players, radius, width, height = 386 }) {
  const obstacles = players.map(player => ({ ...playerObstacles(player, radius), id: String(player.id) }));
  const ink = entries.map(entry => {
    const arrow = splitArrow(entry.route, { length: 10, width: 10, strokeWidth: entry.strokeWidth });
    const shaft = Array.from({ length: 101 }, (_, i) => pointOnConnection(arrow.shaft, i / 100));
    const head = [];
    for (const [a, b] of [[arrow.left, arrow.tip], [arrow.tip, arrow.right], [arrow.right, arrow.left]]) {
      for (let i = 0; i <= 12; i++) head.push(a.map((v, axis) => v + (b[axis] - v) * i / 12));
    }
    return { key: entry.key, shaft, head, padding: entry.strokeWidth / 2 + 2.5 };
  });
  const clearSegments = (box, points, padding) => points.slice(1).every((point, i) => !crosses(box, points[i], point, padding));
  const clear = (box, owner, onOwnLine = false, preferred = false) => box.left >= 2 && box.right <= width - 2 && box.top >= 2 && box.bottom <= height - 2 &&
    obstacles.every(({ circle, label, id }) => (preferred && owner.split('-').includes(id) || !overlaps(box, label, 4)) && Math.hypot(circle.x - Math.max(box.left, Math.min(box.right, circle.x)), circle.y - Math.max(box.top, Math.min(box.bottom, circle.y))) >= circle.r + 4) &&
    ink.every(({ key, shaft, head, padding }) => (onOwnLine && key === owner || clearSegments(box, shaft, padding)) && (preferred && key === owner || clearSegments(box, head, 2.5)));

  const options = entries.map(entry => {
    const candidates = [];
    const add = (position, score) => {
      const box = rect(position, entry.value, entry.preferOnLine);
      if (clear(box, entry.key)) candidates.push({ position, box, score });
    };
    for (const t of [.5, .4, .6, .3, .7, .2, .8, .1, .9]) {
      const point = pointOnConnection(entry.route, t), next = pointOnConnection(entry.route, t + .005);
      const dx = next[0] - point[0], dy = next[1] - point[1], length = Math.hypot(dx, dy) || 1;
      for (const offset of [20, -20, 26, -26, 34, -34, 44, -44, 56, -56]) {
        const position = [point[0] - dy / length * offset, point[1] + dx / length * offset];
        add(position, Math.abs(t - .5) * 45 + Math.abs(offset));
      }
      // Short reciprocal connections sometimes need a diagonal label offset.
      for (const distance of [26, 34, 44, 56, 64]) for (let angle = 0; angle < 16; angle++) {
        const radians = angle * Math.PI / 8;
        add([point[0] + Math.cos(radians) * distance, point[1] + Math.sin(radians) * distance], Math.abs(t - .5) * 45 + distance + 2);
      }
    }
    if (!candidates.length || entry.preferOnLine) {
      if (entry.preferOnLine) candidates.length = 0;
      // A short reciprocal edge can carry its own haloed count, never another edge's.
      for (const t of [.5, .55, .45, .6, .4, .65, .35, .3, .7, .25, .75, .2, .8, .15, .85, .1, .9]) {
        const position = pointOnConnection(entry.route, t), box = rect(position, entry.value, entry.preferOnLine);
        if (clear(box, entry.key, true, entry.preferOnLine)) candidates.push({ position, box, score: (entry.preferOnLine ? 0 : 100) + Math.abs(t - .5) * 45 });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    return { entry, candidates };
  }).sort((a, b) => a.candidates.length - b.candidates.length || a.entry.key.localeCompare(b.entry.key));

  const placed = new Map(), boxes = [];
  let attempts = 0;
  function place(index) {
    if (index === options.length) return true;
    if (++attempts > 10000) return false;
    const { entry, candidates } = options[index];
    for (const candidate of candidates) {
      if (boxes.some(box => overlaps(box, candidate.box, box.compact || candidate.box.compact ? 2 : 4))) continue;
      boxes.push(candidate.box);
      placed.set(entry.key, candidate.position);
      if (place(index + 1)) return true;
      boxes.pop();
      placed.delete(entry.key);
    }
    return false;
  }
  if (!place(0)) {
    // Keep every count if an unusually small layout exhausts the search.
    for (const { entry, candidates } of options) placed.set(entry.key, candidates[0]?.position ?? entry.route.label);
  }
  return placed;
}
