/** Hardwired 24 VDC trainer: terminals, wires and a small resistive circuit solver. */

export type Wire = [string, string];

export interface RelayInputs {
  power: boolean;
  /** Green normally open pushbutton held. */
  s1: boolean;
  /** Red normally closed pushbutton held. */
  s2: boolean;
}

export interface RelayState {
  coil: boolean;
  green: boolean;
  red: boolean;
  /** +24 V is wired straight to 0 V, so the fuse opens. */
  short: boolean;
  /** The coil switches itself off through its own contact and never settles. */
  chatter: boolean;
  /** Volts on each terminal, or null where nothing connects it to the supply. */
  volts: Record<string, number | null>;
}

const LOADS = { coil: ['CR.A1', 'CR.A2'], green: ['GL.1', 'GL.2'], red: ['RL.1', 'RL.2'] } as const;
type LoadId = keyof typeof LOADS;
const PICKUP_VOLTS = 16;

export const TERMINALS: string[] = [
  'PS.+', 'PS.-', 'S1.3', 'S1.4', 'S2.1', 'S2.2',
  'CR.A1', 'CR.A2', 'CR.11', 'CR.12', 'CR.14', 'CR.21', 'CR.22', 'CR.24',
  'GL.1', 'GL.2', 'RL.1', 'RL.2',
];

/** Settle the circuit. `coilWas` matters: a seal-in contact keeps a relay pulled in. */
export function solveRelay(wires: Wire[], inputs: RelayInputs, coilWas: boolean, stuck?: boolean): RelayState {
  let coil = coilWas;
  let result = solveOnce(wires, inputs, stuck ?? coil);
  for (let i = 0; i < 4 && stuck === undefined && result.coil !== coil; i++) {
    coil = result.coil;
    result = solveOnce(wires, inputs, coil);
  }
  return { ...result, chatter: stuck === undefined && result.coil !== coil };
}

function solveOnce(wires: Wire[], inputs: RelayInputs, coil: boolean): RelayState {
  // Join terminals that metal connects: wires, closed buttons and closed contacts.
  const parent = new Map(TERMINALS.map((t) => [t, t]));
  const find = (t: string): string => {
    while (parent.get(t) !== t) t = parent.get(t)!;
    return t;
  };
  const join = (a: string, b: string) => parent.set(find(a), find(b));
  for (const [a, b] of wires) join(a, b);
  if (inputs.s1) join('S1.3', 'S1.4');
  if (!inputs.s2) join('S2.1', 'S2.2');
  join('CR.11', coil ? 'CR.14' : 'CR.12');
  join('CR.21', coil ? 'CR.24' : 'CR.22');

  const plus = find('PS.+');
  const minus = find('PS.-');
  const short = plus === minus;
  const live = inputs.power && !short;

  // Every load is one equal resistor. Relax node voltages until they settle; the network is tiny.
  const loads = Object.values(LOADS).map(([a, b]) => [find(a), find(b)] as const);
  const volts = new Map<string, number>([[minus, 0]]);
  if (live) volts.set(plus, 24);
  for (let i = 0; i < 60; i++) {
    for (const node of new Set(loads.flat())) {
      if (node === plus || node === minus) continue;
      const neighbours = loads
        .filter(([a, b]) => a !== b && (a === node || b === node))
        .map(([a, b]) => volts.get(a === node ? b : a))
        .filter((v) => v !== undefined);
      if (neighbours.length) volts.set(node, neighbours.reduce((sum, v) => sum + v, 0) / neighbours.length);
    }
  }

  const energized = (id: LoadId): boolean => {
    const [a, b] = LOADS[id].map((t) => volts.get(find(t)));
    return a !== undefined && b !== undefined && Math.abs(a - b) >= PICKUP_VOLTS;
  };
  return {
    coil: energized('coil'),
    green: energized('green'),
    red: energized('red'),
    short: short && inputs.power,
    chatter: false,
    volts: Object.fromEntries(TERMINALS.map((t) => [t, volts.get(find(t)) ?? null])),
  };
}
