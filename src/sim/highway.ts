import type { Actuators, Process } from './process';

export type VehicleKind = 'car' | 'wrong-way' | 'truck' | 'stalled';

export interface Vehicle {
  kind: VehicleKind;
  /** Front axle position in feet. Sensor 1 is at 0 and sensor 2 at SENSOR_GAP. */
  x: number;
  speed: number;
  direction: 1 | -1;
  /** Distance of each axle behind the front one, in feet. */
  axles: number[];
}

export const SENSOR_GAP = 150;
export const ROAD = { from: -60, to: 215 } as const;
/** Feet of travel for which one axle holds a sensor on. */
const SENSOR_LENGTH = 4;
const FEET_PER_SECOND = 5280 / 3600;

export class Highway implements Process {
  vehicle: Vehicle | null = null;
  passed = 0;

  /** Put a vehicle on the road. Only one fits in the speed trap at a time. */
  spawn(kind: VehicleKind, mph: number): boolean {
    if (this.vehicle) return false;
    const direction = kind === 'wrong-way' ? -1 : 1;
    this.vehicle = {
      kind,
      x: direction === 1 ? ROAD.from : ROAD.to,
      speed: mph,
      direction,
      axles: kind === 'truck' ? [0, 12, 26] : [0, 10],
    };
    return true;
  }

  tow(): void {
    this.vehicle = null;
  }

  step(dt: number, _act: Actuators): void {
    const v = this.vehicle;
    if (!v || (v.kind === 'stalled' && v.x >= SENSOR_GAP / 2)) return;
    v.x += v.direction * v.speed * FEET_PER_SECOND * dt;
    const tail = v.x - v.direction * v.axles[v.axles.length - 1];
    if (v.direction === 1 ? tail > ROAD.to : tail < ROAD.from) {
      this.vehicle = null;
      this.passed++;
    }
  }

  sense(key: string): boolean {
    const v = this.vehicle;
    if (!v) return false;
    const at = key === 's1' ? 0 : SENSOR_GAP;
    return v.axles.some((offset) => Math.abs(v.x - v.direction * offset - at) <= SENSOR_LENGTH / 2);
  }
}
