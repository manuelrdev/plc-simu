import { useStore } from '../store';

/**
 * Callout with the PLC address of a sensor or actuator, such as "I:0/5 PE1".
 * It lights up with the signal, and can be turned off in Settings.
 */
export function AddressTag({ point, name, x, y, turn = 0 }: {
  /** Wiring key of the sensor or actuator. */
  point: string;
  name: string;
  /** Centre of the tag. */
  x: number;
  y: number;
  /** Degrees, to keep the text upright inside a rotated drawing. */
  turn?: number;
}) {
  const show = useStore((s) => s.settings.badges);
  const sim = useStore((s) => s.sim)!;
  const input = sim.lab.inputs.find((p) => p.key === point);
  const io = input ?? sim.lab.outputs.find((p) => p.key === point);
  if (!show || !io) {
    return name ? <text x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--ink)">{name}</text> : null;
  }
  const on = input ? sim.sense(point) : !!sim.actuators[point];
  const text = name ? `${io.address} ${name}` : io.address;
  const width = text.length * 6.7 + 12;
  return (
    <g transform={turn ? `rotate(${turn} ${x} ${y})` : undefined} pointerEvents="none">
      <title>{`${io.address} — ${io.symbol}`}</title>
      <rect x={x - width / 2} y={y - 9} width={width} height={18} rx={5} fill={on ? '#ffb52e' : '#0f1a2a'} stroke={on ? '#7a4d00' : '#8fa0b3'} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} className="font-mono" fill={on ? '#241700' : '#e5ecf6'}>{text}</text>
    </g>
  );
}

/** Gradients that the scenes share. */
export const SceneDefs = () => (
  <defs>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#58b1f0" /><stop offset="1" stopColor="#1f66ae" /></linearGradient>
  </defs>
);
