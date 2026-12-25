import { useEffect, useRef, useState } from 'react';
import { examById, FINAL_EXAM, questionById } from '../exams';
import { BLOOMS, examPassed, grade, PASS_PERCENT, type ExamMode, type Grade, type Session } from '../exams/engine';
import type { Question } from '../exams/types';
import { LABS, UNITS } from '../labs';
import { useStore } from '../store';
import { Badge, Button, ProgressBar, Segmented } from './controls';
import { Icon } from './icons';
import { QuestionVisual } from './QuestionVisual';

const LETTERS = ['A', 'B', 'C', 'D'];
const MODE_NAMES: Record<ExamMode, string> = { graded: 'Graded Exam', study: 'Study Mode', drill: 'Missed Questions' };

export function ExamView() {
  const examId = useStore((s) => s.examId);
  const session = useStore((s) => s.session);
  const mine = session?.exam === examId ? session : null;
  const page = !mine ? `start ${examId}` : mine.finished ? 'results' : `question ${mine.at}`;
  const main = useRef<HTMLElement>(null);
  // Every page starts at the top.
  useEffect(() => { main.current!.scrollTop = 0; }, [page]);
  return (
    <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl px-6 py-6">
        {!mine ? <Launch id={examId} /> : mine.finished ? <Results session={mine} /> : <Workspace session={mine} />}
      </div>
    </main>
  );
}

function Launch({ id }: { id: number }) {
  const exam = examById(id);
  const project = useStore((s) => s.project);
  const other = useStore((s) => (s.session && !s.session.finished ? s.session.exam : null));
  const { startExam } = useStore.getState();
  const result = project.exams[id];
  const missed = result?.missed.length ?? 0;
  const units = id === FINAL_EXAM ? UNITS : [UNITS[id - 1]];
  const open = LABS.filter((lab) => units.some((u) => lab.id >= u.first && lab.id <= u.last) && !project.passed.includes(lab.id)).length;
  return (
    <section className="rounded-xl border border-line bg-surface-elevated p-6 shadow-card">
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold"><Icon name={id === FINAL_EXAM ? 'trophy' : 'exam'} size={28} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-black tracking-tight">{exam.title}</h1>
          <p className="mt-1 text-sm text-muted">{exam.size} questions in a new order every time. You pass with {PASS_PERCENT}%.</p>
        </div>
        {result && result.attempts > 0 && <Badge tone={examPassed(result) ? 'live' : 'warn'}>Best score {result.best}%</Badge>}
      </div>
      <h2 className="mt-5 text-sm font-bold">Topics</h2>
      <div className="mt-2 flex flex-wrap gap-1.5">{exam.topics.map((t) => <Badge key={t} tone="accent">{t}</Badge>)}</div>
      {open > 0 && (
        <p className="mt-5 flex gap-2 rounded-lg bg-accent-soft p-3 text-sm"><Icon name="bulb" size={18} className="mt-0.5 text-accent" />
          {open === 1 ? 'One lab' : `${open} labs`} of {id === FINAL_EXAM ? 'the course' : 'this unit'} {open === 1 ? 'is' : 'are'} not passed yet. You can take the exam now, but the labs make it much easier.</p>
      )}
      {other && <p className="mt-3 text-sm text-warn">Starting here ends the {examById(other).title} that you have open.</p>}
      <div className="mt-6 grid grid-cols-3 gap-3">
        <Start mode="graded" text="No help until the end. The score counts." onClick={startExam} />
        <Start mode="study" text="Every answer is explained at once. No score." onClick={startExam} />
        {missed > 0 && <Start mode="drill" text={`Only the ${missed === 1 ? 'question' : `${missed} questions`} you got wrong last time.`} onClick={startExam} label={`Drill Missed Questions (${missed})`} />}
      </div>
    </section>
  );
}

function Start({ mode, text, label = `Start ${MODE_NAMES[mode]}`, onClick }: { mode: ExamMode; text: string; label?: string; onClick: (mode: ExamMode) => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface-1 p-4">
      <p className="flex-1 text-sm text-muted">{text}</p>
      <Button variant={mode === 'graded' ? 'primary' : 'default'} size="lg" onClick={() => onClick(mode)}>{label}</Button>
    </div>
  );
}

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function finish(session: Session): void {
  const open = session.items.length - Object.keys(session.answers).length;
  if (open > 0 && !window.confirm(`${open === 1 ? '1 question is' : `${open} questions are`} still open. ${session.mode === 'graded' ? 'Open questions count as wrong. ' : ''}Finish now?`)) return;
  useStore.getState().finishExam();
}

function Workspace({ session }: { session: Session }) {
  const { items, answers, flagged, at, mode } = session;
  const { updateSession, answer } = useStore.getState();
  const item = items[at];
  const question = questionById(item.question)!;
  const chosen = answers[question.id];
  const flag = flagged.includes(question.id);
  const go = (to: number) => { if (to >= 0 && to < items.length) updateSession({ at: to }); };
  const toggleFlag = () => updateSession({ flagged: flag ? flagged.filter((id) => id !== question.id) : [...flagged, question.id] });

  useEffect(() => {
    const timer = setInterval(() => updateSession({ seconds: useStore.getState().session!.seconds + 1 }), 1000);
    return () => clearInterval(timer);
  }, [updateSession]);

  // The handler always sees the question that is on screen.
  const onKey = useRef((_: KeyboardEvent) => {});
  useEffect(() => {
    onKey.current = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const key = e.key.toLowerCase();
      const option = 'abcd'.includes(key) ? 'abcd'.indexOf(key) : '1234'.indexOf(key);
      if (option >= 0) answer(question.id, item.options[option]);
      else if (key === 'arrowright') go(at + 1);
      else if (key === 'arrowleft') go(at - 1);
      else if (key === 'f') toggleFlag();
      else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  return (
    <div className="grid grid-cols-[1fr_15rem] items-start gap-5">
      <section className="rounded-xl border border-line bg-surface-elevated p-6 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-sm">Question {at + 1} of {items.length}</strong>
          <Badge tone="accent">{question.topic}</Badge>
          <Badge>{BLOOMS.find((b) => b.id === question.bloom)!.name}</Badge>
          <Button className="ml-auto" variant="ghost" icon="flag" active={flag} aria-pressed={flag} onClick={toggleFlag}>{flag ? 'Flagged' : 'Flag for review'}</Button>
        </div>
        <h1 className="mt-4 text-lg leading-snug font-bold select-text">{question.prompt}</h1>
        {question.visual && <QuestionVisual visual={question.visual} />}
        <Options question={question} order={item.options} chosen={chosen} reveal={mode !== 'graded' && !!chosen} onChoose={(id) => answer(question.id, id)} />
        {mode !== 'graded' && chosen && <Explanation question={question} />}
        <footer className="mt-6 flex items-center gap-2 border-t border-line pt-4">
          <Button size="md" icon="arrow-left" disabled={at === 0} onClick={() => go(at - 1)}>Back</Button>
          <span className="flex-1 text-center text-xs text-muted">Keys: A–D or 1–4 to answer, ← → to move, F to flag</span>
          {at < items.length - 1
            ? <Button size="md" variant="primary" iconEnd="arrow-right" onClick={() => go(at + 1)}>Next</Button>
            : <Button size="md" variant="primary" icon="check" onClick={() => finish(session)}>Finish</Button>}
        </footer>
      </section>
      <Navigator session={session} onGo={go} />
    </div>
  );
}

function Navigator({ session, onGo }: { session: Session; onGo: (at: number) => void }) {
  const { items, answers, flagged, at, mode, seconds, exam } = session;
  const [timer, setTimer] = useState(true);
  const done = Object.keys(answers).length;
  return (
    <aside aria-label="Exam progress" className="sticky top-0 rounded-xl border border-line bg-surface-1 p-4">
      <strong className="text-sm">{MODE_NAMES[mode]}</strong>
      <p className="text-xs text-muted">{examById(exam).title}</p>
      <div className="mt-3 mb-1 flex justify-between text-xs"><span>{done} of {items.length} answered</span></div>
      <ProgressBar value={done} max={items.length} label="Questions answered" done={done === items.length} />
      <button type="button" onClick={() => setTimer(!timer)} title={timer ? 'Hide the time' : 'Show the time'} className="mt-3 flex items-center gap-1.5 text-xs text-muted hover:text-ink">
        <Icon name="clock" size={14} />{timer ? <span className="font-mono tabular-nums">{clock(seconds)}</span> : 'Show the time'}
      </button>
      <nav aria-label="Questions" className="mt-3 grid grid-cols-5 gap-1.5">
        {items.map(({ question }, i) => {
          const answered = !!answers[question];
          const flag = flagged.includes(question);
          return (
            <button key={question} type="button" onClick={() => onGo(i)} aria-current={i === at ? 'step' : undefined}
              aria-label={`Question ${i + 1}${answered ? ', answered' : ''}${flag ? ', flagged' : ''}`}
              className={`relative h-8 rounded-md border text-xs font-semibold ${answered ? 'border-transparent bg-accent-soft text-accent' : 'border-line bg-surface-2 text-muted'} ${i === at ? 'ring-2 ring-accent' : ''}`}>
              {i + 1}
              {flag && <span className="absolute -top-1 -right-1 size-2.5 rounded-full border border-surface-1 bg-warn" />}
            </button>
          );
        })}
      </nav>
      <Button className="mt-4 w-full" size="md" onClick={() => finish(session)}>{mode === 'graded' ? 'Submit Exam' : 'Finish'}</Button>
    </aside>
  );
}

/** The four answers. Once revealed, each one says why it is right or wrong. */
function Options({ question, order, chosen, reveal, onChoose }: {
  question: Question;
  order: Session['items'][number]['options'];
  chosen: string | undefined;
  reveal: boolean;
  onChoose?: (id: Session['items'][number]['options'][number]) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Answers" className="mt-4 space-y-2">
      {order.map((id, i) => {
        const option = question.options.find((o) => o.id === id)!;
        const right = id === question.correctId;
        const look = reveal
          ? right ? 'border-live bg-live-soft' : id === chosen ? 'border-danger bg-danger-soft' : 'border-line bg-surface-2'
          : id === chosen ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2 enabled:hover:border-accent';
        return (
          <button key={id} type="button" role="radio" aria-checked={id === chosen} data-option={id} disabled={reveal || !onChoose} onClick={() => onChoose?.(id)}
            className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors ${look}`}>
            <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${id === chosen && !reveal ? 'border-transparent bg-primary text-white' : 'border-muted text-ink'}`}>
              {reveal && (right || id === chosen) ? <Icon name={right ? 'check' : 'close'} size={13} /> : LETTERS[i]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-medium">{option.text}</span>
              {reveal && <span className={`mt-1 block text-xs ${right ? 'text-live' : id === chosen ? 'text-danger' : 'text-muted'}`}>{option.rationale}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Explanation({ question }: { question: Question }) {
  const { explain, openLab } = useStore.getState();
  return (
    <div aria-live="polite" className="mt-4 rounded-lg border border-line bg-surface-1 p-4 select-text">
      <h2 className="flex items-center gap-2 text-sm font-bold"><Icon name="bulb" className="text-accent" />Step by step</h2>
      <p className="mt-1 text-sm">{question.explanation}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button icon="academy" onClick={() => explain(question.lessonId)}>Review in PLC Academy</Button>
        {question.relatedLab && <Button variant="ghost" icon="code" onClick={() => openLab(question.relatedLab!)}>Open Experiment {question.relatedLab}</Button>}
      </div>
    </div>
  );
}

function Results({ session }: { session: Session }) {
  const [shown, setShown] = useState<'missed' | 'all'>('missed');
  const project = useStore((s) => s.project);
  const { startExam, closeSession, openLab, openExam, show } = useStore.getState();
  const { exam, mode } = session;
  const graded = mode === 'graded';
  // Study can end at any time, so only the answered questions are shown.
  const items = session.items.filter((i) => graded || session.answers[i.question]);
  const result = grade({ ...session, items });
  const missed = project.exams[exam]?.missed.length ?? 0;
  const list = items.filter((i) => shown === 'all' || result.missed.includes(i.question));
  const next = UNITS[exam];
  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-line bg-surface-elevated p-6 shadow-card">
        <div className={`flex items-center gap-4 rounded-lg p-4 ${result.passed ? 'bg-live-soft text-live' : 'bg-warn-soft text-warn'}`}>
          <Icon name={result.passed ? 'trophy' : 'target'} size={40} className={result.passed ? 'celebrate' : ''} />
          <div className="flex-1">
            <h1 className="text-xl font-black">{graded ? (result.passed ? 'Exam passed!' : 'Not passed yet') : `${MODE_NAMES[mode]} finished`}</h1>
            <p className="text-sm">{result.correct} of {result.total} correct in {clock(session.seconds)}{graded && ` · ${PASS_PERCENT}% needed to pass`}</p>
          </div>
          <strong className="text-4xl tabular-nums">{result.percent}%</strong>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {missed > 0 && <Button size="md" variant={result.passed ? 'default' : 'primary'} icon="refresh" onClick={() => startExam('drill')}>Retake Missed Questions ({missed})</Button>}
          <Button size="md" onClick={closeSession}>Back to the start of this exam</Button>
          {exam === FINAL_EXAM ? <Button className="ml-auto" size="md" iconEnd="arrow-right" onClick={() => show('home')}>Back to the roadmap</Button>
            : <Button className="ml-auto" size="md" variant={result.passed ? 'primary' : 'default'} iconEnd="arrow-right" onClick={() => (next ? openLab(next.first) : openExam(FINAL_EXAM))}>
                {next ? `Continue to Unit ${exam + 1}` : 'Continue to the Final Exam'}
              </Button>}
        </div>
      </section>
      <div className="grid grid-cols-[1.4fr_1fr] items-start gap-5">
        <Mastery title="By topic" rows={result.topics.map((t) => ({ ...t, name: t.topic }))} />
        <Mastery title="By level" rows={result.blooms} />
      </div>
      <section>
        <div className="mb-3 flex items-center gap-3">
          <h2 className="text-lg font-bold">Review</h2>
          <Segmented label="Questions to show" value={shown} onChange={setShown} options={[{ id: 'missed', label: `Missed Only (${result.missed.length})` }, { id: 'all', label: `All (${result.total})` }]} />
        </div>
        {list.length === 0 && <p className="text-sm text-muted">Nothing was missed. Well done!</p>}
        <div className="space-y-3">
          {list.map(({ question, options }) => {
            const q = questionById(question)!;
            const right = session.answers[question] === q.correctId;
            return (
              <details key={question} className="rounded-xl border border-line bg-surface-elevated p-4 shadow-card">
                <summary className="cursor-pointer text-sm font-semibold">
                  <Icon name={right ? 'check-circle' : 'alert'} className={`mr-2 inline align-text-bottom ${right ? 'text-live' : 'text-danger'}`} />
                  <span className="sr-only">{right ? 'Correct: ' : session.answers[question] ? 'Wrong: ' : 'Not answered: '}</span>{q.prompt}
                </summary>
                {!session.answers[question] && <p className="mt-2 text-xs text-warn">You did not answer this question.</p>}
                {q.visual && <QuestionVisual visual={q.visual} />}
                <Options question={q} order={options} chosen={session.answers[question]} reveal />
                <Explanation question={q} />
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}

type MasteryRow = Pick<Grade, 'correct' | 'total'> & { name: string; lessonId?: Grade['topics'][number]['lessonId'] };

function Mastery({ title, rows }: { title: string; rows: MasteryRow[] }) {
  return (
    <section className="rounded-xl border border-line bg-surface-elevated p-4 shadow-card">
      <h2 className="text-[15px] font-bold">{title}</h2>
      <ul className="mt-2 space-y-3">
        {rows.map(({ name, correct, total, lessonId }) => (
          <li key={name}>
            <div className="mb-1 flex items-center gap-2 text-xs"><span className="flex-1 font-medium">{name}</span><span className="text-muted">{correct} / {total}</span>
              {lessonId && <Button variant="ghost" icon="academy" aria-label={`Study ${name}`} onClick={() => useStore.getState().explain(lessonId)}>Study</Button>}
            </div>
            <ProgressBar value={correct} max={total} label={name} done={correct === total} />
          </li>
        ))}
      </ul>
    </section>
  );
}
