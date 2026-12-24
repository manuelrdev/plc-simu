/** What a lab machine sees from the PLC: named actuators that are on or off. */
export type Actuators = Readonly<Record<string, boolean>>;

/** A simulated machine. Physics advance in fixed steps so auto-tests are repeatable. */
export interface Process {
  step(dt: number, act: Actuators, plcRunning: boolean): void;
  /** State of a named sensor. */
  sense(key: string): boolean;
}
