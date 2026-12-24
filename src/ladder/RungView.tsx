import { useMemo } from 'react';
import { OPS, type Rung } from '../engine/instructions';
import type { Plc } from '../engine/plc';
import { symbolFor, useStore } from '../store';
import { startDrag } from './drag';
import { range, sameSlot } from './edit';
import { InstructionView, wireStyle } from './InstructionView';
import { layoutRung, type PowerSource } from './layout';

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
  const labId = useStore((s) => s.labId);
  const symbols = useStore((s) => s.work.symbols);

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
              <InstructionView node={node} x={x} y={y} w={w} plc={plc} symbol={symbolFor(node.args[0], labId, symbols)} selected={isSelected(node.id)} flagged={flagged.has(node.id)} />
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
                  <circle cx={x} cy={y} r={active || dragging ? 6 : 4} strokeWidth={1.5} stroke="var(--accent)" fill={active ? 'var(--accent)' : 'var(--surface-2)'}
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
