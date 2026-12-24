import type { Actuators, Process } from './process';

export interface Block {
  id: number;
  color: string;
  /** Block centre along the belt in cm. The belt runs from 0 to BELT.end. */
  x: number;
  /** Height above the belt while dropping in, or below it while falling off. */
  y: number;
  state: 'dropping' | 'belt' | 'falling';
  held: boolean;
}

export const BELT = { end: 100, speed: 15, block: 8, pe1: 14, pe2: 68, dropX: 5, entryX: 13 } as const;

const COLORS = ['#d9a066', '#5b8dd6', '#c8553d', '#6aa84f', '#e0b13a'];
/** Seconds a solenoid must be on before a block clears it. */
const TRAVEL = 0.25;
const DROP_HEIGHT = 22;

/** Belt with two photoeyes, and optionally a gravity magazine with a two-solenoid escapement. */
export class Conveyor implements Process {
  blocks: Block[] = [];
  /** Colours waiting in the magazine, next block first. */
  magazine: string[] = [];
  chamber: string | null = null;
  fallen = 0;
  /** Belt surface travel, for animation. */
  travel = 0;
  private nextId = 1;
  private topTime = 0;
  private bottomTime = 0;

  /** `magazineSize` is how many blocks the dispenser holds. Zero means there is no dispenser. */
  constructor(readonly magazineSize = 0) {
    this.refill();
  }

  refill(): void {
    while (this.magazine.length < this.magazineSize) this.magazine.push(COLORS[(this.magazine.length + 1) % COLORS.length]);
  }

  clear(): void {
    this.blocks = [];
    this.fallen = 0;
  }

  /** Set a block down on the belt. Returns false when something is already there. */
  place(x: number = BELT.entryX): boolean {
    if (!this.isClear(x)) return false;
    this.blocks.push(this.newBlock(COLORS[this.nextId % COLORS.length], x, 0, 'belt'));
    return true;
  }

  drag(id: number, x: number): void {
    const block = this.blocks.find((b) => b.id === id);
    if (block?.state !== 'belt') return;
    const target = Math.max(BELT.block / 2, Math.min(BELT.end - 1, x));
    if (this.isClear(target, id)) block.x = target;
  }

  step(dt: number, act: Actuators): void {
    if (this.magazineSize) this.dispense(dt, act);
    if (act.motor) this.travel += BELT.speed * dt;

    for (const b of this.blocks) {
      if (b.state === 'dropping') {
        b.y -= 90 * dt;
        if (b.y <= 0) {
          b.y = 0;
          b.state = 'belt';
        }
      } else if (b.state === 'falling') {
        b.y -= 80 * dt;
        b.x += 6 * dt;
      } else if (act.motor && !b.held) {
        b.x += BELT.speed * dt;
        if (b.x > BELT.end) {
          b.state = 'falling';
          this.fallen++;
        }
      }
    }
    this.blocks = this.blocks.filter((b) => b.y > -60);
  }

  sense(key: string): boolean {
    const eye = key === 'pe1' ? BELT.pe1 : BELT.pe2;
    return this.blocks.some((b) => b.state === 'belt' && Math.abs(b.x - eye) <= BELT.block / 2);
  }

  private dispense(dt: number, act: Actuators): void {
    this.bottomTime = act.bottom ? this.bottomTime + dt : 0;
    if (this.chamber && this.bottomTime >= TRAVEL && this.isClear(BELT.dropX)) {
      this.blocks.push(this.newBlock(this.chamber, BELT.dropX, DROP_HEIGHT, 'dropping'));
      this.chamber = null;
      this.bottomTime = 0;
    }
    this.topTime = act.top ? this.topTime + dt : 0;
    if (!this.chamber && this.topTime >= TRAVEL && this.magazine.length) {
      this.chamber = this.magazine.shift()!;
      this.topTime = 0;
    }
  }

  private isClear(x: number, ignore?: number): boolean {
    return !this.blocks.some((b) => b.id !== ignore && b.state !== 'falling' && Math.abs(b.x - x) < BELT.block);
  }

  private newBlock(color: string, x: number, y: number, state: Block['state']): Block {
    return { id: this.nextId++, color, x, y, state, held: false };
  }
}
