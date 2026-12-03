// track.js — the Sawah Sprint circuit: one closed loop built from control
// points, smoothed with Catmull-Rom into a dense centreline. Everything the
// race needs (lap progress, off-track test, start line, item-box spots) is
// derived from that centreline, so the track, the AI line and the minimap
// can never disagree about where the road is.

export const TRACK_WIDTH = 96;
export const LAP_COUNT = 3;

// Control points of the circuit, in world coordinates (world is 1760 x 1120).
const CONTROL = [
  [300, 880], [300, 620], [180, 420], [260, 220], [560, 170],
  [830, 250], [900, 430], [1080, 470], [1330, 380], [1560, 300],
  [1620, 540], [1460, 700], [1500, 880], [1180, 950], [900, 860],
  [760, 980], [520, 990],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = [];
  const n = CONTROL.length;
  const steps = 24;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < steps; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / steps));
    }
  }
  // Cumulative distance along the loop, so progress is measured in metres.
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return { points: pts, cum, length: cum[pts.length] };
}

export const TRACK = buildCentreline();

// Item-box spots: fractions of a lap where a row of floating crates sits.
export const ITEM_SPOTS = [0.08, 0.27, 0.44, 0.62, 0.79, 0.93];

// Where each kart starts on the grid, as [lap-fraction, lateral offset].
export const GRID_SLOTS = [
  [0.985, -22], [0.985, 22], [0.972, -22], [0.972, 22],
];

export function pointAt(distance) {
  const len = TRACK.length;
  let d = ((distance % len) + len) % len;
  const pts = TRACK.points;
  const cum = TRACK.cum;
  // Binary search the segment holding d.
  let lo = 0;
  let hi = pts.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid + 1] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, pts.length - 1);
  const a = pts[i];
  const b = pts[(i + 1) % pts.length];
  const segLen = cum[i + 1] - cum[i] || 1;
  const t = (d - cum[i]) / segLen;
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return { x, y, angle, index: i };
}

export function nearestOnTrack(x, y) {
  // Coarse pass over every 4th sample, then refine around the best.
  const pts = TRACK.points;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < pts.length; i += 4) {
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -4; k <= 4; k++) {
    const i = (best + k + pts.length) % pts.length;
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = pts[best];
  const q = pts[(best + 1) % pts.length];
  const vx = q[0] - p[0];
  const vy = q[1] - p[1];
  const seg = vx * vx + vy * vy || 1;
  let t = ((x - p[0]) * vx + (y - p[1]) * vy) / seg;
  t = Math.max(0, Math.min(1, t));
  const cx = p[0] + vx * t;
  const cy = p[1] + vy * t;
  const lateral = (x - cx) * (-vy) + (y - cy) * vx;
  const lateralSign = lateral >= 0 ? 1 : -1;
  const lateralDist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) * lateralSign;
  const distance = TRACK.cum[best] + t * Math.sqrt(seg);
  return { distance, lateral: lateralDist, distToCentre: Math.abs(lateralDist), angle: Math.atan2(vy, vx) };
}

export function isOnTrack(x, y) {
  return nearestOnTrack(x, y).distToCentre <= TRACK_WIDTH / 2 + 6;
}
