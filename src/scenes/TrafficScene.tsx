import { LANES, STOP, type Approach, type Car, type Intersection, type Lamp, type Lane } from '../sim/traffic';
import { useStore } from '../store';
import { Button } from '../ui/controls';
import { AddressTag } from './AddressTag';

const C = 280; // centre of the 560 px square view
const HALF = 70; // half the width of each road
const STOP_AT = HALF + 14; // stop line distance from the centre
const PX = (C - STOP_AT) / STOP; // pixels per unit of car progress
const LANE_OFFSET = { straight: 51, left: 18 };
const ROTATION: Record<Approach, number> = { S: 0, W: 90, N: 180, E: 270 };
const LAMP_FILL: Record<Lamp, string> = { R: '#ff4b3e', Y: '#ffc53a', G: '#2fdc70' };

/** Position and heading in the northbound frame. Other approaches are this, rotated about the centre. */
function pose(car: Car): { x: number; y: number; heading: number } {
  const travelled = car.p * PX;
  if (!car.lane.left) return { x: C + LANE_OFFSET.straight, y: 2 * C - travelled, heading: 0 };
  const x = C + LANE_OFFSET.left;
  const beyond = travelled - STOP * PX;
  if (beyond <= 0) return { x, y: 2 * C - travelled, heading: 0 };
  const radius = STOP_AT + LANE_OFFSET.left;
  const angle = Math.min(beyond / radius, Math.PI / 2);
  const straight = Math.max(0, beyond - (radius * Math.PI) / 2);
  return {
    x: x - radius * (1 - Math.cos(angle)) - straight,
    y: C + STOP_AT - radius * Math.sin(angle),
    heading: (-angle * 180) / Math.PI,
  };
}

export function TrafficScene() {
  const sim = useStore((s) => s.sim)!;
  const road = sim.process as Intersection;
  const notify = useStore((s) => s.notify);
  const spawn = (lane: Lane) => { if (!road.spawn(lane.id)) notify('That lane is full. Let some cars through first.', true); };

  return (
    <>
      <svg viewBox="0 0 560 560" className="mx-auto block max-h-[52vh] rounded" style={{ background: '#6d9a5b' }} role="group" aria-label="Intersection seen from above">
        <path d={`M${C} 0V560M0 ${C}H560`} stroke="#454c52" strokeWidth={HALF * 2} />
        {(Object.keys(ROTATION) as Approach[]).map((from) => (
          <g key={from} transform={`rotate(${ROTATION[from]} ${C} ${C})`}>
            <line x1={C} x2={C} y1={C + STOP_AT} y2={560} stroke="#ffd24a" strokeWidth={3} />
            <line x1={C + 35} x2={C + 35} y1={C + STOP_AT} y2={560} stroke="#fff" strokeWidth={2} strokeDasharray="14 10" />
            <line x1={C} x2={C + HALF} y1={C + STOP_AT} y2={C + STOP_AT} stroke="#fff" strokeWidth={5} />
            {LANES.filter((l) => l.from === from).map((l) => {
              const x = C + (l.left ? LANE_OFFSET.left : LANE_OFFSET.straight);
              const on = road.sense(l.id);
              const toggle = () => { if (!road.forced.delete(l.id)) road.forced.add(l.id); };
              return (
                <g key={l.id}>
                  <rect x={x - 12} y={C + STOP_AT + 8} width={24} height={36} rx={3} fill={on ? '#ffb52e66' : 'transparent'} stroke={on ? '#ffb52e' : '#aab5bd'} strokeWidth={2} strokeDasharray={road.forced.has(l.id) ? undefined : '4 3'}
                    role="button" tabIndex={0} aria-pressed={road.forced.has(l.id)} aria-label={`Loop ${l.label}`} style={{ cursor: 'pointer' }} onClick={toggle} onKeyDown={(e) => e.key === 'Enter' && toggle()}>
                    <title>{`Loop ${l.label}. Click to hold it on.`}</title>
                  </rect>
                  <AddressTag point={l.id} name="" x={x} y={C + STOP_AT + (from === 'E' || from === 'W' ? 74 : 58 + (l.left ? 0 : 20))} turn={-ROTATION[from]} />
                  <SignalHead x={C + HALF + (l.left ? 22 : 52)} y={C + STOP_AT + 4} arrow={l.left} lit={(lamp) => !!sim.actuators[l.phase + lamp]} />
                </g>
              );
            })}
          </g>
        ))}
        {road.cars.map((car) => {
          const { x, y, heading } = pose(car);
          return (
            <g key={car.id} pointerEvents="none" transform={`rotate(${ROTATION[car.lane.from]} ${C} ${C}) translate(${x} ${y}) rotate(${heading})`}>
              <rect x={-9} y={2} width={18} height={30} rx={5} fill={car.color} stroke="#0005" />
              <rect x={-7} y={9} width={14} height={7} rx={2} fill="#20303d" />
            </g>
          );
        })}
        <g fontSize={13} fontWeight={700} fill="#fff" textAnchor="middle">
          <text x={C - HALF - 48} y={20}>MAIN HWY</text>
          <text x={48} y={C - HALF - 12}>SIDE ROAD</text>
        </g>
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {LANES.map((l) => <Button key={l.id} onClick={() => spawn(l)}>+ {l.label}</Button>)}
        <Button active={road.autoTraffic} aria-pressed={road.autoTraffic} onClick={() => { road.autoTraffic = !road.autoTraffic; }}>Auto traffic</Button>
      </div>
      <div role="status" className={`mt-2 rounded border p-2 text-xs ${road.violations.length ? 'border-danger bg-danger-soft' : 'border-line'}`}>
        <div className="flex items-center justify-between font-bold">
          Safety monitor
          {road.violations.length > 0 ? <Button onClick={() => { road.violations = []; }}>Clear</Button> : <span className="text-live">No violations</span>}
        </div>
        <ul className="list-disc pl-4">{road.violations.map((v) => <li key={v}>{v}</li>)}</ul>
      </div>
    </>
  );
}

function SignalHead({ x, y, arrow, lit }: { x: number; y: number; arrow: boolean; lit: (lamp: Lamp) => boolean }) {
  return (
    <g>
      <rect x={x - 12} y={y} width={24} height={68} rx={5} fill="#161b1f" />
      {(['R', 'Y', 'G'] as const).map((lamp, i) => {
        const cy = y + 13 + i * 21;
        const on = lit(lamp);
        return (
          <g key={lamp}>
            <circle cx={x} cy={cy} r={8.5} fill={LAMP_FILL[lamp]} opacity={on ? 1 : 0.15} />
            {arrow && <path d={`M${x + 5} ${cy}H${x - 5}M${x - 1} ${cy - 4}L${x - 5} ${cy}L${x - 1} ${cy + 4}`} stroke={on ? '#161b1f' : '#66727b'} strokeWidth={2} fill="none" />}
          </g>
        );
      })}
    </g>
  );
}
