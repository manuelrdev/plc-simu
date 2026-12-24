import { useMemo } from 'react';
import type { Rung } from '../engine/instructions';
import type { Plc } from '../engine/plc';
import { InstructionView, wireStyle } from './InstructionView';
import { layoutRung, rungWidth } from './layout';

/** A read-only ladder for explanations. It is live when a processor is given. */
export function LadderPreview({ rungs, plc = null, symbols = {}, rails = true }: {
  rungs: Rung[];
  plc?: Plc | null;
  symbols?: Record<string, string>;
  /** Draw the two power rails. A single instruction looks better without. */
  rails?: boolean;
}) {
  const layouts = useMemo(() => {
    const width = Math.max(rails ? 300 : 0, ...rungs.map(rungWidth));
    return rungs.map((rung) => layoutRung(rung, width));
  }, [rungs, rails]);

  return (
    <div className="overflow-x-auto">
      {layouts.map((layout, i) => (
        <svg key={rungs[i].id} viewBox={`-3 0 ${layout.width + 6} ${layout.height}`} style={{ width: layout.width + 6, maxWidth: '100%' }} className="block" aria-label={rungs[i].comment || `Rung ${i}`} role="img">
          {rails && <path d={`M-1.5 0V${layout.height}M${layout.width + 1.5} 0V${layout.height}`} stroke={plc ? 'var(--live)' : 'var(--accent)'} strokeWidth={3} />}
          {layout.wires.map((w, j) => {
            const live = !!plc && (w.power === 'rail' || !!plc.flow.get(w.power.id)?.[w.power.side]);
            return <line key={j} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} {...wireStyle(live)} />;
          })}
          {layout.items.map(({ node, x, y, w }) => <InstructionView key={node.id} node={node} x={x} y={y} w={w} plc={plc} symbol={symbols[node.args[0]]} />)}
        </svg>
      ))}
    </div>
  );
}
