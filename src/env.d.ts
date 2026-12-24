import type { PlcSimuApi } from '../electron/api';

declare global {
  /** Filled in by vite.config.mts. */
  const __APP_VERSION__: string;
  interface Window {
    /** Desktop bridge from electron/preload.ts. Missing when the page runs in a normal browser. */
    plcsimu?: PlcSimuApi;
  }
}
