import { instructions } from '../engine/instructions';
import { parseAddress } from '../engine/address';
import type { Instr, Rung } from '../engine/instructions';
import { Conveyor } from '../sim/conveyor';
import type { Bench } from './bench';
import {
  checkEStop, ESTOP, ESTOP_IN, EYES_IN, GREEN, GREEN_IN, LIGHTS_OUT, MOTOR_OUT, selector, selectorIn, SOLENOIDS_OUT, YELLOW_OUT,
} from './common';
import type { Device, IoPoint, PlcLab } from './types';

const NUMBERS = [1, 2, 3];
const numbered = (n: number): Device => ({ id: `b${n}`, kind: 'button', label: `BUTTON #${n}`, color: 'blue' });

const timerInstructions = (rungs: Rung[]): Instr[] =>
  rungs.flatMap((r) => [...instructions(r.nodes)]).filter((i) => ['TON', 'TOF', 'RTO'].includes(i.op));

/** The timers a program uses. Experiment 18 allows only two. */
export function timersUsed(rungs: Rung[]): number {
  const refs = timerInstructions(rungs).map((i) => parseAddress(i.args[0] ?? ''));
  return new Set(refs.flatMap((ref) => (ref?.kind === 'struct' ? [ref.index] : []))).size;
}

const noOverlap = (b: Bench) => () =>
  b.check(!(b.on('top') && b.on('bottom')), 'Both solenoids were on together, so blocks can fall straight through. Interlock them.');

/** Length of the next complete ON pulse of an actuator. */
function pulse(b: Bench, actuator: string, limit: number, name: string): number {
  b.until(() => !b.on(actuator), limit, `${name} never turns off.`);
  b.until(() => b.on(actuator), limit, `${name} never turns on.`);
  return b.until(() => !b.on(actuator), limit, `${name} never turns off.`);
}
const near = (value: number, target: number, slack = 0.1): boolean => Math.abs(value - target) <= slack;

/** Follow one block through the dispenser of Experiments 13 and 14, starting when the green light comes on. */
function checkDispense(b: Bench): void {
  const phase = (done: () => boolean, seconds: number, what: string, quiet: string[]) => {
    const time = b.until(() => {
      const extra = quiet.find((key) => b.on(key));
      b.check(!extra, `The ${extra} solenoid is on too early. ${what} should last ${seconds} s.`);
      return done();
    }, seconds + 1.5, `${what} should last ${seconds} s, but it never ended.`);
    b.check(near(time, seconds, 0.12), `${what} lasted ${time.toFixed(1)} s. It should be ${seconds} s.`);
  };
  phase(() => b.on('top'), 2, 'The wait before the top solenoid', ['bottom']);
  phase(() => !b.on('top'), 1, 'The top solenoid', ['bottom']);
  phase(() => b.on('bottom'), 0.5, 'The pause between the solenoids', ['top']);
  phase(() => !b.on('bottom'), 1, 'The bottom solenoid', ['top']);
  phase(() => !b.on('greenLight'), 0.5, 'The pause before the green light goes out', ['top', 'bottom']);
}

export const timerLabs: PlcLab[] = [
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 12,
    title: 'Basic Timers',
    objective:
      'Meet the three timers in one program. The selector chooses how the conveyor is started and stopped: with a TON, a TOF or an RTO. A light blinks whenever it runs.',
    requirements: [
      'Part 1, selector right (TON): the conveyor turns on after green has been held for 3 seconds in a row. It stays on until the E-stop is pressed.',
      'Part 2, selector center (TOF): a block at PE1 starts the conveyor. It stops 2 seconds after PE2 is flagged, with the block near the edge but still on the belt.',
      'Part 3, selector left (RTO): the conveyor turns on after Button #1 or Button #2 has been pressed for 12 seconds in total. It stays on until Button #3 is pressed.',
      'Part 4: whenever the conveyor runs, the indicator light blinks 1.2 seconds on, 400 ms off.',
      'All four parts work in one single program. Releasing the E-stop never restarts the conveyor.',
    ],
    devices: [ESTOP, selector('RTO', 'TOF', 'TON'), GREEN, ...NUMBERS.map(numbered)],
    inputs: [
      ESTOP_IN,
      ...selectorIn('RTO (LEFT)', 'TON (RIGHT)'),
      GREEN_IN,
      ...EYES_IN,
      ...NUMBERS.map((n): IoPoint => ({ address: `I:0/${n + 6}`, symbol: `BUTTON #${n}`, key: `b${n}` })),
    ],
    outputs: [MOTOR_OUT, { address: 'O:0/1', symbol: 'BLINKING LIGHT', key: 'blink', lamp: 'yellow' }],
    data: [
      { address: 'B3:0/0', symbol: 'PART 1 RUN' },
      { address: 'B3:0/1', symbol: 'PART 2 RUN' },
      { address: 'B3:0/2', symbol: 'BLOCK TRAVELING' },
      { address: 'T4:0', symbol: 'HOLD 3 S' },
      { address: 'T4:1', symbol: 'OVERRUN 2 S' },
      { address: 'T4:2', symbol: 'TOTAL 12 S' },
      { address: 'T4:3', symbol: 'BLINK ON 1.2 S' },
      { address: 'T4:4', symbol: 'BLINK OFF 0.4 S' },
    ],
    createProcess: () => new Conveyor(),
    teaches: ['timers', 'TON', 'TOF', 'RTO', 'RES'],
    concepts: [
      {
        title: 'TON, TOF and RTO',
        body: 'TON waits before it turns on, and forgets its time whenever its rung goes false. TOF turns on at once and waits before it turns off. RTO adds up time over many presses, and only RES clears it.',
      },
      {
        title: 'Timer bits',
        body: 'EN follows the rung. TT is on while the timer is counting. DN is the result: "time is up" for TON and RTO, and "time is not up yet" for TOF.',
      },
      {
        title: 'Time base and preset',
        body: 'The delay is preset × time base. Presets are whole numbers, so 1.2 s needs base 0.01 and preset 120.',
      },
      {
        title: 'Four small programs, one motor',
        body: 'Let each part turn on its own bit. Then a single rung turns on the motor if any of them is on. Two OTEs on the same motor would fight each other.',
      },
    ],
    steps: [
      {
        title: 'Plan the bits',
        body: 'Give Parts 1, 2 and 3 one bit each. The center position has no input of its own, so describe it with the other two.',
        ask: 'How do you detect that the selector is in the center?',
        answer: 'Both selector inputs are 0. Use XIO I:0/1 and XIO I:0/2 in series: not left and not right.',
      },
      {
        title: 'Part 1: TON',
        body: 'Time the green button with a 3 s TON. Its DN bit is the start button of a normal seal-in rung.',
        logic: 'IF TON position AND green is held THEN time 3 s. IF the E-stop is healthy AND TON position AND (time is up OR already running) THEN Part 1 runs.',
        ask: 'Green is held for 2 s, released, and held for 2 s again. Does the conveyor start?',
        answer: 'No. A TON goes back to 0 whenever its rung is false. The sheet asks for 3 consecutive seconds, so this is what you want.',
      },
      {
        title: 'Part 2: TOF',
        body: 'Make a "block is traveling" bit that starts at PE1 and ends at PE2. Let it drive a 2 s TOF. The conveyor follows the DN bit of the TOF.',
        logic: 'IF the block is traveling, or stopped traveling less than 2 s ago, THEN Part 2 runs.',
        ask: 'Why does the TOF give extra time after PE2 and no delay at PE1?',
        answer: 'DN of a TOF turns on as soon as the rung is true. The wait only begins when the rung goes false, which is when the block reaches PE2.',
      },
      {
        title: 'Part 3: RTO',
        body: 'Buttons #1 and #2 in parallel drive a 12 s RTO. Button #3 resets it. The conveyor follows the DN bit.',
        logic: 'IF RTO position AND (Button #1 OR Button #2) THEN add up time. IF Button #3 OR E-stop OR not in RTO position THEN reset.',
        ask: 'What would happen after an E-stop if only Button #3 could reset the RTO?',
        answer: 'DN would still be on, so the conveyor would restart as soon as the E-stop is released. That is why the E-stop also resets the timer.',
      },
      {
        title: 'Motor and blinking light',
        body: 'Combine the three parts on one motor rung. Then let two TONs start each other: the first times the light on, the second times it off.',
        logic: 'IF the conveyor runs AND the "on" timer is not done THEN light on.',
        ask: 'What starts the cycle again after the "off" timer is done?',
        answer: 'Its DN bit breaks the rung of the first timer for one scan. The first timer resets, which resets the second one, and everything begins again.',
      },
    ],
    hints: [
      'Solve one part at a time and test it before the next. Which timer forgets, which one turns off late, and which one remembers?',
      'Part 1: a TON rung and a seal-in rung. Part 2: a traveling bit, a TOF and a run rung. Part 3: an RTO rung and a RES rung. Then one motor rung with three paths, two blink timers and the light.',
      'T4:0 = TON 1.0/3, T4:1 = TOF 1.0/2, T4:2 = RTO 1.0/12, T4:3 = TON 0.01/120 and T4:4 = TON 0.01/40. Motor: a branch of XIC B3:0/0, XIC B3:0/1 and XIC T4:2/DN. Light: XIC O:0/0, XIO T4:3/DN.',
    ],
    walkthrough: [
      { rung: 'XIC I:0/2 XIC I:0/3 TON T4:0 1.0 3 // Part 1: green held for 3 s', why: 'The timer runs only while green is held in the TON position. Any release sets it back to 0.' },
      {
        rung: 'XIC I:0/0 XIC I:0/2 BST XIC T4:0/DN NXB XIC B3:0/0 BND OTE B3:0/0 // Part 1 run',
        why: 'A start/stop rung in which the finished timer takes the place of the start button. The E-stop breaks the seal-in.',
      },
      {
        rung: 'XIC I:0/0 XIO I:0/1 XIO I:0/2 XIO I:0/6 BST XIC I:0/5 NXB XIC B3:0/2 BND OTE B3:0/2 // Part 2: block is traveling',
        why: 'Two XIOs mean "center". PE1 starts the bit and PE2 ends it, as in Experiment 7.',
      },
      { rung: 'XIC B3:0/2 TOF T4:1 1.0 2 // Part 2: 2 s overrun', why: 'DN turns on with the traveling bit and stays on for 2 s after the block flags PE2.' },
      {
        rung: 'XIC I:0/0 XIO I:0/1 XIO I:0/2 XIC T4:1/DN BST XIC B3:0/2 NXB XIC B3:0/1 BND OTE B3:0/1 // Part 2 run',
        why: 'The belt follows the TOF. The branch makes sure that after an E-stop only a new block can start it, even if the 2 s are not over.',
      },
      {
        rung: 'XIC I:0/1 BST XIC I:0/7 NXB XIC I:0/8 BND RTO T4:2 1.0 12 // Part 3: 12 s in total',
        why: 'Either button adds time. The RTO keeps its total while both are released.',
      },
      {
        rung: 'BST XIC I:0/9 NXB XIO I:0/0 NXB XIO I:0/1 BND RES T4:2 // Part 3: reset',
        why: 'Button #3 ends Part 3. The E-stop and leaving the RTO position do the same, so the conveyor cannot start again by itself.',
      },
      {
        rung: 'BST XIC B3:0/0 NXB XIC B3:0/1 NXB XIC T4:2/DN BND OTE O:0/0 // Conveyor',
        why: 'One OTE with three reasons in parallel. The parts need different selector positions, so they never disturb each other.',
      },
      { rung: 'XIC O:0/0 XIO T4:4/DN TON T4:3 0.01 120 // Blink: 1.2 s on', why: 'Runs while the conveyor runs. The DN bit of the other timer resets it.' },
      { rung: 'XIC T4:3/DN TON T4:4 0.01 40 // Blink: 0.4 s off', why: 'Starts when the first timer is done. When it is done too, the first timer resets and the cycle repeats.' },
      { rung: 'XIC O:0/0 XIO T4:3/DN OTE O:0/1 // Blinking light', why: 'On during the first 1.2 s of each cycle, and never when the conveyor is stopped.' },
    ],
    tests: [
      {
        name: 'Part 1 (TON): green for 3 seconds in a row',
        see: 'TON',
        run(b) {
          b.select('R');
          for (let i = 0; i < 2; i++) {
            b.sim.setPressed('green', true);
            b.run(2.5);
            b.check(!b.on('motor'), 'The conveyor started before green was held for 3 s in a row.');
            b.release('green');
          }
          b.sim.setPressed('green', true);
          b.run(3.3);
          b.check(b.on('motor'), 'The conveyor should start after green has been held for 3 s.');
          b.release('green');
          b.run(5);
          b.check(b.on('motor'), 'The conveyor should stay on after green is released.');
          checkEStop(b, 'motor', 'The conveyor');
        },
      },
      {
        name: 'Part 2 (TOF): stops 2 s after PE2 with the block on the edge',
        see: 'TOF',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.run(0.5);
          b.check(!b.on('motor'), 'The conveyor runs with no block on it.');
          belt.place();
          b.run(0.2);
          b.check(b.on('motor'), 'With the selector in the center, a block at PE1 should start the conveyor.');
          b.until(() => b.sim.sense('pe2'), 6, 'The conveyor did not carry the block from PE1 to PE2.');
          const overrun = b.until(() => !b.on('motor'), 4, 'The conveyor did not stop after PE2.');
          b.check(near(overrun, 2, 0.12), `The conveyor stopped ${overrun.toFixed(1)} s after PE2. It should be 2 seconds.`);
          b.run(3);
          b.check(!b.on('motor') && belt.blocks.length === 1 && belt.fallen === 0, 'The block did not stay on the edge of the belt.');
        },
      },
      {
        name: 'Part 2: E-stop while the belt is running out',
        see: 'seal-in',
        run(b) {
          const belt = b.machine<Conveyor>();
          belt.place();
          b.run(1.5);
          checkEStop(b, 'motor', 'The conveyor');
          belt.clear();
          belt.place();
          b.run(0.5);
          b.check(b.on('motor'), 'A new block at PE1 should start the conveyor again.');
        },
      },
      {
        name: 'Part 3 (RTO): 12 seconds in total from two buttons',
        see: 'RTO',
        run(b) {
          b.select('L');
          const hold = (id: string, seconds: number) => {
            b.sim.setPressed(id, true);
            b.run(seconds);
            b.release(id);
            b.run(0.5);
          };
          hold('b1', 4);
          hold('b2', 4);
          hold('b1', 3);
          b.check(!b.on('motor'), 'The conveyor started before 12 s of total press time.');
          hold('b2', 1.2);
          b.check(b.on('motor'), 'The conveyor should run after 12 s in total over several presses. Use an RTO, driven by either button.');
          b.run(3);
          b.check(b.on('motor'), 'The conveyor should stay on until Button #3 is pressed.');
          b.tap('b3');
          b.check(!b.on('motor'), 'Button #3 should reset the RTO and stop the conveyor.');
          hold('b1', 5);
          b.check(!b.on('motor'), 'After the reset, the 12 s should start from zero.');
        },
      },
      {
        name: 'Part 3: E-stop does not restart',
        see: 'RES',
        run(b) {
          b.select('L');
          b.sim.setPressed('b1', true);
          b.run(12.5);
          b.release('b1');
          checkEStop(b, 'motor', 'The conveyor');
          b.sim.setPressed('b1', true);
          b.run(12.5);
          b.release('b1');
          b.check(b.on('motor'), 'Part 3 should work again after an E-stop.');
          b.select('C');
          b.check(!b.on('motor'), 'The conveyor should stop when the selector leaves the RTO position.');
        },
      },
      {
        name: 'Part 4: light blinks 1.2 s on, 0.4 s off',
        see: 'timers',
        run(b) {
          b.select('R');
          b.run(2, () => b.check(!b.on('blink'), 'The light should be off while the conveyor is stopped.'));
          b.sim.setPressed('green', true);
          b.run(3.3);
          b.release('green');
          b.check(b.on('motor'), 'Part 1 must work before the blinking light can be tested.');
          const on = pulse(b, 'blink', 3, 'The blinking light');
          b.check(near(on, 1.2), `The light stays on for ${on.toFixed(2)} s. It should be 1.2 s.`);
          const off = b.until(() => b.on('blink'), 3, 'The light blinks only once.');
          b.check(near(off, 0.4), `The light stays off for ${off.toFixed(2)} s. It should be 0.4 s.`);
          b.press('estop');
          b.run(2, () => b.check(!b.on('blink'), 'The light should be off while the conveyor is stopped.'));
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 13,
    title: 'Block Dispenser, Part 1',
    objective:
      'Release exactly one block from the magazine. Two solenoid gates work like an airlock: the top gate loads the chamber, then the bottom gate drops the block. Cascading timers run the sequence.',
    requirements: [
      'Pressing green turns the green light on.',
      'After 2 s the top solenoid is on for 1 s.',
      'After another 0.5 s the bottom solenoid is on for 1 s.',
      'After a last 0.5 s the green light turns off.',
      'While the green light is on, pressing green does nothing.',
      'The two solenoids are never on together. The E-stop cancels the cycle.',
    ],
    devices: [ESTOP, GREEN],
    inputs: [ESTOP_IN, GREEN_IN, ...EYES_IN],
    outputs: [LIGHTS_OUT[0], ...SOLENOIDS_OUT],
    data: NUMBERS.concat(4, 5).map((n) => ({ address: `T4:${n - 1}`, symbol: `STAGE ${n}` })),
    createProcess: () => new Conveyor(5),
    teaches: [],
    concepts: [
      {
        title: 'Escapement',
        body: 'If both gates open together, blocks pour through. With only one gate open at a time, exactly one block gets out. Clock movements and bottle fillers work the same way.',
      },
      {
        title: 'Cascading timers',
        body: "Let one timer's DN bit start the next timer. Each part of the sequence is then the time between two DN bits. It is like a row of dominoes.",
      },
      {
        title: 'One bit keeps it all alive',
        body: 'The green light means "a cycle is running". Everything hangs from that bit. When it goes off, the first timer resets, and the reset runs down the whole chain in one scan.',
      },
    ],
    steps: [
      {
        title: 'Draw the timeline',
        body: 'On paper, draw 5 seconds and mark when each output is on: wait 0 to 2, top 2 to 3, pause to 3.5, bottom 3.5 to 4.5, pause to 5.',
        ask: 'How many timers do you need?',
        answer: 'Five, one for each stretch: 2 s, 1 s, 0.5 s, 1 s and 0.5 s.',
      },
      {
        title: 'The cycle bit',
        body: 'Green starts it, the green light seals it in, and the last timer ends it.',
        logic: 'IF the E-stop is healthy AND the last timer is NOT done AND (green was just pressed OR the cycle is running) THEN green light on.',
        ask: 'What would happen if someone keeps holding green when the cycle ends?',
        answer: 'Without a one-shot, a new cycle would start at once. An ONS directly after the green contact makes sure that each press counts once. Put this branch at the start of the rung, so that no other contact can reset the ONS.',
      },
      {
        title: 'The timer chain',
        body: 'The cycle bit runs T4:0. T4:0/DN runs T4:1, and so on.',
        ask: 'When the cycle bit goes off, do you have to reset five timers?',
        answer: 'No. T4:0 resets, its DN goes off, so T4:1 resets, and so on down the ladder, all in the same scan.',
      },
      {
        title: 'The two solenoids',
        body: 'Each solenoid is on between two DN bits.',
        logic: 'IF timer 1 is done AND timer 2 is NOT done THEN top solenoid. IF timer 3 is done AND timer 4 is NOT done THEN bottom solenoid.',
        ask: 'Can the two solenoids overlap with this logic?',
        answer: 'No. Timer 3 can only be done after timer 2, and the top solenoid needs timer 2 not done.',
      },
    ],
    hints: [
      'Make the "cycle running" bit first and let it switch the green light. Everything else hangs from that bit.',
      'One seal-in rung, five timer rungs in a chain, and one rung for each solenoid. That makes eight rungs.',
      'T4:0 = 1.0/2, T4:1 = 1.0/1, T4:2 = 0.01/50, T4:3 = 1.0/1, T4:4 = 0.01/50. Top: XIC T4:0/DN, XIO T4:1/DN. Bottom: XIC T4:2/DN, XIO T4:3/DN. The cycle rung ends with XIO T4:4/DN in series.',
    ],
    walkthrough: [
      {
        rung: 'BST XIC I:0/3 ONS B3:1/0 NXB XIC O:0/1 BND XIC I:0/0 XIO T4:4/DN OTE O:0/1 // Cycle running (green light)',
        why: 'ONS lets each press of green count once. It stands right after the green contact, so it always sees the button. Behind XIO T4:4/DN it would lose sight of it for one scan and fire again. The light seals itself in. The last timer or the E-stop breaks the rung. A press during the cycle changes nothing, because the rung is already true.',
      },
      { rung: 'XIC O:0/1 TON T4:0 1.0 2 // Wait 2 s', why: 'The first domino. It runs as long as the cycle runs.' },
      { rung: 'XIC T4:0/DN TON T4:1 1.0 1 // Top solenoid time', why: 'Starts when the 2 s are over.' },
      { rung: 'XIC T4:1/DN TON T4:2 0.01 50 // Pause 0.5 s', why: 'Nothing is on during this time. The block settles in the chamber.' },
      { rung: 'XIC T4:2/DN TON T4:3 1.0 1 // Bottom solenoid time', why: 'Starts after the pause.' },
      { rung: 'XIC T4:3/DN TON T4:4 0.01 50 // Pause 0.5 s, then end', why: 'When this one is done, the first rung goes false and the whole chain resets.' },
      { rung: 'XIC T4:0/DN XIO T4:1/DN OTE O:0/4 // Top solenoid', why: 'On after the wait and before the 1 s is over.' },
      { rung: 'XIC T4:2/DN XIO T4:3/DN OTE O:0/5 // Bottom solenoid', why: 'The same pattern, one stage later. The two windows cannot overlap.' },
    ],
    tests: [
      {
        name: 'One press runs the sequence with the right times',
        see: 'timers',
        run(b) {
          b.check(!b.on('greenLight'), 'The green light is on before green is pressed.');
          b.sim.setPressed('green', true);
          b.until(() => b.on('greenLight'), 0.3, 'The green light does not turn on when green is pressed.');
          checkDispense(b);
          b.check(b.machine<Conveyor>().blocks.length === 1, 'One cycle should drop exactly one block.');
          b.run(6);
          b.check(!b.on('greenLight') && b.machine<Conveyor>().blocks.length === 1, 'Holding green started a second cycle. Use a one-shot.');
          b.release('green');
          b.machine<Conveyor>().clear();
          b.tap('green');
          b.run(6);
          b.check(b.machine<Conveyor>().blocks.length === 1, 'A second press should drop one more block.');
        },
      },
      {
        name: 'Pressing green during a cycle does nothing',
        see: 'seal-in',
        run(b) {
          const overlap = noOverlap(b);
          b.sim.setPressed('green', true);
          b.until(() => b.on('greenLight'), 0.3, 'The green light does not turn on when green is pressed.');
          b.sim.setPressed('green', false);
          let time = 0;
          for (; b.on('greenLight'); time += 0.4) {
            b.check(time < 7, 'The cycle does not end when green is pressed again and again.');
            b.sim.setPressed('green', time % 0.8 < 0.3 && time < 4);
            b.run(0.4, overlap);
          }
          b.check(near(time, 5, 0.5), 'Pressing green during the cycle changed its length. It should be 5 s.');
          b.run(3);
          b.check(!b.on('greenLight'), 'A press during the cycle started another one afterwards.');
        },
      },
      {
        name: 'E-stop cancels the cycle',
        see: 'xic-xio',
        run(b) {
          b.tap('green');
          b.until(() => b.on('top'), 3, 'The top solenoid never turns on.');
          checkEStop(b, 'top', 'The top solenoid');
          b.run(6, () => b.check(!b.on('top') && !b.on('bottom') && !b.on('greenLight'), 'The cycle resumed after the E-stop.'));
          b.tap('green');
          b.check(b.on('greenLight'), 'A new press of green should start a new cycle after an E-stop.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 14,
    title: 'Block Dispenser, Part 2',
    objective:
      'Join the dispenser and the conveyor into a machine that runs by itself: drop a block, carry it to PE2, stop, and drop the next one.',
    requirements: [
      'The dispenser starts with 3 blocks. You can refill it at any time.',
      'Green activates the system. The green light is on while a block is being dispensed.',
      'After 2 s one block is dispensed with the sequence from Part 1. Then the green light turns off.',
      'The conveyor carries that block to PE2 and turns off. Then the next block is dispensed, and so on.',
      'Whenever the conveyor runs, the yellow light blinks at a 0.5 s rate.',
      'The red light is on whenever the system is not activated.',
      'The E-stop stops and resets everything at any point.',
    ],
    devices: [ESTOP, GREEN],
    inputs: [ESTOP_IN, GREEN_IN, ...EYES_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT, YELLOW_OUT, ...SOLENOIDS_OUT],
    data: [
      { address: 'B3:0/0', symbol: 'SYSTEM ACTIVE' },
      { address: 'B3:0/1', symbol: 'PE2 PULSE' },
    ],
    createProcess: () => new Conveyor(3),
    teaches: [],
    concepts: [
      {
        title: 'Two phases that hand over',
        body: 'The machine is either dispensing or conveying, never both. The last dispenser timer starts the conveyor. A block arriving at PE2 stops it, and that starts the dispenser again.',
      },
      {
        title: 'Arriving is not the same as being there',
        body: 'When the conveyor starts, the previous block still sits in front of PE2. If you stop the belt whenever PE2 is on, it can never leave. Use a one-shot, so that only a newly arriving block counts.',
      },
      {
        title: 'Time or event?',
        body: 'The dispenser steps end after a time, so they end on a timer. The conveyor step ends on an event, so it ends on a photoeye.',
      },
    ],
    steps: [
      {
        title: 'System active',
        body: 'Green switches the system on and the E-stop switches it off, as in Experiment 7. The red light shows the opposite.',
        logic: 'IF the E-stop is healthy AND (green is pressed OR already active) THEN active. IF NOT active THEN red light.',
        ask: 'Which other rungs should begin with this bit?',
        answer: 'The ones that start something: the dispenser and the conveyor. Then the E-stop reaches everything through one bit.',
      },
      {
        title: 'Bring in the dispenser',
        body: 'Rebuild the timer chain from Part 1. This time it runs whenever the system is active and the conveyor is off.',
        logic: 'IF active AND the conveyor is NOT running THEN run the dispenser timers and turn on the green light.',
        ask: 'What resets the timer chain after a block has dropped?',
        answer: 'The conveyor starts. "Conveyor not running" goes false, so the first timer resets and the rest follow.',
      },
      {
        title: 'A pulse from PE2',
        body: 'Put an ONS behind PE2 and store the pulse in B3:0/1.',
        logic: 'IF a block has just arrived at PE2 THEN pulse for one scan.',
        ask: 'A block has been sitting at PE2 for ten seconds. Is the pulse on?',
        answer: 'No. ONS only fires on the change from false to true. It fires again after the beam has been clear.',
      },
      {
        title: 'The conveyor',
        body: 'The last dispenser timer starts it, it seals itself in, and the PE2 pulse stops it.',
        logic: 'IF active AND no PE2 pulse AND (the last timer is done OR the conveyor is running) THEN run the conveyor.',
        ask: 'Where does the previous block go?',
        answer: 'It rides on and falls into the bin while the new block travels to PE2.',
      },
      {
        title: 'Yellow light',
        body: 'Use the two-timer blinker from Experiment 12 with 0.5 s for both halves.',
        logic: 'IF the conveyor runs AND the first blink timer is NOT done THEN yellow light.',
        ask: 'Which numbers give half a second?',
        answer: 'Time base 0.01 and preset 50. The preset must be a whole number, so 0.5 with base 1.0 is not possible.',
      },
    ],
    hints: [
      'Reuse Part 1. Ask two questions: what starts the conveyor, and what tells you that the new block has arrived?',
      'An active bit, a PE2 one-shot pulse, five chained timers, the conveyor rung, three lights with two blink timers, and two solenoid rungs. Dispensing means "active and conveyor off".',
      'Pulse: XIC I:0/6, ONS B3:1/0, OTE B3:0/1. Chain start: XIC B3:0/0, XIO O:0/0, TON T4:0 1.0 2. Conveyor: XIC B3:0/0, XIO B3:0/1, a branch of XIC T4:4/DN and XIC O:0/0, OTE O:0/0.',
    ],
    walkthrough: [
      { rung: 'XIC I:0/0 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0 // System active', why: 'The enable rung from Experiment 7. The E-stop clears it and only green sets it again.' },
      {
        rung: 'XIC I:0/6 ONS B3:1/0 OTE B3:0/1 // A block has just arrived at PE2',
        why: 'The one-shot ignores the block that is already waiting there. Without it, the conveyor could never start a second time.',
      },
      { rung: 'XIC B3:0/0 XIO O:0/0 TON T4:0 1.0 2 // Wait 2 s', why: 'Dispensing happens while the system is active and the belt stands still. When the belt starts, the whole chain resets.' },
      { rung: 'XIC T4:0/DN TON T4:1 1.0 1 // Top solenoid time', why: 'The same chain as in Part 1.' },
      { rung: 'XIC T4:1/DN TON T4:2 0.01 50 // Pause', why: 'Half a second with nothing on.' },
      { rung: 'XIC T4:2/DN TON T4:3 1.0 1 // Bottom solenoid time', why: 'Starts after the pause.' },
      { rung: 'XIC T4:3/DN TON T4:4 0.01 50 // Pause, then hand over', why: 'Its DN bit is the start signal for the conveyor.' },
      {
        rung: 'XIC B3:0/0 XIO B3:0/1 BST XIC T4:4/DN NXB XIC O:0/0 BND OTE O:0/0 // Conveyor',
        why: 'Started by the last timer, held by itself, stopped by the arrival pulse or by the E-stop through B3:0/0.',
      },
      { rung: 'XIC B3:0/0 XIO O:0/0 OTE O:0/1 // Green: dispensing', why: 'Active and not conveying means that a block is being dispensed.' },
      { rung: 'XIO B3:0/0 OTE O:0/2 // Red: not activated', why: 'The opposite of the active bit.' },
      { rung: 'XIC T4:0/DN XIO T4:1/DN OTE O:0/4 // Top solenoid', why: 'On between the end of the wait and the end of its own second.' },
      { rung: 'XIC T4:2/DN XIO T4:3/DN OTE O:0/5 // Bottom solenoid', why: 'The same pattern, two stages later.' },
      { rung: 'XIC O:0/0 XIO T4:6/DN TON T4:5 0.01 50 // Blink: on time', why: 'Runs only while the conveyor runs.' },
      { rung: 'XIC T4:5/DN TON T4:6 0.01 50 // Blink: off time', why: 'When it is done, it resets the first blink timer.' },
      { rung: 'XIC O:0/0 XIO T4:5/DN OTE O:0/3 // Yellow light', why: 'On for the first half of each blink cycle.' },
    ],
    tests: [
      {
        name: 'Three automatic cycles',
        see: 'one-shot',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.check(b.on('redLight') && !b.on('greenLight'), 'Before activation, the red light should be on and green off.');
          b.sim.setPressed('green', true);
          b.until(() => b.on('greenLight'), 0.3, 'Pressing green should activate the system and turn on the green light.');
          b.sim.setPressed('green', false);
          for (let block = 1; block <= 3; block++) {
            b.check(!b.on('redLight'), 'The red light should be off while the system is active.');
            checkDispense(b);
            b.until(() => b.on('motor'), 0.3, 'The conveyor should start when the green light turns off.');
            b.until(
              () => !b.on('motor'), 8,
              'The conveyor never stops. It should stop when the block reaches PE2.',
            );
            const newest = belt.blocks[belt.blocks.length - 1];
            b.check(
              b.sim.sense('pe2') && newest.x > 50,
              'The conveyor stopped before the new block reached PE2. The previous block is still there when the belt starts, so react only to a newly arriving block (ONS).',
            );
            b.until(() => b.on('greenLight'), 0.3, 'After the conveyor stops, the next block should be dispensed.');
          }
          b.check(belt.fallen === 2, 'After three cycles, two blocks should be in the bin and one at PE2.');
        },
      },
      {
        name: 'Yellow light blinks while the conveyor runs',
        see: 'timers',
        run(b) {
          b.tap('green');
          b.until(() => { b.check(b.on('motor') || !b.on('yellowLight'), 'The yellow light should be off while the conveyor is stopped.'); return b.on('motor'); }, 8, 'The conveyor never starts.');
          const on = pulse(b, 'yellowLight', 1.5, 'The yellow light');
          b.check(near(on, 0.5), `The yellow light stays on for ${on.toFixed(2)} s. It should be 0.5 s.`);
          const off = b.until(() => b.on('yellowLight'), 1.5, 'The yellow light blinks only once.');
          b.check(near(off, 0.5), `The yellow light stays off for ${off.toFixed(2)} s. It should be 0.5 s.`);
        },
      },
      {
        name: 'E-stop stops and resets at any point',
        see: 'enable-bits',
        run(b) {
          for (const moment of ['top', 'bottom', 'motor']) {
            b.tap('green');
            b.until(() => b.on(moment), 9, `The ${moment === 'motor' ? 'conveyor' : `${moment} solenoid`} never turns on.`);
            b.press('estop');
            b.check(['motor', 'top', 'bottom', 'greenLight', 'yellowLight'].every((key) => !b.on(key)), 'The E-stop should turn off the conveyor, both solenoids and the green and yellow lights.');
            b.check(b.on('redLight'), 'The red light should be on after an E-stop.');
            b.release('estop');
            b.run(6, () => b.check(!b.on('motor') && !b.on('top') && !b.on('bottom'), 'The machine started again by itself after the E-stop.'));
          }
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'stopwatch',
    id: 16,
    title: 'Simple Counters and Compares',
    objective:
      'Count button presses and use the count to drive two lights. In the same program, turn one timer and three counters into a stopwatch.',
    requirements: [
      'Part 1: count presses of the green button in C5:0.',
      'The red light is on when the count is more than 4 and less than 8. Use compare instructions.',
      'The green light is on when the count is 10 or more. Use the DN bit of the counter.',
      'At 12 presses the count goes back to 0 and begins again.',
      'Part 2: the small red button starts the stopwatch, the big red button (E-stop) stops it, and RESET clears it.',
      'C5:1 counts seconds, C5:2 minutes and C5:3 hours. 60 seconds make a minute and 60 minutes make an hour.',
      'Every timer must use the 0.001 s time base.',
    ],
    devices: [
      { ...ESTOP, label: 'BIG RED (STOP)' },
      GREEN,
      { id: 'start', kind: 'button', label: 'SMALL RED (START)', color: 'red' },
      { id: 'reset', kind: 'button', label: 'RESET', color: 'black' },
    ],
    inputs: [
      { ...ESTOP_IN, symbol: 'BIG RED PB (NC)' },
      GREEN_IN,
      { address: 'I:0/4', symbol: 'SMALL RED PB (NO)', key: 'start' },
      { address: 'I:0/5', symbol: 'RESET PB (NO)', key: 'reset' },
    ],
    outputs: LIGHTS_OUT,
    data: [
      { address: 'C5:0', symbol: 'PRESS COUNT' },
      { address: 'C5:1', symbol: 'SECONDS' },
      { address: 'C5:2', symbol: 'MINUTES' },
      { address: 'C5:3', symbol: 'HOURS' },
      { address: 'B3:0/0', symbol: 'STOPWATCH RUNNING' },
    ],
    teaches: ['counters', 'CTU', 'GRT', 'LES', 'GEQ', 'LIM'],
    concepts: [
      {
        title: 'CTU counts changes',
        body: 'A counter adds one when its rung changes from false to true. Holding the button for a second still counts as one press. ACC is the count, PRE is the goal, and DN is on while ACC is at or above PRE.',
      },
      {
        title: 'Compare instructions',
        body: 'GRT (greater than), LES (less than) and the others sit on the left of a rung like contacts. They compare two numbers and are true or false.',
      },
      {
        title: 'A timer that restarts itself',
        body: 'Put XIO T4:0/DN in front of TON T4:0. When it finishes, DN breaks its own rung and the timer starts again. DN is on for exactly one scan each second, which is a perfect pulse for a counter.',
      },
      {
        title: 'Cascaded counters',
        body: 'When seconds reach 60, C5:1/DN does two jobs: it counts one minute and it resets the seconds. Count the minute first, then reset.',
      },
      {
        title: 'Why the stopwatch runs slightly slow',
        body: 'Each restart of the timer costs about one scan. This trainer scans every 10 ms, so it loses about a second per minute. A real MicroLogix scans much faster and loses less.',
      },
    ],
    steps: [
      {
        title: 'Count the presses',
        body: 'Let green drive CTU C5:0 with preset 10 through an ONS. Watch C5:0 in the data tables.',
        logic: 'IF green has just been pressed THEN count one.',
        ask: 'CTU already counts only changes. What is the ONS good for?',
        answer: 'It matters at press 12. RES also clears the counter\'s memory of the rung. If green is still held on the next scan, the counter sees a "new" press and counts 1. With the ONS the rung is already false by then.',
      },
      {
        title: 'Reset at 12',
        body: 'Compare the count with 12 and reset the counter.',
        logic: 'IF the count is 12 or more THEN reset the count.',
        ask: 'The preset is 10. Can the counter reach 12?',
        answer: 'Yes. A counter keeps counting after its preset. DN just stays on.',
      },
      {
        title: 'The two lights',
        body: 'Red needs two compares in series. Green needs only the DN bit.',
        logic: 'IF count > 4 AND count < 8 THEN red. IF count ≥ 10 (DN) THEN green.',
        ask: 'For which counts is the red light on?',
        answer: 'For 5, 6 and 7. "More than 4" leaves out 4, and "less than 8" leaves out 8.',
      },
      {
        title: 'A one-second pulse',
        body: 'Build a start/stop rung for the stopwatch. While it runs, let T4:0 restart itself every second. Use base 0.001.',
        logic: 'IF the stopwatch runs AND the timer is NOT done THEN time 1000 ms.',
        ask: 'Which preset gives one second with base 0.001?',
        answer: '1000, because 1000 × 0.001 s = 1 s.',
      },
      {
        title: 'Seconds, minutes, hours',
        body: 'Chain three counters. Each one is reset by its own DN bit or by RESET, and the next one counts that DN bit first.',
        logic: 'IF seconds are done THEN count a minute, then reset the seconds.',
        ask: 'What goes wrong if the seconds are reset above the rung that counts minutes?',
        answer: 'RES clears C5:1/DN. The minute rung below would never see it, and the minutes would stay at 0.',
      },
    ],
    hints: [
      'These are two separate programs that share one file. Finish the press counter first and test it up to 12 presses.',
      'Part 1 needs four rungs: count, reset, red, green. Part 2 needs a start/stop bit, one self-restarting timer, three counters and three resets. Count the next unit before you reset the last one.',
      'Part 1: XIC I:0/3, ONS B3:1/0, CTU C5:0 10. GEQ C5:0.ACC 12, RES C5:0. GRT C5:0.ACC 4, LES C5:0.ACC 8, OTE O:0/2. Part 2: XIC B3:0/0, XIO T4:0/DN, TON T4:0 0.001 1000, then XIC T4:0/DN, CTU C5:1 60.',
    ],
    walkthrough: [
      { rung: 'XIC I:0/3 ONS B3:1/0 CTU C5:0 10 // Count presses', why: 'One count per press. The ONS keeps a held button from counting again right after the reset at 12.' },
      { rung: 'GEQ C5:0.ACC 12 RES C5:0 // Start over at 12', why: 'The compare looks at the count itself, because DN is already used up at 10. This rung is above the lights, so they never see the 12.' },
      { rung: 'GRT C5:0.ACC 4 LES C5:0.ACC 8 OTE O:0/2 // Red: 5, 6 or 7', why: 'Two compares in series work like two contacts in series. Both must be true.' },
      { rung: 'XIC C5:0/DN OTE O:0/1 // Green: 10 or more', why: 'DN is on while the count is at or above the preset of 10, so no compare is needed.' },
      { rung: 'XIC I:0/0 BST XIC I:0/4 NXB XIC B3:0/0 BND OTE B3:0/0 // Stopwatch running', why: 'A start/stop station. The big red button is NC, so XIC lets the clock run while it is not pressed.' },
      { rung: 'XIC B3:0/0 XIO T4:0/DN TON T4:0 0.001 1000 // One pulse per second', why: 'The timer breaks its own rung when it is done, so DN is on for one scan each second.' },
      { rung: 'XIC T4:0/DN CTU C5:1 60 // Seconds', why: 'Counts the pulses.' },
      { rung: 'XIC C5:1/DN CTU C5:2 60 // Minutes', why: 'At 60 seconds DN turns on, and that change counts one minute.' },
      { rung: 'BST XIC C5:1/DN NXB XIC I:0/5 BND RES C5:1 // Clear seconds', why: 'After the minute is counted, the seconds go back to 0. RESET clears them too.' },
      { rung: 'XIC C5:2/DN CTU C5:3 24 // Hours', why: 'The same pattern one level higher.' },
      { rung: 'BST XIC C5:2/DN NXB XIC I:0/5 BND RES C5:2 // Clear minutes', why: 'After the hour is counted.' },
      { rung: 'XIC I:0/5 RES C5:3 // Clear hours', why: 'Hours are cleared only by hand.' },
    ],
    tests: [
      {
        name: 'Part 1: counter, red light and green light',
        see: 'counters',
        run(b) {
          for (let round = 0; round < 2; round++) {
            for (let press = 1; press <= 12; press++) {
              b.press('green');
              b.run(0.3);
              b.release('green');
              const count = press === 12 ? 0 : press;
              const shown = b.word('C5:0.ACC');
              b.check(shown === count, `After ${press} presses C5:0 shows ${shown}. It should be ${count}.${press === 12 ? ' Holding the button must not add a count after the reset, so use an ONS.' : ''}`);
              b.check(b.on('redLight') === (count > 4 && count < 8), `With ${count} presses the red light should be ${count > 4 && count < 8 ? 'on' : 'off'}. It is on for more than 4 and less than 8.`);
              b.check(b.on('greenLight') === count >= 10, `With ${count} presses the green light should be ${count >= 10 ? 'on' : 'off'}. Use C5:0/DN with a preset of 10.`);
            }
          }
        },
      },
      {
        name: 'Part 2: start, stop and reset',
        see: 'seal-in',
        run(b) {
          b.run(2);
          b.check(b.word('C5:1.ACC') === 0, 'The seconds count before the small red button is pressed.');
          b.tap('start');
          b.run(20);
          const s = b.word('C5:1.ACC');
          b.check(s >= 19 && s <= 20, `C5:1 shows ${s} after 20 s. Drive the CTU from a timer that restarts itself every second.`);
          b.tap('estop');
          const held = b.word('C5:1.ACC');
          b.run(3);
          b.check(b.word('C5:1.ACC') === held, 'The big red button should stop the stopwatch.');
          b.tap('start');
          b.run(2.5);
          b.check(b.word('C5:1.ACC') > held, 'The stopwatch should continue when it is started again.');
          b.sim.plc.mem.C5[2].acc = 5;
          b.sim.plc.mem.C5[3].acc = 2;
          b.tap('estop');
          b.tap('reset');
          b.check(NUMBERS.every((n) => b.word(`C5:${n}.ACC`) === 0), 'RESET should clear seconds, minutes and hours.');
        },
      },
      {
        name: 'Part 2: seconds and minutes roll over',
        see: 'counters',
        run(b) {
          b.tap('start');
          b.run(62.5, () => b.check(b.word('C5:1.ACC') <= 60, 'Seconds went past 60. Reset C5:1 when it is done.'));
          b.check(b.word('C5:2.ACC') === 1 && b.word('C5:1.ACC') < 5, 'After 60 seconds, C5:2 should show 1 and C5:1 should start again from 0.');
          b.sim.plc.mem.C5[1].acc = 58;
          b.sim.plc.mem.C5[2].acc = 59;
          b.run(3.5);
          b.check(b.word('C5:3.ACC') === 1 && b.word('C5:2.ACC') === 0, 'At 59:59 the next second should show 1 hour, 0 minutes.');
        },
      },
      {
        name: 'Timers use the 0.001 s time base',
        see: 'TON',
        run(b) {
          const timers = timerInstructions(b.rungs);
          b.check(timers.length > 0, 'The stopwatch needs a timer.');
          b.check(timers.every((t) => t.args[1] === '0.001'), 'Every timer in this lab must use the 0.001 s time base.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 17,
    title: 'Conveyor Counter',
    objective:
      'Drop five blocks close together, then run them down the belt. Four ride off the end into the bin. The fifth must stop at the very edge.',
    requirements: [
      'Selector left (AUTO): green starts a batch. The big red E-stop disables it.',
      'The dispenser drops 5 blocks in a row. Between drops the conveyor jogs briefly, so the blocks sit about 1 inch apart.',
      'After the fifth drop the conveyor runs continuously.',
      'The first 4 blocks run off the end into the bin.',
      'The conveyor stops after the fifth block has passed PE2, as close to the edge as possible without falling off.',
      'Selector right (MANUAL): green jogs the conveyor. Selector center (OFF): nothing runs.',
    ],
    devices: [ESTOP, selector('AUTO', 'OFF', 'MANUAL'), GREEN],
    inputs: [{ ...ESTOP_IN, symbol: 'BIG RED E-STOP (NC)' }, ...selectorIn('AUTO', 'MANUAL'), GREEN_IN, ...EYES_IN],
    outputs: [MOTOR_OUT, ...SOLENOIDS_OUT],
    data: [
      { address: 'C5:0', symbol: 'BLOCKS DROPPED' },
      { address: 'C5:1', symbol: 'BLOCKS AT PE2' },
      { address: 'B3:0/0', symbol: 'BATCH RUNNING' },
      { address: 'T4:2', symbol: 'JOG TIME' },
      { address: 'T4:3', symbol: 'OVERRUN TIME' },
    ],
    createProcess: () => new Conveyor(5),
    teaches: [],
    concepts: [
      {
        title: 'Two counters, two questions',
        body: 'C5:0 answers "have I dropped five?" and C5:1 answers "has the fifth one arrived at PE2?". One counter cannot answer both, because the blocks arrive long after they are dropped.',
      },
      {
        title: 'From distance to time',
        body: 'The belt moves 15 cm (about 6 in) per second and a block is 8 cm long. For a gap of 1 inch (2.5 cm) the belt must move about 10.5 cm between drops. 10.5 ÷ 15 = 0.7 s.',
      },
      {
        title: 'DN stays on',
        body: 'C5:0/DN turns on at the fifth drop and stays on until RES. That steady signal ends the dropping and keeps the conveyor running.',
      },
      {
        title: 'Reuse what works',
        body: 'The dropper is the timer chain from Experiment 13 running in a loop. The stop near the edge is the 2 s overrun from Experiment 12.',
      },
    ],
    steps: [
      {
        title: 'Batch bit and clean counters',
        body: 'Green in AUTO starts the batch. While no batch is running, reset both counters.',
        logic: 'IF the E-stop is healthy AND in AUTO AND the overrun is NOT done AND (green OR already running) THEN batch. IF NOT batch THEN reset the counters.',
        ask: 'Why reset the counters while the batch is off, and not when it starts?',
        answer: 'Either works. This way an E-stop in the middle of a batch also leaves clean counters, so the next batch always starts from zero.',
      },
      {
        title: 'Drop and jog in a loop',
        body: 'Chain three timers: top solenoid 1 s, bottom solenoid 1 s, jog 0.7 s. The last DN restarts the chain.',
        logic: 'IF batch AND fewer than 5 dropped AND the jog is NOT done THEN run the chain.',
        ask: 'When is the right moment to count a dropped block?',
        answer: 'When the bottom solenoid time is over (T4:1/DN). The block is on the belt by then, and DN changes once per cycle.',
      },
      {
        title: 'The conveyor',
        body: 'It has three reasons to run: jogging between drops, five blocks dropped, or green in MANUAL.',
        logic: 'IF jog time OR five dropped OR (E-stop healthy AND MANUAL AND green) THEN run the conveyor.',
        ask: 'Why does the E-stop appear only on the MANUAL path?',
        answer: 'In AUTO the E-stop ends the batch. That resets the timers and counters above, so the other two paths are already false.',
      },
      {
        title: 'Count at PE2 and stop',
        body: 'Count blocks at PE2 with C5:1. When it is done, let a 2 s timer run and end the batch with it.',
        logic: 'IF five blocks have reached PE2 THEN wait 2 s THEN end the batch.',
        ask: 'The block is at 64 cm when PE2 sees it, and the belt ends at 100 cm. Where does it stop after 2 s?',
        answer: '64 + 2 × 15 = 94 cm. The block in front of it is 10.5 cm further, at 104.5 cm, so it has just fallen off.',
      },
    ],
    hints: [
      'Split it into parts that you know: a batch bit, a dropper that loops, a conveyor with several reasons to run, and "stop 2 s after an event".',
      'C5:0 counts drops and ends the dropping phase. C5:1 counts arrivals at PE2 and starts the 2 s timer. That timer ends the batch, and the end of the batch resets both counters.',
      'Chain: T4:0 0.01/100 (top), T4:1 0.01/100 (bottom), T4:2 0.01/70 (jog). T4:1/DN counts C5:0 5. XIC I:0/6 counts C5:1 5, and C5:1/DN runs T4:3 1.0/2. Motor: a branch of T4:1/DN, C5:0/DN, and the MANUAL path.',
    ],
    walkthrough: [
      {
        rung: 'XIC I:0/0 XIC I:0/1 XIO T4:3/DN BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0 // Batch running',
        why: 'A start/stop station with three ways to stop: E-stop, leaving AUTO, or the finished overrun.',
      },
      { rung: 'XIO B3:0/0 BST RES C5:0 NXB RES C5:1 BND // Clear the counters between batches', why: 'As soon as the batch ends, both counts are 0 and ready for the next one.' },
      {
        rung: 'XIC B3:0/0 XIO C5:0/DN XIO T4:2/DN TON T4:0 0.01 100 // Top solenoid time',
        why: 'The start of the loop. T4:2/DN restarts it, and C5:0/DN ends it after five drops.',
      },
      { rung: 'XIC T4:0/DN TON T4:1 0.01 100 // Bottom solenoid time', why: 'Starts when the block is in the chamber.' },
      { rung: 'XIC T4:1/DN TON T4:2 0.01 70 // Jog time', why: '0.7 s at 15 cm/s moves the belt 10.5 cm: one block plus one inch.' },
      { rung: 'XIC T4:1/DN CTU C5:0 5 // Count drops', why: 'T4:1/DN turns on once per cycle, just after the block has landed.' },
      { rung: 'XIC I:0/6 CTU C5:1 5 // Count arrivals at PE2', why: 'The inch between the blocks lets the beam clear, so each block gives one count.' },
      { rung: 'XIC C5:1/DN TON T4:3 1.0 2 // Overrun', why: 'The fifth block travels 30 cm further, close to the edge. Then the batch ends.' },
      { rung: 'XIC B3:0/0 XIO C5:0/DN XIO T4:0/DN OTE O:0/4 // Top solenoid', why: 'On during the first second of each cycle. It loads the chamber.' },
      { rung: 'XIC T4:0/DN XIO T4:1/DN OTE O:0/5 // Bottom solenoid', why: 'On during the second second. It cannot overlap with the top one.' },
      {
        rung: 'BST XIC T4:1/DN NXB XIC C5:0/DN NXB XIC I:0/0 XIC I:0/2 XIC I:0/3 BND OTE O:0/0 // Conveyor',
        why: 'The first path is the jog between drops. The second runs the belt after the fifth drop. The third is the MANUAL jog.',
      },
    ],
    tests: [
      {
        name: 'Drops five blocks about 1 inch apart',
        see: 'counters',
        run(b) {
          const belt = b.machine<Conveyor>();
          const overlap = noOverlap(b);
          b.select('L');
          b.run(1);
          b.check(!b.on('motor') && !b.on('top'), 'The machine started before green was pressed.');
          b.tap('green');
          const down = () => belt.blocks.filter((block) => block.state === 'belt').length + belt.fallen;
          b.until(() => { overlap(); return down() === 5; }, 40, 'The dispenser did not drop five blocks.');
          b.check(belt.fallen === 0, 'A block fell off before all five were dropped. Jog the conveyor only briefly between drops.');
          const places = belt.blocks.map((block) => block.x).sort((x, y) => x - y);
          places.slice(1).forEach((x, i) => {
            const gap = x - places[i] - 8;
            b.check(gap > 0.8 && gap < 5.5, `The gap between two blocks is ${gap.toFixed(1)} cm. It should be about 1 inch (2.5 cm). Change the jog time.`);
          });
        },
      },
      {
        name: 'Four blocks fall and the fifth stops at the edge, twice',
        see: 'counters',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.select('L');
          for (let batch = 1; batch <= 2; batch++) {
            belt.clear();
            belt.refill();
            b.tap('green');
            b.until(() => belt.blocks.length === 5, 40, 'The dispenser did not drop five blocks.');
            b.run(1.5);
            b.check(b.on('motor'), 'After the fifth drop the conveyor should run continuously.');
            b.until(() => !b.on('motor'), 20, 'The conveyor never stops. Count the blocks at PE2 and stop after the fifth.');
            b.run(3);
            b.check(!b.on('motor') && !b.on('top'), 'The machine started again without a new press of green.');
            b.check(belt.fallen === 4, `${belt.fallen} blocks fell off. It should be exactly 4.`);
            const [last] = belt.blocks;
            b.check(last.x > 88, 'The fifth block should stop closer to the edge of the belt.');
          }
        },
      },
      {
        name: 'E-stop ends the batch and the next one is complete',
        see: 'enable-bits',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.select('L');
          b.tap('green');
          b.until(() => b.on('motor'), 5, 'The conveyor should jog after the first drop.');
          checkEStop(b, 'motor', 'The conveyor');
          b.run(4, () => b.check(!b.on('top') && !b.on('bottom') && !b.on('motor'), 'The batch resumed after the E-stop.'));
          belt.clear();
          belt.refill();
          b.tap('green');
          b.until(() => belt.blocks.length === 5, 40, 'After an E-stop the next batch should drop five blocks again. Reset the drop counter.');
        },
      },
      {
        name: 'MANUAL jogs and OFF stops',
        see: 'enable-bits',
        run(b) {
          b.press('green');
          b.run(1);
          b.check(!b.on('motor') && !b.on('top'), 'Something runs with the selector in OFF.');
          b.release('green');
          b.select('R');
          b.check(!b.on('motor'), 'In MANUAL the conveyor should wait for the green button.');
          b.press('green');
          b.run(1.5);
          b.check(b.on('motor') && !b.on('top') && !b.on('bottom'), 'In MANUAL, holding green should run only the conveyor.');
          b.press('estop');
          b.check(!b.on('motor'), 'The E-stop does not stop the conveyor in MANUAL.');
          b.release('estop');
          b.release('green');
          b.check(!b.on('motor'), 'In MANUAL the conveyor should stop when green is released.');
          b.select('L');
          b.tap('green');
          b.run(0.5);
          b.check(b.on('top'), 'In AUTO, green should start a batch with the top solenoid.');
          b.select('C');
          b.run(3, () => b.check(!b.on('motor') && !b.on('top') && !b.on('bottom'), 'The batch keeps running after the selector is turned to OFF.'));
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'strobe',
    id: 18,
    title: 'Controlled Strobe Light',
    objective:
      'Flash two lights in turn at four speeds, using at most two timers. Instead of adding timers, you change a timer while the program runs.',
    requirements: [
      'Input #2 selects the speed. Push 1: each light is on for 2 s, in turn. Push 2: 1 s. Push 3: 500 ms. Push 4: 150 ms.',
      'Push 5 turns all lights off and resets, so the next push starts at 2 s again.',
      'While running, exactly one light is on.',
      'Input #1 turns all lights off but remembers the speed. The next push of Input #2 continues at that same speed.',
      'Use no more than two timers.',
    ],
    devices: [
      { id: 'pause', kind: 'button', label: 'INPUT #1 STOP/PAUSE', color: 'red' },
      { id: 'speed', kind: 'button', label: 'INPUT #2 CYCLE', color: 'blue' },
    ],
    inputs: [
      { address: 'I:0/0', symbol: 'INPUT #1 STOP/PAUSE', key: 'pause' },
      { address: 'I:0/1', symbol: 'INPUT #2 CYCLE PB', key: 'speed' },
    ],
    outputs: [
      { address: 'O:0/0', symbol: 'STROBE A', key: 'strobeA' },
      { address: 'O:0/1', symbol: 'STROBE B', key: 'strobeB' },
    ],
    data: [
      { address: 'N7:0', symbol: 'SPEED NUMBER (0 = OFF)' },
      { address: 'B3:0/0', symbol: 'PAUSED' },
      { address: 'B3:1/1', symbol: 'CYCLE PULSE' },
      { address: 'T4:0', symbol: 'STROBE A TIME' },
      { address: 'T4:1', symbol: 'STROBE B TIME' },
    ],
    teaches: ['state-machine', 'ADD', 'MOV', 'EQU'],
    concepts: [
      {
        title: 'Two-timer flasher',
        body: "The first timer times light A, and its DN bit starts the second timer for light B. When the second one is done it resets the first, and the cycle repeats.",
      },
      {
        title: 'A preset is just a number in memory',
        body: 'T4:0.PRE can be the destination of a MOV. Change it, and the same timer runs at a new speed.',
      },
      {
        title: 'Remember where you are',
        body: 'N7:0 holds the current speed as a number: 0 is off and 1 to 4 are the speeds. Add 1 on each push. When it passes 4, move 0 back into it.',
      },
      {
        title: 'Paused is a separate fact',
        body: 'Pausing must not change the speed number. Keep "paused" in its own bit. Then the number is still there when you continue.',
      },
    ],
    steps: [
      {
        title: 'One pulse per push',
        body: 'Put an ONS behind Input #2 and store the pulse in a bit. Several rungs need it.',
        logic: 'IF Input #2 has just been pressed THEN pulse for one scan.',
        ask: 'What would ADD do without the one-shot?',
        answer: 'It would add 1 on every scan while the button is held, about ten times in a short press.',
      },
      {
        title: 'Speed number and pause bit',
        body: 'The pulse adds 1 to N7:0, but only if nothing is paused. It also clears the paused bit. Input #1 sets the paused bit.',
        logic: 'IF pulse AND NOT paused THEN speed + 1. IF pulse THEN clear paused. IF Input #1 AND speed > 0 THEN set paused.',
        ask: 'Why must the ADD rung be above the rung that clears the paused bit?',
        answer: 'The ADD has to see the paused bit as it was before the push. If it were cleared first, continuing would also change the speed.',
      },
      {
        title: 'Load the presets',
        body: 'One EQU rung per speed moves the same preset into both timers.',
        logic: 'IF the speed is 1 THEN preset 200 (2 s). IF 2 THEN 100. IF 3 THEN 50. IF 4 THEN 15.',
        ask: 'Which time base allows 150 ms with a whole-number preset?',
        answer: '0.01 s with preset 15. Base 0.001 works too, with preset 150.',
      },
      {
        title: 'The flasher',
        body: 'Run T4:0 while the speed is above 0 and nothing is paused. T4:0/DN runs T4:1.',
        logic: 'IF running AND timer A is NOT done THEN light A. IF timer A is done THEN light B.',
        ask: 'How do both lights go off with a pause?',
        answer: 'The rung of T4:0 goes false, so its DN turns off. Light B follows DN, and light A has the same conditions as the timer.',
      },
    ],
    hints: [
      'Make the lights alternate at one fixed speed first. Then change the presets by hand in the data table and watch. Only then add the push button.',
      'You need: a pulse rung, an ADD rung, a rollover rung, two rungs for the paused bit, four EQU/MOV rungs, two timer rungs and two light rungs.',
      'XIC B3:1/1, XIO B3:0/0, ADD N7:0 1 N7:0. GRT N7:0 4, MOV 0 N7:0. EQU N7:0 1 moves 200 into T4:0.PRE and T4:1.PRE. T4:0 runs on GRT N7:0 0, XIO B3:0/0 and XIO T4:1/DN.',
    ],
    walkthrough: [
      { rung: 'XIC I:0/1 ONS B3:1/0 OTE B3:1/1 // One pulse per push of Input #2', why: 'Three rungs use this push, so the pulse is stored in a bit of its own.' },
      { rung: 'XIC B3:1/1 XIO B3:0/0 ADD N7:0 1 N7:0 // Next speed, unless paused', why: 'XIO B3:0/0 blocks the ADD while paused. That push only means "continue".' },
      { rung: 'GRT N7:0 4 MOV 0 N7:0 // Push 5 turns everything off', why: '5 is not a speed. The number goes straight back to 0, which means off.' },
      { rung: 'XIC B3:1/1 OTU B3:0/0 // Continue', why: 'Any push of Input #2 ends the pause. This rung is below the ADD, so the ADD still saw the pause.' },
      { rung: 'XIC I:0/0 GRT N7:0 0 OTL B3:0/0 // Pause', why: 'Latches the pause. The compare avoids a pause while the lights are off, because the next push should then start at 2 s.' },
      { rung: 'EQU N7:0 1 BST MOV 200 T4:0.PRE NXB MOV 200 T4:1.PRE BND // 2 s', why: 'With time base 0.01, 200 means 2 seconds. Both timers get the same value.' },
      { rung: 'EQU N7:0 2 BST MOV 100 T4:0.PRE NXB MOV 100 T4:1.PRE BND // 1 s', why: 'The same for the second speed.' },
      { rung: 'EQU N7:0 3 BST MOV 50 T4:0.PRE NXB MOV 50 T4:1.PRE BND // 500 ms', why: 'The same for the third speed.' },
      { rung: 'EQU N7:0 4 BST MOV 15 T4:0.PRE NXB MOV 15 T4:1.PRE BND // 150 ms', why: 'The same for the fourth speed.' },
      { rung: 'GRT N7:0 0 XIO B3:0/0 XIO T4:1/DN TON T4:0 0.01 200 // Time for strobe A', why: 'Runs only with a speed selected and no pause. T4:1/DN restarts the pair.' },
      { rung: 'XIC T4:0/DN TON T4:1 0.01 200 // Time for strobe B', why: 'Takes over when the first timer is done.' },
      { rung: 'GRT N7:0 0 XIO B3:0/0 XIO T4:0/DN OTE O:0/0 // Strobe A', why: 'On during the first half of the cycle.' },
      { rung: 'XIC T4:0/DN OTE O:0/1 // Strobe B', why: 'On during the second half. When T4:0 resets, the light goes out with it.' },
    ],
    tests: [
      {
        name: 'Four speeds, then off, then 2 s again',
        see: 'state-machine',
        run(b) {
          b.run(2, () => b.check(!b.on('strobeA') && !b.on('strobeB'), 'A light is on before Input #2 is pushed.'));
          const speeds = [2, 1, 0.5, 0.15, 0, 2];
          speeds.forEach((seconds, i) => {
            b.press('speed');
            b.run(0.3);
            b.release('speed');
            if (!seconds) {
              b.run(5, () => b.check(!b.on('strobeA') && !b.on('strobeB'), 'Push 5 should turn all lights off.'));
              return;
            }
            for (const [key, name] of [['strobeA', 'Strobe A'], ['strobeB', 'Strobe B']]) {
              pulse(b, key, 5, name);
              const on = pulse(b, key, 5, name);
              b.check(near(on, seconds, 0.03), `After push ${i + 1}, ${name} was on for ${on.toFixed(2)} s. It should be ${seconds} s.`);
            }
          });
        },
      },
      {
        name: 'Exactly one light is on while running',
        see: 'timers',
        run(b) {
          for (let push = 0; push < 4; push++) {
            b.tap('speed');
            b.run(5, () => b.check(b.on('strobeA') !== b.on('strobeB'), 'Both lights were on, or both were off, while running.'));
          }
        },
      },
      {
        name: 'Input #1 pauses and keeps the speed',
        see: 'state-machine',
        run(b) {
          b.tap('speed');
          b.tap('speed');
          b.run(1);
          b.tap('pause');
          b.run(5, () => b.check(!b.on('strobeA') && !b.on('strobeB'), 'All lights should stay off after Input #1 is pushed.'));
          b.tap('speed');
          pulse(b, 'strobeA', 5, 'Strobe A');
          const on = pulse(b, 'strobeA', 5, 'Strobe A');
          b.check(near(on, 1, 0.03), `The speed was 1 s before the pause, but strobe A is now on for ${on.toFixed(2)} s. The first push after a pause should only continue.`);
          b.tap('speed');
          pulse(b, 'strobeA', 5, 'Strobe A');
          const next = pulse(b, 'strobeA', 5, 'Strobe A');
          b.check(near(next, 0.5, 0.03), 'After continuing, the next push should select the next speed.');
        },
      },
      {
        name: 'Input #1 does nothing while the lights are off',
        see: 'GRT',
        run(b) {
          b.tap('pause');
          b.tap('speed');
          b.run(1);
          b.check(b.on('strobeA') !== b.on('strobeB'), 'Push 1 should start the lights, even if Input #1 was pushed before.');
        },
      },
      {
        name: 'No more than two timers',
        see: 'state-machine',
        run(b) {
          const used = timersUsed(b.rungs);
          b.check(used <= 2, `Your program uses ${used} timers. The limit is 2.`);
          b.check(used > 0, 'Your program uses no timers.');
        },
      },
    ],
  },
];
