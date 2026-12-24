import { instructions } from '../engine/instructions';
import { parseAddress } from '../engine/address';
import type { Rung } from '../engine/instructions';
import { Conveyor } from '../sim/conveyor';
import type { Bench } from './bench';
import {
  checkEStop, ESTOP, ESTOP_IN, EYES_IN, GREEN, GREEN_IN, LIGHTS_OUT, MOTOR_OUT, RED, RED_IN, selector, selectorIn, SOLENOIDS_OUT,
} from './common';
import type { Device, IoPoint, PlcLab } from './types';

const NUMBERS = [1, 2, 3];
const numbered = (n: number): Device => ({ id: `b${n}`, kind: 'button', label: `BUTTON #${n}`, color: 'blue' });

/** The timers a program uses. Experiment 18 allows only two. */
export function timersUsed(rungs: Rung[]): number {
  const timers = new Set<number>();
  for (const rung of rungs) {
    for (const instr of instructions(rung.nodes)) {
      const ref = parseAddress(instr.args[0] ?? '');
      if (['TON', 'TOF', 'RTO'].includes(instr.op) && ref?.kind === 'struct') timers.add(ref.index);
    }
  }
  return timers.size;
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

export const timerLabs: PlcLab[] = [
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 12,
    title: 'Basic Timers and Conveyor',
    objective:
      'Meet the three timers. In CW the conveyor must overrun by exactly 2 seconds, so the block stops at the very edge of the belt. In CCW you build a small test bench that shows how TON, TOF and RTO differ.',
    requirements: [
      'Selector right (CW): a block at PE1 starts the belt. When it reaches PE2 the belt runs 2 s more, then stops with the block still on it.',
      'The blinking light flashes 0.5 s on, 0.5 s off while the belt runs, and is off otherwise.',
      'Selector left (CCW): holding Button #1 for 2 s turns the green light on (TON).',
      'CCW: Button #2 turns the yellow light on at once, and it stays on for 2 s after release (TOF).',
      'CCW: Button #3 turns the red light on after 3 s of total press time (RTO). The green button clears it.',
      'Center or E-stop: the belt stops, and releasing the E-stop does not restart it.',
    ],
    devices: [ESTOP, selector('CCW', 'CENTER', 'CW'), GREEN, ...NUMBERS.map(numbered)],
    inputs: [
      ESTOP_IN,
      ...selectorIn('CCW', 'CW'),
      GREEN_IN,
      ...EYES_IN,
      ...NUMBERS.map((n): IoPoint => ({ address: `I:0/${n + 6}`, symbol: `BUTTON #${n}`, key: `b${n}` })),
    ],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT, { address: 'O:0/4', symbol: 'BLINKING LIGHT', key: 'blink', lamp: 'yellow' }],
    createProcess: () => new Conveyor(false),
    concepts: [
      {
        title: 'TON, TOF and RTO',
        body: 'TON delays turning on and forgets its time whenever its rung goes false. TOF turns on at once and delays turning off. RTO adds up time over many presses and only RES clears it.',
      },
      {
        title: 'Timer bits',
        body: 'EN follows the rung. TT is on while the timer is counting. DN is the result: the time is up (TON, RTO), or not up yet (TOF).',
      },
      {
        title: 'Time base and preset',
        body: 'The delay is preset × time base. A 0.5 s delay needs base 0.01 and preset 50, because presets are whole numbers.',
      },
    ],
    hints: [
      'Build the belt first. You need a "block is travelling" bit that starts at PE1 and ends at PE2. What kind of timer keeps something on for a while after that bit goes off?',
      'Travel bit (B3:0/0) drives TOF T4:0 with a 2 s preset. The motor uses T4:0/DN with the E-stop and CW in series. For the blinker, two TONs start each other in a loop.',
      'Motor: XIC I:0/0, XIC I:0/2, XIC T4:0/DN, then a branch of XIC B3:0/0 and XIC O:0/0, so an E-stop breaks the seal. Blinker: XIC O:0/0, XIO T4:2/DN runs T4:1, and T4:1/DN runs T4:2. Both use base 0.01 and preset 50.',
    ],
    tests: [
      {
        name: 'Belt stops 2 s after PE2 with the block on the edge',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.select('R');
          b.run(0.5);
          b.check(!b.on('motor'), 'The belt runs with no block on it.');
          belt.place();
          b.until(() => b.sim.sense('pe2'), 6, 'The conveyor did not carry the block from PE1 to PE2.');
          const overrun = b.until(() => !b.on('motor'), 4, 'The conveyor did not stop after PE2.');
          b.check(near(overrun, 2, 0.12), `The conveyor stopped ${overrun.toFixed(1)} s after PE2. It should be 2 seconds.`);
          b.run(3);
          b.check(!b.on('motor') && belt.blocks.length === 1 && belt.fallen === 0, 'The block did not stay on the edge of the belt.');
        },
      },
      {
        name: 'Blinking light flashes while the belt runs',
        run(b) {
          b.select('R');
          b.machine<Conveyor>().place();
          const on = pulse(b, 'blink', 1.5, 'The blinking light');
          b.check(b.on('motor'), 'The belt should still be running.');
          b.check(near(on, 0.5), `The blinking light stays on for ${on.toFixed(2)} s. It should be 0.5 s.`);
          const off = b.until(() => b.on('blink'), 1.5, 'The blinking light flashes only once.');
          b.check(near(off, 0.5), `The blinking light stays off for ${off.toFixed(2)} s. It should be 0.5 s.`);
          b.select('C');
          b.run(1.5, () => b.check(!b.on('blink'), 'The blinking light should be off when the belt is stopped.'));
        },
      },
      {
        name: 'CCW: Button #1 TON',
        run(b) {
          b.select('L');
          b.sim.setPressed('b1', true);
          b.run(1.8);
          b.check(!b.on('greenLight'), 'The green light came on before Button #1 was held for 2 s.');
          b.run(0.4);
          b.check(b.on('greenLight'), 'The green light should come on after Button #1 is held for 2 s.');
          b.release('b1');
          b.check(!b.on('greenLight'), 'A TON resets on release, so the green light should go out.');
        },
      },
      {
        name: 'CCW: Button #2 TOF',
        run(b) {
          b.select('L');
          b.check(!b.on('yellowLight'), 'The yellow light is on before Button #2 is pressed.');
          b.press('b2');
          b.check(b.on('yellowLight'), 'The yellow light should come on as soon as Button #2 is pressed.');
          b.release('b2');
          b.run(1.6);
          b.check(b.on('yellowLight'), 'The yellow light went out before 2 s had passed.');
          b.run(0.6);
          b.check(!b.on('yellowLight'), 'The yellow light should go out 2 s after release.');
        },
      },
      {
        name: 'CCW: Button #3 RTO',
        run(b) {
          b.select('L');
          const hold = (seconds: number) => {
            b.sim.setPressed('b3', true);
            b.run(seconds);
            b.release('b3');
            b.run(0.5);
          };
          hold(1.4);
          hold(1.4);
          b.check(!b.on('redLight'), 'The red light came on before 3 s of total press time.');
          hold(0.5);
          b.check(b.on('redLight'), 'The red light should be on after 3 s in total over several presses. Use an RTO.');
          b.tap('green');
          b.check(!b.on('redLight'), 'The green button should clear the RTO with a RES.');
        },
      },
      {
        name: 'E-stop and center stop the belt',
        run(b) {
          b.select('R');
          b.machine<Conveyor>().place();
          b.run(1.5);
          checkEStop(b, 'motor', 'The conveyor');
          b.machine<Conveyor>().clear();
          b.machine<Conveyor>().place();
          b.run(1);
          b.check(b.on('motor'), 'The belt does not start again with a new block at PE1.');
          b.select('C');
          b.check(!b.on('motor'), 'The belt runs with the selector in the center.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 13,
    title: 'Block Dispenser',
    objective:
      'Release one block at a time from the magazine. Two solenoid gates work like an airlock: the top gate loads the chamber, then the bottom gate drops the block on the belt.',
    requirements: [
      'One press of green runs one cycle: top solenoid 1 s, then bottom solenoid 1 s, then the conveyor for 2 s.',
      'The two solenoids are never on together.',
      'Holding green, or pressing it again during a cycle, does not start another cycle.',
      'Green light when ready for a press. Yellow light during a cycle.',
      'The E-stop ends the cycle and turns every output off, and the cycle does not resume.',
    ],
    devices: [ESTOP, GREEN],
    inputs: [ESTOP_IN, GREEN_IN, ...EYES_IN],
    outputs: [MOTOR_OUT, LIGHTS_OUT[0], LIGHTS_OUT[2], ...SOLENOIDS_OUT],
    createProcess: () => new Conveyor(true),
    concepts: [
      {
        title: 'Escapement',
        body: 'If both gates open together, blocks pour through. With only one open at a time, exactly one block gets out. Clock movements and bottle fillers work the same way.',
      },
      {
        title: 'Cascading timers',
        body: "Let one timer's DN bit start the next timer. Each step of the sequence is then the time between two DN bits. Top solenoid = cycle running AND first timer not done.",
      },
    ],
    hints: [
      'Make a "cycle running" bit first. Green starts it and the last timer ends it. Everything else hangs from that bit.',
      'Chain three TONs: the cycle bit runs T4:0, T4:0/DN runs T4:1, T4:1/DN runs T4:2. T4:2/DN ends the cycle.',
      'Top: XIC B3:0/0, XIO T4:0/DN. Bottom: XIC T4:0/DN, XIO T4:1/DN. Motor: XIC T4:1/DN, XIO T4:2/DN. Put an ONS after green so that holding it cannot restart the cycle.',
    ],
    tests: [
      {
        name: 'One press runs the sequence once',
        run(b) {
          const belt = b.machine<Conveyor>();
          b.check(b.on('greenLight') && !b.on('yellowLight'), 'When ready, green should be on and yellow off.');
          b.sim.setPressed('green', true);
          b.until(() => b.on('top'), 0.3, 'The top solenoid does not turn on when green is pressed.');
          b.check(b.on('yellowLight') && !b.on('greenLight'), 'During a cycle, yellow should be on and green off.');
          const top = b.until(() => !b.on('top'), 2, 'The top solenoid never turns off.');
          b.check(near(top, 1), `The top solenoid was on for ${top.toFixed(1)} s. It should be 1 s.`);
          b.until(() => b.on('bottom'), 0.3, 'The bottom solenoid should turn on right after the top one.');
          const bottom = b.until(() => !b.on('bottom'), 2, 'The bottom solenoid never turns off.');
          b.check(near(bottom, 1), `The bottom solenoid was on for ${bottom.toFixed(1)} s. It should be 1 s.`);
          b.until(() => b.on('motor'), 0.3, 'The conveyor should start after the bottom solenoid turns off.');
          const motor = b.until(() => !b.on('motor'), 4, 'The conveyor never stops.');
          b.check(near(motor, 2), `The conveyor ran for ${motor.toFixed(1)} s. It should be 2 s.`);
          b.run(3);
          b.check(belt.blocks.length === 1 && !b.on('top'), 'Holding green started a second cycle. Use a one-shot.');
          b.release('green');
          b.tap('green');
          b.run(5);
          b.check(belt.blocks.length === 2, 'A second press should dispense exactly one more block.');
        },
      },
      {
        name: 'Solenoids are interlocked',
        run(b) {
          b.tap('green');
          b.run(6, noOverlap(b));
          b.check(b.machine<Conveyor>().blocks.length === 1, 'One cycle should put exactly one block on the belt.');
        },
      },
      {
        name: 'A press during a cycle is ignored',
        run(b) {
          b.tap('green');
          b.run(1);
          b.tap('green');
          b.run(7);
          b.check(b.machine<Conveyor>().blocks.length === 1, 'Pressing green during a cycle dispensed an extra block.');
        },
      },
      {
        name: 'E-stop cancels the cycle',
        run(b) {
          b.tap('green');
          b.run(0.5);
          checkEStop(b, 'top', 'The top solenoid');
          b.run(5, () => b.check(!b.on('bottom') && !b.on('motor'), 'The cycle resumed after the E-stop.'));
          b.check(b.on('greenLight'), 'After the E-stop is released the station should be ready again.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 14,
    title: 'Automatic Dispense and Convey',
    objective:
      'Join the dispenser and the conveyor into a machine that runs by itself: dispense a block, carry it to PE2, pause for inspection, send it off, and repeat.',
    requirements: [
      'Green starts automatic operation. Red or the E-stop stops everything at once.',
      'Each cycle: top solenoid 1 s, bottom solenoid 1 s, then the belt runs until the block reaches PE2.',
      'The belt pauses for 3 s with the block at PE2, and the yellow light is on during the pause.',
      'The belt then runs until PE2 is clear, and the next cycle begins.',
      'The solenoids are never on together.',
      'Green light while in automatic, red light while stopped.',
    ],
    devices: [ESTOP, GREEN, RED],
    inputs: [ESTOP_IN, GREEN_IN, RED_IN, ...EYES_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT, ...SOLENOIDS_OUT],
    data: [{ address: 'N7:0', symbol: 'STEP NUMBER' }],
    createProcess: () => new Conveyor(true),
    concepts: [
      {
        title: 'Think in steps',
        body: 'A sequence is a list of steps, and only one is active. Each step has an action (what is on) and an exit condition (what ends it). Write that table on paper before you open the editor.',
      },
      {
        title: 'Time or event?',
        body: 'Steps 1, 2 and 4 end after a time, so they end on a timer DN bit. Steps 3 and 5 end on an event, so they end on a photoeye.',
      },
      {
        title: 'Holding the step',
        body: 'You can use one B3 bit per step, or put the step number in N7:0. With a number, EQU N7:0 tells you which step is active and MOV changes it.',
      },
    ],
    hints: [
      'Make the list: 1 top, 2 bottom, 3 belt to PE2, 4 pause, 5 belt until clear. Next to each one write its exit condition.',
      'Keep a sealed-in AUTO bit. When it is off, force the step back to 0. When it is on and the step is 0, move to step 1.',
      'For step 1: EQU N7:0 1 runs TON T4:0 for 1 s. T4:0/DN moves 2 into N7:0. Repeat the pattern. The motor is on when the step is 3 or 5. Step 3 exits on XIC I:0/6 and step 5 exits on XIO I:0/6.',
    ],
    tests: [
      {
        name: 'Full automatic cycle',
        run(b) {
          const overlap = noOverlap(b);
          b.check(b.on('redLight') && !b.on('greenLight'), 'While stopped, red should be on and green off.');
          b.tap('green');
          b.check(b.on('greenLight') && !b.on('redLight'), 'In automatic, green should be on and red off.');
          const top = b.until(() => !b.on('top'), 3, 'The top solenoid never turns off.');
          b.check(near(top + 0.2, 1, 0.2), 'The top solenoid should come on first and stay on for 1 s.');
          b.run(0.05);
          b.check(b.on('bottom'), 'The bottom solenoid should follow the top one.');
          const bottom = b.until(() => !b.on('bottom'), 3, 'The bottom solenoid never turns off.');
          b.check(near(bottom, 1, 0.15), `The bottom solenoid was on for ${bottom.toFixed(1)} s. It should be 1 s.`);
          for (let block = 1; block <= 2; block++) {
            b.until(() => { overlap(); return b.sim.sense('pe2'); }, 12, `Block ${block} never reached PE2.`);
            b.run(0.1);
            b.check(!b.on('motor'), 'The belt should stop when the block reaches PE2.');
            b.check(b.on('yellowLight'), 'The yellow light should be on during the pause.');
            const pause = b.until(() => b.on('motor'), 5, 'The belt never restarts after the pause.');
            b.check(near(pause, 3, 0.25), `The pause lasted ${(pause + 0.1).toFixed(1)} s. It should be 3 s.`);
            b.check(!b.on('yellowLight'), 'The yellow light should go out when the pause ends.');
            b.until(() => !b.sim.sense('pe2'), 3, 'The belt should keep running until the block clears PE2.');
          }
        },
      },
      {
        name: 'Red stops everything',
        run(b) {
          b.tap('green');
          b.run(3);
          b.check(b.on('motor'), 'The belt should be moving 3 s after the start.');
          b.tap('red');
          b.run(5, () =>
            b.check(!b.on('motor') && !b.on('top') && !b.on('bottom'), 'An output came on after red was pressed.'),
          );
          b.tap('green');
          b.run(0.3);
          b.check(b.on('top') || b.on('bottom') || b.on('motor'), 'The machine does not start again after a stop.');
        },
      },
      {
        name: 'E-stop stops it without auto-restart',
        run(b) {
          b.tap('green');
          b.run(3);
          checkEStop(b, 'motor', 'The conveyor');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'conveyor',
    id: 17,
    title: 'Batch Counter: Stop on the Fifth Block',
    objective:
      'Run a batch of five. Four blocks ride off the end into the bin. The fifth must stop on the very edge of the belt.',
    requirements: [
      'Green starts a batch: the conveyor runs and blocks are dispensed one at a time.',
      'Count blocks as they arrive at PE2.',
      'Two seconds after the fifth block reaches PE2, the conveyor stops with that block still on the edge.',
      'Exactly four blocks have fallen off.',
      'Green light during a batch. Red light when the batch is complete.',
      'After a refill, pressing green clears the count and runs a new batch.',
      'The E-stop ends the batch, with no restart on release.',
    ],
    devices: [ESTOP, GREEN],
    inputs: [ESTOP_IN, GREEN_IN, ...EYES_IN],
    outputs: [MOTOR_OUT, ...LIGHTS_OUT.slice(0, 2), ...SOLENOIDS_OUT],
    data: [{ address: 'C5:0', symbol: 'BLOCK COUNT' }],
    createProcess: () => new Conveyor(true),
    concepts: [
      {
        title: 'CTU counts edges',
        body: 'A counter adds one when its rung changes from false to true, not on every scan. A block that sits in front of PE2 for half a second counts once.',
      },
      {
        title: 'DN stays on',
        body: 'C5:0/DN comes on when ACC reaches PRE and stays on until RES. That steady signal can start your 2 s timer.',
      },
      {
        title: 'Reuse what works',
        body: 'The dispenser is the one from Experiment 13 with its timers running in a loop. The 2 s overrun is the one from Experiment 12.',
      },
    ],
    hints: [
      'Split it into three parts that you already know: a batch-running bit, a repeating dispenser, and "stop 2 s after an event". The new part is only the counter.',
      'XIC I:0/6 drives CTU C5:0 with a preset of 5. C5:0/DN runs a 2 s TON. That TON ends the batch bit, and the motor follows the batch bit.',
      'Green with ONS does two things on parallel branches: RES C5:0 and OTL B3:0/0. The dispenser timers T4:0 and T4:1 loop while the batch bit is on and C5:0/DN is off.',
    ],
    tests: [
      {
        name: 'Four fall off and the fifth stops on the edge, twice',
        run(b) {
          const belt = b.machine<Conveyor>();
          const overlap = noOverlap(b);
          for (let batch = 1; batch <= 2; batch++) {
            belt.clear();
            belt.refill();
            b.tap('green');
            b.check(b.on('motor') && b.on('greenLight'), 'Green should start the conveyor and turn on the green light.');
            b.until(() => { overlap(); return !b.on('motor'); }, 60, 'The conveyor never stops. Did the counter reach 5?');
            const total = belt.fallen;
            b.check(total >= 4, `The conveyor stopped after only ${total} blocks had fallen off. It should be 4.`);
            b.check(total === 4, `${total} blocks fell off. Stop the belt 2 s after the fifth block reaches PE2.`);
            const last = belt.blocks[belt.blocks.length - 1];
            b.check(last?.state === 'belt' && last.x > 88, 'The fifth block should stop near the edge of the belt.');
            b.check(b.on('redLight') && !b.on('greenLight'), 'When the batch is complete, red should be on and green off.');
            b.run(3);
            b.check(belt.fallen === 4 && !b.on('motor'), 'The conveyor started again after the batch was complete.');
          }
        },
      },
      {
        name: 'E-stop ends the batch',
        run(b) {
          b.tap('green');
          b.run(2);
          checkEStop(b, 'motor', 'The conveyor');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'stopwatch',
    id: 16,
    title: 'Counters, Compares and a Stopwatch',
    objective:
      'Turn one timer and three counters into a stopwatch that shows hours, minutes and seconds. Then use compare instructions to drive two lights.',
    requirements: [
      'Selector right (RUN): C5:1 counts seconds, C5:2 counts minutes and C5:3 counts hours.',
      'Seconds roll over from 59 to 0 and add a minute. Minutes roll over from 59 to 0 and add an hour.',
      'Selector center (HOLD): the time freezes, then continues when RUN is selected again.',
      'Selector left (RESET): all three counters go to zero.',
      'Red light while seconds are 0 to 29. Green light while seconds are 30 to 59.',
    ],
    devices: [selector('RESET', 'HOLD', 'RUN')],
    inputs: selectorIn('RESET', 'RUN'),
    outputs: LIGHTS_OUT.slice(0, 2),
    data: [
      { address: 'C5:1', symbol: 'SECONDS' },
      { address: 'C5:2', symbol: 'MINUTES' },
      { address: 'C5:3', symbol: 'HOURS' },
    ],
    concepts: [
      {
        title: 'A self-resetting timer',
        body: 'Put XIO T4:0/DN in front of TON T4:0. When it finishes, DN breaks its own rung, the timer resets and starts again. DN is on for exactly one scan each second, which is a perfect counter pulse.',
      },
      {
        title: 'Cascaded counters',
        body: 'When seconds reach 60, C5:1/DN does two jobs: it counts one minute and it resets the seconds. Order matters, so count the minute before you reset.',
      },
      {
        title: 'Compare instructions',
        body: 'LES and GEQ sit on the left of a rung like contacts. They compare numbers such as C5:1.ACC and are true or false.',
      },
      {
        title: 'Why it runs slightly slow',
        body: 'Each restart of the timer costs a scan or two. At this trainer\'s 10 ms scan that is about 1 second per minute. Real clocks use the processor\'s real-time clock.',
      },
    ],
    hints: [
      'Get a one-per-second pulse first and watch C5:1.ACC climb in the data table. Add minutes only when seconds work.',
      'C5:1 has preset 60. C5:1/DN is the false-to-true edge that C5:2 needs, and the next rung down uses the same bit to RES C5:1.',
      'Each RES rung needs a branch: C5:1 resets on C5:1/DN or SEL RESET. C5:2 is the same with its own DN. Lights: LES C5:1.ACC 30 and GEQ C5:1.ACC 30.',
    ],
    tests: [
      {
        name: 'Counts seconds',
        run(b) {
          b.run(1);
          b.check(b.word('C5:1.ACC') === 0, 'Seconds count while the selector is in HOLD.');
          b.select('R');
          b.run(20);
          const s = b.word('C5:1.ACC');
          b.check(s >= 19 && s <= 20, `C5:1 shows ${s} after 20 s. Drive the CTU from a timer that restarts itself every second.`);
        },
      },
      {
        name: 'Seconds and minutes roll over',
        run(b) {
          b.select('R');
          b.run(62.5, () => b.check(b.word('C5:1.ACC') <= 60, 'Seconds went past 60. Reset C5:1 when it is done.'));
          b.check(b.word('C5:2.ACC') === 1 && b.word('C5:1.ACC') < 5, 'After 60 seconds, C5:2 should show 1 and C5:1 should start again from 0.');
          b.sim.plc.mem.C5[1].acc = 58;
          b.sim.plc.mem.C5[2].acc = 59;
          b.run(3.5);
          b.check(b.word('C5:3.ACC') === 1 && b.word('C5:2.ACC') === 0, 'At 59:59 the next second should show 1 hour, 0 minutes.');
        },
      },
      {
        name: 'HOLD freezes and RESET clears',
        run(b) {
          b.select('R');
          b.run(5);
          b.select('C');
          const held = b.word('C5:1.ACC');
          b.check(held > 0, 'The seconds did not count in RUN.');
          b.run(3);
          b.check(b.word('C5:1.ACC') === held, 'The time changed while in HOLD.');
          b.select('R');
          b.run(2.2);
          b.check(b.word('C5:1.ACC') > held, 'The time did not continue when RUN was selected again.');
          b.sim.plc.mem.C5[2].acc = 5;
          b.sim.plc.mem.C5[3].acc = 2;
          b.select('L');
          b.check(NUMBERS.every((n) => b.word(`C5:${n}.ACC`) === 0), 'RESET should clear seconds, minutes and hours.');
        },
      },
      {
        name: 'Compare lights',
        run(b) {
          b.select('R');
          b.run(5);
          b.check(b.on('redLight') && !b.on('greenLight'), 'From 0 to 29 seconds, only the red light should be on.');
          b.run(30);
          b.check(b.on('greenLight') && !b.on('redLight'), 'From 30 to 59 seconds, only the green light should be on.');
          b.until(() => b.word('C5:2.ACC') === 1, 40, 'The minute never counted.');
          b.run(0.1);
          b.check(b.on('redLight') && !b.on('greenLight'), 'After the rollover the red light should come back.');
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
      'Flash two strobes alternately at three speeds, using only two timers. You change a timer while the program runs instead of adding more timers.',
    requirements: [
      'Strobe A and strobe B take turns. One is always on and never both.',
      'At start each strobe is on for 1.0 s.',
      'Each press of SPEED moves to the next speed: 1.0 s, 0.5 s, 0.2 s, then back to 1.0 s.',
      'While PAUSE is on, both strobes are off.',
      'Use only two timers.',
    ],
    devices: [
      { id: 'pause', kind: 'switch', label: 'STOP / PAUSE' },
      { id: 'speed', kind: 'button', label: 'SPEED', color: 'blue' },
    ],
    inputs: [
      { address: 'I:0/0', symbol: 'STOP/PAUSE', key: 'pause' },
      { address: 'I:0/1', symbol: 'SPEED PB', key: 'speed' },
    ],
    outputs: [
      { address: 'O:0/0', symbol: 'STROBE A', key: 'strobeA' },
      { address: 'O:0/1', symbol: 'STROBE B', key: 'strobeB' },
    ],
    data: [
      { address: 'N7:0', symbol: 'SPEED NUMBER' },
      { address: 'T4:0', symbol: 'STROBE A TIME' },
      { address: 'T4:1', symbol: 'STROBE B TIME' },
    ],
    concepts: [
      {
        title: 'Two-timer flasher',
        body: "Timer 1 times the first half and its DN starts timer 2. Timer 2's DN resets timer 1, which resets timer 2, and the cycle repeats.",
      },
      {
        title: 'A preset is just a number in memory',
        body: 'T4:0.PRE can be the destination of a MOV. Change it and the same timer runs at a new speed.',
      },
      {
        title: 'Cycling through choices',
        body: 'Add 1 to N7:0 on each press. When it passes the last choice, move 0 back into it. Then use EQU to act on each value.',
      },
    ],
    hints: [
      'Make the strobes alternate at one fixed speed first. Add the speed control once that works.',
      'SPEED with an ONS adds 1 to N7:0. If N7:0 is above 2, move 0 into it. Each EQU rung moves one preset into both timers.',
      'Use base 0.01 for both timers, with presets 100, 50 and 20. T4:0 runs on XIO pause and XIO T4:1/DN. T4:1 runs on XIC T4:0/DN. A is on while T4:0 is not done and B while it is done.',
    ],
    tests: [
      {
        name: 'Strobes alternate at three speeds',
        run(b) {
          for (const seconds of [1, 0.5, 0.2, 1]) {
            for (const [key, name] of [['strobeA', 'Strobe A'], ['strobeB', 'Strobe B']]) {
              pulse(b, key, 3, name);
              const on = pulse(b, key, 3, name);
              b.check(near(on, seconds, 0.05), `${name} was on for ${on.toFixed(2)} s. At this speed it should be ${seconds.toFixed(1)} s.`);
            }
            b.tap('speed');
          }
        },
      },
      {
        name: 'Exactly one strobe is on',
        run(b) {
          b.run(6, () => b.check(b.on('strobeA') !== b.on('strobeB'), 'Both strobes were on, or both were off, while running.'));
        },
      },
      {
        name: 'PAUSE turns both off',
        run(b) {
          b.press('pause');
          b.run(4, () => b.check(!b.on('strobeA') && !b.on('strobeB'), 'A strobe came on while PAUSE was on.'));
          b.release('pause');
          b.run(3, () => b.check(b.on('strobeA') !== b.on('strobeB'), 'The strobes did not start again after PAUSE.'));
        },
      },
      {
        name: 'Only two timers used',
        run(b) {
          const used = timersUsed(b.rungs);
          b.check(used <= 2, `Your program uses ${used} timers. The limit is 2.`);
          b.check(used > 0, 'Your program uses no timers.');
        },
      },
    ],
  },
];
