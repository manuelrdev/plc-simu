import type { Actuators, Process } from './process';

/** The four signal phases. Any two of them conflict. */
export const PHASES = ['nsL', 'ns', 'ewL', 'ew'] as const;
export type Phase = (typeof PHASES)[number];
export type Lamp = 'G' | 'Y' | 'R';

export const PHASE_NAMES: Record<Phase, string> = {
  nsL: 'North-South left arrow',
  ns: 'North-South straight',
  ewL: 'East-West left arrow',
  ew: 'East-West straight',
};

export type Approach = 'N' | 'S' | 'E' | 'W';
export interface Lane {
  /** Sensor key, such as `loopNB` or `loopNBL`. */
  id: string;
  label: string;
  /** Side of the intersection the cars come from. */
  from: Approach;
  left: boolean;
  phase: Phase;
}

const lane = (dir: string, from: Approach, left: boolean, phase: Phase): Lane => ({
  id: `loop${dir}${left ? 'L' : ''}`,
  label: `${dir}${left ? ' LEFT' : ''}`,
  from,
  left,
  phase,
});
/** NB = northbound, which arrives from the south, and so on. */
export const LANES: Lane[] = [
  lane('NB', 'S', false, 'ns'),
  lane('NB', 'S', true, 'nsL'),
  lane('SB', 'N', false, 'ns'),
  lane('SB', 'N', true, 'nsL'),
  lane('EB', 'W', false, 'ew'),
  lane('EB', 'W', true, 'ewL'),
  lane('WB', 'E', false, 'ew'),
  lane('WB', 'E', true, 'ewL'),
];

export interface Car {
  id: number;
  lane: Lane;
  /** Progress along the lane's path: 0 = edge of view, STOP = stop line, EXIT = gone. */
  p: number;
  color: string;
}

export const STOP = 100;
const EXIT = 300;
const GAP = 20;
const CAR_SPEED = 75;
const LOOP_ZONE = 24;
const MIN_ALL_RED = 1.5;

const CAR_COLORS = ['#d64545', '#3d7dd8', '#e8e8e8', '#e3b23c', '#4fae6a', '#8d6bc4'];

export class Intersection implements Process {
  cars: Car[] = [];
  /** Loops the user is holding on by clicking them. */
  readonly forced = new Set<string>();
  autoTraffic = false;
  /** Safety monitor findings without repeats, conflicts first. */
  violations: string[] = [];
  readonly state: Record<Phase, Lamp> = { nsL: 'R', ns: 'R', ewL: 'R', ew: 'R' };

  private nextId = 1;
  private nextSpawn = 0;
  private time = 0;
  private runningFor = 0;
  private lastPhase: Phase | null = null;
  private allRedSince = 0;

  spawn(laneId: string): boolean {
    const found = LANES.find((l) => l.id === laneId)!;
    if (this.cars.some((c) => c.lane === found && c.p < GAP)) return false;
    this.cars.push({ id: this.nextId, lane: found, p: 0, color: CAR_COLORS[this.nextId % CAR_COLORS.length] });
    this.nextId++;
    return true;
  }

  sense(key: string): boolean {
    return (
      this.forced.has(key) ||
      this.cars.some((c) => c.lane.id === key && c.p >= STOP - LOOP_ZONE && c.p <= STOP + 2)
    );
  }

  step(dt: number, act: Actuators, plcRunning: boolean): void {
    this.time += dt;
    this.monitor(dt, act, plcRunning);
    this.drive(dt);
    if (this.autoTraffic && this.time >= this.nextSpawn) {
      this.spawn(LANES[Math.floor(Math.random() * LANES.length)].id);
      this.nextSpawn = this.time + 1 + Math.random() * 2.5;
    }
  }

  private drive(dt: number): void {
    // Front car first, so followers react to where it already is.
    this.cars.sort((a, b) => b.p - a.p);
    const ahead = new Map<Lane, number>();
    for (const car of this.cars) {
      let limit = (ahead.get(car.lane) ?? Infinity) - GAP;
      const lamp = this.state[car.lane.phase];
      const mayGo = lamp === 'G' || (lamp === 'Y' && car.p > STOP - 15);
      if (car.p <= STOP && !mayGo) limit = Math.min(limit, STOP);
      car.p = Math.max(car.p, Math.min(car.p + CAR_SPEED * dt, limit));
      ahead.set(car.lane, car.p);
    }
    this.cars = this.cars.filter((c) => c.p < EXIT);
  }

  private flag(message: string): void {
    if (!this.violations.includes(message)) this.violations.push(message);
  }

  /** Watch the lamps like the conflict monitor in a real signal cabinet. */
  private monitor(dt: number, act: Actuators, plcRunning: boolean): void {
    this.runningFor = plcRunning ? this.runningFor + dt : 0;
    // Ignore the moment of start-up, before the first scan has reached the lamps.
    if (this.runningFor < 0.1) {
      for (const phase of PHASES) this.state[phase] = 'R';
      this.lastPhase = null;
      this.allRedSince = this.time;
      return;
    }

    const before = { ...this.state };
    for (const phase of PHASES) {
      const lit = (['G', 'Y', 'R'] as const).filter((lamp) => act[phase + lamp]);
      if (lit.length === 0) this.flag(`${PHASE_NAMES[phase]} signal is dark. Exactly one lamp must be lit at all times.`);
      if (lit.length > 1) this.flag(`${PHASE_NAMES[phase]} shows more than one lamp at once.`);
      // The most permissive lamp wins, as a driver would read it. A dark head is a stop.
      this.state[phase] = lit[0] ?? 'R';
      if (before[phase] === 'G' && this.state[phase] === 'R') {
        this.flag(`${PHASE_NAMES[phase]} went from green straight to red and skipped yellow.`);
      }
    }

    const open = PHASES.filter((phase) => this.state[phase] !== 'R');
    if (open.length > 1) {
      const message = `CRASH RISK: ${PHASE_NAMES[open[0]]} and ${PHASE_NAMES[open[1]]} were open at the same time.`;
      // The most serious finding goes first.
      if (!this.violations.includes(message)) this.violations.unshift(message);
    }
    if (open.length === 0) return;
    const [current] = open;
    const clearance = this.time - this.allRedSince;
    // 30 ms of slack covers one scan either side of the lamp change.
    if (this.lastPhase && this.lastPhase !== current && clearance < MIN_ALL_RED - 0.03) {
      this.flag(
        `Only ${clearance.toFixed(1)} s of all-red before ${PHASE_NAMES[current]} opened. ${MIN_ALL_RED} s is required.`,
      );
    }
    this.lastPhase = current;
    this.allRedSince = this.time;
  }
}
