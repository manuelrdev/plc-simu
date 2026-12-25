import { useState, type ComponentType } from 'react';
import { useStore } from '../store';
import { Button, Dialog } from './controls';
import { Icon, type IconName } from './icons';

const WORKFLOW = ['Read Lesson', 'Plan Rungs', 'Build in PROGRAM', 'Verify', 'Switch to RUN (or STEP)', 'Test Machine', 'Run Auto-Test', 'Take the Unit Exam'];

const PAGES: { title: string; text: string; picture: ComponentType }[] = [
  {
    title: 'Three places to know',
    text: 'Home shows the roadmap with all 20 labs. Open a lab and you are at the workbench. When your machine works, Auto-Test checks it and marks the lab as passed. Each unit ends with an exam. Everything is open from the start.',
    picture: () => (
      <div className="flex items-center justify-center gap-3">
        {([['route', 'Home Roadmap'], ['code', 'Lab Workbench'], ['test', 'Auto-Test']] as [IconName, string][]).map(([icon, name], i) => (
          <div key={name} className="flex items-center gap-3">
            {i > 0 && <Icon name="arrow-right" size={22} className="text-muted" />}
            <div className="flex w-32 flex-col items-center gap-2 rounded-lg border border-line bg-surface-elevated p-4 text-center font-semibold shadow-card"><Icon name={icon} size={30} className="text-accent" />{name}</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    title: 'The workbench has three panes',
    text: 'Write the program on the left. The machine and its buttons are in the middle. The lab guide on the right explains the task, gives hints and runs the test.',
    picture: () => (
      <div className="mx-auto flex h-40 max-w-lg gap-2">
        {([['code', 'Ladder program', 'flex-[1.5]'], ['belt', 'PLC and machine', 'flex-1'], ['list', 'Lab guide', 'flex-[0.8]']] as [IconName, string, string][]).map(([icon, name, width]) => (
          <div key={name} className={`flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-surface-elevated text-center font-semibold shadow-card ${width}`}><Icon name={icon} size={30} className="text-accent" />{name}</div>
        ))}
      </div>
    ),
  },
  {
    title: 'How to work through a lab',
    text: 'Take the steps in this order. STEP mode runs one scan at a time and tells you what changed. It is the best way to understand a program that does something odd.',
    picture: () => (
      <ol className="mx-auto grid max-w-lg grid-cols-2 gap-x-6 gap-y-2">
        {WORKFLOW.map((step, i) => (
          <li key={step} className="flex items-center gap-3 font-semibold"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-accent">{i + 1}</span>{step}</li>
        ))}
      </ol>
    ),
  },
  {
    title: 'Help is always close',
    text: 'The PLC Academy explains every idea and every instruction, with small programs that you can operate. Look for the question mark next to an instruction. Lab 1 is a good place to start.',
    picture: () => (
      <div className="flex items-center justify-center gap-6">
        <Icon name="academy" size={72} className="text-accent" />
        <Icon name="help" size={56} className="text-muted" />
      </div>
    ),
  },
];

export function OnboardingTour() {
  const [page, setPage] = useState(0);
  const { setTourOpen, configure } = useStore.getState();
  const { title, text, picture: Picture } = PAGES[page];
  const last = page === PAGES.length - 1;
  const close = () => {
    configure({ tourSeen: true });
    setTourOpen(false);
  };
  return (
    <Dialog title="How this app works" onClose={close} className="w-[42rem]">
      <div className="flex min-h-88 flex-col p-6">
        <div className="flex flex-1 flex-col justify-center rounded-xl bg-bg p-6"><Picture /></div>
        <h3 className="mt-5 text-lg font-bold">{title}</h3>
        <p className="mt-1 min-h-16 text-sm text-muted">{text}</p>
      </div>
      <footer className="flex items-center gap-2 border-t border-line p-3">
        <span className="text-xs text-muted">{page + 1} of {PAGES.length}</span>
        <Button className="ml-auto" variant="ghost" size="md" onClick={close}>{last ? 'Close' : 'Skip'}</Button>
        {page > 0 && <Button size="md" onClick={() => setPage(page - 1)}>Back</Button>}
        <Button variant="primary" size="md" onClick={() => (last ? close() : setPage(page + 1))}>{last ? 'Go to the roadmap' : 'Next'}</Button>
      </footer>
    </Dialog>
  );
}
