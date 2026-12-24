import type { Wire } from '../sim/relay';

/** Panel geometry and tidy wire routes for the relay trainer. Plain math, so the tests can check every route. */

export interface Point {
  x: number;
  y: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const PANEL = { w: 1000, h: 640 };

/** Horizontal ducts, top to bottom. Every terminal faces one of them. */
export const DUCTS: Box[] = [
  { x: 20, y: 18, w: 960, h: 48 },
  { x: 196, y: 290, w: 784, h: 60 },
  { x: 20, y: 574, w: 960, h: 48 },
];
/** Vertical ducts that join them. */
export const RISERS: Box[] = [
  { x: 196, y: 18, w: 40, h: 604 },
  { x: 718, y: 18, w: 40, h: 604 },
];

export const TERMINAL_AT: Record<string, Point & { duct: 0 | 1 | 2 }> = {
  'PS.+': { x: 108, y: 94, duct: 0 },
  'PS.-': { x: 108, y: 546, duct: 2 },
  'S1.3': { x: 305, y: 94, duct: 0 },
  'S1.4': { x: 305, y: 262, duct: 1 },
  'S2.1': { x: 525, y: 94, duct: 0 },
  'S2.2': { x: 525, y: 262, duct: 1 },
  'CR.A1': { x: 290, y: 378, duct: 1 },
  'CR.A2': { x: 290, y: 546, duct: 2 },
  'CR.12': { x: 395, y: 378, duct: 1 },
  'CR.14': { x: 465, y: 378, duct: 1 },
  'CR.11': { x: 430, y: 546, duct: 2 },
  'CR.22': { x: 590, y: 378, duct: 1 },
  'CR.24': { x: 660, y: 378, duct: 1 },
  'CR.21': { x: 625, y: 546, duct: 2 },
  'GL.1': { x: 840, y: 94, duct: 0 },
  'GL.2': { x: 900, y: 262, duct: 1 },
  'RL.1': { x: 840, y: 378, duct: 1 },
  'RL.2': { x: 900, y: 546, duct: 2 },
};

/** Space kept free between a wire and the wall of its duct, where the slots are. */
const WALL = 11;
const LANE = 8;
const STUB = 7;

interface Run {
  wire: number;
  from: number;
  to: number;
}

/** Give each run a lane so that runs in one lane never touch. Returns the lane of each run and the lane count. */
function allocate(runs: Run[]): { lane: Map<number, number>; count: number } {
  const ends: number[] = [];
  const lane = new Map<number, number>();
  for (const run of runs.toSorted((a, b) => a.from - b.from || a.to - b.to)) {
    let free = ends.findIndex((end) => end < run.from);
    if (free < 0) free = ends.length;
    ends[free] = run.to;
    lane.set(run.wire, free);
  }
  return { lane, count: ends.length };
}

/** Centre the lanes in a duct, and squeeze them when there are many. */
function lanePosition(lane: number, count: number, start: number, size: number): number {
  const gap = count > 1 ? Math.min(LANE, (size - 2 * WALL) / (count - 1)) : 0;
  return start + size / 2 + (lane - (count - 1) / 2) * gap;
}

/** Corner points of a tidy route for every wire. */
export function routeWires(wires: Wire[]): Point[][] {
  // Several wires on one screw spread out side by side.
  const at = (terminal: string, wire: number): number => {
    const sharing = wires.flatMap((w, i) => (w.includes(terminal) ? [i] : []));
    const gap = sharing.length > 1 ? Math.min(STUB, 26 / (sharing.length - 1)) : 0;
    return TERMINAL_AT[terminal].x + (sharing.indexOf(wire) - (sharing.length - 1) / 2) * gap;
  };
  const plans = wires.map(([a, b], wire) => {
    const [start, end] = [TERMINAL_AT[a], TERMINAL_AT[b]];
    const [ax, bx] = [at(a, wire), at(b, wire)];
    const middle = (r: Box) => r.x + r.w / 2;
    const detour = (r: Box) => Math.abs(ax - middle(r)) + Math.abs(bx - middle(r));
    const riser = start.duct === end.duct ? null : detour(RISERS[0]) <= detour(RISERS[1]) ? 0 : 1;
    return { wire, start, end, ax, bx, riser };
  });

  const riserLanes = RISERS.map((_, r) =>
    allocate(plans.filter((p) => p.riser === r).map((p) => ({
      wire: p.wire,
      from: Math.min(p.start.duct, p.end.duct),
      to: Math.max(p.start.duct, p.end.duct),
    }))),
  );
  const riserX = (p: (typeof plans)[number]): number => {
    const { lane, count } = riserLanes[p.riser!];
    const box = RISERS[p.riser!];
    return lanePosition(lane.get(p.wire)!, count, box.x, box.w);
  };

  const ductLanes = DUCTS.map((_, d) =>
    allocate(plans.flatMap((p) => {
      if (p.start.duct !== d && p.end.duct !== d) return [];
      const [x1, x2] = p.riser === null ? [p.ax, p.bx] : [p.start.duct === d ? p.ax : p.bx, riserX(p)];
      return [{ wire: p.wire, from: Math.min(x1, x2) - 3, to: Math.max(x1, x2) + 3 }];
    })),
  );
  const laneY = (duct: number, wire: number): number =>
    lanePosition(ductLanes[duct].lane.get(wire)!, ductLanes[duct].count, DUCTS[duct].y, DUCTS[duct].h);

  return plans.map((p) => {
    const y1 = laneY(p.start.duct, p.wire);
    const from = [{ x: p.ax, y: p.start.y }, { x: p.ax, y: y1 }];
    if (p.riser === null) return [...from, { x: p.bx, y: y1 }, { x: p.bx, y: p.end.y }];
    const x = riserX(p);
    const y2 = laneY(p.end.duct, p.wire);
    return [...from, { x, y: y1 }, { x, y: y2 }, { x: p.bx, y: y2 }, { x: p.bx, y: p.end.y }];
  });
}

const RADIUS = 7;

/** An SVG path through the points, with rounded corners. */
export function roundedPath(points: Point[]): string {
  const toward = (from: Point, to: Point, distance: number): string => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const t = Math.min(distance, length / 2) / length;
    return `${from.x + (to.x - from.x) * t} ${from.y + (to.y - from.y) * t}`;
  };
  const corners = points.slice(1, -1).map((corner, i) => {
    const [before, after] = [points[i], points[i + 2]];
    return `L${toward(corner, before, RADIUS)}Q${corner.x} ${corner.y} ${toward(corner, after, RADIUS)}`;
  });
  const [first, last] = [points[0], points[points.length - 1]];
  return `M${first.x} ${first.y}${corners.join('')}L${last.x} ${last.y}`;
}

/** Hang a wire between two terminals like a loose lead. */
export function jumperPath([a, b]: Wire, index: number): string {
  const [p, q] = [TERMINAL_AT[a], TERMINAL_AT[b]];
  const sag = 24 + (index % 5) * 9;
  return `M${p.x} ${p.y}C${p.x + sag} ${p.y + sag} ${q.x - sag} ${q.y + sag} ${q.x} ${q.y}`;
}
