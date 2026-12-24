import { parseAddress, type Ref } from './address';
import { instructions, type Instr, type LadderNode, type Rung } from './instructions';
import { Memory, type Counter, type Timer } from './memory';

export type PlcMode = 'PROG' | 'RUN' | 'STEP' | 'FAULT';

/** Power state of one ladder element, kept for live highlighting. */
export interface Flow {
  in: boolean;
  out: boolean;
  /** The element's own condition, whether or not power reaches it. */
  on: boolean;
}

const FIRST_PASS = parseAddress('S:1/15')!;
const OVERFLOW = parseAddress('S:5/0')!;
const MATH_LOW = parseAddress('S:13')!;
const MATH_HIGH = parseAddress('S:14')!;

const NO_REF: Ref = { kind: 'const', value: 0 };
const ref = (instr: Instr, i: number): Ref => parseAddress(instr.args[i] ?? '') ?? NO_REF;

/** MicroLogix 1100 style processor: executes rungs top to bottom, left to right. */
export class Plc {
  mem = new Memory();
  mode: PlcMode = 'PROG';
  fault = '';
  scans = 0;
  readonly flow = new Map<string, Flow>();
  private rungs: Rung[] = [];
  private clock = 0;

  get running(): boolean {
    return this.mode === 'RUN' || this.mode === 'STEP';
  }

  /** Load a program and enter RUN or STEP. The caller validates first. */
  start(rungs: Rung[], mode: 'RUN' | 'STEP'): void {
    this.rungs = rungs;
    this.mode = mode;
    this.fault = '';
    this.scans = 0;
    this.flow.clear();
    this.mem.writeBit(OVERFLOW, false);
    for (const rung of rungs) for (const instr of instructions(rung.nodes)) this.prescan(instr);
  }

  /** Leave run. Outputs drop out, but latched bits and data are retained. */
  stop(): void {
    this.mode = 'PROG';
    this.fault = '';
    this.flow.clear();
  }

  clearMemory(): void {
    this.mem = new Memory();
  }

  /** Execute one program scan covering `dt` milliseconds. Inputs must already be in the image. */
  scan(dt: number): void {
    if (!this.running) return;
    this.clock += dt;
    this.mem.writeBit(FIRST_PASS, this.scans === 0);
    for (const rung of this.rungs) {
      this.series(rung.nodes, true);
      if (!this.running) return;
    }
    this.scans++;
    if (this.mem.readBit(OVERFLOW)) {
      this.trip('0020h: a math result did not fit in 16 bits, or something was divided by zero.');
    }
  }

  private trip(message: string): void {
    this.mode = 'FAULT';
    this.fault = message;
  }

  /** Go-to-run pass: put instructions in a safe state so nothing fires by accident on scan one. */
  private prescan(instr: Instr): void {
    const a = ref(instr, 0);
    switch (instr.op) {
      case 'OTE':
        this.mem.writeBit(a, false);
        break;
      case 'ONS':
        this.mem.writeBit(a, true);
        break;
      case 'OSR':
        this.mem.writeBit(a, true);
        this.mem.writeBit(ref(instr, 1), false);
        break;
      case 'TON':
      case 'TOF':
      case 'RTO': {
        const t = this.timer(instr);
        t.base = Number(instr.args[1]) * 1000;
        t.pre = this.mem.readWord(ref(instr, 2));
        t.EN = t.TT = false;
        t.last = this.clock;
        if (instr.op !== 'RTO') {
          t.acc = instr.op === 'TOF' ? t.pre : 0;
          t.DN = false;
          t.rest = 0;
        }
        break;
      }
      case 'CTU':
      case 'CTD': {
        const c = this.counter(instr);
        c.pre = this.mem.readWord(ref(instr, 1));
        c[instr.op === 'CTU' ? 'CU' : 'CD'] = true;
        c.DN = c.acc >= c.pre;
        break;
      }
    }
  }

  private timer(instr: Instr): Timer {
    const r = ref(instr, 0);
    return this.mem.T4[r.kind === 'struct' ? r.index : 0];
  }

  private counter(instr: Instr): Counter {
    const r = ref(instr, 0);
    return this.mem.C5[r.kind === 'struct' ? r.index : 0];
  }

  private series(nodes: LadderNode[], power: boolean): boolean {
    for (const node of nodes) {
      const before = power;
      let on: boolean;
      if (node.kind === 'instr') {
        on = this.execute(node, before);
        power = before && on;
      } else {
        // Every path is scanned; no short-circuiting.
        power = false;
        for (const path of node.paths) power = this.series(path, before) || power;
        on = power;
      }
      this.flow.set(node.id, { in: before, out: power, on });
    }
    return power;
  }

  /** Run one instruction. Returns its own truth; outputs pass the rung state through. */
  private execute(instr: Instr, power: boolean): boolean {
    const { mem } = this;
    const a = ref(instr, 0);
    const word = (i: number) => mem.readWord(ref(instr, i));

    switch (instr.op) {
      case 'XIC':
        return mem.readBit(a);
      case 'XIO':
        return !mem.readBit(a);
      case 'ONS': {
        const fire = power && !mem.readBit(a);
        mem.writeBit(a, power);
        return fire;
      }
      case 'EQU':
        return word(0) === word(1);
      case 'NEQ':
        return word(0) !== word(1);
      case 'LES':
        return word(0) < word(1);
      case 'LEQ':
        return word(0) <= word(1);
      case 'GRT':
        return word(0) > word(1);
      case 'GEQ':
        return word(0) >= word(1);
      case 'LIM': {
        const [low, test, high] = [word(0), word(1), word(2)];
        return low <= high ? test >= low && test <= high : test >= low || test <= high;
      }

      case 'OTE':
        mem.writeBit(a, power);
        return power;
      case 'OTL':
        if (power) mem.writeBit(a, true);
        return power;
      case 'OTU':
        if (power) mem.writeBit(a, false);
        return power;
      case 'OSR':
        mem.writeBit(ref(instr, 1), power && !mem.readBit(a));
        mem.writeBit(a, power);
        return power;

      case 'TON':
      case 'TOF':
      case 'RTO':
        this.runTimer(this.timer(instr), instr.op, power);
        return power;
      case 'CTU':
      case 'CTD':
        this.runCounter(this.counter(instr), instr.op, power);
        return power;
      case 'RES':
        if (power && a.kind === 'struct') {
          if (a.file === 'T4') Object.assign(mem.T4[a.index], { acc: 0, rest: 0, EN: false, TT: false, DN: false });
          else Object.assign(mem.C5[a.index], { acc: 0, CU: false, CD: false, DN: false, OV: false, UN: false });
        }
        return power;

      case 'MOV':
        if (power) mem.writeWord(ref(instr, 1), word(0));
        return power;
      case 'ADD':
        if (power) this.store(ref(instr, 2), word(0) + word(1));
        return power;
      case 'SUB':
        if (power) this.store(ref(instr, 2), word(0) - word(1));
        return power;
      case 'MUL':
        if (power) {
          const product = word(0) * word(1);
          this.setMathRegister(product & 0xffff, product >> 16);
          this.store(ref(instr, 2), product);
        }
        return power;
      case 'DIV':
        if (power) this.divide(word(0), word(1), ref(instr, 2));
        return power;
    }
  }

  private runTimer(t: Timer, op: 'TON' | 'TOF' | 'RTO', power: boolean): void {
    if (t.pre < 0 || t.acc < 0) {
      this.trip('0034h: a timer has a negative preset or accumulator.');
      return;
    }
    if (op === 'TOF') {
      if (power) {
        t.acc = 0;
        t.rest = 0;
        t.last = this.clock;
        t.TT = false;
        t.DN = true;
      } else if (t.DN) {
        this.accumulate(t);
        t.DN = t.TT = t.acc < t.pre;
      }
      t.EN = power;
      return;
    }
    if (power) {
      if (!t.EN) t.last = this.clock;
      this.accumulate(t);
      t.DN = t.acc >= t.pre;
      t.TT = !t.DN;
    } else {
      t.TT = false;
      if (op === 'TON') {
        t.acc = 0;
        t.rest = 0;
        t.DN = false;
      }
    }
    t.EN = power;
  }

  private accumulate(t: Timer): void {
    t.rest += this.clock - t.last;
    t.last = this.clock;
    const ticks = Math.floor(t.rest / t.base);
    t.rest -= ticks * t.base;
    if (t.acc < t.pre) t.acc = Math.min(t.acc + ticks, t.pre);
  }

  private runCounter(c: Counter, op: 'CTU' | 'CTD', power: boolean): void {
    const edge = op === 'CTU' ? 'CU' : 'CD';
    if (power && !c[edge]) {
      c.acc += op === 'CTU' ? 1 : -1;
      if (c.acc > 32767) {
        c.acc = -32768;
        c.OV = true;
      } else if (c.acc < -32768) {
        c.acc = 32767;
        c.UN = true;
      }
    }
    c[edge] = power;
    c.DN = c.acc >= c.pre;
  }

  private store(dest: Ref, value: number): void {
    const clamped = Math.max(-32768, Math.min(32767, value));
    if (clamped !== value) this.mem.writeBit(OVERFLOW, true);
    this.mem.writeWord(dest, clamped);
  }

  private divide(a: number, b: number, dest: Ref): void {
    if (b === 0) {
      this.mem.writeBit(OVERFLOW, true);
      this.mem.writeWord(dest, 32767);
      return;
    }
    this.setMathRegister(a % b, Math.trunc(a / b));
    const quotient = a / b;
    this.store(dest, Math.sign(quotient) * Math.round(Math.abs(quotient)));
  }

  /** S:13 and S:14 hold the 32-bit product, or the remainder and unrounded quotient. */
  private setMathRegister(low: number, high: number): void {
    this.mem.writeWord(MATH_LOW, low);
    this.mem.writeWord(MATH_HIGH, high);
  }
}
