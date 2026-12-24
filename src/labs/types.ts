import type { Bench, RelayBench } from './bench';
import type { Process } from '../sim/process';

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
  | 'conveyor' | 'tank' | 'gameshow' | 'pumps' | 'stopwatch' | 'strobe' | 'highway' | 'traffic';

interface LabTest<B> {
  name: string;
  /** Throws a TestFailure with feedback when the student's work does not behave. */
  run(bench: B): void;
}

interface Guide {
  id: number;
  title: string;
  objective: string;
  /** What the finished machine must do, as a checklist. */
  requirements: string[];
  concepts: { title: string; body: string }[];
  /** Three hints, from a nudge to nearly the whole answer. */
  hints: [string, string, string];
}

export interface PlcLab extends Guide {
  kind: 'plc';
  rig: RigKind;
  devices: Device[];
  inputs: IoPoint[];
  outputs: IoPoint[];
  /** Data words worth knowing about, shown in the I/O table. */
  data?: { address: string; symbol: string }[];
  createProcess?: () => Process;
  tests: LabTest<Bench>[];
}

export interface RelayLab extends Guide {
  kind: 'relay';
  /** Connections to make, in words. */
  wiring: string[];
  tests: LabTest<RelayBench>[];
}

export type Lab = PlcLab | RelayLab;
