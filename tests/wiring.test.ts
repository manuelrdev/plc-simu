import { describe, expect, it } from 'vitest';
import { LABS } from '../src/labs';
import { routeWires, TERMINAL_AT, type Point } from '../src/scenes/wire-routing';
import type { Wire } from '../src/sim/relay';

type Segment = [Point, Point];
const segments = (points: Point[]): Segment[] => points.slice(1).map((p, i) => [points[i], p]);
const vertical = ([a, b]: Segment) => a.x === b.x;

/** Length that two parallel segments share on the same line. */
function overlap(s: Segment, t: Segment): number {
  if (vertical(s) !== vertical(t)) return 0;
  const [across, along] = vertical(s) ? (['x', 'y'] as const) : (['y', 'x'] as const);
  if (Math.abs(s[0][across] - t[0][across]) > 1) return 0;
  const low = Math.max(Math.min(s[0][along], s[1][along]), Math.min(t[0][along], t[1][along]));
  const high = Math.min(Math.max(s[0][along], s[1][along]), Math.max(t[0][along], t[1][along]));
  return Math.max(0, high - low);
}

/** Boxes of the modules on the panel. A wire may never cross one. */
const MODULES = [
  { x: 32, y: 120, w: 152, h: 400 },
  { x: 260, y: 116, w: 178, h: 124 },
  { x: 480, y: 116, w: 178, h: 124 },
  { x: 250, y: 400, w: 452, h: 124 },
  { x: 790, y: 116, w: 164, h: 124 },
  { x: 790, y: 400, w: 164, h: 124 },
];

const relayLabs = LABS.filter((l) => l.kind === 'relay');
const solutions = relayLabs.map((l) => [`the solution of lab ${l.id}`, l.walkthrough.flatMap((c) => c.wires)] as const);
const ids = Object.keys(TERMINAL_AT);
const every = ids.flatMap((a, i) => ids.slice(i + 1).map((b): Wire => [a, b] as Wire));

describe('neat duct wiring', () => {
  it.each(solutions)('%s has no two wires on top of each other', (_, wires) => {
    const routes = routeWires(wires).map(segments);
    for (let i = 0; i < routes.length; i++) {
      for (let j = i + 1; j < routes.length; j++) {
        for (const s of routes[i]) for (const t of routes[j]) expect(overlap(s, t), `${wires[i]} and ${wires[j]}`).toBeLessThan(1);
      }
    }
  });

  it('every possible wire is square, joins its terminals and stays off the components', () => {
    for (const wire of every) {
      const [route] = routeWires([wire]);
      for (const [end, id] of [[route[0], wire[0]], [route.at(-1)!, wire[1]]] as const) {
        expect(Math.hypot(end.x - TERMINAL_AT[id].x, end.y - TERMINAL_AT[id].y), `${wire}`).toBeLessThan(12);
      }
      for (const s of segments(route)) {
        expect(s[0].x === s[1].x || s[0].y === s[1].y, `${wire}`).toBe(true);
        for (const m of MODULES) {
          const inside = Math.max(s[0].x, s[1].x) > m.x && Math.min(s[0].x, s[1].x) < m.x + m.w && Math.max(s[0].y, s[1].y) > m.y && Math.min(s[0].y, s[1].y) < m.y + m.h;
          expect(inside, `${wire} crosses the module at ${m.x},${m.y}`).toBe(false);
        }
      }
    }
  });
});
