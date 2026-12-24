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
  /** Terminals that metal joins right now share the same name here. */
  node: Record<string, string>;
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

/** Pairs of terminals that closed contacts join. */
const closedContacts = (inputs: RelayInputs, coil: boolean): Wire[] => [
  ...(inputs.s1 ? [['S1.3', 'S1.4'] satisfies Wire] : []),
  ...(inputs.s2 ? [] : [['S2.1', 'S2.2'] satisfies Wire]),
  ['CR.11', coil ? 'CR.14' : 'CR.12'],
  ['CR.21', coil ? 'CR.24' : 'CR.22'],
];

/** Group terminals that links join. Returns the name of a terminal's group. */
function group(links: Wire[]): (terminal: string) => string {
  const parent = new Map(TERMINALS.map((t) => [t, t]));
  const find = (t: string): string => {
    while (parent.get(t) !== t) t = parent.get(t)!;
    return t;
  };
  for (const [a, b] of links) parent.set(find(a), find(b));
  return find;
}

/** What a wire is for, judged by the wiring alone, so its colour does not change while buttons move. */
export type WireRole = 'plus' | 'minus' | 'switched' | 'floating';

export function wireRoles(wires: Wire[], volts: RelayState['volts']): WireRole[] {
  const find = group(wires);
  return wires.map(([a]) => {
    if (find(a) === find('PS.+')) return 'plus';
    if (find(a) === find('PS.-')) return 'minus';
    return volts[a] === null ? 'floating' : 'switched';
  });
}

const WIRE_OHMS = 0.01;
const LOAD_OHMS = 100;

/** Amperes in each wire, positive from its first terminal to its second. Zero while nothing conducts. */
export function wireCurrents(wires: Wire[], inputs: RelayInputs, state: RelayState): number[] {
  if (!inputs.power || state.short) return wires.map(() => 0);
  // Nodal analysis: every terminal is a node, and wires have a little resistance so current can be split between them.
  const n = TERMINALS.length;
  const index = new Map(TERMINALS.map((t, i) => [t, i]));
  const m: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j ? 1e-9 : 0)));
  const resistor = ([a, b]: readonly [string, string], ohms: number) => {
    const [i, j] = [index.get(a)!, index.get(b)!];
    m[i][i] += 1 / ohms;
    m[j][j] += 1 / ohms;
    m[i][j] -= 1 / ohms;
    m[j][i] -= 1 / ohms;
  };
  for (const link of [...wires, ...closedContacts(inputs, state.coil)]) resistor(link, WIRE_OHMS);
  for (const load of Object.values(LOADS)) resistor(load, LOAD_OHMS);
  for (const [terminal, volts] of [['PS.+', 24], ['PS.-', 0]] as const) {
    const i = index.get(terminal)!;
    m[i] = m[i].map((_, j) => (j === i ? 1 : j === n ? volts : 0));
  }
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let row = 0; row < n; row++) {
      if (row === col || m[row][col] === 0) continue;
      const factor = m[row][col] / m[col][col];
      for (let k = col; k <= n; k++) m[row][k] -= factor * m[col][k];
    }
  }
  const volts = m.map((row, i) => row[n] / row[i]);
  return wires.map(([a, b]) => {
    const amps = (volts[index.get(a)!] - volts[index.get(b)!]) / WIRE_OHMS;
    return Math.abs(amps) > 0.001 ? amps : 0;
  });
}

function solveOnce(wires: Wire[], inputs: RelayInputs, coil: boolean): RelayState {
  const find = group([...wires, ...closedContacts(inputs, coil)]);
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
    node: Object.fromEntries(TERMINALS.map((t) => [t, find(t)])),
  };
}
