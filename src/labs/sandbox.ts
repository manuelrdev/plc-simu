import { Conveyor } from '../sim/conveyor';
import { Tank } from '../sim/tank';
import { ESTOP, ESTOP_IN, EYES_IN, GREEN, GREEN_IN, LIGHTS_OUT, MOTOR_OUT, selector, selectorIn, SOLENOIDS_OUT, YELLOW_OUT } from './common';
import { controlLabs } from './control-labs';
import { roadLabs } from './road-labs';
import type { PlcLab } from './types';

/** Ids from here on are free workspaces without tests. Saved work uses these numbers, so never reuse one. */
export const FIRST_SANDBOX = 101;

const free = {
  kind: 'plc',
  requirements: [],
  teaches: [],
  concepts: [],
  steps: [],
  hints: [],
  tests: [],
  walkthrough: [],
} satisfies Partial<PlcLab>;

const RED = { id: 'red', kind: 'button', label: 'RED PB', color: 'red' } as const;
const RED_IN = { address: 'I:0/4', symbol: 'RED PB (NO)', key: 'red' };
const machine = ({ rig, devices, inputs, outputs, createProcess }: PlcLab) => ({ rig, devices, inputs, outputs, createProcess });
const from = (labs: PlcLab[], id: number) => machine(labs.find((l) => l.id === id)!);

/** One free workspace per machine. */
export const SANDBOXES: PlcLab[] = [
  {
    ...free,
    id: 101,
    rig: 'trainer',
    title: 'Generic I/O trainer',
    objective: 'Eight inputs and six lamps with no machine attached. The best place to try out a single instruction.',
    devices: [
      ESTOP,
      ...(['PB 1', 'PB 2', 'PB 3', 'PB 4'] as const).map((label, i) => ({ id: `pb${i + 1}`, kind: 'button' as const, label, color: 'blue' as const })),
      ...(['SWITCH 1', 'SWITCH 2', 'SWITCH 3'] as const).map((label, i) => ({ id: `sw${i + 1}`, kind: 'switch' as const, label })),
    ],
    inputs: [
      ESTOP_IN,
      ...[1, 2, 3, 4].map((n) => ({ address: `I:0/${n}`, symbol: `PB ${n} (NO)`, key: `pb${n}` })),
      ...[1, 2, 3].map((n) => ({ address: `I:0/${n + 4}`, symbol: `SWITCH ${n}`, key: `sw${n}` })),
    ],
    outputs: (['green', 'red', 'yellow', 'green', 'red', 'yellow'] as const).map((lamp, i) => ({
      address: `O:0/${i}`, symbol: `LAMP ${i + 1}`, key: `lamp${i + 1}`, lamp,
    })),
  },
  {
    ...free,
    id: 102,
    rig: 'conveyor',
    title: 'Conveyor and block dispenser',
    objective: 'The full conveyor: selector, two buttons, two photoeyes, three lights and both dispenser solenoids.',
    devices: [ESTOP, selector('LEFT', 'CENTER', 'RIGHT'), GREEN, RED],
    inputs: [ESTOP_IN, ...selectorIn('LEFT', 'RIGHT'), GREEN_IN, RED_IN, ...EYES_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT, YELLOW_OUT, ...SOLENOIDS_OUT],
    createProcess: () => new Conveyor(5),
  },
  {
    ...free,
    id: 103,
    rig: 'tank',
    title: 'Tank with three floats',
    objective: 'Water runs in and your program pumps it out. Bottom, middle and top floats, two lights and a selector.',
    devices: [ESTOP, selector('LEFT', 'CENTER', 'RIGHT'), GREEN, RED],
    inputs: [
      ESTOP_IN,
      { address: 'I:0/1', symbol: 'FLOAT TOP', key: 'top' },
      { address: 'I:0/2', symbol: 'FLOAT MIDDLE', key: 'middle' },
      { address: 'I:0/3', symbol: 'FLOAT BOTTOM', key: 'bottom' },
      { address: 'I:0/4', symbol: 'SEL LEFT', key: 'sel.L' },
      { address: 'I:0/5', symbol: 'SEL RIGHT', key: 'sel.R' },
      { address: 'I:0/6', symbol: 'GREEN PB (NO)', key: 'green' },
      { address: 'I:0/7', symbol: 'RED PB (NO)', key: 'red' },
    ],
    outputs: [{ address: 'O:0/0', symbol: 'DRAIN PUMP', key: 'pump1' }, ...LIGHTS_OUT, YELLOW_OUT],
    createProcess: () => new Tank({ kind: 'drain', floats: { bottom: 20, middle: 55, top: 85 }, valve: 0.6, level: 35 }),
  },
  { ...free, id: 104, title: 'Dual pumps', objective: 'Two pumps, a selector and three buttons.', ...from(controlLabs, 11) },
  { ...free, id: 105, title: 'Highway speed trap', objective: 'Two road sensors 150 ft apart, and vehicles that you send.', ...from(roadLabs, 19) },
  { ...free, id: 106, title: 'Traffic intersection', objective: 'Eight loops, four signals and a safety monitor.', ...from(roadLabs, 20) },
];
