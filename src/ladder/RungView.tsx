import { useMemo } from 'react';
import { parseAddress } from '../engine/address';
import { OPS, type Instr, type Rung } from '../engine/instructions';
import type { Plc } from '../engine/plc';
import { symbolFor, useStore } from '../store';
import { startDrag } from './drag';
import { range, sameSlot } from './edit';
import { BOX_W, boxRows, hasFlags, layoutRung, ROW_H, type PowerSource } from './layout';

interface Props {
  rung: Rung;
  index: number;
  width: number;
  /** The processor when it is scanning, for live highlighting. */
  plc: Plc | null;
  flagged: ReadonlySet<string>;
}

export function RungView({ rung, index, width, plc, flagged }: Props) {
  const layout = useMemo(() => layoutRung(rung, width), [rung, width]);
  const selection = useStore((s) => s.selection);
  const dragging = useStore((s) => s.drag !== null);
  const select = useStore((s) => s.select);
  const change = useStore((s) => s.change);
  const editing = useStore((s) => s.mode === 'PROG');

  const powered = (source: PowerSource): boolean => {
    if (!plc) return false;
    return source === 'rail' ? true : (plc.flow.get(source.id)?.[source.side] ?? false);
  };
  const isSelected = (id: string) => selection?.type === 'nodes' && selection.ids.includes(id);
  const rungSelected = selection?.type === 'rung' && selection.id === rung.id;
  const pick = (id: string, extend: boolean) => {
    const ids = extend && selection?.type === 'nodes' ? range(useStore.getState().work.rungs, selection.ids[0], id) : null;
    select({ type: 'nodes', ids: ids ?? [id] });
  };

  return (
    <div className="flex w-max min-w-full" data-rung={index}>
      <button
        type="button"
        aria-label={`Select rung ${index}`}
        onClick={() => select({ type: 'rung', id: rung.id })}
        className={`w-12 shrink-0 border-r-4 pt-1.5 pr-1.5 text-right font-mono text-xs ${
          rungSelected ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-accent-soft'
        } ${plc ? 'border-live' : 'border-accent'}`}
      >
        {String(index).padStart(4, '0')}
      </button>
      <div className={`min-w-0 flex-1 ${rungSelected ? 'bg-accent-soft/50' : ''}`}>
        <input
          key={rung.comment}
          defaultValue={rung.comment}
          readOnly={!editing}
          onBlur={(e) => {
            const comment = e.target.value;
            if (comment === rung.comment) return;
            change({ rungs: useStore.getState().work.rungs.map((r) => (r.id === rung.id ? { ...r, comment } : r)) });
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onFocus={() => editing && select({ type: 'rung', id: rung.id })}
          aria-label={`Comment for rung ${index}`}
          placeholder="Rung comment"
          className="w-full bg-transparent px-3 pt-1.5 text-xs text-muted placeholder:text-muted/50 focus:text-ink"
        />
        <svg width={layout.width} height={layout.height} className="block" onPointerDown={() => editing && select({ type: 'rung', id: rung.id })}>
          {layout.wires.map((w, i) => (
            <line key={i} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} {...wireStyle(powered(w.power))} />
          ))}
          {layout.branches.map((b) => (
            <g key={b.id} onPointerDown={(e) => { e.stopPropagation(); if (editing) pick(b.id, e.shiftKey); }}>
              {isSelected(b.id) && <rect x={b.x - 4} y={b.y - 8} width={b.w + 8} height={b.h + 16} rx={4} fill="var(--accent-soft)" stroke="var(--accent)" strokeDasharray="4 3" pointerEvents="none" />}
              {[b.x, b.x + b.w].map((x) => (
                <rect key={x} x={x - 6} y={b.y} width={12} height={b.h} fill="transparent" style={{ cursor: 'pointer' }}>
                  <title>Select this branch</title>
                </rect>
              ))}
            </g>
          ))}
          {layout.items.map(({ node, x, y, w }) => (
            <g
              key={node.id}
              data-node={node.op}
              tabIndex={0}
              role="button"
              aria-label={`${node.op} ${node.args.join(' ')}`}
              className="outline-none"
              onFocus={(e) => { if (editing && e.target.matches(':focus-visible')) pick(node.id, false); }}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (!editing) return;
                const extend = e.shiftKey;
                startDrag(e, { nodeId: node.id, op: node.op }, () => pick(node.id, extend));
              }}
            >
              <title>{`${node.op}: ${OPS[node.op].name}. ${OPS[node.op].help}`}</title>
              <InstructionView node={node} x={x} y={y} w={w} plc={plc} selected={isSelected(node.id)} flagged={flagged.has(node.id)} />
            </g>
          ))}
          {editing &&
            layout.slots.map(({ slot, x, y }) => {
              const active = selection?.type === 'slot' && sameSlot(selection.slot, slot);
              const reach = dragging ? 22 : 9;
              return (
                <g key={`${slot.branchId}/${slot.path}/${slot.index}`} data-slot={JSON.stringify(slot)} className="group" style={{ cursor: 'pointer' }}
                  onPointerDown={(e) => { e.stopPropagation(); select({ type: 'slot', slot }); }}>
                  <rect x={x - reach} y={y - reach} width={reach * 2} height={reach * 2} fill="transparent">
                    <title>Insert here</title>
                  </rect>
                  <circle cx={x} cy={y} r={active || dragging ? 6 : 4} strokeWidth={1.5} stroke="var(--accent)" fill={active ? 'var(--accent)' : 'var(--sheet)'}
                    className={active || dragging ? 'group-hover:fill-accent' : 'opacity-0 group-hover:opacity-100'} pointerEvents="none" />
                </g>
              );
            })}
        </svg>
      </div>
      <div className={`w-1 shrink-0 ${plc ? 'bg-live' : 'bg-accent'}`} />
    </div>
  );
}

const wireStyle = (live: boolean) =>
  ({ stroke: live ? 'var(--live)' : 'var(--wire)', strokeWidth: live ? 3 : 1.5, strokeLinecap: 'square', shapeRendering: 'crispEdges' }) as const;

const COIL_TEXT: Partial<Record<Instr['op'], string>> = { OTL: 'L', OTU: 'U', RES: 'RES' };

function InstructionView({ node, x, y, w, plc, selected, flagged }: {
  node: Instr;
  x: number;
  y: number;
  w: number;
  plc: Plc | null;
  selected: boolean;
  flagged: boolean;
}) {
  const labId = useStore((s) => s.labId);
  const symbols = useStore((s) => s.work.symbols);
  const flow = plc?.flow.get(node.id);
  const on = flow?.on ?? false;
  const info = OPS[node.op];
  const stroke = on ? 'var(--live)' : flagged ? 'var(--danger)' : 'var(--accent)';
  const symbol = symbolFor(node.args[0], labId, symbols);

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
        <rect x={x} y={y - 14} width={BOX_W} height={height} fill={on ? 'var(--live-soft)' : 'var(--sheet)'} stroke={stroke} strokeWidth={selected ? 2.5 : 1.5} />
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
              <rect x={x + BOX_W + 6} y={y - 9 + i * 26} width={26} height={18} rx={9} fill={lit ? 'var(--live)' : 'var(--sheet)'} stroke={lit ? 'var(--live)' : 'var(--accent)'} />
              <text x={x + BOX_W + 19} y={y + 4 + i * 26} fontSize={10} fontWeight={700} textAnchor="middle" fill={lit ? 'var(--sheet)' : 'var(--ink)'}>{flag}</text>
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
