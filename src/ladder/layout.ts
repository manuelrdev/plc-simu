import { hasOutput, OPS, type Instr, type LadderNode, type Rung } from '../engine/instructions';
import type { Slot } from './edit';

/** Turns a rung into drawable pieces. The wire runs at `y`; elements reach `up` above and `down` below it. */

interface Size {
  w: number;
  up: number;
  down: number;
}

/** Where a wire's live state comes from: power into or out of a node, or the left rail. */
export type PowerSource = { id: string; side: 'in' | 'out' } | 'rail';

interface Wire {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  power: PowerSource;
}
export interface RungLayout {
  height: number;
  width: number;
  items: { node: Instr; x: number; y: number; w: number }[];
  branches: { id: string; x: number; y: number; w: number; h: number }[];
  wires: Wire[];
  slots: { slot: Slot; x: number; y: number }[];
}

const CONTACT_W = 84;
export const BOX_W = 168;
export const ROW_H = 16;
const FLAGS_W = 40;
const GAP = 14;
const PATH_GAP = 8;
const EMPTY_PATH: Size = { w: 60, up: 14, down: 14 };

export const hasFlags = (node: Instr): boolean => ['TON', 'TOF', 'RTO', 'CTU', 'CTD'].includes(node.op);

/** Rows of text inside a box instruction, including live values that are not operands. */
export const boxRows = (node: Instr): number => {
  const count = OPS[node.op].params.length;
  return hasFlags(node) ? count + 1 : count;
};

function measure(node: LadderNode): Size {
  if (node.kind === 'instr') {
    if (OPS[node.op].shape !== 'box') return { w: CONTACT_W, up: 46, down: 16 };
    return { w: BOX_W + (hasFlags(node) ? FLAGS_W : 0), up: 28, down: 20 + boxRows(node) * ROW_H };
  }
  const sizes = node.paths.map(measureSeries);
  const down = sizes.reduce((sum, s, i) => (i === 0 ? s.down : sum + PATH_GAP + s.up + s.down), 0);
  return { w: Math.max(...sizes.map((s) => s.w)) + GAP * 2, up: sizes[0].up, down };
}

function measureSeries(nodes: LadderNode[]): Size {
  if (!nodes.length) return EMPTY_PATH;
  const sizes = nodes.map(measure);
  return {
    w: sizes.reduce((sum, s) => sum + s.w, GAP * (nodes.length + 1)),
    up: Math.max(...sizes.map((s) => s.up)),
    down: Math.max(...sizes.map((s) => s.down)),
  };
}

/** Narrowest width that shows the whole rung. */
export const rungWidth = (rung: Rung): number => measureSeries(rung.nodes).w;

/** `width` must be at least `rungWidth(rung)`. */
export function layoutRung(rung: Rung, width: number): RungLayout {
  const size = measureSeries(rung.nodes);
  const out: RungLayout = { width, height: size.up + size.down + 8, items: [], branches: [], wires: [], slots: [] };

  const series = (nodes: LadderNode[], x: number, y: number, w: number, start: PowerSource, at: Omit<Slot, 'index'>) => {
    const slot = (index: number, sx: number) => out.slots.push({ slot: { ...at, index }, x: sx, y });
    const wire = (x1: number, x2: number, power: PowerSource) => out.wires.push({ x1, y1: y, x2, y2: y, power });

    if (!nodes.length) {
      wire(x, x + w, start);
      slot(0, x + w / 2);
      return;
    }
    let power = start;
    let slack = w - measureSeries(nodes).w;
    let cursor = x;
    nodes.forEach((node, i) => {
      const { w: nodeWidth } = measure(node);
      // Outputs sit against the right rail, so spare width goes in front of the last output.
      const extra = i === nodes.length - 1 && hasOutput(node) ? slack : 0;
      slack -= extra;
      wire(cursor, cursor + GAP + extra, power);
      slot(i, cursor + GAP / 2);
      cursor += GAP + extra;
      if (node.kind === 'instr') out.items.push({ node, x: cursor, y, w: nodeWidth });
      else branch(node.id, node.paths, cursor, y, nodeWidth, at.rungId);
      cursor += nodeWidth;
      power = { id: node.id, side: 'out' };
    });
    wire(cursor, x + w, power);
    slot(nodes.length, cursor + GAP / 2);
  };

  const branch = (id: string, paths: LadderNode[][], x: number, y: number, w: number, rungId: string) => {
    const enter: PowerSource = { id, side: 'in' };
    const leave: PowerSource = { id, side: 'out' };
    const inner = w - GAP * 2;
    let py = y;
    paths.forEach((path, i) => {
      const s = measureSeries(path);
      if (i > 0) py += PATH_GAP + s.up;
      series(path, x + GAP, py, inner, enter, { rungId, branchId: id, path: i });
      out.wires.push({ x1: x, y1: py, x2: x + GAP, y2: py, power: enter });
      out.wires.push({ x1: x + w - GAP, y1: py, x2: x + w, y2: py, power: leave });
      if (i === paths.length - 1) {
        out.wires.push({ x1: x, y1: y, x2: x, y2: py, power: enter }, { x1: x + w, y1: y, x2: x + w, y2: py, power: leave });
        out.branches.push({ id, x, y, w, h: py - y });
      }
      py += s.down;
    });
  };

  series(rung.nodes, 0, size.up + 4, width, 'rail', { rungId: rung.id, branchId: null, path: 0 });
  return out;
}
