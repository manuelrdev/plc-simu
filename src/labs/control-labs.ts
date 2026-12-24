import { PumpStation } from '../sim/pumps';
import { Tank } from '../sim/tank';
import { ESTOP, ESTOP_IN, GREEN, GREEN_IN, selector, selectorIn } from './common';
import type { Device, IoPoint, PlcLab } from './types';

const START: Device = { ...GREEN, label: 'START' };
const STOP: Device = { id: 'stop', kind: 'button', label: 'STOP', color: 'red' };
const START_IN: IoPoint = { ...GREEN_IN, symbol: 'START PB (NO)' };
const STOP_IN: IoPoint = { address: 'I:0/4', symbol: 'STOP PB (NO)', key: 'stop' };

export const controlLabs: PlcLab[] = [
  {
    kind: 'plc',
    rig: 'tank',
    id: 9,
    title: 'Tank Level Control',
    objective:
      'Boiler condensate (hot water) runs into a tank. Pump it out automatically between two float switches, and raise an alarm if the pump fails.',
    requirements: [
      'Selector right (AUTO): the pump starts when the level reaches the middle float, so the level never goes much above it.',
      'The pump keeps running until the level drops below the bottom float, and no further.',
      'If the pump fails and the water reaches the top float, the red alarm light latches on, in any selector position.',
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
    teaches: [],
    concepts: [
      {
        title: 'On and off at different levels',
        body: 'With a single float the pump would start and stop every few seconds. Two floats leave a gap between "on" and "off", called a deadband, so the motor makes long, slow cycles.',
      },
      {
        title: 'A seal-in made of sensors',
        body: 'The middle float acts as the start button. The bottom float acts as the stop button: its bit is 1 while there is water and 0 when the tank is low.',
      },
      {
        title: 'Alarms must latch',
        body: 'If the alarm cleared by itself, nobody would learn that the tank nearly overflowed. It stays on until a person acknowledges it.',
      },
      {
        title: 'Three positions, two inputs',
        body: 'A maintained selector stays where you turn it. Left turns on one input, right turns on the other, and center turns on neither.',
      },
    ],
    steps: [
      {
        title: 'Read the floats',
        body: 'Watch the tank fill and note which float bits are 1 at each level. A float bit is 1 while water lifts the float.',
        ask: 'The level is halfway between bottom and middle. Should the pump be on or off?',
        answer: 'It depends on what happened before. On the way down it is still on, and on the way up it is still off. Whenever the answer depends on history, you need a seal-in.',
      },
      {
        title: 'Build the pump rung',
        body: 'Put the E-stop, AUTO and the bottom float in series. Then add a branch with the middle float and the seal-in.',
        logic: 'IF the E-stop is healthy AND in AUTO AND the bottom float is wet AND (the middle float is wet OR the pump is running) THEN run the pump.',
        ask: 'Which float stops the pump, and what does its bit do at that moment?',
        answer: 'The bottom float. Its bit changes from 1 to 0 when the water drops below it. XIC goes false and breaks the seal-in.',
      },
      {
        title: 'Build the alarm rung',
        body: 'Another seal-in: the top float turns it on, and it holds until RESET. Keep RESET on the seal-in path only.',
        logic: 'IF the top float is wet OR (the alarm is on AND the selector is NOT at RESET) THEN the alarm is on.',
        ask: 'Why should RESET not clear the alarm while the top float is still wet?',
        answer: 'The danger is still there. The first path keeps the alarm on whatever RESET does, so nobody can hide a tank that is about to overflow.',
      },
      {
        title: 'Test the failure',
        body: 'Press Simulate pump failure and let the tank fill. Repair the pump, watch the level fall, then reset the alarm.',
        ask: 'Why must the alarm work in OFF as well as in AUTO?',
        answer: 'Condensate keeps running in, whatever the selector says. A tank in OFF is the most likely one to overflow.',
      },
    ],
    hints: [
      'Treat the pump and the alarm as two separate start/stop problems. For each, write down what starts it and what stops it.',
      'Three rungs: pump, alarm, light. The middle float starts the pump and the wet bottom float holds it. The top float sets the alarm and RESET breaks its seal-in.',
      'Pump: XIC I:0/0, XIC I:0/5, XIC I:0/3, a branch of XIC I:0/2 and XIC O:0/0, OTE O:0/0. Alarm: a branch of XIC I:0/1 on one path and XIC O:0/1 with XIO I:0/4 on the other, OTE O:0/1.',
    ],
    walkthrough: [
      {
        rung: 'XIC I:0/0 XIC I:0/5 XIC I:0/3 BST XIC I:0/2 NXB XIC O:0/0 BND OTE O:0/0 // Pump down from the middle to the bottom float',
        why: 'The first two contacts give permission. XIC I:0/3 stops the pump when the bottom float goes dry. XIC I:0/2 starts it at the middle float, and XIC O:0/0 keeps it running through the gap between them.',
      },
      {
        rung: 'BST XIC I:0/1 NXB XIC O:0/1 XIO I:0/4 BND OTE O:0/1 // High-level alarm, latched until RESET',
        why: 'The top float turns the alarm on by itself on the first path. On the second path the alarm holds itself until XIO I:0/4 opens. There is no AUTO or E-stop contact here, because an alarm must always work.',
      },
      {
        rung: 'XIC O:0/0 OTE O:0/2 // Pump running light',
        why: 'The light copies the pump output.',
      },
    ],
    tests: [
      {
        name: 'Pump cycles between middle and bottom floats',
        see: 'seal-in',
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
        see: 'seal-in',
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
        see: 'seal-in',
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
        see: 'xic-xio',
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
      'As in "Family Feud", two contestants race to press their button. The first one lights their lamp and locks the other out until the host resets the round.',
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
    teaches: ['interlock'],
    concepts: [
      {
        title: 'Interlocking',
        body: "Put an XIO of the other side's output in each rung. Once A is on, B's rung can never go true. The same pattern keeps a motor from being told to run forward and backward at once.",
      },
      {
        title: 'What about a tie?',
        body: 'Rungs are solved from top to bottom. If both buttons arrive in the same scan, the upper rung wins, because its output bit is already on when the lower rung is solved. With scans this short, real ties are rare.',
      },
    ],
    steps: [
      {
        title: 'One start/stop per contestant',
        body: 'Build a seal-in rung for each lamp. The contestant is the start and the host reset is the stop.',
        logic: 'IF reset is NOT pressed AND (A is pressed OR lamp A is on) THEN lamp A is on.',
        ask: 'The host reset is a normally open button. Which instruction lets the rung be true at rest?',
        answer: 'XIO. The bit is 0 until the host presses it.',
      },
      {
        title: 'Add the interlock',
        body: 'Put one more contact in each rung that looks at the other lamp.',
        logic: '... AND lamp B is NOT on ...',
        ask: 'Should the interlock look at the other button or at the other lamp?',
        answer: 'The lamp. The button is released after a moment, but the lamp stays on. You want to know who won, not who is pressing now.',
      },
      {
        title: 'Try to break it',
        body: 'Shift-click both contestant buttons and reset. Try every order you can think of.',
        ask: 'If the interlock were on only one rung, when would it fail?',
        answer: 'When the unprotected side presses second. Interlocks always come in pairs.',
      },
    ],
    hints: [
      'Write a seal-in rung for each contestant first and check that the host can reset both. Then stop them from being on together.',
      'Two rungs that mirror each other. Each has two series contacts (reset and the other lamp) and a branch (own button and own seal-in).',
      'Lamp A: XIO I:0/2, XIO O:0/1, a branch of XIC I:0/0 and XIC O:0/0, OTE O:0/0. Lamp B is the mirror image.',
    ],
    walkthrough: [
      {
        rung: 'XIO I:0/2 XIO O:0/1 BST XIC I:0/0 NXB XIC O:0/0 BND OTE O:0/0 // Contestant A',
        why: 'XIO I:0/2 lets the host clear the lamp. XIO O:0/1 is the lockout: it is false once B has won. The branch lets A start the rung and lamp A hold it.',
      },
      {
        rung: 'XIO I:0/2 XIO O:0/0 BST XIC I:0/1 NXB XIC O:0/1 BND OTE O:0/1 // Contestant B',
        why: 'The mirror image, with XIO O:0/0 as the lockout. In a tie this rung is solved second, sees lamp A already on, and stays false.',
      },
    ],
    tests: [
      {
        name: 'A first locks out B',
        see: 'interlock',
        run(b) {
          b.tap('a');
          b.check(b.on('lampA'), 'Lamp A should stay on after A presses.');
          b.tap('b');
          b.check(!b.on('lampB') && b.on('lampA'), 'B pressed second but still changed the lamps. Interlock the two rungs.');
        },
      },
      {
        name: 'B first locks out A',
        see: 'interlock',
        run(b) {
          b.tap('b');
          b.check(b.on('lampB'), 'Lamp B should stay on after B presses.');
          b.tap('a');
          b.check(!b.on('lampA') && b.on('lampB'), 'A pressed second but still changed the lamps. The interlock must work both ways.');
        },
      },
      {
        name: 'Host reset starts a new round',
        see: 'seal-in',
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
        see: 'interlock',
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
    title: 'Milestone: Motor Control Station',
    objective:
      'Combine everything so far. Two pumps share one job. An operator picks AUTO, OFF or JOG and can switch the work from one pump to the other.',
    requirements: [
      'Selector far left (AUTO): START turns pumping on and STOP turns it off. It always begins with Pump #1.',
      'In AUTO, each press of PUMP ALTERNATE shuts off the running pump and turns on the other one.',
      'If STOP is pressed in AUTO the system resets, so the next START runs Pump #1 again.',
      'Selector center (OFF): nothing runs.',
      'Selector far right (JOG): only START works. The pump that ran last, and only that one, runs while START is held.',
      'The two pumps never run together. After an E-stop nothing restarts by itself.',
    ],
    devices: [
      ESTOP,
      selector('AUTO', 'OFF', 'JOG'),
      START,
      STOP,
      { id: 'alternate', kind: 'button', label: 'PUMP ALTERNATE', color: 'blue' },
    ],
    inputs: [ESTOP_IN, ...selectorIn('AUTO', 'JOG'), START_IN, STOP_IN, { address: 'I:0/5', symbol: 'PUMP ALTERNATE PB', key: 'alternate' }],
    outputs: [
      { address: 'O:0/0', symbol: 'PUMP #1', key: 'pump1' },
      { address: 'O:0/1', symbol: 'PUMP #2', key: 'pump2' },
    ],
    data: [
      { address: 'B3:0/0', symbol: 'AUTO RUN' },
      { address: 'B3:0/1', symbol: 'JOG RUN' },
      { address: 'B3:0/2', symbol: 'PUMP 2 SELECTED' },
      { address: 'B3:0/3', symbol: 'PUMP 2 RAN LAST' },
      { address: 'B3:1/0', symbol: 'ONS STORAGE' },
      { address: 'B3:1/1', symbol: 'ALTERNATE PULSE' },
    ],
    createProcess: () => new PumpStation(),
    teaches: ['one-shot', 'ONS', 'OTL', 'OTU'],
    concepts: [
      {
        title: 'Separate the questions',
        body: 'Ask "should a pump run?", "which pump?" and "which one ran last?" on different rungs. Store each answer in a B3 bit and combine them at the end.',
      },
      {
        title: 'One-shots',
        body: 'A finger holds a button for dozens of scans. ONS lets the rung through for one scan only, so one press gives one swap. Each ONS needs a storage bit that nothing else uses.',
      },
      {
        title: 'Toggling a bit',
        body: 'With a one-scan pulse P and a memory bit M: M = (P and not M) or (not P and M). While P is off, M keeps its value. When P is on for one scan, M flips.',
      },
      {
        title: 'Remembering the last pump',
        body: 'OTL turns a bit on and leaves it on. OTU turns it off. Pump 2 latches the bit and Pump 1 unlatches it, so the bit still knows the answer after both pumps have stopped.',
      },
    ],
    steps: [
      {
        title: 'AUTO run bit',
        body: 'Build a start/stop rung for B3:0/0 that also needs the selector in AUTO. No pump yet.',
        logic: 'IF the E-stop is healthy AND in AUTO AND STOP is NOT pressed AND (START is pressed OR already running) THEN AUTO RUN.',
        ask: 'What happens to this bit when someone turns the selector to OFF and back to AUTO?',
        answer: 'It drops out when AUTO goes false, and it stays off, because START is not pressed. Nothing restarts by itself.',
      },
      {
        title: 'JOG run bit',
        body: 'A second bit that is on only while START is held in JOG. There is no seal-in.',
        logic: 'IF the E-stop is healthy AND in JOG AND START is pressed THEN JOG RUN.',
        ask: 'Why use a different bit instead of adding a branch to the AUTO rung?',
        answer: 'The seal-in would also hold in JOG, and the pump would never stop. Two bits keep the two behaviors apart.',
      },
      {
        title: 'Choose the pump',
        body: 'Make a one-scan pulse from PUMP ALTERNATE, then toggle B3:0/2 with it. Put XIC AUTO RUN in front of the toggle.',
        logic: 'IF AUTO RUN AND (pulse AND pump 2 not selected OR no pulse AND pump 2 selected) THEN pump 2 is selected.',
        ask: 'STOP must bring you back to Pump #1. How does XIC AUTO RUN in front of the toggle do that?',
        answer: 'When STOP drops AUTO RUN, the toggle rung goes false and OTE writes 0 to B3:0/2. "Pump 2 selected" is now 0, which means Pump #1.',
      },
      {
        title: 'Remember who ran last',
        body: 'Latch B3:0/3 when Pump #2 runs and unlatch it when Pump #1 runs.',
        ask: 'Why not use B3:0/2 (pump 2 selected) for JOG?',
        answer: 'STOP resets it. If Pump #2 was running and you press STOP, B3:0/2 says Pump #1, but the pump that ran last is Pump #2.',
      },
      {
        title: 'The two pump rungs',
        body: 'Each pump has two reasons to run: AUTO with this pump selected, or JOG with this pump last. Put the two reasons in parallel.',
        logic: 'IF (AUTO RUN AND pump 2 NOT selected) OR (JOG RUN AND pump 2 did NOT run last) THEN Pump #1.',
        ask: 'Can both pumps ever be on in the same scan?',
        answer: 'No. Each reason uses opposite contacts on the same bit in the two rungs, so the choice is always one or the other.',
      },
    ],
    hints: [
      'Solve it in this order: AUTO run bit, JOG run bit, pump choice, last pump, two pump outputs. Test each rung before the next.',
      'The run bits do not care which pump is used. Pump choice is a toggle that only works while AUTO runs. "Ran last" is a latch set by Pump #2 and cleared by Pump #1. Each pump rung is a branch with an AUTO path and a JOG path.',
      'Pulse: XIC I:0/5, ONS B3:1/0, OTE B3:1/1. Toggle: XIC B3:0/0, then a branch of (XIC B3:1/1, XIO B3:0/2) and (XIO B3:1/1, XIC B3:0/2), OTE B3:0/2. Last pump: XIC O:0/1 OTL B3:0/3 and XIC O:0/0 OTU B3:0/3.',
    ],
    walkthrough: [
      {
        rung: 'XIC I:0/0 XIC I:0/1 XIO I:0/4 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0 // AUTO run',
        why: 'A start/stop station that only exists in AUTO. Leaving AUTO, pressing STOP or pressing the E-stop breaks the seal-in.',
      },
      {
        rung: 'XIC I:0/0 XIC I:0/2 XIC I:0/3 OTE B3:0/1 // JOG run',
        why: 'No seal-in, so the bit follows the START button. The selector cannot be in AUTO and JOG at once, so the two run bits never overlap.',
      },
      {
        rung: 'XIC I:0/5 ONS B3:1/0 OTE B3:1/1 // One pulse per press of PUMP ALTERNATE',
        why: 'ONS is true for one scan when the button goes down. Without it the toggle below would flip on every scan while your finger is on the button.',
      },
      {
        rung: 'XIC B3:0/0 BST XIC B3:1/1 XIO B3:0/2 NXB XIO B3:1/1 XIC B3:0/2 BND OTE B3:0/2 // Toggle the selected pump, reset on STOP',
        why: 'The first path turns the bit on if it was off. The second path keeps it on between pulses. XIC B3:0/0 in front clears it as soon as AUTO stops, so the next start uses Pump #1.',
      },
      {
        rung: 'BST XIC B3:0/0 XIO B3:0/2 NXB XIC B3:0/1 XIO B3:0/3 BND OTE O:0/0 // Pump #1',
        why: 'The upper path is AUTO with Pump #1 selected. The lower path is JOG when Pump #2 was not the last to run.',
      },
      {
        rung: 'BST XIC B3:0/0 XIC B3:0/2 NXB XIC B3:0/1 XIC B3:0/3 BND OTE O:0/1 // Pump #2',
        why: 'The same two paths with the opposite contacts. That makes it impossible for both pumps to run.',
      },
      {
        rung: 'XIC O:0/1 OTL B3:0/3 // Pump #2 ran last',
        why: 'As soon as Pump #2 runs, the bit is latched. It stays on after the pump has stopped, which is what JOG needs.',
      },
      {
        rung: 'XIC O:0/0 OTU B3:0/3 // Pump #1 ran last',
        why: 'Pump #1 clears the same bit. A latch always needs an unlatch somewhere.',
      },
    ],
    tests: [
      {
        name: 'AUTO starts Pump #1, seals in and stops',
        see: 'seal-in',
        run(b) {
          b.select('L');
          b.check(!b.on('pump1') && !b.on('pump2'), 'A pump runs before START is pressed.');
          b.tap('green');
          b.run(1);
          b.check(b.on('pump1') && !b.on('pump2'), 'In AUTO, Pump #1 alone should keep running after START is tapped.');
          b.tap('stop');
          b.run(0.5);
          b.check(!b.on('pump1') && !b.on('pump2'), 'STOP should turn the pump off.');
        },
      },
      {
        name: 'Alternate swaps pumps, once per press',
        see: 'one-shot',
        run(b) {
          b.select('L');
          b.tap('green');
          b.check(b.on('pump1'), 'Pump #1 does not start in AUTO.');
          b.press('alternate');
          b.run(1, () => b.check(!(b.on('pump1') && b.on('pump2')), 'Both pumps ran at the same time.'));
          b.check(!b.on('pump1') && b.on('pump2'), 'Holding PUMP ALTERNATE should swap to Pump #2 exactly once. Use a one-shot (ONS).');
          b.release('alternate');
          b.run(0.5);
          b.check(b.on('pump2'), 'Pump #2 should keep running after PUMP ALTERNATE is released.');
          b.tap('alternate');
          b.check(b.on('pump1') && !b.on('pump2'), 'A second press should swap back to Pump #1.');
        },
      },
      {
        name: 'STOP resets to Pump #1',
        see: 'enable-bits',
        run(b) {
          b.select('L');
          b.tap('green');
          b.tap('alternate');
          b.check(b.on('pump2'), 'PUMP ALTERNATE should switch to Pump #2.');
          b.tap('stop');
          b.check(!b.on('pump1') && !b.on('pump2'), 'STOP should turn the pump off.');
          b.tap('green');
          b.check(b.on('pump1') && !b.on('pump2'), 'After STOP, the next START should run Pump #1. Clear the pump selection when AUTO stops.');
        },
      },
      {
        name: 'JOG runs only the pump that ran last',
        see: 'seal-in',
        run(b) {
          for (const last of ['pump1', 'pump2', 'pump1']) {
            b.select('L');
            b.tap('green');
            if (last === 'pump2') b.tap('alternate');
            b.check(b.on(last), 'START should run Pump #1, and PUMP ALTERNATE should switch to Pump #2.');
            b.run(0.5);
            b.tap('stop');
            const other = last === 'pump1' ? 'pump2' : 'pump1';
            const [name, wrong] = last === 'pump1' ? ['Pump #1', 'Pump #2'] : ['Pump #2', 'Pump #1'];
            b.select('R');
            b.check(!b.on('pump1') && !b.on('pump2'), 'In JOG no pump should run until START is held.');
            b.press('alternate');
            b.release('alternate');
            for (let press = 0; press < 2; press++) {
              b.press('green');
              b.run(0.5);
              b.check(b.on(last) && !b.on(other), `${name} ran last, so only ${name} should jog. ${b.on(other) ? `${wrong} is running.` : 'It is not running.'} STOP clears the selection, so remember the last pump in its own bit.`);
              b.release('green');
              b.check(!b.on(last), 'In JOG the pump should stop when START is released.');
            }
          }
        },
      },
      {
        name: 'OFF and E-stop drop the pumps and they stay off',
        see: 'xic-xio',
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
          b.select('R');
          b.press('green');
          b.press('estop');
          b.check(!b.on('pump1') && !b.on('pump2'), 'The E-stop does not stop the pump in JOG.');
        },
      },
    ],
  },
  {
    kind: 'plc',
    rig: 'tank',
    id: 15,
    title: 'Chatter Prevention',
    objective:
      'Keep a tank full with two pumps and a single float switch. Waves make the float bounce, so a timer has to make sure that the pumps do not bounce with it.',
    requirements: [
      'Selector left (AUTO): START activates the system and STOP deactivates it.',
      'While activated, Pump #1 starts when the level drops below the float switch.',
      'Pump #1 keeps running for 15 seconds after the float switch opens again, even if the float bounces.',
      'Whenever Pump #1 has run continuously for more than 30 seconds, Pump #2 helps.',
      'Selector right (JOG): the automatic features are off, and both pumps run while START is held.',
      'After JOG, AUTO needs a new press of START. Selector center (OFF) or E-stop: nothing runs.',
    ],
    devices: [ESTOP, selector('AUTO', 'OFF', 'JOG'), START, STOP],
    inputs: [ESTOP_IN, ...selectorIn('AUTO', 'JOG'), START_IN, STOP_IN, { address: 'I:0/5', symbol: 'FLOAT (1 = LOW)', key: 'float' }],
    outputs: [
      { address: 'O:0/0', symbol: 'PUMP #1', key: 'pump1' },
      { address: 'O:0/1', symbol: 'PUMP #2', key: 'pump2' },
    ],
    data: [
      { address: 'B3:0/0', symbol: 'AUTO ACTIVE' },
      { address: 'B3:0/1', symbol: 'AUTO PUMPING' },
      { address: 'B3:0/2', symbol: 'JOG RUN' },
      { address: 'T4:0', symbol: 'KEEP RUNNING 15 S' },
      { address: 'T4:1', symbol: 'PUMP 2 DELAY 30 S' },
    ],
    createProcess: () => new Tank({ kind: 'fill', floats: { float: 55 }, valve: 0.3, level: 62 }),
    teaches: [],
    concepts: [
      {
        title: 'Chatter',
        body: 'Near its switching point a float flips on and off with every ripple. A motor that starts several times a second overheats and burns up its contactor. That rapid switching is called chatter.',
      },
      {
        title: 'TOF as a filter',
        body: 'A TOF turns on at once and waits before it turns off. Every new bounce starts the wait again. So the pump starts right away and stops only after 15 quiet seconds.',
      },
      {
        title: 'How this float is wired',
        body: 'The switch closes when the float drops, so its bit is 1 when the tank needs water and 0 when the level is high enough. "The float switch opens" means the level is back.',
      },
      {
        title: 'Timing a run',
        body: 'A TON resets as soon as its rung goes false. Put the pump itself in front of a TON and you measure how long it has run without a break.',
      },
    ],
    steps: [
      {
        title: 'Activate and deactivate',
        body: 'Build the AUTO start/stop rung with B3:0/0, just like in the milestone project.',
        logic: 'IF the E-stop is healthy AND in AUTO AND STOP is NOT pressed AND (START is pressed OR already active) THEN AUTO ACTIVE.',
        ask: 'After jogging, AUTO needs a new START. Do you need an extra rung for that?',
        answer: 'No. Turning the selector away from AUTO breaks the seal-in, and nothing sets it again until START is pressed in AUTO.',
      },
      {
        title: 'Filter the float',
        body: 'Let AUTO ACTIVE and the float drive a TOF with a 15 second preset. From here on use only T4:0/DN, never the float.',
        logic: 'IF AUTO is active AND the float says LOW THEN run the 15 s off-delay.',
        ask: 'The float bounces ten times in two seconds. How often does T4:0/DN change?',
        answer: 'Once. It turns on with the first bounce. Each later bounce restarts the 15 seconds, so DN stays on.',
      },
      {
        title: 'Make the pumping bit',
        body: 'Combine AUTO ACTIVE with T4:0/DN into B3:0/1.',
        logic: 'IF AUTO is active AND the off-delay is on THEN pump.',
        ask: 'T4:0 already contains AUTO ACTIVE. Why check it again here?',
        answer: 'STOP must act at once. Without this contact, the TOF would keep the pump running for another 15 seconds after STOP.',
      },
      {
        title: 'Call the second pump',
        body: 'Time B3:0/1 with a 30 second TON.',
        logic: 'IF pumping has lasted 30 s THEN Pump #2 joins.',
        ask: 'Why time B3:0/1 and not the output O:0/0?',
        answer: 'O:0/0 is also on in JOG, where the automatic features must be off. B3:0/1 is on only in AUTO.',
      },
      {
        title: 'JOG and the outputs',
        body: 'Make a JOG bit from the selector and START. Then give each pump a branch: its automatic reason, or JOG.',
        logic: 'IF pumping OR JOG THEN Pump #1. IF the 30 s are over OR JOG THEN Pump #2.',
        ask: 'Which pumps run in JOG?',
        answer: 'Both, as the sheet asks, and only while START is held.',
      },
    ],
    hints: [
      'Never let the float drive a pump directly. Which of the three timers keeps something on for a while after its input goes away?',
      'Seven rungs: AUTO active, 15 s off-delay, pumping bit, 30 s on-delay, JOG bit, and one rung per pump. The pump rungs combine the automatic and JOG bits with a branch.',
      'XIC B3:0/0, XIC I:0/5, TOF T4:0 1.0 15. XIC B3:0/0, XIC T4:0/DN, OTE B3:0/1. XIC B3:0/1, TON T4:1 1.0 30. Pump #1 is B3:0/1 or B3:0/2. Pump #2 is T4:1/DN or B3:0/2.',
    ],
    walkthrough: [
      {
        rung: 'XIC I:0/0 XIC I:0/1 XIO I:0/4 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0 // AUTO active',
        why: 'The usual start/stop station. Because AUTO is in series, a visit to JOG or OFF deactivates the system.',
      },
      {
        rung: 'XIC B3:0/0 XIC I:0/5 TOF T4:0 1.0 15 // Keep going for 15 s after the float opens',
        why: 'While the float says LOW the TOF rung is true and DN is on. When the float opens, DN stays on for 15 s. A bounce makes the rung true again and the 15 s start over, so the waves disappear.',
      },
      {
        rung: 'XIC B3:0/0 XIC T4:0/DN OTE B3:0/1 // Automatic pumping',
        why: 'XIC B3:0/0 makes STOP and the E-stop act at once instead of after the off-delay.',
      },
      {
        rung: 'XIC B3:0/1 TON T4:1 1.0 30 // Pump #1 has run for 30 s',
        why: 'The TON measures one continuous run. When the pump stops, it resets, so the next run gets its own 30 s.',
      },
      {
        rung: 'XIC I:0/0 XIC I:0/2 XIC I:0/3 OTE B3:0/2 // JOG',
        why: 'True only while START is held in JOG. It uses no timer, so nothing automatic is involved.',
      },
      {
        rung: 'BST XIC B3:0/1 NXB XIC B3:0/2 BND OTE O:0/0 // Pump #1',
        why: 'Two reasons to run, in parallel, and one OTE.',
      },
      {
        rung: 'BST XIC T4:1/DN NXB XIC B3:0/2 BND OTE O:0/1 // Pump #2',
        why: 'The automatic reason is the 30 s timer. In JOG it runs together with Pump #1.',
      },
    ],
    tests: [
      {
        name: 'Pump #1 waits for START and a low level, then runs 15 s longer',
        see: 'timers',
        run(b) {
          const tank = b.machine<Tank>();
          b.select('L');
          tank.level = 53;
          b.run(1);
          b.check(!b.on('pump1'), 'Pump #1 runs before START activates the system.');
          tank.level = 62;
          b.tap('green');
          b.run(1);
          b.check(!b.on('pump1'), 'Pump #1 runs although the level is above the float.');
          tank.level = 54;
          b.run(0.2);
          b.check(b.on('pump1'), 'Pump #1 should start when the level drops below the float. The float bit is 1 when the tank is LOW.');
          b.until(() => !b.sim.sense('float'), 10, 'Pump #1 did not fill the tank to the float.');
          const extra = b.until(() => !b.on('pump1'), 20, 'Pump #1 never stops after the float opens.');
          b.check(Math.abs(extra - 15) <= 0.3, `Pump #1 ran ${extra.toFixed(1)} s after the float opened. It should be 15 s.`);
        },
      },
      {
        name: 'Pump #2 helps after 30 s',
        see: 'timers',
        run(b) {
          const tank = b.machine<Tank>();
          tank.valve = 1;
          tank.level = 50;
          b.select('L');
          b.sim.setPressed('green', true);
          b.until(() => b.on('pump1'), 1, 'Pump #1 did not start with a low tank.');
          b.release('green');
          b.run(29.5);
          b.check(!b.on('pump2'), 'Pump #2 started before Pump #1 had run for 30 s.');
          b.run(0.8);
          b.check(b.on('pump1') && b.on('pump2'), 'Pump #2 should join Pump #1 after 30 s.');
          b.until(() => !b.on('pump1') && !b.on('pump2'), 60, 'The pumps should stop once the tank is full.');
          tank.level = 50;
          b.run(5);
          b.check(b.on('pump1') && !b.on('pump2'), 'The 30 s must start again for every run of Pump #1.');
        },
      },
      {
        name: 'Waves do not make the pumps chatter',
        see: 'timers',
        run(b) {
          const tank = b.machine<Tank>();
          tank.waves = true;
          b.select('L');
          b.tap('green');
          let [was, changed, cycles] = [b.on('pump1'), -Infinity, 0];
          b.run(180, () => {
            const now = b.on('pump1');
            if (now === was) return;
            b.check(b.time - changed >= 1, 'Pump #1 is chattering. Put the float in front of a TOF and use only its DN bit.');
            [was, changed] = [now, b.time];
            cycles++;
          });
          b.check(cycles >= 3, 'The pump never completed a fill cycle with waves on.');
        },
      },
      {
        name: 'JOG runs both pumps while START is held',
        see: 'enable-bits',
        run(b) {
          const tank = b.machine<Tank>();
          b.select('L');
          b.tap('green');
          b.select('R');
          tank.level = 20;
          b.run(3);
          b.check(!b.on('pump1') && !b.on('pump2'), 'In JOG the pumps should wait for the START button.');
          b.press('green');
          b.check(b.on('pump1') && b.on('pump2'), 'In JOG, holding START should run both pumps at once.');
          b.press('estop');
          b.check(!b.on('pump1') && !b.on('pump2'), 'The E-stop does not stop the pumps in JOG.');
          b.release('estop');
          b.release('green');
          b.check(!b.on('pump1') && !b.on('pump2'), 'In JOG the pumps should stop when START is released.');
          b.select('L');
          b.run(2);
          b.check(!b.on('pump1'), 'After JOG, AUTO started by itself. It should wait for a new press of START.');
        },
      },
      {
        name: 'STOP, OFF and E-stop act at once',
        see: 'seal-in',
        run(b) {
          const tank = b.machine<Tank>();
          tank.level = 20;
          b.press('green');
          b.check(!b.on('pump1') && !b.on('pump2'), 'A pump runs with the selector in OFF.');
          b.release('green');
          b.select('L');
          for (const [stop, name] of [['stop', 'STOP'], ['estop', 'The E-stop']] as const) {
            b.tap('green');
            b.run(1);
            b.check(b.on('pump1'), 'Pump #1 should run in AUTO with a low tank.');
            b.press(stop);
            b.check(!b.on('pump1') && !b.on('pump2'), `${name} should stop the pumps at once, without waiting for the 15 s timer.`);
            b.release(stop);
            b.run(1);
            b.check(!b.on('pump1'), `Pump #1 restarts by itself after ${name === 'STOP' ? name : 'an E-stop'}.`);
          }
        },
      },
    ],
  },
];
