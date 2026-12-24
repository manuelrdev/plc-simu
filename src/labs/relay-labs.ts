import type { RelayLab } from './types';

export const relayLabs: RelayLab[] = [
  {
    kind: 'relay',
    id: 1,
    title: 'Pushbuttons and Pilot Lights',
    objective:
      'Wire two pilot lights straight from pushbuttons on the 24 VDC trainer. No relay and no PLC. You will see how a normally open and a normally closed button behave.',
    requirements: [
      'The green light is on only while the green button (S1) is held.',
      'The red light is on until the red button (S2) is pressed.',
    ],
    wiring: [
      '+24V → S1 terminal 3, S1 terminal 4 → green light X1, green light X2 → 0V',
      '+24V → S2 terminal 1, S2 terminal 2 → red light X1, red light X2 → 0V',
    ],
    concepts: [
      {
        title: 'A circuit is a loop',
        body: 'Current leaves +24 V, passes through a switch, passes through a load, and returns to 0 V. If any part of the loop is open, nothing happens.',
      },
      {
        title: 'NO and NC',
        body: 'A normally open (NO) contact is open until you press it. A normally closed (NC) contact conducts until you press it. "Normal" means nobody is touching the device. Contacts marked 3-4 are NO and contacts marked 1-2 are NC.',
      },
    ],
    hints: [
      'Each light needs its own complete loop: supply, button, light, return. Build the green loop first and test it.',
      'A terminal can hold more than one wire. Both buttons can take their feed from +24V, and both lights can return to 0V.',
      'Six wires: +24V to S1-3, S1-4 to green X1, green X2 to 0V. Then repeat with S2-1, S2-2 and the red light.',
    ],
    tests: [
      {
        name: 'Green light follows the NO button',
        run(b) {
          b.check(!b.state.green, 'The green light is on before S1 is pressed. Route its feed through S1 terminals 3 and 4.');
          b.set({ s1: true });
          b.check(b.state.green, 'The green light stays off while S1 is held. Trace the loop from +24V to 0V.');
          b.set({ s1: false });
          b.check(!b.state.green, 'The green light stays on after S1 is released.');
        },
      },
      {
        name: 'Red light goes out when the NC button is pressed',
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
    title: 'The Control Relay',
    objective:
      'Use a pushbutton to energize relay CR1, then let the relay contacts switch the lights. The button circuit and the light circuits stay separate.',
    requirements: [
      'Holding S1 energizes the CR1 coil.',
      'A normally open relay contact turns the green light on.',
      'A normally closed relay contact turns the red light off.',
    ],
    wiring: [
      '+24V → S1 terminal 3, S1 terminal 4 → coil A1, coil A2 → 0V',
      '+24V → contact 11, contact 14 → green light → 0V',
      '+24V → contact 21, contact 22 → red light → 0V',
    ],
    concepts: [
      {
        title: 'A relay is an electrically operated switch',
        body: 'Current in the coil (A1-A2) makes a magnetic field that pulls the contacts over. Common 11 rests on 12 (NC) and moves to 14 (NO). The second pole does the same with 21, 22 and 24.',
      },
      {
        title: 'Isolation',
        body: 'No wire connects the coil to the contacts. A small, safe control circuit can switch a separate, larger load. PLC relay outputs work on the same idea.',
      },
    ],
    hints: [
      'Think of three separate loops: one for the coil and one for each light. Only the coil loop contains the button.',
      'Commons 11 and 21 are the feeds, so take them to +24V. The number ending in 4 is normally open. The number ending in 2 is normally closed.',
      'Coil: +24V, S1-3, S1-4, A1, A2, 0V. Green: +24V, 11, 14, green light, 0V. Red: +24V, 21, 22, red light, 0V.',
    ],
    tests: [
      {
        name: 'S1 energizes the coil',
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
        run(b) {
          b.check(b.state.red && !b.state.green, 'At rest the red light should be on and the green light off.');
          b.set({ s1: true });
          b.check(b.state.green && !b.state.red, 'With the relay pulled in, the green light should be on and the red light off.');
        },
      },
      {
        name: 'Lights are switched by the contacts, not by the button',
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
    title: 'Hardwired Seal-In (Start/Stop)',
    objective:
      'Build the classic start/stop circuit. A quick press of S1 starts the machine and it keeps running until S2 is pressed. This circuit is the ancestor of almost every ladder rung you will write.',
    requirements: [
      'Tapping S1 pulls CR1 in, and it stays in after S1 is released.',
      'Pressing S2 drops CR1 out, and it stays out.',
      'Green light on while running, red light on while stopped.',
      'After a power loss the machine stays stopped until S1 is pressed again.',
    ],
    wiring: [
      '+24V → S2 terminal 1, S2 terminal 2 → S1 terminal 3, S1 terminal 4 → coil A1, coil A2 → 0V',
      'Seal-in: contact 11 to S1 terminal 3, contact 14 to S1 terminal 4',
      '+24V → contact 21. Contact 24 → green light → 0V. Contact 22 → red light → 0V',
    ],
    concepts: [
      {
        title: 'Seal-in',
        body: 'A normally open contact of the relay is wired in parallel with the start button. Once the coil pulls in, that contact carries the coil current, so the button is no longer needed.',
      },
      {
        title: 'Why the stop button is NC and in series',
        body: 'Everything must pass through the stop button first. If its wire breaks, the circuit opens and the machine stops. That is failing safe.',
      },
      {
        title: 'No restart after power loss',
        body: 'When power fails the coil drops and the seal-in opens. When power returns nothing moves until a person presses start. OSHA calls this low-voltage protection.',
      },
    ],
    hints: [
      'Start with a circuit where the relay is on only while S1 is held. Then ask what could keep the coil fed after you let go.',
      'Put contact 11-14 in parallel with S1. Put S2 in series ahead of both, so it can cut either path.',
      '+24V to S2-1. S2-2 to S1-3 and to 11. S1-4 to 14 and to A1. A2 to 0V. Use pole 21-22-24 for the lights.',
    ],
    tests: [
      {
        name: 'S1 starts it and it stays running',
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
        run(b) {
          b.check(b.state.red && !b.state.green, 'While stopped, the red light should be on and green off.');
          b.set({ s1: true });
          b.set({ s1: false });
          b.check(b.state.green && !b.state.red, 'While running, the green light should be on and red off.');
        },
      },
      {
        name: 'Stays off after a power failure',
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
