import { create } from 'zustand';
import type { AppInfo, UpdateCheck } from '../electron/api';
import { desktop, errorText } from './bridge';

export type UpdatePhase = 'idle' | 'checking' | 'current' | 'available' | 'working' | 'ready' | 'error';

interface Updates {
  /** Null in a normal browser. */
  info: AppInfo | null;
  phase: UpdatePhase;
  check: UpdateCheck | null;
  percent: number | null;
  log: string[];
  error: string;
}

export const useUpdates = create<Updates>()(() => ({
  info: null,
  phase: 'idle',
  check: null,
  percent: null,
  log: [],
  error: '',
}));

const set = useUpdates.setState;
const LOG_LINES = 200;

export async function checkForUpdates(quiet = false): Promise<void> {
  if (!desktop) return;
  set({ phase: 'checking', error: '', log: [], percent: null });
  try {
    const check = await desktop.checkForUpdates();
    set({ check, phase: check.status });
  } catch (error) {
    // At start-up nobody asked, and being offline is normal.
    set(quiet ? { phase: 'idle' } : { phase: 'error', error: errorText(error) });
  }
}

/** Download the installer, or pull and rebuild a Git clone. */
export async function installUpdate(): Promise<void> {
  const { check } = useUpdates.getState();
  if (!desktop || check?.status !== 'available') return;
  if (check.mode === 'release' && !check.asset) return;
  set({ phase: 'working', error: '', log: [], percent: null });
  try {
    if (check.mode === 'git') await desktop.pullGitUpdate();
    else await desktop.downloadUpdate(check.asset!.url, check.asset!.name);
    set({ phase: 'ready' });
  } catch (error) {
    set({ phase: 'error', error: errorText(error) });
  }
}

/** Learn about this installation. The packaged app also looks for a newer version once. */
export async function startUpdates(): Promise<void> {
  if (!desktop) return;
  desktop.onUpdateProgress(({ percent, line }) => set((s) => ({ percent, log: line === s.log.at(-1) ? s.log : [...s.log, line].slice(-LOG_LINES) })));
  const info = await desktop.getAppInfo();
  set({ info });
  if (info.isPackaged) await checkForUpdates(true);
}
