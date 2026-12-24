import { useMemo, useState } from 'react';
import { COMMANDS } from '../academy/commands';
import { LESSON_TEXT } from '../academy/lessons';
import { isOp, LESSONS, type LessonId, type Topic } from '../academy/topics';
import { OPS, type Op, type OpInfo } from '../engine/instructions';
import { ladder } from '../engine/mnemonic';
import { LadderPreview } from '../ladder/LadderPreview';
import { useStore } from '../store';
import { DEMOS } from './academy/demos';
import { LiveLadder } from './academy/LiveLadder';
import { Badge, Button, Dialog } from './controls';
import { Icon } from './icons';

const ALL_OPS = Object.keys(OPS) as Op[];
const GROUPS = ['All', ...new Set(ALL_OPS.map((op) => OPS[op].group))] as const;

export function AcademyPage() {
  return <main className="flex min-h-0 flex-1"><Academy /></main>;
}

/** The same content beside the workspace, so the student keeps their place. */
export function AcademyDrawer() {
  return (
    <Dialog side title={<span className="flex items-center gap-2"><Icon name="academy" size={20} className="text-accent" />PLC Academy</span>} className="w-[62rem]" onClose={useStore.getState().closeHelp}>
      <div className="flex min-h-0 flex-1"><Academy /></div>
    </Dialog>
  );
}

function Academy() {
  const topic = useStore((s) => s.topic);
  const explain = useStore((s) => s.explain);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<(typeof GROUPS)[number]>('All');
  const words = search.trim().toLowerCase();
  const matches = (text: string) => text.toLowerCase().includes(words);
  const lessons = LESSONS.filter((l) => matches(`${l.title} ${LESSON_TEXT[l.id].summary}`));
  const ops = ALL_OPS.filter((op) => (group === 'All' || OPS[op].group === group) && matches(`${op} ${OPS[op].name} ${COMMANDS[op].rule} ${COMMANDS[op].when}`));

  const item = (id: Topic, active: boolean, label: string, note = '') => (
    <button key={id} type="button" aria-current={active ? 'page' : undefined} onClick={() => explain(id)}
      className={`flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-xs ${active ? 'bg-accent-soft font-semibold text-accent' : 'hover:bg-accent-soft'}`}>
      <span className={note ? 'w-8 font-mono font-bold' : ''}>{label}</span>
      {note && <span className={active ? '' : 'text-muted'}>{note}</span>}
    </button>
  );

  return (
    <>
      <nav aria-label="Academy topics" className="flex w-64 shrink-0 flex-col border-r border-line bg-surface-1">
        <label className="m-3 mb-1 flex h-8 items-center gap-2 rounded-md border border-line bg-surface-2 px-2">
          <Icon name="search" size={14} className="text-muted" />
          <input type="search" aria-label="Search the Academy" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs outline-none select-text placeholder:text-muted" />
        </label>
        <div className="min-h-0 flex-1 overflow-y-auto p-3 pt-1">
          {['Fundamentals', 'Core patterns'].map((name) => {
            const shown = lessons.filter((l) => l.group === name);
            return shown.length > 0 && (
              <section key={name} className="mb-3">
                <h3 className="px-2 py-1 text-[11px] font-bold text-muted">{name}</h3>
                {shown.map((l) => item(l.id, l.id === topic, l.title))}
              </section>
            );
          })}
          <section>
            <h3 className="px-2 py-1 text-[11px] font-bold text-muted">Instruction dictionary</h3>
            <select aria-label="Instruction group" value={group} onChange={(e) => setGroup(e.target.value as typeof group)} className="mx-2 mb-1 h-7 w-[calc(100%-1rem)] rounded-md border border-line bg-surface-2 px-1 text-xs">
              {GROUPS.map((g) => <option key={g} value={g}>{g === 'All' ? 'All 25 instructions' : g}</option>)}
            </select>
            {ops.map((op) => item(op, op === topic, op, OPS[op].name))}
          </section>
          {lessons.length + ops.length === 0 && <p className="px-2 text-xs text-muted">Nothing found for "{search}".</p>}
        </div>
      </nav>
      <article key={topic} className="min-w-0 flex-1 overflow-y-auto bg-bg p-6 leading-relaxed select-text">
        <div className="mx-auto max-w-3xl">{isOp(topic) ? <CommandPage op={topic} /> : <LessonPage id={topic} />}</div>
      </article>
    </>
  );
}

function LessonPage({ id }: { id: LessonId }) {
  const explain = useStore((s) => s.explain);
  const index = LESSONS.findIndex((l) => l.id === id);
  const { summary, body, trap, demo, labs } = LESSON_TEXT[id];
  const Drawing = DEMOS[id];
  const next = LESSONS[index + 1];
  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs font-semibold text-accent">Lesson {index + 1} of {LESSONS.length}</p>
        <h1 className="text-xl font-bold">{LESSONS[index].title}</h1>
        <p className="mt-1 text-sm text-muted">{summary}</p>
      </header>
      {Drawing ? <Drawing /> : demo && <LiveLadder demo={demo} />}
      <ul className="space-y-2 text-sm">{body.map((text) => <li key={text} className="flex gap-2"><Icon name="check" className="mt-1 text-live" />{text}</li>)}</ul>
      <Trap text={trap} />
      <footer className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <span className="text-xs text-muted">Used in</span>
        {labs.map((lab) => <Button key={lab} onClick={() => useStore.getState().openLab(lab)}>Experiment {lab}</Button>)}
        {next && <Button className="ml-auto" variant="primary" size="md" iconEnd="arrow-right" onClick={() => explain(next.id)}>{next.title}</Button>}
      </footer>
    </div>
  );
}

const Trap = ({ text }: { text: string }) => (
  <p className="flex gap-2 rounded-lg bg-warn-soft p-3 text-sm text-warn"><Icon name="alert" size={18} className="mt-0.5" /><span><strong>Common mistake.</strong> {text}</span></p>
);

function CommandPage({ op }: { op: Op }) {
  const info: OpInfo = OPS[op];
  const { rule, operands, when, mistake, example } = COMMANDS[op];
  const rungs = useMemo(() => ladder(example), [example]);
  return (
    <div className="space-y-4">
      <header>
        <div className="flex items-center gap-3"><h1 className="font-mono text-2xl font-black">{op}</h1><Badge tone="accent">{info.group}</Badge><Badge>{info.output ? 'Output, right side of the rung' : 'Condition, left side of the rung'}</Badge></div>
        <p className="text-base font-semibold">{info.name}</p>
      </header>
      <p className="rounded-lg border border-line bg-surface-elevated p-4 text-[15px] font-medium shadow-card">{rule}</p>
      <figure className="rounded-lg border border-line bg-surface-2 p-3">
        <LadderPreview rungs={rungs} />
        <figcaption className="mt-1 text-xs text-muted">{rungs[0].comment}</figcaption>
      </figure>
      <section>
        <h2 className="font-bold">{operands.length > 1 ? 'Operands' : 'Operand'}</h2>
        <dl className="mt-1 text-sm">
          {info.params.map((p, i) => <div key={p.label} className="flex gap-3 border-t border-line py-1.5"><dt className="w-28 shrink-0 font-semibold">{p.label}</dt><dd className="text-muted">{operands[i]}</dd></div>)}
        </dl>
      </section>
      <section><h2 className="font-bold">When to use it</h2><p className="text-sm text-muted">{when}</p></section>
      <Trap text={mistake} />
    </div>
  );
}
