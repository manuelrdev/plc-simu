import { useEffect, useState, type ReactNode } from 'react';
import type { ProjectFile } from '../../electron/api';
import { topicName } from '../academy/topics';
import { desktop } from '../bridge';
import { newProject, openProject, openProjectsFolder, openRecent } from '../files';
import { EXAMS, FINAL_EXAM, QUESTIONS } from '../exams';
import { examPassed, PASS_PERCENT } from '../exams/engine';
import { LABS, MILESTONE, UNITS } from '../labs';
import { SANDBOXES } from '../labs/sandbox';
import type { Lab, RigKind } from '../labs/types';
import { isStarted, type Project } from '../project';
import { nextLab, useStore } from '../store';
import { Badge, Button, ProgressBar } from './controls';
import { Icon, type IconName } from './icons';

const MACHINES: Record<RigKind | 'relay', { name: string; icon: IconName }> = {
  relay: { name: 'Relay panel', icon: 'relay' },
  trainer: { name: 'I/O trainer', icon: 'trainer' },
  conveyor: { name: 'Conveyor', icon: 'belt' },
  tank: { name: 'Tank', icon: 'tank' },
  gameshow: { name: 'Game show', icon: 'trophy' },
  pumps: { name: 'Pumps', icon: 'pump' },
  stopwatch: { name: 'Stopwatch', icon: 'clock' },
  strobe: { name: 'Strobes', icon: 'bolt' },
  highway: { name: 'Highway', icon: 'car' },
  traffic: { name: 'Intersection', icon: 'signal' },
};
const machineOf = (lab: Lab) => MACHINES[lab.kind === 'relay' ? 'relay' : lab.rig];

type Status = 'passed' | 'started' | 'new';
const statusOf = (project: Project, id: number): Status =>
  project.passed.includes(id) ? 'passed' : isStarted(project.labs[id]) || project.steps[id]?.length ? 'started' : 'new';

export function HomeScreen() {
  const project = useStore((s) => s.project);
  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-5 px-6 py-6">
        <Welcome project={project} />
        <div className="grid grid-cols-[1.4fr_1fr] gap-4">
          <SandboxCard />
          <FilesCard />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <LinkCard icon="academy" title="PLC Academy" text="Short lessons with live circuits, and a dictionary of all 25 instructions."
            onClick={() => useStore.getState().show('academy')} />
          <LinkCard icon="exam" title="Unit Mastery Exams" text={`${QUESTIONS.length} questions in five unit exams, and a final exam.`}
            onClick={() => useStore.getState().openExam(EXAMS.find((e) => !examPassed(project.exams[e.id]))?.id ?? FINAL_EXAM)} />
          <LinkCard icon="gear" title="Settings & GitHub updates" text="Theme, wiring style, study prompts, backups and new versions."
            onClick={() => useStore.getState().setSettingsOpen(true)} />
        </div>
        <section aria-labelledby="roadmap" className="space-y-4">
          <h2 id="roadmap" className="flex items-center gap-2 pt-1 text-lg font-bold"><Icon name="route" size={20} className="text-accent" />Guided labs 1–20</h2>
          {UNITS.map((unit, i) => <Unit key={unit.name} number={i + 1} unit={unit} project={project} />)}
          <section aria-label="Final exam" className="rounded-xl border border-line bg-surface-1 p-4"><ExamCard id={FINAL_EXAM} project={project} /></section>
        </section>
      </div>
    </main>
  );
}

function Welcome({ project }: { project: Project }) {
  const labId = useStore((s) => s.labId);
  const { openLab, setTourOpen } = useStore.getState();
  const next = nextLab({ project, labId });
  const unit = UNITS.findIndex((u) => next >= u.first && next <= u.last);
  const done = project.passed.length;
  const fresh = done === 0 && !LABS.some((l) => statusOf(project, l.id) !== 'new');
  const all = done === LABS.length;
  const exams = UNITS.filter((_, i) => examPassed(project.exams[i + 1])).length;

  return (
    <section className="grid grid-cols-[1.4fr_1fr] items-center gap-6 rounded-xl border border-line bg-surface-elevated p-6 shadow-card">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Welcome to PLC-SIMU</h1>
        <p className="mt-1 text-sm text-muted">EET 343 — Automation I: Industrial Controls (MicroLogix 1100 / RSLogix 500 Pro Trainer)</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {fresh ? (
            <Button variant="primary" size="lg" icon="play" onClick={() => openLab(1)}>Start Guided Introduction</Button>
          ) : (
            <Button variant="primary" size="lg" icon="play" onClick={() => openLab(next)}>{all ? 'Review' : 'Continue'} Experiment #{next}</Button>
          )}
          <Button size="lg" onClick={() => setTourOpen(true)}>How this app works</Button>
        </div>
      </div>
      <div className="rounded-lg border border-line bg-surface-1 p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <strong className="text-sm">{done} of {LABS.length} Labs Passed</strong>
          {all ? <Badge tone="gold" icon="trophy">Course complete</Badge> : <Badge tone="accent">Unit {unit + 1}</Badge>}
        </div>
        <ProgressBar value={done} max={LABS.length} label="Labs passed" done={all} />
        <strong className="mt-3 mb-2 block text-sm">{exams} of {UNITS.length} Unit Exams Passed</strong>
        <ProgressBar value={exams} max={UNITS.length} label="Unit exams passed" done={exams === UNITS.length} />
        <p className="mt-2 text-xs text-muted">{all ? 'You have passed every experiment.' : `Next: Experiment ${next}, ${LABS[next - 1].title}`}</p>
      </div>
    </section>
  );
}

function Card({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface-elevated p-4 shadow-card">
      <h2 className="flex items-center gap-2 text-[15px] font-bold"><Icon name={icon} size={19} className="text-accent" />{title}</h2>
      {children}
    </section>
  );
}

function SandboxCard() {
  return (
    <Card icon="code" title="Write PLC Code (Free Sandbox)">
      <p className="mt-1 text-muted">Pick a machine and program whatever you like. No goals and no tests. Your work is kept for each machine.</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {SANDBOXES.map((lab) => (
          <button key={lab.id} type="button" title={lab.objective} onClick={() => useStore.getState().openLab(lab.id)}
            className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 p-2.5 text-left text-xs font-semibold transition-colors hover:border-accent hover:text-accent">
            <Icon name={machineOf(lab).icon} size={20} className="text-accent" />
            {lab.title}
          </button>
        ))}
      </div>
    </Card>
  );
}

const when = (time: number): string => new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function FilesCard() {
  const [recent, setRecent] = useState<ProjectFile[]>([]);
  // Saving changes the list.
  const saved = useStore((s) => s.savedProject);
  useEffect(() => {
    let current = true;
    void desktop?.listProjects().then((files) => { if (current) setRecent(files); }, () => {});
    return () => { current = false; };
  }, [saved]);

  return (
    <Card icon="folder" title="Files & Folders">
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Button icon="file-plus" onClick={newProject}>New Project</Button>
        <Button icon="file" onClick={() => void openProject()}>Open Project File</Button>
        {desktop && <Button icon="folder" onClick={() => void openProjectsFolder()}>Open Projects Folder</Button>}
      </div>
      <h3 className="mt-3 text-xs font-bold text-muted">Recent files</h3>
      {recent.length > 0 ? (
        <ul className="mt-1 max-h-28 overflow-y-auto">
          {recent.map((f) => (
            <li key={f.name}>
              <button type="button" disabled={f.passed === null} onClick={() => void openRecent(f.name)}
                className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs enabled:hover:bg-accent-soft disabled:opacity-50">
                <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                <span className="text-muted">{when(f.modified)}</span>
                <Badge tone={f.passed ? 'live' : 'neutral'}>{f.passed === null ? 'Not readable' : `${f.passed} passed`}</Badge>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-muted">
          {desktop ? 'Projects that you save appear here.' : 'This browser keeps your work by itself. Use Save to download a copy.'}
        </p>
      )}
    </Card>
  );
}

function LinkCard({ icon, title, text, onClick }: { icon: IconName; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-line bg-surface-elevated p-4 text-left shadow-card transition-colors hover:border-accent">
      <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent"><Icon name={icon} size={22} /></span>
      <span className="min-w-0 flex-1">
        <strong className="block text-[15px]">{title}</strong>
        <span className="text-muted">{text}</span>
      </span>
      <Icon name="right" className="text-muted" />
    </button>
  );
}

function Unit({ number, unit, project }: { number: number; unit: (typeof UNITS)[number]; project: Project }) {
  const labs = LABS.filter((l) => l.id >= unit.first && l.id <= unit.last);
  const passed = labs.filter((l) => project.passed.includes(l.id)).length;
  return (
    <section aria-label={`Unit ${number}`} className="rounded-xl border border-line bg-surface-1 p-4">
      <div className="mb-3 flex items-center gap-3">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${passed === labs.length ? 'bg-live text-on-status' : 'bg-accent-soft text-accent'}`}>
          {passed === labs.length ? <Icon name="check" /> : number}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-bold">Unit {number}: {unit.name}</h3>
          <p className="text-xs text-muted">{unit.about}</p>
        </div>
        <span className="text-xs font-semibold text-muted">{passed} / {labs.length}</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {labs.map((lab) => <LabCard key={lab.id} lab={lab} status={statusOf(project, lab.id)} />)}
      </div>
      <div className="mt-3"><ExamCard id={number} project={project} /></div>
    </section>
  );
}

function ExamCard({ id, project }: { id: number; project: Project }) {
  const exam = EXAMS[id - 1];
  const result = project.exams[id];
  const passed = examPassed(result);
  return (
    <button type="button" data-exam={id} onClick={() => useStore.getState().openExam(id)}
      className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface-elevated p-3 text-left shadow-card transition-colors hover:border-accent">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-gold"><Icon name={id === FINAL_EXAM ? 'trophy' : 'exam'} size={20} /></span>
      <span className="min-w-0 flex-1">
        <strong className="block text-[13px]">{exam.title}</strong>
        <span className="text-xs text-muted">{exam.size} questions{id === FINAL_EXAM ? ' from all five units' : ''} · pass at {PASS_PERCENT}%</span>
      </span>
      {result?.attempts ? (
        <Badge tone={passed ? 'live' : 'warn'} icon={passed ? 'check-circle' : 'progress'}>{passed ? 'Passed' : 'Not passed yet'} · best {result.best}%</Badge>
      ) : (
        <Badge icon="circle">Not taken</Badge>
      )}
    </button>
  );
}

const STATUS = {
  passed: { tone: 'live', icon: 'check-circle', text: 'Passed Auto-Test' },
  started: { tone: 'warn', icon: 'progress', text: 'In Progress' },
  new: { tone: 'neutral', icon: 'circle', text: 'Not Started' },
} as const;

function LabCard({ lab, status }: { lab: Lab; status: Status }) {
  const machine = machineOf(lab);
  const { tone, icon, text } = STATUS[status];
  return (
    <button type="button" data-lab={lab.id} onClick={() => useStore.getState().openLab(lab.id)}
      className="flex flex-col gap-2 rounded-lg border border-line bg-surface-elevated p-3 text-left shadow-card transition-colors hover:border-accent">
      <span className="flex w-full items-start gap-2">
        <span className="font-mono text-lg leading-5 font-bold text-accent">{lab.id}</span>
        <span className="min-w-0 flex-1 text-[13px] leading-5 font-semibold">{lab.title}</span>
        {lab.id === MILESTONE && <Badge tone="gold" icon="trophy">Milestone</Badge>}
      </span>
      <span className="flex min-h-5 flex-wrap gap-1">
        {lab.teaches.length > 0 ? lab.teaches.map((topic) => <Badge key={topic} tone="accent">{topicName(topic)}</Badge>) : <span className="text-xs text-muted">Combines what you already know</span>}
      </span>
      <span className="mt-auto flex w-full flex-wrap items-center justify-between gap-1 pt-1">
        <Badge icon={machine.icon}>{machine.name}</Badge>
        <Badge tone={tone} icon={icon}>{text}</Badge>
      </span>
    </button>
  );
}
