import { useStore } from '../store';
import { Icon } from '../ui/icons';

/** STEP mode: what the last scan did, in the order the processor does it. */
export function ScanStrip() {
  const report = useStore((s) => s.report);
  const last = useStore((s) => s.work.rungs.length - 1);
  const phases = [
    {
      title: 'Read Inputs',
      idle: 'Copies every input terminal into file I.',
      lines: report?.inputs,
      none: 'No input changed.',
    },
    {
      title: `Scan Rungs 0..${last}`,
      idle: 'Solves each rung from left to right, top to bottom.',
      lines: report && [report.trueRungs.length ? `True: rung ${report.trueRungs.join(', ')}` : 'No rung is true.', ...report.memory],
      none: '',
    },
    {
      title: 'Write Outputs',
      idle: 'Copies file O to the output terminals.',
      lines: report?.outputs,
      none: 'No output changed.',
    },
  ];
  return (
    <section aria-label="Scan cycle explainer" className="flex shrink-0 items-stretch gap-1 border-b border-line bg-warn-soft/50 px-3 py-2">
      {phases.map(({ title, idle, lines, none }, i) => (
        <div key={title} className="flex min-w-0 flex-1 items-start gap-2">
          {i > 0 && <Icon name="arrow-right" className="mt-0.5 text-warn" />}
          <div className="min-w-0 flex-1 text-xs">
            <h3 className="font-bold text-warn">Step {i + 1}: {title}</h3>
            <div aria-live="polite" className="max-h-16 overflow-y-auto">
              {!lines ? <p className="text-muted">{idle}</p> : lines.length === 0 ? <p className="text-muted">{none}</p> : lines.map((line) => <p key={line} className="font-mono">{line}</p>)}
            </div>
          </div>
        </div>
      ))}
      <span className="shrink-0 self-center font-mono text-xs font-bold text-warn">{report ? `Scan ${report.scan}` : 'Press Step'}</span>
    </section>
  );
}
