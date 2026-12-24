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

/** Fail with the first finding of the safety monitor. */
function clean(b: Bench): void {
  const [first] = b.machine<Intersection>().violations;
  b.check(!first, `Safety monitor: ${first}`);
}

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
    title: 'Car Counter and Speed Averager',
    objective:
      'Two road sensors 150 ft apart watch a lane. Count the cars, work out the speed of each one, keep an average, and raise an error when something is not a normal car.',
    requirements: [
      'N7:0 counts valid cars. N7:1 shows the speed of the last car in mph. N7:2 shows the average speed.',
      'Each axle gives one pulse per sensor. A valid car has 2 axles and hits sensor 1 first.',
      'The red error light latches for a wrong-way vehicle, for more than 2 axles, and for a car that hits sensor 1 but never sensor 2 (no sensor 2 within 8 s).',
      'The vehicle that causes an error is not counted. The numbers freeze and new cars are ignored.',
      'RESET clears the error and sets N7:0, N7:1 and N7:2 to 0.',
    ],
    teaches: ['MUL', 'DIV', 'SUB', 'NEQ'],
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
    steps: [
      {
        title: 'Pulses and state bits',
        body: 'Give each sensor an ONS and a pulse bit. Then plan two memory bits: "a car is being timed" and "its second axle is still to come at sensor 2".',
        ask: 'Why do you need pulses instead of the sensor bits themselves?',
        answer: 'An axle holds a sensor on for several scans. Math on that bit would run on every one of them. A pulse makes each axle count once.',
      },
      {
        title: 'Measure one car',
        body: 'The first pulse at sensor 1 latches the timing bit, which runs a TON with base 0.01. The first pulse at sensor 2 calculates the speed.',
        logic: 'IF sensor 2 pulses AND a car is being timed THEN speed = 10227 ÷ time.',
        ask: 'A car needs 1.7 s for the 150 ft. What is in T4:0.ACC, and what is the speed?',
        answer: 'ACC is 170, because each count is 0.01 s. 10227 ÷ 170 = 60 mph.',
      },
      {
        title: 'Count and average',
        body: 'On the same rung, in this order: add 1 to the count, add the speed to the sum, divide the sum by the count.',
        logic: 'average = sum of all speeds ÷ number of cars',
        ask: 'Why must the count go up before the division?',
        answer: 'For the first car the count would still be 0. Dividing by zero faults the processor.',
      },
      {
        title: 'Trap the errors',
        body: 'Add one latch rung per error: a third axle at sensor 1, a sensor 2 pulse with no car being timed, and a timer that runs too long.',
        logic: 'IF wrong way OR third axle OR timed out THEN latch the error.',
        ask: 'A normal car gives two pulses at sensor 2. Why is the second one not a wrong-way car?',
        answer: 'It would look like one, because timing has already ended. The "second axle still to come" bit tells the program to expect it.',
      },
      {
        title: 'Freeze and reset',
        body: 'Put XIO error in front of everything that counts or times. RESET clears the error, the words and the state bits.',
        logic: 'IF the error is on THEN ignore the sensors. IF RESET THEN set everything to 0.',
        ask: 'Why should RESET also clear the state bits?',
        answer: 'After a truck or a stalled car the timing bit may still be on. The next car would then be measured from the wrong start.',
      },
    ],
    hints: [
      'Ignore the errors at first. Make one normal car give a speed: start timing at the first sensor 1 pulse and calculate at the first sensor 2 pulse.',
      'Two pulse rungs, one rung that starts timing and counts axles, one timer rung, three error rungs, one rung for the second axle, one long rung with the math, and one reset rung.',
      'On sensor 2: DIV 10227 T4:0.ACC N7:1, ADD N7:0 1 N7:0, ADD N7:3 N7:1 N7:3, DIV N7:3 N7:0 N7:2, in that order. Errors: CTU C5:0 on sensor 1 with preset 3 finds a truck. A sensor 2 pulse with no timing bit is wrong-way, but ignore the second axle of a car you just measured by using a "leaving" bit. T4:0 with preset 800 finds a stall. Block everything while the error is latched.',
    ],
    tests: [
      {
        name: 'Measures speed',
        see: 'state-machine',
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
        see: 'DIV',
        run(b) {
          for (const mph of [30, 60, 75]) drive(b, 'car', mph);
          const average = b.word('N7:2');
          b.check(Math.abs(average - 55) <= 2, `The average of 30, 60 and 75 mph is 55. N7:2 shows ${average}.`);
        },
      },
      {
        name: 'Detects a wrong-way car',
        see: 'one-shot',
        run(b) {
          drive(b, 'car', 50);
          drive(b, 'wrong-way', 50);
          b.check(b.on('redLight'), 'A wrong-way car should latch the error light.');
          b.check(b.word('N7:0') === 1, 'The wrong-way car changed the car count.');
          drive(b, 'car', 70);
          b.check(b.on('redLight'), 'The error should stay on until RESET is pressed.');
          b.check(b.word('N7:0') === 1 && Math.abs(b.word('N7:1') - 50) <= 2 && Math.abs(b.word('N7:2') - 50) <= 2, 'While the error is on, new cars must be ignored and N7:0 to N7:2 must not change.');
        },
      },
      {
        name: 'Detects a truck with 3 axles',
        see: 'counters',
        run(b) {
          drive(b, 'truck', 50);
          b.check(b.on('redLight'), 'A 3-axle truck should latch the error light.');
          b.check(b.word('N7:0') === 0, 'The truck was counted as a car.');
        },
      },
      {
        name: 'Detects a stalled car',
        see: 'TON',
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
        see: 'RES',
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
    walkthrough: [
      {
        rung: 'XIC I:0/2 BST MOV 0 N7:0 NXB MOV 0 N7:1 NXB MOV 0 N7:2 NXB MOV 0 N7:3 NXB OTU O:0/0 NXB OTU B3:0/0 NXB OTU B3:0/1 NXB RES C5:0 BND // Reset',
        why: 'Clears the four words, the error light, the two state bits and the axle counter. Everything begins as if no car had ever passed.',
      },
      { rung: 'XIC I:0/0 ONS B3:1/0 OTE B3:0/3 // Sensor 1 pulse', why: 'One scan per axle at sensor 1.' },
      { rung: 'XIC I:0/1 ONS B3:1/1 OTE B3:0/4 // Sensor 2 pulse', why: 'One scan per axle at sensor 2. It has its own storage bit.' },
      {
        rung: 'XIC B3:0/3 XIO O:0/0 BST CTU C5:0 3 NXB OTL B3:0/0 BND // Count axles and start timing',
        why: 'Each axle counts, and the first one latches the timing bit. The second axle latches it again, which changes nothing. XIO O:0/0 ignores everything while an error is on.',
      },
      { rung: 'XIC C5:0/DN OTL O:0/0 // Error: more than 2 axles', why: 'The preset is 3, so the third axle turns DN on and latches the error.' },
      {
        rung: 'XIC B3:0/4 XIO B3:0/0 XIO B3:0/1 OTL O:0/0 // Error: wrong way',
        why: 'Sensor 2 fired, but no car is being timed and no second axle is expected. The vehicle must have come from the other side.',
      },
      { rung: 'XIC B3:0/0 XIO O:0/0 TON T4:0 0.01 800 // Travel time', why: 'Counts hundredths of a second from sensor 1. The preset is the 8 s limit.' },
      { rung: 'XIC T4:0/DN OTL O:0/0 // Error: never reached sensor 2', why: 'Even a car at 20 mph needs only 5.1 s, so 8 s means that it has stalled.' },
      { rung: 'XIC B3:0/4 XIC B3:0/1 OTU B3:0/1 // The second axle has arrived', why: 'Forgets the expected axle. This rung is above the math, so it does not react to the pulse of the first axle.' },
      {
        rung: 'XIC B3:0/4 XIC B3:0/0 XIO O:0/0 BST DIV 10227 T4:0.ACC N7:1 NXB ADD N7:0 1 N7:0 NXB ADD N7:3 N7:1 N7:3 NXB DIV N7:3 N7:0 N7:2 NXB OTL B3:0/1 NXB RES C5:0 NXB OTU B3:0/0 BND // Car complete',
        why: 'The parallel outputs are solved from top to bottom: speed, count, sum, average. Then it expects the second axle, clears the axle counter and ends the timing.',
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'traffic',
    id: 20,
    title: '4-Way Stoplight',
    objective:
      'Control a full intersection with left-turn arrows and vehicle sensors. The main highway runs north-south and the side road runs east-west. It must be safe first, and then fair.',
    requirements: [
      'With no cars, north-south straight is green and everything else is red.',
      'North-south straight stays green for at least 9 seconds, no matter what.',
      'When the N-S left, E-W left or E-W straight sensor has been made for 4 seconds in a row, the green signal turns yellow for 4 seconds and then red.',
      'All signals are red for 1.5 seconds. Then the requested direction turns green.',
      'A requested green lasts until its sensor has been clear for 10 seconds, but never longer than 21 seconds.',
      'No signal, arrows included, ever skips yellow. Only one of the four directions is open at a time.',
      'Every signal shows exactly one lamp at all times.',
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
      { address: 'N7:0', symbol: 'INTERVAL (0 G, 1 Y, 2 ALL RED)' },
      { address: 'N7:1', symbol: 'DIRECTION (0 NSL, 1 NS, 2 EWL, 3 EW)' },
      { address: 'N7:2', symbol: 'PREVIOUS DIRECTION' },
      { address: 'T4:3', symbol: 'N-S LEFT REQUEST' },
      { address: 'T4:4', symbol: 'E-W LEFT REQUEST' },
      { address: 'T4:5', symbol: 'E-W REQUEST' },
    ],
    createProcess: () => new Intersection(),
    teaches: [],
    concepts: [
      {
        title: 'A state machine',
        body: 'At any moment one direction is active, and it is in one of three intervals: green, yellow or all-red. Two numbers describe the whole intersection. The lamps are just a picture of those numbers.',
      },
      {
        title: 'Why all-red exists',
        body: 'A car that enters in the last moment of yellow needs time to clear the intersection. All-red gives it that time.',
      },
      {
        title: 'Four seconds make a request',
        body: 'A car that only rolls over the loop does not need a green. A TON on each loop turns 4 steady seconds into a request bit, which is its DN bit.',
      },
      {
        title: 'Safe by construction',
        body: 'Drive each red lamp from "not green and not yellow" of its own signal. Then no signal can be dark or show two lamps.',
      },
    ],
    steps: [
      {
        title: 'Describe the state with two numbers',
        body: 'N7:0 is the interval (0 green, 1 yellow, 2 all-red). N7:1 is the direction (0 N-S left, 1 N-S straight, 2 E-W left, 3 E-W straight). Start with interval 0 and direction 1.',
        logic: 'ON THE FIRST SCAN: interval = green, direction = N-S straight.',
        ask: 'Could you use one bit per lamp state instead of two numbers?',
        answer: 'You could, but you would have to make sure that two of them are never on together. A number can only have one value, so that mistake cannot happen.',
      },
      {
        title: 'Draw the lamps',
        body: 'Each green and yellow lamp is one EQU for the direction and one EQU for the interval. Each red lamp is "not green and not yellow". Change the numbers by hand in the data table to test them.',
        logic: 'IF direction = 1 AND interval = 0 THEN N-S green.',
        ask: 'During all-red the interval is 2. Which rung turns on the red lamps?',
        answer: 'No extra rung is needed. No green or yellow rung is true, so all four red rungs are.',
      },
      {
        title: 'Yellow and all-red',
        body: 'Time yellow with 4 s and all-red with 1.5 s. Each finished timer moves the next number into N7:0.',
        logic: 'IF interval = yellow for 4 s THEN all-red. IF all-red for 1.5 s THEN choose the next direction and go green.',
        ask: 'Why can no signal ever skip yellow with this design?',
        answer: 'The only way out of green is to write 1 into the interval. Every direction goes through the same door.',
      },
      {
        title: 'Requests and the end of green',
        body: 'Give each requesting direction a 4 s TON on its two loops. N-S straight ends when it has had 9 s and any request is waiting. The others end after 21 s, or 10 s after their own loops have cleared.',
        logic: 'IF N-S has been green for 9 s AND any request THEN yellow. IF another direction has been green for 21 s OR its loops have been clear for 10 s THEN yellow.',
        ask: 'What keeps N-S straight green all night when no car comes?',
        answer: 'The 9 s timer is done, but no request bit is on. The rung needs both.',
      },
      {
        title: 'Choose the next direction',
        body: 'At the end of all-red, copy the direction into N7:2. Move the default (1) into N7:1, then let MOV rungs replace it if there is a request.',
        logic: 'NEXT = N-S straight, unless a request says otherwise.',
        ask: 'If two directions are waiting, which MOV wins?',
        answer: 'The last one that is true, because it is solved last. Compare with N7:2 as well, so that the directions take turns and nobody waits forever.',
      },
    ],
    hints: [
      'Get one fixed cycle working without sensors: green, yellow, all-red, next direction. Put the interval in N7:0 and the direction in N7:1. Draw all lamps from those two numbers.',
      'You need three request timers, a 9 s timer for N-S straight, a 21 s and a 10 s timer for the others, a yellow timer and an all-red timer. One group of rungs ends green, one chooses the next direction, and twelve short rungs draw the lamps.',
      'Requests: BST XIC I:0/1 NXB XIC I:0/3 BND TON T4:3 1.0 4, and the same for the other two. N-S ends with XIC T4:0/DN and a branch of the three request DN bits, MOV 1 N7:0. At the end of all-red (T4:2/DN): MOV N7:1 N7:2, MOV 1 N7:1, MOV 0 N7:0, then the request rungs overwrite N7:1.',
    ],
    walkthrough: [
      { rung: 'XIC S:1/15 BST MOV 0 N7:0 NXB MOV 1 N7:1 BND // Start with N-S straight green', why: 'S:1/15 is on only during the first scan. It puts the intersection in a known state, whatever was in memory before.' },
      { rung: 'BST XIC I:0/1 NXB XIC I:0/3 BND TON T4:3 1.0 4 // N-S left request', why: 'Either left-turn loop counts. DN means that a car has been waiting for 4 s without a break.' },
      { rung: 'BST XIC I:0/5 NXB XIC I:0/7 BND TON T4:4 1.0 4 // E-W left request', why: 'The same for the side road arrows.' },
      { rung: 'BST XIC I:0/4 NXB XIC I:0/6 BND TON T4:5 1.0 4 // E-W straight request', why: 'The same for the side road.' },
      { rung: 'EQU N7:0 0 EQU N7:1 1 TON T4:0 1.0 9 // N-S straight: at least 9 s', why: 'Runs only while N-S straight is green, so every one of its greens lasts at least 9 s.' },
      {
        rung: 'XIC T4:0/DN BST XIC T4:3/DN NXB XIC T4:4/DN NXB XIC T4:5/DN BND MOV 1 N7:0 // End N-S when someone is waiting',
        why: 'Both must be true: the 9 s are over, and there is a request. Without a request the highway stays green.',
      },
      { rung: 'EQU N7:0 0 NEQ N7:1 1 TON T4:6 1.0 21 // Other greens: at most 21 s', why: 'NEQ N7:1 1 means any direction except N-S straight.' },
      {
        rung: 'EQU N7:0 0 BST EQU N7:1 0 XIO I:0/1 XIO I:0/3 NXB EQU N7:1 2 XIO I:0/5 XIO I:0/7 NXB EQU N7:1 3 XIO I:0/4 XIO I:0/6 BND TON T4:7 1.0 10 // Loops clear for 10 s',
        why: 'One path per direction, and each looks at its own two loops. A new car makes the rung false and the 10 s start over.',
      },
      { rung: 'BST XIC T4:6/DN NXB XIC T4:7/DN BND MOV 1 N7:0 // End the other greens', why: 'Whichever comes first: the 21 s maximum or 10 s without a car.' },
      { rung: 'EQU N7:0 1 TON T4:1 1.0 4 // Yellow time', why: 'The same yellow for every direction.' },
      { rung: 'XIC T4:1/DN MOV 2 N7:0 // Then all-red', why: 'Moves on to the clearance interval.' },
      { rung: 'EQU N7:0 2 TON T4:2 0.01 150 // All-red time', why: '1.5 s needs the time base 0.01.' },
      {
        rung: 'XIC T4:2/DN BST MOV N7:1 N7:2 NXB MOV 1 N7:1 NXB MOV 0 N7:0 BND // Next direction: N-S straight by default',
        why: 'Remembers the direction that has just ended, assumes N-S straight, and goes back to green. The rungs below can still change the direction in the same scan.',
      },
      { rung: 'XIC T4:2/DN NEQ N7:2 0 XIC T4:3/DN MOV 0 N7:1 // N-S left, if requested', why: 'NEQ N7:2 0 stops the arrow from getting two turns in a row.' },
      { rung: 'XIC T4:2/DN LIM 1 N7:2 2 XIC T4:5/DN MOV 3 N7:1 // E-W straight, if requested', why: 'Allowed after N-S straight or E-W left. It is below the rung above, so it wins if both are waiting.' },
      { rung: 'XIC T4:2/DN EQU N7:2 1 XIC T4:4/DN MOV 2 N7:1 // E-W left, if requested', why: 'First choice after N-S straight. Together the three rungs make a fair round: N-S, E-W left, E-W, N-S left.' },
      { rung: 'EQU N7:1 1 EQU N7:0 0 OTE O:0/2 // N-S green', why: 'Direction 1 in interval 0.' },
      { rung: 'EQU N7:1 1 EQU N7:0 1 OTE O:0/1 // N-S yellow', why: 'Direction 1 in interval 1.' },
      { rung: 'XIO O:0/2 XIO O:0/1 OTE O:0/0 // N-S red', why: 'Red whenever this signal is neither green nor yellow. It can never be dark.' },
      { rung: 'EQU N7:1 0 EQU N7:0 0 OTE O:0/5 // N-S left green', why: 'Direction 0 in interval 0.' },
      { rung: 'EQU N7:1 0 EQU N7:0 1 OTE O:0/4 // N-S left yellow', why: 'Direction 0 in interval 1.' },
      { rung: 'XIO O:0/5 XIO O:0/4 OTE O:0/3 // N-S left red', why: 'The same rule for every red lamp.' },
      { rung: 'EQU N7:1 3 EQU N7:0 0 OTE O:0/8 // E-W green', why: 'Direction 3 in interval 0.' },
      { rung: 'EQU N7:1 3 EQU N7:0 1 OTE O:0/7 // E-W yellow', why: 'Direction 3 in interval 1.' },
      { rung: 'XIO O:0/8 XIO O:0/7 OTE O:0/6 // E-W red', why: 'The same rule for every red lamp.' },
      { rung: 'EQU N7:1 2 EQU N7:0 0 OTE O:0/11 // E-W left green', why: 'Direction 2 in interval 0.' },
      { rung: 'EQU N7:1 2 EQU N7:0 1 OTE O:0/10 // E-W left yellow', why: 'Direction 2 in interval 1.' },
      { rung: 'XIO O:0/11 XIO O:0/10 OTE O:0/9 // E-W left red', why: 'The same rule for every red lamp.' },
    ],
    tests: [
      {
        name: 'Main highway is green by default',
        see: 'state-machine',
        run(b) {
          const road = b.machine<Intersection>();
          b.run(40, () => b.check(road.state.ns === 'G', 'With no cars, north-south straight should be green from the start and stay green.'));
          for (const loop of ['loopEB', 'loopNBL', 'loopEBL']) {
            road.forced.add(loop);
            b.run(3.5);
            road.forced.delete(loop);
            b.run(3, () => b.check(road.state.ns === 'G', 'A sensor that was made for only 3.5 s changed the signal. It takes 4 seconds in a row.'));
          }
          clean(b);
        },
      },
      {
        name: 'Every sensor gets its green',
        see: 'timers',
        run(b) {
          const road = b.machine<Intersection>();
          b.run(12);
          for (const l of LANES.filter((lane) => lane.phase !== 'ns')) {
            road.forced.add(l.id);
            const wait = b.until(() => road.state.ns !== 'G', 6, `LOOP ${l.label} has been made for 6 s, but the highway is still green.`);
            b.check(Math.abs(wait - 4) <= 0.2, `The highway turned yellow ${wait.toFixed(1)} s after LOOP ${l.label} was made. It should be 4 s.`);
            b.until(() => road.state[l.phase] === 'G', 7, `${PHASE_NAMES[l.phase]} did not turn green after yellow and all-red, although LOOP ${l.label} is made.`);
            road.forced.delete(l.id);
            b.until(() => road.state.ns === 'G', 60, 'The signal never goes back to the highway.');
            b.run(10);
            clean(b);
          }
        },
      },
      {
        name: 'Requested green lasts 21 s at most, or 10 s after the sensor clears',
        see: 'TON',
        run(b) {
          const road = b.machine<Intersection>();
          for (const [loop, phase] of [['loopEB', 'ew'], ['loopNBL', 'nsL'], ['loopWBL', 'ewL']] as const) {
            const green = (hold: number) => {
              b.run(12);
              road.forced.add(loop);
              b.until(() => road.state[phase] === 'G', 20, `${PHASE_NAMES[phase]} did not turn green for a waiting car.`);
              let time = 0;
              while (road.state[phase] === 'G') {
                b.check(time < 30, `${PHASE_NAMES[phase]} never ends its green.`);
                if (time >= hold) road.forced.delete(loop);
                b.run(0.05);
                time += 0.05;
              }
              road.forced.delete(loop);
              b.until(() => road.state.ns === 'G', 60, 'The signal never goes back to the highway.');
              return time;
            };
            const longest = green(99);
            b.check(Math.abs(longest - 21) <= 0.3, `With its sensor made all the time, ${PHASE_NAMES[phase]} was green for ${longest.toFixed(1)} s. It should be 21 s.`);
            const short = green(3);
            b.check(Math.abs(short - 13) <= 0.4, `${PHASE_NAMES[phase]} ended ${(short - 3).toFixed(1)} s after its sensor cleared. It should be 10 s.`);
          }
        },
      },
      {
        name: 'Highway keeps at least 9 s, yellow 4 s, all-red 1.5 s',
        see: 'timers',
        run(b) {
          const road = b.machine<Intersection>();
          for (const l of LANES) road.forced.add(l.id);
          // The program has been running since time 0, before this check looks.
          const started = new Map([['nsG', 0]]);
          const seen = { G: 0, Y: 0, R: 0 };
          let allRed: number | null = null;
          b.run(150, () => {
            for (const phase of PHASES) {
              const lamp = road.state[phase];
              if (lamp === 'R') started.delete(phase);
              const key = `${phase}${lamp}`;
              if (lamp !== 'R' && !started.has(key)) started.set(key, b.time);
              for (const [before, name] of [['G', 'green'], ['Y', 'yellow']] as const) {
                const since = started.get(phase + before);
                if (lamp === before || since === undefined) continue;
                started.delete(phase + before);
                const length = b.time - since;
                seen[before]++;
                if (before === 'Y') b.check(Math.abs(length - 4) <= 0.15, `${PHASE_NAMES[phase]} was ${name} for ${length.toFixed(1)} s. It should be 4 s.`);
                else if (phase === 'ns') b.check(length >= 8.95, `North-south straight was green for only ${length.toFixed(1)} s. It needs at least 9 s, even with cars waiting.`);
              }
            }
            if (PHASES.every((phase) => road.state[phase] === 'R')) allRed ??= b.time;
            else if (allRed !== null) {
              const length = b.time - allRed;
              allRed = null;
              seen.R++;
              b.check(Math.abs(length - 1.5) <= 0.1, `All-red lasted ${length.toFixed(1)} s. It should be 1.5 s.`);
            }
          });
          b.check(seen.Y > 2 && seen.R > 2, 'With cars waiting everywhere, the signal should keep changing.');
        },
      },
      {
        name: 'Safe and fair in heavy traffic',
        see: 'interlock',
        run(b) {
          const road = b.machine<Intersection>();
          for (const l of LANES) road.forced.add(l.id);
          const served = new Set<string>();
          b.run(240, () => {
            clean(b);
            for (const phase of PHASES) if (road.state[phase] === 'G') served.add(phase);
          });
          const missed = PHASES.find((phase) => !served.has(phase));
          b.check(!missed, `With cars waiting everywhere, ${missed && PHASE_NAMES[missed]} never got a green in 4 minutes.`);
        },
      },
    ],
  },
];
