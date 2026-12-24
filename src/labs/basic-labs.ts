import { Conveyor } from '../sim/conveyor';
import {
  checkEStop, ESTOP, ESTOP_IN, EYES_IN, GREEN, GREEN_IN, LIGHTS_OUT, MOTOR_OUT, RED, RED_IN, selector, selectorIn,
} from './common';
import type { Device, IoPoint, PlcLab } from './types';

const hmi = (id: string, label: string, color: Device['color']): Device => ({ id, kind: 'button', label, color, place: 'hmi' });
const lineStop = (n: number): Device => ({ id: `line${n}`, kind: 'estop', label: `E-STOP ${n}`, place: 'line' });
const ZONES = [1, 2, 3];

const base = {
  kind: 'plc',
  rig: 'conveyor',
  createProcess: () => new Conveyor(false),
} as const;

export const basicLabs: PlcLab[] = [
  {
    ...base,
    id: 4,
    title: 'First PLC Program: Jog the Conveyor',
    objective:
      'Write your first ladder program. The conveyor runs only while the green button is held. Now the wiring stays the same and the logic lives in the program.',
    requirements: [
      'The conveyor motor runs only while the green button is held.',
      'The green light is on whenever the motor is on.',
      'The red light is on whenever the motor is off.',
      'Pressing the E-stop stops the motor even if green is held.',
    ],
    devices: [ESTOP, GREEN],
    inputs: [ESTOP_IN, GREEN_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT.slice(0, 2)],
    concepts: [
      {
        title: 'The scan cycle',
        body: 'The PLC reads all inputs, solves the ladder from top to bottom, then writes all outputs. It repeats this many times per second. Use STEP mode to watch one scan at a time.',
      },
      {
        title: 'Why an NC E-stop uses XIC',
        body: 'XIC asks "is this bit 1?". The E-stop is wired normally closed, so its input is 1 while nobody is pressing it. XIC I:0/0 is therefore true when it is safe to run. If someone presses it, or the wire breaks, the bit goes to 0 and the rung goes false.',
      },
      {
        title: 'XIC and XIO read bits, not switches',
        body: 'XIC is true on a 1 and XIO is true on a 0. What makes the bit 1 or 0 is the wiring. Look at the input LED on the faceplate to see the bit.',
      },
    ],
    hints: [
      'Say it as a sentence: "If the E-stop is healthy AND green is pressed, THEN run the motor." AND means instructions in series.',
      'You need three rungs, one per output. The light rungs can look at the motor bit O:0/0 itself.',
      'Rung 0: XIC I:0/0, XIC I:0/3, OTE O:0/0. Rung 1 uses XIC O:0/0 to drive the green light. Rung 2 uses the opposite instruction to drive the red light.',
    ],
    tests: [
      {
        name: 'Motor jogs with the green button',
        run(b) {
          b.check(!b.on('motor'), 'The motor runs with no button pressed.');
          b.press('green');
          b.check(b.on('motor'), 'The motor does not run while the green button is held.');
          b.release('green');
          b.check(!b.on('motor'), 'The motor keeps running after green is released. A jog has no seal-in.');
        },
      },
      {
        name: 'E-stop overrides the green button',
        run(b) {
          b.press('green');
          b.check(b.on('motor'), 'The motor does not run while the green button is held.');
          b.press('estop');
          b.check(!b.on('motor'), 'The motor still runs with the E-stop pressed. Remember that I:0/0 is 1 when it is NOT pressed.');
        },
      },
      {
        name: 'Lights match the motor',
        run(b) {
          b.check(b.on('redLight') && !b.on('greenLight'), 'With the motor off, red should be on and green off.');
          b.press('green');
          b.check(b.on('greenLight') && !b.on('redLight'), 'With the motor on, green should be on and red off.');
        },
      },
    ],
  },
  {
    ...base,
    id: 5,
    title: 'Seal-In Start/Stop',
    objective:
      'Rebuild the hardwired start/stop circuit from Experiment 3 in ladder logic, so a tap on the green button keeps the conveyor running.',
    requirements: [
      'Tapping green starts the conveyor and it keeps running.',
      'Tapping the small red button stops it.',
      'The E-stop stops it, and releasing the E-stop does not restart it.',
      'If green and red are pressed together, stop wins.',
      'Green light while running, red light while stopped.',
    ],
    devices: [ESTOP, GREEN, RED],
    inputs: [ESTOP_IN, GREEN_IN, RED_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT.slice(0, 2)],
    concepts: [
      {
        title: 'How a seal-in works',
        body: 'Put an XIC of the output in a branch around the start button. On the first scan the button makes the rung true. On the next scan the output bit itself holds the rung true, so the button can be released.',
      },
      {
        title: 'NO stop button in a program',
        body: 'The small red button is normally open, so its bit is 0 at rest and 1 when pressed. The rung must be true at rest, so use XIO. Compare that with the NC E-stop, which uses XIC.',
      },
    ],
    hints: [
      'Begin with the jog rung from Experiment 4. What could keep the rung true after green is released?',
      'Select the green button contact and add a parallel branch around it. Stop conditions stay in series, outside the branch.',
      'XIC I:0/0, XIO I:0/4, then a branch with XIC I:0/3 on one path and XIC O:0/0 on the other, then OTE O:0/0.',
    ],
    tests: [
      {
        name: 'Green starts and seals in',
        run(b) {
          b.check(!b.on('motor'), 'The motor runs before green is pressed.');
          b.tap('green');
          b.run(1);
          b.check(b.on('motor'), 'The motor stops when green is released. Seal it in with a parallel XIC O:0/0.');
        },
      },
      {
        name: 'Red stops it, and stop wins',
        run(b) {
          b.tap('green');
          b.check(b.on('motor'), 'The motor does not start with green.');
          b.tap('red');
          b.check(!b.on('motor'), 'The motor does not stop when red is pressed.');
          b.press('red');
          b.press('green');
          b.check(!b.on('motor'), 'With both buttons held the motor runs. Keep the stop condition in series, outside the branch.');
        },
      },
      {
        name: 'E-stop stops it without auto-restart',
        run(b) {
          b.tap('green');
          checkEStop(b, 'motor', 'The conveyor');
        },
      },
      {
        name: 'Lights show running and stopped',
        run(b) {
          b.check(b.on('redLight') && !b.on('greenLight'), 'While stopped, red should be on and green off.');
          b.tap('green');
          b.check(b.on('greenLight') && !b.on('redLight'), 'While running, green should be on and red off.');
        },
      },
    ],
  },
  {
    ...base,
    id: 6,
    title: 'Selector Switch and Enable Bits',
    objective:
      'Give the conveyor three modes with the 3-position selector: JOG, OFF and RUN. Use internal B3 bits to keep each mode tidy.',
    requirements: [
      'Selector left (JOG): the motor runs only while green is held.',
      'Selector center (OFF): the motor never runs.',
      'Selector right (RUN): green starts and seals in, red stops.',
      'Leaving RUN stops the conveyor, and returning to RUN does not restart it.',
      'Green light while the motor is on. Yellow light while the selector is in JOG.',
      'The E-stop stops everything.',
    ],
    devices: [ESTOP, selector('JOG', 'OFF', 'RUN'), GREEN, RED],
    inputs: [ESTOP_IN, ...selectorIn('JOG', 'RUN'), GREEN_IN, RED_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT],
    data: [
      { address: 'B3:0/0', symbol: 'RUN ENABLE' },
      { address: 'B3:0/1', symbol: 'JOG ENABLE' },
    ],
    concepts: [
      {
        title: 'Three positions, two inputs',
        body: 'Left turns on I:0/1, right turns on I:0/2, and center turns on neither. You detect center as "not left and not right".',
      },
      {
        title: 'Internal bits',
        body: 'B3 bits are memory with no wire attached. Solve each mode on its own rung into a B3 bit, then combine them on one rung: motor = run enable OR jog enable. This avoids two OTEs on the same output.',
      },
    ],
    hints: [
      'Write the logic for each mode separately and let each one turn on its own B3 bit. Leave the motor for last.',
      'The run enable is a seal-in rung that seals around itself (B3:0/0), not around the motor. If it sealed around the motor, a jog would latch.',
      'B3:0/0 = E-stop, SEL RUN, not red, and (green or B3:0/0). B3:0/1 = E-stop, SEL JOG, green. Motor = B3:0/0 or B3:0/1.',
    ],
    tests: [
      {
        name: 'JOG runs only while held',
        run(b) {
          b.select('L');
          b.check(!b.on('motor'), 'In JOG the motor runs without green.');
          b.check(b.on('yellowLight'), 'The yellow light should be on in JOG.');
          b.press('green');
          b.check(b.on('motor') && b.on('greenLight'), 'In JOG, holding green should run the motor and light the green light.');
          b.release('green');
          b.check(!b.on('motor'), 'In JOG the motor sealed in. Seal around the run enable bit, not the motor output.');
        },
      },
      {
        name: 'OFF never runs',
        run(b) {
          b.select('C');
          b.press('green');
          b.check(!b.on('motor'), 'The motor runs with the selector in OFF.');
          b.check(!b.on('yellowLight'), 'The yellow light should only be on in JOG.');
        },
      },
      {
        name: 'RUN seals in and stops with red',
        run(b) {
          b.select('R');
          b.tap('green');
          b.check(b.on('motor'), 'In RUN the motor should stay on after green is tapped.');
          b.tap('red');
          b.check(!b.on('motor'), 'In RUN the red button should stop the motor.');
        },
      },
      {
        name: 'Changing mode drops the seal-in',
        run(b) {
          b.select('R');
          b.tap('green');
          b.check(b.on('motor'), 'In RUN the motor should stay on after green is tapped.');
          b.select('C');
          b.check(!b.on('motor'), 'Turning the selector to OFF should stop the motor.');
          b.select('R');
          b.check(!b.on('motor'), 'The motor restarts when the selector returns to RUN. The run enable should have dropped out.');
        },
      },
      {
        name: 'E-stop works in RUN',
        run(b) {
          b.select('R');
          b.tap('green');
          checkEStop(b, 'motor', 'The conveyor');
        },
      },
    ],
  },
  {
    ...base,
    id: 7,
    title: 'Photoeyes: Move One Block',
    objective:
      'Let the machine react to the product. A block placed at the entry photoeye starts the belt, and the belt stops when the block reaches the exit photoeye.',
    requirements: [
      'Selector right (AUTO): a block at PE1 starts the conveyor.',
      'The conveyor stops when the block reaches PE2, so the block stays on the belt.',
      'With a block sitting at PE2, a new block at PE1 does not start the belt.',
      'Selector out of AUTO, or E-stop pressed: the conveyor stops.',
      'Green light while running. Yellow light while a block waits at PE2.',
    ],
    devices: [ESTOP, selector('OFF', 'OFF', 'AUTO')],
    inputs: [ESTOP_IN, ...selectorIn('LEFT', 'AUTO'), ...EYES_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT],
    concepts: [
      {
        title: 'Sensors are just inputs',
        body: 'A photoeye bit is 1 while a block breaks the beam. PE1 only sees the block for a moment, so the program must remember that the belt should be running.',
      },
      {
        title: 'Two ways to remember',
        body: 'A seal-in branch forgets when its rung goes false. OTL and OTU set and clear a bit on separate rungs, and the bit holds its value in between, even through a mode change. If you latch, remember to unlatch on every stop condition.',
      },
    ],
    hints: [
      'This is start/stop again. PE1 plays the start button. Which sensor plays the stop button?',
      'PE2 must stop the belt when it is blocked. Its bit is 0 when clear, so which instruction is true when clear?',
      'XIC I:0/0, XIC I:0/2, XIO I:0/6, then a branch of XIC I:0/5 and XIC O:0/0, then OTE O:0/0. Two short rungs drive the lights.',
    ],
    tests: [
      {
        name: 'A block at PE1 starts the belt and stops at PE2',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.select('R');
          b.check(!b.on('motor'), 'The belt runs with no block on it.');
          belt.place();
          b.run(0.2);
          b.check(b.on('motor'), 'The belt does not start when a block is at PE1.');
          b.until(() => b.sim.sense('pe2'), 6, 'The block never reached PE2. The belt must keep running after the block leaves PE1.');
          b.run(0.2);
          b.check(!b.on('motor'), 'The belt does not stop when the block reaches PE2.');
          b.run(2);
          b.check(belt.fallen === 0 && b.sim.sense('pe2'), 'The block did not stay at PE2.');
        },
      },
      {
        name: 'A block at PE2 holds the belt',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.select('R');
          belt.place(66);
          belt.place();
          b.run(1);
          b.check(!b.on('motor'), 'The belt started although a block was still waiting at PE2.');
          b.check(b.on('yellowLight'), 'The yellow light should be on while a block waits at PE2.');
        },
      },
      {
        name: 'Mode switch and E-stop stop the belt',
        run(b) {
          const belt = b.machine<Conveyor>();
          belt.place();
          b.run(0.3);
          b.check(!b.on('motor'), 'The belt runs although the selector is not in AUTO.');
          b.select('R');
          b.run(1.5);
          b.check(b.on('motor') && b.on('greenLight'), 'In AUTO the motor and the green light should be on while the block travels.');
          checkEStop(b, 'motor', 'The conveyor');
          b.select('C');
          b.check(!b.on('motor'), 'The belt runs with the selector out of AUTO.');
        },
      },
    ],
  },
  {
    ...base,
    id: 8,
    title: 'HMI Bread Conveyor',
    objective:
      'A bakery conveyor has three operator stations. Each has a start and a stop button on the HMI touchscreen and a real E-stop on the line. Any station can start or stop the belt.',
    requirements: [
      'Any of the three HMI START buttons starts the conveyor and it keeps running.',
      'Any of the three HMI STOP buttons stops it.',
      'Any of the three physical NC E-stops stops it, with no restart on release.',
      'Green light while running, red light while stopped.',
    ],
    devices: [
      ...ZONES.map((n) => hmi(`start${n}`, `START ${n}`, 'green')),
      ...ZONES.map((n) => hmi(`stop${n}`, `STOP ${n}`, 'red')),
      ...ZONES.map(lineStop),
    ],
    inputs: [
      ...ZONES.map((n): IoPoint => ({ address: `I:0/${n - 1}`, symbol: `E-STOP ${n} (NC)`, key: `line${n}` })),
      ...ZONES.map((n): IoPoint => ({ address: `B3:0/${n - 1}`, symbol: `HMI START ${n}`, key: `start${n}` })),
      ...ZONES.map((n): IoPoint => ({ address: `B3:0/${n + 2}`, symbol: `HMI STOP ${n}`, key: `stop${n}` })),
    ],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT.slice(0, 2)],
    concepts: [
      {
        title: 'HMI buttons are B3 bits',
        body: 'A touchscreen has no wires to the input terminals. It writes bits in PLC memory over the network. In the program you use them just like inputs. A touch is 1 and no touch is 0.',
      },
      {
        title: 'OR starts, AND stops',
        body: 'Any start is enough, so starts go in parallel. Every stop must be healthy, so stops go in series.',
      },
      {
        title: 'Never put an E-stop on an HMI',
        body: 'A touchscreen can freeze or lose its connection. Emergency stops are always real, normally closed, hardwired devices.',
      },
    ],
    hints: [
      'It is the same seal-in rung as Experiment 5, just wider. Count the series contacts and the parallel paths before you start.',
      'Three XIC for the NC E-stops and three XIO for the HMI stops, all in series. Then one branch with four paths.',
      'The branch paths are XIC B3:0/0, XIC B3:0/1, XIC B3:0/2 and the seal-in XIC O:0/0.',
    ],
    tests: [
      {
        name: 'Every start button works',
        run(b) {
          for (const n of ZONES) {
            b.tap(`start${n}`);
            b.run(0.5);
            b.check(b.on('motor') && b.on('greenLight') && !b.on('redLight'), `HMI START ${n} should start the belt, keep it running and show the green light only.`);
            b.tap('stop1');
            b.check(!b.on('motor') && b.on('redLight') && !b.on('greenLight'), 'HMI STOP 1 should stop the belt and show the red light only.');
          }
        },
      },
      {
        name: 'Every stop button works',
        run(b) {
          for (const n of ZONES) {
            b.tap('start1');
            b.check(b.on('motor'), 'HMI START 1 does not start the belt.');
            b.tap(`stop${n}`);
            b.check(!b.on('motor'), `HMI STOP ${n} does not stop the belt.`);
          }
        },
      },
      {
        name: 'Every line E-stop works',
        run(b) {
          for (const n of ZONES) {
            b.tap('start2');
            b.check(b.on('motor'), 'The belt does not start with all three E-stops healthy.');
            b.press(`line${n}`);
            b.check(!b.on('motor'), `E-STOP ${n} does not stop the belt.`);
            b.release(`line${n}`);
            b.check(!b.on('motor'), `The belt restarts when E-STOP ${n} is released.`);
          }
        },
      },
    ],
  },
];
