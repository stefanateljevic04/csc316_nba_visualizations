export function playerObstacles(player, radius, labelFontSize = 18) {
  const label = player.label ?? player.name.split(' ').at(-1);
  const halfWidth = Math.max(radius, label.length * labelFontSize * .3 + 3);
  const labelBaseline = Math.max(18, player.y - radius - 10);
  return {
    circle: { x: player.x, y: player.y, r: radius },
    label: { left: player.x - halfWidth, right: player.x + halfWidth, top: player.labelAbove ? labelBaseline - 16 : player.y + radius + 1, bottom: player.labelAbove ? labelBaseline + 4 : player.y + radius + 19 },
  };
}

export function pointOnConnection(route, t) {
  const { start, end, control, controls } = route;
  return start.map((value, i) => controls
    ? (1 - t) ** 3 * value + 3 * (1 - t) ** 2 * t * controls[0][i] + 3 * (1 - t) * t ** 2 * controls[1][i] + t ** 3 * end[i]
    : (1 - t) ** 2 * value + 2 * (1 - t) * t * control[i] + t ** 2 * end[i]);
}

const lerp = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

// Cut the shaft at the head's base instead of drawing a full stroke to the tip.
export function splitArrow(route, { length = 10, width = 10, strokeWidth = 1 } = {}) {
  let available = 0, previous = route.start;
  for (let i = 1; i <= 40; i++) {
    const point = pointOnConnection(route, i / 40);
    available += Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    previous = point;
  }
  const headLength = Math.min(length, available * .45);
  const tip = route.end;
  const distance = t => {
    const point = pointOnConnection(route, t);
    return Math.hypot(point[0] - tip[0], point[1] - tip[1]);
  };
  let low = .95, high = 1;
  while (low > 0 && distance(low) < headLength) { high = low; low = Math.max(0, low - .05); }
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (distance(middle) < headLength) high = middle; else low = middle;
  }
  const t = (low + high) / 2;
  let shaft;
  if (route.controls) {
    const a = lerp(route.start, route.controls[0], t), b = lerp(route.controls[0], route.controls[1], t), c = lerp(route.controls[1], tip, t);
    const d = lerp(a, b, t), e = lerp(b, c, t), end = lerp(d, e, t);
    shaft = { start: route.start, controls: [a, d], end, path: `M ${route.start} C ${a} ${d} ${end}` };
  } else {
    const a = lerp(route.start, route.control, t), b = lerp(route.control, tip, t), end = lerp(a, b, t);
    shaft = { start: route.start, control: a, end, path: `M ${route.start} Q ${a} ${end}` };
  }
  const base = shaft.end;
  const magnitude = Math.hypot(tip[0] - base[0], tip[1] - base[1]) || 1;
  const axis = [(tip[0] - base[0]) / magnitude, (tip[1] - base[1]) / magnitude];
  const halfWidth = Math.max(width, strokeWidth + 4) / 2;
  const left = [base[0] - axis[0] * .3 - axis[1] * halfWidth, base[1] - axis[1] * .3 + axis[0] * halfWidth];
  const right = [base[0] - axis[0] * .3 + axis[1] * halfWidth, base[1] - axis[1] * .3 - axis[0] * halfWidth];
  return { shaft, base, tip, left, right, headPath: `M ${left} L ${tip} L ${right} Z` };
}
function collision([x, y], obstacles, padding) {
  return obstacles.some(({ circle, label }) =>
    Math.hypot(x - circle.x, y - circle.y) < circle.r + padding ||
    (x > label.left - padding && x < label.right + padding && y > label.top - padding && y < label.bottom + padding));
}

function headClearsPlayers(route, obstacles, strokeWidth, length) {
  const arrow = splitArrow(route, { length, width: 10, strokeWidth });
  for (const [a, b] of [[arrow.left, arrow.tip], [arrow.tip, arrow.right], [arrow.right, arrow.left]]) {
    for (let i = 0; i <= 8; i++) if (collision(lerp(a, b, i / 8), obstacles, 1)) return false;
  }
  return true;
}

export function connectionGeometry(source, target, { width, height = 386, radius = 24, isolated = false, fan = false, avoidLabels = isolated, strokeWidth = 1, players = [] }) {
  const dx = target.x - source.x, dy = target.y - source.y;
  const length = Math.hypot(dx, dy) || 1;
  const midpoint = [(source.x + target.x) / 2, (source.y + target.y) / 2];
  const bend = Math.min(length * .19, 47);
  const normal = [-dy / length, dx / length];
  const obstacles = players.map(player => playerObstacles(player, radius));
  const clearance = Math.max(3, strokeWidth / 2 + 1);
  const headLength = isolated ? 12 : 10;
  if (!isolated && !fan) {
    // Preserve shallow curves unless a visible arrow would cross a player name.
    const control = [midpoint[0] + normal[0] * bend, midpoint[1] + normal[1] * bend];
    const inset = (player, padding) => {
      const x = control[0] - player.x, y = control[1] - player.y, distance = Math.hypot(x, y);
      return [player.x + x / distance * (radius + padding), player.y + y / distance * (radius + padding)];
    };
    const start = inset(source, 4), end = inset(target, 6);
    const route = { start, end, control, path: `M ${start} Q ${control} ${end}` };
    route.label = [.5, .4, .6, .3, .7].map(t => pointOnConnection(route, t)).find(p => !collision(p, obstacles, 20)) ?? pointOnConnection(route, .5);
    const clear = !avoidLabels || (Array.from({ length: 81 }, (_, i) => pointOnConnection(route, i / 80)).every(p => !collision(p, obstacles, clearance - 1e-8))
      && Array.from({ length: 161 }, (_, i) => pointOnConnection(route, i / 160)).every(p => !collision(p, obstacles, strokeWidth / 2 + 1.25 - 1e-8))
      && headClearsPlayers(route, obstacles, strokeWidth, headLength));
    if (clear) return route;
  }

  // Ports stay next to the face; cubic tangents point into the recipient.
  const ports = player => Array.from({ length: 12 }, (_, i) => {
    const angle = i * Math.PI / 6;
    const unit = [Math.cos(angle), Math.sin(angle)];
    return { unit, point: [player.x + unit[0] * (radius + 6), player.y + unit[1] * (radius + 6)] };
  }).filter(port => !collision(port.point, obstacles, clearance));
  // A single passer's fan leaves toward teammates, never above the source face.
  const sourcePorts = ports(source).filter(({ unit }) => !fan || (unit[1] >= -1e-8 && unit[0] * dx + unit[1] * dy > 0 && unit[0] * dx >= -1e-8));
  const candidates = [];
  for (const a of sourcePorts) for (const b of ports(target)) for (const factor of [.22, .4, .65]) {
    const handle = Math.min(100, Math.max(24, length * factor));
    const controls = [a.point.map((v, i) => v + a.unit[i] * handle), b.point.map((v, i) => v + b.unit[i] * handle)];
    const route = { start: a.point, end: b.point, controls };
    const samples = Array.from({ length: 41 }, (_, i) => pointOnConnection(route, i / 40));
    let score = 0;
    // Wider faint links need a denser clearance check without changing the
    // route-length and curvature scores that keep story labels in place.
    if (avoidLabels && Array.from({ length: 121 }, (_, i) => pointOnConnection(route, i / 120))
      .some(point => collision(point, obstacles, strokeWidth / 2 + 1.25))) score += 100000;
    for (let i = 1; i < samples.length; i++) {
      score += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]);
      if (collision(samples[i], obstacles, clearance)) score += 100000;
      if (samples[i][0] < 5 || samples[i][0] > width - 5 || samples[i][1] < 5 || samples[i][1] > height - 5) score += 100000;
      if (fan && (samples[i][1] < source.y - 1e-8 || samples[i][1] < samples[i - 1][1] - .25)) score += 100000;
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
  let fallback;
  for (const route of candidates) {
    if (!headClearsPlayers(route, obstacles, strokeWidth, headLength)) continue;
    fallback ??= route;
    for (const t of [.5, .4, .6, .3, .7]) for (const offset of [20, -20, 26, -26, 32, -32]) {
      const p = pointOnConnection(route, t), next = pointOnConnection(route, t + .01);
      const tx = next[0] - p[0], ty = next[1] - p[1], magnitude = Math.hypot(tx, ty) || 1;
      const label = [p[0] - ty / magnitude * offset, p[1] + tx / magnitude * offset];
      if (collision(label, obstacles, 22) || label[0] < 22 || label[0] > width - 22 || label[1] < 14 || label[1] > height - 14) continue;
      if (route.samples.some(sample => Math.hypot(sample[0] - label[0], sample[1] - label[1]) < 16)) continue;
      return { ...route, label };
    }
  }
  const route = fallback ?? candidates[0];
  return { ...route, label: pointOnConnection(route, .5) };
}
