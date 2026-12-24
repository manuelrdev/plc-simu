import { app, dialog, shell, type BrowserWindow } from 'electron';
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { OpenedFile, ProjectFile } from './api';
import { isProjectName, MAX_PROJECT_BYTES, PROJECT_EXTENSION } from './rules';

export const projectsDir = (): string => path.join(app.getPath('documents'), 'PLC-SIMU Projects');

const filters = [{ name: 'PLC-SIMU project', extensions: [PROJECT_EXTENSION.slice(1)] }];
const inProjects = (file: string): boolean => path.dirname(file) === projectsDir();

const checked = (name: unknown): string => {
  if (!isProjectName(name)) throw new Error('That is not a valid project file name.');
  return path.join(projectsDir(), name);
};
const checkedContent = (content: unknown): string => {
  if (typeof content !== 'string' || content.length > MAX_PROJECT_BYTES) throw new Error('This project is too large to save.');
  return content;
};

async function read(file: string): Promise<string> {
  if ((await stat(file)).size > MAX_PROJECT_BYTES) throw new Error('This file is too large to be a PLC-SIMU project.');
  return readFile(file, 'utf8');
}

/** Write beside the target and swap it in, so a crash cannot leave half a file. */
async function write(file: string, content: string): Promise<void> {
  const partial = `${file}.part`;
  await writeFile(partial, content, 'utf8');
  await rename(partial, file);
}

export async function openProjectsFolder(): Promise<void> {
  await mkdir(projectsDir(), { recursive: true });
  const problem = await shell.openPath(projectsDir());
  if (problem) throw new Error(problem);
}

/** Newest first. Looking never creates the folder. */
export async function listProjects(): Promise<ProjectFile[]> {
  const names = (await readdir(projectsDir()).catch(() => [])).filter(isProjectName);
  const files = await Promise.all(
    names.map(async (name): Promise<ProjectFile | null> => {
      try {
        const file = path.join(projectsDir(), name);
        const { size, mtimeMs, isFile } = await stat(file).then((s) => ({ size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile() }));
        return isFile ? { name, size, modified: mtimeMs, passed: await countPassed(file) } : null;
      } catch {
        return null;
      }
    }),
  );
  return files.filter((f) => f !== null).sort((a, b) => b.modified - a.modified);
}

async function countPassed(file: string): Promise<number | null> {
  try {
    const data = JSON.parse(await read(file)) as { format?: unknown; passed?: unknown };
    if (data.format !== 'plcsimu') return null;
    return Array.isArray(data.passed) ? data.passed.length : 0;
  } catch {
    return null;
  }
}

export const readProjectFile = (name: unknown): Promise<string> => read(checked(name));

export async function saveProjectFile(name: unknown, content: unknown): Promise<void> {
  const file = checked(name);
  await mkdir(projectsDir(), { recursive: true });
  await write(file, checkedContent(content));
}

export async function pickOpenFile(window: BrowserWindow): Promise<OpenedFile | null> {
  const { filePaths, canceled } = await dialog.showOpenDialog(window, { defaultPath: projectsDir(), filters, properties: ['openFile'] });
  if (canceled || !filePaths[0]) return null;
  return { name: path.basename(filePaths[0]), content: await read(filePaths[0]), inProjects: inProjects(filePaths[0]) };
}

export async function pickSaveFile(window: BrowserWindow, content: unknown): Promise<{ name: string; inProjects: boolean } | null> {
  const text = checkedContent(content);
  await mkdir(projectsDir(), { recursive: true });
  const { filePath, canceled } = await dialog.showSaveDialog(window, {
    defaultPath: path.join(projectsDir(), `My EET 343 Labs${PROJECT_EXTENSION}`),
    filters,
  });
  if (canceled || !filePath) return null;
  await write(filePath, text);
  return { name: path.basename(filePath), inProjects: inProjects(filePath) };
}
