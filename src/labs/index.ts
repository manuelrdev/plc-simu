import { basicLabs } from './basic-labs';
import { controlLabs } from './control-labs';
import { relayLabs } from './relay-labs';
import { roadLabs } from './road-labs';
import { FIRST_SANDBOX, SANDBOXES } from './sandbox';
import { timerLabs } from './timer-labs';
import type { Lab } from './types';

export const LABS: Lab[] = [...relayLabs, ...basicLabs, ...controlLabs, ...timerLabs, ...roadLabs].sort((a, b) => a.id - b.id);

export const UNITS = [
  { name: 'Hardwired Control & Relays', first: 1, last: 3, about: 'Circuits, NO and NC contacts, the control relay and the hardwired seal-in.' },
  { name: 'PLC Foundations & Boolean Logic', first: 4, last: 8, about: 'XIC and XIO, AND and OR, start/stop, enable bits and an HMI.' },
  { name: 'Process Control & Milestone', first: 9, last: 11, about: 'Level control, latched alarms, interlocks and the motor control station.' },
  { name: 'Timers, Sequencers & Counters', first: 12, last: 18, about: 'TON, TOF, RTO, sequences, chatter, counters and presets that change.' },
  { name: 'Capstone: Math & Traffic Systems', first: 19, last: 20, about: 'Speed math with error trapping, and a full traffic signal.' },
] as const;

/** Experiment 11 is the milestone project of the course. */
export const MILESTONE = 11;

export const isSandbox = (id: number): boolean => id >= FIRST_SANDBOX;

export const isLabId = (id: number): boolean => (isSandbox(id) ? SANDBOXES : LABS).some((l) => l.id === id);

export const labById = (id: number): Lab => (isSandbox(id) ? SANDBOXES : LABS).find((l) => l.id === id) ?? LABS[0];
