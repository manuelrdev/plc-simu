import type { Actuators, Process } from './process';

/** Two pump motors that only track how long each has run. */
export class PumpStation implements Process {
  /** Seconds of running time per pump. */
  readonly runtime = [0, 0];

  step(dt: number, act: Actuators): void {
    if (act.pump1) this.runtime[0] += dt;
    if (act.pump2) this.runtime[1] += dt;
  }

  sense(): boolean {
    return false;
  }
}
