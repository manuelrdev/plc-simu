import { EXAMS } from '../exams';
import { examPassed } from '../exams/engine';
import { isSandbox, LABS, UNITS } from '../labs';
import { SANDBOXES } from '../labs/sandbox';
import { openProject, saveProject } from '../files';
import { hasUnsavedWork, isWorkspace, useStore } from '../store';
import { useUpdates } from '../updates';
import { Button } from './controls';
import { Icon } from './icons';

export function TopBar({ dark }: { dark: boolean }) {
  const view = useStore((s) => s.view);
  const guideOpen = useStore((s) => s.guideOpen);
  const unsaved = useStore(hasUnsavedWork);
  const fileName = useStore((s) => s.file?.name);
  const update = useUpdates((s) => s.phase === 'available');
  const { show, explain, toggleGuide, configure, setSettingsOpen } = useStore.getState();
  const working = isWorkspace(view);

  return (
    <header className="z-10 flex shrink-0 items-center gap-2 border-b border-line bg-surface-1 px-3 py-2">
      <Button variant="ghost" icon="home" active={view === 'home'} onClick={() => show('home')}>Home</Button>
      <div className="flex items-center gap-2 border-l border-line pl-3 whitespace-nowrap">
        <span className="flex size-6 items-center justify-center rounded-md bg-primary text-white"><Icon name="code" size={15} /></span>
        <span className="text-sm font-black tracking-tight">PLC-SIMU <span className="font-normal text-muted max-xl:hidden">EET 343</span></span>
      </div>
      {(working || view === 'exam') && <LabMenu />}
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" icon="academy" active={view === 'academy'} title="Lessons and the instruction dictionary" onClick={() => explain()}>PLC Academy</Button>
        <span className="mx-1 h-5 border-l border-line" />
        <Button variant="ghost" icon="folder" title="Open a project file" onClick={() => void openProject()}>Open</Button>
        <Button variant="ghost" icon="save" onClick={() => void saveProject()}
          title={unsaved ? 'You have changes that are not in a file yet' : fileName ? `Saved in ${fileName}` : 'Save all labs to a file'}>
          Save{unsaved && <span className="size-1.5 rounded-full bg-warn" aria-label="Unsaved changes" />}
        </Button>
        <span className="mx-1 h-5 border-l border-line" />
        <Button variant="ghost" icon={dark ? 'sun' : 'moon'} aria-label={dark ? 'Use the light theme' : 'Use the dark theme'} title={dark ? 'Light theme' : 'Dark theme'}
          onClick={() => configure({ theme: dark ? 'light' : 'dark' })} />
        <Button variant="ghost" icon="gear" aria-label={update ? 'Settings. An update is available.' : 'Settings'} title={update ? 'Settings: an update is available' : 'Settings'}
          className="relative" onClick={() => setSettingsOpen(true)}>
          {update && <span className="absolute top-1 right-1.5 size-2 rounded-full bg-primary ring-2 ring-surface-1" />}
        </Button>
        {working && <Button icon="panel" active={guideOpen} aria-pressed={guideOpen} onClick={toggleGuide}>Lab guide</Button>}
      </div>
    </header>
  );
}

function LabMenu() {
  const labId = useStore((s) => s.labId);
  const passed = useStore((s) => s.project.passed);
  const exams = useStore((s) => s.project.exams);
  const examId = useStore((s) => (s.view === 'exam' ? s.examId : null));
  const { openLab, openExam } = useStore.getState();
  const open = (value: string) => {
    const [kind, id] = value.split(' ');
    if (kind === 'exam') openExam(Number(id));
    else openLab(Number(value));
  };
  return (
    <select aria-label="Experiment" value={examId ? `exam ${examId}` : labId} onChange={(e) => open(e.target.value)}
      className={`h-8 max-w-96 min-w-0 flex-1 rounded-md border border-line bg-surface-2 px-2 text-[13px] font-semibold ${!examId && isSandbox(labId) ? 'text-accent' : 'text-ink'}`}>
      {UNITS.map((unit, i) => (
        <optgroup key={unit.name} label={`Unit ${i + 1}: ${unit.name}`}>
          {LABS.filter((l) => l.id >= unit.first && l.id <= unit.last).map((l) => (
            <option key={l.id} value={l.id}>{passed.includes(l.id) ? '✓ ' : ''}Experiment {l.id}: {l.title}</option>
          ))}
        </optgroup>
      ))}
      <optgroup label="Mastery exams">
        {EXAMS.map((e) => <option key={e.id} value={`exam ${e.id}`}>{examPassed(exams[e.id]) ? '✓ ' : ''}{e.title}</option>)}
      </optgroup>
      <optgroup label="Free sandbox">
        {SANDBOXES.map((l) => <option key={l.id} value={l.id}>Sandbox: {l.title}</option>)}
      </optgroup>
    </select>
  );
}
