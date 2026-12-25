import { questions, type Visual } from './types';

const POWER = 'AC and DC';
const CIRCUITS = 'Circuits and voltage';
const CONTACTS = 'NO and NC contacts';
const RELAYS = 'Control relays';
const SEAL = 'Seal-in and protection';

const SEAL_IN: Visual = {
  kind: 'relay',
  lines: [
    { path: ['nc:S2 STOP', ['no:S1 START', 'no:CR1 11–14']], load: 'CR1 coil' },
    { path: ['no:CR1 21–24'], load: 'Green light' },
  ],
};

export const unit1 = questions(1, [
  {
    topic: POWER, bloom: 'remember', lesson: 'ac-dc',
    prompt: 'What makes a supply DC (direct current)?',
    right: ['The current keeps one direction and the polarity never changes', 'Correct. Plus stays plus and minus stays minus.'],
    wrong: [
      ['The current reverses direction many times every second', 'That describes AC.'],
      ['The voltage is always 24 V or lower than 24 V', 'DC can have any voltage. 24 V is only the usual choice for control panels.'],
      ['The voltage can be raised or lowered with a transformer', 'Transformers need a changing current, so they work with AC only.'],
    ],
    explanation: 'Direct means one direction. A battery and a 24 VDC power supply both push current the same way all the time. The size of the voltage does not matter for the name.',
  },
  {
    topic: POWER, bloom: 'remember', lesson: 'ac-dc',
    prompt: 'What does "60 Hz" tell you about the AC mains in North America?',
    right: ['The sine wave completes 60 full cycles every second', 'Correct. Hertz means cycles per second.'],
    wrong: [
      ['The voltage at the outlet peaks at 60 volts', 'Hertz is about time, not about voltage. The outlet has 120 VAC.'],
      ['The current changes its direction once every 60 seconds', 'It is far faster: two changes of direction in each of the 60 cycles per second.'],
      ['The circuit breaker opens when the load reaches 60 amperes', 'Breaker ratings are given in amperes and have nothing to do with hertz.'],
    ],
    explanation: 'Hertz counts cycles per second. In each cycle the wave swings positive and negative once, so the current changes direction 120 times per second.',
  },
  {
    topic: POWER, bloom: 'remember', lesson: 'ac-dc',
    prompt: 'Which of these is normally AC equipment?',
    right: ['A three-phase induction motor on a conveyor', 'Correct. Three-phase power exists only as AC.'],
    wrong: [
      ['A photoelectric eye wired to a PLC input card', 'Photoeyes in control panels normally use 24 VDC.'],
      ['An LED pilot light on a 24 V operator panel', 'An LED is a DC device.'],
      ['A 4–20 mA transmitter on a storage tank', 'Current loops are DC signals.'],
    ],
    explanation: 'The muscles of a plant are mostly AC: induction motors, contactor coils, transformers, HVAC compressors and lighting. Sensors and logic are mostly DC.',
  },
  {
    topic: POWER, bloom: 'remember', lesson: 'ac-dc',
    prompt: 'Which list contains only equipment that normally runs on DC?',
    right: ['PLC processor, proximity sensor, LED pilot light', 'Correct. All three live on the 24 VDC side of a panel.'],
    wrong: [
      ['Proximity sensor, control transformer, photoeye', 'A transformer works with AC only.'],
      ['Photoeye, HVAC compressor, PLC processor', 'An HVAC compressor has an AC motor.'],
      ['LED pilot light, factory lighting, encoder', 'Factory lighting runs from the AC mains.'],
    ],
    explanation: 'Electronics need a steady polarity, so the processor, sensors and LEDs are DC. A power supply such as the 1606-XLP makes 24 VDC for them from the AC mains.',
  },
  {
    topic: POWER, bloom: 'remember', lesson: 'ac-dc',
    prompt: 'Why do most control panels use 24 VDC for buttons and sensors?',
    right: ['It is much safer to touch and it suits electronics', 'Correct. Low voltage protects people, and DC feeds solid-state devices directly.'],
    wrong: [
      ['It carries power over long distances with less loss', 'Low voltage loses more over distance. That is why power is transmitted as high-voltage AC.'],
      ['It is the voltage that three-phase motors need', 'Industrial motors use AC, often 480 V.'],
      ['It makes fuses and circuit breakers unnecessary', 'A 24 V circuit still needs protection. A short circuit can start a fire.'],
    ],
    explanation: 'Operators touch buttons and technicians work in open panels, so a low voltage matters. DC also fits transistors, sensors and battery backup.',
  },
  {
    topic: CONTACTS, bloom: 'remember', lesson: 'circuits', lab: 1,
    prompt: 'A pushbutton has a contact marked 1–2. Nobody is touching the button. What is that contact doing?',
    right: ['It is closed and conducts, because 1–2 marks a normally closed contact', 'Correct. 1–2 is NC and 3–4 is NO.'],
    wrong: [
      ['It is open and blocks, because 1–2 marks a normally open contact', 'Normally open contacts are marked 3–4.'],
      ['It is closed only while the supply voltage is switched on', 'A pushbutton contact is mechanical. The supply does not move it.'],
      ['It is open until the button has been pressed for the first time', 'A momentary button has no memory of earlier presses.'],
    ],
    explanation: '"Normal" means at rest. By convention terminals 1–2 are normally closed and 3–4 are normally open, on buttons as well as on relay contact blocks.',
  },
  {
    topic: RELAYS, bloom: 'remember', lesson: 'relays', lab: 2,
    prompt: 'Which terminals of control relay CR1 must get 24 V to pull the relay in?',
    right: ['A1 and A2', 'Correct. These are the two ends of the coil.'],
    wrong: [
      ['11 and 14', 'These are the common and the NO contact of the first pole.'],
      ['21 and 22', 'These are the common and the NC contact of the second pole.'],
      ['11 and 21', 'These are the commons of two separate contact sets.'],
    ],
    explanation: 'The coil is always A1–A2. The two-digit numbers are contacts: the first digit is the pole, and the last digit is 1 for common, 2 for NC and 4 for NO.',
  },
  {
    topic: RELAYS, bloom: 'remember', lesson: 'relays', lab: 2,
    prompt: 'What does "galvanic isolation" mean for a relay?',
    right: ['The coil circuit and the contact circuit have no electrical connection', 'Correct. Only a magnetic field links them.'],
    wrong: [
      ['The coil is coated with plastic so that it cannot rust or corrode', 'Isolation here is about circuits, not about corrosion.'],
      ['The contacts always open before the coil loses its voltage', 'The contacts open after the coil lets go.'],
      ['The relay switches off by itself when a short circuit happens', 'That is the job of a fuse or a breaker.'],
    ],
    explanation: 'Current in the coil makes a magnetic field, and the field moves the contacts. That is why a 24 VDC coil can switch a 120 VAC load safely.',
  },
  {
    topic: POWER, bloom: 'apply', lesson: 'ac-dc',
    prompt: 'You measure two supplies with an oscilloscope. Which statement fits the picture?',
    visual: { kind: 'waveform', traces: [{ name: 'A', shape: 'dc' }, { name: 'B', shape: 'sine' }], note: 'Dashed lines mark 0 V.' },
    right: ['A could feed a PLC input card, and B could feed a transformer', 'Correct. A is steady DC and B is AC.'],
    wrong: [
      ['A could feed a transformer, and B could feed a PLC input card', 'It is the other way round. A transformer needs a changing voltage.'],
      ['Both are AC, because both of them have a voltage above zero', 'AC must swing to both sides of 0 V. Trace A never does.'],
      ['Both are DC, because both of them repeat the same shape', 'Trace B changes its polarity, so it is AC.'],
    ],
    explanation: 'A flat line on one side of 0 V is DC. A sine wave that crosses 0 V again and again is AC. DC suits electronics. Only AC passes through a transformer.',
  },
  {
    topic: POWER, bloom: 'apply', lesson: 'ac-dc',
    prompt: 'How long does one full cycle of a 60 Hz supply take?',
    right: ['About 16.7 ms', 'Correct. 1 ÷ 60 s = 0.0167 s.'],
    wrong: [
      ['About 8.3 ms', 'That is only half a cycle, the time between two zero crossings.'],
      ['About 60 ms', 'This confuses the frequency with the period.'],
      ['About 1.67 ms', 'The decimal point is one place off.'],
    ],
    explanation: 'Period = 1 ÷ frequency = 1 ÷ 60 = 0.0167 s, which is 16.7 ms.',
  },
  {
    topic: CIRCUITS, bloom: 'apply', lesson: 'circuits',
    prompt: 'Two identical 24 V lamps are wired in series across a 24 VDC supply. What do you see?',
    right: ['Both glow dimly, because each one gets about 12 V', 'Correct. Equal loads in series share the voltage equally.'],
    wrong: [
      ['Both glow at full brightness, because each one gets 24 V', 'That happens when they are wired in parallel.'],
      ['The first one glows brightly and the second one stays dark', 'The same current flows through both, so they always look alike.'],
      ['Both stay dark, because a series circuit cannot carry current', 'A closed series loop does carry current.'],
    ],
    explanation: 'In series the voltages add up to the supply: 12 V + 12 V = 24 V. To give each lamp the full 24 V, wire them in parallel.',
  },
  {
    topic: CONTACTS, bloom: 'apply', lesson: 'circuits', lab: 1,
    prompt: 'The table shows a panel at one moment. Which contacts conduct?',
    visual: { kind: 'io-table', head: ['Button', 'Contact', 'State of the button'], rows: [['S1 green', 'NO, 3–4', 'Not pressed'], ['S2 red', 'NC, 1–2', 'Not pressed'], ['S3 black', 'NO, 3–4', 'Pressed'], ['S4 yellow', 'NC, 1–2', 'Pressed']] },
    right: ['S2 and S3', 'Correct. An NC contact at rest and an NO contact that is pressed both conduct.'],
    wrong: [
      ['S1 and S4', 'These two are exactly the ones that are open.'],
      ['S3 and S4', 'S4 is NC, so pressing it opens the contact.'],
      ['S1 and S2', 'S1 is NO and not pressed, so it is open.'],
    ],
    explanation: 'S1: NO at rest is open. S2: NC at rest is closed. S3: NO pressed is closed. S4: NC pressed is open.',
  },
  {
    topic: CONTACTS, bloom: 'apply', lesson: 'circuits', lab: 1,
    prompt: 'The power is on and nobody touches the panel. Which lights are on?',
    visual: { kind: 'relay', lines: [{ path: ['no:S1'], load: 'Green light' }, { path: ['nc:S2'], load: 'Red light' }] },
    right: ['Only the red light', 'Correct. S2 is normally closed, so its loop is complete at rest.'],
    wrong: [
      ['Only the green light', 'S1 is normally open, so the green loop has a gap.'],
      ['Both lights', 'The green loop is open until S1 is pressed.'],
      ['Neither light', 'The red loop is closed through the NC contact of S2.'],
    ],
    explanation: 'Follow each line from +24 V to 0 V. The green line has an open contact at rest. The red line has a closed one, so its lamp is on until S2 is pressed.',
  },
  {
    topic: RELAYS, bloom: 'apply', lesson: 'relays', lab: 2,
    prompt: 'S1 is held down. Which lights are on?',
    visual: { kind: 'relay', lines: [{ path: ['no:S1'], load: 'CR1 coil' }, { path: ['no:CR1 11–14'], load: 'Green light' }, { path: ['nc:CR1 21–22'], load: 'Red light' }] },
    right: ['Green is on and red is off', 'Correct. The coil pulls in, closes 11–14 and opens 21–22.'],
    wrong: [
      ['Red is on and green is off', 'That is the state at rest, before S1 is pressed.'],
      ['Green and red are both on', 'The NC contact opens as soon as the relay pulls in.'],
      ['Green and red are both off', 'With the coil energized the NO contact is closed, so green has a full loop.'],
    ],
    explanation: 'S1 feeds the coil. The coil moves both poles at once: 11–14 closes and the green light turns on, while 21–22 opens and the red light turns off.',
  },
  {
    topic: SEAL, bloom: 'apply', lesson: 'seal-in', lab: 3,
    prompt: 'START is pressed and then released. STOP is not touched. What happens?',
    visual: SEAL_IN,
    right: ['The relay stays in, because its own contact 11–14 now feeds the coil', 'Correct. That is the seal-in.'],
    wrong: [
      ['The relay drops out, because START no longer feeds the coil', 'There is a second path around START through 11–14.'],
      ['The relay chatters, because its own contact feeds the coil', 'Chatter needs a normally closed contact in series with the coil.'],
      ['The relay stays in until contact 21–24 is opened by hand', 'Contact 21–24 feeds the light only. It has no effect on the coil.'],
    ],
    explanation: 'While START is pressed, the coil pulls in and closes 11–14. This contact lies in parallel with START, so the coil keeps its loop when START opens.',
  },
  {
    topic: SEAL, bloom: 'apply', lesson: 'seal-in', lab: 3,
    prompt: 'The relay is sealed in. An operator now holds START and STOP at the same time. What does the relay do?',
    visual: SEAL_IN,
    right: ['It drops out, because STOP is in series with both paths', 'Correct. Stop wins over start.'],
    wrong: [
      ['It stays in, because START still feeds the coil directly', 'The current must pass STOP before it can reach START.'],
      ['It stays in, because 11–14 is in parallel with START', 'Both parallel paths get their power through STOP.'],
      ['It drops out, because START and 11–14 cancel each other', 'Parallel paths help each other. They never cancel.'],
    ],
    explanation: 'STOP is in the common part of the circuit. When it opens, neither START nor the seal-in contact has power. That is a stop-dominant circuit, the safe choice.',
  },
  {
    topic: RELAYS, bloom: 'apply', lesson: 'ac-dc',
    prompt: 'A 24 VDC button must start a 480 VAC three-phase motor. What belongs between them?',
    right: ['A motor contactor whose coil is switched by the 24 VDC circuit', 'Correct. The low-voltage coil moves contacts that are built for the motor.'],
    wrong: [
      ['A transformer that turns the 24 VDC into 480 VAC for the motor', 'A transformer cannot work with DC, and a control supply has far too little power.'],
      ['A second pushbutton in series that is rated for 24 VDC', 'A button contact cannot switch 480 V motor current.'],
      ['A longer cable, so that the voltage has time to build up', 'Voltage does not build up along a cable. It drops.'],
    ],
    explanation: 'A contactor is a large relay. The operator touches only 24 V, and the isolated main contacts switch the motor power.',
  },
  {
    topic: CIRCUITS, bloom: 'apply', lesson: 'circuits',
    prompt: 'A 24 VDC pilot light uses 2.4 W. How much current flows through it?',
    right: ['0.1 A', 'Correct. I = P ÷ V = 2.4 ÷ 24.'],
    wrong: [
      ['10 A', 'This is V ÷ P. The formula is upside down.'],
      ['1 A', 'The decimal point is one place off. 1 A at 24 V would be 24 W.'],
      ['57.6 A', 'This is P × V. Power has to be divided by voltage.'],
    ],
    explanation: 'P = V × I, so I = P ÷ V = 2.4 W ÷ 24 V = 0.1 A.',
  },
  {
    topic: SEAL, bloom: 'analyze', lesson: 'circuits', lab: 3,
    prompt: 'A forklift cuts the wire to a normally closed E-stop while the machine is running. What happens, and is it good?',
    right: ['The machine stops at once, which is safe', 'Correct. A cut wire looks the same as a pressed button.'],
    wrong: [
      ['The machine keeps running until somebody presses the E-stop', 'That would happen with a normally open E-stop.'],
      ['The power supply trips, because a cut wire is a short circuit', 'A cut wire is an open circuit. No extra current flows.'],
      ['Nothing happens, because the contact itself is still closed', 'The contact is closed, but the loop is broken at the wire.'],
    ],
    explanation: 'The run circuit needs current through the E-stop loop. A press, a loose screw and a cut wire all break that loop, and each one stops the machine. This is fail-safe design.',
  },
  {
    topic: CONTACTS, bloom: 'analyze', lesson: 'circuits',
    prompt: 'A technician replaces a broken NC E-stop with an NO one and changes the logic so that the machine works again. What is the hidden danger?',
    right: ['A broken wire will not be noticed until the E-stop is needed', 'Correct. The circuit looks healthy while the button is dead.'],
    wrong: [
      ['The E-stop will wear out faster, since it is open most of the time', 'Wear is not the problem here.'],
      ['The machine will stop at random whenever the wire vibrates', 'That would be a nuisance of the NC version, and a safe one.'],
      ['The machine will need twice the control voltage to stop', 'The voltage does not depend on the type of contact.'],
    ],
    explanation: 'With NO wiring, "not pressed" and "wire broken" look the same. The fault stays hidden until an emergency. NC wiring tests itself all the time.',
  },
  {
    topic: RELAYS, bloom: 'analyze', lesson: 'relays', lab: 2,
    prompt: 'As soon as power is applied, the relay buzzes loudly. Why?',
    visual: { kind: 'relay', lines: [{ path: ['nc:CR1 11–12'], load: 'CR1 coil' }] },
    right: ['The coil opens its own supply, drops out, and pulls in again', 'Correct. This repeats many times per second.'],
    wrong: [
      ['The coil is short-circuited and draws far too much current', 'The coil itself is the load, so there is no short circuit.'],
      ['The coil gets AC, because the contact turns DC into AC', 'The supply is still DC. It is only interrupted again and again.'],
      ['The coil has no path to 0 V, so the current jumps back and forth', 'Without a path to 0 V nothing would move at all.'],
    ],
    explanation: 'At rest the NC contact feeds the coil. The coil pulls in, which opens the contact, so the coil drops out, and the contact closes again. This is relay chatter, and it ruins contacts.',
  },
  {
    topic: CIRCUITS, bloom: 'analyze', lesson: 'circuits', lab: 1,
    prompt: 'Whenever a student presses S1, the 24 V supply shuts down. When S1 is released, it recovers. Which wiring mistake explains this?',
    right: ['S1 connects +24 V straight to 0 V, without a load', 'Correct. Pressing S1 makes a short circuit.'],
    wrong: [
      ['S1 is in series with a lamp that has burned out', 'Then pressing S1 would do nothing at all.'],
      ['S1 is wired to its NC contact instead of the NO contact', 'Then the trouble would show at rest and go away when S1 is pressed.'],
      ['S1 is in series with two lamps instead of only one', 'Two loads in series draw less current, not more.'],
    ],
    explanation: 'Every loop needs a load to limit the current. With only a contact between plus and minus, the current is limited by nothing but the wires, so the supply protects itself.',
  },
  {
    topic: SEAL, bloom: 'analyze', lesson: 'seal-in', lab: 3,
    prompt: 'After a short power failure, a saw starts by itself. It is run by a maintained ON/OFF switch. Which change prevents this?',
    right: ['Use a momentary START button with a relay seal-in', 'Correct. The seal-in is lost with the power, so somebody has to press START.'],
    wrong: [
      ['Use a maintained switch with a higher current rating', 'It would still be ON when the power returns.'],
      ['Use a second maintained switch in series with the first', 'Both would still be ON when the power returns.'],
      ['Use a larger power supply that recovers more quickly', 'The saw would then start by itself even sooner.'],
    ],
    explanation: 'A maintained switch remembers its position. A seal-in lives only as long as the coil has power. This is called low-voltage protection, and machines that can hurt people need it.',
  },
  {
    topic: SEAL, bloom: 'analyze', lesson: 'seal-in', lab: 3,
    prompt: 'The motor should keep running after START is released, but it runs only while START is held. What is wrong with this circuit?',
    visual: { kind: 'relay', lines: [{ path: ['nc:S2 STOP', 'no:S1 START', 'no:CR1 11–14'], load: 'CR1 coil' }, { path: ['no:S1 START'], load: 'Motor starter' }] },
    right: ['The CR1 contact is in series with START instead of parallel to it', 'Correct. In series it cannot carry the coil, and CR1 never pulls in.'],
    wrong: [
      ['STOP is normally closed, but it should be normally open', 'An NC stop in series is right.'],
      ['The CR1 contact should be the normally closed contact 11–12', 'That would make the relay chatter while START is held.'],
      ['START is normally open, but it should be normally closed', 'Then the machine would start without anybody pressing it.'],
    ],
    explanation: 'In series, 11–14 waits for the coil, and the coil waits for 11–14. A seal-in contact must offer a second path around START. The motor starter should then use another CR1 contact.',
  },
  {
    topic: SEAL, bloom: 'analyze', lesson: 'seal-in', lab: 3,
    prompt: 'The machine starts and seals in, but pressing STOP does not stop it. Why?',
    visual: { kind: 'relay', lines: [{ path: [['no:S1 START', 'no:CR1 11–14']], load: 'CR1 coil' }, { path: ['nc:S2 STOP'], load: 'Red light' }] },
    right: ['STOP is not in the coil circuit, so it cannot break the seal-in', 'Correct. It only switches the red light.'],
    wrong: [
      ['STOP is normally closed, so pressing it feeds the coil', 'Pressing an NC button opens it. It can never feed anything then.'],
      ['The seal-in contact is too strong for the STOP button', 'Contacts do not compete by strength. Only the path counts.'],
      ['START and the CR1 contact should be in series, not parallel', 'Then the relay could never pull in at all.'],
    ],
    explanation: 'To stop the machine, something in series with the coil must open. Put the NC STOP between +24 V and the two parallel contacts.',
  },
]);
