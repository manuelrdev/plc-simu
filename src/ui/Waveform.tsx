import type { Visual } from '../exams/types';

const LEFT = 84;
const WIDTH = 420;
const ROW = 44;

const CYCLES = 3;
const sine = (base: number): string =>
  Array.from({ length: 121 }, (_, i) => `${LEFT + (i / 120) * WIDTH},${base - Math.sin((i / 120) * CYCLES * 2 * Math.PI) * 15}`).join(' ');

/** Step line for a string of 0 and 1. */
function steps(levels: string, base: number): string {
  const y = (level: string) => (level === '1' ? base - 24 : base);
  const width = WIDTH / levels.length;
  return [...levels].map((level, i) => `${LEFT + i * width},${y(level)} ${LEFT + (i + 1) * width},${y(level)}`).join(' ');
}

/** Signals over the same time axis. */
export function Waveform({ traces, note }: Omit<Extract<Visual, { kind: 'waveform' }>, 'kind'>) {
  const height = traces.length * ROW + 8;
  return (
    <div>
      <svg viewBox={`0 0 ${LEFT + WIDTH + 8} ${height}`} className="w-full max-w-2xl" role="img" aria-label={`Traces over time: ${traces.map((t) => `${t.name} ${t.shape}`).join('; ')}`}>
        {traces.map(({ name, shape }, i) => {
          const low = (i + 1) * ROW - 6;
          const zero = low - 14;
          const analog = shape === 'sine' || shape === 'dc';
          return (
            <g key={name}>
              <text x={4} y={zero + 4} fontSize={13} fontWeight={600} fill="var(--ink)">{name}</text>
              <path d={`M${LEFT} ${analog ? zero : low}h${WIDTH}`} stroke="var(--line)" strokeWidth={1.5} strokeDasharray={analog ? '5 4' : undefined} />
              <polyline fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round"
                points={shape === 'sine' ? sine(zero) : shape === 'dc' ? `${LEFT},${zero - 13} ${LEFT + WIDTH},${zero - 13}` : steps(shape, low)} />
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-xs text-muted">{note ?? 'Time runs from left to right.'}</p>
    </div>
  );
}
