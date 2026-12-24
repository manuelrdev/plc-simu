import { useStore } from '../store';

const PITCH = 74;

/** A bare terminal strip: which inputs have 24 V, and which outputs the program switches on. */
export function TrainerScene() {
  const sim = useStore((s) => s.sim)!;
  const rows = [
    { title: 'INPUT TERMINALS', points: sim.lab.inputs, on: (key: string) => sim.sense(key) },
    { title: 'OUTPUT TERMINALS', points: sim.lab.outputs, on: (key: string) => !!sim.actuators[key] },
  ];
  return (
    <svg viewBox="0 0 640 260" className="w-full rounded" style={{ background: 'var(--scene)' }} role="img" aria-label="Input and output terminals">
      {rows.map(({ title, points, on }, row) => {
        const y = 14 + row * 122;
        const left = 320 - (points.length * PITCH) / 2;
        return (
          <g key={title}>
            <rect x={14} y={y} width={612} height={110} rx={8} fill="var(--surface-1)" stroke="var(--line)" strokeWidth={2} />
            <text x={320} y={y + 18} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--muted)">{title}</text>
            {points.map((p, i) => {
              const x = left + PITCH * (i + 0.5);
              const live = on(p.key);
              return (
                <g key={p.address} textAnchor="middle">
                  <title>{`${p.address} — ${p.symbol}`}</title>
                  {live && <circle cx={x} cy={y + 46} r={19} fill="#ffb52e" opacity={0.35} />}
                  <circle cx={x} cy={y + 46} r={14} fill="#d9b64a" stroke="#5c4710" strokeWidth={1.5} />
                  <circle cx={x} cy={y + 46} r={7} fill={live ? '#ffb52e' : '#1a222c'} stroke="#5c4710" />
                  <text x={x} y={y + 80} fontSize={12} fontWeight={700} className="font-mono" fill="var(--ink)">{p.address}</text>
                  <text x={x} y={y + 96} fontSize={9.5} fill="var(--muted)">{p.symbol.replace(/ \(.*/, '')}</text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
