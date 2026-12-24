/** Types shared by the main process, the preload bridge and the page. No runtime code. */

export interface AppInfo {
  version: string;
  platform: string;
  arch: string;
  isPackaged: boolean;
  /** Set when the app runs from a Git clone. */
  gitBranch?: string;
  gitCommit?: string;
  projectsDir: string;
}

export interface ProjectFile {
  name: string;
  size: number;
  /** Milliseconds since 1970. */
  modified: number;
  /** Labs whose Auto-Test has passed, or null when the file is not readable. */
  passed: number | null;
}

export interface OpenedFile {
  name: string;
  content: string;
  /** True when the file is in the projects folder, so Save can write straight back to it. */
  inProjects: boolean;
}

export type UpdateCheck =
  | { status: 'current'; latest: string }
  | {
      status: 'available';
      mode: 'release';
      latest: string;
      date: string;
      notes: string;
      /** Installer for this computer, or null when the release has none. */
      asset: { url: string; name: string } | null;
    }
  | {
      status: 'available';
      mode: 'git';
      latest: string;
      commits: string[];
      /** Why pulling is not safe right now, or null when it is. */
      blocked: string | null;
    };

export interface UpdateProgress {
  /** 0 to 100 while downloading, null for steps without a known length. */
  percent: number | null;
  line: string;
}

export interface PlcSimuApi {
  getAppInfo(): Promise<AppInfo>;
  openProjectsFolder(): Promise<void>;
  listProjects(): Promise<ProjectFile[]>;
  readProjectFile(name: string): Promise<string>;
  saveProjectFile(name: string, content: string): Promise<void>;
  pickOpenFile(): Promise<OpenedFile | null>;
  pickSaveFile(content: string): Promise<{ name: string; inProjects: boolean } | null>;
  checkForUpdates(): Promise<UpdateCheck>;
  downloadUpdate(assetUrl: string, filename: string): Promise<void>;
  pullGitUpdate(): Promise<void>;
  relaunchApp(): Promise<void>;
  openExternal(url: string): Promise<void>;
  /** Returns a function that stops listening. */
  onUpdateProgress(callback: (progress: UpdateProgress) => void): () => void;
}
