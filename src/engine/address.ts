import type { ParamType } from './instructions';

/** RSLogix 500 style addressing for the fixed data files. */

export type WordFile = 'I' | 'O' | 'B3' | 'N7' | 'S';
type StructFile = 'T4' | 'C5';
export type TimerFlag = 'EN' | 'TT' | 'DN';
export type CounterFlag = 'CU' | 'CD' | 'DN' | 'OV' | 'UN';

export type Ref =
  | { kind: 'bit'; file: WordFile; word: number; bit: number }
  | { kind: 'word'; file: WordFile; word: number }
  | { kind: 'flag'; file: StructFile; index: number; flag: TimerFlag | CounterFlag }
  | { kind: 'member'; file: StructFile; index: number; member: 'PRE' | 'ACC' }
  | { kind: 'struct'; file: StructFile; index: number }
  | { kind: 'const'; value: number };

export const FILE_WORDS = { I: 1, O: 1, B3: 16, N7: 32, S: 16 } as const;
export const STRUCT_COUNT = 32;
export const TIME_BASES = ['1.0', '0.01', '0.001'];

const TIMER_FLAGS = ['EN', 'TT', 'DN'];
const COUNTER_FLAGS = ['CU', 'CD', 'DN', 'OV', 'UN'];

const cache = new Map<string, Ref | null>();

export function parseAddress(text: string): Ref | null {
  let ref = cache.get(text);
  if (ref === undefined) {
    ref = parse(text.trim().toUpperCase());
    cache.set(text, ref);
  }
  return ref;
}

function parse(text: string): Ref | null {
  if (/^-?\d+$/.test(text)) {
    const value = Number(text);
    return value >= -32768 && value <= 32767 ? { kind: 'const', value } : null;
  }

  let m = /^(T4|C5):(\d+)(?:[./]([A-Z]+))?$/.exec(text);
  if (m) {
    const file = m[1] as StructFile;
    const index = Number(m[2]);
    if (index >= STRUCT_COUNT) return null;
    if (!m[3]) return { kind: 'struct', file, index };
    if (m[3] === 'PRE' || m[3] === 'ACC') return { kind: 'member', file, index, member: m[3] };
    const flags = file === 'T4' ? TIMER_FLAGS : COUNTER_FLAGS;
    return flags.includes(m[3]) ? { kind: 'flag', file, index, flag: m[3] as TimerFlag } : null;
  }

  // B3/17 is shorthand for B3:1/1.
  m = /^B3\/(\d+)$/.exec(text);
  if (m) {
    const n = Number(m[1]);
    return n < 256 ? { kind: 'bit', file: 'B3', word: n >> 4, bit: n & 15 } : null;
  }

  // I:0/3, I:0.0/3, B3:1/4, N7:2, S:1/15 ...
  m = /^(I|O|B3|N7|S2?):(\d+)(?:\.0)?(?:\/(\d+))?$/.exec(text);
  if (!m) return null;
  const file = (m[1] === 'S2' ? 'S' : m[1]) as WordFile;
  const word = Number(m[2]);
  if (word >= FILE_WORDS[file]) return null;
  if (m[3] === undefined) return { kind: 'word', file, word };
  const bit = Number(m[3]);
  return bit < 16 ? { kind: 'bit', file, word, bit } : null;
}

/** Canonical spelling, so `i:0.0/3` and `I:0/3` compare equal. Unparsable text is only tidied. */
export function normalizeAddress(text: string): string {
  const ref = parseAddress(text);
  if (!ref) return text.trim().toUpperCase();
  switch (ref.kind) {
    case 'const':
      return String(ref.value);
    case 'word':
      return `${ref.file}:${ref.word}`;
    case 'bit':
      return `${ref.file}:${ref.word}/${ref.bit}`;
    case 'struct':
      return `${ref.file}:${ref.index}`;
    case 'flag':
      return `${ref.file}:${ref.index}/${ref.flag}`;
    case 'member':
      return `${ref.file}:${ref.index}.${ref.member}`;
  }
}

/** Beginner-friendly reason an operand is not acceptable, or null when it is fine. */
export function operandError(text: string, type: ParamType): string | null {
  if (!text.trim()) return 'is empty. Click the instruction and type an address.';
  if (type === 'base') return TIME_BASES.includes(text) ? null : 'must be 1.0, 0.01 or 0.001 seconds.';

  const ref = parseAddress(text);
  if (type === 'preset') {
    return ref?.kind === 'const' && ref.value >= 0 ? null : 'must be a whole number from 0 to 32767.';
  }
  if (!ref) return `"${text}" is not a valid address. Examples: I:0/0, O:0/0, B3:0/0, T4:0/DN, C5:0.ACC, N7:0.`;

  const isBit = ref.kind === 'bit' || ref.kind === 'flag';
  const isWord = ref.kind === 'word' || ref.kind === 'member';
  const isInput = (ref.kind === 'bit' || ref.kind === 'word') && ref.file === 'I';

  switch (type) {
    case 'bit':
    case 'coil':
      if (ref.kind === 'struct') return `"${text}" is a whole ${ref.file === 'T4' ? 'timer' : 'counter'}. Pick one bit, such as ${text}/DN.`;
      if (!isBit) return `"${text}" is not a single bit. Add a bit number, such as ${ref.kind === 'word' ? `${text}/0` : 'B3:0/0'}.`;
      if (type === 'coil' && isInput) return `"${text}" is an input. Field wiring sets inputs, so a program can only read them.`;
      return null;
    case 'timer':
      return ref.kind === 'struct' && ref.file === 'T4' ? null : 'must be a timer, T4:0 to T4:31.';
    case 'counter':
      return ref.kind === 'struct' && ref.file === 'C5' ? null : 'must be a counter, C5:0 to C5:31.';
    case 'resettable':
      return ref.kind === 'struct' ? null : 'must be a whole timer or counter, such as T4:0 or C5:0.';
    case 'word':
      return isWord ? null : 'must be a word address, such as N7:0, T4:0.ACC or C5:0.ACC.';
    case 'source':
      return isWord || ref.kind === 'const' ? null : 'must be a word address (N7:0, C5:0.ACC) or a number.';
    case 'dest':
      if (!isWord) return 'must be a word address, such as N7:0 or T4:0.PRE.';
      return isInput ? 'cannot be the input file. A program can only read inputs.' : null;
  }
}
