import { normalizeAddress, parseAddress } from '../engine/address';
import { instructions, type ParamType, type Rung } from '../engine/instructions';
import type { PlcLab } from '../labs/types';

/** Addresses worth offering for an operand: the lab's wiring, what the program uses, and the next free one. */
export function suggest(type: ParamType, rungs: Rung[], lab: PlcLab): string[] {
  const used = new Set<string>();
  for (const rung of rungs) {
    for (const instr of instructions(rung.nodes)) {
      for (const arg of instr.args) if (parseAddress(arg) && !/^-?\d/.test(arg)) used.add(normalizeAddress(arg));
    }
  }
  const all = [...used, ...(lab.data ?? []).map((d) => d.address)];
  const having = (pattern: RegExp) => [...new Set(all.filter((a) => pattern.test(a)))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const nextFree = (make: (n: number) => string): string[] => {
    for (let n = 0; n < 16; n++) if (!used.has(make(n))) return [make(n)];
    return [];
  };
  const inputs = lab.inputs.map((p) => p.address);
  const outputs = lab.outputs.map((p) => p.address);
  const timers = having(/^T4:\d+$/);
  const counters = having(/^C5:\d+$/);

  let result: string[];
  switch (type) {
    case 'bit':
      result = [...inputs, ...outputs, ...having(/^B3:.*\//), ...timers.flatMap((t) => [`${t}/DN`, `${t}/TT`]), ...counters.map((c) => `${c}/DN`)];
      break;
    case 'coil':
      result = [...outputs, ...having(/^B3:.*\//), ...nextFree((n) => `B3:0/${n}`)];
      break;
    case 'timer':
      result = [...timers, ...nextFree((n) => `T4:${n}`)];
      break;
    case 'counter':
      result = [...counters, ...nextFree((n) => `C5:${n}`)];
      break;
    case 'resettable':
      result = [...timers, ...counters];
      break;
    case 'word':
    case 'source':
      result = [...having(/^N7:\d+$/), ...counters.map((c) => `${c}.ACC`), ...timers.map((t) => `${t}.ACC`), ...nextFree((n) => `N7:${n}`)];
      break;
    case 'dest':
      result = [...having(/^N7:\d+$/), ...timers.map((t) => `${t}.PRE`), ...nextFree((n) => `N7:${n}`)];
      break;
    default:
      result = [];
  }
  return [...new Set(result)];
}
