export function playerObstacles(player, radius, labelFontSize = 18) {
  const label = player.label ?? player.name.split(' ').at(-1);
  const halfWidth = Math.max(radius, label.length * labelFontSize * .3 + 3);
  return {
    circle: { x: player.x, y: player.y, r: radius },
    label: { left: player.x - halfWidth, right: player.x + halfWidth, top: player.y + radius + 1, bottom: player.y + radius + 19 },
  };
}

function outsidePlayer(player, control, radius, padding) {
  const dx = control[0] - player.x, dy = control[1] - player.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length, uy = dy / length;
  const box = playerObstacles(player, radius).label;
  let near = -Infinity, far = Infinity;
  for (const [position, delta, low, high] of [
    [player.x, ux, box.left - padding, box.right + padding],
    [player.y, uy, box.top - padding, box.bottom + padding],
  ]) {
    if (Math.abs(delta) < 1e-8) {
      if (position < low || position > high) { far = -Infinity; break; }
    } else {
      const a = (low - position) / delta, b = (high - position) / delta;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
  }
  const distance = Math.max(radius + padding, far >= Math.max(0, near) ? far : 0);
  return [player.x + ux * distance, player.y + uy * distance];
}

const point = (start, control, end, t) => start.map((value, i) => (1 - t) ** 2 * value + 2 * (1 - t) * t * control[i] + t ** 2 * end[i]);
function collision([x, y], obstacles, padding) {
  return obstacles.some(({ circle, label }) =>
    Math.hypot(x - circle.x, y - circle.y) < circle.r + padding ||
    (x > label.left - padding && x < label.right + padding && y > label.top - padding && y < label.bottom + padding));
}

export function connectionGeometry(source, target, { width, height = 386, radius = 24, isolated = false, players = [] }) {
  const dx = target.x - source.x, dy = target.y - source.y;
  const length = Math.hypot(dx, dy) || 1;
  const midpoint = [(source.x + target.x) / 2, (source.y + target.y) / 2];
  const bend = Math.min(length * .19, 47);
  const normal = [-dy / length, dx / length];
  const obstacles = players.map(player => playerObstacles(player, radius));
  const controls = isolated
    ? [0, 30, -30, 60, -60].map(offset => [width / 2 + normal[0] * offset, height / 2 + normal[1] * offset])
    : [[midpoint[0] + normal[0] * bend, midpoint[1] + normal[1] * bend],
      ...[30, -30, 0].map(offset => [width / 2 + normal[0] * offset, height / 2 + normal[1] * offset])];
  let best;
  for (const [index, control] of controls.entries()) {
    const start = outsidePlayer(source, control, radius, 5);
    const end = outsidePlayer(target, control, radius, 10);
    const labelCandidates = [.5, .4, .6, .3, .7].map(t => point(start, control, end, t));
    const label = labelCandidates.find(candidate => !collision(candidate, obstacles, 22)) ?? labelCandidates[0];
    let score = collision(label, obstacles, 22) ? 1000 : 0;
    // Keep enough visible curve for the arrowhead after clipping nearby names.
    if (Math.hypot(start[0] - control[0], start[1] - control[1]) < 17 || Math.hypot(end[0] - control[0], end[1] - control[1]) < 17) score += 10000;
    if ((end[0] - start[0]) * dx + (end[1] - start[1]) * dy <= 0) score += 100000;
    if (isolated) {
      for (let t = .02; t < 1; t += .02) if (collision(point(start, control, end, t), obstacles, 3)) score += 100;
    }
    score += Math.hypot(control[0] - midpoint[0], control[1] - midpoint[1]) * .01;
    if (!isolated) score += index * 10;
    if (!best || score < best.score) best = { start, end, control, label, score, path: `M ${start} Q ${control} ${end}` };
  }
  return best;
}
