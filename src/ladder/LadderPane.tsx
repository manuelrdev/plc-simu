import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { COMMANDS } from '../academy/commands';
import type { PlcMode } from '../engine/plc';
import { OPS, type Op, type OpInfo } from '../engine/instructions';
import { ladder } from '../engine/mnemonic';
import { SPEEDS } from '../settings';
import { useStore } from '../store';
import { Button, Tabs } from '../ui/controls';
import { Icon, type IconName } from '../ui/icons';
import { DataTables } from '../ui/DataTables';
import { startDrag } from './drag';
import { findNode } from './edit';
import { Inspector } from './Inspector';
import { LadderPreview } from './LadderPreview';
import { rungWidth } from './layout';
import { RungView } from './RungView';
import { ScanStrip } from './ScanStrip';

const GROUPS = (['Bit', 'Timer/Counter', 'Compare', 'Math/Move'] as const).map((id) => ({ id, label: id }));
const OPS_IN = Object.fromEntries(
  GROUPS.map(({ id }) => [id, (Object.keys(OPS) as Op[]).filter((op) => OPS[op].group === id)]),
) as Record<OpInfo['group'], Op[]>;
/** Redraw the ladder every few display frames; the scene needs 60 fps, numbers do not. */
const LADDER_FRAMES = 4;
const GUTTERS = 52;

export function LadderPane() {
  const rungs = useStore((s) => s.work.rungs);
  const mode = useStore((s) => s.mode);
  const sim = useStore((s) => s.sim)!;
  const issues = useStore((s) => s.issues);
  const selection = useStore((s) => s.selection);
  useStore((s) => Math.floor(s.frame / LADDER_FRAMES));
  const drag = useStore((s) => s.drag);
  const select = useStore((s) => s.select);
  const addRung = useStore((s) => s.addRung);

  const list = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width) - GUTTERS));
    observer.observe(list.current!);
    return () => observer.disconnect();
  }, []);

  // All rungs share the widest one's width, so the right rail is a straight line.
  const rungsWidth = useMemo(() => Math.max(width, ...rungs.map(rungWidth)), [rungs, width]);
  const flagged = useMemo(() => new Set(issues?.flatMap((i) => (i.level === 'error' && i.nodeId ? [i.nodeId] : []))), [issues]);
  const single = selection?.type === 'nodes' && selection.ids.length === 1 ? findNode(rungs, selection.ids[0]) : null;
  const reveal = (rung: number) => list.current?.querySelector(`[data-rung="${rung}"]`)?.scrollIntoView({ block: 'nearest' });

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface-2">
      <ModeBar />
      {mode === 'PROG' && <Palette />}
      {mode === 'STEP' && <ScanStrip />}
      <div ref={list} className="min-h-40 flex-1 overflow-auto" onPointerDown={(e) => e.target === e.currentTarget && select(null)}>
        {rungs.map((rung, i) => (
          <RungView key={rung.id} rung={rung} index={i} width={rungsWidth} plc={mode === 'PROG' ? null : sim.plc} flagged={flagged} />
        ))}
        {mode === 'PROG' && (
          <Button className="m-3 ml-15" icon="plus" onClick={addRung}>Add rung</Button>
        )}
      </div>
      {mode === 'PROG' && single?.kind === 'instr' && <Inspector key={single.id} node={single} />}
      <BottomPanel onReveal={reveal} />
      {drag && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded border border-accent bg-accent-soft px-2 py-1 font-mono text-xs font-bold text-accent shadow-float"
          style={{ left: 'var(--drag-x)', top: 'var(--drag-y)' }}>
          {drag.op}
        </div>
      )}
    </main>
  );
}

const MODES: { id: Exclude<PlcMode, 'FAULT'>; label: string; title: string; icon: IconName }[] = [
  { id: 'PROG', label: 'PROGRAM', title: 'Edit the ladder. Outputs are off.', icon: 'code' },
  { id: 'RUN', label: 'RUN', title: 'Scan continuously.', icon: 'play' },
  { id: 'STEP', label: 'STEP', title: 'Run one scan at a time.', icon: 'step' },
];

function ModeBar() {
  const { setMode, step, setSpeed, undo, redo, addBranch, addRung, duplicateRung, shiftRung, removeSelection } = useStore.getState();
  const mode = useStore((s) => s.mode);
  const speed = useStore((s) => s.speed);
  const hasSelection = useStore((s) => s.selection !== null);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const colors = { PROG: 'bg-primary text-white', RUN: 'bg-live text-on-status', STEP: 'bg-warn text-on-status' };

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface-1 px-3 py-2">
      <div role="radiogroup" aria-label="Processor mode" className="flex overflow-hidden rounded-md border border-line">
        {MODES.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} title={m.title} onClick={() => setMode(m.id)}
            className={`flex h-7 items-center gap-1.5 px-3 text-xs font-bold tracking-wide ${mode === m.id ? colors[m.id] : 'bg-surface-2 hover:bg-accent-soft'}`}>
            <Icon name={m.icon} size={14} />
            {m.label}
          </button>
        ))}
      </div>
      {mode === 'FAULT' && (
        <Button variant="danger" icon="alert" onClick={() => setMode('PROG')}>Clear fault</Button>
      )}
      {mode === 'STEP' &&
        [1, 10, 100].map((n) => (
          <Button key={n} onClick={() => step(n)} title={`${n * 10} ms of machine time`}>{n === 1 ? 'Step 1 scan' : `+${n}`}</Button>
        ))}
      {mode === 'RUN' && (
        <label className="flex items-center gap-1.5 text-xs text-muted">
          Speed
          <select className="h-7 rounded-md border border-line bg-surface-2 px-1 text-ink" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
      )}
      {mode === 'PROG' && (
        <>
          <div className="flex gap-1">
            <Button icon="undo" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo" />
            <Button icon="redo" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo" />
          </div>
          <div className="flex gap-1">
            <Button icon="plus" onClick={addRung} title="Add a rung below the selected one">Rung</Button>
            <Button icon="branch" onClick={addBranch} title="Add a parallel path around the selection">Branch</Button>
          </div>
          <div className="flex gap-1">
            <Button onClick={() => shiftRung(-1)} disabled={!hasSelection} icon="arrow-up" aria-label="Move rung up" title="Move rung up" />
            <Button onClick={() => shiftRung(1)} disabled={!hasSelection} icon="arrow-down" aria-label="Move rung down" title="Move rung down" />
            <Button onClick={duplicateRung} disabled={!hasSelection} icon="copy" title="Duplicate the selected rung" aria-label="Duplicate the selected rung" />
            <Button onClick={removeSelection} disabled={!hasSelection} icon="trash" title="Delete the selection" aria-label="Delete the selection" />
          </div>
        </>
      )}
    </div>
  );
}

/** Pointing at an instruction for this long shows its card. */
const HOVER_MS = 350;

function Palette() {
  const [group, setGroup] = useState<OpInfo['group']>('Bit');
  const [card, setCard] = useState<{ op: Op; x: number; y: number } | null>(null);
  const timer = useRef(0);
  const insert = useStore((s) => s.insert);
  const explain = useStore((s) => s.explain);
  const hide = () => {
    clearTimeout(timer.current);
    setCard(null);
  };
  const point = (e: PointerEvent, op: Op) => {
    const { left, bottom } = e.currentTarget.getBoundingClientRect();
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCard({ op, x: left, y: bottom + 6 }), HOVER_MS);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="shrink-0 bg-surface-1">
      <Tabs tabs={GROUPS} value={group} onChange={setGroup}
        end={<Button variant="ghost" icon="help" onClick={() => explain(OPS_IN[group][0])} title="Open the instruction dictionary">Dictionary</Button>} />
      <div className="flex flex-wrap gap-1 border-b border-line px-3 py-1.5" aria-label="Instructions. Click to insert, or drag to a rung.">
        {OPS_IN[group].map((op) => (
          <button key={op} type="button" aria-label={`${op}: ${OPS[op].name}. ${COMMANDS[op].rule}`}
            onPointerEnter={(e) => point(e, op)} onPointerLeave={hide}
            onPointerDown={(e) => { hide(); startDrag(e, { op }, () => insert(op)); }}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && insert(op)}
            className="h-7 touch-none rounded-md border border-line bg-surface-2 px-2.5 font-mono text-xs font-bold text-accent shadow-xs hover:border-accent hover:bg-accent-soft">
            {op}
          </button>
        ))}
      </div>
      {card && <HoverCard {...card} />}
    </div>
  );
}

function HoverCard({ op, x, y }: { op: Op; x: number; y: number }) {
  const { rule, example, mistake } = COMMANDS[op];
  const rungs = useMemo(() => ladder(example), [example]);
  return (
    <div role="tooltip" className="pointer-events-none fixed z-40 w-96 rounded-lg border border-line bg-surface-elevated p-3 shadow-float" style={{ left: Math.min(x, window.innerWidth - 400), top: y }}>
      <p className="font-bold"><span className="mr-2 font-mono">{op}</span>{OPS[op].name}</p>
      <p className="mt-0.5">{rule}</p>
      <div className="my-2 rounded-md bg-surface-2 p-1"><LadderPreview rungs={rungs} /></div>
      <p className="flex gap-1.5 text-xs text-warn"><Icon name="alert" size={14} className="mt-px" />{mistake}</p>
    </div>
  );
}

function BottomPanel({ onReveal }: { onReveal: (rung: number) => void }) {
  const [tab, setTab] = useState<'data' | 'verify'>('data');
  const issues = useStore((s) => s.issues);
  const verify = useStore((s) => s.verify);
  const sim = useStore((s) => s.sim)!;
  const select = useStore((s) => s.select);
  const errors = issues?.filter((i) => i.level === 'error').length ?? 0;
  // A blocked start should show its reasons without another click.
  useEffect(() => { if (errors) setTab('verify'); }, [issues, errors]);

  return (
    <section className="flex h-56 shrink-0 flex-col border-t border-line bg-surface-1">
      <Tabs value={tab} onChange={setTab}
        tabs={[
          { id: 'data', label: 'Data tables', icon: 'list' },
          { id: 'verify', label: issues ? `Verify (${issues.length})` : 'Verify', icon: 'check-circle' },
        ]}
        end={
          tab === 'verify' ? (
            <Button icon="check-circle" onClick={verify}>Verify program</Button>
          ) : (
            <Button onClick={() => sim.plc.clearMemory()} title="Set every data file back to zero" disabled={sim.plc.running}>Clear memory</Button>
          )
        } />
      {tab === 'data' ? (
        <DataTables />
      ) : (
        <ul className="flex-1 overflow-y-auto p-2 text-xs select-text">
          {!issues && <li className="p-1 text-muted">Check the program for mistakes before you run it.</li>}
          {issues?.length === 0 && <li className="p-1 font-medium text-live">No errors or warnings.</li>}
          {issues?.map((issue, i) => (
            <li key={i}>
              <button type="button" className="w-full rounded p-1 text-left hover:bg-accent-soft"
                onClick={() => { onReveal(issue.rung); if (issue.nodeId) select({ type: 'nodes', ids: [issue.nodeId] }); }}>
                <span className={`font-bold ${issue.level === 'error' ? 'text-danger' : 'text-warn'}`}>{issue.level === 'error' ? 'Error' : 'Warning'}</span>
                <span className="mx-1.5 font-mono text-muted">rung {issue.rung}</span>
                {issue.message}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
