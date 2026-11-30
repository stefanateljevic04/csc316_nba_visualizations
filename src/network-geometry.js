export function playerObstacles(player, radius, labelFontSize = 18) {
  const label = player.label ?? player.name.split(' ').at(-1);
  const halfWidth = Math.max(radius, label.length * labelFontSize * .3 + 3);
  return {
    circle: { x: player.x, y: player.y, r: radius },
    label: { left: player.x - halfWidth, right: player.x + halfWidth, top: player.y + radius + 1, bottom: player.y + radius + 19 },
  };
}

export function pointOnConnection(route, t) {
  const { start, end, control, controls } = route;
  return start.map((value, i) => controls
    ? (1 - t) ** 3 * value + 3 * (1 - t) ** 2 * t * controls[0][i] + 3 * (1 - t) * t ** 2 * controls[1][i] + t ** 3 * end[i]
    : (1 - t) ** 2 * value + 2 * (1 - t) * t * control[i] + t ** 2 * end[i]);
}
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
  if (!isolated) {
    // Keep the original, shallow web in overview and narrative views.
    const control = [midpoint[0] + normal[0] * bend, midpoint[1] + normal[1] * bend];
    const inset = (player, padding) => {
      const x = control[0] - player.x, y = control[1] - player.y, distance = Math.hypot(x, y);
      return [player.x + x / distance * (radius + padding), player.y + y / distance * (radius + padding)];
    };
    const start = inset(source, 4), end = inset(target, 6);
    const route = { start, end, control, path: `M ${start} Q ${control} ${end}` };
    route.label = [.5, .4, .6, .3, .7].map(t => pointOnConnection(route, t)).find(p => !collision(p, obstacles, 20)) ?? pointOnConnection(route, .5);
    return route;
  }

  // Ports stay next to the face; cubic tangents point into the recipient.
  const ports = player => Array.from({ length: 12 }, (_, i) => {
    const angle = i * Math.PI / 6;
    const unit = [Math.cos(angle), Math.sin(angle)];
    return { unit, point: [player.x + unit[0] * (radius + 6), player.y + unit[1] * (radius + 6)] };
  }).filter(port => !collision(port.point, obstacles, 3));
  const candidates = [];
  for (const a of ports(source)) for (const b of ports(target)) for (const factor of [.22, .4, .65]) {
    const handle = Math.min(100, Math.max(24, length * factor));
    const controls = [a.point.map((v, i) => v + a.unit[i] * handle), b.point.map((v, i) => v + b.unit[i] * handle)];
    const route = { start: a.point, end: b.point, controls };
    const samples = Array.from({ length: 41 }, (_, i) => pointOnConnection(route, i / 40));
    let score = 0;
    for (let i = 1; i < samples.length; i++) {
      score += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]);
      if (collision(samples[i], obstacles, 3)) score += 100000;
      if (samples[i][0] < 5 || samples[i][0] > width - 5 || samples[i][1] < 5 || samples[i][1] > height - 5) score += 100000;
    }
    // Penalize tight reversals instead of accepting a hook near an arrow tip.
    for (let i = 2; i < samples.length; i++) {
      const u = [samples[i - 1][0] - samples[i - 2][0], samples[i - 1][1] - samples[i - 2][1]];
      const v = [samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]];
      const angle = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1))));
      score += angle * angle * 30;
    }
    candidates.push({ ...route, samples, score, path: `M ${a.point} C ${controls[0]} ${controls[1]} ${b.point}` });
  }
  candidates.sort((a, b) => a.score - b.score);
  for (const route of candidates) {
    for (const t of [.5, .4, .6, .3, .7]) for (const offset of [20, -20, 26, -26, 32, -32]) {
      const p = pointOnConnection(route, t), next = pointOnConnection(route, t + .01);
      const tx = next[0] - p[0], ty = next[1] - p[1], magnitude = Math.hypot(tx, ty) || 1;
      const label = [p[0] - ty / magnitude * offset, p[1] + tx / magnitude * offset];
      if (collision(label, obstacles, 22) || label[0] < 22 || label[0] > width - 22 || label[1] < 14 || label[1] > height - 14) continue;
      if (route.samples.some(sample => Math.hypot(sample[0] - label[0], sample[1] - label[1]) < 16)) continue;
      return { ...route, label };
    }
  }
  const route = candidates[0];
  return { ...route, label: pointOnConnection(route, .5) };
}
