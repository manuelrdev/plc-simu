import { useState } from 'react';
import { parseAddress } from '../engine/address';
import { ROAD, SENSOR_GAP, type Highway, type Vehicle, type VehicleKind } from '../sim/highway';
import { useStore } from '../store';
import { Button } from '../ui/controls';
import { AddressTag } from './AddressTag';

const PX = 640 / (ROAD.to - ROAD.from);
const at = (feet: number) => (feet - ROAD.from) * PX;
const LANE_Y = 148;
const SPAWN: [VehicleKind, string][] = [['car', 'Normal car'], ['wrong-way', 'Wrong-way car'], ['truck', '3-axle truck'], ['stalled', 'Stalled car']];
const READOUTS: [string, string][] = [['N7:0', 'Car count'], ['N7:1', 'Last speed'], ['N7:2', 'Average speed']];

export function HighwayScene() {
  const sim = useStore((s) => s.sim)!;
  const road = sim.process as Highway;
  const [mph, setMph] = useState(55);
  return (
    <>
      <svg viewBox="0 0 640 230" className="w-full rounded" style={{ background: '#6d9a5b' }} role="img" aria-label="Highway speed trap">
        <rect y={62} width={640} height={120} fill="#454c52" />
        <path d="M0 68H640M0 176H640" stroke="#fff" strokeWidth={3} />
        <path d="M0 122H640" stroke="#ffd24a" strokeWidth={3} strokeDasharray="22 16" />
        {([['SENSOR 1', 0, 's1'], ['SENSOR 2', SENSOR_GAP, 's2']] as const).map(([label, feet, key]) => {
          const on = road.sense(key);
          return (
            <g key={key}>
              <rect x={at(feet) - 4} y={126} width={8} height={48} fill={on ? '#ffb52e' : '#16191c'} />
              <text x={at(feet)} y={200} textAnchor="middle" fontSize={12} fontWeight={700} fill={on ? '#ffe29a' : '#fff'} stroke="#2f4526" strokeWidth={3} paintOrder="stroke">{label}</text>
              <AddressTag point={key} name={key.toUpperCase()} x={at(feet)} y={94} />
            </g>
          );
        })}
        <path d={`M${at(0)} 214H${at(SENSOR_GAP)}M${at(0)} 208v12M${at(SENSOR_GAP)} 208v12`} stroke="#fff" strokeWidth={2} />
        <text x={at(SENSOR_GAP / 2)} y={208} textAnchor="middle" fontSize={12} fontWeight={700} fill="#fff">{SENSOR_GAP} ft</text>
        {road.vehicle && <VehicleShape vehicle={road.vehicle} />}
        <g>
          <rect x={150} y={8} width={340} height={44} rx={5} fill="#161b1f" />
          {READOUTS.map(([address, label], i) => (
            <g key={address} transform={`translate(${206 + i * 114} 0)`} textAnchor="middle">
              <text y={31} fontSize={20} fontWeight={700} className="font-mono" fill="#ffc53a">{sim.plc.mem.readWord(parseAddress(address)!)}</text>
              <text y={46} fontSize={10} fill="#c3ccd3">{label} {address}</text>
            </g>
          ))}
        </g>
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {SPAWN.map(([kind, label]) => <Button key={kind} disabled={!!road.vehicle} onClick={() => road.spawn(kind, mph)}>{label}</Button>)}
        <Button disabled={!road.vehicle} onClick={() => road.tow()}>Tow away</Button>
        <label className="flex items-center gap-2 text-xs">
          Speed
          <input type="range" min={20} max={80} step={5} value={mph} onChange={(e) => setMph(Number(e.target.value))} />
          <span className="w-12 font-mono">{mph} mph</span>
        </label>
      </div>
    </>
  );
}

function VehicleShape({ vehicle }: { vehicle: Vehicle }) {
  const last = vehicle.axles[vehicle.axles.length - 1];
  const length = (last + 7) * PX;
  const truck = vehicle.kind === 'truck';
  // Drawn facing right with the front axle at x = 0.
  return (
    <g transform={`translate(${at(vehicle.x)} ${LANE_Y}) scale(${vehicle.direction} 1)`}>
      {vehicle.axles.map((a) => <path key={a} d={`M${-a * PX - 4} -17h8M${-a * PX - 4} 17h8`} stroke="#111" strokeWidth={6} />)}
      <rect x={-length + 3.5 * PX} y={-15} width={length} height={30} rx={truck ? 3 : 9} fill={truck ? '#e8ecef' : vehicle.kind === 'wrong-way' ? '#c8342b' : vehicle.kind === 'stalled' ? '#8b97a1' : '#3d7dd8'} stroke="#0004" />
      <rect x={truck ? -4 * PX : -5 * PX} y={-12} width={truck ? 7 * PX : 3 * PX} height={24} rx={3} fill="#20303d" opacity={0.75} />
      {vehicle.kind === 'stalled' && vehicle.x >= SENSOR_GAP / 2 && <text x={-5 * PX} y={-22} textAnchor="middle" fontSize={13} fontWeight={800} fill="#ffd24a">STALLED</text>}
    </g>
  );
}
