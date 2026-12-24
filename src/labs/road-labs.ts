import { Highway, type VehicleKind } from '../sim/highway';
import { Intersection, LANES, PHASE_NAMES, PHASES } from '../sim/traffic';
import type { Bench } from './bench';
import type { PlcLab } from './types';

const signal = (first: number, phase: string, name: string) =>
  (['R', 'Y', 'G'] as const).map((lamp, i) => ({
    address: `O:0/${first + i}`,
    symbol: `${name} ${{ R: 'RED', Y: 'YELLOW', G: 'GREEN' }[lamp]}`,
    key: phase + lamp,
  }));

/** Send one vehicle through the trap and wait for the road to clear. */
function drive(b: Bench, kind: VehicleKind, mph: number): void {
  const road = b.machine<Highway>();
  road.spawn(kind, mph);
  b.until(() => !road.vehicle, 30, 'The vehicle never left the road.');
  b.run(0.5);
}

export const roadLabs: PlcLab[] = [
  {
    kind: 'plc',
    rig: 'highway',
    id: 19,
    title: 'Highway Car Counter and Speed Averager',
    objective:
      'Two road sensors 150 ft apart watch a lane. Count the cars, work out the speed of each one, keep an average, and raise an error when something is not a normal car.',
    requirements: [
      'N7:0 counts valid cars. N7:1 shows the speed of the last car in mph. N7:2 shows the average speed.',
      'Each axle gives one pulse per sensor. A valid car has 2 axles and hits sensor 1 first.',
      'The error light latches for a wrong-way car (sensor 2 first).',
      'It also latches for a truck (a third axle at sensor 1) and for a stalled car (no sensor 2 within 8 s).',
      'Vehicles that cause an error are not counted.',
      'RESET clears the error, the count, the speed and the average.',
    ],
    devices: [{ id: 'reset', kind: 'button', label: 'RESET', color: 'black' }],
    inputs: [
      { address: 'I:0/0', symbol: 'SENSOR 1', key: 's1' },
      { address: 'I:0/1', symbol: 'SENSOR 2', key: 's2' },
      { address: 'I:0/2', symbol: 'RESET PB', key: 'reset' },
    ],
    outputs: [{ address: 'O:0/0', symbol: 'ERROR LIGHT', key: 'redLight', lamp: 'red' }],
    data: [
      { address: 'N7:0', symbol: 'CAR COUNT' },
      { address: 'N7:1', symbol: 'LAST SPEED (MPH)' },
      { address: 'N7:2', symbol: 'AVERAGE SPEED (MPH)' },
      { address: 'N7:3', symbol: 'SUM OF SPEEDS' },
    ],
    createProcess: () => new Highway(),
    concepts: [
      {
        title: 'From time to mph',
        body: '150 ft in t seconds is 150 ÷ t ft/s. One mph is 1.4667 ft/s, so mph = 102.27 ÷ t. With a 0.01 s timer, t = ACC ÷ 100, which gives mph = 10227 ÷ ACC. That fits in a 16-bit integer.',
      },
      {
        title: 'Running average',
        body: 'Keep the sum of all speeds in one word and divide it by the count. Averaging the old average with the new speed gives the wrong answer.',
      },
      {
        title: 'Know what state you are in',
        body: 'The same sensor pulse can mean different things. Sensor 2 is good news if a car is being timed and an error if the road was empty. B3 bits remember which case applies.',
      },
      {
        title: 'Integer limits',
        body: 'Words stop at 32767. A result that does not fit, or a divide by zero, faults the processor, just like the real one.',
      },
    ],
    hints: [
      'Ignore the errors at first. Make one normal car give a speed: start timing at the first sensor 1 pulse and calculate at the first sensor 2 pulse.',
      'Use an ONS on each sensor to get single-scan pulses. Latch a "timing" bit on sensor 1. On sensor 2, DIV 10227 by T4:0.ACC, then update the count, sum and average, in that order.',
      'Errors: CTU C5:0 on sensor 1 with preset 3 finds a truck. A sensor 2 pulse with no timing bit is wrong-way, but ignore the second axle of a car you just measured by using a "leaving" bit. T4:0 with preset 800 finds a stall. Block everything while the error is latched.',
    ],
    tests: [
      {
        name: 'Measures speed',
        run(b) {
          for (const mph of [60, 20, 80, 45]) {
            drive(b, 'car', mph);
            const speed = b.word('N7:1');
            b.check(!b.on('redLight'), `A normal car at ${mph} mph caused an error.`);
            b.check(Math.abs(speed - mph) <= 2, `A car at ${mph} mph was measured as ${speed} mph in N7:1.`);
          }
          b.check(b.word('N7:0') === 4, `N7:0 shows ${b.word('N7:0')} after 4 cars.`);
        },
      },
      {
        name: 'Averages speeds',
        run(b) {
          for (const mph of [30, 60, 75]) drive(b, 'car', mph);
          const average = b.word('N7:2');
          b.check(Math.abs(average - 55) <= 2, `The average of 30, 60 and 75 mph is 55. N7:2 shows ${average}.`);
        },
      },
      {
        name: 'Detects a wrong-way car',
        run(b) {
          drive(b, 'car', 50);
          drive(b, 'wrong-way', 50);
          b.check(b.on('redLight'), 'A wrong-way car should latch the error light.');
          b.check(b.word('N7:0') === 1, 'The wrong-way car changed the car count.');
        },
      },
      {
        name: 'Detects a truck with 3 axles',
        run(b) {
          drive(b, 'truck', 50);
          b.check(b.on('redLight'), 'A 3-axle truck should latch the error light.');
          b.check(b.word('N7:0') === 0, 'The truck was counted as a car.');
        },
      },
      {
        name: 'Detects a stalled car',
        run(b) {
          b.machine<Highway>().spawn('stalled', 40);
          b.run(6);
          b.check(!b.on('redLight'), 'The stall error came too early. A slow car at 20 mph needs more than 5 s.');
          b.run(6);
          b.check(b.on('redLight'), 'A car that never reaches sensor 2 should latch the error light within 8 s.');
          b.check(b.word('N7:0') === 0, 'The stalled car was counted.');
        },
      },
      {
        name: 'RESET clears everything and counting works again',
        run(b) {
          drive(b, 'car', 40);
          drive(b, 'truck', 60);
          b.tap('reset');
          b.check(!b.on('redLight'), 'RESET should turn off the error light.');
          b.check([0, 1, 2].every((n) => b.word(`N7:${n}`) === 0), 'RESET should clear N7:0, N7:1 and N7:2.');
          drive(b, 'car', 70);
          b.check(b.word('N7:0') === 1 && Math.abs(b.word('N7:2') - 70) <= 2, 'After RESET, the first car should give a count of 1 and its own speed as the average.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'traffic',
    id: 20,
    title: '4-Way Traffic Intersection',
    objective:
      'Run a full intersection with left-turn arrows and vehicle sensors. It must be safe first, and then fair and efficient.',
    requirements: [
      'Four phases take turns: N-S left, N-S straight, E-W left, E-W straight. Only one is open at a time.',
      'Every phase goes green, then yellow for 3 s, then red.',
      'All signals are red for at least 1.5 s before another phase turns green.',
      'With no traffic, the main highway (N-S straight) rests on green.',
      'The side road and the left arrows get a green only when their loop sensor has seen a car, and then within 60 s.',
      'Every signal head shows exactly one lamp at all times.',
    ],
    devices: [],
    inputs: LANES.map((l, i) => ({ address: `I:0/${i}`, symbol: `LOOP ${l.label}`, key: l.id })),
    outputs: [
      ...signal(0, 'ns', 'N-S'),
      ...signal(3, 'nsL', 'N-S LEFT'),
      ...signal(6, 'ew', 'E-W'),
      ...signal(9, 'ewL', 'E-W LEFT'),
    ],
    data: [
      { address: 'N7:0', symbol: 'INTERVAL (G/Y/R)' },
      { address: 'N7:1', symbol: 'ACTIVE PHASE' },
    ],
    createProcess: () => new Intersection(),
    concepts: [
      {
        title: 'A state machine',
        body: 'At any moment one phase is active, and it is in one of three intervals: green, yellow or all-red. Two numbers describe the whole intersection. The lamps are just a picture of those numbers.',
      },
      {
        title: 'Why all-red exists',
        body: 'A car that enters on the last moment of yellow needs time to clear the intersection. All-red gives it that time.',
      },
      {
        title: 'Demand memory',
        body: 'A car may cross a loop and stop beyond it. Latch the request when the loop turns on, and unlatch it while that phase is green.',
      },
      {
        title: 'Safe by construction',
        body: 'Drive each red lamp from "not green and not yellow" of its own head. Then no head can be dark or show two lamps.',
      },
    ],
    hints: [
      'Get one fixed cycle working with no sensors: green 5 s, yellow 3 s, all-red 1.5 s, next phase. Put the interval in N7:0 and the phase in N7:1.',
      'Add demand bits with OTL and OTU. During N-S green, leave only if some other phase has demand. Choose the next phase at the end of all-red.',
      'Three timers, one per interval, each started by EQU N7:0. At the end of all-red, copy the phase to N7:2, move the default (N-S straight) into N7:1, then overwrite it with MOV rungs in rising priority. Lamps: green = EQU phase AND EQU interval 0, and yellow the same with interval 1.',
    ],
    tests: [
      {
        name: 'Safety monitor stays clean under heavy traffic',
        run(b) {
          const road = b.machine<Intersection>();
          for (const l of LANES) road.forced.add(l.id);
          const served = new Set<string>();
          b.run(180, () => {
            b.check(!road.violations.length, `Safety monitor: ${road.violations[0]}`);
            for (const phase of PHASES) if (road.state[phase] === 'G') served.add(phase);
          });
          const missed = PHASES.find((phase) => !served.has(phase));
          b.check(!missed, `With cars waiting everywhere, ${missed && PHASE_NAMES[missed]} never got a green in 3 minutes.`);
        },
      },
      {
        name: 'Yellow lasts 3 s',
        run(b) {
          const road = b.machine<Intersection>();
          for (const l of LANES) road.forced.add(l.id);
          const started = new Map<string, number>();
          let measured = 0;
          b.run(90, () => {
            for (const phase of PHASES) {
              if (road.state[phase] === 'Y') {
                if (!started.has(phase)) started.set(phase, b.time);
              } else if (started.has(phase)) {
                const length = b.time - started.get(phase)!;
                started.delete(phase);
                measured++;
                b.check(Math.abs(length - 3) <= 0.15, `${PHASE_NAMES[phase]} was yellow for ${length.toFixed(1)} s. It should be 3 s.`);
              }
            }
          });
          b.check(measured > 0, 'No signal ever showed yellow.');
        },
      },
      {
        name: 'Main highway rests on green',
        run(b) {
          const road = b.machine<Intersection>();
          b.run(40);
          b.run(30, () => b.check(road.state.ns === 'G', 'With no traffic, North-South straight should stay green.'));
        },
      },
      {
        name: 'Every loop gets served',
        run(b) {
          const road = b.machine<Intersection>();
          b.run(20);
          for (const l of LANES) {
            road.forced.add(l.id);
            b.run(0.5);
            road.forced.delete(l.id);
            b.until(() => road.state[l.phase] === 'G', 60, `A car crossed LOOP ${l.label}, but ${PHASE_NAMES[l.phase]} did not turn green within 60 s.`);
            b.check(!road.violations.length, `Safety monitor: ${road.violations[0]}`);
          }
        },
      },
      {
        name: 'No green without demand',
        run(b) {
          const road = b.machine<Intersection>();
          b.run(20);
          // Serve both arrows once, so a request that is never cleared shows up below.
          for (const [loop, phase] of [['loopNBL', 'nsL'], ['loopEBL', 'ewL']] as const) {
            road.forced.add(loop);
            b.until(() => road.state[phase] === 'G', 60, `A car is waiting on ${loop.slice(4)}, but its arrow did not turn green within 60 s.`);
            road.forced.delete(loop);
          }
          b.until(() => road.state.ewL !== 'G', 60, 'The East-West left arrow never ends its green.');
          road.forced.add('loopEB');
          b.run(60, () =>
            b.check(road.state.nsL !== 'G' && road.state.ewL !== 'G', 'A left arrow turned green although no car was waiting for it.'),
          );
          road.forced.delete('loopEB');
          // One more green is fair: the request may have been stored just before the car left.
          b.run(60);
          b.run(60, () => b.check(road.state.ew !== 'G', 'East-West turned green again although no car was waiting for it.'));
        },
      },
    ],
  },
];
