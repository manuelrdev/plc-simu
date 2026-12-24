import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlcMode } from '../engine/plc';
import { OPS, type Op, type OpInfo } from '../engine/instructions';
import { useStore } from '../store';
import { Button, Tabs } from '../ui/controls';
import { DataTables } from '../ui/DataTables';
import { startDrag } from './drag';
import { findNode } from './edit';
import { Inspector } from './Inspector';
import { rungWidth } from './layout';
import { RungView } from './RungView';

const GROUPS = (['Bit', 'Timer/Counter', 'Compare', 'Math/Move'] as const).map((id) => ({ id, label: id }));
const SPEEDS = [0.25, 0.5, 1, 2, 5, 20];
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
    <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-sheet">
      <ModeBar />
      {mode === 'PROG' && <Palette />}
      <div ref={list} className="min-h-40 flex-1 overflow-auto" onPointerDown={(e) => e.target === e.currentTarget && select(null)}>
        {rungs.map((rung, i) => (
          <RungView key={rung.id} rung={rung} index={i} width={rungsWidth} plc={mode === 'PROG' ? null : sim.plc} flagged={flagged} />
        ))}
        {mode === 'PROG' && (
          <Button className="m-3 ml-15" onClick={addRung}>+ Add rung</Button>
        )}
      </div>
      {mode === 'PROG' && single?.kind === 'instr' && <Inspector key={single.id} node={single} />}
      <BottomPanel onReveal={reveal} />
      {drag && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded border border-accent bg-accent-soft px-2 py-1 font-mono text-xs font-bold text-accent"
          style={{ left: 'var(--drag-x)', top: 'var(--drag-y)' }}>
          {drag.op}
        </div>
      )}
    </main>
  );
}

const MODES: { id: Exclude<PlcMode, 'FAULT'>; label: string; title: string }[] = [
  { id: 'PROG', label: 'PROGRAM', title: 'Edit the ladder. Outputs are off.' },
  { id: 'RUN', label: 'RUN', title: 'Scan continuously.' },
  { id: 'STEP', label: 'STEP', title: 'Run one scan at a time.' },
];

function ModeBar() {
  const { setMode, step, setSpeed, undo, redo, addBranch, addRung, duplicateRung, shiftRung, removeSelection } = useStore.getState();
  const mode = useStore((s) => s.mode);
  const speed = useStore((s) => s.speed);
  const hasSelection = useStore((s) => s.selection !== null);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const colors = { PROG: 'bg-accent text-white dark:text-black', RUN: 'bg-live text-white dark:text-black', STEP: 'bg-warn text-white dark:text-black' };

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-panel px-3 py-2">
      <div role="radiogroup" aria-label="Processor mode" className="flex overflow-hidden rounded border border-line">
        {MODES.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} title={m.title} onClick={() => setMode(m.id)}
            className={`h-7 px-3 text-xs font-bold tracking-wide ${mode === m.id ? colors[m.id] : 'bg-sheet hover:bg-accent-soft'}`}>
            {m.label}
          </button>
        ))}
      </div>
      {mode === 'FAULT' && (
        <Button className="border-danger text-danger" onClick={() => setMode('PROG')}>Clear fault</Button>
      )}
      {mode === 'STEP' &&
        [1, 10, 100].map((n) => (
          <Button key={n} onClick={() => step(n)} title={`${n * 10} ms of machine time`}>{n === 1 ? 'Step 1 scan' : `+${n}`}</Button>
        ))}
      {mode === 'RUN' && (
        <label className="flex items-center gap-1.5 text-xs text-muted">
          Speed
          <select className="h-7 rounded border border-line bg-sheet px-1 text-ink" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
      )}
      {mode === 'PROG' && (
        <>
          <div className="flex gap-1">
            <Button onClick={undo} disabled={!canUndo} >Undo</Button>
            <Button onClick={redo} disabled={!canRedo} >Redo</Button>
          </div>
          <div className="flex gap-1">
            <Button onClick={addRung} title="Add a rung below the selected one">+ Rung</Button>
            <Button onClick={addBranch} title="Add a parallel path around the selection">+ Branch</Button>
          </div>
          <div className="flex gap-1">
            <Button onClick={() => shiftRung(-1)} disabled={!hasSelection} aria-label="Move rung up" title="Move rung up">↑</Button>
            <Button onClick={() => shiftRung(1)} disabled={!hasSelection} aria-label="Move rung down" title="Move rung down">↓</Button>
            <Button onClick={duplicateRung} disabled={!hasSelection} title="Duplicate the selected rung">Copy rung</Button>
            <Button onClick={removeSelection} disabled={!hasSelection} title="Delete the selection">Delete</Button>
          </div>
        </>
      )}
    </div>
  );
}

function Palette() {
  const [group, setGroup] = useState<OpInfo['group']>('Bit');
  const insert = useStore((s) => s.insert);
  return (
    <div className="shrink-0 bg-panel">
      <Tabs tabs={GROUPS} value={group} onChange={setGroup} />
      <div className="flex flex-wrap gap-1 border-b border-line px-3 py-1.5" aria-label="Instructions. Click to insert, or drag to a rung.">
        {(Object.keys(OPS) as Op[]).filter((op) => OPS[op].group === group).map((op) => (
          <button key={op} type="button" title={`${OPS[op].name}. ${OPS[op].help}`}
            onPointerDown={(e) => startDrag(e, { op }, () => insert(op))}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && insert(op)}
            className="h-7 touch-none rounded border border-line bg-sheet px-2.5 font-mono text-xs font-bold text-accent hover:border-accent hover:bg-accent-soft">
            {op}
          </button>
        ))}
      </div>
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
    <section className="flex h-56 shrink-0 flex-col border-t border-line bg-panel">
      <Tabs value={tab} onChange={setTab}
        tabs={[
          { id: 'data', label: 'Data tables' },
          { id: 'verify', label: issues ? `Verify (${issues.length})` : 'Verify' },
        ]}
        end={
          tab === 'verify' ? (
            <Button onClick={verify}>Verify program</Button>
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
