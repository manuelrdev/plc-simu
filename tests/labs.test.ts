import { describe, expect, it } from 'vitest';
import { normalizeAddress, parseAddress } from '../src/engine/address';
import { validate } from '../src/engine/validate';
import { runTests } from '../src/labs/bench';
import { LABS } from '../src/labs';
import { ladder } from '../src/engine/mnemonic';
import { ladderSolutions, relaySolutions } from './solutions';

const failures = (id: number, work: Parameters<typeof runTests>[1]) =>
  runTests(LABS.find((l) => l.id === id)!, work).filter((r) => !r.pass).map((r) => `${r.name}: ${r.feedback}`);

describe('labs', () => {
  it('has experiments 1 to 20', () => {
    expect(LABS.map((l) => l.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  for (const lab of LABS) {
    describe(`#${lab.id} ${lab.title}`, () => {
      const rungs = ladder(ladderSolutions[lab.id] ?? '');
      const wires = relaySolutions[lab.id] ?? [];

      it('is solvable', () => expect(failures(lab.id, { rungs, wires })).toEqual([]));
      it('fails an empty program', () => expect(failures(lab.id, { rungs: [], wires: [] })).not.toEqual([]));

      if (lab.kind !== 'plc') return;
      const wired = [...lab.inputs, ...lab.outputs];

      it('has a consistent I/O table', () => {
        for (const point of wired) {
          expect(parseAddress(point.address)?.kind).toBe('bit');
          expect(normalizeAddress(point.address)).toBe(point.address);
        }
        expect(new Set(wired.map((p) => p.address)).size).toBe(wired.length);
      });
      it('has a solution with no verify errors or warnings', () => {
        expect(validate(rungs, new Set(wired.map((p) => p.address)))).toEqual([]);
      });
    });
  }
});

describe('auto-test feedback catches typical mistakes', () => {
  const feedback = (id: number, text: string) => failures(id, { rungs: ladder(text), wires: [] }).join('\n');

  it('XIO on an NC E-stop', () => {
    expect(feedback(6, 'XIO I:0/0 BST XIC I:0/3 NXB XIC O:0/0 BND OTE O:0/0')).toContain('does not keep running after green is tapped');
  });
  it('a float wired straight to the pump chatters', () => {
    expect(feedback(15, 'XIC I:0/0 XIC I:0/1 XIC I:0/5 OTE O:0/0')).toContain('chattering');
  });
  it('conflicting greens', () => {
    expect(feedback(20, 'XIO I:0/15 BST OTE O:0/2 NXB OTE O:0/8 BND')).toContain('CRASH RISK');
  });
  it('a program that faults the processor', () => {
    expect(feedback(19, 'XIC I:0/0 DIV 1 N7:9 N7:1')).toContain('faulted');
  });
  it('a direct short in the relay lab', () => {
    const [result] = runTests(LABS[0], { rungs: [], wires: [['PS.+', 'PS.-']] });
    expect(result.feedback).toContain('short circuit');
  });
});
