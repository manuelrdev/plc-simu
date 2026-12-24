import { create } from 'zustand';
import { normalizeAddress } from './engine/address';
import { newInstr, newRung, OPS, type Op, type Rung } from './engine/instructions';
import type { PlcMode } from './engine/plc';
import { validate, type Issue } from './engine/validate';
import { labById } from './labs';
import type { PlcLab } from './labs/types';
import * as edit from './ladder/edit';
import { emptyWork, parseProject, serialize, type Project, type Work } from './project';
import { solveRelay, type RelayInputs, type RelayState, type Wire } from './sim/relay';
import { SCAN_MS, Simulation } from './sim/simulation';

export type Selection =
  | { type: 'nodes'; ids: string[] }
  | { type: 'slot'; slot: edit.Slot }
  | { type: 'rung'; id: string }
  | null;

/** Something being dragged: a new instruction from the palette, or one already on a rung. */
export type Drag = { op: Op } | { nodeId: string; op: Op };

interface State {
  labId: number;
  work: Work;
  project: Project;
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

  relayInputs: RelayInputs;
  relay: RelayState;

  theme: 'light' | 'dark';
  guideOpen: boolean;
  notice: { text: string; error: boolean } | null;

  openLab(id: number): void;
  change(work: Partial<Work>): boolean;
  undo(): void;
  redo(): void;
  select(selection: Selection): void;
  setDrag(drag: Drag | null): void;

  insert(op: Op, slot?: edit.Slot): void;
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

  setTheme(theme: 'light' | 'dark'): void;
  toggleGuide(): void;
  notify(text: string, error?: boolean): void;
  loadProject(text: string): void;
  newProject(): void;
}

const STORAGE = { project: 'plc-simu.project', lab: 'plc-simu.lab', theme: 'plc-simu.theme' };
const UNDO_LIMIT = 100;
const RELAY_REST: RelayInputs = { power: true, s1: false, s2: false };

const createSim = (labId: number): Simulation | null => {
  const lab = labById(labId);
  return lab.kind === 'plc' ? new Simulation(lab) : null;
};

/** Everything that starts fresh when a lab opens. */
function openWork(labId: number, project: Project) {
  const work = project[labId] ?? emptyWork();
  return {
    labId,
    work,
    past: [],
    future: [],
    selection: null,
    sim: createSim(labId),
    mode: 'PROG' as const,
    issues: null,
    relayInputs: RELAY_REST,
    relay: solveRelay(work.wires, RELAY_REST, false),
  };
}

function restore(): { labId: number; project: Project } {
  try {
    const saved = localStorage.getItem(STORAGE.project);
    return { labId: labById(Number(localStorage.getItem(STORAGE.lab))).id, project: saved ? parseProject(saved) : {} };
  } catch {
    return { labId: 1, project: {} };
  }
}

const initial = restore();
/** Follow the system until the student picks a theme. */
const startsDark =
  (localStorage.getItem(STORAGE.theme) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';

export const useStore = create<State>()((set, get) => {
  /** Record an undo step and apply new work. */
  const apply = (work: Work, selection: Selection = get().selection) =>
    set((s) => ({
      work,
      selection,
      past: [...s.past.slice(1 - UNDO_LIMIT), s.work],
      future: [],
      issues: null,
      project: { ...s.project, [s.labId]: work },
    }));

  const travel = (from: 'past' | 'future', to: 'past' | 'future') => {
    const s = get();
    const work = s[from][s[from].length - 1];
    if (!work || !editable()) return;
    set({
      work,
      selection: null,
      issues: null,
      project: { ...s.project, [s.labId]: work },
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
    project: initial.project,
    ...openWork(initial.labId, initial.project),
    drag: null,
    frame: 0,
    speed: 1,
    theme: startsDark ? 'dark' : 'light',
    guideOpen: true,
    notice: null,

    openLab: (id) => set((s) => openWork(id, s.project)),
    change: (changes) => {
      if (!editable()) return false;
      apply({ ...get().work, ...changes });
      return true;
    },
    undo: () => travel('past', 'future'),
    redo: () => travel('future', 'past'),
    select: (selection) => set({ selection }),
    setDrag: (drag) => set({ drag }),

    insert: (op, at) => {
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
      const node = newInstr(op);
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
      set({ mode, selection: null, notice: null });
    },
    step: (scans) => {
      const { sim } = get();
      if (sim?.plc.mode !== 'STEP') return;
      for (let i = 0; i < scans && sim.plc.running; i++) sim.tick();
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

    setTheme: (theme) => {
      localStorage.setItem(STORAGE.theme, theme);
      set({ theme });
    },
    toggleGuide: () => set((s) => ({ guideOpen: !s.guideOpen })),
    notify: (text, error = false) => set({ notice: { text, error } }),
    loadProject: (text) => {
      try {
        const project = parseProject(text);
        set((s) => ({ project, ...openWork(s.labId, project) }));
        get().notify('Project opened.');
      } catch (error) {
        get().notify((error as Error).message, true);
      }
    },
    newProject: () => {
      set((s) => ({ project: {}, ...openWork(s.labId, {}) }));
      get().notify('Started a new project.');
    },
  };
});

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
  if (s.labId !== before.labId) localStorage.setItem(STORAGE.lab, String(s.labId));
});

/** Drive the simulation in real time, and tell the UI once per display frame. */
export function startLoop(): void {
  let last = performance.now();
  let owed = 0;
  const frame = (now: number) => {
    const { sim, speed, mode } = useStore.getState();
    // After a pause such as a hidden window, resume from now instead of catching up.
    owed += Math.min(now - last, 100) * speed;
    last = now;
    if (sim) {
      if (sim.plc.mode === 'STEP') owed = 0;
      for (; owed >= SCAN_MS; owed -= SCAN_MS) sim.tick();
      useStore.setState((s) => ({ frame: s.frame + 1, mode: sim.plc.mode }));
      if (sim.plc.mode === 'FAULT' && mode !== 'FAULT') useStore.getState().notify(`Processor fault ${sim.plc.fault}`, true);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
