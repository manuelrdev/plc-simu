import type { PlcSimuApi } from '../electron/api';

/** The desktop bridge, or undefined when the page runs in a normal browser. */
export const desktop: PlcSimuApi | undefined = window.plcsimu;

export const REPO = 'https://github.com/manuelrdev/plc-simu';

/** Open one of the project's GitHub pages. */
export function openPage(url: string): void {
  if (desktop) void desktop.openExternal(url);
  else window.open(url, '_blank', 'noopener');
}

/** Error text without the prefix that Electron puts in front of it. */
export const errorText = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, '');
