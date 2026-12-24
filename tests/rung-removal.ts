import { expect, it } from 'vitest';
import { Bench } from '../src/labs/bench';
import { labById } from '../src/labs';
import { ladder } from './mnemonic';
import { ladderSolutions } from './solutions';

/** Rungs that only improve start-up or drive an extra light, so no auto-test depends on them. */
const OPTIONAL: Record<number, number[]> = { 6: [4], 20: [0] };

/** Removing any rung from a working program must make at least one auto-test fail. */
export function needsEveryRung(id: number): void {
  const lab = labById(id);
  if (lab.kind !== 'plc') return;
  const rungs = ladder(ladderSolutions[id]);
  rungs.forEach((_, skip) => {
    if (OPTIONAL[id]?.includes(skip)) return;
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
