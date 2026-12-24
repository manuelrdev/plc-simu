import { Conveyor } from '../sim/conveyor';
import { checkEStop, ESTOP, ESTOP_IN, EYES_IN, GREEN, GREEN_IN, LIGHTS_OUT, MOTOR_OUT } from './common';
import type { Device, IoPoint, PlcLab } from './types';

const hmi = (id: string, label: string, color: Device['color']): Device => ({ id, kind: 'button', label, color, place: 'hmi' });
const lineStop = (n: number): Device => ({ id: `line${n}`, kind: 'estop', label: `E-STOP ${n}`, place: 'line' });
const ZONES = [1, 2, 3];

const conveyor = {
  kind: 'plc',
  rig: 'conveyor',
  createProcess: () => new Conveyor(),
} as const;

export const basicLabs: PlcLab[] = [
  {
    kind: 'plc',
    rig: 'trainer',
    id: 4,
    title: 'Connect I/O to the PLC',
    objective:
      'Write your first ladder program. One pushbutton controls two lamps in opposite ways. The wiring never changes. Only the program decides what each lamp does.',
    requirements: [
      'Part A: Lamp 1 is ON while the pushbutton is in its normal (unpressed) state, and OFF while it is pushed.',
      'Part B: Lamp 2 is OFF while the pushbutton is in its normal state, and ON while it is pushed.',
      'Both parts work at the same time in one program.',
    ],
    devices: [{ id: 'pb', kind: 'button', label: 'PUSHBUTTON', color: 'green' }],
    inputs: [{ address: 'I:0/0', symbol: 'PUSHBUTTON (NO)', key: 'pb' }],
    outputs: [
      { address: 'O:0/0', symbol: 'LAMP 1', key: 'lamp1', lamp: 'green' },
      { address: 'O:0/1', symbol: 'LAMP 2', key: 'lamp2', lamp: 'yellow' },
    ],
    teaches: ['scan', 'xic-xio', 'XIC', 'XIO', 'OTE'],
    concepts: [
      {
        title: 'What a PLC does all day',
        body: 'It reads all inputs into memory, solves the ladder from top to bottom, then writes all outputs. Then it starts again, many times per second. One round is called a scan. Use STEP mode to watch one scan at a time.',
      },
      {
        title: 'An input is just a 1 or a 0',
        body: 'The pushbutton feeds terminal I:0/0. When 24 V reaches the terminal, the bit is 1. When it does not, the bit is 0. The program only sees that bit. It never sees the button.',
      },
      {
        title: 'XIC and XIO ask questions',
        body: 'XIC asks "is this bit 1?". XIO asks "is this bit 0?". If the answer is yes, the instruction is true and the rung continues.',
      },
      {
        title: 'OTE gives the answer to the lamp',
        body: 'OTE writes 1 to its output while the rung is true and 0 while it is false. Every rung ends in an output.',
      },
    ],
    steps: [
      {
        title: 'Identify the I/O',
        body: 'Open the I/O Map tab. Find the address of the pushbutton and of each lamp. Hold the button and watch the input LED on the PLC.',
        ask: 'Nobody touches the button. Is I:0/0 a 1 or a 0?',
        answer: 'It is 0. The button is normally open, so no voltage reaches the terminal until you press it.',
      },
      {
        title: 'Part A: Lamp 1',
        body: 'Build a rung with one contact on I:0/0 and an OTE on O:0/0.',
        logic: 'IF the button bit is 0 THEN turn on Lamp 1.',
        ask: 'Lamp 1 must be on when the bit is 0. Which instruction is true on a 0?',
        answer: 'XIO. It is true when the bit is 0, so the lamp is on at rest and goes out when you push.',
      },
      {
        title: 'Part B: Lamp 2',
        body: 'Add a second rung with one contact on the same I:0/0 and an OTE on O:0/1.',
        logic: 'IF the button bit is 1 THEN turn on Lamp 2.',
        ask: 'May two rungs read the same input?',
        answer: 'Yes. Reading does not change a bit, so you can use an input as often as you like. Only outputs should be written in one place.',
      },
      {
        title: 'Verify and run',
        body: 'Press Verify program, switch to RUN and hold the button. Then try STEP mode and follow one scan.',
        ask: 'If the button were wired normally closed, what would the two lamps do?',
        answer: 'They would swap. The bit would be 1 at rest and 0 when pressed. The program stays the same but the bit is inverted.',
      },
    ],
    hints: [
      'Say each part as a sentence: "If the button bit is ... then turn on the lamp." Forget the button itself and think about the bit.',
      'You need two rungs, one per lamp. Both have one contact with the address I:0/0. Only the type of contact is different.',
      'Rung 0: XIO I:0/0, OTE O:0/0. Rung 1: XIC I:0/0, OTE O:0/1.',
    ],
    walkthrough: [
      {
        rung: 'XIO I:0/0 OTE O:0/0 // Part A: on at rest',
        why: 'XIO is true while the bit is 0, and the bit is 0 while nobody presses the NO button. So the lamp is on at rest. Pressing makes the bit 1, XIO becomes false, and OTE writes 0 to the lamp.',
      },
      {
        rung: 'XIC I:0/0 OTE O:0/1 // Part B: on when pushed',
        why: 'XIC is true while the bit is 1, so this lamp follows the button. Compare it with the rung above: same input, opposite question.',
      },
    ],
    tests: [
      {
        name: 'Part A: Lamp 1 is on at rest and off when pushed',
        see: 'xic-xio',
        run(b) {
          b.check(b.on('lamp1'), 'Lamp 1 should be on while the button is not pressed. The bit is 0 then, so use the instruction that is true on a 0.');
          b.press('pb');
          b.check(!b.on('lamp1'), 'Lamp 1 should go off while the button is pushed.');
          b.release('pb');
          b.check(b.on('lamp1'), 'Lamp 1 should come back on when the button is released.');
        },
      },
      {
        name: 'Part B: Lamp 2 is off at rest and on when pushed',
        see: 'xic-xio',
        run(b) {
          b.check(!b.on('lamp2'), 'Lamp 2 should be off while the button is not pressed.');
          b.press('pb');
          b.check(b.on('lamp2'), 'Lamp 2 should be on while the button is pushed. Use the instruction that is true on a 1.');
          b.release('pb');
          b.check(!b.on('lamp2'), 'Lamp 2 stays on after the button is released.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'trainer',
    id: 5,
    title: 'Parallel and Series',
    objective:
      'Combine two inputs in the two basic ways. Part 1 is OR: either button works. Part 2 is AND: both buttons are needed. Both parts go in one program.',
    requirements: [
      'Part 1: two maintenance buttons in different places turn on the same maintenance light. Either one is enough.',
      'Part 2: a two-key launch system. The launch light turns on only while both keys are held at the same time.',
    ],
    devices: [
      { id: 'm1', kind: 'button', label: 'MAINT. PB 1', color: 'blue' },
      { id: 'm2', kind: 'button', label: 'MAINT. PB 2', color: 'blue' },
      { id: 'k1', kind: 'button', label: 'LAUNCH KEY 1', color: 'red' },
      { id: 'k2', kind: 'button', label: 'LAUNCH KEY 2', color: 'red' },
    ],
    inputs: [
      { address: 'I:0/0', symbol: 'MAINT PB 1 (NO)', key: 'm1' },
      { address: 'I:0/1', symbol: 'MAINT PB 2 (NO)', key: 'm2' },
      { address: 'I:0/2', symbol: 'LAUNCH KEY 1 (NO)', key: 'k1' },
      { address: 'I:0/3', symbol: 'LAUNCH KEY 2 (NO)', key: 'k2' },
    ],
    outputs: [
      { address: 'O:0/0', symbol: 'MAINTENANCE LIGHT', key: 'maintenance', lamp: 'yellow' },
      { address: 'O:0/1', symbol: 'LAUNCH LIGHT', key: 'launch', lamp: 'red' },
    ],
    teaches: ['and-or'],
    concepts: [
      {
        title: 'Series means AND',
        body: 'Contacts in a line are like doors in a corridor. You only reach the end if every door is open. All contacts must be true.',
      },
      {
        title: 'Parallel means OR',
        body: 'A branch gives power a second path. If either path is true, the rung is true. Add a branch with the + Branch button.',
      },
    ],
    steps: [
      {
        title: 'Part 1: either button',
        body: 'Insert an XIC for button 1, then select it and press + Branch. Put the XIC for button 2 on the new path. Finish with the OTE.',
        logic: 'IF maintenance button 1 OR maintenance button 2 is pressed THEN turn on the maintenance light.',
        ask: 'Why not write two rungs, each with an OTE on O:0/0?',
        answer: 'The second rung would win every time. If only button 1 is pressed, rung 0 writes 1, and then rung 1 writes 0 in the same scan. The light would stay off. This mistake is called a double coil.',
      },
      {
        title: 'Part 2: both keys',
        body: 'Add a rung with the two key contacts one after the other.',
        logic: 'IF launch key 1 AND launch key 2 are pressed THEN turn on the launch light.',
        ask: 'Why would a designer want two buttons that must be pressed together?',
        answer: 'Two people must agree, or one person must keep both hands on the buttons. Presses use the same idea to keep hands out of the machine.',
      },
      {
        title: 'Test with one mouse',
        body: 'Shift-click a button to keep it held, then press the other one. Shift-click again to let go.',
        ask: 'With both maintenance buttons held, is the light any different?',
        answer: 'No. OR means at least one. The rung is true once, however many paths are true.',
      },
    ],
    hints: [
      'Read the two sentences again. One says "or", the other says "both". Series and parallel match those two words.',
      'Two rungs. The first has a branch with two paths. The second has two contacts in a row.',
      'Rung 0: a branch with XIC I:0/0 on one path and XIC I:0/1 on the other, then OTE O:0/0. Rung 1: XIC I:0/2, XIC I:0/3, OTE O:0/1.',
    ],
    walkthrough: [
      {
        rung: 'BST XIC I:0/0 NXB XIC I:0/1 BND OTE O:0/0 // Part 1: either button (OR)',
        why: 'Power can go through either path of the branch. One true contact is enough, so either location can turn on the light. There is only one OTE, so there is no double coil.',
      },
      {
        rung: 'XIC I:0/2 XIC I:0/3 OTE O:0/1 // Part 2: both keys (AND)',
        why: 'Power must pass the first contact and then the second. Release either key and the rung is false.',
      },
    ],
    tests: [
      {
        name: 'Part 1: either maintenance button works',
        see: 'and-or',
        run(b) {
          b.check(!b.on('maintenance'), 'The maintenance light is on with no button pressed.');
          for (const [id, n] of [['m1', 1], ['m2', 2]] as const) {
            b.press(id);
            b.check(b.on('maintenance'), `Maintenance button ${n} alone should turn on the light. Put the two contacts in parallel.`);
            b.release(id);
            b.check(!b.on('maintenance'), `The maintenance light stays on after button ${n} is released.`);
          }
        },
      },
      {
        name: 'Part 2: both launch keys are needed',
        see: 'and-or',
        run(b) {
          for (const id of ['k1', 'k2']) {
            b.press(id);
            b.check(!b.on('launch'), 'One key alone turned on the launch light. Put the two contacts in series.');
            b.release(id);
          }
          b.press('k1');
          b.press('k2');
          b.check(b.on('launch'), 'The launch light should turn on while both keys are held.');
          b.check(!b.on('maintenance'), 'The launch keys should not affect the maintenance light.');
          b.release('k1');
          b.check(!b.on('launch'), 'The launch light should go out as soon as one key is released.');
        },
      },
    ],
  },
  {
    ...conveyor,
    id: 6,
    title: 'Start-Stop Station',
    objective:
      'Rebuild the hardwired start/stop circuit from Experiment 3 in ladder logic, so a tap on the green button keeps the conveyor running until the E-stop is pressed.',
    requirements: [
      'Part 1: the green button turns the conveyor on, and it stays on until the E-stop is pressed.',
      'Releasing the E-stop does not restart the conveyor.',
      'Part 2: the green light is on while the conveyor runs.',
      'Part 2: the red light is on while the conveyor is not running.',
    ],
    devices: [ESTOP, GREEN],
    inputs: [ESTOP_IN, GREEN_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT],
    teaches: ['seal-in'],
    concepts: [
      {
        title: 'How a seal-in works',
        body: 'Put an XIC of the output in a branch around the start button. On the first scan the button makes the rung true. On the next scan the output bit itself keeps the rung true, so you can let go of the button.',
      },
      {
        title: 'Why an NC E-stop uses XIC',
        body: 'The E-stop is wired normally closed, so its bit is 1 while nobody presses it. XIC is true on a 1, so XIC I:0/0 means "safe to run". If someone presses it, or its wire breaks, the bit drops to 0 and the rung goes false.',
      },
      {
        title: 'An output can be read too',
        body: 'O:0/0 is a bit in memory. Any rung can look at it with XIC or XIO. The lights use it to report what the motor output is doing.',
      },
    ],
    steps: [
      {
        title: 'Identify inputs and outputs',
        body: 'Find the addresses in the I/O Map. Press the E-stop and watch its input LED.',
        ask: 'The E-stop is NC, so its bit is 1 when nobody is pushing it. Which instruction is true when it is safe to run, XIC or XIO?',
        answer: 'XIC. It is true on a 1, and the bit is 1 when the E-stop is healthy. The instruction follows the bit, not the wiring symbol.',
      },
      {
        title: 'Make it run while green is held',
        body: 'Build a rung with the E-stop, the green button and the motor. Test it. This simple version is called a jog.',
        logic: 'IF the E-stop is healthy AND green is pressed THEN run the conveyor.',
        ask: 'What happens when you release green, and why?',
        answer: 'The conveyor stops. The rung is solved again on every scan, and now the green contact is false.',
      },
      {
        title: 'Seal it in',
        body: 'Select the green contact, press + Branch, and put XIC O:0/0 on the new path.',
        logic: 'IF the E-stop is healthy AND (green is pressed OR the conveyor is already running) THEN run the conveyor.',
        ask: 'Why must the E-stop contact stay outside the branch?',
        answer: 'Everything outside the branch must be true whichever path is used. If the E-stop were only on the green path, the seal-in path would keep the conveyor running.',
      },
      {
        title: 'Add the lights',
        body: 'Write one rung for each light. Look at the motor bit O:0/0.',
        logic: 'IF the conveyor runs THEN green light. IF the conveyor does NOT run THEN red light.',
        ask: 'Which instruction makes the red light come on while O:0/0 is 0?',
        answer: 'XIO O:0/0. This is the same trick as Lamp 1 in Experiment 4.',
      },
    ],
    hints: [
      'This is Experiment 3 again. The seal-in contact is now a bit in the program instead of a relay contact.',
      'Three rungs. The first runs the motor and has one branch around the green button. The other two are short light rungs that look at the motor bit.',
      'Rung 0: XIC I:0/0, a branch of XIC I:0/3 and XIC O:0/0, OTE O:0/0. Rung 1: XIC O:0/0, OTE O:0/1. Rung 2: XIO O:0/0, OTE O:0/2.',
    ],
    walkthrough: [
      {
        rung: 'XIC I:0/0 BST XIC I:0/3 NXB XIC O:0/0 BND OTE O:0/0 // Start/stop with seal-in',
        why: 'XIC I:0/0 is true while the E-stop is healthy, and it is in series, so it can always stop the motor. Green starts the rung. XIC O:0/0 then holds it. After an E-stop, O:0/0 is 0 and green is not pressed, so nothing restarts.',
      },
      {
        rung: 'XIC O:0/0 OTE O:0/1 // Running light',
        why: 'The green light copies the motor bit. This rung is below the motor rung, so it sees the new value in the same scan.',
      },
      {
        rung: 'XIO O:0/0 OTE O:0/2 // Stopped light',
        why: 'The red light is the opposite. Because both rungs look at the same bit, exactly one light is on.',
      },
    ],
    tests: [
      {
        name: 'Green starts the conveyor and it stays on',
        see: 'seal-in',
        run(b) {
          b.check(!b.on('motor'), 'The conveyor runs before green is pressed.');
          b.tap('green');
          b.run(1);
          b.check(b.on('motor'), 'The conveyor does not keep running after green is tapped. Seal it in with a parallel XIC O:0/0.');
        },
      },
      {
        name: 'E-stop stops it without a restart',
        see: 'xic-xio',
        run(b) {
          b.tap('green');
          checkEStop(b, 'motor', 'The conveyor');
          b.press('estop');
          b.press('green');
          b.check(!b.on('motor'), 'The conveyor starts while the E-stop is pressed. Keep the E-stop contact in series, outside the branch.');
        },
      },
      {
        name: 'Lights show running and stopped',
        see: 'xic-xio',
        run(b) {
          b.check(b.on('redLight') && !b.on('greenLight'), 'While stopped, the red light should be on and green off.');
          b.tap('green');
          b.check(b.on('greenLight') && !b.on('redLight'), 'While running, the green light should be on and red off.');
        },
      },
    ],
  },
  {
    ...conveyor,
    id: 7,
    title: 'Enable Bits',
    objective:
      'Separate "the system is switched on" from "the conveyor is moving". An operator enables the system once. After that, blocks start and stop the conveyor by themselves.',
    requirements: [
      'The green button enables the system. The E-stop disables it.',
      'While enabled, a block at PE1 starts the conveyor.',
      'The conveyor stops when a block reaches PE2, or when the E-stop is pressed.',
      'Then it waits for the next block at PE1. The green button is not needed again.',
      'No pilot lights turn on in this lab.',
    ],
    devices: [ESTOP, GREEN],
    inputs: [ESTOP_IN, GREEN_IN, ...EYES_IN],
    outputs: [MOTOR_OUT],
    data: [{ address: 'B3:0/0', symbol: 'SYSTEM ENABLED' }],
    teaches: ['enable-bits'],
    concepts: [
      {
        title: 'Internal bits',
        body: 'B3 bits are memory with no wire attached. Nobody outside the PLC sees them. Use one to remember a fact, such as "the system is enabled", and let other rungs read it.',
      },
      {
        title: 'Sensors are inputs too',
        body: 'A photoeye bit is 1 while a block breaks its beam. PE1 sees the block only for a moment, so the program must remember that the conveyor should keep running.',
      },
      {
        title: 'One pattern, two uses',
        body: 'The enable and the conveyor are both start/stop stations. The first is started by a person. The second is started by PE1 and stopped by PE2.',
      },
    ],
    steps: [
      {
        title: 'Name the two decisions',
        body: 'Write down what switches the system on and off, and what starts and stops the conveyor. Do not mix them.',
        ask: 'After the conveyor stops at PE2, should the system still be enabled?',
        answer: 'Yes. Otherwise the operator would have to press green for every block. Stopping the conveyor and disabling the system are different events.',
      },
      {
        title: 'Build the enable rung',
        body: 'Use the start/stop rung from Experiment 6, but with B3:0/0 as the output and as the seal-in.',
        logic: 'IF the E-stop is healthy AND (green is pressed OR the system is already enabled) THEN the system is enabled.',
        ask: 'Is anything visible on the machine when B3:0/0 turns on?',
        answer: 'No. Watch it in the data table under B3. It is only memory until another rung uses it.',
      },
      {
        title: 'Build the conveyor rung',
        body: 'Begin with the enable bit, then the stop condition PE2, then a branch with PE1 and the seal-in.',
        logic: 'IF the system is enabled AND PE2 is clear AND (PE1 is made OR the conveyor is running) THEN run the conveyor.',
        ask: 'PE2 is 0 when nothing is in front of it. Which instruction is true while PE2 is clear?',
        answer: 'XIO I:0/6. When a block arrives the bit becomes 1, XIO goes false and the conveyor stops.',
      },
      {
        title: 'Test with two blocks',
        body: 'Enable, place a block and let it reach PE2. Clear the belt, place another block and check that it starts by itself.',
        ask: 'Why does the conveyor rung not need its own E-stop contact?',
        answer: 'The E-stop drops B3:0/0 in the rung above, and the conveyor rung begins with B3:0/0. The stop reaches the motor in the same scan.',
      },
    ],
    hints: [
      'There are two start/stop stations here. One is for the whole system and one is for the conveyor. Find the start and the stop of each.',
      'Two rungs. The first seals in the bit B3:0/0. The second begins with that bit and seals in the motor.',
      'Rung 0: XIC I:0/0, a branch of XIC I:0/3 and XIC B3:0/0, OTE B3:0/0. Rung 1: XIC B3:0/0, XIO I:0/6, a branch of XIC I:0/5 and XIC O:0/0, OTE O:0/0.',
    ],
    walkthrough: [
      {
        rung: 'XIC I:0/0 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0 // System enable',
        why: 'The same seal-in as before, but the result is a memory bit. Green sets it and only the E-stop clears it.',
      },
      {
        rung: 'XIC B3:0/0 XIO I:0/6 BST XIC I:0/5 NXB XIC O:0/0 BND OTE O:0/0 // Conveyor',
        why: 'XIC B3:0/0 gives permission. XIO I:0/6 is true while PE2 is clear, so a block at PE2 stops the belt. XIC I:0/5 starts it, and XIC O:0/0 keeps it going after the block has left PE1.',
      },
    ],
    tests: [
      {
        name: 'Nothing moves until the system is enabled',
        see: 'enable-bits',
        run(b) {
          b.machine<Conveyor>().place();
          b.run(0.5);
          b.check(!b.on('motor'), 'The conveyor started before green was pressed. Begin the conveyor rung with the enable bit.');
          b.tap('green');
          b.check(b.on('motor'), 'With the system enabled and a block at PE1, the conveyor should run.');
        },
      },
      {
        name: 'Carries one block after another from PE1 to PE2',
        see: 'seal-in',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.tap('green');
          b.run(0.5);
          b.check(!b.on('motor'), 'The conveyor runs with no block at PE1. Green should only enable the system.');
          for (let block = 1; block <= 2; block++) {
            belt.place();
            b.run(0.2);
            b.check(b.on('motor'), block === 1 ? 'The conveyor does not start when a block is at PE1.' : 'The second block does not start the conveyor. The system should stay enabled.');
            b.until(() => b.sim.sense('pe2'), 6, 'The block never reached PE2. The conveyor must keep running after the block leaves PE1.');
            b.run(1);
            b.check(!b.on('motor') && b.sim.sense('pe2'), 'The conveyor should stop with the block at PE2.');
            belt.clear();
            b.run(0.5);
            b.check(!b.on('motor'), 'The conveyor started again without a new block at PE1.');
          }
        },
      },
      {
        name: 'E-stop disables the system',
        see: 'enable-bits',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.tap('green');
          belt.place();
          b.run(1);
          checkEStop(b, 'motor', 'The conveyor');
          belt.clear();
          belt.place();
          b.run(0.5);
          b.check(!b.on('motor'), 'A new block started the conveyor after an E-stop. The E-stop should disable the system until green is pressed.');
        },
      },
    ],
  },
  {
    ...conveyor,
    id: 8,
    title: 'Multiple Start-Stop Station (HMI)',
    objective:
      'A bread conveyor has three operator stations. Each has a start and a stop button on the HMI touchscreen and a real E-stop on the line. Any station can start or stop the conveyor.',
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
    outputs: [MOTOR_OUT, ...LIGHTS_OUT],
    teaches: [],
    concepts: [
      {
        title: 'HMI buttons are B3 bits',
        body: 'HMI means human-machine interface, here a touchscreen. It has no wires to the input terminals. It writes bits in PLC memory over the network. A touch is 1 and no touch is 0.',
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
    steps: [
      {
        title: 'Sort the nine buttons',
        body: 'Make two lists: what may start the conveyor, and what may stop it. Write the bit value at rest beside each one.',
        ask: 'Which buttons have a 1 at rest, and which have a 0?',
        answer: 'The three E-stops are wired NC, so they are 1. The six HMI buttons are 0 until someone touches them.',
      },
      {
        title: 'Put all stops in series',
        body: 'Begin the motor rung with six contacts, one for each stop. All must be true while the conveyor may run.',
        logic: 'IF all three E-stops are healthy AND no HMI stop is touched AND ...',
        ask: 'Do the HMI stops need XIC or XIO?',
        answer: 'XIO. Their bit is 0 at rest and the rung must be true at rest. The E-stops are 1 at rest, so they need XIC.',
      },
      {
        title: 'Put all starts in parallel',
        body: 'Add one branch with four paths: three starts and the seal-in. Select the branch and press + Branch to add a path.',
        logic: '... AND (START 1 OR START 2 OR START 3 OR already running) THEN run the conveyor.',
        ask: 'How many seal-in contacts do you need for three start buttons?',
        answer: 'One. It remembers that the conveyor is running, and it does not matter who started it.',
      },
      {
        title: 'Lights and test',
        body: 'Add the two light rungs from Experiment 6. Then test every button on its own.',
        ask: 'Why test every stop button separately?',
        answer: 'Each one is its own contact. A wrong address on one of them shows up only when you press that one.',
      },
    ],
    hints: [
      'It is the same start/stop rung as Experiment 6, just wider. Count the series contacts and the parallel paths before you begin.',
      'One motor rung with six contacts in series, then a branch with four paths. Two light rungs below it.',
      'XIC I:0/0, I:0/1 and I:0/2, then XIO B3:0/3, B3:0/4 and B3:0/5. The branch holds XIC B3:0/0, B3:0/1, B3:0/2 and O:0/0. Then OTE O:0/0.',
    ],
    walkthrough: [
      {
        rung: 'XIC I:0/0 XIC I:0/1 XIC I:0/2 XIO B3:0/3 XIO B3:0/4 XIO B3:0/5 BST XIC B3:0/0 NXB XIC B3:0/1 NXB XIC B3:0/2 NXB XIC O:0/0 BND OTE O:0/0 // Any start, any stop',
        why: 'The first six contacts are all true at rest, and any stop makes one of them false. The branch lets any start button begin and the motor bit hold. Stops are outside the branch, so a stop always wins over a start.',
      },
      {
        rung: 'XIC O:0/0 OTE O:0/1 // Running light',
        why: 'The green light copies the motor bit.',
      },
      {
        rung: 'XIO O:0/0 OTE O:0/2 // Stopped light',
        why: 'The red light is on whenever the motor bit is 0, whatever stopped it.',
      },
    ],
    tests: [
      {
        name: 'Every start button works',
        see: 'and-or',
        run(b) {
          for (const n of ZONES) {
            b.tap(`start${n}`);
            b.run(0.5);
            b.check(b.on('motor') && b.on('greenLight') && !b.on('redLight'), `HMI START ${n} should start the conveyor, keep it running and show the green light only.`);
            b.tap('stop1');
            b.check(!b.on('motor') && b.on('redLight') && !b.on('greenLight'), 'HMI STOP 1 should stop the conveyor and show the red light only.');
          }
        },
      },
      {
        name: 'Every stop button works',
        see: 'xic-xio',
        run(b) {
          for (const n of ZONES) {
            b.tap('start1');
            b.check(b.on('motor'), 'HMI START 1 does not start the conveyor.');
            b.tap(`stop${n}`);
            b.check(!b.on('motor'), `HMI STOP ${n} does not stop the conveyor.`);
          }
        },
      },
      {
        name: 'Every line E-stop works',
        see: 'xic-xio',
        run(b) {
          for (const n of ZONES) {
            b.tap('start2');
            b.check(b.on('motor'), 'The conveyor does not start with all three E-stops healthy.');
            b.press(`line${n}`);
            b.check(!b.on('motor'), `E-STOP ${n} does not stop the conveyor.`);
            b.release(`line${n}`);
            b.check(!b.on('motor'), `The conveyor restarts when E-STOP ${n} is released.`);
          }
        },
      },
    ],
  },
];
