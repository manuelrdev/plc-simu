import { parseAddress } from '../engine/address';
import { OPS, type Instr } from '../engine/instructions';
import type { Plc } from '../engine/plc';
import { BOX_W, boxRows, hasFlags, ROW_H } from './layout';

export const wireStyle = (live: boolean) =>
  ({ stroke: live ? 'var(--live)' : 'var(--wire)', strokeWidth: live ? 3 : 1.5, strokeLinecap: 'square', shapeRendering: 'crispEdges' }) as const;

const COIL_TEXT: Partial<Record<Instr['op'], string>> = { OTL: 'L', OTU: 'U', RES: 'RES' };

/** One instruction, drawn at its place on a rung. */
export function InstructionView({ node, x, y, w, plc, symbol = '', selected = false, flagged = false }: {
  node: Instr;
  x: number;
  y: number;
  w: number;
  /** The processor when it is scanning, for live values. */
  plc: Plc | null;
  symbol?: string;
  selected?: boolean;
  flagged?: boolean;
}) {
  const flow = plc?.flow.get(node.id);
  const on = flow?.on ?? false;
  const info = OPS[node.op];
  const stroke = on ? 'var(--live)' : flagged ? 'var(--danger)' : 'var(--accent)';

  if (info.shape === 'box') {
    const params = info.params.map((p, i) => ({ label: p.label, text: node.args[i], ref: parseAddress(node.args[i]), type: p.type }));
    const target = parseAddress(node.args[0]);
    const rows = params.map(({ label, text, ref, type }) => {
      if (!text) return { label, value: '?' };
      if (!plc || !ref) return { label, value: text };
      // Live values: the working preset, and the number behind each word address.
      if (type === 'preset' && target?.kind === 'struct') return { label, value: String(plc.mem[target.file][target.index].pre) };
      if (ref.kind === 'word' || ref.kind === 'member') return { label, value: `${text} = ${plc.mem.readWord(ref)}` };
      return { label, value: text };
    });
    const struct = target?.kind === 'struct' ? target : null;
    if (hasFlags(node)) rows.push({ label: 'Accum', value: plc && struct ? String(plc.mem[struct.file][struct.index].acc) : '0' });
    const flags = !hasFlags(node) ? [] : node.op === 'CTU' ? ['CU', 'DN'] : node.op === 'CTD' ? ['CD', 'DN'] : ['EN', 'DN'];
    const height = 34 + boxRows(node) * ROW_H;
    return (
      <>
        <text x={x + 4} y={y - 18} fontSize={10} fill="var(--muted)">{symbol.slice(0, 28)}</text>
        <rect x={x} y={y - 14} width={BOX_W} height={height} fill={on ? 'var(--live-soft)' : 'var(--surface-2)'} stroke={stroke} strokeWidth={selected ? 2.5 : 1.5} />
        {selected && <rect x={x - 4} y={y - 18} width={w + 8} height={height + 8} rx={4} fill="none" stroke="var(--accent)" strokeDasharray="4 3" />}
        <text x={x + 6} y={y + 1} fontSize={12} fontWeight={700} fill="var(--ink)">{node.op}</text>
        <text x={x + BOX_W - 6} y={y + 1} fontSize={10} textAnchor="end" fill="var(--muted)">{info.name}</text>
        {rows.map((row, i) => (
          <g key={row.label} fontSize={11}>
            <text x={x + 6} y={y + 18 + i * ROW_H} fill="var(--muted)">{row.label}</text>
            <text x={x + BOX_W - 6} y={y + 18 + i * ROW_H} textAnchor="end" className="font-mono" fill={row.value === '?' ? 'var(--danger)' : 'var(--ink)'}>{row.value}</text>
          </g>
        ))}
        {flags.map((flag, i) => {
          const bit = parseAddress(`${node.args[0]}/${flag}`);
          const lit = !!(plc && bit && plc.mem.readBit(bit));
          return (
            <g key={flag}>
              <line x1={x + BOX_W} x2={x + (i === 0 ? w : w - 8)} y1={y + i * 26} y2={y + i * 26} stroke={lit ? 'var(--live)' : 'var(--wire)'} strokeWidth={1.5} />
              <rect x={x + BOX_W + 6} y={y - 9 + i * 26} width={26} height={18} rx={9} fill={lit ? 'var(--live)' : 'var(--surface-2)'} stroke={lit ? 'var(--live)' : 'var(--accent)'} />
              <text x={x + BOX_W + 19} y={y + 4 + i * 26} fontSize={10} fontWeight={700} textAnchor="middle" fill={lit ? 'var(--surface-2)' : 'var(--ink)'}>{flag}</text>
            </g>
          );
        })}
      </>
    );
  }

  const cx = x + w / 2;
  const coil = info.shape === 'coil';
  const center = node.op === 'ONS' ? 'ONS' : COIL_TEXT[node.op];
  const half = center && center.length > 1 ? 18 : coil ? 11 : 8;
  const words = splitLabel(symbol);
  return (
    <>
      <rect x={x} y={y - 44} width={w} height={60} rx={4} fill={selected ? 'var(--accent-soft)' : 'transparent'} stroke={selected ? 'var(--accent)' : 'none'} strokeDasharray="4 3" />
      <rect x={cx - half - 2} y={y - 12} width={half * 2 + 4} height={24} fill={on ? 'var(--live-soft)' : 'none'} />
      {words.map((line, i) => (
        <text key={i} x={cx} y={y - 18 - 11 * (words.length - i)} fontSize={10} textAnchor="middle" fill="var(--muted)">{line}</text>
      ))}
      <text x={cx} y={y - 16} fontSize={12} textAnchor="middle" className="font-mono" fill={node.args[0] ? 'var(--ink)' : 'var(--danger)'}>{node.args[0] || '?'}</text>
      {([[x, cx - half, flow?.in], [cx + half, x + w, flow?.out]] as const).map(([x1, x2, live]) => (
        <line key={x1} x1={x1} x2={x2} y1={y} y2={y} {...wireStyle(!!live)} />
      ))}
      <g stroke={stroke} strokeWidth={2} fill="none">
        {coil ? (
          <path d={`M${cx - half + 4} ${y - 11}q-8 11 0 22M${cx + half - 4} ${y - 11}q8 11 0 22`} />
        ) : (
          <path d={`M${cx - half} ${y - 11}v22M${cx + half} ${y - 11}v22`} />
        )}
        {node.op === 'XIO' && <path d={`M${cx - half - 2} ${y + 10}L${cx + half + 2} ${y - 10}`} />}
      </g>
      {center && <text x={cx} y={y + 4} fontSize={11} fontWeight={700} textAnchor="middle" fill="var(--ink)">{center}</text>}
    </>
  );
}

/** Fit a symbol on at most two short lines above a contact. */
function splitLabel(text: string): string[] {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = lines[lines.length - 1];
    if (!line) lines[lines.length - 1] = word;
    else if (line.length + word.length < 15) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  return lines.filter(Boolean).slice(0, 2).map((l) => l.slice(0, 16));
}
