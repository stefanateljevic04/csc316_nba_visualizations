// Stylized side-view geometry, not a reconstruction of the recorded ball flight.
// Only the shot category, distance and result drive the illustration.
const HOOP_X = 380;
const HOOP_Y = 110;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const pointOnCurve = (start, first, second, end, t) => {
  const u = 1 - t;
  return {
    x: u ** 3 * start.x + 3 * u ** 2 * t * first.x + 3 * u * t ** 2 * second.x + t ** 3 * end.x,
    y: u ** 3 * start.y + 3 * u ** 2 * t * first.y + 3 * u * t ** 2 * second.y + t ** 3 * end.y,
  };
};

function curveLength(start, first, second, end) {
  let length = 0;
  let previous = start;
  for (let step = 1; step <= 24; step++) {
    const point = pointOnCurve(start, first, second, end, step / 24);
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
    previous = point;
  }
  return length;
}

export function shotAnimation({ shotType, distance, made } = {}) {
  const type = typeof shotType === 'string' ? shotType.toLowerCase() : '';
  const category = type.includes('dunk') ? 'dunk' : /layup|finger\s*roll/.test(type) ? 'layup' : 'jump shot';
  const fallbackDistance = category === 'layup' ? 4 : category === 'dunk' ? 0 : 12;
  const feet = typeof distance === 'number' && Number.isFinite(distance) && distance >= 0 ? clamp(distance, 0, 24) : fallbackDistance;
  const isMade = made === true;
  const startX = category === 'dunk' ? 330 : category === 'layup' ? clamp(300 - feet * 8, 220, 300) : clamp(300 - feet * 10, 60, 300);
  const startY = category === 'dunk' ? 60 : 145;
  // Misses stop short of the hoop and fade; no rim contact or rebound is inferred.
  const arrival = { x: isMade ? HOOP_X : 360, y: isMade ? HOOP_Y : 86 };
  const start = { x: startX, y: startY };
  const run = arrival.x - startX;
  const first = category === 'dunk' ? { x: 342, y: 32 } : { x: startX + run * .4, y: category === 'layup' ? 80 : feet > 8 ? 20 : 35 };
  const second = category === 'dunk' ? { x: arrival.x - 2, y: 48 } : { x: arrival.x - run * .22, y: category === 'layup' ? 58 : 18 };
  const curve = `M${startX},${startY} C${first.x},${first.y} ${second.x},${second.y} ${arrival.x},${arrival.y}`;
  const endX = arrival.x;
  const endY = isMade ? 142 : arrival.y;
  const durationMs = category === 'dunk' ? 1050 : category === 'layup' ? 1450 : 1800;
  const flightLength = curveLength(start, first, second, arrival);
  const dropLength = isMade ? endY - HOOP_Y : 0;
  return {
    category,
    durationMs,
    // animateMotion's paced mode follows path length, so the net can react at the rim crossing.
    arrivalMs: durationMs * flightLength / (flightLength + dropLength),
    path: isMade ? `${curve} L${HOOP_X},${endY}` : curve,
    startX,
    startY,
    endX,
    endY,
    hoopX: HOOP_X,
    hoopY: HOOP_Y,
  };
}
