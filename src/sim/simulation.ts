import { parseAddress, type Ref } from '../engine/address';
import { Plc } from '../engine/plc';
import type { Device, IoPoint, PlcLab } from '../labs/types';
import type { Process } from './process';

/** One scan. The processor and the machine physics share this fixed step. */
export const SCAN_MS = 10;

/** A quick tap still lasts this many scans, so it cannot fall between two of them. */
const MIN_PRESS_SCANS = 5;

export type SelectorPosition = 'L' | 'C' | 'R';

/** Operator devices, machine and processor for one lab, wired together by its I/O table. */
export class Simulation {
  readonly plc = new Plc();
  readonly process: Process | null;
  /** Devices currently held down. */
  readonly pressed = new Set<string>();
  /** Scans for which a recent button press still counts. */
  private readonly taps = new Map<string, number>();
  selector: SelectorPosition = 'C';
  /** What the output wiring delivers right now. */
  readonly actuators: Record<string, boolean> = {};
  private readonly devices: Map<string, Device>;
  private readonly inputs: { ref: Ref; key: string }[];
  private readonly outputs: { ref: Ref; key: string }[];

  constructor(readonly lab: PlcLab) {
    this.process = lab.createProcess?.() ?? null;
    this.devices = new Map(lab.devices.map((d) => [d.id, d]));
    const wire = (points: IoPoint[]) => points.map((p) => ({ ref: parseAddress(p.address)!, key: p.key }));
    this.inputs = wire(lab.inputs);
    this.outputs = wire(lab.outputs);
  }

  /** Read inputs, scan, write outputs, then move the machine along by the same time step. */
  tick(): void {
    const { plc } = this;
    for (const { ref, key } of this.inputs) plc.mem.writeBit(ref, this.sense(key));
    for (const [id, scans] of this.taps) {
      if (scans > 1) this.taps.set(id, scans - 1);
      else this.taps.delete(id);
    }
    plc.scan(SCAN_MS);
    for (const { ref, key } of this.outputs) this.actuators[key] = plc.running && plc.mem.readBit(ref);
    this.process?.step(SCAN_MS / 1000, this.actuators, plc.running);
  }

  /** The electrical state of a field device: true means 24 V at the input terminal. */
  sense(key: string): boolean {
    if (key === 'sel.L') return this.selector === 'L';
    if (key === 'sel.R') return this.selector === 'R';
    const device = this.devices.get(key);
    if (!device) return this.process?.sense(key) ?? false;
    const held = this.pressed.has(key);
    return device.kind === 'estop' ? !held : held || this.taps.has(key);
  }

  setPressed(id: string, down: boolean): void {
    if (!down) {
      this.pressed.delete(id);
      return;
    }
    this.pressed.add(id);
    if (this.devices.get(id)?.kind === 'button') this.taps.set(id, MIN_PRESS_SCANS);
  }
}
