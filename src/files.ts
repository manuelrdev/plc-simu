import { desktop, errorText } from './bridge';
import { serialize } from './project';
import { hasUnsavedWork, useStore } from './store';

const DEFAULT_NAME = 'My EET 343 Labs.plcsimu';

const report = (text: string, error = false) => useStore.getState().notify(text, error);

/** Run a file action and show what went wrong, if anything. */
async function attempt(action: () => Promise<void> | void): Promise<void> {
  try {
    await action();
  } catch (error) {
    report(errorText(error), true);
  }
}

function download(content: string, name: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The download reads the blob after this handler returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Let the student pick a file in a normal browser. */
const upload = (): Promise<{ name: string; content: string } | null> =>
  new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.plcsimu';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) file.text().then((content) => resolve({ name: file.name, content }), reject);
      else resolve(null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });

/** Opening another project replaces the current one, so ask when that would lose something. */
const mayReplace = (): boolean =>
  !hasUnsavedWork(useStore.getState()) ||
  window.confirm('Your current work is not saved to a file. Continue and replace it?');

/** Save to the known project file, or ask for one. */
export const saveProject = (): Promise<void> =>
  attempt(async () => {
    const { project, file, markSaved } = useStore.getState();
    const content = serialize(project);
    if (!desktop) {
      download(content, file?.name ?? DEFAULT_NAME);
      markSaved(project, file ?? { name: DEFAULT_NAME, inProjects: false });
      report('Project downloaded.');
      return;
    }
    let target = file;
    if (target?.inProjects) await desktop.saveProjectFile(target.name, content);
    else target = await desktop.pickSaveFile(content);
    if (!target) return;
    markSaved(project, target);
    report(`Saved ${target.name}.`);
  });

export const openProject = (): Promise<void> =>
  attempt(async () => {
    if (!mayReplace()) return;
    const picked = desktop ? await desktop.pickOpenFile() : await upload();
    if (!picked) return;
    useStore.getState().loadProject(picked.content, { name: picked.name, inProjects: 'inProjects' in picked && picked.inProjects === true });
    report(`Opened ${picked.name}.`);
  });

/** Open a file from the Recent files list. */
export const openRecent = (name: string): Promise<void> =>
  attempt(async () => {
    if (!mayReplace()) return;
    useStore.getState().loadProject(await desktop!.readProjectFile(name), { name, inProjects: true });
    report(`Opened ${name}.`);
  });

export function newProject(): void {
  if (!mayReplace()) return;
  useStore.getState().newProject();
  report('Started a new project.');
}

export const openProjectsFolder = (): Promise<void> => attempt(() => desktop!.openProjectsFolder());

/** A copy of everything. It does not change which file Save writes to. */
export const exportBackup = (): Promise<void> =>
  attempt(async () => {
    const content = serialize(useStore.getState().project);
    if (!desktop) download(content, 'PLC-SIMU backup.plcsimu');
    else if (!(await desktop.pickSaveFile(content))) return;
    report('Backup saved.');
  });

export const importBackup = (): Promise<void> =>
  attempt(async () => {
    if (!mayReplace()) return;
    const picked = desktop ? await desktop.pickOpenFile() : await upload();
    if (!picked) return;
    // No file name: the next Save should not overwrite the backup.
    useStore.getState().loadProject(picked.content, null);
    report('Backup restored.');
  });
