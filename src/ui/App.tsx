import { useEffect, useRef } from 'react';
import { labById, LABS } from '../labs';
import { LadderPane } from '../ladder/LadderPane';
import { serialize } from '../project';
import { RelayTrainer } from '../scenes/RelayTrainer';
import { useStore } from '../store';
import { Button } from './controls';
import { Guide } from './Guide';
import { MachinePane } from './MachinePane';

export function App() {
  const labId = useStore((s) => s.labId);
  const theme = useStore((s) => s.theme);
  const guideOpen = useStore((s) => s.guideOpen);
  const lab = labById(labId);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex h-full flex-col">
      <Header />
      <div className="flex min-h-0 flex-1">
        {lab.kind === 'relay' ? (
          <RelayTrainer key={`relay-${lab.id}`} />
        ) : (
          <>
            <LadderPane key={`ladder-${lab.id}`} />
            <MachinePane key={`machine-${lab.id}`} lab={lab} />
          </>
        )}
        {guideOpen && <Guide key={`guide-${lab.id}`} lab={lab} />}
      </div>
      <Notice />
    </div>
  );
}

function onKey(e: KeyboardEvent): void {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  const { undo, redo, select, removeSelection } = useStore.getState();
  const command = e.metaKey || e.ctrlKey;
  const key = e.key.toLowerCase();
  if (command && key === 'z') (e.shiftKey ? redo : undo)();
  else if (command && key === 'y') redo();
  else if (key === 'escape') select(null);
  else if (key === 'delete' || key === 'backspace') removeSelection();
  else return;
  e.preventDefault();
}

function Header() {
  const labId = useStore((s) => s.labId);
  const theme = useStore((s) => s.theme);
  const guideOpen = useStore((s) => s.guideOpen);
  const { openLab, setTheme, toggleGuide, loadProject, newProject } = useStore.getState();
  const picker = useRef<HTMLInputElement>(null);

  const save = () => {
    const url = URL.createObjectURL(new Blob([serialize(useStore.getState().project)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'My EET 343 Labs.plcsimu';
    link.click();
    // The download reads the blob after this handler returns.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-line bg-panel px-3 py-2">
      <h1 className="text-sm font-black tracking-tight whitespace-nowrap">
        PLC-SIMU <span className="font-normal text-muted">EET 343</span>
      </h1>
      <select aria-label="Experiment" value={labId} onChange={(e) => openLab(Number(e.target.value))}
        className="h-7 max-w-96 min-w-0 flex-1 rounded border border-line bg-sheet px-2 text-[13px] font-medium">
        {LABS.map((l) => <option key={l.id} value={l.id}>Experiment {l.id}: {l.title}</option>)}
      </select>
      <div className="ml-auto flex gap-1.5">
        <Button onClick={() => { if (window.confirm('Start a new project? Work in all 20 labs is cleared. Save first if you want to keep it.')) newProject(); }}>New</Button>
        <Button onClick={() => picker.current!.click()}>Open…</Button>
        <Button onClick={save}>Save…</Button>
        <Button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</Button>
        <Button active={guideOpen} aria-pressed={guideOpen} onClick={toggleGuide}>Lab guide</Button>
      </div>
      <input ref={picker} type="file" accept=".plcsimu" hidden
        onChange={async (e) => {
          const input = e.target;
          const file = input.files?.[0];
          if (file) loadProject(await file.text());
          input.value = '';
        }} />
    </header>
  );
}

function Notice() {
  const notice = useStore((s) => s.notice);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => useStore.setState({ notice: null }), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  return (
    <div role="status" className={`fixed bottom-4 left-1/2 z-50 max-w-xl -translate-x-1/2 rounded border px-4 py-2 font-medium shadow-lg ${
      notice.error ? 'border-danger bg-danger-soft text-danger' : 'border-line bg-panel'}`}>
      {notice.text}
    </div>
  );
}
