import type { RelayLab } from './types';

export const relayLabs: RelayLab[] = [
  {
    kind: 'relay',
    id: 1,
    title: 'Simple Button and Light',
    objective:
      'Use pushbuttons to control indicator lights with nothing but wire. No relay and no PLC yet. You will see how a normally open and a normally closed button behave.',
    requirements: [
      'Part 1: the green light is on only while the normally open green button (S1) is held.',
      'Part 2: the red light is on until the normally closed red button (S2) is pressed.',
    ],
    teaches: ['circuits'],
    concepts: [
      {
        title: 'A circuit is a loop',
        body: 'Think of water in a pipe that must return to the pump. Current leaves +24V, passes through a switch, passes through a load such as a light, and returns to 0V. If the loop is open anywhere, nothing happens.',
      },
      {
        title: 'What "normally" means',
        body: '"Normal" is the state when nobody touches the device. A normally open (NO) contact is open until you press it. A normally closed (NC) contact conducts until you press it.',
      },
      {
        title: 'Reading the terminal numbers',
        body: 'The numbers tell you the contact type on any brand of pushbutton. A pair ending in 3 and 4 is NO. A pair ending in 1 and 2 is NC.',
      },
    ],
    steps: [
      {
        title: 'Find the parts',
        body: 'Look for the power supply, the two buttons S1 and S2, and the two lights. Every light needs a feed (from +24V) and a return (to 0V).',
        ask: 'Why does a light need two wires, and not just one from +24V?',
        answer: 'Current only flows around a closed loop. With one wire there is no way back to the supply, so no current flows and the light stays dark.',
      },
      {
        title: 'Wire the green light through S1',
        body: 'Go from +24V to S1 terminal 3, from S1 terminal 4 to green X1, and from green X2 back to 0V. Then hold S1 below the panel.',
        logic: 'IF S1 is pressed THEN the green light is on.',
        ask: 'S1 is normally open. Is the green loop complete while nobody presses it?',
        answer: 'No. An NO contact is a gap at rest. Pressing the button closes the gap and completes the loop.',
      },
      {
        title: 'Wire the red light through S2',
        body: 'Use the same three steps with S2 terminals 1 and 2 and the red light.',
        logic: 'IF S2 is NOT pressed THEN the red light is on.',
        ask: 'What will the red light do as soon as you connect the last wire?',
        answer: 'It lights at once. S2 is normally closed, so the loop is complete at rest. Pressing S2 opens it and the light goes out.',
      },
    ],
    hints: [
      'Each light needs its own complete loop: supply, button, light, return. Build the green loop first and test it.',
      'You need two loops of three wires each. A terminal can hold more than one wire, so both loops can start at +24V and end at 0V.',
      'Green: +24V to S1-3, S1-4 to green X1, green X2 to 0V. Red: +24V to S2-1, S2-2 to red X1, red X2 to 0V.',
    ],
    walkthrough: [
      {
        wires: [['PS.+', 'S1.3'], ['S1.4', 'GL.1'], ['GL.2', 'PS.-']],
        why: 'The green loop. S1 sits between the supply and the light, so the light can only get current while S1 is held closed. The last wire is the return path.',
      },
      {
        wires: [['PS.+', 'S2.1'], ['S2.2', 'RL.1'], ['RL.2', 'PS.-']],
        why: 'The red loop has the same shape. Only the contact type is different: S2 conducts at rest, so this light is on until you press.',
      },
    ],
    tests: [
      {
        name: 'Part 1: green light follows the NO button',
        see: 'circuits',
        run(b) {
          b.check(!b.state.green, 'The green light is on before S1 is pressed. Route its feed through S1 terminals 3 and 4.');
          b.set({ s1: true });
          b.check(b.state.green, 'The green light stays off while S1 is held. Trace the loop from +24V to 0V.');
          b.set({ s1: false });
          b.check(!b.state.green, 'The green light stays on after S1 is released.');
        },
      },
      {
        name: 'Part 2: red light goes out when the NC button is pressed',
        see: 'circuits',
        run(b) {
          b.check(b.state.red, 'The red light should be on at rest, because S2 is normally closed.');
          b.set({ s2: true });
          b.check(!b.state.red, 'The red light stays on while S2 is pressed. Route its feed through S2 terminals 1 and 2.');
        },
      },
    ],
  },
  {
    kind: 'relay',
    id: 2,
    title: 'Relay Control',
    objective:
      'Use a pushbutton to energize relay CR1, then let the relay contacts switch the lights. The button circuit and the light circuits stay separate.',
    requirements: [
      'Holding S1 energizes the CR1 coil.',
      'A normally open relay contact turns the green light on.',
      'A normally closed relay contact turns the red light off.',
    ],
    teaches: ['relays'],
    concepts: [
      {
        title: 'A relay is a switch worked by electricity',
        body: 'Current through the coil (A1 and A2) makes it a magnet. The magnet pulls the contacts over. When the current stops, a spring pushes them back.',
      },
      {
        title: 'COM, NC and NO',
        body: 'Each pole has a common terminal (COM). At rest, 11 touches 12 (NC). With the coil energized, 11 touches 14 (NO). The second pole does the same with 21, 22 and 24.',
      },
      {
        title: 'Why bother with a relay?',
        body: 'No wire joins the coil to the contacts. A small, safe control circuit can therefore switch a separate, larger load. The relay outputs of a PLC use the same idea.',
      },
    ],
    steps: [
      {
        title: 'Wire the coil circuit',
        body: 'Take S1 between +24V and A1, and return A2 to 0V. Hold S1 and watch the coil light up and the contacts move.',
        logic: 'IF S1 is pressed THEN the CR1 coil is energized.',
        ask: 'Which part of this loop is the load?',
        answer: 'The coil. It takes the place that the light had in Experiment 1. Without a load in the loop you would have a short circuit.',
      },
      {
        title: 'Green light on the NO contact',
        body: 'Feed COM 11 from +24V. Take 14 to the green light and return the light to 0V.',
        logic: 'IF CR1 is energized THEN the green light is on.',
        ask: 'Does the button current flow through the green light?',
        answer: 'No. The light has its own loop. The button only controls the coil, and the coil moves the contact.',
      },
      {
        title: 'Red light on the NC contact',
        body: 'Use the second pole: feed COM 21 and take 22 to the red light.',
        logic: 'IF CR1 is NOT energized THEN the red light is on.',
        ask: 'When you hold S1, what do the two lights do?',
        answer: 'They swap. Both poles move together, so 14 closes while 22 opens.',
      },
    ],
    hints: [
      'Think of three separate loops: one for the coil and one for each light. Only the coil loop contains the button.',
      'The commons 11 and 21 are the feeds, so take them to +24V. The number ending in 4 is normally open. The number ending in 2 is normally closed.',
      'Coil: +24V, S1-3, S1-4, A1, A2, 0V. Green: +24V, 11, 14, green light, 0V. Red: +24V, 21, 22, red light, 0V.',
    ],
    walkthrough: [
      {
        wires: [['PS.+', 'S1.3'], ['S1.4', 'CR.A1'], ['CR.A2', 'PS.-']],
        why: 'The control circuit. It has one job: energize the coil while S1 is held.',
      },
      {
        wires: [['PS.+', 'CR.11'], ['CR.14', 'GL.1'], ['GL.2', 'PS.-']],
        why: 'The green light hangs on the NO contact, so it comes on when the relay pulls in.',
      },
      {
        wires: [['PS.+', 'CR.21'], ['CR.22', 'RL.1'], ['RL.2', 'PS.-']],
        why: 'The red light hangs on the NC contact of the second pole, so it is on at rest and goes out when the relay pulls in.',
      },
    ],
    tests: [
      {
        name: 'S1 energizes the coil',
        see: 'relays',
        run(b) {
          b.check(!b.state.coil, 'The coil is energized before S1 is pressed.');
          b.set({ s1: true });
          b.check(b.state.coil, 'The coil does not pull in when S1 is held. Check A1 and A2.');
          b.set({ s1: false });
          b.check(!b.state.coil, 'The coil stays energized after S1 is released. This lab does not need a seal-in.');
        },
      },
      {
        name: 'Lights change over with the relay',
        see: 'relays',
        run(b) {
          b.check(b.state.red && !b.state.green, 'At rest the red light should be on and the green light off.');
          b.set({ s1: true });
          b.check(b.state.green && !b.state.red, 'With the relay pulled in, the green light should be on and the red light off.');
        },
      },
      {
        name: 'Lights are switched by the contacts, not by the button',
        see: 'relays',
        run(b) {
          const pulled = b.withRelayStuck(true);
          b.check(pulled.green && !pulled.red, 'The lights should follow the relay contacts even when S1 is not pressed.');
          b.set({ s1: true });
          b.check(!b.withRelayStuck(false).green, 'The green light is getting power through S1. Feed it through contact 11-14 instead.');
        },
      },
    ],
  },
  {
    kind: 'relay',
    id: 3,
    title: 'Start-Stop Station with Relay Logic',
    objective:
      'Build the classic start/stop circuit. A quick press of S1 starts the machine and it keeps running until S2 is pressed. This circuit is the ancestor of almost every rung you will write.',
    requirements: [
      'Tapping S1 pulls CR1 in, and it stays in after S1 is released.',
      'Pressing S2 drops CR1 out, and it stays out.',
      'Green light on while running, red light on while stopped.',
      'After a power loss the machine stays stopped until S1 is pressed again.',
    ],
    teaches: ['seal-in'],
    concepts: [
      {
        title: 'Seal-in',
        body: 'A normally open contact of the relay is wired in parallel with (across) the start button. Once the coil pulls in, that contact carries the coil current, so you can let go of the button.',
      },
      {
        title: 'Why the stop button is NC and in series',
        body: 'All coil current must pass through the stop button first. If its wire breaks, the circuit opens and the machine stops. A fault that stops the machine is called failing safe.',
      },
      {
        title: 'No restart after power loss',
        body: 'When power fails the coil drops and the seal-in opens. When power returns nothing moves until a person presses start. Nobody is surprised by a machine that starts by itself.',
      },
    ],
    steps: [
      {
        title: 'Start with a coil that follows S1',
        body: 'Build the coil loop from Experiment 2, but put S2 in the feed first: +24V, S2, S1, coil, 0V.',
        logic: 'IF S2 is NOT pressed AND S1 is pressed THEN CR1 is energized.',
        ask: 'Why must S2 come before S1, and not beside it?',
        answer: 'S2 is in series, so everything passes through it. When it opens, nothing after it can get power, whatever S1 does.',
      },
      {
        title: 'Add the seal-in contact',
        body: 'Connect COM 11 to S1 terminal 3 and NO 14 to S1 terminal 4. Tap S1 and watch the relay stay in.',
        logic: 'IF S2 is NOT pressed AND (S1 is pressed OR CR1 is already in) THEN CR1 is energized.',
        ask: 'After you release S1, which path does the coil current take?',
        answer: 'It goes around the button through 11 and 14. That contact is closed because the coil is energized, and the coil is energized because the contact is closed.',
      },
      {
        title: 'Add the lights',
        body: 'Use the second pole: 24 feeds the green light and 22 feeds the red light.',
        ask: 'Could you connect the green light to S1 terminal 4 instead?',
        answer: 'It would light, but it would show that voltage reaches the coil, not that the relay really moved. An indicator should be switched by the thing it reports.',
      },
      {
        title: 'Cut the power',
        body: 'While it runs, switch the 24 VDC supply off and on again.',
        ask: 'Why does the relay stay out when power returns?',
        answer: 'Without power the coil let go, so 11-14 opened. When power returns, both S1 and the seal-in are open, so there is no path to the coil.',
      },
    ],
    hints: [
      'Start with a circuit where the relay is on only while S1 is held. Then ask what could keep the coil fed after you let go.',
      'Put contact 11-14 in parallel with S1. Put S2 in series ahead of both, so it can cut either path.',
      '+24V to S2-1. S2-2 to S1-3 and to 11. S1-4 to 14 and to A1. A2 to 0V. Use pole 21-22-24 for the lights.',
    ],
    walkthrough: [
      {
        wires: [['PS.+', 'S2.1'], ['S2.2', 'S1.3'], ['S1.4', 'CR.A1'], ['CR.A2', 'PS.-']],
        why: 'Stop in series, then start, then the coil. S2 can always cut the feed.',
      },
      {
        wires: [['S1.3', 'CR.11'], ['S1.4', 'CR.14']],
        why: 'The seal-in. The relay contact sits across S1 and takes over as soon as the relay is in. It starts after S2, so S2 cuts this path too.',
      },
      {
        wires: [['PS.+', 'CR.21'], ['CR.24', 'GL.1'], ['GL.2', 'PS.-'], ['CR.22', 'RL.1'], ['RL.2', 'PS.-']],
        why: 'One pole drives both lights. It can only touch 22 or 24, so exactly one light is on.',
      },
    ],
    tests: [
      {
        name: 'S1 starts it and it stays running',
        see: 'seal-in',
        run(b) {
          b.check(!b.state.coil, 'The relay is already in before S1 is pressed.');
          b.set({ s1: true });
          b.check(b.state.coil, 'The relay does not pull in when S1 is pressed.');
          b.set({ s1: false });
          b.check(b.state.coil, 'The relay drops out when S1 is released. Add the seal-in contact 11-14 across S1.');
        },
      },
      {
        name: 'S2 stops it, even with S1 held',
        see: 'seal-in',
        run(b) {
          b.set({ s1: true });
          b.check(b.state.coil, 'The relay does not pull in when S1 is pressed.');
          b.set({ s2: true });
          b.check(!b.state.coil, 'S2 does not stop the relay while S1 is held. S2 must be in series ahead of S1 and the seal-in.');
          b.set({ s1: false });
          b.set({ s2: false });
          b.check(!b.state.coil, 'The relay restarts by itself when S2 is released.');
        },
      },
      {
        name: 'Lights show running and stopped',
        see: 'relays',
        run(b) {
          b.check(b.state.red && !b.state.green, 'While stopped, the red light should be on and green off.');
          b.set({ s1: true });
          b.set({ s1: false });
          b.check(b.state.green && !b.state.red, 'While running, the green light should be on and red off.');
        },
      },
      {
        name: 'Stays off after a power failure',
        see: 'seal-in',
        run(b) {
          b.set({ s1: true });
          b.set({ s1: false });
          b.check(b.state.coil, 'The relay must be sealed in before this test can cut the power.');
          b.set({ power: false });
          b.set({ power: true });
          b.check(!b.state.coil, 'The relay came back on by itself when power returned.');
        },
      },
    ],
  },
];
