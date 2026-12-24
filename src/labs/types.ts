import type { Topic } from '../academy/topics';
import type { Process } from '../sim/process';
import type { Wire } from '../sim/relay';
import type { Bench, RelayBench } from './bench';

export interface IoPoint {
  address: string;
  symbol: string;
  /** Device, sensor or actuator this address is wired to. */
  key: string;
  /** Pilot light colour, for outputs shown on the operator box. */
  lamp?: 'green' | 'red' | 'yellow';
}

export interface Device {
  id: string;
  kind: 'estop' | 'button' | 'selector' | 'switch';
  label: string;
  color?: 'green' | 'red' | 'blue' | 'yellow' | 'black';
  /** Selector legends for left, centre and right. */
  positions?: [string, string, string];
  /** Where it is drawn. The operator box is the default. */
  place?: 'hmi' | 'line' | 'podium';
}

export type RigKind =
  | 'trainer' | 'conveyor' | 'tank' | 'gameshow' | 'pumps' | 'stopwatch' | 'strobe' | 'highway' | 'traffic';

interface LabTest<B> {
  name: string;
  /** What to read again when this test fails. */
  see: Topic;
  /** Throws a TestFailure with feedback when the student's work does not behave. */
  run(bench: B): void;
}

/** One milestone on the way to a finished lab. */
export interface Step {
  title: string;
  body: string;
  /** The logic in plain words, such as "IF ... AND ... THEN ...". */
  logic?: string;
  /** A question to think about before building, and its explanation. */
  ask: string;
  answer: string;
}

interface Guide {
  id: number;
  title: string;
  objective: string;
  /** What the finished machine must do, as a checklist. */
  requirements: string[];
  /** Commands and ideas used here for the first time. */
  teaches: Topic[];
  concepts: { title: string; body: string }[];
  steps: Step[];
  /** Three hints: strategy, structure, then instructions and addresses. */
  hints: [string, string, string] | [];
}

export interface PlcLab extends Guide {
  kind: 'plc';
  rig: RigKind;
  devices: Device[];
  inputs: IoPoint[];
  outputs: IoPoint[];
  /** Data words worth knowing about, shown in the I/O map. */
  data?: { address: string; symbol: string }[];
  createProcess?: () => Process;
  tests: LabTest<Bench>[];
  /** The fourth hint: every rung of a working program, as text, and why it is there. */
  walkthrough: { rung: string; why: string }[];
}

export interface RelayLab extends Guide {
  kind: 'relay';
  tests: LabTest<RelayBench>[];
  /** The fourth hint: every circuit of a working panel and why it is there. */
  walkthrough: { wires: Wire[]; why: string }[];
}

export type Lab = PlcLab | RelayLab;
