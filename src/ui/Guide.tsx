import { useState } from 'react';
import { runTests, type TestResult } from '../labs/bench';
import type { Lab } from '../labs/types';
import { useStore } from '../store';
import { Button, Tabs } from './controls';

const TABS = [
  { id: 'guide', label: 'Guide' },
  { id: 'io', label: 'Wiring' },
  { id: 'hints', label: 'Hints' },
  { id: 'test', label: 'Auto-Test' },
] as const;

/** Lab guide and coach drawer. Mount it with the lab id as key, so hints hide again for each lab. */
export function Guide({ lab }: { lab: Lab }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('guide');
  const [revealed, setRevealed] = useState(0);
  return (
    <aside aria-label="Lab guide" className="flex w-80 shrink-0 flex-col border-l border-line bg-panel">
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[13px] leading-relaxed select-text">
        {tab === 'guide' && (
          <>
            <h2 className="text-base leading-snug font-bold">{lab.title}</h2>
            <p className="mt-1.5">{lab.objective}</p>
            <Heading>The machine must</Heading>
            <ul className="list-disc space-y-1 pl-4">{lab.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
            <Heading>Why it works</Heading>
            {lab.concepts.map((c) => (
              <details key={c.title} className="border-b border-line py-1.5">
                <summary className="font-medium">{c.title}</summary>
                <p className="pt-1 text-muted">{c.body}</p>
              </details>
            ))}
          </>
        )}
        {tab === 'io' && <Wiring lab={lab} />}
        {tab === 'hints' && (
          <>
            <p className="text-muted">Try it yourself first. Each hint gives away a little more.</p>
            {lab.hints.map((hint, i) => (
              <section key={hint} className="mt-3 border-t border-line pt-2">
                <h3 className="font-bold">Level {i + 1}</h3>
                {i < revealed ? (
                  <p className="mt-0.5">{hint}</p>
                ) : (
                  <Button className="mt-1" disabled={i > revealed} onClick={() => setRevealed(i + 1)}>Show hint {i + 1}</Button>
                )}
              </section>
            ))}
          </>
        )}
        {tab === 'test' && <AutoTest lab={lab} />}
      </div>
    </aside>
  );
}

function Heading({ children }: { children: string }) {
  return <h3 className="mt-4 mb-1 font-bold">{children}</h3>;
}

function Wiring({ lab }: { lab: Lab }) {
  if (lab.kind === 'relay') {
    return (
      <>
        <h3 className="mb-1 font-bold">Connections</h3>
        <p className="mb-2 text-muted">These are the finished circuits. Read them after you have tried your own.</p>
        <details>
          <summary className="font-medium text-accent">Show connections</summary>
          <ol className="mt-1 list-decimal space-y-2 pl-4">{lab.wiring.map((w) => <li key={w}>{w}</li>)}</ol>
        </details>
      </>
    );
  }
  const groups = [
    ['Inputs', lab.inputs],
    ['Outputs', lab.outputs],
    ['Suggested memory', lab.data ?? []],
  ] as const;
  return groups.map(([title, points]) =>
    points.length === 0 ? null : (
      <section key={title} className="mb-4">
        <h3 className="mb-1 font-bold">{title}</h3>
        <table className="w-full text-xs">
          <tbody>
            {points.map((p) => (
              <tr key={p.address} className="border-b border-line">
                <td className="w-20 py-1 font-mono">{p.address}</td>
                <td>{p.symbol}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    ),
  );
}

function AutoTest({ lab }: { lab: Lab }) {
  const [report, setReport] = useState<{ work: unknown; results: TestResult[] } | null>(null);
  const work = useStore((s) => s.work);
  const verify = useStore((s) => s.verify);
  const notify = useStore((s) => s.notify);
  const run = () => {
    if (lab.kind === 'plc' && verify().some((i) => i.level === 'error')) {
      notify('Fix the errors in the Verify tab before testing.', true);
      return;
    }
    setReport({ work, results: runTests(lab, work) });
  };
  const passed = report?.results.filter((r) => r.pass).length ?? 0;
  return (
    <>
      <p className="text-muted">
        Operates a private copy of the machine with your {lab.kind === 'plc' ? 'program' : 'wiring'} and reports what it does.
      </p>
      <Button className="mt-2 border-accent bg-accent text-white dark:text-black" onClick={run}>Run Auto-Test</Button>
      {report && (
        <div aria-live="polite">
          <p className={`mt-3 font-bold ${passed === report.results.length ? 'text-live' : ''}`}>
            {passed === report.results.length ? 'All tests passed. The lab is complete.' : `${passed} of ${report.results.length} tests passed`}
          </p>
          {report.work !== work && <p className="text-xs text-warn">You have made changes since this test.</p>}
          <ul className="mt-1">
            {report.results.map((r) => (
              <li key={r.name} className="border-b border-line py-2">
                <span className={`mr-1.5 font-bold ${r.pass ? 'text-live' : 'text-danger'}`}>{r.pass ? 'Pass' : 'Fail'}</span>
                {r.name}
                {r.feedback && <p className="mt-0.5 text-xs text-muted">{r.feedback}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
