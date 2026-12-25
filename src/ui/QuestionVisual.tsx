import { useMemo } from 'react';
import { ladder } from '../engine/mnemonic';
import type { Contact, Visual } from '../exams/types';
import { LadderPreview } from '../ladder/LadderPreview';
import { Waveform } from './Waveform';

export function QuestionVisual({ visual }: { visual: Visual }) {
  return (
    <figure className="my-4 rounded-lg border border-line bg-surface-2 p-3">
      {visual.kind === 'ladder' && <Ladder {...visual} />}
      {visual.kind === 'waveform' && <Waveform traces={visual.traces} note={visual.note} />}
      {visual.kind === 'relay' && <RelayDiagram lines={visual.lines} />}
      {visual.kind === 'io-table' && <IoTable head={visual.head} rows={visual.rows} />}
    </figure>
  );
}

function Ladder({ program, symbols }: { program: string; symbols?: Record<string, string> }) {
  const rungs = useMemo(() => ladder(program), [program]);
  return <LadderPreview rungs={rungs} symbols={symbols} />;
}

const IoTable = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <table className="w-full text-sm">
    <thead><tr className="text-left text-xs text-muted">{head.map((h) => <th key={h} className="py-1 pr-4 font-medium">{h}</th>)}</tr></thead>
    <tbody>{rows.map((row) => <tr key={row[0]} className="border-t border-line">{row.map((cell, i) => <td key={i} className={`py-1.5 pr-4 ${i === 0 ? 'font-semibold' : ''}`}>{cell}</td>)}</tr>)}</tbody>
  </table>
);

const WIRE = { stroke: 'var(--wire)', strokeWidth: 2, fill: 'none' } as const;
const CELL = 120;
const LOAD = 130;
const RAIL = 24;
const LANE = 52;

function ContactSymbol({ contact, x, y }: { contact: Contact; x: number; y: number }) {
  const [type, name] = [contact.slice(0, 2), contact.slice(3)];
  const [a, b] = [x + CELL / 2 - 14, x + CELL / 2 + 14];
  return (
    <g>
      <path d={`M${x} ${y}H${a}M${b} ${y}H${x + CELL}`} {...WIRE} />
      <circle cx={a} cy={y} r={3} fill="var(--ink)" /><circle cx={b} cy={y} r={3} fill="var(--ink)" />
      <path d={type === 'no' ? `M${a} ${y}L${b - 2} ${y - 13}` : `M${a} ${y}L${b} ${y - 3}`} stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" />
      <text x={x + CELL / 2} y={y - 18} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--ink)">{name}</text>
      <text x={x + CELL / 2} y={y + 16} textAnchor="middle" fontSize={11} fill="var(--muted)">{type.toUpperCase()}</text>
    </g>
  );
}

/** Contacts in one line per load, between +24 V and 0 V. */
function RelayDiagram({ lines }: Omit<Extract<Visual, { kind: 'relay' }>, 'kind'>) {
  const columns = Math.max(...lines.map((l) => l.path.length));
  const width = RAIL * 2 + columns * CELL + LOAD;
  const lanes = lines.map((l) => Math.max(...l.path.map((p) => (Array.isArray(p) ? p.length : 1))));
  const tops = lanes.map((_, i) => 52 + lanes.slice(0, i).reduce((sum, n) => sum + n * LANE + 4, 0));
  const bottom = tops[tops.length - 1] + (lanes[lanes.length - 1] - 1) * LANE + 28;
  const right = width - RAIL;
  const labels = lines.map((l) => `${l.path.map((p) => (Array.isArray(p) ? `(${p.join(' or ')})` : p)).join(' then ')} feeds ${l.load}`);
  return (
    <svg viewBox={`0 0 ${width} ${bottom}`} style={{ maxWidth: width }} className="w-full" role="img" aria-label={`Relay diagram. ${labels.join('. ')}`}>
      <text x={RAIL} y={12} textAnchor="middle" fontSize={11} fill="var(--muted)">+24 V</text>
      <text x={right} y={12} textAnchor="middle" fontSize={11} fill="var(--muted)">0 V</text>
      <path d={`M${RAIL} 18V${bottom}M${right} 18V${bottom}`} stroke="var(--ink)" strokeWidth={3} />
      {lines.map((line, i) => {
        const y = tops[i];
        const end = RAIL + line.path.length * CELL;
        return (
          <g key={line.load + i}>
            {line.path.map((part, column) => {
              const x = RAIL + column * CELL;
              const contacts = Array.isArray(part) ? part : [part];
              return (
                <g key={column}>
                  {contacts.map((c, lane) => <ContactSymbol key={c} contact={c} x={x} y={y + lane * LANE} />)}
                  {contacts.length > 1 && <path d={`M${x} ${y}v${(contacts.length - 1) * LANE}M${x + CELL} ${y}v${(contacts.length - 1) * LANE}`} {...WIRE} />}
                </g>
              );
            })}
            <path d={`M${end} ${y}H${right - LOAD / 2 - 14}M${right - LOAD / 2 + 14} ${y}H${right}`} {...WIRE} />
            <circle cx={right - LOAD / 2} cy={y} r={14} fill="var(--surface-1)" stroke="var(--ink)" strokeWidth={2} />
            {!/coil|starter/i.test(line.load) && <path d={`M${right - LOAD / 2 - 10} ${y - 10}l20 20m0 -20l-20 20`} stroke="var(--ink)" strokeWidth={1.5} />}
            <text x={right - LOAD / 2} y={y - 20} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--ink)">{line.load}</text>
          </g>
        );
      })}
    </svg>
  );
}
