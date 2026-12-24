import { useState } from 'react';
import { useStore } from '../store';
import { Button } from '../ui/controls';
import { HoldButton, LAMP_COLORS } from '../ui/devices';

type Point = [number, number];
const POSITION: Record<string, Point> = {
  'PS.+': [110, 130], 'PS.-': [110, 410],
  'S1.3': [320, 60], 'S1.4': [320, 215],
  'S2.1': [500, 60], 'S2.2': [500, 215],
  'CR.A1': [290, 295], 'CR.A2': [290, 500],
  'CR.12': [385, 295], 'CR.14': [435, 295], 'CR.11': [410, 500],
  'CR.22': [500, 295], 'CR.24': [550, 295], 'CR.21': [525, 500],
  'GL.1': [740, 60], 'GL.2': [740, 215],
  'RL.1': [740, 295], 'RL.2': [740, 500],
};
/** Labels that differ from the part after the dot. */
const LABEL: Record<string, string> = { 'PS.+': '+24V', 'PS.-': '0V', 'GL.1': 'X1', 'GL.2': 'X2', 'RL.1': 'X1', 'RL.2': 'X2' };

const wireColor = (volts: number | null) => (volts === null ? 'var(--wire)' : volts > 20 ? '#d8322a' : volts < 4 ? '#2f6fc0' : '#c98a12');

/** Hang a wire between two terminals like a loose lead. */
function lead([x1, y1]: Point, [x2, y2]: Point, index: number): string {
  const sag = 24 + (index % 5) * 9;
  return `M${x1} ${y1}C${x1 + sag} ${y1 + sag} ${x2 - sag} ${y2 + sag} ${x2} ${y2}`;
}

export function RelayTrainer() {
  const wires = useStore((s) => s.work.wires);
  const inputs = useStore((s) => s.relayInputs);
  const state = useStore((s) => s.relay);
  const canUndo = useStore((s) => s.past.length > 0);
  const { setWires, setRelayInputs, undo } = useStore.getState();
  const [from, setFrom] = useState<string | null>(null);

  const connect = (id: string) => {
    if (!from) return setFrom(id);
    setFrom(null);
    const exists = wires.some(([a, b]) => (a === from && b === id) || (a === id && b === from));
    if (from !== id && !exists) setWires([...wires, [from, id]]);
  };
  const status = !inputs.power
    ? 'Power is off.'
    : state.short
      ? 'Short circuit: +24V is wired straight to 0V. The fuse has opened.'
      : state.chatter
        ? 'The relay is chattering. Its coil feeds through its own NC contact.'
        : from
          ? `Click a second terminal to connect ${from.replace('.', ' ')}.`
          : 'Click two terminals to run a wire. Click a wire to remove it.';

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-sheet">
      <div className="flex shrink-0 items-center gap-2 border-b border-line bg-panel px-3 py-2">
        <Button active={inputs.power} aria-pressed={inputs.power} onClick={() => setRelayInputs({ power: !inputs.power })}>24 VDC supply: {inputs.power ? 'ON' : 'OFF'}</Button>
        <Button onClick={undo} disabled={!canUndo}>Undo</Button>
        <Button onClick={() => setWires([])} disabled={!wires.length}>Remove all wires</Button>
        <span role="status" className={`text-xs ${state.short || state.chatter ? 'font-bold text-danger' : 'text-muted'}`}>{status}</span>
      </div>
      <svg viewBox="0 0 880 560" className="min-h-0 w-full flex-1" role="group" aria-label="24 volt DC relay trainer">
        <rect x={10} y={10} width={860} height={540} rx={10} fill="var(--scene)" stroke="var(--line)" />

        <Panel x={45} y={160} w={130} h={220} title="POWER SUPPLY" />
        <rect x={65} y={240} width={90} height={42} rx={4} fill="#20272d" />
        <text x={110} y={269} textAnchor="middle" fontSize={22} className="font-mono" fill="#ff4b3e">{inputs.power && !state.short ? '24.0' : ' 0.0'}</text>
        <text x={110} y={310} textAnchor="middle" fontSize={13} fill="var(--muted)">VOLTS DC</text>

        <Panel x={260} y={85} w={120} h={106} title="S1 NO" />
        <Contact top={[320, 60]} bottom={[320, 215]} closed={inputs.s1} middle={150} />
        <Panel x={440} y={85} w={120} h={106} title="S2 NC" />
        <Contact top={[500, 60]} bottom={[500, 215]} closed={!inputs.s2} middle={150} />

        <Panel x={245} y={320} w={340} h={155} title="CONTROL RELAY CR1" />
        <path d="M290 295V370M290 430V500" stroke="var(--ink)" strokeWidth={2} />
        <rect x={268} y={370} width={44} height={60} fill={state.coil ? '#ffb52e' : 'var(--sheet)'} stroke="var(--ink)" strokeWidth={2} />
        <text x={290} y={405} textAnchor="middle" fontSize={13} fontWeight={700} fill={state.coil ? '#000' : 'var(--ink)'}>COIL</text>
        {[385, 500].map((nc) => (
          <g key={nc} stroke="var(--ink)" strokeWidth={2} fill="none">
            <path d={`M${nc} 295V385M${nc + 50} 295V385M${nc + 25} 500V445`} />
            <circle cx={nc} cy={388} r={4} /><circle cx={nc + 50} cy={388} r={4} />
            <line x1={nc + 25} y1={445} x2={state.coil ? nc + 47 : nc + 3} y2={392} strokeWidth={4} stroke="var(--accent)" />
          </g>
        ))}

        {([['GREEN', 60, 215, 'green'], ['RED', 295, 500, 'red']] as const).map(([name, top, bottom, key]) => {
          const y = (top + bottom) / 2;
          return (
          <g key={key}>
            <path d={`M740 ${top}V${bottom}`} stroke="var(--ink)" strokeWidth={2} />
            {state[key] && <circle cx={740} cy={y} r={56} fill={LAMP_COLORS[key]} opacity={0.35} />}
            <circle cx={740} cy={y} r={38} fill="var(--steel)" />
            <circle cx={740} cy={y} r={30} fill="var(--sheet)" />
            <circle cx={740} cy={y} r={30} fill={LAMP_COLORS[key]} opacity={state[key] ? 1 : 0.25} />
            <text x={796} y={y + 4} fontSize={12} fontWeight={700} fill="var(--ink)">{name}</text>
          </g>
          );
        })}

        {wires.map(([a, b], i) => (
          <g key={`${a}-${b}`} role="button" tabIndex={0} aria-label={`Remove wire ${a} to ${b}`} className="group outline-none" style={{ cursor: 'pointer' }}
            onClick={() => setWires(wires.filter((_, j) => j !== i))}
            onKeyDown={(e) => (e.key === 'Delete' || e.key === 'Backspace') && setWires(wires.filter((_, j) => j !== i))}>
            <title>Click to remove this wire</title>
            <path d={lead(POSITION[a], POSITION[b], i)} stroke="transparent" strokeWidth={14} fill="none" />
            <path d={lead(POSITION[a], POSITION[b], i)} stroke={wireColor(state.volts[a])} strokeWidth={3} strokeLinecap="round" fill="none" className="group-hover:opacity-50 group-focus-visible:opacity-50" />
          </g>
        ))}

        {Object.entries(POSITION).map(([id, [x, y]]) => (
          <g key={id} role="button" tabIndex={0} aria-label={`Terminal ${id}`} style={{ cursor: 'pointer' }} className="group outline-none"
            onClick={() => connect(id)} onKeyDown={(e) => e.key === 'Enter' && connect(id)}>
            <circle cx={x} cy={y} r={17} fill="transparent" />
            <circle cx={x} cy={y} r={from === id ? 13 : 10} fill={from === id ? 'var(--accent)' : '#d9b64a'} stroke="#6b5516" strokeWidth={2} className="group-hover:stroke-accent group-focus-visible:stroke-accent" />
            <path d={`M${x - 5} ${y}h10`} stroke="#6b5516" strokeWidth={2} />
            <text x={x + (id.startsWith('PS') ? 0 : -17)} y={id === 'PS.+' ? y - 18 : id === 'PS.-' ? y + 30 : y + 4} textAnchor={id.startsWith('PS') ? 'middle' : 'end'} fontSize={13} fontWeight={700} fill="var(--ink)" stroke="var(--scene)" strokeWidth={4} paintOrder="stroke">{LABEL[id] ?? id.split('.')[1]}</text>
          </g>
        ))}
      </svg>
      <div className="flex shrink-0 items-center justify-center gap-8 border-t border-line bg-panel py-2">
        {([['s1', 'S1 GREEN (NO)', '#1f9d4d'], ['s2', 'S2 RED (NC)', '#c8342b']] as const).map(([key, label, color]) => (
          <HoldButton key={key} label={label} color={color} down={inputs[key]} onChange={(down) => setRelayInputs({ [key]: down })} />
        ))}
        <p className="max-w-60 text-xs text-muted">Hold a button to press it. Red wires carry 24 V, blue wires are at 0 V, gray wires are not connected to the supply.</p>
      </div>
    </main>
  );
}

function Panel({ x, y, w, h, title }: { x: number; y: number; w: number; h: number; title: string }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx={6} fill="var(--sheet)" stroke="var(--line)" strokeWidth={2} />
      <text x={x + 10} y={y + 18} fontSize={12} fontWeight={700} fill="var(--muted)">{title}</text>
    </>
  );
}

function Contact({ top, bottom, closed, middle }: { top: Point; bottom: Point; closed: boolean; middle: number }) {
  const [x] = top;
  return (
    <g stroke="var(--ink)" strokeWidth={2} fill="none">
      <path d={`M${x} ${top[1]}V${middle - 22}M${x} ${bottom[1]}V${middle + 18}`} />
      <line x1={x} y1={middle + 18} x2={closed ? x : x + 22} y2={middle - 20} stroke="var(--accent)" strokeWidth={4} />
    </g>
  );
}
