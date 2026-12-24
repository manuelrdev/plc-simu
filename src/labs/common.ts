import type { Bench } from './bench';
import type { Device, IoPoint } from './types';

/** The operator control box, wired the same way in nearly every lab. */
export const ESTOP: Device = { id: 'estop', kind: 'estop', label: 'E-STOP' };
export const GREEN: Device = { id: 'green', kind: 'button', label: 'GREEN PB', color: 'green' };
export const RED: Device = { id: 'red', kind: 'button', label: 'RED PB', color: 'red' };
export const selector = (left: string, center: string, right: string): Device => ({
  id: 'sel',
  kind: 'selector',
  label: 'SELECTOR',
  positions: [left, center, right],
});

export const ESTOP_IN: IoPoint = { address: 'I:0/0', symbol: 'E-STOP (NC)', key: 'estop' };
export const selectorIn = (left: string, right: string): IoPoint[] => [
  { address: 'I:0/1', symbol: `SEL ${left}`, key: 'sel.L' },
  { address: 'I:0/2', symbol: `SEL ${right}`, key: 'sel.R' },
];
export const GREEN_IN: IoPoint = { address: 'I:0/3', symbol: 'GREEN PB (NO)', key: 'green' };
export const RED_IN: IoPoint = { address: 'I:0/4', symbol: 'RED PB (NO)', key: 'red' };
export const EYES_IN: IoPoint[] = [
  { address: 'I:0/5', symbol: 'PE1 ENTRY', key: 'pe1' },
  { address: 'I:0/6', symbol: 'PE2 EXIT', key: 'pe2' },
];

export const MOTOR_OUT: IoPoint = { address: 'O:0/0', symbol: 'CONVEYOR MOTOR', key: 'motor' };
export const LIGHTS_OUT: IoPoint[] = [
  { address: 'O:0/1', symbol: 'GREEN LIGHT', key: 'greenLight', lamp: 'green' },
  { address: 'O:0/2', symbol: 'RED LIGHT', key: 'redLight', lamp: 'red' },
  { address: 'O:0/3', symbol: 'YELLOW LIGHT', key: 'yellowLight', lamp: 'yellow' },
];
export const SOLENOIDS_OUT: IoPoint[] = [
  { address: 'O:0/4', symbol: 'TOP SOLENOID', key: 'top' },
  { address: 'O:0/5', symbol: 'BOTTOM SOLENOID', key: 'bottom' },
];

/** With the E-stop pressed the actuator must drop, and releasing it must not restart anything. */
export function checkEStop(b: Bench, actuator: string, name: string): void {
  b.check(b.on(actuator), `${name} must be running before the E-stop can be tested.`);
  b.press('estop');
  b.check(!b.on(actuator), `${name} keeps running with the E-stop pressed. The E-stop is NC, so use XIC I:0/0: it is 1 when healthy.`);
  b.release('estop');
  b.run(0.5);
  b.check(!b.on(actuator), `${name} restarts by itself when the E-stop is released. It should wait for an operator.`);
}
