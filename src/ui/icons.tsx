/** Line icons, drawn on a 24 × 24 grid. */
const PATHS = {
  home: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5',
  'file-plus': 'M6 3h8l5 5v13H6zM14 3v5h5M12.5 11.5v6M9.5 14.5h6',
  save: 'M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10.3 5.0L10.5 2.3L13.5 2.3L13.7 5.0L15.7 5.8L17.8 4.1L19.9 6.2L18.2 8.3L19.0 10.3L21.7 10.5L21.7 13.5L19.0 13.7L18.2 15.7L19.9 17.8L17.8 19.9L15.7 18.2L13.7 19.0L13.5 21.7L10.5 21.7L10.3 19.0L8.3 18.2L6.2 19.9L4.1 17.8L5.8 15.7L5.0 13.7L2.3 13.5L2.3 10.5L5.0 10.3L5.8 8.3L4.1 6.2L6.2 4.1L8.3 5.8z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M5 19l1.7-1.7M17.3 6.7L19 5',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8M12 16.5v.2',
  academy: 'M2 9l10-5 10 5-10 5zM6 11.5V17c3 2.5 9 2.5 12 0v-5.5M22 9v6',
  play: 'M7 4.5v15l12-7.5z',
  step: 'M6 4.5v15l9-7.5zM18.5 5v14',
  check: 'M4.5 12.5l5 5 10-11',
  'check-circle': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l2.8 2.8L16 9.5',
  circle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  progress: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  'arrow-right': 'M4 12h16M14 6l6 6-6 6',
  'arrow-left': 'M20 12H4M10 6l-6 6 6 6',
  'arrow-up': 'M12 20V4M6 10l6-6 6 6',
  'arrow-down': 'M12 4v16M6 14l6 6 6-6',
  undo: 'M4 9h10a5.5 5.5 0 0 1 0 11H8M4 9l5-5M4 9l5 5',
  redo: 'M20 9H10a5.5 5.5 0 0 0 0 11h6M20 9l-5-5M20 9l-5 5',
  plus: 'M12 5v14M5 12h14',
  branch: 'M3 7h18M7 7v10h10V7',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
  trash: 'M4 6h16M9 6V3.5h6V6M6 6l1 14.5h10L18 6M10 10v7M14 10v7',
  close: 'M5 5l14 14M19 5L5 19',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21',
  download: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  upload: 'M12 15V3M7 8l5-5 5 5M4 20h16',
  refresh: 'M20 5v5h-5M4 19v-5h5M19.5 10A8 8 0 0 0 5.5 7.5M4.5 14a8 8 0 0 0 14 2.5',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  alert: 'M12 3.5L22 20.5H2zM12 10v5M12 17.5v.2',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.8v.4',
  flag: 'M5 21V4h13l-3 4.5 3 4.5H5',
  exam: 'M6 3h12v18H6zM9 8l1.2 1.2L12.5 7M14.5 8h1M9 13l1.2 1.2 2.3-2.2M14.5 13h1M9 17.5h6',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H3.5a4 4 0 0 0 4 5M17 5.5h3.5a4 4 0 0 1-4 5M12 14v4M8 20.5h8M9.5 18h5',
  code: 'M3 4v16M21 4v16M3 9h5M8 6v6M12 6v6M12 9h9M3 16h9M16 16h5M14 13.5c-1.5 1.5-1.5 3.5 0 5M14.5 13.5c1.5 1.5 1.5 3.5 0 5',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.2M4 12h.2M4 18h.2',
  route: 'M6 16.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 18.5h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-6h7',
  bulb: 'M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0c-.6.5-.5 1.5-.5 3h-6c0-1.5.1-2.5-.5-3z',
  test: 'M9 3h6M10 3v6L4.5 19a1.3 1.3 0 0 0 1.2 2h12.6a1.3 1.3 0 0 0 1.2-2L14 9V3M7.5 15h9',
  plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  panel: 'M3 5h18v14H3zM15 5v14',
  sliders: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4M4 12h14',
  tag: 'M3 4h8l10 10-7 7L4 11zM7.5 8h.2',
  tank: 'M5 4v16h14V4M5 11c2.3-1.5 4.6 1.5 7 0s4.7 1.5 7 0',
  relay: 'M3 7h4v10H3zM7 12h4M11 17l7-9M20 6v12',
  belt: 'M6 12h12a4 4 0 0 1 0 8H6a4 4 0 0 1 0-8zM6 16h.2M12 16h.2M18 16h.2M8 5h7v7H8z',
  pump: 'M11 7a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM11 7h10V3M11 13l3-3M11 13l-4 1M11 13l1.5 3.5',
  clock: 'M12 4a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8v5l3 2M9.5 2h5',
  car: 'M3 16v-4l3-1 2-4h8l2.5 4 2.5 1v4zM6.5 16a1.5 1.5 0 1 0 .1 3 1.5 1.5 0 0 0-.1-3zM17.5 16a1.5 1.5 0 1 0 .1 3 1.5 1.5 0 0 0-.1-3z',
  signal: 'M8 2h8v20H8zM12 5a1.3 1.3 0 1 0 .1 0M12 10.7a1.3 1.3 0 1 0 .1 0M12 16.4a1.3 1.3 0 1 0 .1 0',
  trainer: 'M3 4h18v16H3zM7 9h.2M12 9h.2M17 9h.2M7 13v3M12 13v3M17 13v3',
  bolt: 'M13 2L5 13.5h6L10 22l9-12h-6.5z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}
