import { describe, expect, it } from 'vitest';
import { normalizeAddress, operandError, parseAddress } from '../src/engine/address';
import { Plc } from '../src/engine/plc';
import { validate } from '../src/engine/validate';
import { labById } from '../src/labs';
import type { PlcLab } from '../src/labs/types';
import { solveRelay } from '../src/sim/relay';
import { Simulation } from '../src/sim/simulation';
import { ladder } from '../src/engine/mnemonic';

/** A running processor with shorthand access to bits and words. */
function rig(text: string) {
  const plc = new Plc();
  plc.start(ladder(text), 'RUN');
  return {
    plc,
    set: (address: string, on: boolean) => plc.mem.writeBit(parseAddress(address)!, on),
    bit: (address: string) => plc.mem.readBit(parseAddress(address)!),
    word: (address: string) => plc.mem.readWord(parseAddress(address)!),
    put: (address: string, value: number) => plc.mem.writeWord(parseAddress(address)!, value),
    scan: (count = 1) => {
      for (let i = 0; i < count; i++) plc.scan(10);
    },
  };
}

describe('addresses', () => {
  it('normalizes equivalent spellings', () => {
    expect(normalizeAddress('i:0.0/3')).toBe('I:0/3');
    expect(normalizeAddress('B3/17')).toBe('B3:1/1');
    expect(normalizeAddress('t4:0.dn')).toBe('T4:0/DN');
    expect(normalizeAddress('C5:1/ACC')).toBe('C5:1.ACC');
  });
  it('rejects out-of-range and malformed addresses', () => {
    for (const bad of ['I:0/16', 'I:1/0', 'B3:16/0', 'T4:32', 'C5:0/TT', 'N7:32', '40000', 'X', '']) {
      expect(parseAddress(bad), bad).toBeNull();
    }
  });
  it('explains operand mistakes', () => {
    expect(operandError('I:0/0', 'coil')).toContain('is an input');
    expect(operandError('T4:0', 'bit')).toContain('T4:0/DN');
    expect(operandError('N7:0', 'coil')).toContain('N7:0/0');
    expect(operandError('5', 'dest')).toContain('word address');
    expect(operandError('T4:0/DN', 'bit')).toBeNull();
  });
});

describe('bit instructions', () => {
  it('evaluates nested branches', () => {
    const r = rig('XIC I:0/0 BST XIC I:0/1 BST XIC I:0/2 NXB XIC I:0/3 BND NXB XIC I:0/4 BND OTE O:0/0');
    const cases: [string[], boolean][] = [
      [['0'], false], [['0', '1'], false], [['0', '1', '2'], true], [['0', '1', '3'], true], [['0', '4'], true], [['4'], false],
    ];
    for (const [on, expected] of cases) {
      for (let i = 0; i < 5; i++) r.set(`I:0/${i}`, on.includes(String(i)));
      r.scan();
      expect(r.bit('O:0/0'), on.join()).toBe(expected);
    }
  });
  it('latches, and keeps the latch through a mode change', () => {
    const r = rig('XIC I:0/0 OTL B3:0/0\nXIC I:0/1 OTU B3:0/0');
    r.set('I:0/0', true);
    r.scan();
    r.set('I:0/0', false);
    r.scan();
    r.plc.stop();
    r.plc.start(ladder('XIC B3:0/0 OTE O:0/0'), 'RUN');
    r.scan();
    expect(r.bit('O:0/0')).toBe(true);
  });
  it('ONS and OSR fire for one scan per rising edge', () => {
    const r = rig('XIC I:0/0 ONS B3:0/0 ADD N7:0 1 N7:0\nXIC I:0/0 OSR B3:0/1 B3:0/2\nXIC B3:0/2 ADD N7:1 1 N7:1');
    r.scan();
    for (let press = 0; press < 3; press++) {
      r.set('I:0/0', true);
      r.scan(5);
      r.set('I:0/0', false);
      r.scan(5);
    }
    expect([r.word('N7:0'), r.word('N7:1')]).toEqual([3, 3]);
  });
  it('sets the first pass bit for one scan', () => {
    const r = rig('XIC S:1/15 ADD N7:0 1 N7:0');
    r.scan(3);
    expect(r.word('N7:0')).toBe(1);
  });
});

describe('timers', () => {
  it('TON times, holds DN and resets', () => {
    const r = rig('XIC I:0/0 TON T4:0 0.01 50');
    r.set('I:0/0', true);
    r.scan(50);
    expect([r.word('T4:0.ACC'), r.bit('T4:0/TT'), r.bit('T4:0/DN')]).toEqual([49, true, false]);
    r.scan();
    expect([r.word('T4:0.ACC'), r.bit('T4:0/TT'), r.bit('T4:0/DN')]).toEqual([50, false, true]);
    r.set('I:0/0', false);
    r.scan();
    expect([r.word('T4:0.ACC'), r.bit('T4:0/EN'), r.bit('T4:0/DN')]).toEqual([0, false, false]);
  });
  it('supports all three time bases', () => {
    const r = rig('TON T4:0 1.0 9\nTON T4:1 0.01 900\nTON T4:2 0.001 9000');
    r.scan(201);
    expect([0, 1, 2].map((n) => r.word(`T4:${n}.ACC`))).toEqual([2, 200, 2000]);
  });
  it('TOF starts idle and holds DN after the rung drops', () => {
    const r = rig('XIC I:0/0 TOF T4:0 0.01 20');
    r.scan(5);
    expect(r.bit('T4:0/DN')).toBe(false);
    r.set('I:0/0', true);
    r.scan(5);
    r.set('I:0/0', false);
    r.scan(19);
    expect([r.bit('T4:0/DN'), r.bit('T4:0/TT')]).toEqual([true, true]);
    r.scan();
    expect([r.bit('T4:0/DN'), r.bit('T4:0/TT')]).toEqual([false, false]);
  });
  it('RTO keeps its accumulator until RES', () => {
    const r = rig('XIC I:0/0 RTO T4:0 0.01 30\nXIC I:0/1 RES T4:0');
    for (let i = 0; i < 2; i++) {
      r.set('I:0/0', true);
      r.scan(11);
      r.set('I:0/0', false);
      r.scan(50);
    }
    expect(r.word('T4:0.ACC')).toBe(20);
    r.set('I:0/1', true);
    r.scan();
    expect(r.word('T4:0.ACC')).toBe(0);
  });
  it('faults on a negative preset', () => {
    const r = rig('MOV -5 T4:0.PRE\nTON T4:0 1.0 5');
    r.scan();
    expect(r.plc.mode).toBe('FAULT');
    expect(r.plc.fault).toContain('0034h');
  });
});

describe('counters', () => {
  it('counts rising edges up and down', () => {
    const r = rig('XIC I:0/0 CTU C5:0 2\nXIC I:0/1 CTD C5:0 2');
    const pulse = (address: string) => {
      r.set(address, true);
      r.scan(3);
      r.set(address, false);
      r.scan(3);
    };
    r.scan();
    pulse('I:0/0');
    expect([r.word('C5:0.ACC'), r.bit('C5:0/DN')]).toEqual([1, false]);
    pulse('I:0/0');
    pulse('I:0/0');
    expect([r.word('C5:0.ACC'), r.bit('C5:0/DN')]).toEqual([3, true]);
    pulse('I:0/1');
    pulse('I:0/1');
    expect([r.word('C5:0.ACC'), r.bit('C5:0/DN')]).toEqual([1, false]);
  });
  it('wraps with OV and UN', () => {
    const r = rig('XIC I:0/0 CTU C5:0 5\nXIC I:0/1 CTD C5:1 5');
    r.scan();
    r.put('C5:0.ACC', 32767);
    r.put('C5:1.ACC', -32768);
    r.set('I:0/0', true);
    r.set('I:0/1', true);
    r.scan();
    expect([r.word('C5:0.ACC'), r.bit('C5:0/OV')]).toEqual([-32768, true]);
    expect([r.word('C5:1.ACC'), r.bit('C5:1/UN')]).toEqual([32767, true]);
  });
  it('does not count a rung that is already true at start', () => {
    const r = rig('CTU C5:0 5');
    r.scan(3);
    expect(r.word('C5:0.ACC')).toBe(0);
  });
});

describe('compare and math', () => {
  it('compares', () => {
    const r = rig(
      ['EQU', 'NEQ', 'LES', 'LEQ', 'GRT', 'GEQ'].map((op, i) => `${op} N7:0 5 OTE B3:0/${i}`).join('\n') +
        '\nLIM 3 N7:0 6 OTE B3:0/6\nLIM 6 N7:0 3 OTE B3:0/7',
    );
    const at = (value: number) => {
      r.put('N7:0', value);
      r.scan();
      return Array.from({ length: 8 }, (_, i) => Number(r.bit(`B3:0/${i}`))).join('');
    };
    expect(at(5)).toBe('10010110');
    expect(at(2)).toBe('01110001');
    expect(at(6)).toBe('01001111');
  });
  it('does arithmetic with rounding division', () => {
    const r = rig('ADD 7 -2 N7:0\nSUB 7 9 N7:1\nMUL 6 7 N7:2\nDIV 7 2 N7:3\nDIV -7 2 N7:4\nDIV 10 3 N7:5');
    r.scan();
    expect([0, 1, 2, 3, 4, 5].map((n) => r.word(`N7:${n}`))).toEqual([5, -2, 42, 4, -4, 3]);
    expect([r.word('S:13'), r.word('S:14')]).toEqual([1, 3]);
  });
  it('faults on overflow and divide by zero, and clears on restart', () => {
    for (const code of ['MUL 300 300 N7:0', 'DIV 1 0 N7:0']) {
      const r = rig(code);
      r.scan();
      expect(r.plc.mode, code).toBe('FAULT');
      r.plc.stop();
      r.plc.start([], 'RUN');
      r.scan();
      expect(r.plc.mode).toBe('RUN');
    }
  });
});

describe('verify', () => {
  const messages = (text: string) => validate(ladder(text)).map((i) => `${i.level}: ${i.message}`).join('\n');

  it('accepts parallel outputs', () => {
    expect(messages('XIC I:0/0 BST OTE O:0/0 NXB XIC I:0/1 OTE O:0/1 BND')).toBe('');
  });
  it('rejects misplaced and missing outputs', () => {
    expect(messages('OTE O:0/0 XIC I:0/0')).toContain('last thing on its path');
    expect(messages('XIC I:0/0')).toContain('no output');
    expect(messages('BST OTE O:0/0 NXB XIC I:0/0 BND')).toContain('no output');
    expect(messages('BST OTE O:0/0 NXB XIC I:0/0 BND OTE O:0/1')).toContain('last thing on its path');
  });
  it('warns about beginner mistakes', () => {
    expect(messages('XIC I:0/0 OTE O:0/0\nXIC I:0/1 OTE O:0/0')).toContain('double-coil');
    expect(messages('XIC I:0/0 OTL O:0/0')).toContain('never unlatched');
    expect(messages('BST XIC I:0/0 NXB BND OTE O:0/0')).toContain('jumper');
    expect(messages('XIC I:0/0 TON T4:0 1.0 1\nXIC I:0/1 TON T4:0 1.0 1')).toContain('its own number');
  });
});

describe('simulation', () => {
  it('sees a tap that is shorter than one scan', () => {
    const sim = new Simulation(labById(6) as PlcLab);
    sim.plc.start(ladder('XIC I:0/3 CTU C5:0 5'), 'RUN');
    sim.tick();
    sim.setPressed('green', true);
    sim.setPressed('green', false);
    for (let i = 0; i < 20; i++) sim.tick();
    expect(sim.plc.mem.C5[0].acc).toBe(1);
    expect(sim.sense('green')).toBe(false);
  });
});

describe('relay solver', () => {
  const rest = { power: true, s1: false, s2: false };
  it('reports chatter when a coil opens its own feed', () => {
    const state = solveRelay([['PS.+', 'CR.11'], ['CR.12', 'CR.A1'], ['CR.A2', 'PS.-']], rest, false);
    expect(state.chatter).toBe(true);
  });
  it('keeps two lamps in series too dim to count as on', () => {
    const state = solveRelay([['PS.+', 'GL.1'], ['GL.2', 'RL.1'], ['RL.2', 'PS.-']], rest, false);
    expect([state.green, state.red]).toEqual([false, false]);
    expect(state.volts['GL.2']).toBeCloseTo(12, 0);
  });
});
