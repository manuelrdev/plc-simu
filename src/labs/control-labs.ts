import { PumpStation } from '../sim/pumps';
import { Tank } from '../sim/tank';
import { ESTOP, ESTOP_IN, GREEN, GREEN_IN, RED, selector, selectorIn } from './common';
import type { PlcLab } from './types';

export const controlLabs: PlcLab[] = [
  {
    kind: 'plc',
    rig: 'tank',
    id: 9,
    title: 'Condensate Tank Level Control',
    objective:
      'Boiler condensate runs into a tank. Pump it out automatically between two float switches, and raise an alarm if the pump cannot keep up.',
    requirements: [
      'Selector right (AUTO): the pump starts when the level reaches the middle float.',
      'The pump keeps running until the level drops below the bottom float.',
      'The top float latches the red alarm light, in any selector position.',
      'The alarm stays on until the selector is turned left (RESET) and the level is below the top float.',
      'The pump is off outside AUTO and when the E-stop is pressed.',
      'Green light while the pump output is on.',
    ],
    devices: [ESTOP, selector('RESET', 'OFF', 'AUTO')],
    inputs: [
      ESTOP_IN,
      { address: 'I:0/1', symbol: 'FLOAT TOP', key: 'top' },
      { address: 'I:0/2', symbol: 'FLOAT MIDDLE', key: 'middle' },
      { address: 'I:0/3', symbol: 'FLOAT BOTTOM', key: 'bottom' },
      { address: 'I:0/4', symbol: 'SEL RESET', key: 'sel.L' },
      { address: 'I:0/5', symbol: 'SEL AUTO', key: 'sel.R' },
    ],
    outputs: [
      { address: 'O:0/0', symbol: 'DRAIN PUMP', key: 'pump1' },
      { address: 'O:0/1', symbol: 'ALARM (RED)', key: 'redLight', lamp: 'red' },
      { address: 'O:0/2', symbol: 'PUMP ON (GREEN)', key: 'greenLight', lamp: 'green' },
    ],
    createProcess: () =>
      new Tank({ kind: 'drain', floats: { bottom: 20, middle: 55, top: 85 }, valve: 0.6, level: 35 }),
    concepts: [
      {
        title: 'On and off at different levels',
        body: 'One float would make the pump start and stop every few seconds. Two floats leave a gap, called a differential or deadband, so the motor makes long, slow cycles.',
      },
      {
        title: 'A seal-in made of sensors',
        body: 'The middle float acts as the start button. The bottom float acts as the stop: its bit is 1 while there is water and 0 when the tank is low.',
      },
      {
        title: 'Alarms must latch',
        body: 'If the alarm cleared by itself, nobody would learn that the tank nearly overflowed. It stays on until a person acknowledges it.',
      },
    ],
    hints: [
      'Treat the pump and the alarm as two separate start/stop problems. For each, write down what starts it and what stops it.',
      'Pump: the middle float starts it and "bottom float is wet" holds the seal-in. Alarm: the top float sets it and RESET clears it.',
      'Pump rung: E-stop, AUTO, XIC bottom, then a branch of XIC middle and XIC O:0/0. Alarm rung: a branch of XIC top on one path and XIC O:0/1 with XIO RESET on the other.',
    ],
    tests: [
      {
        name: 'Pump cycles between middle and bottom floats',
        run(b) {
          const tank = b.machine<Tank>();
          b.select('R');
          b.run(2);
          b.check(!b.on('pump1'), 'The pump runs before the water reaches the middle float.');
          b.until(() => b.sim.sense('middle'), 20, 'The water never reached the middle float.');
          b.run(0.1);
          b.check(b.on('pump1') && b.on('greenLight'), 'The pump and green light should come on at the middle float.');
          b.until(() => tank.level < 30, 20, 'The pump stops as soon as the water leaves the middle float. It should run down to the bottom float.');
          b.check(b.on('pump1'), 'The pump stopped before the bottom float opened.');
          b.until(() => !b.sim.sense('bottom'), 20, 'The level never dropped below the bottom float.');
          b.run(0.1);
          b.check(!b.on('pump1'), 'The pump keeps running below the bottom float and would run dry.');
          b.run(2);
          b.check(!b.on('pump1'), 'The pump restarts at the bottom float. It should wait for the middle float.');
        },
      },
      {
        name: 'Pump failure latches the alarm',
        run(b) {
          const tank = b.machine<Tank>();
          tank.pumpFailed = true;
          b.select('R');
          b.until(() => b.sim.sense('top'), 40, 'The water never reached the top float.');
          b.run(0.1);
          b.check(b.on('redLight'), 'The alarm light should come on at the top float.');
          b.check(b.on('pump1'), 'The pump output should stay on during the high-level alarm.');
          tank.pumpFailed = false;
          b.until(() => tank.level < 70, 20, 'The level did not drop after the pump was repaired.');
          b.check(b.on('redLight'), 'The alarm cleared by itself. It must stay on until RESET.');
          b.select('L');
          b.check(!b.on('redLight'), 'Turning the selector to RESET should clear the alarm.');
          b.select('C');
          b.check(!b.on('redLight'), 'The alarm came back after RESET although the level is normal.');
        },
      },
      {
        name: 'RESET cannot hide a tank that is still too full',
        run(b) {
          b.machine<Tank>().level = 90;
          b.run(0.1);
          b.check(b.on('redLight'), 'The alarm should work in OFF as well as AUTO.');
          b.select('L');
          b.check(b.on('redLight'), 'RESET turned the alarm off while the top float was still wet.');
        },
      },
      {
        name: 'E-stop and selector stop the pump',
        run(b) {
          b.machine<Tank>().level = 60;
          b.run(0.2);
          b.check(!b.on('pump1'), 'The pump runs with the selector out of AUTO.');
          b.select('R');
          b.check(b.on('pump1'), 'The pump should run in AUTO with the middle float wet.');
          b.press('estop');
          b.check(!b.on('pump1'), 'The pump runs with the E-stop pressed.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'gameshow',
    id: 10,
    title: 'Game Show Lockout',
    objective:
      'Two contestants race to press their button. The first one lights their lamp and locks the other out until the host resets the round.',
    requirements: [
      'The first contestant to press lights their own lamp, and it stays on.',
      'After that, the other button does nothing, even if the first is released.',
      'The host reset clears both lamps.',
      'The two lamps are never on together.',
    ],
    devices: [
      { id: 'a', kind: 'button', label: 'CONTESTANT A', color: 'blue', place: 'podium' },
      { id: 'reset', kind: 'button', label: 'HOST RESET', color: 'black', place: 'podium' },
      { id: 'b', kind: 'button', label: 'CONTESTANT B', color: 'red', place: 'podium' },
    ],
    inputs: [
      { address: 'I:0/0', symbol: 'CONTESTANT A PB', key: 'a' },
      { address: 'I:0/1', symbol: 'CONTESTANT B PB', key: 'b' },
      { address: 'I:0/2', symbol: 'HOST RESET PB', key: 'reset' },
    ],
    outputs: [
      { address: 'O:0/0', symbol: 'LAMP A', key: 'lampA' },
      { address: 'O:0/1', symbol: 'LAMP B', key: 'lampB' },
    ],
    concepts: [
      {
        title: 'Interlocking',
        body: "Put an XIO of the other side's output in each rung. Once A is on, B's rung can never go true. The same pattern keeps a motor's forward and reverse starters from closing together.",
      },
      {
        title: 'What about a tie?',
        body: 'Rungs are solved top to bottom. If both buttons arrive in the same scan, the upper rung wins, because its output bit is already on when the lower rung is solved. At a few milliseconds per scan, real ties are rare.',
      },
    ],
    hints: [
      'Write a seal-in rung for each contestant first and check that the host can reset both. Then stop them from being on together.',
      "Each rung needs one more series contact that asks: is the other lamp off?",
      'Lamp A: XIO reset, XIO O:0/1, branch of XIC I:0/0 and XIC O:0/0, OTE O:0/0. Lamp B is the mirror image.',
    ],
    tests: [
      {
        name: 'A first locks out B',
        run(b) {
          b.tap('a');
          b.check(b.on('lampA'), 'Lamp A should stay on after A presses.');
          b.tap('b');
          b.check(!b.on('lampB') && b.on('lampA'), 'B pressed second but still changed the lamps. Interlock the two rungs.');
        },
      },
      {
        name: 'B first locks out A',
        run(b) {
          b.tap('b');
          b.check(b.on('lampB'), 'Lamp B should stay on after B presses.');
          b.tap('a');
          b.check(!b.on('lampA') && b.on('lampB'), 'A pressed second but still changed the lamps. The interlock must work both ways.');
        },
      },
      {
        name: 'Host reset starts a new round',
        run(b) {
          for (const id of ['a', 'b']) {
            const lamp = id === 'a' ? 'lampA' : 'lampB';
            b.tap(id);
            b.check(b.on(lamp), `Lamp ${id.toUpperCase()} does not come on in a new round.`);
            b.tap('reset');
            b.check(!b.on('lampA') && !b.on('lampB'), 'The host reset should turn both lamps off.');
          }
        },
      },
      {
        name: 'A dead heat still has one winner',
        run(b) {
          b.sim.setPressed('a', true);
          b.sim.setPressed('b', true);
          b.run(0.2);
          b.check(b.on('lampA') !== b.on('lampB'), 'When both press in the same scan, exactly one lamp should come on.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'pumps',
    id: 11,
    title: 'Milestone: Dual-Pump Control Station',
    objective:
      'Combine everything so far. Two pumps share one job. An operator picks AUTO, OFF or JOG and can swap which pump does the work, so both wear evenly.',
    requirements: [
      'One pump is always the selected pump. PUMP ALTERNATE swaps the selection once per press.',
      'Selector left (AUTO): Start seals in the selected pump and Stop turns it off.',
      'Alternating while running in AUTO hands over to the other pump without a restart.',
      'Selector right (JOG): the selected pump runs only while Start is held.',
      'Selector center (OFF) or E-stop: no pump runs, and nothing restarts by itself.',
      'The two pumps never run together. Green light while either runs, red light when neither does.',
    ],
    devices: [
      ESTOP,
      selector('AUTO', 'OFF', 'JOG'),
      { ...GREEN, label: 'START' },
      { ...RED, label: 'STOP' },
      { id: 'alternate', kind: 'button', label: 'PUMP ALTERNATE', color: 'blue' },
    ],
    inputs: [
      ESTOP_IN,
      ...selectorIn('AUTO', 'JOG'),
      { ...GREEN_IN, symbol: 'START PB (NO)' },
      { address: 'I:0/4', symbol: 'STOP PB (NO)', key: 'red' },
      { address: 'I:0/5', symbol: 'PUMP ALTERNATE PB', key: 'alternate' },
    ],
    outputs: [
      { address: 'O:0/0', symbol: 'PUMP #1', key: 'pump1' },
      { address: 'O:0/1', symbol: 'PUMP #2', key: 'pump2' },
      { address: 'O:0/2', symbol: 'GREEN LIGHT', key: 'greenLight', lamp: 'green' },
      { address: 'O:0/3', symbol: 'RED LIGHT', key: 'redLight', lamp: 'red' },
    ],
    data: [
      { address: 'B3:0/0', symbol: 'AUTO RUN' },
      { address: 'B3:0/1', symbol: 'JOG RUN' },
      { address: 'B3:0/2', symbol: 'PUMP 2 SELECTED' },
    ],
    createProcess: () => new PumpStation(),
    concepts: [
      {
        title: 'Separate the questions',
        body: 'Ask "should a pump run?" and "which pump?" on different rungs. Store each answer in a B3 bit and combine them at the end.',
      },
      {
        title: 'One-shots',
        body: 'A finger holds a button for dozens of scans. ONS lets the rung through for one scan only, so one press gives one swap. Each ONS needs a storage bit that nothing else uses.',
      },
      {
        title: 'Toggling a bit',
        body: 'With a one-shot bit P and a memory bit M: M = (P and not M) or (not P and M). When P is off, M keeps its value. When P is on for one scan, M flips.',
      },
    ],
    hints: [
      'Solve it in this order: auto-run bit, jog bit, pump selection, two pump outputs, lights. Test each rung before the next.',
      'The run bits do not care which pump is selected. Each pump rung is then "a run bit is on" and "this pump is selected".',
      'Alternate: XIC I:0/5, ONS B3:1/0, OTE B3:1/1. Then a branch of (XIC B3:1/1, XIO B3:0/2) and (XIO B3:1/1, XIC B3:0/2) drives OTE B3:0/2.',
    ],
    tests: [
      {
        name: 'AUTO starts, seals in and stops one pump',
        run(b) {
          b.select('L');
          b.check(!b.on('pump1') && !b.on('pump2'), 'A pump runs before Start is pressed.');
          b.tap('green');
          b.run(1);
          b.check(b.on('pump1') !== b.on('pump2'), 'In AUTO, exactly one pump should keep running after Start is tapped.');
          b.check(b.on('greenLight') && !b.on('redLight'), 'While a pump runs, green should be on and red off.');
          b.tap('red');
          b.check(!b.on('pump1') && !b.on('pump2'), 'Stop should turn the pump off.');
          b.check(b.on('redLight') && !b.on('greenLight'), 'With no pump running, red should be on and green off.');
        },
      },
      {
        name: 'Alternate swaps pumps, once per press',
        run(b) {
          b.select('L');
          b.tap('green');
          const first = b.on('pump1');
          b.check(first !== b.on('pump2'), 'Exactly one pump should run in AUTO.');
          b.press('alternate');
          b.run(1, () => b.check(!(b.on('pump1') && b.on('pump2')), 'Both pumps ran at the same time.'));
          b.check(
            b.on('pump1') === !first && b.on('pump2') === first,
            'Holding PUMP ALTERNATE should swap the pumps exactly once. Use a one-shot (ONS).',
          );
          b.release('alternate');
          b.tap('alternate');
          b.check(b.on('pump1') === first && b.on('pump2') === !first, 'A second press should swap back.');
        },
      },
      {
        name: 'JOG runs only while Start is held',
        run(b) {
          b.select('R');
          b.press('green');
          b.check(b.on('pump1') !== b.on('pump2'), 'In JOG, holding Start should run the selected pump.');
          b.release('green');
          b.check(!b.on('pump1') && !b.on('pump2'), 'In JOG the pump should stop when Start is released.');
        },
      },
      {
        name: 'OFF and E-stop drop the pumps and they stay off',
        run(b) {
          b.press('green');
          b.check(!b.on('pump1') && !b.on('pump2'), 'A pump runs with the selector in OFF.');
          b.release('green');
          for (const stop of ['off', 'estop']) {
            b.select('L');
            b.tap('green');
            b.check(b.on('pump1') || b.on('pump2'), 'The pump does not start in AUTO.');
            if (stop === 'off') b.select('C');
            else b.press('estop');
            b.check(!b.on('pump1') && !b.on('pump2'), stop === 'off' ? 'OFF does not stop the pump.' : 'The E-stop does not stop the pump.');
            if (stop === 'off') b.select('L');
            else b.release('estop');
            b.run(0.5);
            b.check(!b.on('pump1') && !b.on('pump2'), 'A pump restarts by itself after OFF or E-stop.');
          }
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'tank',
    id: 15,
    title: 'Tank Fill and Chatter Prevention',
    objective:
      'Keep a tank full with two pumps and a single float switch. Waves make the float bounce, so use timers to make sure the pumps do not bounce with it.',
    requirements: [
      'Selector left (AUTO): Pump #1 starts after the float has been open (low) for 2 s without a break.',
      'The pumps stop after the float has been closed (full) for 2 s without a break.',
      'If Pump #1 has run for 10 s and the tank is still not full, Pump #2 joins in.',
      'Selector right (JOG): Pump #1 runs only while green is held.',
      'With waves on, a pump never switches on and off in quick succession.',
      'Selector center (OFF) or E-stop: both pumps off.',
    ],
    devices: [ESTOP, selector('AUTO', 'OFF', 'JOG'), GREEN],
    inputs: [ESTOP_IN, ...selectorIn('AUTO', 'JOG'), GREEN_IN, { address: 'I:0/4', symbol: 'FLOAT (1 = FULL)', key: 'float' }],
    outputs: [
      { address: 'O:0/0', symbol: 'PUMP #1', key: 'pump1' },
      { address: 'O:0/1', symbol: 'PUMP #2', key: 'pump2' },
    ],
    data: [
      { address: 'T4:0', symbol: 'LOW DELAY' },
      { address: 'T4:1', symbol: 'FULL DELAY' },
      { address: 'T4:2', symbol: 'PUMP 2 DELAY' },
      { address: 'B3:0/0', symbol: 'FILL REQUEST' },
    ],
    createProcess: () => new Tank({ kind: 'fill', floats: { float: 60 }, valve: 0.3, level: 64 }),
    concepts: [
      {
        title: 'Chatter',
        body: 'Near its switching point a float flips on and off with every ripple. A motor that starts several times a second overheats and burns up its contactor.',
      },
      {
        title: 'TON as a filter',
        body: 'A TON resets every time its rung goes false. A bouncing signal never stays true long enough, so DN only turns on when the signal has been steady for the whole preset. This is called debouncing.',
      },
    ],
    hints: [
      'Never let the float drive a pump directly. Give the "low" signal one TON and the "full" signal another, and use only the DN bits after that.',
      'Fill request = start when the low timer is done, hold with a seal-in, stop when the full timer is done. It only works in AUTO.',
      'T4:0 runs on XIO I:0/4 and T4:1 on XIC I:0/4, both 2 s. B3:0/0 seals in from T4:0/DN and breaks on T4:1/DN. T4:2 times B3:0/0 for 10 s and its DN adds Pump #2.',
    ],
    tests: [
      {
        name: 'Pump #1 waits 2 s, fills, then waits 2 s to stop',
        run(b) {
          const tank = b.machine<Tank>();
          b.select('L');
          b.run(1);
          b.check(!b.on('pump1'), 'Pump #1 runs although the tank is full.');
          tank.level = 57;
          b.run(1.8);
          b.check(!b.on('pump1'), 'Pump #1 started before the float had been open for 2 s.');
          b.run(0.5);
          b.check(b.on('pump1'), 'Pump #1 should start after the float has been open for 2 s.');
          b.until(() => b.sim.sense('float'), 10, 'Pump #1 did not fill the tank to the float.');
          b.run(1.8);
          b.check(b.on('pump1'), 'Pump #1 stopped before the float had been closed for 2 s.');
          b.run(0.5);
          b.check(!b.on('pump1'), 'Pump #1 should stop after the float has been closed for 2 s.');
        },
      },
      {
        name: 'Pump #2 helps after 10 s',
        run(b) {
          const tank = b.machine<Tank>();
          tank.valve = 1;
          tank.level = 40;
          b.select('L');
          b.until(() => b.on('pump1'), 4, 'Pump #1 did not start with a low tank.');
          b.run(9.7);
          b.check(!b.on('pump2'), 'Pump #2 started before Pump #1 had run for 10 s.');
          b.run(0.6);
          b.check(b.on('pump1') && b.on('pump2'), 'Pump #2 should join Pump #1 after 10 s.');
          b.until(() => !b.on('pump1') && !b.on('pump2'), 30, 'The pumps should stop once the tank is full.');
        },
      },
      {
        name: 'Waves do not make the pumps chatter',
        run(b) {
          const tank = b.machine<Tank>();
          tank.waves = true;
          b.select('L');
          let [was, changed, cycles] = [false, -Infinity, 0];
          b.run(90, () => {
            const now = b.on('pump1');
            if (now === was) return;
            b.check(b.time - changed >= 1, 'Pump #1 is chattering. Time the float with a TON and use the DN bit.');
            [was, changed] = [now, b.time];
            cycles++;
          });
          b.check(cycles >= 2, 'The pump never completed a fill cycle with waves on.');
        },
      },
      {
        name: 'JOG, OFF and E-stop',
        run(b) {
          const tank = b.machine<Tank>();
          tank.level = 20;
          b.run(3);
          b.press('green');
          b.check(!b.on('pump1') && !b.on('pump2'), 'A pump runs with the selector in OFF.');
          b.release('green');
          b.select('R');
          b.run(3);
          b.check(!b.on('pump1'), 'In JOG the pump should wait for the green button.');
          b.press('green');
          b.check(b.on('pump1'), 'In JOG, holding green should run Pump #1.');
          b.press('estop');
          b.check(!b.on('pump1'), 'The E-stop does not stop Pump #1 in JOG.');
          b.release('green');
          b.release('estop');
          b.select('L');
          b.run(3);
          b.check(b.on('pump1'), 'Pump #1 should run in AUTO with a low tank.');
          b.press('estop');
          b.check(!b.on('pump1') && !b.on('pump2'), 'The E-stop does not stop the pumps in AUTO.');
        },
      },
    ],
  },
];
