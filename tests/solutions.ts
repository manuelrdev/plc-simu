import { LABS } from '../src/labs';

/**
 * Reference answers used to prove that every lab can be solved.
 * They are the "Level 4" walkthroughs of the labs, so the tests also prove that those are right.
 */
export const ladderSolutions: Record<number, string> = Object.fromEntries(
  LABS.flatMap((lab) => (lab.kind === 'plc' ? [[lab.id, lab.walkthrough.map((w) => w.rung).join('\n')]] : [])),
);

export const relaySolutions = Object.fromEntries(
  LABS.flatMap((lab) => (lab.kind === 'relay' ? [[lab.id, lab.walkthrough.flatMap((w) => w.wires)]] : [])),
);
