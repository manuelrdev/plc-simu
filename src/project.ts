import { newRung, OPS, type LadderNode, type Op, type Rung } from './engine/instructions';
import { TERMINALS, type Wire } from './sim/relay';

/** A student's work on one lab. */
export interface Work {
  rungs: Rung[];
  /** Symbols the student typed, by address. Lab I/O has its own defaults. */
  symbols: Record<string, string>;
  wires: Wire[];
}
/** All labs in one file, keyed by experiment number. */
export type Project = Record<number, Work>;

const FORMAT = 'plcsimu';
const VERSION = 1;

export const emptyWork = (): Work => ({ rungs: [newRung()], symbols: {}, wires: [] });

export const serialize = (labs: Project): string => JSON.stringify({ format: FORMAT, version: VERSION, labs }, null, 2);

/** Read a project file. Files can come from anywhere, so every field is checked. Throws on anything unexpected. */
export function parseProject(text: string): Project {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a PLC-SIMU project.');
  }
  if (!isRecord(data) || data.format !== FORMAT || !isRecord(data.labs)) {
    throw new Error('This file is not a PLC-SIMU project.');
  }
  if (data.version !== VERSION) throw new Error('This project was made with a newer version of PLC-SIMU.');

  const project: Project = {};
  for (const [key, value] of Object.entries(data.labs)) {
    const id = Number(key);
    if (Number.isInteger(id) && id >= 1 && id <= 20) project[id] = readWork(value);
  }
  return project;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const broken = (): never => {
  throw new Error('This project file is damaged.');
};
const text = (value: unknown): string => (typeof value === 'string' ? value : broken());
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : broken());
const record = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : broken());

function readWork(value: unknown): Work {
  const work = record(value);
  const ids = new Set<string>();
  const id = (raw: unknown): string => {
    const result = text(raw);
    if (ids.has(result)) broken();
    ids.add(result);
    return result;
  };
  const node = (raw: unknown): LadderNode => {
    const n = record(raw);
    if (n.kind === 'branch') {
      const paths = list(n.paths).map((p) => list(p).map(node));
      return paths.length >= 2 ? { kind: 'branch', id: id(n.id), paths } : broken();
    }
    const op = text(n.op);
    if (n.kind !== 'instr' || !Object.hasOwn(OPS, op)) broken();
    const args = list(n.args).map(text);
    return args.length === OPS[op as Op].params.length ? { kind: 'instr', id: id(n.id), op: op as Op, args } : broken();
  };
  return {
    rungs: list(work.rungs).map((raw) => {
      const r = record(raw);
      return { id: id(r.id), comment: text(r.comment), nodes: list(r.nodes).map(node) };
    }),
    symbols: Object.fromEntries(Object.entries(record(work.symbols)).map(([k, v]) => [k, text(v)])),
    wires: list(work.wires).map((raw) => {
      const [a, b] = list(raw).map(text);
      return TERMINALS.includes(a) && TERMINALS.includes(b) ? [a, b] : broken();
    }),
  };
}
