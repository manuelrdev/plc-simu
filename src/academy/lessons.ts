import type { LessonId } from './topics';

/** A small program that runs live inside a lesson. */
export interface Demo {
  program: string;
  /** Operator devices. A "nc" button gives a 1 until it is pressed. */
  inputs: { address: string; label: string; kind: 'button' | 'switch' | 'nc' }[];
  /** Outputs and words to show as lamps and numbers. */
  watch: { address: string; label: string }[];
  symbols?: Record<string, string>;
  /** Offer a restart, to show what survives it and to clear a fault. */
  restart?: boolean;
  tryThis: string[];
}

export interface Lesson {
  summary: string;
  body: string[];
  /** The mistake that nearly everybody makes once. */
  trap: string;
  /** Some lessons have their own drawing instead. */
  demo?: Demo;
  /** Labs where this matters. */
  labs: number[];
}

export const LESSON_TEXT: Record<LessonId, Lesson> = {
  'ac-dc': {
    summary: 'DC keeps one direction. AC changes direction many times per second. A plant uses AC for power and DC for control.',
    body: [
      'DC (direct current) has a fixed plus and minus. Control panels use 24 VDC, because it is much safer to touch, suits electronics, and is easy to back up with a battery.',
      'AC (alternating current) is a sine wave. In North America it completes 60 cycles per second (60 Hz), so one cycle takes 16.7 ms.',
      'A transformer can raise and lower AC, so AC travels long distances with little loss. Three-phase AC also turns a motor without any electronics. Common voltages are 120, 240 and 480 VAC.',
      'The two worlds meet in the panel. A power supply such as the 1606-XLP makes 24 VDC from the mains, and a contactor lets a 24 VDC signal switch an AC motor.',
    ],
    trap: 'Low voltage does not mean harmless. A short circuit at 24 VDC can still melt wires and start a fire, so it needs a fuse too.',
    labs: [1, 2],
  },
  circuits: {
    summary: 'Current needs a closed loop. A contact is a gate in that loop, and "normal" means "when nobody touches it".',
    body: [
      'Voltage pushes, current flows, and a load such as a lamp uses the energy. The loop goes from +24 V through a contact and a load back to 0 V.',
      'A normally open (NO) contact is a gap until you press it. A normally closed (NC) contact conducts until you press it.',
      'An E-stop is always wired normally closed. A cut wire then looks the same as a pressed button, and the machine stops. This is called fail-safe.',
    ],
    trap: '"Normally" does not mean "usually". It means the state on the shelf, with nobody touching the device.',
    labs: [1, 5],
  },
  relays: {
    summary: 'A relay is a switch that is moved by electricity. A small current in the coil moves separate contacts.',
    body: [
      'While the coil (A1 to A2) has 24 V, a magnet pulls the contacts over. The common terminal lets go of the NC contact and touches the NO contact.',
      'The coil and the contacts are not connected to each other. One coil can switch several independent circuits.',
      'A relay can hold itself on through its own NO contact. That is the hardwired seal-in, and every start/stop rung in a PLC copies it.',
    ],
    trap: 'A coil that is fed through its own NC contact turns itself off as soon as it turns on. It chatters like a doorbell.',
    labs: [2, 3],
  },
  'plc-hardware': {
    summary: 'A Programmable Logic Controller is a computer for the factory floor. It reads inputs, runs your program and switches outputs.',
    body: [
      'A PLC is hardened. It keeps working in heat, dirt, oil, fumes, vibration, and with poor power and electrical noise. It controls machines and collects data.',
      'A rung is one line of logic, from the left rail to the right rail. Conditions stand on the left and outputs on the right. Technicians and engineers can both read this Ladder Logic. Function Block Diagrams are another common language.',
      'In an address, a slash goes to a bit (T4:0/DN) and a dot goes to a word (T4:0.ACC).',
      'Some controllers have a real-time clock, so a program can act by date and time. On small models it may be an extra module.',
    ],
    trap: 'With 0–10 V, a broken wire looks like an empty tank. With 4–20 mA it reads 0 mA, which no healthy sensor sends. That is why long analog signals use current.',
    labs: [4, 11],
  },
  scan: {
    summary: 'A PLC repeats four steps for ever: read inputs, solve the ladder, write outputs, housekeeping.',
    body: [
      'Inputs are copied into memory at the start of the scan. During the scan the program looks only at that copy.',
      'Rungs are solved from top to bottom, and each rung from left to right. A lower rung sees what an upper rung has just written.',
      'Outputs reach the terminals after the last rung. If two rungs write the same bit, only the last one counts.',
      'Memory is sorted into files: O outputs, I inputs, B3 bits, T4 timers, C5 counters, N7 whole numbers.',
    ],
    trap: 'A rung is not a wire. All rungs do not act at the same time, so their order can matter.',
    labs: [4, 16],
  },
  'xic-xio': {
    summary: 'XIC and XIO look at a bit in memory. They never see the button. This is the most common mistake in the course.',
    body: [
      'First ask: what is the bit when nobody touches the device? An NO button gives 0 and an NC button gives 1.',
      'Then ask: when should the rung be true? If the bit must be 1, use XIC. If it must be 0, use XIO.',
      'So a healthy NC E-stop, which gives a 1, needs XIC to let the machine run.',
    ],
    trap: 'Do not match the symbol to the contact. "The E-stop is normally closed, so I use the slashed symbol" is exactly wrong.',
    labs: [4, 5, 6],
  },
  'and-or': {
    summary: 'Contacts in series mean AND. Contacts in parallel mean OR.',
    body: [
      'In series, every contact must be true, like several locks on one door.',
      'In parallel, one true path is enough, like several doors into one room.',
      'Say the rule aloud before you build it. Every "and" becomes a contact in the same line. Every "or" becomes a branch.',
    ],
    trap: 'Stop conditions belong in series. In parallel, one healthy E-stop would be enough to run past a pressed one.',
    labs: [5, 8],
    demo: {
      program: 'XIC I:0/0 XIC I:0/1 OTE O:0/0 // AND\nBST XIC I:0/0 NXB XIC I:0/1 BND OTE O:0/1 // OR',
      inputs: [{ address: 'I:0/0', label: 'Switch A', kind: 'switch' }, { address: 'I:0/1', label: 'Switch B', kind: 'switch' }],
      watch: [{ address: 'O:0/0', label: 'A AND B' }, { address: 'O:0/1', label: 'A OR B' }],
      symbols: { 'I:0/0': 'SWITCH A', 'I:0/1': 'SWITCH B' },
      tryThis: ['Turn on one switch. Only the OR lamp lights.', 'Turn on both. Now AND is true too.'],
    },
  },
  'seal-in': {
    summary: 'Two ways to remember a button press: an output that holds itself, or a latched bit.',
    body: [
      'Seal-in: the output has a contact in parallel with the start button. When the button is released, the output keeps its own rung true. Any stop contact in series breaks it.',
      'Latch: OTL turns the bit on and OTU turns it off, on two separate rungs. The bit stays as it is in between.',
      'The big difference shows after a restart. The seal-in is off and waits for an operator. The latch is still on.',
      'A pump with two floats uses a seal-in too: the upper float starts it, and the seal-in holds it until the lower float opens. The range between them is the deadband. It stops the pump from starting again and again.',
      'An alarm is a good place for a latch. It stays on until somebody resets it, and only if the danger is over: IF reset AND NOT top float THEN unlatch.',
    ],
    trap: 'Never use a latch for a motor. After a power failure it would start by itself, with somebody\'s hands in it.',
    labs: [3, 6, 9],
    demo: {
      program:
        'XIC I:0/1 BST XIC I:0/0 NXB XIC O:0/0 BND OTE O:0/0 // Seal-in\nXIC I:0/0 OTL O:0/1 // Latch\nXIO I:0/1 OTU O:0/1 // Unlatch',
      inputs: [{ address: 'I:0/0', label: 'START (NO)', kind: 'button' }, { address: 'I:0/1', label: 'STOP (NC)', kind: 'nc' }],
      watch: [{ address: 'O:0/0', label: 'Seal-in motor' }, { address: 'O:0/1', label: 'Latched bit' }],
      symbols: { 'I:0/0': 'START', 'I:0/1': 'STOP NC' },
      restart: true,
      tryThis: ['Tap START. Both stay on.', 'Tap STOP. Both go off.', 'Tap START again, then restart the PLC. Only the latch comes back on.'],
    },
  },
  'enable-bits': {
    summary: 'A B3 bit is a note to yourself. Use one to say "the system is on" and check it everywhere else.',
    body: [
      'Put all start and stop conditions on one rung that writes B3:0/0. Every other rung needs just one contact on that bit.',
      'Now a stop has to be handled in one place only, and the machine can be "ready" without moving.',
      'Good names help. SYSTEM ENABLED tells you more than B3:0/0.',
      'Buttons on an HMI screen also write B3 bits. An E-stop must never work this way. It is hardwired, so it still stops the machine when the screen or the network fails.',
      'A three-position selector needs just two inputs: left, right, and neither of them for the center. Give each mode its own bit. A jog mode has no seal-in, so the motor runs only while the button is held.',
    ],
    trap: 'Do not repeat the E-stop, the stop button and the seal-in on every output rung. Sooner or later one copy is forgotten.',
    labs: [7, 11, 14, 17],
    demo: {
      program:
        'XIC I:0/0 BST XIC I:0/1 NXB XIC B3:0/0 BND OTE B3:0/0 // System enabled\nXIC B3:0/0 XIC I:0/2 OTE O:0/0 // Motor\nXIO B3:0/0 OTE O:0/1 // Red light',
      inputs: [{ address: 'I:0/0', label: 'E-STOP (NC)', kind: 'nc' }, { address: 'I:0/1', label: 'START', kind: 'button' }, { address: 'I:0/2', label: 'Block at PE1', kind: 'switch' }],
      watch: [{ address: 'B3:0/0', label: 'System enabled' }, { address: 'O:0/0', label: 'Motor' }, { address: 'O:0/1', label: 'Red light' }],
      symbols: { 'B3:0/0': 'ENABLED', 'I:0/0': 'E-STOP NC', 'I:0/1': 'START', 'I:0/2': 'PE1' },
      tryThis: ['Turn on "Block at PE1" first. Nothing moves, because the system is not enabled.', 'Tap START, then tap the E-stop.'],
    },
  },
  interlock: {
    summary: 'Two outputs that must never be on together each block the other.',
    body: [
      'Put an XIO of output B in the rung of output A, and an XIO of output A in the rung of output B.',
      'Whoever comes first wins and keeps the other one out until it lets go. If both come in the same scan, the upper rung wins, because it is solved first.',
      'Real machines add a hardwired interlock as well, because a program can be changed.',
    ],
    trap: 'One XIO is not enough. The side without protection still turns on second. Interlocks come in pairs.',
    labs: [10, 11, 20],
    demo: {
      program:
        'XIC I:0/2 XIO O:0/1 BST XIC I:0/0 NXB XIC O:0/0 BND OTE O:0/0 // Forward\nXIC I:0/2 XIO O:0/0 BST XIC I:0/1 NXB XIC O:0/1 BND OTE O:0/1 // Reverse',
      inputs: [{ address: 'I:0/0', label: 'FORWARD', kind: 'button' }, { address: 'I:0/1', label: 'REVERSE', kind: 'button' }, { address: 'I:0/2', label: 'STOP (NC)', kind: 'nc' }],
      watch: [{ address: 'O:0/0', label: 'Forward' }, { address: 'O:0/1', label: 'Reverse' }],
      symbols: { 'O:0/0': 'FORWARD', 'O:0/1': 'REVERSE', 'I:0/2': 'STOP NC' },
      tryThis: ['Tap FORWARD, then REVERSE. Nothing changes until you tap STOP.'],
    },
  },
  'one-shot': {
    summary: 'A one-shot turns a long press into one single scan. Together with a toggle it makes a push-on, push-off button.',
    body: [
      'A finger holds a button for dozens of scans. ONS lets the rung through on the first of them only.',
      'It compares the rung with its storage bit from the scan before. Every ONS needs its own storage bit.',
      'Toggle: bit = (pulse AND bit is off) OR (no pulse AND bit is on). Without a pulse the bit keeps its value. With a pulse it flips.',
    ],
    trap: 'A toggle without a one-shot flips on every scan while you hold the button. Where it stops is pure luck.',
    labs: [11, 13, 18],
    demo: {
      program:
        'XIC I:0/0 ONS B3:1/0 OTE B3:1/1 // One pulse per press\nBST XIC B3:1/1 XIO O:0/0 NXB XIO B3:1/1 XIC O:0/0 BND OTE O:0/0 // Toggle\nXIC B3:1/1 ADD N7:0 1 N7:0 // Count pulses',
      inputs: [{ address: 'I:0/0', label: 'PUSHBUTTON', kind: 'button' }],
      watch: [{ address: 'O:0/0', label: 'Lamp' }, { address: 'N7:0', label: 'Pulses' }],
      symbols: { 'B3:1/1': 'PULSE', 'O:0/0': 'LAMP' },
      tryThis: ['Hold the button for a while. The count goes up by one, and the lamp changes once.'],
    },
  },
  timers: {
    summary: 'TON waits before turning on, TOF waits before turning off, RTO adds up time.',
    body: [
      'Hold the button and compare the three. All use a preset of 3 seconds.',
      'EN follows the rung. TT is on while time is running. DN is the bit that you normally use.',
      'Delay = preset × time base. Presets are whole numbers, so 1.2 s is preset 120 with base 0.01.',
      'A bouncing float or button makes many short signals. A TOF hides short gaps, and a short TON hides short pulses. This is called debouncing.',
      'Every wait should have a time limit. If the expected signal does not come before the timer is done, raise an error.',
    ],
    trap: 'DN means "done" for TON and RTO. For TOF it means "still on", and it turns off when the time is over.',
    labs: [12, 13, 14, 15],
  },
  counters: {
    summary: 'A counter counts changes, and a compare instruction asks a question about the count.',
    body: [
      'CTU adds 1 when its rung changes from false to true. Holding the button does not count again.',
      'DN is on while the count is at or above the preset. The counter keeps going until RES sets it back to 0.',
      'Compares such as GRT, LES and LIM sit on the left like contacts, and are true or false.',
    ],
    trap: 'If RES stands above the rung that reads DN, that rung never sees the bit. Use the DN bit first, then reset.',
    labs: [16, 17],
    demo: {
      program:
        'XIC I:0/0 CTU C5:0 5 // Count presses\nGRT C5:0.ACC 1 LES C5:0.ACC 4 OTE O:0/0 // 2 or 3\nXIC C5:0/DN OTE O:0/1 // 5 or more\nXIC I:0/1 RES C5:0 // Reset',
      inputs: [{ address: 'I:0/0', label: 'COUNT', kind: 'button' }, { address: 'I:0/1', label: 'RESET', kind: 'button' }],
      watch: [{ address: 'C5:0.ACC', label: 'Count' }, { address: 'O:0/0', label: '2 or 3' }, { address: 'O:0/1', label: 'Done (5+)' }],
      symbols: { 'I:0/0': 'COUNT', 'I:0/1': 'RESET' },
      tryThis: ['Press COUNT seven times. It passes the preset and keeps counting.'],
    },
  },
  'math-faults': {
    summary: 'N7 words hold whole numbers from −32,768 to 32,767. A result outside that range stops the processor.',
    body: [
      'ADD, SUB, MUL, DIV and MOV run on every scan while the rung is true. Put a one-shot in front when it should happen once.',
      'DIV rounds: 7 ÷ 2 gives 4. The math register keeps the details, with the remainder in S:13 and the unrounded quotient in S:14.',
      'If a result does not fit, or something is divided by zero, the bit S:5/0 turns on. If it is still on at the end of the scan, the processor stops with fault 0020h.',
      'A timer with a negative preset or accumulator causes fault 0034h.',
      'The bit S:1/15 is on during the first scan only. Use it to load starting values.',
    ],
    trap: 'Every step of a calculation must fit, not only the last one. 300 × 200 ÷ 100 overflows at 60,000. Divide first.',
    labs: [19],
    demo: {
      program:
        'XIC I:0/0 ONS B3:0/0 ADD N7:0 8000 N7:0 // Add 8000 per press\nXIC I:0/1 MOV 0 N7:0 // Clear\nDIV N7:0 3 N7:1 // One third, rounded',
      inputs: [{ address: 'I:0/0', label: 'ADD 8000', kind: 'button' }, { address: 'I:0/1', label: 'CLEAR', kind: 'button' }],
      watch: [{ address: 'N7:0', label: 'Total' }, { address: 'N7:1', label: 'Total ÷ 3' }, { address: 'S:5/0', label: 'Overflow' }],
      symbols: { 'I:0/0': 'ADD', 'I:0/1': 'CLEAR', 'N7:0': 'TOTAL', 'N7:1': 'THIRD' },
      restart: true,
      tryThis: ['Press ADD 8000 five times. The fifth press would give 40,000, so the processor faults.', 'Restart the PLC, press CLEAR, and go on.'],
    },
  },
  'state-machine': {
    summary: 'Give every step of a sequence a number. Keep the number in an N7 word, and let each step decide when to go on.',
    body: [
      'One word can hold only one value, so the machine can never be in two steps at the same time.',
      'Each step has two parts: what is on during the step (EQU and an output), and what ends it (a timer or a sensor, then a MOV of the next number).',
      'Decode the lamps from the number, and make the safe state the default. A red lamp that is on whenever green and yellow are off can never be forgotten.',
      'A traffic signal is the same idea with two words, the direction and the interval. Each change goes from green to yellow to all red.',
      'For an average, keep the sum and the count: average = sum ÷ count. For a speed trap, mph = 10227 ÷ ACC, because 150 ft in ACC hundredths of a second gives that number.',
    ],
    trap: 'If one rung moves on to step 1 and the next rung already checks for step 1, a step can be skipped within one scan. Let a timer end each step.',
    labs: [18, 19, 20],
    demo: {
      program:
        'EQU N7:0 0 OTE O:0/0 // Step 0: green\nEQU N7:0 1 OTE O:0/1 // Step 1: yellow\nEQU N7:0 2 OTE O:0/2 // Step 2: red\nXIC I:0/0 XIO T4:0/DN TON T4:0 0.01 200 // 2 s per step\nXIC T4:0/DN ADD N7:0 1 N7:0 // Next step\nGRT N7:0 2 MOV 0 N7:0 // Back to the start',
      inputs: [{ address: 'I:0/0', label: 'RUN', kind: 'switch' }],
      watch: [{ address: 'N7:0', label: 'Step' }, { address: 'O:0/0', label: 'Green' }, { address: 'O:0/1', label: 'Yellow' }, { address: 'O:0/2', label: 'Red' }],
      symbols: { 'I:0/0': 'RUN', 'N7:0': 'STEP' },
      tryThis: ['Turn on RUN and watch the step number drive the lamps.', 'Turn it off. The machine waits in the step it is in.'],
    },
  },
};
