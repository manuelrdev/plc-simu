import { newId, newInstr, newRung, OPS, type LadderNode, type Op, type Rung } from '../src/engine/instructions';

/**
 * Build rungs from RSLogix-style text, one rung per line. Branches use BST / NXB / BND.
 * Operands follow the instruction, separated by spaces.
 */
export function ladder(text: string): Rung[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [code, comment] = line.split('//').map((s) => s.trim());
      const words = code.split(/\s+/);
      const series = (): LadderNode[] => {
        const nodes: LadderNode[] = [];
        while (words.length && words[0] !== 'NXB' && words[0] !== 'BND') {
          const word = words.shift()!;
          if (word === 'BST') {
            const paths = [series()];
            while (words.shift() === 'NXB') paths.push(series());
            nodes.push({ kind: 'branch', id: newId(), paths });
          } else {
            const op = word as Op;
            nodes.push(newInstr(op, words.splice(0, OPS[op].params.length)));
          }
        }
        return nodes;
      };
      return newRung(series(), comment ?? '');
    });
}
