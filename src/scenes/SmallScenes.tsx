import { parseAddress } from '../engine/address';
import { timersUsed } from '../labs/timer-labs';
import type { PumpStation } from '../sim/pumps';
import { useStore } from '../store';
import { AddressTag } from './AddressTag';
import { Pump } from './TankScene';

const FRAME = { className: 'w-full rounded', style: { background: 'var(--scene)' }, role: 'img' } as const;

export function GameShowScene() {
  const { actuators } = useStore((s) => s.sim)!;
  const winner = actuators.lampA && actuators.lampB ? 'BOTH?' : actuators.lampA ? 'A WINS' : actuators.lampB ? 'B WINS' : 'READY';
  return (
    <svg viewBox="0 0 640 250" {...FRAME} aria-label={`Game show podiums, ${winner}`}>
      <rect x={210} y={18} width={220} height={52} rx={6} fill="#20272d" />
      <text x={320} y={54} textAnchor="middle" fontSize={28} fontWeight={800} fill="#ffc53a">{winner}</text>
      {([['A', 160, actuators.lampA, '#4a90e8'], ['B', 480, actuators.lampB, '#ff5a4d']] as const).map(([name, x, on, color]) => (
        <g key={name}>
          <path d={`M${x - 80} 130H${x + 80}L${x + 62} 250H${x - 62}Z`} fill="#39434c" />
          <rect x={x - 88} y={118} width={176} height={14} rx={4} fill="var(--steel)" />
          {on && <circle cx={x} cy={92} r={40} fill={color} opacity={0.35} />}
          <path d={`M${x - 24} 118V96a24 24 0 0 1 48 0v22Z`} fill={color} opacity={on ? 1 : 0.28} />
          <text x={x} y={212} textAnchor="middle" fontSize={56} fontWeight={800} fill={on ? color : '#8b97a1'}>{name}</text>
          <AddressTag point={`lamp${name}`} name="LAMP" x={x} y={236} />
        </g>
      ))}
    </svg>
  );
}

export function PumpScene() {
  const sim = useStore((s) => s.sim)!;
  const { runtime } = sim.process as PumpStation;
  return (
    <svg viewBox="0 0 640 240" {...FRAME} aria-label="Two pumps">
      {[sim.actuators.pump1, sim.actuators.pump2].map((on, i) => {
        const x = 180 + i * 280;
        return (
          <g key={i}>
            <path d={`M${x} 90V24H${x + 110}`} stroke={on ? '#3f93d8' : 'var(--steel)'} strokeWidth={14} fill="none" />
            <Pump x={x} y={110} on={!!on} failed={false} label={`PUMP #${i + 1}`} size={52} />
            <text x={x} y={202} textAnchor="middle" fontSize={14} className="font-mono" fill="var(--muted)">{runtime[i].toFixed(1)} s run</text>
            <AddressTag point={`pump${i + 1}`} name="" x={x} y={222} />
          </g>
        );
      })}
    </svg>
  );
}

const SEGMENTS: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
};
const SEGMENT_PATHS: Record<string, string> = {
  a: 'M6 2H34', b: 'M37 5V35', c: 'M37 41V71', d: 'M6 74H34', e: 'M3 41V71', f: 'M3 5V35', g: 'M6 38H34',
};

function Digits({ value, x }: { value: number; x: number }) {
  return [...String(Math.abs(value) % 100).padStart(2, '0')].map((digit, i) => (
    <g key={i} transform={`translate(${x + i * 54} 74)`} strokeWidth={6} strokeLinecap="round">
      {Object.entries(SEGMENT_PATHS).map(([segment, path]) => (
        <path key={segment} d={path} stroke="#ff4b3e" opacity={SEGMENTS[digit].includes(segment) ? 1 : 0.1} />
      ))}
    </g>
  ));
}

export function StopwatchScene() {
  const { plc } = useStore((s) => s.sim)!;
  const units = [['HOURS', 3], ['MINUTES', 2], ['SECONDS', 1]] as const;
  return (
    <svg viewBox="0 0 640 220" {...FRAME} aria-label={units.map(([name, n]) => `${plc.mem.C5[n].acc} ${name}`).join(' ')}>
      <rect x={70} y={36} width={500} height={150} rx={10} fill="#0f151d" stroke="var(--steel)" strokeWidth={4} />
      {units.map(([name, n], i) => {
        const x = 100 + i * 160;
        return (
          <g key={name}>
            <Digits value={plc.mem.readWord(parseAddress(`C5:${n}.ACC`)!)} x={x} />
            <text x={x + 47} y={176} textAnchor="middle" fontSize={12} fill="#8b97a1">{name} C5:{n}</text>
            {i > 0 && <path d={`M${x - 32} 98v1M${x - 32} 126v1`} stroke="#ff4b3e" strokeWidth={9} strokeLinecap="round" />}
          </g>
        );
      })}
      <text x={320} y={208} textAnchor="middle" fontSize={13} fontWeight={700} className="font-mono" fill="var(--ink)">PRESSES C5:0 = {plc.mem.C5[0].acc}</text>
    </svg>
  );
}

export function StrobeScene() {
  const { actuators } = useStore((s) => s.sim)!;
  const used = timersUsed(useStore((s) => s.work.rungs));
  return (
    <svg viewBox="0 0 640 240" {...FRAME} aria-label={`Strobes. ${used} of 2 timers used.`}>
      {([['STROBE A', 200, actuators.strobeA], ['STROBE B', 440, actuators.strobeB]] as const).map(([name, x, on]) => (
        <g key={name}>
          {on && <circle cx={x} cy={92} r={84} fill="#fff27a" opacity={0.45} />}
          <path d={`M${x - 42} 140V92a42 42 0 0 1 84 0v48Z`} fill={on ? '#fff9c9' : '#b9a94a'} stroke="#39434c" strokeWidth={3} opacity={on ? 1 : 0.5} />
          <rect x={x - 54} y={140} width={108} height={20} rx={3} fill="#39434c" />
          <text x={x} y={182} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--ink)">{name}</text>
          <AddressTag point={`strobe${name.at(-1)}`} name="" x={x} y={200} />
        </g>
      ))}
      <text x={320} y={226} textAnchor="middle" fontSize={14} fontWeight={700} fill={used > 2 ? 'var(--danger)' : 'var(--muted)'}>
        Timers used: {used} of 2
      </text>
    </svg>
  );
}
