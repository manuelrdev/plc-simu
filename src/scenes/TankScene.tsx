import type { Tank } from '../sim/tank';
import { useStore } from '../store';
import { Button } from '../ui/controls';
import { AddressTag, SceneDefs } from './AddressTag';

const TANK = { x: 210, y: 40, w: 220, h: 240 };
const levelY = (percent: number) => TANK.y + TANK.h * (1 - percent / 100);

export function TankScene() {
  const sim = useStore((s) => s.sim)!;
  const tank = sim.process as Tank;
  const drain = tank.options.kind === 'drain';
  const pumps = [!!sim.actuators.pump1, !!sim.actuators.pump2].slice(0, drain ? 1 : 2);
  const flowing = (on: boolean) => on && !tank.pumpFailed;
  const surface = levelY(tank.level);
  const wave = tank.waves ? 7 : 1.5;
  const points = Array.from({ length: 23 }, (_, i) => `${TANK.x + i * 10},${surface + wave * Math.sin(i * 0.9 + tank.time * 9)}`).join(' ');
  const pipe = (on: boolean) => ({ stroke: on ? '#3f93d8' : 'var(--steel)', strokeWidth: 12, fill: 'none' });

  return (
    <>
      <svg viewBox="0 0 640 330" className="w-full rounded" style={{ background: 'var(--scene)' }} role="img" aria-label={`Tank level ${Math.round(tank.level)} percent`}>
        <SceneDefs />
        {drain ? (
          <>
            <path d="M20 30H260V52" {...pipe(tank.valve > 0)} />
            <Valve x={120} y={30} label="CONDENSATE IN" />
            <path d="M430 262H640" {...pipe(flowing(pumps[0]) && tank.level > 0)} />
            <Pump x={580} y={262} on={pumps[0]} failed={tank.pumpFailed} label="DRAIN PUMP" />
            <AddressTag point="pump1" name="" x={500} y={284} />
          </>
        ) : (
          <>
            {pumps.map((on, i) => (
              <g key={i}>
                <path d={i === 0 ? 'M0 80H250V96' : 'M0 200H176V22H282V52'} {...pipe(on)} />
                <Pump x={80} y={80 + i * 120} on={on} failed={false} label={`PUMP #${i + 1}`} />
                <AddressTag point={`pump${i + 1}`} name="" x={80} y={42 + i * 120} />
              </g>
            ))}
            <path d="M430 262H640" {...pipe(tank.valve > 0 && tank.level > 0)} />
            <Valve x={540} y={262} label="DRAIN" />
          </>
        )}
        <rect x={TANK.x} y={TANK.y} width={TANK.w} height={TANK.h} fill="var(--surface-2)" />
        <clipPath id="tank"><rect x={TANK.x} y={TANK.y} width={TANK.w} height={TANK.h} /></clipPath>
        <polygon points={`${points} ${TANK.x + TANK.w},${TANK.y + TANK.h} ${TANK.x},${TANK.y + TANK.h}`} fill="url(#water)" opacity={0.85} clipPath="url(#tank)" />
        <rect x={TANK.x + 12} y={TANK.y} width={16} height={TANK.h - 6} fill="#fff" opacity={0.14} />
        <path d={`M${TANK.x} ${TANK.y - 8}V${TANK.y + TANK.h}H${TANK.x + TANK.w}V${TANK.y - 8}`} fill="none" stroke="var(--steel)" strokeWidth={7} />
        <text x={TANK.x + TANK.w / 2} y={TANK.y + TANK.h - 14} textAnchor="middle" fontSize={20} fontWeight={700} fill="var(--ink)">{Math.round(tank.level)}%</text>
        {Object.entries(tank.options.floats).map(([key, level]) => {
          const wet = tank.wet(key);
          const bit = tank.sense(key);
          const y = levelY(level);
          return (
            <g key={key}>
              <line x1={TANK.x + TANK.w - 4} x2={TANK.x + TANK.w - 30} y1={y} y2={wet ? y - 6 : y + 14} stroke="#39434c" strokeWidth={3} />
              <ellipse cx={TANK.x + TANK.w - 38} cy={wet ? y - 8 : y + 18} rx={13} ry={8} fill={wet ? '#ffb52e' : '#e9edf0'} stroke="#39434c" strokeWidth={2} />
              <text x={TANK.x + TANK.w + 12} y={y + 4} fontSize={12} fontWeight={700} fill="var(--ink)">{key.toUpperCase()} <tspan fill={bit ? 'var(--live)' : 'var(--muted)'}>{bit ? 1 : 0}</tspan></text>
              <AddressTag point={key} name="" x={TANK.x + TANK.w + 112} y={y} />
            </g>
          );
        })}
        {tank.overflowed && (
          <text x={TANK.x + TANK.w / 2} y={26} textAnchor="middle" fontSize={16} fontWeight={800} fill="var(--danger)">OVERFLOW</text>
        )}
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs">
          {drain ? 'Condensate inflow' : 'Drain valve'}
          <input type="range" min={0} max={100} value={tank.valve * 100} onChange={(e) => { tank.valve = Number(e.target.value) / 100; }} />
          <span className="w-9 font-mono">{Math.round(tank.valve * 100)}%</span>
        </label>
        {drain ? (
          <Button active={tank.pumpFailed} aria-pressed={tank.pumpFailed} onClick={() => { tank.pumpFailed = !tank.pumpFailed; }}>
            {tank.pumpFailed ? 'Repair pump' : 'Simulate pump failure'}
          </Button>
        ) : (
          <Button active={tank.waves} aria-pressed={tank.waves} onClick={() => { tank.waves = !tank.waves; }}>Simulate waves</Button>
        )}
      </div>
    </>
  );
}

function Valve({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <>
      <path d={`M${x - 16} ${y - 13}L${x + 16} ${y + 13}V${y - 13}L${x - 16} ${y + 13}Z`} fill="#c8553d" />
      <text x={x} y={y + 30} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--ink)">{label}</text>
    </>
  );
}

export function Pump({ x, y, on, failed, label, size = 26 }: { x: number; y: number; on: boolean; failed: boolean; label: string; size?: number }) {
  const blade = size * 0.68;
  return (
    <>
      <circle cx={x} cy={y} r={size} fill={failed ? 'var(--danger)' : on ? 'var(--live)' : 'var(--steel)'} />
      <circle cx={x} cy={y} r={size * 0.78} fill="#20272d" />
      <g className={on && !failed ? 'spin' : undefined}>
        <circle cx={x} cy={y} r={blade} fill="transparent" />
        {[0, 60, 120].map((a) => <line key={a} x1={x - blade} x2={x + blade} y1={y} y2={y} stroke="#dfe6ea" strokeWidth={size / 6} transform={`rotate(${a} ${x} ${y})`} />)}
      </g>
      <text x={x} y={y + size + 16} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--ink)">{failed ? `${label} FAILED` : label}</text>
    </>
  );
}
