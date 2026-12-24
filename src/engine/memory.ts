import { FILE_WORDS, STRUCT_COUNT, type CounterFlag, type Ref, type TimerFlag, type WordFile } from './address';

export interface Timer {
  pre: number;
  acc: number;
  /** Time base in milliseconds. */
  base: number;
  EN: boolean;
  TT: boolean;
  DN: boolean;
  /** Clock value when the timer was last updated, and time not yet worth a full tick. */
  last: number;
  rest: number;
}
export interface Counter {
  pre: number;
  acc: number;
  CU: boolean;
  CD: boolean;
  DN: boolean;
  OV: boolean;
  UN: boolean;
}

const newTimer = (): Timer => ({ pre: 0, acc: 0, base: 1000, EN: false, TT: false, DN: false, last: 0, rest: 0 });
const newCounter = (): Counter => ({ pre: 0, acc: 0, CU: false, CD: false, DN: false, OV: false, UN: false });

/** The controller's fixed data files. Words are signed 16-bit, as in the real processor. */
export class Memory {
  readonly words: Record<WordFile, Int16Array> = {
    I: new Int16Array(FILE_WORDS.I),
    O: new Int16Array(FILE_WORDS.O),
    B3: new Int16Array(FILE_WORDS.B3),
    N7: new Int16Array(FILE_WORDS.N7),
    S: new Int16Array(FILE_WORDS.S),
  };
  readonly T4 = Array.from({ length: STRUCT_COUNT }, newTimer);
  readonly C5 = Array.from({ length: STRUCT_COUNT }, newCounter);

  readBit(ref: Ref): boolean {
    if (ref.kind === 'bit') return ((this.words[ref.file][ref.word] >> ref.bit) & 1) === 1;
    if (ref.kind === 'flag') {
      return ref.file === 'T4'
        ? this.T4[ref.index][ref.flag as TimerFlag]
        : this.C5[ref.index][ref.flag as CounterFlag];
    }
    return false;
  }

  writeBit(ref: Ref, on: boolean): void {
    if (ref.kind === 'bit') {
      const file = this.words[ref.file];
      if (on) file[ref.word] |= 1 << ref.bit;
      else file[ref.word] &= ~(1 << ref.bit);
    } else if (ref.kind === 'flag') {
      if (ref.file === 'T4') this.T4[ref.index][ref.flag as TimerFlag] = on;
      else this.C5[ref.index][ref.flag as CounterFlag] = on;
    }
  }

  readWord(ref: Ref): number {
    if (ref.kind === 'const') return ref.value;
    if (ref.kind === 'word') return this.words[ref.file][ref.word];
    if (ref.kind === 'member') return this[ref.file][ref.index][ref.member === 'PRE' ? 'pre' : 'acc'];
    return 0;
  }

  writeWord(ref: Ref, value: number): void {
    if (ref.kind === 'word') this.words[ref.file][ref.word] = value;
    else if (ref.kind === 'member') this[ref.file][ref.index][ref.member === 'PRE' ? 'pre' : 'acc'] = value;
  }
}
