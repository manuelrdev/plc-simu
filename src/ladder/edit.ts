import { hasOutput, newId, type Branch, type LadderNode, type Rung } from '../engine/instructions';

/** A gap where an instruction can go: position `index` in one path of a branch, or in the rung itself. */
export interface Slot {
  rungId: string;
  /** Null for the rung's main line. */
  branchId: string | null;
  path: number;
  index: number;
}

export const sameSlot = (a: Slot | null, b: Slot): boolean =>
  !!a && a.rungId === b.rungId && a.branchId === b.branchId && a.path === b.path && a.index === b.index;

/** Every series (list of nodes) inside a node list, outermost first. */
function* allSeries(nodes: LadderNode[]): Generator<LadderNode[]> {
  yield nodes;
  for (const node of nodes) if (node.kind === 'branch') for (const path of node.paths) yield* allSeries(path);
}

function locate(rungs: Rung[], id: string): { rung: Rung; series: LadderNode[]; index: number } | null {
  for (const rung of rungs) {
    for (const series of allSeries(rung.nodes)) {
      const index = series.findIndex((n) => n.id === id);
      if (index >= 0) return { rung, series, index };
    }
  }
  return null;
}

export const findNode = (rungs: Rung[], id: string): LadderNode | null => {
  const at = locate(rungs, id);
  return at && at.series[at.index];
};

export const rungOf = (rungs: Rung[], id: string): Rung | null => locate(rungs, id)?.rung ?? null;

function seriesAt(rungs: Rung[], slot: Slot): LadderNode[] | null {
  if (!slot.branchId) return rungs.find((r) => r.id === slot.rungId)?.nodes ?? null;
  const branch = findNode(rungs, slot.branchId);
  return branch?.kind === 'branch' ? (branch.paths[slot.path] ?? null) : null;
}

/* Each edit takes a program and returns a changed copy, or null when it does not apply. */

export function insertNode(rungs: Rung[], slot: Slot, node: LadderNode): Rung[] | null {
  const next = structuredClone(rungs);
  const series = seriesAt(next, slot);
  if (!series) return null;
  series.splice(slot.index, 0, node);
  return next;
}

/** Where a new instruction goes when a whole rung is selected: outputs last, conditions before the output. */
export function defaultSlot(rung: Rung, output: boolean): Slot {
  const last = rung.nodes[rung.nodes.length - 1];
  const beforeOutput = !output && last && hasOutput(last);
  return { rungId: rung.id, branchId: null, path: 0, index: rung.nodes.length - (beforeOutput ? 1 : 0) };
}

export function slotAfter(rungs: Rung[], id: string): Slot | null {
  for (const rung of rungs) {
    const search = (series: LadderNode[], branchId: string | null, path: number): Slot | null => {
      for (const [i, node] of series.entries()) {
        if (node.id === id) return { rungId: rung.id, branchId, path, index: i + 1 };
        if (node.kind === 'branch') {
          for (const [p, inner] of node.paths.entries()) {
            const found = search(inner, node.id, p);
            if (found) return found;
          }
        }
      }
      return null;
    };
    const found = search(rung.nodes, null, 0);
    if (found) return found;
  }
  return null;
}

export function removeNodes(rungs: Rung[], ids: string[]): Rung[] {
  const next = structuredClone(rungs);
  for (const id of ids) {
    const at = locate(next, id);
    at?.series.splice(at.index, 1);
  }
  return next;
}

export function setArgs(rungs: Rung[], id: string, args: string[]): Rung[] | null {
  const next = structuredClone(rungs);
  const node = findNode(next, id);
  if (node?.kind !== 'instr') return null;
  node.args = args;
  return next;
}

export function moveNode(rungs: Rung[], id: string, slot: Slot): Rung[] | null {
  const next = structuredClone(rungs);
  const from = locate(next, id);
  const target = seriesAt(next, slot);
  if (!from || !target) return null;
  const node = from.series[from.index];
  // A branch cannot be dropped inside itself.
  if (node.kind === 'branch' && [...allSeries([node])].slice(1).includes(target)) return null;
  const shift = from.series === target && from.index < slot.index ? 1 : 0;
  if (from.series === target && slot.index - shift === from.index) return null;
  from.series.splice(from.index, 1);
  target.splice(slot.index - shift, 0, node);
  return next;
}

/** Put a parallel, empty path around neighbouring nodes. Returns the slot on the new path. */
export function wrapInBranch(rungs: Rung[], ids: string[]): { rungs: Rung[]; slot: Slot } | null {
  const next = structuredClone(rungs);
  const at = locate(next, ids[0]);
  if (!at) return null;
  const positions = ids.map((id) => at.series.findIndex((n) => n.id === id)).sort((a, b) => a - b);
  if (positions[0] < 0) return null;
  const [first, last] = [positions[0], positions[positions.length - 1]];
  const branch: Branch = { kind: 'branch', id: newId(), paths: [at.series.slice(first, last + 1), []] };
  at.series.splice(first, last - first + 1, branch);
  return { rungs: next, slot: { rungId: at.rung.id, branchId: branch.id, path: 1, index: 0 } };
}

export function addPath(rungs: Rung[], branchId: string): { rungs: Rung[]; slot: Slot } | null {
  const next = structuredClone(rungs);
  const at = locate(next, branchId);
  const branch = at?.series[at.index];
  if (!at || branch?.kind !== 'branch') return null;
  branch.paths.push([]);
  return { rungs: next, slot: { rungId: at.rung.id, branchId, path: branch.paths.length - 1, index: 0 } };
}

/** Delete one path. When a single path is left, the branch dissolves into its line. */
export function removePath(rungs: Rung[], slot: Slot): Rung[] | null {
  if (!slot.branchId) return null;
  const next = structuredClone(rungs);
  const at = locate(next, slot.branchId);
  const branch = at?.series[at.index];
  if (!at || branch?.kind !== 'branch') return null;
  branch.paths.splice(slot.path, 1);
  if (branch.paths.length === 1) at.series.splice(at.index, 1, ...branch.paths[0]);
  return next;
}

/** Nodes from `a` to `b` when both are in the same series, for shift-click selection. */
export function range(rungs: Rung[], a: string, b: string): string[] | null {
  const from = locate(rungs, a);
  const to = locate(rungs, b);
  if (!from || !to || from.series !== to.series) return null;
  const [lo, hi] = [from.index, to.index].sort((x, y) => x - y);
  return from.series.slice(lo, hi + 1).map((n) => n.id);
}

/** Fresh ids throughout, so a copied rung never shares identity with the original. */
export function duplicateRung(rung: Rung): Rung {
  const copy = (nodes: LadderNode[]): LadderNode[] =>
    nodes.map((n) =>
      n.kind === 'instr' ? { ...n, id: newId(), args: [...n.args] } : { ...n, id: newId(), paths: n.paths.map(copy) },
    );
  return { id: newId(), comment: rung.comment, nodes: copy(rung.nodes) };
}
