import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { wireCurrents, wireRoles, type RelayState, type WireRole } from '../sim/relay';
import { useStore } from '../store';
import { Button, Dialog, Segmented } from '../ui/controls';
import { HoldButton, LAMP_COLORS } from '../ui/devices';
import { Icon } from '../ui/icons';
import { DUCTS, jumperPath, PANEL, RISERS, roundedPath, routeWires, TERMINAL_AT, type Point } from './wire-routing';

/** Text beside each terminal screw. */
const LEGEND: Record<string, string> = {
  'PS.+': '+24V', 'PS.-': '0V',
  'S1.3': '3', 'S1.4': '4', 'S2.1': '1', 'S2.2': '2',
  'CR.A1': 'A1', 'CR.A2': 'A2',
  'CR.11': '11 COM', 'CR.12': '12 NC', 'CR.14': '14 NO',
  'CR.21': '21 COM', 'CR.22': '22 NC', 'CR.24': '24 NO',
  'GL.1': 'X1', 'GL.2': 'X2', 'RL.1': 'X1', 'RL.2': 'X2',
};
/** Insulation and its lighter shine. */
const INSULATION: Record<WireRole, [string, string]> = {
  plus: ['#ef4444', '#fecaca'],
  minus: ['#3b82f6', '#bfdbfe'],
  switched: ['#f59e0b', '#fde68a'],
  floating: ['#64748b', '#cbd5e1'],
};
/** These have a neighbour close on their right. */
const LEFT_LABELS = new Set(['CR.12', 'CR.22']);
const WIRE_STYLES = [{ id: 'duct', label: 'Neat Duct' }, { id: 'jumper', label: 'Jumper Leads' }] as const;

const volts = (value: number | null): string => (value === null ? 'not connected' : `${value.toFixed(1)} V`);
const byKey = (keys: string[], action: () => void) => (e: KeyboardEvent) => {
  if (!keys.includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  action();
};

export function RelayTrainer() {
  const wires = useStore((s) => s.work.wires);
  const inputs = useStore((s) => s.relayInputs);
  const state = useStore((s) => s.relay);
  const style = useStore((s) => s.settings.wireStyle);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const firstVisit = useStore((s) => !s.settings.wiringSeen && s.labId === 1);
  const { setWires, setRelayInputs, undo, redo, configure } = useStore.getState();
  const [from, setFrom] = useState<string | null>(null);
  const [cursor, setCursor] = useState<Point | null>(null);
  /** Wire or terminal under the pointer. */
  const [hover, setHover] = useState<{ wire: number } | { terminal: string } | null>(null);
  const [help, setHelp] = useState(firstVisit);

  const paths = useMemo(
    () => (style === 'duct' ? routeWires(wires).map(roundedPath) : wires.map(jumperPath)),
    [wires, style],
  );
  const roles = wireRoles(wires, state.volts);
  const currents = useMemo(() => wireCurrents(wires, inputs, state), [wires, inputs, state]);

  useEffect(() => {
    const cancel = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setFrom(null);
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, []);

  const connect = (id: string) => {
    if (!from) return setFrom(id);
    setFrom(null);
    const exists = wires.some(([a, b]) => (a === from && b === id) || (a === id && b === from));
    if (from !== id && !exists) setWires([...wires, [from, id]]);
  };
  const remove = (index: number) => {
    setHover(null);
    setWires(wires.filter((_, i) => i !== index));
  };
  const follow = (e: PointerEvent<SVGSVGElement>) => {
    if (!from) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    setCursor({ x, y });
  };
  const cancel = (e: MouseEvent) => {
    if (!from) return;
    e.preventDefault();
    setFrom(null);
  };

  const over = !hover ? null : 'wire' in hover ? wires[hover.wire]?.[0] : hover.terminal;
  const node = over ? state.node[over] : null;
  const same = (terminal: string) => state.node[terminal] === node;
  const hovered = hover && 'wire' in hover ? wires[hover.wire] : null;
  const callout = hovered
    ? `${hovered[0]} → ${hovered[1]} | ${volts(state.volts[hovered[0]])} | Click to disconnect`
    : hover && 'terminal' in hover
      ? `${hover.terminal} | ${volts(state.volts[hover.terminal])}`
      : '';
  const alarm = inputs.power && (state.short || state.chatter);
  const status = !inputs.power
    ? 'Power is off.'
    : state.short
      ? 'Short circuit: +24V is wired straight to 0V. The fuse has opened.'
      : state.chatter
        ? 'The relay is chattering. Its coil feeds through its own NC contact.'
        : from
          ? `Click a second terminal to connect ${from}. Press Esc or right-click to cancel.`
          : callout || 'Click two terminals to run a wire. Click a wire to remove it.';

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-surface-2">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface-1 px-3 py-2">
        <Button icon="bolt" variant={inputs.power ? 'success' : 'default'} aria-pressed={inputs.power} onClick={() => setRelayInputs({ power: !inputs.power })}>
          24 VDC supply: {inputs.power ? 'ON' : 'OFF'}
        </Button>
        <Button icon="undo" onClick={undo} disabled={!canUndo}>Undo</Button>
        <Button icon="redo" onClick={redo} disabled={!canRedo}>Redo</Button>
        <Button icon="trash" onClick={() => setWires([])} disabled={!wires.length}>Remove all wires</Button>
        <label className="flex items-center gap-2 text-xs text-muted">
          Wire style:
          <Segmented label="Wire style" options={WIRE_STYLES} value={style} onChange={(wireStyle) => configure({ wireStyle })} />
        </label>
        <Button className="ml-auto" icon="help" onClick={() => setHelp(true)}>How to Wire</Button>
      </div>
      <p role="status" className={`shrink-0 border-b border-line px-3 py-1.5 text-xs ${alarm ? 'bg-danger-soft font-bold text-danger' : 'text-muted'}`}>{status}</p>

      <svg viewBox={`0 0 ${PANEL.w} ${PANEL.h}`} className="min-h-0 w-full flex-1" role="group" aria-label="24 volt DC relay trainer"
        onPointerMove={follow} onPointerLeave={() => setCursor(null)} onContextMenu={cancel}>
        <Panels state={state} />

        {wires.map(([a, b], i) => {
          const [color, shine] = INSULATION[roles[i]];
          const dim = node !== null && !same(a);
          const flow = currents[i];
          return (
            <g key={`${a}-${b}`} data-wire={`${a} ${b}`} role="button" tabIndex={0} aria-label={`Remove wire ${a} to ${b}, ${volts(state.volts[a])}${flow ? ', carrying current' : ''}`}
              className="group cursor-pointer outline-none transition-opacity" opacity={dim ? 0.22 : 1} fill="none" strokeLinecap="round"
              onClick={() => !from && remove(i)} onKeyDown={byKey(['Delete', 'Backspace'], () => remove(i))}
              onPointerEnter={() => setHover({ wire: i })} onPointerLeave={() => setHover(null)}
              onFocus={() => setHover({ wire: i })} onBlur={() => setHover(null)}>
              <path d={paths[i]} stroke="transparent" strokeWidth={9} />
              <path d={paths[i]} stroke="#0b1220" strokeWidth={6} className="group-focus-visible:stroke-accent" />
              <path d={paths[i]} stroke={color} strokeWidth={4} />
              <path d={paths[i]} stroke={shine} strokeWidth={1} opacity={0.65} />
              {flow !== 0 && (
                <path d={paths[i]} stroke="#fff" strokeWidth={2.6} strokeDasharray="6 20" className="current" style={{ animationDirection: flow > 0 ? 'normal' : 'reverse' }} />
              )}
            </g>
          );
        })}

        {from && cursor && (
          <path d={`M${TERMINAL_AT[from].x} ${TERMINAL_AT[from].y}L${cursor.x} ${cursor.y}`} stroke="var(--accent)" strokeWidth={3} strokeDasharray="8 6" strokeLinecap="round" pointerEvents="none" />
        )}

        {Object.entries(TERMINAL_AT).map(([id, { x, y }]) => {
          const wired = wires.some((w) => w.includes(id));
          const dim = node !== null && !same(id);
          return (
            <g key={id} role="button" tabIndex={0} aria-label={`Terminal ${id} (${LEGEND[id]}), ${volts(state.volts[id])}`} className="group cursor-pointer outline-none" opacity={dim ? 0.45 : 1}
              onClick={() => connect(id)} onKeyDown={byKey(['Enter', ' '], () => connect(id))}
              onPointerEnter={() => setHover({ terminal: id })} onPointerLeave={() => setHover(null)}>
              <circle cx={x} cy={y} r={18} fill="transparent" />
              {from === id && <circle cx={x} cy={y} r={16} fill="none" stroke="var(--accent)" strokeWidth={3} />}
              {/* A wired screw holds a crimped ring lug */}
              {wired && <circle cx={x} cy={y} r={13.5} fill="none" stroke="#cbd5e1" strokeWidth={3.5} />}
              <circle cx={x} cy={y} r={10.5} fill="url(#brass)" stroke="#5c4710" strokeWidth={1.5} className="group-hover:stroke-accent group-hover:stroke-3 group-focus-visible:stroke-accent group-focus-visible:stroke-3" />
              <path d={`M${x - 5.5} ${y - 3}L${x + 5.5} ${y + 3}`} stroke="#5c4710" strokeWidth={2.4} strokeLinecap="round" />
              <text x={LEFT_LABELS.has(id) ? x - 19 : x + 19} textAnchor={LEFT_LABELS.has(id) ? 'end' : 'start'} y={y + 4} fontSize={12} fontWeight={700} className="font-mono" fill="var(--ink)">{LEGEND[id]}</text>
            </g>
          );
        })}

        {hovered && <Callout text={callout} at={midpoint(hovered)} />}
      </svg>

      <div className="flex shrink-0 items-center justify-center gap-8 border-t border-line bg-surface-1 py-2">
        {([['s1', 'S1 GREEN (NO)', 'green'], ['s2', 'S2 RED (NC)', 'red']] as const).map(([key, label, color]) => (
          <HoldButton key={key} label={label} color={color} down={inputs[key]} onChange={(down) => setRelayInputs({ [key]: down })} />
        ))}
        <ul className="grid grid-cols-2 gap-x-5 gap-y-1 text-xs text-muted">
          {([['plus', '+24 V'], ['minus', '0 V'], ['switched', 'Switched'], ['floating', 'Not connected']] as const).map(([role, text]) => (
            <li key={role} className="flex items-center gap-2"><span className="h-1.5 w-6 rounded-full" style={{ background: INSULATION[role][0] }} />{text}</li>
          ))}
          <li className="col-span-2">Moving dashes show where current flows, from +24 V to 0 V.</li>
        </ul>
      </div>
      {help && <HowToWire onClose={() => { setHelp(false); configure({ wiringSeen: true }); }} />}
    </main>
  );
}

const midpoint = ([a, b]: [string, string]): Point => ({
  x: (TERMINAL_AT[a].x + TERMINAL_AT[b].x) / 2,
  y: (TERMINAL_AT[a].y + TERMINAL_AT[b].y) / 2,
});

function Callout({ text, at }: { text: string; at: Point }) {
  const width = text.length * 7.3 + 20;
  const x = Math.max(8, Math.min(PANEL.w - width - 8, at.x - width / 2));
  return (
    <g pointerEvents="none">
      <rect x={x} y={at.y - 15} width={width} height={28} rx={6} fill="#0b1220" stroke="#82b1ff" />
      <text x={x + 10} y={at.y + 4} fontSize={12} fontWeight={600} className="font-mono" fill="#e5ecf6">{text}</text>
    </g>
  );
}

/** Everything that does not move with the wires: duct, supply, buttons, relay and lamps. */
function Panels({ state }: { state: RelayState }) {
  const inputs = useStore((s) => s.relayInputs);
  const setRelayInputs = useStore((s) => s.setRelayInputs);
  const { coil, short } = state;
  return (
    <>
      <defs>
        <radialGradient id="brass" cx="35%" cy="30%"><stop offset="0" stopColor="#fff0bf" /><stop offset="0.5" stopColor="#d9b64a" /><stop offset="1" stopColor="#94731d" /></radialGradient>
        <pattern id="slots-h" width={10} height={8} patternUnits="userSpaceOnUse"><rect width={6} height={8} fill="#3f7ac4" /></pattern>
        <pattern id="slots-v" width={8} height={10} patternUnits="userSpaceOnUse"><rect width={8} height={6} fill="#3f7ac4" /></pattern>
      </defs>
      <rect x={6} y={6} width={PANEL.w - 12} height={PANEL.h - 12} rx={12} fill="var(--scene)" stroke="var(--line)" strokeWidth={2} />

      {/* Slotted wire duct */}
      {[...RISERS, ...DUCTS].map((d) => <rect key={`${d.x} ${d.y}`} {...rect(d)} rx={4} fill="#12294a" />)}
      {RISERS.map((d) => [d.x, d.x + d.w - 7].map((x) => <rect key={x} x={x} y={d.y} width={7} height={d.h} fill="url(#slots-v)" />))}
      {DUCTS.map((d) => (
        <g key={d.y}>
          {RISERS.map((r) => <rect key={r.x} x={r.x} y={d.y} width={r.w} height={d.h} fill="#12294a" />)}
          {[d.y, d.y + d.h - 7].map((y) => <rect key={y} x={d.x} y={y} width={d.w} height={7} fill="url(#slots-h)" />)}
        </g>
      ))}

      {/* 24 VDC supply */}
      <Module x={32} y={120} w={152} h={400} title="POWER SUPPLY" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={56} y={370 + i * 14} width={104} height={5} rx={2.5} fill="var(--line)" />)}
      <rect x={52} y={170} width={112} height={54} rx={6} fill="#0b1220" stroke="var(--steel)" strokeWidth={3} />
      <text x={108} y={207} textAnchor="middle" fontSize={27} fontWeight={700} className="font-mono" fill="#ff5a4d">{inputs.power && !short ? '24.0' : '0.0'}</text>
      <text x={108} y={248} textAnchor="middle" fontSize={12} fill="var(--muted)">VOLTS DC</text>
      <circle cx={88} cy={290} r={6} fill={short && inputs.power ? '#ef4444' : inputs.power ? '#34d399' : '#475569'} />
      <text x={102} y={294} fontSize={12} fontWeight={700} fill="var(--ink)">{short && inputs.power ? 'FUSE' : 'DC OK'}</text>
      <path d="M108 104V120M108 520V536" stroke="var(--steel)" strokeWidth={6} />

      {/* Pushbuttons */}
      {([['s1', 305, 'S1: 3-4 (NO)', '#1f9d4d', inputs.s1], ['s2', 525, 'S2: 1-2 (NC)', '#d13a31', !inputs.s2]] as const).map(([key, x, title, color, closed]) => {
        const down = inputs[key];
        return (
          <g key={key}>
            <Module x={x - 45} y={116} w={178} h={124} title={title} />
            <path d={`M${x} 104V162M${x} 252V202`} stroke="var(--ink)" strokeWidth={2.5} fill="none" />
            <circle cx={x} cy={162} r={3.5} fill="var(--ink)" /><circle cx={x} cy={202} r={3.5} fill="var(--ink)" />
            <line x1={x} y1={202} x2={closed ? x : x - 22} y2={closed ? 163 : 168} stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" />
            <g className="cursor-pointer" style={{ touchAction: 'none' }}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setRelayInputs({ [key]: true }); }}
              onLostPointerCapture={() => setRelayInputs({ [key]: false })}>
              <title>Hold to press</title>
              <circle cx={x + 78} cy={184} r={30} fill="var(--steel)" />
              <circle cx={x + 78} cy={184} r={25} fill="#1b2430" />
              <circle cx={x + 78} cy={down ? 185 : 182} r={down ? 19 : 21} fill={color} />
              <ellipse cx={x + 78} cy={down ? 178 : 173} rx={12} ry={5} fill="#fff" opacity={down ? 0.12 : 0.3} />
            </g>
          </g>
        );
      })}

      {/* Control relay */}
      <Module x={250} y={400} w={452} h={124} title="" />
      <path d="M290 388V432M290 484V536" stroke="var(--ink)" strokeWidth={2.5} />
      <rect x={268} y={432} width={44} height={52} rx={3} fill={coil ? '#ffb52e' : 'var(--surface-2)'} stroke="var(--ink)" strokeWidth={2} />
      <path d="M268 445h44M268 458h44M268 471h44" stroke={coil ? '#7a4d00' : 'var(--muted)'} />
      <text x={299} y={516} fontSize={10.5} fontWeight={700} fill="var(--muted)">CR1 Coil: A1-A2</text>
      {([[430, 'start', 'Pole 1: 11 COM / 12 NC / 14 NO'], [625, 'end', 'Pole 2: 21 COM / 22 NC / 24 NO']] as const).map(([x, anchor, name]) => {
        const [pole, contacts] = name.split(': ');
        const textX = anchor === 'start' ? x + 10 : x - 10;
        return (
          <g key={x}>
            <path d={`M${x - 35} 388V436M${x + 35} 388V436M${x} 536V490`} stroke="var(--ink)" strokeWidth={2.5} fill="none" />
            <circle cx={x - 35} cy={438} r={4} fill="var(--ink)" /><circle cx={x + 35} cy={438} r={4} fill="var(--ink)" /><circle cx={x} cy={490} r={4} fill="var(--ink)" />
            <line x1={x} y1={490} x2={coil ? x + 33 : x - 33} y2={441} stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" />
            <text x={textX} textAnchor={anchor} y={503} fontSize={10.5} fontWeight={700} fill="var(--muted)">{pole}</text>
            <text x={textX} textAnchor={anchor} y={516} fontSize={9} fill="var(--muted)">{contacts.replaceAll(' / ', '/').replaceAll(' ', '')}</text>
          </g>
        );
      })}
      <path d={`M312 458H${coil ? 463 : 397}`} stroke="var(--muted)" strokeDasharray="4 4" />

      {/* Lamps */}
      {([['green', 178, 'Green Lamp X1-X2'], ['red', 462, 'Red Lamp X1-X2']] as const).map(([key, y, title]) => (
        <g key={key}>
          <Module x={790} y={y - 62} w={164} h={124} title="" />
          <text x={847} y={y - 45} fontSize={10.5} fontWeight={700} fill="var(--muted)">{title}</text>
          <path d={`M840 ${y - 74}V${y}H900V${y + 74}`} stroke="var(--ink)" strokeWidth={2.5} fill="none" />
          {state[key] && <circle cx={870} cy={y + 8} r={54} fill={LAMP_COLORS[key]} opacity={0.35} />}
          <circle cx={870} cy={y + 8} r={35} fill="var(--steel)" />
          <circle cx={870} cy={y + 8} r={28} fill="#1b2430" />
          <circle cx={870} cy={y + 8} r={27} fill={LAMP_COLORS[key]} opacity={state[key] ? 1 : 0.32} />
          <ellipse cx={862} cy={y - 4} rx={11} ry={6} fill="#fff" opacity={state[key] ? 0.7 : 0.25} />
        </g>
      ))}
    </>
  );
}

const rect = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => ({ x, y, width: w, height: h });

function Module({ title, ...box }: { x: number; y: number; w: number; h: number; title: string }) {
  return (
    <>
      <rect {...rect(box)} rx={8} fill="var(--surface-1)" stroke="var(--line)" strokeWidth={2} />
      <text x={box.x + box.w / 2} y={box.y + 18} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="var(--muted)">{title}</text>
    </>
  );
}

const WIRING_STEPS = [
  ['Click a brass terminal', 'It gets a blue ring. A dashed line follows your pointer.'],
  ['Click the destination terminal', 'The wire appears and finds its own way through the duct. Esc or a right-click cancels.'],
  ['Hold S1 or S2 to test', 'Press the buttons below the panel. Moving dashes show the current. Shift-click keeps a button pressed.'],
  ['Click a wire to remove it', 'Point at a wire to see its voltage and everything that is joined to it.'],
];

function HowToWire({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to wire the relay trainer" onClose={onClose} className="w-[34rem]">
      <ol className="space-y-3 p-4">
        {WIRING_STEPS.map(([title, text], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-accent">{i + 1}</span>
            <span><strong className="block">{title}</strong><span className="text-muted">{text}</span></span>
          </li>
        ))}
        <li className="flex gap-3 rounded-lg bg-surface-2 p-3 text-muted"><Icon name="bulb" size={18} className="text-gold" />Every working circuit is one loop: from +24V, through a contact and a load, back to 0V.</li>
      </ol>
      <div className="flex justify-end border-t border-line p-3"><Button variant="primary" size="md" onClick={onClose}>Start wiring</Button></div>
    </Dialog>
  );
}
