/** The checks behind the desktop bridge. Plain functions, so the tests can cover them without Electron. */

export const REPO_URL = 'https://github.com/manuelrdev/plc-simu';
export const PROJECT_EXTENSION = '.plcsimu';
/** Far above any real project, and small enough to never stall the app. */
export const MAX_PROJECT_BYTES = 20 * 1024 * 1024;

/** Only pages of this project's own repository may be opened in the browser. */
export function isRepoUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const path = '/manuelrdev/plc-simu';
  return (
    parsed.origin === 'https://github.com' &&
    !parsed.username &&
    (parsed.pathname === path || parsed.pathname.startsWith(`${path}/`))
  );
}

/** A plain `.plcsimu` file name: no folders, no hidden files. */
export function isProjectName(name: unknown): name is string {
  return (
    typeof name === 'string' &&
    name.length <= 200 &&
    /^[^\\/:*?"<>|\0]+\.plcsimu$/i.test(name) &&
    !name.startsWith('.')
  );
}

/** Negative when `a` is older than `b`. Accepts an optional leading "v". */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.replace(/^v/, '').split('-')[0].split('.').map((n) => Number(n) || 0);
  const [left, right] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/** Name of the installer that fits a computer. `debian` prefers the package over the AppImage. */
export function installerName(platform: string, arch: string, debian = false): string | null {
  if (platform === 'darwin') return `PLC-SIMU-mac-${arch === 'arm64' ? 'arm64' : 'x64'}.dmg`;
  if (arch !== 'x64') return null;
  if (platform === 'win32') return 'PLC-SIMU-win-x64.exe';
  if (platform === 'linux') return debian ? 'PLC-SIMU-linux-amd64.deb' : 'PLC-SIMU-linux-x86_64.AppImage';
  return null;
}

/** A download must be one of our installers, from one of our releases. */
export function isInstallerUrl(url: string, filename: string): boolean {
  return (
    isRepoUrl(url) &&
    /^PLC-SIMU-[\w-]+\.(dmg|exe|AppImage|deb)$/.test(filename) &&
    new RegExp(`^/manuelrdev/plc-simu/releases/download/[^/]+/${filename.replace('.', '\\.')}$`).test(new URL(url).pathname)
  );
}
