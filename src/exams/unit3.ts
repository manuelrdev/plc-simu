import { questions } from './types';

const LEVEL = 'Level control';
const ALARMS = 'Alarms and resets';
const LOCKS = 'Interlocks and ties';
const SELECTOR = 'Selector switches';
const PULSES = 'One-shots and toggles';
const MOTORS = 'Milestone: motor control';

export const unit3 = questions(3, [
  {
    topic: LEVEL, bloom: 'remember', lesson: 'seal-in', lab: 9,
    prompt: 'Why does a level control use two floats with some distance between them?',
    right: ['To make a deadband, so that the pump does not start and stop all the time', 'Correct. The pump starts at one level and stops at another.'],
    wrong: [
      ['To measure the exact water level at every moment', 'Floats give only on or off. A transmitter measures the level.'],
      ['To let two pumps run together at any water level', 'The number of floats does not set the number of pumps.'],
      ['To double the voltage at the input of the PLC', 'Each float has its own input at 24 V.'],
    ],
    explanation: 'Between the two floats nothing changes: a running pump keeps running, and a stopped pump stays stopped. This range is called the deadband.',
  },
  {
    topic: LEVEL, bloom: 'remember', lesson: 'seal-in', lab: 9,
    prompt: 'Why should a condensate pump stop before the tank is completely empty?',
    right: ['It would draw in air or steam, lose its prime and be damaged', 'Correct. This is running dry, or vapor lock.'],
    wrong: [
      ['It would push the water back into the boiler too quickly', 'Without water there is nothing to push.'],
      ['It would open the top float and set off the high-level alarm', 'The top float reacts to a high level, not to a low one.'],
      ['It would turn in the wrong direction when the tank is empty', 'The direction depends on the wiring, not on the level.'],
    ],
    explanation: 'The pumped liquid cools and seals the pump. The bottom float makes sure that some liquid always remains.',
  },
  {
    topic: LOCKS, bloom: 'remember', lesson: 'interlock', lab: 10,
    prompt: 'What does a mutual interlock do?',
    right: ['Each of two outputs blocks the other, so they are never on together', 'Correct. Mutual means both ways.'],
    wrong: [
      ['Two outputs always turn on and off at the same moment', 'That is the opposite of an interlock.'],
      ['One output remembers that the other one was on before', 'That would be a memory bit.'],
      ['Two operators must both press a button to start', 'That is AND logic, as in a two-key launch.'],
    ],
    explanation: 'An XIO of output B sits in the rung of output A, and an XIO of output A sits in the rung of output B.',
  },
  {
    topic: PULSES, bloom: 'remember', lesson: 'one-shot', lab: 11,
    prompt: 'What does an ONS instruction do?',
    right: ['It lets the rung be true for one scan when the rung goes from false to true', 'Correct. It reacts to the rising edge only.'],
    wrong: [
      ['It keeps the rung true for one second after the button is released', 'That would be an off-delay timer.'],
      ['It lets the rung be true only once after the PLC has been switched on', 'It fires again after every new change from false to true.'],
      ['It turns the output on with one press and off with the next press', 'That is a toggle. It needs a one-shot plus more logic.'],
    ],
    explanation: 'ONS compares the rung with its storage bit from the last scan. If the rung is true now and was false before, it passes for exactly one scan.',
  },
  {
    topic: ALARMS, bloom: 'remember', lesson: 'seal-in', lab: 9,
    prompt: 'Why is a high-level alarm usually latched?',
    right: ['So that it stays on until somebody has noticed it and resets it', 'Correct. A short event must not pass unseen.'],
    wrong: [
      ['So that it turns off as soon as the level is normal again', 'That is what happens without a latch.'],
      ['So that the pump gets more power while the alarm is on', 'An alarm light does not change the power of a pump.'],
      ['So that the float does not have to be connected to the PLC', 'The float is what triggers the alarm.'],
    ],
    explanation: 'If the light followed the float, a short overflow at night would leave no trace. A latch keeps the message until a person acts.',
  },
  {
    topic: SELECTOR, bloom: 'remember', lesson: 'enable-bits', lab: 11,
    prompt: 'A three-position selector (AUTO, OFF, JOG) uses two inputs. How does the PLC recognize OFF?',
    right: ['Both inputs are 0', 'Correct. The center position closes neither contact.'],
    wrong: [
      ['Both inputs are 1', 'The switch can never close both contacts at once.'],
      ['A third input turns on', 'Two contacts are enough for three positions.'],
      ['The inputs alternate', 'A selector gives steady signals.'],
    ],
    explanation: 'Left closes one contact, right closes the other, and center closes none. So "NOT left AND NOT right" means OFF.',
  },
  {
    topic: MOTORS, bloom: 'remember', lesson: 'enable-bits', lab: 11,
    prompt: 'What does "jogging" a motor mean?',
    right: ['It runs only while the button is held, without a seal-in', 'Correct. Jogging is for setup and short movements.'],
    wrong: [
      ['It runs at half speed until the stop button is pressed', 'Jogging is about how long it runs, not about the speed.'],
      ['It starts and stops by itself at regular time intervals', 'That would be a timer cycle.'],
      ['It runs backwards for as long as the button is released', 'Nothing runs when the button is released.'],
    ],
    explanation: 'A jog rung has no seal-in branch. When the operator lets go, the motor stops.',
  },
  {
    topic: LEVEL, bloom: 'apply', lesson: 'seal-in', lab: 9,
    prompt: 'This rung drains a tank. The level has fallen from above MIDDLE to a point between the two floats. What is the pump doing?',
    visual: { kind: 'ladder', program: 'XIC I:0/3 BST XIC I:0/2 NXB XIC O:0/0 BND OTE O:0/0', symbols: { 'I:0/3': 'BOTTOM', 'I:0/2': 'MIDDLE', 'O:0/0': 'PUMP' } },
    right: ['It is running, because its seal-in holds until BOTTOM opens', 'Correct. MIDDLE started it and the seal-in keeps it on.'],
    wrong: [
      ['It is stopped, because MIDDLE is no longer made', 'The seal-in branch replaces MIDDLE once the pump runs.'],
      ['It is stopped, because it runs only below BOTTOM', 'Below BOTTOM the first contact is false, and the pump is off.'],
      ['It is switching on and off, because the level is between the floats', 'The deadband prevents exactly that.'],
    ],
    explanation: 'The level was above MIDDLE, so the pump started and sealed in. BOTTOM is still under water, so the rung stays true. The pump stops when BOTTOM turns off.',
  },
  {
    topic: ALARMS, bloom: 'apply', lesson: 'seal-in', lab: 9,
    prompt: 'The alarm is on and the water is still above the TOP float. The operator turns the selector to RESET. What happens to the alarm?',
    visual: { kind: 'ladder', program: 'XIC I:0/1 OTL O:0/1\nXIC I:0/4 XIO I:0/1 OTU O:0/1', symbols: { 'I:0/1': 'TOP', 'I:0/4': 'RESET', 'O:0/1': 'ALARM' } },
    right: ['It stays on, because the reset rung also needs TOP to be off', 'Correct. The danger must be gone first.'],
    wrong: [
      ['It turns off, because RESET comes after the latch rung', 'Rung 1 is false while TOP is made.'],
      ['It turns off for one scan and then comes back on', 'The unlatch never runs here, so the bit does not change.'],
      ['It stays on for good, even after the water has dropped', 'When the level is below TOP, RESET works.'],
    ],
    explanation: 'The unlatch rung reads: IF reset AND NOT top THEN unlatch. An alarm should not be cleared while its cause is still there.',
  },
  {
    topic: LOCKS, bloom: 'apply', lesson: 'interlock', lab: 10,
    prompt: 'Both contestants press in the same scan, and both lamps were off. Which lamp lights?',
    visual: { kind: 'ladder', program: 'XIO I:0/2 XIO O:0/1 BST XIC I:0/0 NXB XIC O:0/0 BND OTE O:0/0\nXIO I:0/2 XIO O:0/0 BST XIC I:0/1 NXB XIC O:0/1 BND OTE O:0/1', symbols: { 'I:0/0': 'BUTTON A', 'I:0/1': 'BUTTON B', 'I:0/2': 'RESET', 'O:0/0': 'LAMP A', 'O:0/1': 'LAMP B' } },
    right: ['Only lamp A, because its rung is solved first', 'Correct. When rung 1 is solved, lamp A is already 1 in memory.'],
    wrong: [
      ['Only lamp B, because its rung is solved last', 'The last rung wins only when two rungs write the same bit.'],
      ['Both lamps, because both buttons were pressed', 'Rung 1 already sees lamp A as on.'],
      ['Neither lamp, because the interlocks block each other', 'At rung 0 lamp B is still off, so nothing blocks lamp A.'],
    ],
    explanation: 'Rungs are solved from top to bottom, and each one sees the results of the rungs above. So there is always exactly one winner, even in a tie.',
  },
  {
    topic: SELECTOR, bloom: 'apply', lesson: 'enable-bits', lab: 11,
    prompt: 'What may run in this situation?',
    visual: { kind: 'io-table', head: ['Input', 'Meaning', 'Bit'], rows: [['I:0/1', 'Selector AUTO', '0'], ['I:0/2', 'Selector JOG', '1'], ['I:0/3', 'START button', '0'], ['I:0/0', 'E-stop (NC)', '1']] },
    right: ['Nothing yet, because JOG needs START to be held', 'Correct. Everything is ready, but START is 0.'],
    wrong: [
      ['Nothing at all, because the E-stop is pressed', 'The E-stop is NC, so a 1 means that it is healthy.'],
      ['One pump, because the selector is set to JOG', 'JOG alone is not enough. START has to be held.'],
      ['One pump, because the system is sealed in for AUTO', 'The AUTO input is 0, so AUTO logic is off.'],
    ],
    explanation: 'Selector: JOG. E-stop: healthy. START: not pressed. In JOG a pump runs only while START is held.',
  },
  {
    topic: PULSES, bloom: 'apply', lesson: 'one-shot', lab: 11,
    prompt: 'Which trace shows the output of an ONS that is driven by this button?',
    visual: { kind: 'waveform', traces: [{ name: 'Button', shape: '000111111000011111100' }, { name: 'P', shape: '000100000000010000000' }, { name: 'Q', shape: '000000001000000000100' }, { name: 'R', shape: '000111111111100000000' }] },
    right: ['Trace P', 'Correct. One short pulse at the start of every press.'],
    wrong: [
      ['Trace Q', 'These pulses come at the end of each press, on the falling edge.'],
      ['Trace R', 'This one turns on with the first press and off with the second, like a toggle.'],
      ['None, because ONS follows the button', 'Then it would be the same as the button, and the instruction would be useless.'],
    ],
    explanation: 'ONS reacts to a change from false to true. The pulse is one scan long, no matter how long the button is held.',
  },
  {
    topic: PULSES, bloom: 'apply', lesson: 'one-shot', lab: 11,
    prompt: 'A toggle bit starts at 0. Each clean press of a button flips it. What is the bit after seven presses?',
    right: ['1, because seven is an odd number', 'Correct. Odd counts end at 1 and even counts at 0.'],
    wrong: [
      ['0, because seven is an odd number', 'After one press the bit is 1, so every odd count ends at 1.'],
      ['7, because it counts the presses', 'A bit holds only 0 or 1. A counter holds a count.'],
      ['It depends on how long the button was held', 'With a one-shot, the time does not matter.'],
    ],
    explanation: '0 → 1 → 0 → 1 → 0 → 1 → 0 → 1. The bit is 1 after 1, 3, 5 and 7 presses.',
  },
  {
    topic: MOTORS, bloom: 'apply', lesson: 'one-shot', lab: 11,
    prompt: 'In AUTO, an operator presses START, then PUMP ALTERNATE three times, then STOP, then START. Which pump runs now?',
    right: ['Pump #1, because STOP resets the choice', 'Correct. Every new start in AUTO begins with Pump #1.'],
    wrong: [
      ['Pump #2, because three changes end at Pump #2', 'That was true before STOP, but STOP resets it.'],
      ['Pump #2, because it was the last pump that ran', 'The last pump matters only in JOG.'],
      ['Neither pump, because the operator must pick one first', 'START is enough. The choice falls back to Pump #1.'],
    ],
    explanation: 'START: 1. Alternate: 2, 1, 2. STOP turns everything off and clears the choice. START: Pump #1 again.',
  },
  {
    topic: MOTORS, bloom: 'apply', lesson: 'enable-bits', lab: 11,
    prompt: 'In AUTO, START is pressed and then PUMP ALTERNATE once. The selector goes to OFF and then to JOG, and START is held. What runs?',
    right: ['Pump #2 only, because it ran last', 'Correct. JOG uses the pump that ran last.'],
    wrong: [
      ['Pump #1 only, because every start uses Pump #1', 'That rule belongs to AUTO.'],
      ['Both pumps, because JOG ignores the choice', 'In this lab only one pump may jog. Both pumps jog in the chatter lab.'],
      ['Neither pump, because OFF clears the memory', 'OFF stops the pumps, but the bit for the last pump remains.'],
    ],
    explanation: 'After one change Pump #2 was running. A separate bit remembers this through OFF, and the JOG rung uses it.',
  },
  {
    topic: LOCKS, bloom: 'apply', lesson: 'interlock', lab: 10,
    prompt: 'Lamp A is on. Contestant A lets go, and contestant B presses. What changes?',
    visual: { kind: 'ladder', program: 'XIO O:0/1 BST XIC I:0/0 NXB XIC O:0/0 BND XIO I:0/2 OTE O:0/0\nXIO O:0/0 BST XIC I:0/1 NXB XIC O:0/1 BND XIO I:0/2 OTE O:0/1', symbols: { 'I:0/0': 'BUTTON A', 'I:0/1': 'BUTTON B', 'I:0/2': 'RESET', 'O:0/0': 'LAMP A', 'O:0/1': 'LAMP B' } },
    right: ['Nothing: lamp A holds itself and keeps lamp B locked out', 'Correct.'],
    wrong: [
      ['Lamp A turns off and lamp B turns on in its place', 'Lamp A has a seal-in, so letting go does not matter.'],
      ['Lamp B turns on as well, so that both lamps are on', 'The XIO of lamp A makes rung 1 false.'],
      ['Both lamps turn off, because the round is over', 'Only RESET breaks the seal-in.'],
    ],
    explanation: 'Rung 0 stays true through O:0/0. Rung 1 contains XIO O:0/0, which is false while lamp A is on. Only the host can clear the round.',
  },
  {
    topic: ALARMS, bloom: 'apply', lesson: 'seal-in', lab: 9,
    prompt: 'Which condition belongs in front of OTU ALARM, if the alarm may be reset only when the danger is over?',
    right: ['RESET in series with XIO of the top float', 'Correct. Reset AND NOT top.'],
    wrong: [
      ['RESET in parallel with XIO of the top float', 'This OR would clear the alarm as soon as the water drops, without any reset.'],
      ['RESET in series with XIC of the top float', 'This works only while the tank is too full. It is backwards.'],
      ['RESET alone, with no other contact in the rung', 'This would allow a reset while the tank is still too full.'],
    ],
    explanation: 'Two things must be true together: a person asks for the reset, and the float is no longer made. Together means series.',
  },
  {
    topic: LEVEL, bloom: 'analyze', lesson: 'timers', lab: 15,
    prompt: 'A pump is controlled by a single float. Waves on the surface make its contactor click many times per minute. What is the best repair?',
    right: ['Add a second float or a delay, to get a range where nothing changes', 'Correct. Both give the control some hysteresis.'],
    wrong: [
      ['Use a larger contactor that can stand the many operations', 'This treats the symptom. The motor would still suffer.'],
      ['Change the XIC of the float to XIO to calm the signal', 'This only turns the logic around. The signal would still bounce.'],
      ['Write the float to a B3 bit first and use that bit instead', 'A copy bounces just as much as the original.'],
    ],
    explanation: 'Frequent starts overheat a motor and burn contacts. A deadband between two floats, or a timer that keeps the pump on for a while, removes the chatter.',
  },
  {
    topic: PULSES, bloom: 'analyze', lesson: 'one-shot', lab: 11,
    prompt: 'Each button should give one short pulse. But while START is held, START PULSE stays on in every scan. Why?',
    visual: { kind: 'ladder', program: 'XIC I:0/3 ONS B3:1/0 OTE B3:0/4\nXIC I:0/5 ONS B3:1/0 OTE B3:0/5', symbols: { 'I:0/3': 'START', 'I:0/5': 'ALTERNATE', 'B3:0/4': 'START PULSE', 'B3:0/5': 'ALT PULSE' } },
    right: ['Both ONS instructions share one storage bit and disturb each other', 'Correct. Each one needs a bit of its own.'],
    wrong: [
      ['Both pulses are written to file B3, but pulses belong in N7', 'Bits in B3 are the right place.'],
      ['Both rungs use XIC, but a one-shot needs XIO in front', 'ONS works with any condition in front.'],
      ['Both rungs come in the wrong order and have to be swapped', 'Swapping them would move the problem, not solve it.'],
    ],
    explanation: 'Rung 1 writes 0 into B3:1/0 in each scan, so in the next scan rung 0 believes that START was not pressed before and fires again. Never use a storage bit twice.',
  },
  {
    topic: PULSES, bloom: 'analyze', lesson: 'one-shot', lab: 11,
    prompt: 'With this program, a press of the button sometimes changes the pump and sometimes does not. What is missing?',
    visual: { kind: 'ladder', program: 'BST XIC I:0/5 XIO B3:0/2 NXB XIO I:0/5 XIC B3:0/2 BND OTE B3:0/2', symbols: { 'I:0/5': 'ALTERNATE', 'B3:0/2': 'PUMP 2' } },
    right: ['A one-shot, because the bit flips on every scan while the button is held', 'Correct. The final state is a matter of luck.'],
    wrong: [
      ['A seal-in, because the bit drops out when the button is released', 'The lower branch already holds the bit.'],
      ['A latch, because an OTE cannot be read in its own rung', 'It can. Every seal-in does this.'],
      ['A timer, because the button must be held for a full second', 'A delay would not stop the flipping.'],
    ],
    explanation: 'The logic is a correct XOR, but the button stays 1 for many scans. Use a pulse bit from ONS or OSR in place of I:0/5.',
  },
  {
    topic: LOCKS, bloom: 'analyze', lesson: 'interlock', lab: 11,
    prompt: 'FORWARD and REVERSE must never be on together. FORWARD is running, and somebody presses REVERSE. What happens?',
    visual: { kind: 'ladder', program: 'XIC B3:0/0 XIO O:0/1 OTE O:0/0\nXIC B3:0/1 OTE O:0/1', symbols: { 'B3:0/0': 'FWD REQUEST', 'B3:0/1': 'REV REQUEST', 'O:0/0': 'FORWARD', 'O:0/1': 'REVERSE' } },
    right: ['Both are on for one scan, because REVERSE has no interlock', 'Correct. FORWARD turns off only in the next scan.'],
    wrong: [
      ['REVERSE is blocked, because FORWARD was running first', 'Nothing in rung 1 looks at FORWARD.'],
      ['Nothing at all, because one interlock protects both outputs', 'One XIO protects only the rung that contains it.'],
      ['Both turn off, because the two requests cancel each other', 'Rung 1 is true, so REVERSE turns on.'],
    ],
    explanation: 'In this scan rung 0 still sees REVERSE as off. Then rung 1 turns it on. A real contactor would close both sides. Add XIO O:0/0 to rung 1, plus a short delay and a hardwired interlock.',
  },
  {
    topic: ALARMS, bloom: 'analyze', lesson: 'seal-in', lab: 9,
    prompt: 'The night shift found water on the floor, but no alarm light was on. The program has this rung. What should be changed?',
    visual: { kind: 'ladder', program: 'XIC I:0/1 OTE O:0/1', symbols: { 'I:0/1': 'TOP FLOAT', 'O:0/1': 'ALARM' } },
    right: ['Latch the alarm, and add a separate reset rung', 'Correct. The light went out when the level fell again.'],
    wrong: [
      ['Change the XIC to XIO, so that the light works', 'Then the light would be on while all is well.'],
      ['Add a second OTE for the same light in another rung', 'This would create a double coil and make things worse.'],
      ['Add an ONS, so that the light turns on more quickly', 'The light would then be on for a single scan.'],
    ],
    explanation: 'OTE follows its rung. As soon as the float dropped, the evidence was gone. OTL keeps the alarm, and OTU clears it when a person resets it.',
  },
  {
    topic: SELECTOR, bloom: 'analyze', lesson: 'enable-bits', lab: 11,
    prompt: 'The data table shows AUTO = 1 and JOG = 1 at the same time from one three-position selector. What is the most likely cause?',
    right: ['A wiring fault, because one position can never close both contacts', 'Correct. Look at the switch, not at the program.'],
    wrong: [
      ['A program error, because the ladder writes both input bits', 'The input image comes from the terminals.'],
      ['The normal state, because this is how OFF is encoded', 'OFF means that both bits are 0.'],
      ['The normal state while the switch is held in the center', 'In the center neither contact is closed.'],
    ],
    explanation: 'When the data is impossible, suspect the field side: a short between two wires or a damaged contact block. A careful program blocks both modes in this case.',
  },
  {
    topic: MOTORS, bloom: 'analyze', lesson: 'one-shot', lab: 11,
    prompt: 'After STOP and a new START in AUTO, Pump #2 runs. The specification asks for Pump #1. What did the programmer forget?',
    right: ['To clear the PUMP 2 SELECTED bit when AUTO is not running', 'Correct. The toggle still holds its old value.'],
    wrong: [
      ['To put an interlock between Pump #1 and Pump #2', 'An interlock prevents both at once. It does not choose the first one.'],
      ['To add a seal-in branch around the START button', 'The system starts and keeps running, so the seal-in is there.'],
      ['To use an NC contact for the PUMP ALTERNATE button', 'The button works. The problem is the memory.'],
    ],
    explanation: 'The selection is a stored bit. Stopping the pumps does not change it. Clear it on STOP, for example with an OTU that is true when the AUTO run bit is off.',
  },
  {
    topic: MOTORS, bloom: 'analyze', lesson: 'enable-bits', lab: 11,
    prompt: 'In JOG, Pump #1 always runs, even when Pump #2 ran last. AUTO works perfectly. The program has one bit, PUMP 2 SELECTED, which STOP clears. What is the design mistake?',
    right: ['One bit does two jobs: the choice for AUTO and the memory for JOG', 'Correct. They need two bits.'],
    wrong: [
      ['The JOG rung has no seal-in, so it cannot remember the pump', 'A jog rung must not have a seal-in.'],
      ['The selector inputs are swapped, so that JOG is read as AUTO', 'Then AUTO would not work perfectly.'],
      ['The bit is in file B3, which is cleared when the selector moves', 'Moving a selector clears nothing by itself.'],
    ],
    explanation: 'STOP must reset the choice for AUTO, but JOG must still know which pump ran last. So add a second bit, PUMP 2 RAN LAST, that is written only while a pump runs.',
  },
]);
