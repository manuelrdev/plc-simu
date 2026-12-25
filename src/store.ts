import { create } from 'zustand';
import { LESSONS, type Topic } from './academy/topics';
import { normalizeAddress } from './engine/address';
import { newInstr, newRung, OPS, type Op, type Rung } from './engine/instructions';
import type { PlcMode } from './engine/plc';
import { validate, type Issue } from './engine/validate';
import { EXAMS } from './exams';
import { record, startSession, type ExamMode, type Session } from './exams/engine';
import type { OptionId } from './exams/types';
import { isSandbox, labById, LABS } from './labs';
import type { PlcLab } from './labs/types';
import * as edit from './ladder/edit';
import { emptyProject, emptyWork, isStarted, parseProject, serialize, type Project, type Work } from './project';
import { parseSettings, type Settings } from './settings';
import { solveRelay, type RelayInputs, type RelayState, type Wire } from './sim/relay';
import { scanReport, snapshot, type ScanReport } from './sim/scan-report';
import { SCAN_MS, Simulation } from './sim/simulation';

export type Selection =
  | { type: 'nodes'; ids: string[] }
  | { type: 'slot'; slot: edit.Slot }
  | { type: 'rung'; id: string }
  | null;

/** Something being dragged: a new instruction from the palette, or one already on a rung. */
export type Drag = { op: Op } | { nodeId: string; op: Op };

/** Screens of the app. A free workspace is a lab without tests. */
export type View = 'home' | 'lab' | 'sandbox' | 'academy' | 'exam';

/** The machine is on screen. */
export const isWorkspace = (view: View): boolean => view === 'lab' || view === 'sandbox';

/** The file that Save writes to. */
interface ProjectRef {
  name: string;
  /** In the projects folder, so it can be written without asking again. */
  inProjects: boolean;
}

interface State {
  view: View;
  settingsOpen: boolean;
  tourOpen: boolean;
  /** Academy drawer over the workspace, and what it shows. */
  helpOpen: boolean;
  topic: Topic;
  settings: Settings;

  labId: number;
  work: Work;
  project: Project;
  /** The project as it was last written to or read from a file. */
  savedProject: Project | null;
  /** Counts resets, so the lab guide forgets its open hints and test results. */
  resets: number;
  file: ProjectRef | null;
  past: Work[];
  future: Work[];
  selection: Selection;
  drag: Drag | null;

  /** Live machine for the current PLC lab. It mutates in place; `frame` tells the UI to look again. */
  sim: Simulation | null;
  frame: number;
  mode: PlcMode;
  speed: number;
  issues: Issue[] | null;
  /** What the last STEP changed. */
  report: ScanReport | null;

  relayInputs: RelayInputs;
  relay: RelayState;

  /** The exam on screen. */
  examId: number;
  /** The sitting in progress or just finished. It waits while other screens are open. */
  session: Session | null;

  guideOpen: boolean;
  notice: { text: string; error: boolean } | null;

  /** Open an experiment or a free workspace. */
  openLab(id: number): void;
  show(view: 'home' | 'academy'): void;
  /** Explain something: in a drawer over the workspace, or on the Academy page. */
  explain(topic?: Topic): void;
  closeHelp(): void;
  setSettingsOpen(open: boolean): void;
  setTourOpen(open: boolean): void;
  configure(settings: Partial<Settings>): void;
  change(work: Partial<Work>): boolean;
  undo(): void;
  redo(): void;
  select(selection: Selection): void;
  setDrag(drag: Drag | null): void;

  insert(op: Op, slot?: edit.Slot, args?: string[]): void;
  move(id: string, slot: edit.Slot): void;
  addRung(): void;
  addBranch(): void;
  duplicateRung(): void;
  shiftRung(by: 1 | -1): void;
  removeSelection(): void;

  setMode(mode: 'PROG' | 'RUN' | 'STEP'): void;
  step(scans: number): void;
  verify(): Issue[];
  setSpeed(speed: number): void;
  setRelayInputs(inputs: Partial<RelayInputs>): void;
  setWires(wires: Wire[]): void;

  toggleGuide(): void;
  notify(text: string, error?: boolean): void;
  toggleStep(step: number): void;
  markPassed(): void;

  openExam(id: number): void;
  startExam(mode: ExamMode): void;
  /** Move around in the exam, flag a question or count the time. */
  updateSession(changes: Partial<Session>): void;
  answer(question: string, option: OptionId): void;
  /** Grade the sitting and add it to the record. */
  finishExam(): void;
  /** Close the results and go back to the start page of the exam. */
  closeSession(): void;
  resetExams(): void;

  /** Start all 20 experiments over. The sandboxes and the exam results are kept. */
  resetLabs(): void;
  /** Replace the project. Throws when the text is not a project. */
  loadProject(text: string, file: ProjectRef | null): void;
  markSaved(project: Project, file: ProjectRef): void;
  newProject(): void;
}

const STORAGE = {
  project: 'plc-simu.project',
  file: 'plc-simu.file',
  lab: 'plc-simu.lab',
  settings: 'plc-simu.settings',
  /** Version 1 kept only the theme. */
  oldTheme: 'plc-simu.theme',
};
const UNDO_LIMIT = 100;
const RELAY_REST: RelayInputs = { power: true, s1: false, s2: false };

const withWork = (project: Project, labId: number, work: Work): Project => ({ ...project, labs: { ...project.labs, [labId]: work } });

const createSim = (labId: number): Simulation | null => {
  const lab = labById(labId);
  return lab.kind === 'plc' ? new Simulation(lab) : null;
};

/** Everything that starts fresh when a lab opens. */
function openWork(labId: number, project: Project) {
  const work = project.labs[labId] ?? emptyWork();
  return {
    labId,
    work,
    past: [],
    future: [],
    selection: null,
    sim: createSim(labId),
    mode: 'PROG' as const,
    issues: null,
    report: null,
    relayInputs: RELAY_REST,
    relay: solveRelay(work.wires, RELAY_REST, false),
  };
}

/** Read one stored value. Damaged storage counts as empty. */
function restore<T>(key: string, read: (text: string) => T, fallback: T): T {
  try {
    const text = localStorage.getItem(key);
    return text === null ? fallback : read(text);
  } catch {
    return fallback;
  }
}

const initialProject = restore(STORAGE.project, parseProject, emptyProject());
const initialFile = restore<{ file: ProjectRef | null; dirty: boolean }>(
  STORAGE.file,
  (text) => {
    const { name, inProjects, dirty } = JSON.parse(text);
    return typeof name === 'string' ? { file: { name, inProjects: inProjects === true }, dirty: dirty !== false } : { file: null, dirty: true };
  },
  { file: null, dirty: true },
);
const initialSettings = parseSettings(localStorage.getItem(STORAGE.settings), localStorage.getItem(STORAGE.oldTheme));

export const useStore = create<State>()((set, get) => {
  /** Record an undo step and apply new work. */
  const apply = (work: Work, selection: Selection = get().selection) =>
    set((s) => ({
      work,
      selection,
      past: [...s.past.slice(1 - UNDO_LIMIT), s.work],
      future: [],
      issues: null,
      project: withWork(s.project, s.labId, work),
    }));

  const travel = (from: 'past' | 'future', to: 'past' | 'future') => {
    const s = get();
    const work = s[from][s[from].length - 1];
    if (!work || !editable()) return;
    set({
      work,
      selection: null,
      issues: null,
      project: withWork(s.project, s.labId, work),
      [from]: s[from].slice(0, -1),
      [to]: [...s[to], s.work],
    });
    refreshRelay();
  };

  const editable = (): boolean => {
    if (get().mode === 'PROG') return true;
    get().notify('Switch to PROGRAM mode to edit the ladder.', true);
    return false;
  };

  const editRungs = (rungs: Rung[] | null, selection?: Selection) => {
    if (rungs) apply({ ...get().work, rungs }, selection);
  };

  const refreshRelay = () =>
    set((s) => ({ relay: solveRelay(s.work.wires, s.relayInputs, s.relay.coil) }));

  /** The rung that holds the current selection. */
  const currentRung = (): Rung | null => {
    const { selection, work } = get();
    if (!selection) return null;
    if (selection.type === 'nodes') return edit.rungOf(work.rungs, selection.ids[0]);
    const id = selection.type === 'rung' ? selection.id : selection.slot.rungId;
    return work.rungs.find((r) => r.id === id) ?? null;
  };

  return {
    view: 'home',
    settingsOpen: false,
    tourOpen: !initialSettings.tourSeen,
    helpOpen: false,
    topic: LESSONS[0].id,
    settings: initialSettings,
    project: initialProject,
    savedProject: initialFile.dirty ? null : initialProject,
    resets: 0,
    file: initialFile.file,
    ...openWork(labById(restore(STORAGE.lab, Number, 1)).id, initialProject),
    drag: null,
    frame: 0,
    speed: initialSettings.speed,
    examId: EXAMS[0].id,
    session: null,
    guideOpen: true,
    notice: null,

    openLab: (id) =>
      set((s) => ({
        view: isSandbox(id) ? 'sandbox' : 'lab',
        helpOpen: false,
        // Coming back to the same lab finds the machine as it was left.
        ...(id === s.labId ? {} : openWork(id, s.project)),
      })),
    show: (view) => set({ view, helpOpen: false }),
    explain: (topic = get().topic) =>
      set((s) => ({ topic, ...(isWorkspace(s.view) || s.view === 'exam' ? { helpOpen: true } : { view: 'academy' as const }) })),
    closeHelp: () => set({ helpOpen: false }),
    setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    setTourOpen: (tourOpen) => set({ tourOpen }),
    configure: (changes) => set((s) => ({ settings: { ...s.settings, ...changes }, speed: changes.speed ?? s.speed })),
    change: (changes) => {
      if (!editable()) return false;
      apply({ ...get().work, ...changes });
      return true;
    },
    undo: () => travel('past', 'future'),
    redo: () => travel('future', 'past'),
    select: (selection) => set({ selection }),
    setDrag: (drag) => set({ drag }),

    insert: (op, at, args) => {
      if (!editable()) return;
      const { work, selection } = get();
      const { output } = OPS[op];
      let { rungs } = work;
      let slot = at ?? null;
      if (!slot && selection?.type === 'slot') slot = selection.slot;
      if (!slot && selection?.type === 'nodes') slot = edit.slotAfter(rungs, selection.ids[selection.ids.length - 1]);
      if (!slot) {
        let rung = currentRung() ?? rungs[rungs.length - 1];
        if (!rung) {
          rung = newRung();
          rungs = [rung];
        }
        slot = edit.defaultSlot(rung, output);
      }
      const node = newInstr(op, args);
      editRungs(edit.insertNode(rungs, slot, node), { type: 'nodes', ids: [node.id] });
    },
    move: (id, slot) => {
      if (editable()) editRungs(edit.moveNode(get().work.rungs, id, slot), { type: 'nodes', ids: [id] });
    },
    addRung: () => {
      if (!editable()) return;
      const { rungs } = get().work;
      const after = currentRung();
      const rung = newRung();
      editRungs(rungs.toSpliced(after ? rungs.indexOf(after) + 1 : rungs.length, 0, rung), { type: 'rung', id: rung.id });
    },
    addBranch: () => {
      if (!editable()) return;
      const { selection, work, notify } = get();
      let result = null;
      if (selection?.type === 'slot' && selection.slot.branchId) result = edit.addPath(work.rungs, selection.slot.branchId);
      if (selection?.type === 'nodes') {
        const node = edit.findNode(work.rungs, selection.ids[0]);
        result =
          node?.kind === 'branch' && selection.ids.length === 1
            ? edit.addPath(work.rungs, node.id)
            : edit.wrapInBranch(work.rungs, selection.ids);
      }
      if (result) editRungs(result.rungs, { type: 'slot', slot: result.slot });
      else notify('Select the instruction to branch around first. Shift-click selects several in a row.', true);
    },
    duplicateRung: () => {
      const rung = currentRung();
      if (!rung || !editable()) return;
      const { rungs } = get().work;
      const copy = edit.duplicateRung(rung);
      editRungs(rungs.toSpliced(rungs.indexOf(rung) + 1, 0, copy), { type: 'rung', id: copy.id });
    },
    shiftRung: (by) => {
      const rung = currentRung();
      if (!rung || !editable()) return;
      const { rungs } = get().work;
      const from = rungs.indexOf(rung);
      const to = from + by;
      if (to >= 0 && to < rungs.length) editRungs(rungs.toSpliced(from, 1).toSpliced(to, 0, rung));
    },
    removeSelection: () => {
      const { selection, work } = get();
      if (!selection || !editable()) return;
      if (selection.type === 'nodes') editRungs(edit.removeNodes(work.rungs, selection.ids), null);
      else if (selection.type === 'rung') editRungs(work.rungs.filter((r) => r.id !== selection.id), null);
      else editRungs(edit.removePath(work.rungs, selection.slot), null);
    },

    verify: () => {
      const lab = labById(get().labId) as PlcLab;
      const wired = new Set([...lab.inputs, ...lab.outputs].map((p) => p.address));
      const issues = validate(get().work.rungs, wired);
      set({ issues });
      return issues;
    },
    setMode: (mode) => {
      const { sim, verify, notify, work } = get();
      if (!sim || mode === sim.plc.mode) return;
      if (mode === 'PROG') sim.plc.stop();
      else if (sim.plc.running) sim.plc.mode = mode;
      else {
        const errors = verify().filter((i) => i.level === 'error').length;
        if (errors) {
          notify(`Fix ${errors === 1 ? '1 error' : `${errors} errors`} before running. See the Verify tab.`, true);
          return;
        }
        sim.plc.start(work.rungs, mode);
      }
      set({ mode, selection: null, notice: null, report: null });
    },
    step: (scans) => {
      const { sim, work } = get();
      if (sim?.plc.mode !== 'STEP') return;
      const before = snapshot(sim.plc.mem);
      for (let i = 0; i < scans && sim.plc.running; i++) sim.tick();
      set({ report: scanReport(before, sim.plc, work.rungs) });
    },
    setSpeed: (speed) => set({ speed }),
    setRelayInputs: (inputs) => {
      set((s) => ({ relayInputs: { ...s.relayInputs, ...inputs } }));
      refreshRelay();
    },
    setWires: (wires) => {
      apply({ ...get().work, wires });
      refreshRelay();
    },

    toggleGuide: () => set((s) => ({ guideOpen: !s.guideOpen })),
    notify: (text, error = false) => set({ notice: { text, error } }),
    toggleStep: (step) =>
      set(({ project, labId }) => {
        const done = project.steps[labId] ?? [];
        const next = done.includes(step) ? done.filter((n) => n !== step) : [...done, step];
        return { project: { ...project, steps: { ...project.steps, [labId]: next } } };
      }),
    markPassed: () =>
      set(({ project, labId }) =>
        project.passed.includes(labId) || isSandbox(labId) ? {} : { project: { ...project, passed: [...project.passed, labId] } }),

    openExam: (examId) => set({ view: 'exam', examId, helpOpen: false }),
    startExam: (mode) => set((s) => ({ session: startSession(s.examId, mode, Math.random, s.project.exams[s.examId]?.missed) })),
    updateSession: (changes) => set((s) => ({ session: s.session && { ...s.session, ...changes } })),
    answer: (question, option) =>
      set(({ session }) => {
        if (!session || session.finished) return {};
        // Outside a graded exam the explanation is shown at once, so the first answer counts.
        if (session.mode !== 'graded' && session.answers[question]) return {};
        return { session: { ...session, answers: { ...session.answers, [question]: option } } };
      }),
    finishExam: () =>
      set(({ project, session }) => {
        if (!session || session.finished) return {};
        const exams = { ...project.exams, [session.exam]: record(project.exams[session.exam], session) };
        return { project: { ...project, exams }, session: { ...session, finished: true } };
      }),
    closeSession: () => set({ session: null }),
    resetExams: () => set((s) => ({ project: { ...s.project, exams: {} }, session: null })),

    resetLabs: () =>
      set((s) => {
        const sandboxes = Object.entries(s.project.labs).filter(([id]) => isSandbox(Number(id)));
        const project: Project = { ...emptyProject(), labs: Object.fromEntries(sandboxes), exams: s.project.exams };
        const working = isWorkspace(s.view);
        return {
          project,
          // Let go of the file, so the next Save cannot overwrite the old work by accident.
          savedProject: null,
          file: null,
          resets: s.resets + 1,
          ...(working && isSandbox(s.labId) ? {} : openWork(working ? s.labId : LABS[0].id, project)),
        };
      }),
    loadProject: (text, file) => {
      const project = parseProject(text);
      set((s) => ({ project, savedProject: file && project, file, session: null, ...openWork(s.labId, project) }));
    },
    markSaved: (savedProject, file) => set({ savedProject, file }),
    newProject: () => {
      const project = emptyProject();
      set({ project, savedProject: project, file: null, session: null, ...openWork(1, project) });
    },
  };
});

/** There is work that no file has yet. */
export const hasUnsavedWork = ({ project, savedProject }: Pick<State, 'project' | 'savedProject'>): boolean =>
  project !== savedProject && (Object.values(project.labs).some(isStarted) || project.passed.length > 0 || Object.keys(project.exams).length > 0);

/** The experiment to go on with: the last one opened, or the first that has not passed. */
export function nextLab({ project, labId }: Pick<State, 'project' | 'labId'>): number {
  if (!isSandbox(labId) && !project.passed.includes(labId)) return labId;
  return LABS.find((l) => !project.passed.includes(l.id))?.id ?? LABS[0].id;
}

/** Symbol for an address: the student's own, or the lab's I/O label. */
export function symbolFor(address: string, labId: number, symbols: Record<string, string>): string {
  const key = normalizeAddress(address);
  if (symbols[key] !== undefined) return symbols[key];
  const lab = labById(labId);
  if (lab.kind !== 'plc') return '';
  return [...lab.inputs, ...lab.outputs, ...(lab.data ?? [])].find((p) => p.address === key)?.symbol ?? '';
}

/** Keep the student's work across restarts without an explicit save. */
useStore.subscribe((s, before) => {
  if (s.project !== before.project) localStorage.setItem(STORAGE.project, serialize(s.project));
  if (s.project !== before.project || s.savedProject !== before.savedProject || s.file !== before.file) {
    localStorage.setItem(STORAGE.file, JSON.stringify({ ...s.file, dirty: s.project !== s.savedProject }));
  }
  if (s.settings !== before.settings) localStorage.setItem(STORAGE.settings, JSON.stringify(s.settings));
  if (s.labId !== before.labId) localStorage.setItem(STORAGE.lab, String(s.labId));
});

/** Drive the simulation in real time, and tell the UI once per display frame. */
export function startLoop(): void {
  let last = performance.now();
  let owed = 0;
  const frame = (now: number) => {
    const { sim, speed, mode, view } = useStore.getState();
    // After a pause such as a hidden window, resume from now instead of catching up.
    owed += Math.min(now - last, 100) * speed;
    last = now;
    if (!isWorkspace(view)) owed = 0;
    else if (sim) {
      if (sim.plc.mode === 'STEP') owed = 0;
      for (; owed >= SCAN_MS; owed -= SCAN_MS) sim.tick();
      useStore.setState((s) => ({ frame: s.frame + 1, mode: sim.plc.mode }));
      if (sim.plc.mode === 'FAULT' && mode !== 'FAULT') useStore.getState().notify(`Processor fault ${sim.plc.fault}`, true);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
