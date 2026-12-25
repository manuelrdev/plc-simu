import { useEffect, useRef, useSyncExternalStore } from 'react';
import { labById } from '../labs';
import { openProject, saveProject } from '../files';
import { LadderPane } from '../ladder/LadderPane';
import { RelayTrainer } from '../scenes/RelayTrainer';
import { isWorkspace, useStore } from '../store';
import { AcademyDrawer, AcademyPage } from './Academy';
import { ExamView } from './ExamView';
import { Guide } from './Guide';
import { HomeScreen } from './HomeScreen';
import { MachinePane } from './MachinePane';
import { OnboardingTour } from './OnboardingTour';
import { SettingsModal } from './SettingsModal';
import { TopBar } from './TopBar';

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const watchSystem = (changed: () => void) => {
  systemDark.addEventListener('change', changed);
  return () => systemDark.removeEventListener('change', changed);
};

export function App() {
  const view = useStore((s) => s.view);
  const theme = useStore((s) => s.settings.theme);
  const { settingsOpen, tourOpen, helpOpen } = useStore.getState();
  useStore((s) => `${s.settingsOpen} ${s.tourOpen} ${s.helpOpen}`);
  const system = useSyncExternalStore(watchSystem, () => systemDark.matches);
  const dark = theme === 'system' ? system : theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex h-full flex-col">
      <TopBar dark={dark} />
      {view === 'home' && <HomeScreen />}
      {view === 'academy' && <AcademyPage />}
      {isWorkspace(view) && <Workspace />}
      {view === 'exam' && <ExamView />}
      {helpOpen && <AcademyDrawer />}
      {settingsOpen && <SettingsModal />}
      {tourOpen && <OnboardingTour />}
      <Notice />
    </div>
  );
}

function Workspace() {
  const lab = labById(useStore((s) => s.labId));
  const resets = useStore((s) => s.resets);
  const guideOpen = useStore((s) => s.guideOpen);
  return (
    <div className="flex min-h-0 flex-1">
      {lab.kind === 'relay' ? (
        <RelayTrainer key={`relay-${lab.id}`} />
      ) : (
        <>
          <LadderPane key={`ladder-${lab.id}`} />
          <MachinePane key={`machine-${lab.id}`} lab={lab} />
        </>
      )}
      {guideOpen && <Guide key={`guide-${lab.id}-${resets}`} lab={lab} />}
    </div>
  );
}

function onKey(e: KeyboardEvent): void {
  if (document.querySelector('dialog[open]')) return;
  const command = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();
  if (command && (key === 's' || key === 'o')) {
    e.preventDefault();
    // Leaving the field first commits what was typed into it.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    void (key === 's' ? saveProject : openProject)();
    return;
  }
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  const { view, undo, redo, select, removeSelection } = useStore.getState();
  if (!isWorkspace(view)) return;
  if (command && key === 'z') (e.shiftKey ? redo : undo)();
  else if (command && key === 'y') redo();
  else if (key === 'escape') select(null);
  else if (key === 'delete' || key === 'backspace') removeSelection();
  else return;
  e.preventDefault();
}

/** Short message at the bottom. As a popover it also shows above an open dialog. */
function Notice() {
  const notice = useStore((s) => s.notice);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!notice) return;
    const element = box.current!;
    element.showPopover();
    const timer = setTimeout(() => useStore.setState({ notice: null }), 5000);
    return () => {
      clearTimeout(timer);
      element.hidePopover();
    };
  }, [notice]);
  return (
    <div ref={box} popover="manual" role="status"
      className={`fixed inset-auto bottom-4 left-1/2 m-0 max-w-xl -translate-x-1/2 rounded-lg border px-4 py-2.5 font-medium shadow-float ${
        notice?.error ? 'border-danger bg-danger-soft text-danger' : 'border-line bg-surface-elevated text-ink'}`}>
      {notice?.text}
    </div>
  );
}
