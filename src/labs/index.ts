import { basicLabs } from './basic-labs';
import { controlLabs } from './control-labs';
import { relayLabs } from './relay-labs';
import { roadLabs } from './road-labs';
import { timerLabs } from './timer-labs';
import type { Lab } from './types';

export const LABS: Lab[] = [...relayLabs, ...basicLabs, ...controlLabs, ...timerLabs, ...roadLabs].sort((a, b) => a.id - b.id);

export const labById = (id: number): Lab => LABS.find((l) => l.id === id) ?? LABS[0];
