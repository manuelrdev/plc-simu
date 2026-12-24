import type { Rung } from '../engine/instructions';
import { parseAddress } from '../engine/address';
import type { Process } from '../sim/process';
import { solveRelay, type RelayInputs, type RelayState, type Wire } from '../sim/relay';
import { SCAN_MS, Simulation, type SelectorPosition } from '../sim/simulation';
import type { Topic } from '../academy/topics';
import type { Lab, PlcLab } from './types';

/** Thrown when a check does not hold. The message is feedback for the student. */
class TestFailure extends Error {}

function check(ok: boolean, feedback: string): void {
  if (!ok) throw new TestFailure(feedback);
}

/** Drives a private copy of the lab against the student's program, faster than real time. */
export class Bench {
  readonly check = check;
  readonly sim: Simulation;
  private scans = 0;

  constructor(lab: PlcLab, readonly rungs: Rung[]) {
    this.sim = new Simulation(lab);
    this.sim.plc.start(rungs, 'RUN');
    this.run(0.1);
  }

  /** Simulated seconds since the test started. */
  get time(): number {
    return (this.scans * SCAN_MS) / 1000;
  }

  /** The lab machine, typed by the caller, which knows its own lab. */
  machine<P extends Process>(): P {
    return this.sim.process as P;
  }

  /** Run for a time, calling `each` after every scan. */
  run(seconds: number, each?: () => void): void {
    for (let n = Math.round((seconds * 1000) / SCAN_MS); n > 0; n--) {
      this.scan();
      each?.();
    }
  }

  /** Run until `done`, or fail with feedback after `limit` seconds. Returns the time taken. */
  until(done: () => boolean, limit: number, feedback: string): number {
    const start = this.time;
    while (!done()) {
      check(this.time - start < limit, feedback);
      this.scan();
    }
    return this.time - start;
  }

  on(actuator: string): boolean {
    return this.sim.actuators[actuator];
  }

  word(address: string): number {
    return this.sim.plc.mem.readWord(parseAddress(address)!);
  }

  press(id: string): void {
    this.sim.setPressed(id, true);
    this.run(0.1);
  }

  release(id: string): void {
    this.sim.setPressed(id, false);
    this.run(0.1);
  }

  tap(id: string): void {
    this.press(id);
    this.release(id);
  }

  select(position: SelectorPosition): void {
    this.sim.selector = position;
    this.run(0.1);
  }

  private scan(): void {
    this.sim.tick();
    this.scans++;
    check(this.sim.plc.mode !== 'FAULT', `The processor faulted. ${this.sim.plc.fault}`);
  }
}

/** The same idea for the hardwired labs. */
export class RelayBench {
  readonly check = check;
  readonly inputs: RelayInputs = { power: true, s1: false, s2: false };
  state!: RelayState;

  constructor(readonly wires: Wire[]) {
    this.settle();
  }

  set(changes: Partial<RelayInputs>): void {
    Object.assign(this.inputs, changes);
    this.settle();
  }

  /** What the lights would do if the relay were mechanically held in one position. */
  withRelayStuck(position: boolean): RelayState {
    return solveRelay(this.wires, this.inputs, position, position);
  }

  private settle(): void {
    this.state = solveRelay(this.wires, this.inputs, this.state?.coil ?? false);
    check(!this.state.short, '+24 V is connected straight to 0 V. That is a short circuit and blows the fuse.');
    check(!this.state.chatter, 'The relay chatters: its coil is fed through its own normally closed contact.');
  }
}

export interface TestResult {
  name: string;
  pass: boolean;
  feedback: string;
  see: Topic;
}

export function runTests(lab: Lab, work: { rungs: Rung[]; wires: Wire[] }): TestResult[] {
  const attempt = ({ name, see }: Lab['tests'][number], body: () => void): TestResult => {
    try {
      body();
      return { name, pass: true, feedback: '', see };
    } catch (error) {
      if (error instanceof TestFailure) return { name, pass: false, feedback: error.message, see };
      throw error;
    }
  };
  return lab.kind === 'relay'
    ? lab.tests.map((t) => attempt(t, () => t.run(new RelayBench(work.wires))))
    : lab.tests.map((t) => attempt(t, () => t.run(new Bench(lab, work.rungs))));
}
