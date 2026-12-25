import { questions } from './types';

const HARDWARE = 'PLC hardware';
const INPUTS = 'Input types';
const OUTPUTS = 'Output types';
const SCAN = 'Scan cycle and memory';
const LOGIC = 'XIC, XIO, AND and OR';
const COILS = 'Outputs, latches and enable bits';

export const unit2 = questions(2, [
  {
    topic: HARDWARE, bloom: 'remember', lesson: 'plc-hardware',
    prompt: 'What does PLC stand for?',
    right: ['Programmable Logic Controller', 'Correct.'],
    wrong: [
      ['Programmable Ladder Computer', 'Ladder is only one of the languages that a PLC understands.'],
      ['Process Logic Computer', 'A PLC runs processes, but this is not its name.'],
      ['Primary Line Controller', 'Many PLCs do control a line, but this is not what the letters mean.'],
    ],
    explanation: 'A Programmable Logic Controller is an industrial computer. It reads inputs, runs a program, and switches outputs, again and again.',
  },
  {
    topic: HARDWARE, bloom: 'remember', lesson: 'plc-hardware',
    prompt: 'Why does a factory use a PLC and not an office PC to run a machine?',
    right: ['It is built to survive heat, dirt, vibration and electrical noise', 'Correct. A PLC is hardened for the factory floor.'],
    wrong: [
      ['It has a faster processor and more memory than an office PC', 'An office PC is far more powerful. Reliability is what counts here.'],
      ['It can run without a program, because the logic is wired in', 'That describes a relay panel. A PLC needs a program.'],
      ['It is the only kind of computer that can switch a motor', 'A PC could do it with extra hardware, but not reliably in a harsh place.'],
    ],
    explanation: 'Factories have high heat, poor power, electrical noise, dirt, oil and fumes. A PLC is designed for these conditions and has the terminals for field wiring built in.',
  },
  {
    topic: HARDWARE, bloom: 'remember', lesson: 'plc-hardware',
    prompt: 'How is the MicroLogix 1100 of this course best described?',
    right: ['Embedded I/O with a mini back-plane for a few expansion modules', 'Correct. It sits between a brick and a rack.'],
    wrong: [
      ['A brick PLC with fixed I/O that can never be expanded', 'Expansion modules snap onto its side.'],
      ['A rack PLC where every card slides into a chassis', 'That describes larger systems such as an SLC 500 or ControlLogix.'],
      ['A software PLC that runs as a program on a desktop PC', 'It is real hardware with its own processor.'],
    ],
    explanation: 'Brick: cheap, with fixed I/O. Mini back-plane: moderate cost, with room to grow. Rack: expensive, with the most flexibility. The MicroLogix 1100 is in the middle and has Ethernet.',
  },
  {
    topic: SCAN, bloom: 'remember', lesson: 'plc-hardware', lab: 4,
    prompt: 'What is a rung?',
    right: ['One line of logic with conditions on the left and an output on the right', 'Correct. A ladder program is a stack of rungs.'],
    wrong: [
      ['One full pass of the processor through the whole program', 'That is a scan.'],
      ['One physical terminal where a field wire is connected', 'That is an I/O point.'],
      ['One memory file that holds all bits of the same type', 'That is a data file, such as B3.'],
    ],
    explanation: 'A rung runs from the left rail to the right rail. If there is a path of true conditions from left to right, the output instruction is energized.',
  },
  {
    topic: SCAN, bloom: 'remember', lesson: 'plc-hardware',
    prompt: 'What is typical for memory with fixed data tables, as in RSLogix 500?',
    right: ['Data is stored in numbered files such as I, O, B3, T4, C5 and N7', 'Correct. The address says where the value is.'],
    wrong: [
      ['Every value has a free name such as Motor_Run and no address', 'That is tag-based memory, as in ControlLogix.'],
      ['The memory is empty after every scan and has to be filled again', 'Values stay until the program changes them.'],
      ['The program can use only bits, but no numbers or timers', 'N7, T4 and C5 hold numbers and timers.'],
    ],
    explanation: 'In a fixed data table you use addresses such as B3:0/0 or N7:2 and may add a symbol for reading. In tag-based memory the name itself is the variable.',
  },
  {
    topic: INPUTS, bloom: 'remember', lesson: 'plc-hardware',
    prompt: 'Which list names the four families of PLC inputs?',
    right: ['Discrete, analog, networked, and special purpose', 'Correct.'],
    wrong: [
      ['Transistor, triac, relay, and isolated', 'These are ways to build discrete outputs.'],
      ['Buttons, switches, sensors, and timers', 'The first three are all discrete devices, and a timer is not an input.'],
      ['Integer, binary, counter, and status', 'These are data files in memory.'],
    ],
    explanation: 'Discrete inputs are on or off. Analog inputs measure a range. Networked inputs arrive over Ethernet/IP, DeviceNet and similar. Special cards read thermocouples, RTDs, encoders or TTL signals.',
  },
  {
    topic: SCAN, bloom: 'remember', lesson: 'scan', lab: 4,
    prompt: 'What are the four steps of the scan cycle, in order?',
    right: ['Read inputs, solve the program, write outputs, housekeeping', 'Correct.'],
    wrong: [
      ['Solve the program, read inputs, write outputs, housekeeping', 'The program needs a fresh copy of the inputs first.'],
      ['Read inputs, write outputs, solve the program, housekeeping', 'Outputs can be written only after the program has decided.'],
      ['Housekeeping, write outputs, read inputs, solve the program', 'The outputs would then always show the result of an older scan.'],
    ],
    explanation: 'The inputs are copied into memory, the rungs use that copy from top to bottom, and the results are sent to the terminals. Then the processor does communication and self-checks.',
  },
  {
    topic: LOGIC, bloom: 'remember', lesson: 'xic-xio', lab: 4,
    prompt: 'When is an XIO instruction true?',
    right: ['When the bit it looks at is 0', 'Correct. XIO means "examine if open".'],
    wrong: [
      ['When the device it looks at is normally closed', 'XIO sees only the bit. It does not know the type of the device.'],
      ['When the bit it looks at is 1', 'That is XIC.'],
      ['When the bit has just changed from 1 to 0', 'XIO looks at the present state, not at a change.'],
    ],
    explanation: 'XIC is true for a 1, and XIO is true for a 0. Neither knows what is wired to the terminal.',
  },
  {
    topic: LOGIC, bloom: 'apply', lesson: 'xic-xio', lab: 6,
    prompt: 'An NC E-stop is wired to I:0/0. What do the bit and the two instructions show while nobody presses it?',
    visual: { kind: 'io-table', head: ['Device', 'Address', 'Contact', 'Pressed?'], rows: [['E-STOP', 'I:0/0', 'NC', 'No']] },
    right: ['The bit is 1, XIC is true, and XIO is false', 'Correct. The closed contact brings 24 V to the input.'],
    wrong: [
      ['The bit is 0, XIC is false, and XIO is true', 'That is the state while the E-stop is pressed.'],
      ['The bit is 1, XIC is false, and XIO is true', 'XIC is true whenever its bit is 1.'],
      ['The bit is 0, XIC is true, and XIO is false', 'A closed contact gives a 1, not a 0.'],
    ],
    explanation: 'First find the bit: an NC contact at rest is closed, so the input gets voltage and the bit is 1. Then find the instructions: XIC follows the bit and XIO is its opposite.',
  },
  {
    topic: LOGIC, bloom: 'apply', lesson: 'xic-xio', lab: 4,
    prompt: 'I:0/0 is a normally open pushbutton. When is the lamp O:0/0 on?',
    visual: { kind: 'ladder', program: 'XIO I:0/0 OTE O:0/0' },
    right: ['While the button is not pressed', 'Correct. The bit is 0 at rest, and XIO is true for a 0.'],
    wrong: [
      ['While the button is held down', 'Then the bit is 1 and XIO is false.'],
      ['After the first press, until the PLC stops', 'Nothing here remembers a press.'],
      ['Never, because XIO needs a normally closed button', 'XIO works with any device. It reads the bit.'],
    ],
    explanation: 'NO button at rest: bit 0. XIO of 0 is true, so the lamp is on. When the button is pressed, the bit is 1, XIO is false, and the lamp turns off.',
  },
  {
    topic: LOGIC, bloom: 'apply', lesson: 'and-or', lab: 5,
    prompt: 'I:0/2 is 1 and I:0/3 is 0. What is O:0/1, and what is this logic called?',
    visual: { kind: 'ladder', program: 'XIC I:0/2 XIC I:0/3 OTE O:0/1' },
    right: ['It is off, and the logic is AND', 'Correct. Both conditions in series must be true.'],
    wrong: [
      ['It is on, and the logic is OR', 'OR needs parallel branches.'],
      ['It is on, and the logic is AND', 'AND needs both. The second condition is false.'],
      ['It is off, and the logic is OR', 'The state is right, but contacts in series are AND.'],
    ],
    explanation: 'Series means AND. The first XIC is true and the second is false, so the path is broken and the output stays off.',
  },
  {
    topic: LOGIC, bloom: 'apply', lesson: 'and-or', lab: 5,
    prompt: 'Both buttons are normally open. For how many of the four button combinations is the light on?',
    visual: { kind: 'ladder', program: 'BST XIC I:0/0 NXB XIC I:0/1 BND OTE O:0/0' },
    right: ['3', 'Correct. Every combination except "none pressed".'],
    wrong: [
      ['1', 'That is the answer for contacts in series.'],
      ['2', 'Do not forget the case with both buttons pressed.'],
      ['4', 'With no button pressed, neither branch is true.'],
    ],
    explanation: 'Parallel means OR. The light is on for button 1, for button 2, and for both together. It is off only when neither is pressed.',
  },
  {
    topic: INPUTS, bloom: 'apply', lesson: 'plc-hardware',
    prompt: 'A 4–20 mA transmitter measures a tank from 0 to 10 feet. The loop carries 12 mA. How deep is the water?',
    right: ['5 feet', 'Correct. 12 mA is exactly halfway between 4 and 20.'],
    wrong: [
      ['6 feet', 'This is 12 ÷ 20 of the range. It forgets that the scale starts at 4 mA.'],
      ['12 feet', 'The number of milliamperes is not the number of feet.'],
      ['7.5 feet', 'That would be 16 mA.'],
    ],
    explanation: '(12 − 4) ÷ (20 − 4) = 8 ÷ 16 = 0.5. Half of 10 feet is 5 feet.',
  },
  {
    topic: OUTPUTS, bloom: 'apply', lesson: 'plc-hardware',
    prompt: 'One output module has to switch a 24 VDC lamp on one group and a 120 VAC starter coil on another. Which type fits?',
    right: ['Relay outputs, because a dry contact switches AC or DC', 'Correct. The contact does not care about the kind of supply.'],
    wrong: [
      ['Transistor outputs, because they are the fastest type', 'Transistor outputs switch DC only.'],
      ['Triac outputs, because they are made for coils', 'Triac outputs switch AC only.'],
      ['Analog outputs, because they can give any voltage', 'They give a small signal for drives and valves. They cannot power a coil.'],
    ],
    explanation: 'Transistor: 24 VDC, fast. Triac: 120 VAC. Relay: a dry contact for AC or DC, but slower, and it wears out.',
  },
  {
    topic: SCAN, bloom: 'apply', lesson: 'plc-hardware', lab: 12,
    prompt: 'You need the accumulated value of timer 0 in one place and its done bit in another. Which addresses are right?',
    right: ['T4:0.ACC for the value and T4:0/DN for the bit', 'Correct. A dot goes to a word, and a slash goes to a bit.'],
    wrong: [
      ['T4:0/ACC for the value and T4:0.DN for the bit', 'The two delimiters are swapped.'],
      ['T4.0:ACC for the value and T4.0:DN for the bit', 'The colon separates the file from the element, so it is T4:0.'],
      ['T4:ACC/0 for the value and T4:DN/0 for the bit', 'The element number comes right after the colon.'],
    ],
    explanation: 'File : element, then a dot for a word such as PRE or ACC, or a slash for a bit such as EN, TT or DN.',
  },
  {
    topic: COILS, bloom: 'apply', lesson: 'scan',
    prompt: 'I:0/0 is 1 and I:0/1 is 0. What reaches the output terminal O:0/0?',
    visual: { kind: 'ladder', program: 'XIC I:0/0 OTE O:0/0\nXIC I:0/1 OTE O:0/0' },
    right: ['0, because the last rung that writes the bit wins', 'Correct. The second OTE overwrites the first.'],
    wrong: [
      ['1, because one true rung is enough to turn it on', 'It would be if the two conditions were branches of one rung.'],
      ['1, because the first rung is solved before the second', 'Being first is the disadvantage here. The later write counts.'],
      ['It flickers, because the bit changes twice in each scan', 'Outputs are sent once, after the last rung, so the terminal sees only the final value.'],
    ],
    explanation: 'Rung 0 writes a 1 into the output image. Rung 1 writes a 0 over it. Then the image goes to the terminal. Use one OTE per bit and combine the conditions with a branch.',
  },
  {
    topic: INPUTS, bloom: 'apply', lesson: 'plc-hardware',
    prompt: 'A furnace is measured with a thermocouple that gives only a few millivolts. How do you connect it?',
    right: ['To a special-purpose thermocouple input module', 'Correct. It amplifies the signal and corrects it for temperature.'],
    wrong: [
      ['To a 24 VDC discrete input on the processor', 'A discrete input knows only on and off, and a few millivolts are always off.'],
      ['To a 120 VAC discrete input with a resistor', 'This would see nothing at all.'],
      ['To a high-speed counter input as pulses', 'A thermocouple gives a small voltage, not pulses.'],
    ],
    explanation: 'Thermocouples, RTDs, encoders and TTL devices need cards made for their signals. These are the special-purpose inputs.',
  },
  {
    topic: COILS, bloom: 'apply', lesson: 'enable-bits', lab: 7,
    prompt: 'The system is enabled. A block is at PE1 when the NC E-stop is tapped and released. What does the motor do afterwards?',
    visual: { kind: 'ladder', program: 'XIC I:0/0 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0\nXIC B3:0/0 XIC I:0/5 OTE O:0/0', symbols: { 'I:0/0': 'E-STOP NC', 'I:0/3': 'START', 'B3:0/0': 'ENABLED', 'I:0/5': 'PE1', 'O:0/0': 'MOTOR' } },
    right: ['It stays off until START is pressed again', 'Correct. The tap broke the seal-in of the enable bit.'],
    wrong: [
      ['It starts again when the E-stop is released', 'The enable bit has lost its seal-in, so rung 1 stays false.'],
      ['It keeps running, because the block is still at PE1', 'Rung 1 needs the enable bit as well.'],
      ['It starts again when the next block reaches PE1', 'Without the enable bit no block can start the motor.'],
    ],
    explanation: 'The E-stop opens rung 0 and the enable bit drops. When the E-stop is released, START and the seal-in are both false, so the bit stays 0. Restarting takes a deliberate press.',
  },
  {
    topic: INPUTS, bloom: 'analyze', lesson: 'plc-hardware',
    prompt: 'A 4–20 mA level transmitter suddenly reads 0 mA. The tank may be full or empty. What do you conclude?',
    right: ['The loop is broken, because a working transmitter gives at least 4 mA', 'Correct. This is the advantage of a "live zero".'],
    wrong: [
      ['The tank is empty, because 0 mA stands for the lowest level', 'The lowest level is 4 mA.'],
      ['The tank is full, because the signal has passed its upper limit', 'The upper limit is 20 mA.'],
      ['The cable is too long, so the signal was lost to voltage drop', 'A current loop makes up for voltage drop. That is why it is used for long cables.'],
    ],
    explanation: 'With 0–10 V, a broken wire looks like an empty tank. With 4–20 mA, zero means a fault, so the program can raise an alarm.',
  },
  {
    topic: COILS, bloom: 'analyze', lesson: 'scan', lab: 12,
    prompt: 'A conveyor has an AUTO rung and, 30 rungs below, a MANUAL rung. Both end in OTE O:0/0. In AUTO the rung is green on the screen, but the motor never runs. What is the fix?',
    right: ['Combine both conditions in one rung with a single OTE', 'Correct. Then no rung can overwrite the other.'],
    wrong: [
      ['Move the AUTO rung to the very top of the program', 'The MANUAL rung would still write last.'],
      ['Change the XIC instructions of the AUTO rung to XIO', 'The AUTO rung is already true. Its result is lost later.'],
      ['Replace the output module, because the terminal is dead', 'In MANUAL mode the motor works, so the hardware is fine.'],
    ],
    explanation: 'This is a double-coil conflict. The MANUAL rung is false in AUTO and writes a 0 after the AUTO rung has written a 1. Use a branch: (AUTO logic OR MANUAL logic) → one OTE.',
  },
  {
    topic: COILS, bloom: 'analyze', lesson: 'seal-in',
    prompt: 'A mixer uses OTL to start and OTU to stop. After a power failure it starts with nobody near. Why?',
    right: ['The latched bit is kept in memory, so it is still 1 after the restart', 'Correct. OTL is retentive.'],
    wrong: [
      ['The start button is pressed by the voltage peak of the restart', 'The voltage does not press buttons.'],
      ['The prescan turns on every output before the first scan', 'The prescan turns OTE outputs off, not on.'],
      ['The OTU instruction runs backwards when the power returns', 'An OTU can only clear a bit.'],
    ],
    explanation: 'OTE bits are cleared when the processor starts. Latched bits are not. Use a seal-in with OTE for anything that moves, so that a restart needs a person.',
  },
  {
    topic: LOGIC, bloom: 'analyze', lesson: 'xic-xio', lab: 6,
    prompt: 'A student wired an NC E-stop correctly. The conveyor starts only while the E-stop is pressed. Where is the bug?',
    visual: { kind: 'ladder', program: 'XIO I:0/0 BST XIC I:0/3 NXB XIC O:0/0 BND OTE O:0/0', symbols: { 'I:0/0': 'E-STOP NC', 'I:0/3': 'START', 'O:0/0': 'MOTOR' } },
    right: ['The E-stop needs XIC, because a healthy NC contact gives a 1', 'Correct. The student matched the symbol to the contact.'],
    wrong: [
      ['The E-stop needs to be in parallel with the START button', 'In parallel it could never stop anything.'],
      ['START needs XIO, because it is a normally open button', 'An NO button gives a 1 when pressed, so XIC is right.'],
      ['The seal-in needs the E-stop address instead of O:0/0', 'The seal-in must look at the output that it holds.'],
    ],
    explanation: 'At rest the NC E-stop sends a 1. XIO is false for a 1, so the rung is blocked while all is well and free while the button is pressed. That is exactly backwards.',
  },
  {
    topic: SCAN, bloom: 'analyze', lesson: 'scan',
    prompt: 'A sensor pulse lasts 3 ms, and the program scan takes 12 ms. Some parts are not counted. Why?',
    right: ['A pulse can begin and end between two input reads', 'Correct. The program then never sees it.'],
    wrong: [
      ['The counter instruction needs four scans for each count', 'A counter needs just one change from false to true.'],
      ['The input image is erased before the program can use it', 'The image stays the same during the whole scan.'],
      ['The outputs are written too early and block the inputs', 'Writing outputs does not affect the inputs.'],
    ],
    explanation: 'Inputs are read once per scan. A signal must last longer than one scan to be seen for certain. For faster pulses use a high-speed counter input, which works on its own.',
  },
  {
    topic: COILS, bloom: 'analyze', lesson: 'enable-bits', lab: 8,
    prompt: 'The HMI STOP button writes a B3 bit over the network. An engineer wants to remove the three hardwired E-stops, because "the HMI can stop the line". What is the best answer?',
    right: ['No. If the network or the HMI fails, the line could not be stopped', 'Correct. An emergency stop must not depend on software or a network.'],
    wrong: [
      ['No. A B3 bit is too slow, because it needs a full second to change', 'It changes within a few scans. Speed is not the reason.'],
      ['Yes, as long as the HMI STOP bit is used in all of the rungs', 'The bit still has to arrive, and that needs a working HMI and network.'],
      ['Yes, as long as the HMI has a password for every operator', 'A password would only make stopping slower.'],
    ],
    explanation: 'HMI buttons are good for normal operation. Emergency stops are hardwired and normally closed, so they work when the screen is frozen or a cable is cut.',
  },
  {
    topic: LOGIC, bloom: 'analyze', lesson: 'and-or', lab: 8,
    prompt: 'Three NC E-stops are programmed as shown. An operator presses one, and the conveyor keeps running. Why?',
    visual: { kind: 'ladder', program: 'BST XIC I:0/0 NXB XIC I:0/1 NXB XIC I:0/2 BND XIC B3:0/0 OTE O:0/0', symbols: { 'I:0/0': 'E-STOP 1', 'I:0/1': 'E-STOP 2', 'I:0/2': 'E-STOP 3', 'B3:0/0': 'RUN' } },
    right: ['They are in parallel, so one healthy E-stop is enough to run', 'Correct. All three would have to be pressed.'],
    wrong: [
      ['They use XIC, but NC E-stops in a program need XIO', 'XIC is right for a healthy 1 from an NC contact.'],
      ['They come before the RUN bit, so the RUN bit overrides them', 'The order within a series rung does not change its result.'],
      ['They are read only when the conveyor starts, not while it runs', 'Inputs are read on every scan.'],
    ],
    explanation: 'The rule is "run if E-stop 1 AND E-stop 2 AND E-stop 3 are healthy". Every AND is a contact in series.',
  },
]);
