/** Ladder program model and the table that describes every supported instruction. */

export type Op =
  | 'XIC' | 'XIO' | 'ONS' | 'OTE' | 'OTL' | 'OTU' | 'OSR'
  | 'TON' | 'TOF' | 'RTO' | 'CTU' | 'CTD' | 'RES'
  | 'EQU' | 'NEQ' | 'LES' | 'LEQ' | 'GRT' | 'GEQ' | 'LIM'
  | 'ADD' | 'SUB' | 'MUL' | 'DIV' | 'MOV';

export interface Instr {
  kind: 'instr';
  id: string;
  op: Op;
  args: string[];
}
export interface Branch {
  kind: 'branch';
  id: string;
  paths: LadderNode[][];
}
export type LadderNode = Instr | Branch;
export interface Rung {
  id: string;
  comment: string;
  nodes: LadderNode[];
}

/** What an operand slot accepts. */
export type ParamType =
  | 'bit' // any readable bit
  | 'coil' // a bit the program may write
  | 'timer'
  | 'counter'
  | 'resettable' // timer or counter
  | 'base'
  | 'preset'
  | 'word' // a word address
  | 'source' // a word address or a constant
  | 'dest'; // a word the program may write

export interface OpInfo {
  name: string;
  group: 'Bit' | 'Timer/Counter' | 'Compare' | 'Math/Move';
  output: boolean;
  shape: 'contact' | 'coil' | 'box';
  params: { label: string; type: ParamType; initial?: string }[];
  help: string;
}

const compare = (name: string, help: string): OpInfo => ({
  name,
  group: 'Compare',
  output: false,
  shape: 'box',
  params: [
    { label: 'Source A', type: 'word' },
    { label: 'Source B', type: 'source' },
  ],
  help,
});
const math = (name: string, help: string): OpInfo => ({
  name,
  group: 'Math/Move',
  output: true,
  shape: 'box',
  params: [
    { label: 'Source A', type: 'source' },
    { label: 'Source B', type: 'source' },
    { label: 'Dest', type: 'dest' },
  ],
  help,
});
const timer = (name: string, help: string): OpInfo => ({
  name,
  group: 'Timer/Counter',
  output: true,
  shape: 'box',
  params: [
    { label: 'Timer', type: 'timer' },
    { label: 'Time Base', type: 'base', initial: '1.0' },
    { label: 'Preset', type: 'preset' },
  ],
  help,
});
const counter = (name: string, help: string): OpInfo => ({
  name,
  group: 'Timer/Counter',
  output: true,
  shape: 'box',
  params: [
    { label: 'Counter', type: 'counter' },
    { label: 'Preset', type: 'preset' },
  ],
  help,
});
const bit = (
  name: string,
  shape: 'contact' | 'coil',
  type: ParamType,
  help: string,
): OpInfo => ({
  name,
  group: 'Bit',
  output: shape === 'coil',
  shape,
  params: [{ label: 'Bit', type }],
  help,
});

export const OPS: Record<Op, OpInfo> = {
  XIC: bit('Examine If Closed', 'contact', 'bit', 'True when the bit is 1.'),
  XIO: bit('Examine If Open', 'contact', 'bit', 'True when the bit is 0.'),
  ONS: bit('One Shot', 'contact', 'coil', 'True for one scan when the logic before it goes true. Needs its own storage bit.'),
  OTE: bit('Output Energize', 'coil', 'coil', 'Writes 1 while the rung is true, 0 while it is false.'),
  OTL: bit('Output Latch', 'coil', 'coil', 'Writes 1 when the rung is true and leaves the bit alone when false.'),
  OTU: bit('Output Unlatch', 'coil', 'coil', 'Writes 0 when the rung is true and leaves the bit alone when false.'),
  OSR: {
    name: 'One Shot Rising',
    group: 'Bit',
    output: true,
    shape: 'box',
    params: [
      { label: 'Storage Bit', type: 'coil' },
      { label: 'Output Bit', type: 'coil' },
    ],
    help: 'Turns the output bit on for one scan when the rung goes true.',
  },
  TON: timer('Timer On Delay', 'Times while the rung is true. DN turns on at the preset. A false rung resets it.'),
  TOF: timer('Timer Off Delay', 'DN turns on with the rung and stays on for the preset time after the rung goes false.'),
  RTO: timer('Retentive Timer On', 'Times while the rung is true and keeps its accumulator when false. Clear it with RES.'),
  CTU: counter('Count Up', 'Adds 1 on each false-to-true change of the rung.'),
  CTD: counter('Count Down', 'Subtracts 1 on each false-to-true change of the rung.'),
  RES: {
    name: 'Reset',
    group: 'Timer/Counter',
    output: true,
    shape: 'coil',
    params: [{ label: 'Timer/Counter', type: 'resettable' }],
    help: 'Clears the accumulator and status bits of a timer or counter.',
  },
  EQU: compare('Equal', 'True when A = B.'),
  NEQ: compare('Not Equal', 'True when A ≠ B.'),
  LES: compare('Less Than', 'True when A < B.'),
  LEQ: compare('Less Than or Equal', 'True when A ≤ B.'),
  GRT: compare('Greater Than', 'True when A > B.'),
  GEQ: compare('Greater Than or Equal', 'True when A ≥ B.'),
  LIM: {
    name: 'Limit Test',
    group: 'Compare',
    output: false,
    shape: 'box',
    params: [
      { label: 'Low Limit', type: 'source' },
      { label: 'Test', type: 'source' },
      { label: 'High Limit', type: 'source' },
    ],
    help: 'True when Test is between the limits. If Low is above High, true when Test is outside them.',
  },
  ADD: math('Add', 'Dest = A + B while the rung is true.'),
  SUB: math('Subtract', 'Dest = A − B while the rung is true.'),
  MUL: math('Multiply', 'Dest = A × B while the rung is true.'),
  DIV: math('Divide', 'Dest = A ÷ B, rounded to the nearest whole number.'),
  MOV: {
    name: 'Move',
    group: 'Math/Move',
    output: true,
    shape: 'box',
    params: [
      { label: 'Source', type: 'source' },
      { label: 'Dest', type: 'dest' },
    ],
    help: 'Copies Source into Dest while the rung is true.',
  },
};

export const newId = (): string => crypto.randomUUID();

export const newInstr = (op: Op, args?: string[]): Instr => ({
  kind: 'instr',
  id: newId(),
  op,
  args: args ?? OPS[op].params.map((p) => p.initial ?? ''),
});

export const newRung = (nodes: LadderNode[] = [], comment = ''): Rung => ({
  id: newId(),
  comment,
  nodes,
});

/** Visit every instruction in a series, depth first, in scan order. */
export function* instructions(nodes: LadderNode[]): Generator<Instr> {
  for (const node of nodes) {
    if (node.kind === 'instr') yield node;
    else for (const path of node.paths) yield* instructions(path);
  }
}

export const hasOutput = (node: LadderNode): boolean =>
  node.kind === 'instr' ? OPS[node.op].output : node.paths.some((p) => p.some(hasOutput));
