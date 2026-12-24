import { expect, it } from 'vitest';
import { Bench } from '../src/labs/bench';
import { labById } from '../src/labs';
import { ladder } from '../src/engine/mnemonic';
import { ladderSolutions } from './solutions';

/** Removing any rung from a working program must make at least one auto-test fail. */
export function needsEveryRung(id: number): void {
  const lab = labById(id);
  if (lab.kind !== 'plc') return;
  const rungs = ladder(ladderSolutions[id]);
  rungs.forEach((_, skip) => {
    it(`#${id} without rung ${skip}`, () => {
      const partial = rungs.filter((_, i) => i !== skip);
      const caught = lab.tests.some((test) => {
        try {
          test.run(new Bench(lab, partial));
          return false;
        } catch {
          return true;
        }
      });
      expect(caught).toBe(true);
    });
  });
}
