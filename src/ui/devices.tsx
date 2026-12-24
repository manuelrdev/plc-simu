import { useState } from 'react';
import type { Device } from '../labs/types';
import { useStore } from '../store';
import type { SelectorPosition } from '../sim/simulation';

/** Cap colour and its darker edge. */
const COLORS = {
  green: ['#22a855', '#0f5f2e'],
  red: ['#d63c32', '#7d1a13'],
  blue: ['#3578cf', '#173f77'],
  yellow: ['#e8ae24', '#8a610a'],
  black: ['#4a5664', '#1f2731'],
};
export const LAMP_COLORS = { green: '#2fdc70', red: '#ff4b3e', yellow: '#ffc53a' };

/** One operator device, drawn and wired by its kind. */
export function DeviceView({ device }: { device: Device }) {
  const sim = useStore((s) => s.sim)!;
  switch (device.kind) {
    case 'button':
      return (
        <HoldButton label={device.label} color={device.color ?? 'black'} down={sim.pressed.has(device.id)}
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
  color: keyof typeof COLORS;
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
  const [cap, edge] = COLORS[color];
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
        <Bezel />
        {/* The cap travels down when it is pressed, and its side disappears */}
        <circle cx={28} cy={down ? 29.5 : 31} r={18} fill={edge} />
        <circle cx={28} cy={down ? 29 : 26.5} r={18} fill={cap} />
        <circle cx={28} cy={down ? 29 : 26.5} r={14} fill="none" stroke="#fff" opacity={0.16} />
        <ellipse cx={28} cy={down ? 22 : 18.5} rx={11} ry={4.5} fill="#fff" opacity={down ? 0.12 : 0.32} />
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
        {/* Yellow guard with its shadowed rim */}
        <rect x={1} y={2} width={54} height={53} rx={9} fill="#a88407" />
        <rect x={1} y={1} width={54} height={52} rx={9} fill="#f6cb1c" />
        <circle cx={28} cy={28} r={25} fill="#d3a90c" />
        <circle cx={28} cy={down ? 29.5 : 32} r={21} fill="#7d1a13" />
        <circle cx={28} cy={down ? 28.5 : 25.5} r={down ? 20 : 21.5} fill="#df342a" />
        <ellipse cx={28} cy={down ? 18 : 13} rx={12} ry={4} fill="#fff" opacity={down ? 0.15 : 0.3} />
        <g transform={`rotate(${down ? 24 : 0} 28 26)`} stroke="#fff" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.92}>
          <path d="M18.5 25a9.5 9.5 0 0 1 16-6M34.5 14.5V19H30" />
          <path d="M37.5 27a9.5 9.5 0 0 1-16 6M21.5 37.5V33H26" />
        </g>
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
        <rect x={11} y={2} width={34} height={52} rx={6} fill="#6b7888" />
        <rect x={12} y={2} width={32} height={50} rx={6} fill="var(--steel)" />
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
            className={`w-14 rounded px-1 py-0.5 text-[10px] font-bold ${sim.selector === position ? 'bg-primary text-white' : 'text-muted hover:text-ink'}`}>
            {device.positions?.[i]}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 72 60" className="mt-0.5 h-15" aria-hidden>
        {/* Legend plate marks, one per position */}
        {Object.values(ANGLES).map((angle) => <line key={angle} x1={36} y1={2} x2={36} y2={7} stroke="var(--ink)" strokeWidth={2.5} transform={`rotate(${angle} 36 33)`} />)}
        <g transform="translate(8 5)"><Bezel /></g>
        <g transform={`rotate(${ANGLES[sim.selector]} 36 33)`} className="transition-transform duration-150">
          <circle cx={36} cy={33} r={18} fill="#39434f" />
          <rect x={30} y={11} width={12} height={44} rx={5.5} fill="#1a222c" />
          <rect x={31} y={11} width={10} height={42} rx={5} fill="#4d5a69" />
          <rect x={34.5} y={13} width={3} height={15} rx={1.5} fill="#fff" />
        </g>
      </svg>
    </div>
  );
}

export function Lamp({ label, color, on }: { label: string; color: string; on: boolean }) {
  return (
    <div className="flex w-20 flex-col items-center gap-1 text-center" role="img" aria-label={`${label} ${on ? 'on' : 'off'}`}>
      <svg viewBox="0 0 56 56" className="size-10">
        {/* Light spills over the housing */}
        {on && [27, 23.5].map((r) => <circle key={r} cx={28} cy={28} r={r} fill={color} opacity={0.28} />)}
        <circle cx={28} cy={28} r={20.5} fill="#6b7888" />
        <circle cx={28} cy={28} r={18.5} fill="#1a222c" />
        <circle cx={28} cy={28} r={17} fill={color} opacity={on ? 1 : 0.3} />
        {on && <circle cx={28} cy={28} r={8} fill="#fff" opacity={0.55} />}
        <path d="M15 28h26M28 15v26" stroke="#000" opacity={0.1} strokeWidth={1.5} />
        <ellipse cx={23} cy={20.5} rx={7} ry={4} fill="#fff" opacity={on ? 0.8 : 0.28} transform="rotate(-24 23 20.5)" />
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

/** Brushed metal ring around a 22 mm device. */
const Bezel = () => (
  <>
    <circle cx={28} cy={28.8} r={26} fill="#4d5966" />
    <circle cx={28} cy={27.5} r={26} fill="var(--steel)" />
    <circle cx={28} cy={27.5} r={24.5} fill="none" stroke="#fff" opacity={0.35} />
    <circle cx={28} cy={28} r={21} fill="#151c25" />
  </>
);
