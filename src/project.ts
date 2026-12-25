import { FINAL_EXAM, questionById } from './exams';
import type { ExamRecord } from './exams/engine';
import { newRung, OPS, type LadderNode, type Op, type Rung } from './engine/instructions';
import { isLabId, isSandbox } from './labs';
import { TERMINALS, type Wire } from './sim/relay';

/** A student's work on one lab. */
export interface Work {
  rungs: Rung[];
  /** Symbols the student typed, by address. Lab I/O has its own defaults. */
  symbols: Record<string, string>;
  wires: Wire[];
}
export interface Project {
  /** Work by experiment number. Free workspaces have their own numbers. */
  labs: Record<number, Work>;
  /** Experiments that have passed Auto-Test. */
  passed: number[];
  /** Milestones ticked off in the lab guide, by experiment number. */
  steps: Record<number, number[]>;
  /** Exam results. 1 to 5 are the unit exams, 6 is the final. */
  exams: Record<number, ExamRecord>;
}

const FORMAT = 'plcsimu';
const VERSION = 2;

export const emptyWork = (): Work => ({ rungs: [newRung()], symbols: {}, wires: [] });
export const emptyProject = (): Project => ({ labs: {}, passed: [], steps: {}, exams: {} });

/** The student has put something on a rung or wired something. */
export const isStarted = (work: Work | undefined): boolean =>
  !!work && (work.wires.length > 0 || work.rungs.some((r) => r.nodes.length > 0));

export const serialize = (project: Project): string => JSON.stringify({ format: FORMAT, version: VERSION, ...project }, null, 2);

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
  if (data.version !== 1 && data.version !== VERSION) {
    throw new Error('This project was made with a newer version of PLC-SIMU.');
  }

  const project = emptyProject();
  for (const [key, value] of Object.entries(data.labs)) {
    const id = Number(key);
    if (isLabId(id)) project.labs[id] = readWork(value);
  }
  // Version 1 had no progress.
  if (data.version === 1) return project;
  project.passed = numbers(data.passed).filter((id) => isLabId(id) && !isSandbox(id));
  for (const [key, value] of Object.entries(record(data.steps))) {
    const id = Number(key);
    if (isLabId(id)) project.steps[id] = numbers(value);
  }
  // Version 2.0 had no exams.
  for (const [key, value] of Object.entries(record(data.exams ?? {}))) {
    const id = Number(key);
    if (Number.isInteger(id) && id >= 1 && id <= FINAL_EXAM) project.exams[id] = readExam(value);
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
const numbers = (value: unknown): number[] => [
  ...new Set(list(value).map((n) => (Number.isInteger(n) ? (n as number) : broken()))),
];
const record = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : broken());

function readExam(value: unknown): ExamRecord {
  const { attempts, best, last, missed } = record(value);
  const count = (n: unknown, max: number): number => (Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max ? (n as number) : broken());
  return {
    attempts: count(attempts, Number.MAX_SAFE_INTEGER),
    best: count(best, 100),
    last: count(last, 100),
    missed: [...new Set(list(missed).map(text))].filter((id) => questionById(id)),
  };
}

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
