/** Preferences kept on this computer. They are not part of a project file. */
export interface Settings {
  theme: 'light' | 'dark' | 'system';
  /** How wires are drawn on the relay trainer. */
  wireStyle: 'duct' | 'jumper';
  /** Address labels on the sensors and actuators of the machine. */
  badges: boolean;
  /** Simulation speed when the app starts. */
  speed: number;
  /** Ask a question before each step of the lab guide. */
  socratic: boolean;
  tourSeen: boolean;
  wiringSeen: boolean;
}

export const SPEEDS = [0.25, 0.5, 1, 2, 5, 10, 20];

export const DEFAULTS: Settings = {
  theme: 'system',
  wireStyle: 'duct',
  badges: true,
  speed: 1,
  socratic: true,
  tourSeen: false,
  wiringSeen: false,
};

const CHOICES: Partial<Record<keyof Settings, readonly unknown[]>> = {
  theme: ['light', 'dark', 'system'],
  wireStyle: ['duct', 'jumper'],
  speed: SPEEDS,
};

/** Read stored settings. Anything missing or unknown falls back to its default. */
export function parseSettings(text: string | null, oldTheme: string | null = null): Settings {
  let stored: unknown = null;
  try {
    stored = JSON.parse(text ?? '');
  } catch {
    // First start, or damaged storage.
  }
  const source: Record<string, unknown> = typeof stored === 'object' && stored ? { ...stored } : { theme: oldTheme };
  const read = (key: keyof Settings) => {
    const value = source[key];
    const fits = CHOICES[key]?.includes(value) ?? typeof value === typeof DEFAULTS[key];
    return [key, fits ? value : DEFAULTS[key]];
  };
  return Object.fromEntries((Object.keys(DEFAULTS) as (keyof Settings)[]).map(read)) as unknown as Settings;
}
