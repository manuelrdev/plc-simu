import type { Actuators, Process } from './process';

interface TankOptions {
  /** Drain: condensate runs in and the pump empties. Fill: pumps fill and a valve drains. */
  kind: 'drain' | 'fill';
  /** Level (%) of each float switch. */
  floats: Record<string, number>;
  valve: number;
  level: number;
}

/** Percent of the tank per second: the valve fully open, and each pump. */
const VALVE_RATE = { drain: 5, fill: 3 };
const PUMP_RATE = { drain: 9, fill: 2.5 };

export class Tank implements Process {
  level: number;
  /** Manual valve opening, 0 to 1. */
  valve: number;
  waves = false;
  pumpFailed = false;
  overflowed = false;
  time = 0;

  constructor(readonly options: TankOptions) {
    this.level = options.level;
    this.valve = options.valve;
  }

  step(dt: number, act: Actuators): void {
    this.time += dt;
    const pumps = this.pumpFailed ? 0 : Number(!!act.pump1) + Number(!!act.pump2);
    const pumped = pumps * PUMP_RATE[this.options.kind];
    const flow = this.valve * VALVE_RATE[this.options.kind];
    const next = this.level + (this.options.kind === 'drain' ? flow - pumped : pumped - flow) * dt;
    this.overflowed = next >= 100;
    this.level = Math.max(0, Math.min(100, next));
  }

  /** Surface ripple in % at the float, large enough to make a switch chatter near its setpoint. */
  get ripple(): number {
    return this.waves ? 4 * Math.sin(this.time * 2 * Math.PI * 3) : 0;
  }

  /** The water reaches this float. */
  wet(key: string): boolean {
    return this.level + this.ripple >= this.options.floats[key];
  }

  /** Drain tank floats close when they lift. The fill tank's float closes when it drops, to ask for water. */
  sense(key: string): boolean {
    return this.wet(key) === (this.options.kind === 'drain');
  }
}
