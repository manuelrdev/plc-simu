import { useMemo, useState, type ReactNode } from 'react';
import { isOp, topicName, type Topic } from '../academy/topics';
import { parseAddress } from '../engine/address';
import type { Op } from '../engine/instructions';
import { ladder } from '../engine/mnemonic';
import { isSandbox, LABS, MILESTONE, UNITS } from '../labs';
import { runTests, type TestResult } from '../labs/bench';
import type { IoPoint, Lab, PlcLab } from '../labs/types';
import { LadderPreview } from '../ladder/LadderPreview';
import type { Wire } from '../sim/relay';
import { symbolFor, useStore } from '../store';
import { Badge, Button, ProgressBar, Tabs } from './controls';
import { Icon, type IconName } from './icons';

const TABS = [
  { id: 'learn', label: 'Learn', icon: 'academy' },
  { id: 'steps', label: 'Steps', icon: 'list' },
  { id: 'io', label: 'I/O Map', icon: 'plug' },
  { id: 'hints', label: 'Hints', icon: 'bulb' },
  { id: 'test', label: 'Auto-Test', icon: 'test' },
] as const satisfies { id: string; label: string; icon: IconName }[];
type TabId = (typeof TABS)[number]['id'];

const explain = (topic: Topic) => useStore.getState().explain(topic);

/** Lab guide and coach. Mount it with the lab id as key, so hints hide again for each lab. */
export function Guide({ lab }: { lab: Lab }) {
  const [tab, setTab] = useState<TabId>('learn');
  // Kept here, so looking at another tab does not hide or lose them.
  const [hints, setHints] = useState(0);
  const [report, setReport] = useState<Report | null>(null);

  if (isSandbox(lab.id)) {
    return (
      <Drawer>
        <div className="border-b border-line p-3">
          <h2 className="text-base font-bold">{lab.title}</h2>
          <p className="mt-1 text-muted">{lab.objective} There are no goals and no tests here.</p>
        </div>
        <Body><IoMap lab={lab} /></Body>
      </Drawer>
    );
  }
  return (
    <Drawer>
      <Tabs tabs={TABS} value={tab} onChange={setTab} fill />
      <Body key={tab}>
        {tab === 'learn' && <Learn lab={lab} onStart={() => setTab('steps')} />}
        {tab === 'steps' && <Steps lab={lab} />}
        {tab === 'io' && <IoMap lab={lab} />}
        {tab === 'hints' && <Hints lab={lab} level={hints} onLevel={setHints} />}
        {tab === 'test' && <AutoTest lab={lab} report={report} onReport={setReport} />}
      </Body>
    </Drawer>
  );
}

const Drawer = ({ children }: { children: ReactNode }) => (
  <aside aria-label="Lab guide" className="flex w-86 shrink-0 flex-col border-l border-line bg-surface-1">{children}</aside>
);
const Body = ({ children }: { children: ReactNode }) => (
  <div className="min-h-0 flex-1 overflow-y-auto p-3 text-[13px] leading-relaxed select-text">{children}</div>
);
const Heading = ({ children }: { children: ReactNode }) => <h3 className="mt-5 mb-1.5 font-bold">{children}</h3>;

function TopicPill({ topic }: { topic: Topic }) {
  return (
    <button type="button" onClick={() => explain(topic)} title="Open the explanation"
      className={`inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent hover:underline ${isOp(topic) ? 'font-mono' : ''}`}>
      {topicName(topic)}<Icon name="help" size={13} />
    </button>
  );
}

function Learn({ lab, onStart }: { lab: Lab; onStart: () => void }) {
  return (
    <>
      <div className="flex items-center gap-2">
        <Badge tone="accent">Experiment {lab.id}</Badge>
        {lab.id === MILESTONE && <Badge tone="gold" icon="trophy">Milestone</Badge>}
      </div>
      <h2 className="mt-1.5 text-base leading-snug font-bold">{lab.title}</h2>
      <p className="mt-1.5">{lab.objective}</p>
      <Heading>What your machine must do</Heading>
      <ul className="space-y-1.5">{lab.requirements.map((r) => <li key={r} className="flex gap-2"><Icon name="target" className="mt-0.5 text-accent" size={15} />{r}</li>)}</ul>
      {lab.teaches.length > 0 && (
        <>
          <Heading>New in this lab</Heading>
          <div className="flex flex-wrap gap-1.5">{lab.teaches.map((t) => <TopicPill key={t} topic={t} />)}</div>
        </>
      )}
      <Heading>Why it works</Heading>
      <div className="space-y-2">
        {lab.concepts.map((c) => (
          <section key={c.title} className="rounded-lg border border-line bg-surface-elevated p-2.5">
            <h4 className="font-semibold">{c.title}</h4>
            <p className="mt-0.5 text-muted">{c.body}</p>
          </section>
        ))}
      </div>
      <Button className="mt-4 w-full" variant="primary" size="md" iconEnd="arrow-right" onClick={onStart}>Start with the steps</Button>
    </>
  );
}

const NO_STEPS: number[] = [];

function Steps({ lab }: { lab: Lab }) {
  const done = useStore((s) => s.project.steps[lab.id] ?? NO_STEPS);
  const socratic = useStore((s) => s.settings.socratic);
  const toggleStep = useStore((s) => s.toggleStep);
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <div className="flex-1"><ProgressBar value={done.length} max={lab.steps.length} label="Steps done" done={done.length === lab.steps.length} /></div>
        <span className="text-xs font-semibold text-muted">{done.length} / {lab.steps.length}</span>
      </div>
      <ol className="space-y-3">
        {lab.steps.map((step, i) => {
          const checked = done.includes(i);
          return (
            <li key={step.title} className={`rounded-lg border bg-surface-elevated p-3 ${checked ? 'border-live' : 'border-line'}`}>
              <label className="flex items-start gap-2 font-semibold">
                <input type="checkbox" checked={checked} onChange={() => toggleStep(i)} className="mt-0.5 size-4 accent-live" />
                <span>{i + 1}. {step.title}</span>
              </label>
              <p className="mt-1.5">{step.body}</p>
              {step.logic && <p className="mt-2 rounded-md border-l-3 border-accent bg-surface-2 px-2.5 py-1.5 font-mono text-xs"><Logic text={step.logic} /></p>}
              {socratic && <Question ask={step.ask} answer={step.answer} />}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Make the connecting words of a logic sentence stand out. */
const Logic = ({ text }: { text: string }) =>
  text.split(/\b(IF|AND|OR|THEN|NOT|UNLESS)\b/).map((part, i) => (i % 2 ? <strong key={i} className="text-accent">{part}</strong> : part));

function Question({ ask, answer }: { ask: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2.5 rounded-md bg-gold-soft p-2.5 text-gold">
      <p className="text-xs font-bold">Check Your Thinking</p>
      <p className="mt-0.5">{ask}</p>
      {open ? <p className="mt-2 border-t border-gold/40 pt-2">{answer}</p> : <Button className="mt-2" onClick={() => setOpen(true)}>Reveal Explanation</Button>}
    </div>
  );
}

/** What kind of thing is wired to an address. */
function typeOf(point: IoPoint, lab: PlcLab, output: boolean): string {
  if (output) {
    if (/pump|motor/i.test(point.key)) return 'Motor';
    return /^(top|bottom)$/.test(point.key) ? 'Solenoid' : 'Lamp';
  }
  if (point.key.startsWith('sel.')) return 'Selector';
  const kind = lab.devices.find((d) => d.id === point.key)?.kind;
  return kind === 'estop' ? 'NC' : kind === 'button' ? 'NO' : kind === 'switch' ? 'Switch' : 'Sensor';
}

function IoMap({ lab }: { lab: Lab }) {
  if (lab.kind === 'relay') return <TerminalMap />;
  return (
    <>
      <IoGroup title="Inputs" points={lab.inputs} type={(p) => typeOf(p, lab, false)} insert="XIC" />
      <IoGroup title="Outputs" points={lab.outputs} type={(p) => typeOf(p, lab, true)} insert="OTE" />
      {lab.data && <IoGroup title="Suggested memory" points={lab.data} />}
      <p className="text-xs text-muted">The dots are live. Press a button on the machine and watch its input.</p>
    </>
  );
}

function IoGroup<P extends { address: string; symbol: string }>({ title, points, type, insert }: {
  title: string;
  points: P[];
  type?: (point: P) => string;
  /** Instruction that the plus button puts on the rung. */
  insert?: Op;
}) {
  const sim = useStore((s) => s.sim)!;
  const editing = useStore((s) => s.mode === 'PROG');
  useStore((s) => Math.floor(s.frame / 6));
  const { notify, insert: place } = useStore.getState();
  const copy = async (address: string) => {
    await navigator.clipboard.writeText(address).then(() => notify(`Copied ${address}.`), () => notify('Copying is not allowed here.', true));
  };
  return (
    <section className="mb-4">
      <h3 className="mb-1 font-bold">{title}</h3>
      <ul>
        {points.map((p) => {
          const ref = parseAddress(p.address)!;
          const bit = ref.kind === 'bit' || ref.kind === 'flag';
          const on = bit && sim.plc.mem.readBit(ref);
          return (
            <li key={p.address} className="flex items-center gap-2 border-t border-line py-1.5 text-xs">
              {bit && <span title={on ? 'The bit is 1' : 'The bit is 0'} className={`flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${on ? 'bg-live text-on-status' : 'border border-line text-muted'}`}>{on ? 1 : 0}</span>}
              <span className="w-13 shrink-0 font-mono font-semibold">{p.address}</span>
              <span className="min-w-0 flex-1">{p.symbol}</span>
              {type && <Badge>{type(p)}</Badge>}
              {!bit && <strong className="font-mono">{ref.kind === 'struct' ? sim.plc.mem[ref.file][ref.index].acc : sim.plc.mem.readWord(ref)}</strong>}
              <span className="flex shrink-0">
                <IconButton icon="copy" label={`Copy ${p.address}`} onClick={() => void copy(p.address)} />
                {insert && <IconButton icon="plus" label={`Insert ${insert} ${p.address}`} disabled={!editing} onClick={() => place(insert, undefined, [p.address])} />}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const IconButton = ({ icon, label, ...props }: { icon: IconName; label: string; disabled?: boolean; onClick: () => void }) => (
  <button type="button" title={label} aria-label={label} className="rounded p-1 text-muted enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:opacity-40" {...props}><Icon name={icon} size={14} /></button>
);

const TERMINAL_GROUPS: [string, [string, string][]][] = [
  ['Power supply', [['PS.+', '+24 V'], ['PS.-', '0 V, the return']]],
  ['S1, green pushbutton', [['S1.3', 'NO contact'], ['S1.4', 'NO contact']]],
  ['S2, red pushbutton', [['S2.1', 'NC contact'], ['S2.2', 'NC contact']]],
  ['CR1, control relay', [
    ['CR.A1', 'Coil'], ['CR.A2', 'Coil'],
    ['CR.11', 'Pole 1 common'], ['CR.12', 'Pole 1 NC'], ['CR.14', 'Pole 1 NO'],
    ['CR.21', 'Pole 2 common'], ['CR.22', 'Pole 2 NC'], ['CR.24', 'Pole 2 NO'],
  ]],
  ['Lamps', [['GL.1', 'Green X1'], ['GL.2', 'Green X2'], ['RL.1', 'Red X1'], ['RL.2', 'Red X2']]],
];

function TerminalMap() {
  const volts = useStore((s) => s.relay.volts);
  return TERMINAL_GROUPS.map(([title, terminals]) => (
    <section key={title} className="mb-4">
      <h3 className="mb-1 font-bold">{title}</h3>
      <ul>
        {terminals.map(([id, use]) => (
          <li key={id} className="flex items-center gap-2 border-t border-line py-1.5 text-xs">
            <span className="w-13 font-mono font-semibold">{id}</span>
            <span className="flex-1">{use}</span>
            <span className={`font-mono ${volts[id] === null ? 'text-muted' : 'font-bold'}`}>{volts[id] === null ? 'open' : `${volts[id].toFixed(1)} V`}</span>
          </li>
        ))}
      </ul>
    </section>
  ));
}

const HINT_LEVELS = ['Nudge', 'Structure', 'Blueprint'];

function Hints({ lab, level, onLevel }: { lab: Lab; level: number; onLevel: (level: number) => void }) {
  const total = lab.walkthrough.length;
  /** Rungs or circuits shown after the three written hints. */
  const shown = Math.max(0, level - HINT_LEVELS.length);
  return (
    <>
      <p className="text-muted">Try it yourself first. Each level gives away a little more.</p>
      {HINT_LEVELS.map((name, i) => (
        <section key={name} className="mt-3 rounded-lg border border-line bg-surface-elevated p-3">
          <h3 className="font-bold">Level {i + 1}: {name}</h3>
          {i < level ? <p className="mt-1">{lab.hints[i]}</p> : <Button className="mt-2" icon="bulb" disabled={i > level} onClick={() => onLevel(i + 1)}>Show {name}</Button>}
        </section>
      ))}
      <section className="mt-3 rounded-lg border border-line bg-surface-elevated p-3">
        <h3 className="font-bold">Level 4: Guided Walkthrough</h3>
        <p className="text-xs text-muted">One working solution, {lab.kind === 'plc' ? 'rung by rung' : 'circuit by circuit'}. Others are just as good.</p>
        {lab.kind === 'plc'
          ? lab.walkthrough.slice(0, shown).map(({ rung, why }, i) => <WalkRung key={rung} lab={lab} number={i} rung={rung} why={why} />)
          : lab.walkthrough.slice(0, shown).map(({ wires, why }, i) => <WalkCircuit key={i} number={i + 1} wires={wires} why={why} />)}
        {shown < total && (
          <Button className="mt-2" icon="right" disabled={level < HINT_LEVELS.length} onClick={() => onLevel(level + 1)}>
            {shown === 0 ? 'Start the walkthrough' : `Next ${lab.kind === 'plc' ? 'rung' : 'circuit'} (${shown} of ${total})`}
          </Button>
        )}
      </section>
    </>
  );
}

function WalkRung({ lab, number, rung, why }: { lab: PlcLab; number: number; rung: string; why: string }) {
  const rungs = useMemo(() => ladder(rung), [rung]);
  const symbols = useMemo(
    () => Object.fromEntries([...lab.inputs, ...lab.outputs, ...(lab.data ?? [])].map((p) => [p.address, symbolFor(p.address, lab.id, {})])),
    [lab],
  );
  return (
    <div className="mt-3 border-t border-line pt-2">
      <h4 className="font-semibold">Rung {number}: {rungs[0].comment}</h4>
      <div className="my-1.5 rounded-md bg-surface-2 p-1.5"><LadderPreview rungs={rungs} symbols={symbols} /></div>
      <p className="text-muted">{why}</p>
    </div>
  );
}

function WalkCircuit({ number, wires, why }: { number: number; wires: Wire[]; why: string }) {
  return (
    <div className="mt-3 border-t border-line pt-2">
      <h4 className="font-semibold">Circuit {number}</h4>
      <ul className="my-1.5 rounded-md bg-surface-2 p-2 font-mono text-xs">{wires.map(([a, b]) => <li key={a + b}>{a} → {b}</li>)}</ul>
      <p className="text-muted">{why}</p>
    </div>
  );
}

interface Report {
  /** The work that was tested, to notice later changes. */
  work: unknown;
  results: TestResult[];
}

function AutoTest({ lab, report, onReport }: { lab: Lab; report: Report | null; onReport: (report: Report | null) => void }) {
  const [busy, setBusy] = useState(false);
  const work = useStore((s) => s.work);
  const { verify, notify, markPassed, openLab, openExam, show } = useStore.getState();
  const run = () => {
    if (lab.kind === 'plc' && verify().some((i) => i.level === 'error')) {
      notify('Fix the errors in the Verify tab before testing.', true);
      return;
    }
    setBusy(true);
    // The long tests simulate several minutes, so let the button redraw first.
    setTimeout(() => {
      const results = runTests(lab, work);
      if (results.every((r) => r.pass)) markPassed();
      onReport({ work, results });
      setBusy(false);
    }, 30);
  };
  const total = report?.results.length ?? 0;
  const passed = report?.results.filter((r) => r.pass).length ?? 0;
  const all = total > 0 && passed === total;
  const next = LABS.find((l) => l.id === lab.id + 1);
  /** Set after the last lab of a unit. */
  const unit = UNITS.findIndex((u) => u.last === lab.id) + 1;

  return (
    <>
      <p className="text-muted">
        Operates a private copy of the {lab.kind === 'plc' ? 'machine with your program' : 'panel with your wiring'} and reports what it does. Your own machine is not touched.
      </p>
      <Button className="mt-3 w-full" variant="primary" size="lg" icon="play" disabled={busy} onClick={run}>{busy ? 'Testing…' : 'Run Auto-Test'}</Button>
      {report && (
        <div aria-live="polite">
          <div className={`mt-3 rounded-lg p-3 ${all ? 'bg-live-soft text-live' : 'bg-warn-soft text-warn'}`}>
            <p className="flex items-center gap-2 text-sm font-bold">
              {all && <Icon name="trophy" size={26} className="celebrate" />}
              {all ? 'All tests passed. The lab is complete!' : `${passed} of ${total} tests passed`}
            </p>
            <div className="mt-2"><ProgressBar value={passed} max={total} label="Tests passed" done={all} /></div>
          </div>
          {all && unit > 0 && (
            <Button className="mt-2 w-full" variant="primary" size="md" icon="trophy" onClick={() => openExam(unit)}>Take the Unit {unit} Mastery Exam</Button>
          )}
          {all && (
            <Button className="mt-2 w-full" variant={unit > 0 ? 'default' : 'success'} size="md" iconEnd="arrow-right" onClick={() => (next ? openLab(next.id) : show('home'))}>
              {next ? 'Next Experiment' : 'Back to the roadmap'}
            </Button>
          )}
          {report.work !== work && <p className="mt-2 text-xs text-warn">You have made changes since this test.</p>}
          <ul className="mt-2 space-y-2">
            {report.results.map((r) => (
              <li key={r.name} className={`rounded-lg border bg-surface-elevated p-2.5 ${r.pass ? 'border-line' : 'border-danger/60'}`}>
                <p className="flex gap-2 font-semibold"><Icon name={r.pass ? 'check-circle' : 'alert'} size={17} className={`mt-0.5 ${r.pass ? 'text-live' : 'text-danger'}`} /><span><span className="sr-only">{r.pass ? 'Passed: ' : 'Failed: '}</span>{r.name}</span></p>
                {r.feedback && (
                  <div className="mt-1 pl-6">
                    <p className="text-muted">{r.feedback}</p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">Read again: <TopicPill topic={r.see} /></p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
