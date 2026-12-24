import { useState } from 'react';
import type { Device } from '../labs/types';
import { useStore } from '../store';
import type { SelectorPosition } from '../sim/simulation';

const COLORS = { green: '#1f9d4d', red: '#c8342b', blue: '#2f6fc0', yellow: '#e0a51e', black: '#39434c' };
export const LAMP_COLORS = { green: '#2fdc70', red: '#ff4b3e', yellow: '#ffc53a' };

/** One operator device, drawn and wired by its kind. */
export function DeviceView({ device }: { device: Device }) {
  const sim = useStore((s) => s.sim)!;
  switch (device.kind) {
    case 'button':
      return (
        <HoldButton label={device.label} color={COLORS[device.color ?? 'black']} down={sim.pressed.has(device.id)}
          onChange={(down) => sim.setPressed(device.id, down)} />
      );
    case 'estop':
      return <EStop device={device} />;
    case 'switch':
      return <Toggle device={device} />;
    case 'selector':
      return <Selector device={device} />;
  }
}

/** Momentary button. Shift-click holds it down, so two buttons can be held with one mouse. */
export function HoldButton({ label, color, down, onChange }: {
  label: string;
  color: string;
  down: boolean;
  onChange: (down: boolean) => void;
}) {
  const [held, setHeld] = useState(false);
  const press = (shift: boolean) => {
    const letGo = shift && held;
    setHeld(shift && !held);
    onChange(!letGo);
  };
  const release = () => { if (!held) onChange(false); };
  return (
    <button
      type="button"
      aria-pressed={down}
      title="Hold to press. Shift-click keeps it held."
      onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture(e.pointerId); press(e.shiftKey); } }}
      onPointerUp={release}
      onPointerCancel={release}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(e.shiftKey); } }}
      onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && release()}
      onBlur={release}
      className="flex w-20 touch-none flex-col items-center gap-1 text-center"
    >
      <svg viewBox="0 0 56 56" className="size-13">
        <circle cx={28} cy={28} r={26} fill="var(--steel)" />
        <circle cx={28} cy={28} r={21} fill="#20272d" />
        <circle cx={28} cy={down ? 29 : 27} r={down ? 17 : 19} fill={color} />
        <ellipse cx={28} cy={down ? 23 : 19} rx={11} ry={5} fill="#fff" opacity={down ? 0.12 : 0.28} />
      </svg>
      <Caption text={label} note={held ? 'HELD' : ''} />
    </button>
  );
}

function EStop({ device }: { device: Device }) {
  const sim = useStore((s) => s.sim)!;
  const down = sim.pressed.has(device.id);
  return (
    <button type="button" aria-pressed={down} title={down ? 'Twist to release' : 'Press the emergency stop'}
      onClick={() => sim.setPressed(device.id, !down)} className="flex w-20 flex-col items-center gap-1 text-center">
      <svg viewBox="0 0 56 56" className="size-13">
        <rect x={2} y={2} width={52} height={52} rx={6} fill="#f0c419" />
        <circle cx={28} cy={28} r={down ? 20 : 23} fill="#a11d14" />
        <circle cx={28} cy={down ? 28 : 26} r={down ? 18 : 21} fill="#d8322a" />
        <path d="M18 26a10 10 0 0 1 16-7m0 0l-5 0m5 0l0 -5" stroke="#fff" strokeWidth={2.5} fill="none" opacity={0.8} />
      </svg>
      <Caption text={device.label} note={down ? 'PRESSED' : ''} />
    </button>
  );
}

function Toggle({ device }: { device: Device }) {
  const sim = useStore((s) => s.sim)!;
  const on = sim.pressed.has(device.id);
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => sim.setPressed(device.id, !on)} className="flex w-20 flex-col items-center gap-1 text-center">
      <svg viewBox="0 0 56 56" className="size-13">
        <rect x={12} y={2} width={32} height={52} rx={6} fill="var(--steel)" />
        <rect x={17} y={7} width={22} height={42} rx={4} fill="#20272d" />
        <rect x={19} y={on ? 9 : 27} width={18} height={20} rx={3} fill={on ? '#e0a51e' : '#8b97a1'} />
      </svg>
      <Caption text={device.label} note={on ? 'ON' : 'OFF'} />
    </button>
  );
}

const ANGLES: Record<SelectorPosition, number> = { L: -45, C: 0, R: 45 };

function Selector({ device }: { device: Device }) {
  const sim = useStore((s) => s.sim)!;
  return (
    <div role="radiogroup" aria-label={device.label} className="flex w-44 flex-col items-center">
      <div className="flex w-full justify-between">
        {(['L', 'C', 'R'] as const).map((position, i) => (
          <button key={position} type="button" role="radio" aria-checked={sim.selector === position} onClick={() => { sim.selector = position; }}
            className={`w-14 rounded px-1 py-0.5 text-[10px] font-bold ${sim.selector === position ? 'bg-ink text-panel' : 'text-muted hover:text-ink'}`}>
            {device.positions?.[i]}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 56 56" className="mt-1 size-13" aria-hidden>
        <circle cx={28} cy={28} r={26} fill="var(--steel)" />
        <circle cx={28} cy={28} r={21} fill="#20272d" />
        <g transform={`rotate(${ANGLES[sim.selector]} 28 28)`}>
          <rect x={22} y={6} width={12} height={44} rx={5} fill="#39434c" />
          <rect x={26.5} y={8} width={3} height={14} rx={1.5} fill="#fff" />
        </g>
      </svg>
    </div>
  );
}

export function Lamp({ label, color, on }: { label: string; color: string; on: boolean }) {
  return (
    <div className="flex w-20 flex-col items-center gap-1 text-center" role="img" aria-label={`${label} ${on ? 'on' : 'off'}`}>
      <svg viewBox="0 0 56 56" className="size-10">
        {on && <circle cx={28} cy={28} r={27} fill={color} opacity={0.35} />}
        <circle cx={28} cy={28} r={21} fill="var(--steel)" />
        <circle cx={28} cy={28} r={17} fill={color} opacity={on ? 1 : 0.22} />
        <ellipse cx={24} cy={21} rx={7} ry={4} fill="#fff" opacity={on ? 0.7 : 0.25} />
      </svg>
      <Caption text={label} />
    </div>
  );
}

function Caption({ text, note = '' }: { text: string; note?: string }) {
  return (
    <span className="text-[10px] leading-tight font-semibold">
      {text}
      {note && <span className="block text-accent">{note}</span>}
    </span>
  );
}
