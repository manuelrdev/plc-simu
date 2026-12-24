import type { Memory } from '../engine/memory';
import type { Rung } from '../engine/instructions';
import type { Plc } from '../engine/plc';

/** What one press of STEP did, told in the order of the scan cycle. */
export interface ScanReport {
  scan: number;
  /** Changes, such as "I:0/3 0 → 1". */
  inputs: string[];
  memory: string[];
  outputs: string[];
  /** Numbers of the rungs that were true. */
  trueRungs: number[];
}

type Snapshot = Map<string, number>;

/** Every value a student can see, by address. */
export function snapshot(mem: Memory): Snapshot {
  const values: Snapshot = new Map();
  for (const file of ['I', 'O', 'B3'] as const) {
    mem.words[file].forEach((word, i) => {
      for (let bit = 0; bit < 16; bit++) values.set(`${file}:${i}/${bit}`, (word >> bit) & 1);
    });
  }
  mem.words.N7.forEach((word, i) => values.set(`N7:${i}`, word));
  mem.T4.forEach((t, i) => {
    for (const flag of ['EN', 'TT', 'DN'] as const) values.set(`T4:${i}/${flag}`, Number(t[flag]));
    values.set(`T4:${i}.ACC`, t.acc);
  });
  mem.C5.forEach((c, i) => {
    values.set(`C5:${i}/DN`, Number(c.DN));
    values.set(`C5:${i}.ACC`, c.acc);
  });
  return values;
}

export function scanReport(before: Snapshot, plc: Plc, rungs: Rung[]): ScanReport {
  const changes: string[] = [];
  for (const [address, now] of snapshot(plc.mem)) {
    const was = before.get(address);
    if (was !== now) changes.push(`${address} ${was} → ${now}`);
  }
  const of = (file: string) => changes.filter((c) => c.startsWith(`${file}:`));
  return {
    scan: plc.scans,
    inputs: of('I'),
    outputs: of('O'),
    memory: changes.filter((c) => !/^[IO]:/.test(c)),
    trueRungs: rungs.flatMap((r, i) => (r.nodes.length && plc.flow.get(r.nodes[r.nodes.length - 1].id)?.out ? [i] : [])),
  };
}
