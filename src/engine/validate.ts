import { normalizeAddress, operandError, parseAddress } from './address';
import { hasOutput, instructions, OPS, type Instr, type LadderNode, type Rung } from './instructions';

export interface Issue {
  level: 'error' | 'warning';
  message: string;
  rung: number;
  nodeId?: string;
}

/**
 * Check a program the way RSLogix "Verify Project" does, in plain English.
 * `wired` lists the physical I/O this lab has, to catch addresses nothing is connected to.
 */
export function validate(rungs: Rung[], wired?: ReadonlySet<string>): Issue[] {
  const issues: Issue[] = [];
  const uses = new Map<string, { op: Instr['op']; rung: number; instr: Instr }[]>();

  rungs.forEach((rung, r) => {
    const add = (level: Issue['level'], message: string, nodeId?: string) =>
      issues.push({ level, message, rung: r, nodeId });

    if (rung.nodes.length === 0) {
      add('warning', 'This rung is empty, so it does nothing.');
      return;
    }
    checkShape(rung.nodes, true, add);

    for (const instr of instructions(rung.nodes)) {
      OPS[instr.op].params.forEach((param, i) => {
        const text = instr.args[i] ?? '';
        const error = operandError(text, param.type);
        if (error) add('error', `${instr.op} ${param.label} ${error}`, instr.id);
        const address = normalizeAddress(text);
        const parsed = parseAddress(text);
        if (!error && wired && parsed?.kind === 'bit' && (parsed.file === 'I' || parsed.file === 'O') && !wired.has(address)) {
          add('warning', `Nothing is wired to ${address} in this lab. Check the I/O table.`, instr.id);
        }
        if (!error && param.type !== 'base' && param.type !== 'preset') {
          const list = uses.get(address) ?? [];
          list.push({ op: instr.op, rung: r, instr });
          uses.set(address, list);
        }
      });
    }
  });

  for (const [address, list] of uses) {
    const having = (...ops: Instr['op'][]) => list.filter((u) => ops.includes(u.op));
    const warn = (use: (typeof list)[number], message: string) =>
      issues.push({ level: 'warning', message, rung: use.rung, nodeId: use.instr.id });

    const coils = having('OTE');
    if (coils.length > 1) {
      const where = [...new Set(coils.map((u) => u.rung))].join(' and ');
      warn(
        coils[1],
        `OTE on ${address} is used ${coils.length} times (rung ${where}). This is a double-coil conflict: the last one scanned wins. Combine the conditions onto one rung with branches.`,
      );
    }
    const latches = having('OTL');
    if (latches.length && !having('OTU').length) {
      warn(latches[0], `${address} is latched with OTL but never unlatched with OTU, so it can never turn off.`);
    }
    if (coils.length && having('OTL', 'OTU').length) {
      warn(coils[0], `${address} is driven by both OTE and a latch. The OTE overwrites it on every scan. Use one method.`);
    }
    const timers = having('TON', 'TOF', 'RTO');
    if (timers.length > 1) warn(timers[1], `${address} is used by ${timers.length} timer instructions. Give each timer its own number.`);
    if (having('TOF').length && having('RES').length) {
      warn(having('RES')[0], `RES on ${address} is unsafe because it is a TOF. A TOF resets itself when its rung goes true.`);
    }
    if (having('RTO').length && !having('RES').length) {
      warn(having('RTO')[0], `${address} is an RTO with no RES, so its accumulator never clears.`);
    }
    const counters = having('CTU', 'CTD');
    if (new Set(counters.map((u) => Number(u.instr.args[1]))).size > 1) {
      warn(counters[1], `${address} has different presets on its counter instructions. They share one preset, so the last one wins.`);
    }
    const oneShots = list.filter((u) => (u.op === 'ONS' || u.op === 'OSR') && normalizeAddress(u.instr.args[0]) === address);
    if (oneShots.length > 1) warn(oneShots[1], `${address} is the storage bit for more than one one-shot. Give each its own bit.`);
  }

  return issues.sort((a, b) => a.rung - b.rung);
}

/** Outputs must finish a rung, and every path that reaches the right rail needs one. */
function checkShape(
  nodes: LadderNode[],
  toRail: boolean,
  add: (level: Issue['level'], message: string, nodeId?: string) => void,
): void {
  nodes.forEach((node, i) => {
    const last = i === nodes.length - 1;
    if (hasOutput(node) && !(last && toRail)) {
      add('error', 'An output must be the last thing on its path. To drive two outputs from one rung, put them on parallel branches.', node.id);
    }
    if (node.kind === 'branch') {
      const outputs = last && toRail && hasOutput(node);
      for (const path of node.paths) {
        if (path.length === 0 && !outputs) {
          add('warning', 'This branch has an empty path. It acts like a jumper wire, so the branch is always true.', node.id);
        }
        if (outputs || path.length > 0) checkShape(path, outputs, add);
      }
    }
  });
  if (toRail && !(nodes.length && hasOutput(nodes[nodes.length - 1]))) {
    add('error', 'This path has no output. Every rung must end in an output such as OTE, TON or CTU.');
  }
}
