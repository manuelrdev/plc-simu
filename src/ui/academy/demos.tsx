import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { LessonId } from '../../academy/topics';
import { ladder } from '../../engine/mnemonic';
import { Plc } from '../../engine/plc';
import { parseAddress } from '../../engine/address';
import { LadderPreview } from '../../ladder/LadderPreview';
import { Badge, Button, Segmented } from '../controls';
import { LAMP_COLORS } from '../devices';
import { Icon } from '../icons';
import { Waveform } from '../Waveform';
import { HardwareDemo } from './HardwareDemo';
import { Figure, Indicator, Momentary, useScanning } from './LiveLadder';

/** Lessons with a drawing of their own. The others run a small program. */
export const DEMOS: Partial<Record<LessonId, ComponentType>> = {
  'ac-dc': AcDcDemo,
  circuits: CircuitDemo,
  relays: RelayDemo,
  'plc-hardware': HardwareDemo,
  scan: ScanDemo,
  'xic-xio': TruthDemo,
  timers: TimerDemo,
};

const LIVE = 'var(--live)';
const DEAD = 'var(--wire)';

/** One loop: supply, contact, lamp. The wire can be cut. */
function Loop({ title, closed, cut, note }: { title: string; closed: boolean; cut: boolean; note: string }) {
  const on = closed && !cut;
  const wire = { stroke: on ? LIVE : DEAD, strokeWidth: 3, fill: 'none' } as const;
  return (
    <svg viewBox="0 0 280 170" className="w-full" role="img" aria-label={`${title}: lamp ${on ? 'on' : 'off'}`}>
      <text x={140} y={12} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--ink)">{title}</text>
      <path d="M30 60V40H95M155 40H178M196 40H240V66M240 114V140H30V100" {...wire} />
      {on && <path d="M30 60V40H95L155 40H240V66M240 114V140H30V100" stroke="#fff" strokeWidth={2} fill="none" strokeDasharray="6 20" className="current" />}
      <path d="M12 60H48M20 72H40M12 84H48M20 96H40" stroke="var(--ink)" strokeWidth={3} />
      <text x={54} y={82} fontSize={11} fill="var(--muted)">24 V</text>
      <circle cx={95} cy={40} r={4} fill="var(--ink)" /><circle cx={155} cy={40} r={4} fill="var(--ink)" />
      <line x1={95} y1={40} x2={closed ? 155 : 151} y2={closed ? 40 : 22} stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" />
      {cut ? <path d="M182 32l10 16M192 32l-10 16" stroke="var(--danger)" strokeWidth={3} /> : <path d="M178 40H196" {...wire} />}
      {on && <circle cx={240} cy={90} r={34} fill={LAMP_COLORS.yellow} opacity={0.35} />}
      <circle cx={240} cy={90} r={23} fill={on ? LAMP_COLORS.yellow : 'var(--surface-1)'} stroke="var(--ink)" strokeWidth={2.5} />
      <path d="M224 74l32 32M256 74l-32 32" stroke="var(--ink)" strokeWidth={2} />
      <text x={135} y={162} textAnchor="middle" fontSize={11} fill="var(--muted)">{note}</text>
    </svg>
  );
}

const EQUIPMENT = {
  ac: ['Three-phase induction motors: conveyors, pumps, fans', 'Line side of a variable frequency drive', 'Control transformers', '120 VAC contactor and starter coils', '120 VAC solenoid valves', 'Loads on triac outputs', 'Factory lighting and HVAC compressors', '120 VAC outlets'],
  dc: ['24 VDC power supplies (1606-XLP, output side)', 'PLC processor and DC I/O modules', 'Photoeyes and proximity sensors', '24 VDC control relay coils', 'LED pilot lights', 'DC and servo motors', '4–20 mA and 0–10 VDC transmitters', 'Batteries and UPS backup'],
};

function AcDcDemo() {
  const [kind, setKind] = useState<'dc' | 'ac'>('dc');
  const dc = kind === 'dc';
  return (
    <Figure>
      <Segmented label="Supply" value={kind} onChange={setKind} options={[{ id: 'dc', label: '24 VDC' }, { id: 'ac', label: '120 VAC, 60 Hz' }]} />
      <div className="mt-3">
        <Waveform traces={[dc ? { name: '24 VDC', shape: 'dc' } : { name: '120 VAC', shape: 'sine' }]}
          note={dc ? 'The voltage stays on one side of 0 V, so plus stays plus.' : 'Each full wave takes 16.7 ms. The current changes direction at every crossing of 0 V.'} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {(['ac', 'dc'] as const).map((k) => (
          <section key={k} className={`rounded-md border p-3 ${k === kind ? 'border-accent' : 'border-line'}`}>
            <h4 className="font-bold">{k.toUpperCase()} equipment</h4>
            <ul className="mt-1 space-y-1 text-xs text-muted">{EQUIPMENT[k].map((e) => <li key={e} className="flex gap-1.5"><Icon name={k === 'ac' ? 'bolt' : 'plug'} size={13} className="mt-0.5 text-accent" />{e}</li>)}</ul>
          </section>
        ))}
      </div>
    </Figure>
  );
}

function CircuitDemo() {
  const [down, setDown] = useState(false);
  const [cut, setCut] = useState(false);
  return (
    <Figure>
      <div className="grid grid-cols-2 gap-4">
        <Loop title="Normally open (NO)" closed={down} cut={false} note={down ? 'Pressed: closed' : 'At rest: open'} />
        <Loop title="Normally closed (NC)" closed={!down} cut={false} note={down ? 'Pressed: open' : 'At rest: closed'} />
      </div>
      <div className="mt-1 flex justify-center"><Momentary label="Hold both buttons" down={down} onChange={setDown} /></div>
      <h4 className="mt-4 border-t border-line pt-3 font-bold">Why an E-stop is normally closed</h4>
      <p className="text-xs text-muted">Both circuits tell a machine whether it may run. Cut the wire and see which one notices.</p>
      <div className="mt-2 grid grid-cols-2 gap-4">
        <div>
          <Loop title="NC E-stop" closed cut={cut} note={cut ? 'Lamp off: the machine stops' : 'Lamp on: OK to run'} />
          <p className={`text-center text-xs font-semibold ${cut ? 'text-live' : 'text-muted'}`}>{cut ? 'Safe. A broken wire looks like a pressed button.' : 'Healthy'}</p>
        </div>
        <div>
          <Loop title="NO E-stop" closed={false} cut={cut} note={cut ? 'Lamp off, the same as before' : 'Lamp off: OK to run'} />
          <p className={`text-center text-xs font-semibold ${cut ? 'text-danger' : 'text-muted'}`}>{cut ? 'Dangerous. Nobody knows that the button is dead.' : 'Looks healthy'}</p>
        </div>
      </div>
      <div className="mt-2 flex justify-center">
        <Button size="md" variant={cut ? 'default' : 'danger'} onClick={() => setCut(!cut)}>{cut ? 'Repair the wires' : 'Cut the wires'}</Button>
      </div>
    </Figure>
  );
}

function RelayDemo() {
  const [on, setOn] = useState(false);
  return (
    <Figure>
      <svg viewBox="0 0 520 190" className="mx-auto w-full max-w-lg" role="img" aria-label={`Relay coil ${on ? 'energized, NO contact closed' : 'off, NC contact closed'}`}>
        <path d="M60 20V65M60 125V170" stroke={on ? LIVE : DEAD} strokeWidth={3} />
        <rect x={30} y={65} width={60} height={60} rx={4} fill={on ? '#ffb52e' : 'var(--surface-1)'} stroke="var(--ink)" strokeWidth={2} />
        <path d="M30 80h60M30 95h60M30 110h60" stroke={on ? '#7a4d00' : 'var(--muted)'} />
        <text x={70} y={30} fontSize={12} fontWeight={700} fill="var(--ink)">A1</text><text x={70} y={170} fontSize={12} fontWeight={700} fill="var(--ink)">A2</text>
        <path d={`M90 95H${on ? 262 : 218}`} stroke="var(--muted)" strokeDasharray="5 5" strokeWidth={2} />
        <path d="M200 20V62M280 20V62" stroke="var(--ink)" strokeWidth={3} />
        <path d="M200 20V62" stroke={on ? DEAD : LIVE} strokeWidth={3} /><path d="M280 20V62" stroke={on ? LIVE : DEAD} strokeWidth={3} />
        <path d="M240 130V170" stroke={LIVE} strokeWidth={3} />
        <circle cx={200} cy={64} r={5} fill="var(--ink)" /><circle cx={280} cy={64} r={5} fill="var(--ink)" /><circle cx={240} cy={130} r={5} fill="var(--ink)" />
        <line x1={240} y1={130} x2={on ? 277 : 203} y2={68} stroke="var(--accent)" strokeWidth={6} strokeLinecap="round" />
        <g fontSize={12} fontWeight={700} fill="var(--ink)">
          <text x={192} y={30} textAnchor="end">12 NC</text><text x={290} y={30}>14 NO</text><text x={250} y={170}>11 COM</text>
        </g>
        <text x={330} y={92} fontSize={13} fontWeight={700} fill="var(--ink)">{on ? 'Coil on:' : 'Coil off:'}</text>
        <text x={330} y={112} fontSize={13} fill="var(--muted)">{on ? '11 is joined to 14 (NO)' : '11 is joined to 12 (NC)'}</text>
      </svg>
      <div className="flex justify-center"><Momentary label="Hold to energize the coil" down={on} onChange={setOn} /></div>
    </Figure>
  );
}

const PHASES = [
  { title: 'Read inputs', text: 'The state of every input terminal is copied into the input image (file I).' },
  { title: 'Solve program', text: 'The rung is solved with the copy. The result goes into the output image (file O).' },
  { title: 'Write outputs', text: 'The output image is copied to the real output terminals. Only now does the lamp change.' },
  { title: 'Housekeeping', text: 'The processor checks itself and talks to the PC. Then it starts again.' },
];
const FILES = [
  ['O', 'Outputs', 'O:0/0'], ['I', 'Inputs', 'I:0/3'], ['B3', 'Your own bits', 'B3:0/0'],
  ['T4', 'Timers', 'T4:0/DN'], ['C5', 'Counters', 'C5:0.ACC'], ['N7', 'Whole numbers', 'N7:0'],
];

function ScanDemo() {
  const [button, setButton] = useState(false);
  const [phase, setPhase] = useState(3);
  const [image, setImage] = useState({ input: false, output: false, lamp: false });
  const next = () => {
    const now = (phase + 1) % PHASES.length;
    setPhase(now);
    setImage((i) => (now === 0 ? { ...i, input: button } : now === 1 ? { ...i, output: i.input } : now === 2 ? { ...i, lamp: i.output } : i));
  };
  return (
    <Figure>
      <ol className="grid grid-cols-4 gap-2">
        {PHASES.map(({ title }, i) => (
          <li key={title} aria-current={i === phase ? 'step' : undefined}
            className={`rounded-md border p-2 text-center text-xs font-semibold ${i === phase ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}>
            {i + 1}. {title}
          </li>
        ))}
      </ol>
      <p className="mt-2 min-h-9 text-xs text-muted">{PHASES[phase].text}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="md" active={button} role="switch" aria-checked={button} onClick={() => setButton(!button)}>Button: {button ? 'pressed' : 'released'}</Button>
        <Icon name="arrow-right" className="text-muted" />
        <Indicator label="Input image" on={image.input} />
        <Icon name="arrow-right" className="text-muted" />
        <Indicator label="Output image" on={image.output} />
        <Icon name="arrow-right" className="text-muted" />
        <Indicator label="Lamp" on={image.lamp} />
      </div>
      <div className="mt-3 flex items-center justify-center gap-3">
        <Button variant="primary" size="md" icon="step" onClick={next}>Next phase</Button>
        <span className="text-xs text-muted">Change the button in the middle of a scan. The program does not notice until the next read.</span>
      </div>
      <table className="mt-4 w-full border-t border-line text-xs">
        <thead><tr className="text-left text-muted"><th className="py-1.5 font-medium">File</th><th className="font-medium">What it holds</th><th className="font-medium">Example</th></tr></thead>
        <tbody>{FILES.map(([file, use, example]) => <tr key={file} className="border-t border-line"><td className="py-1 font-mono font-bold">{file}</td><td>{use}</td><td className="font-mono">{example}</td></tr>)}</tbody>
      </table>
    </Figure>
  );
}

function TruthDemo() {
  const [type, setType] = useState<'NO' | 'NC'>('NO');
  const [down, setDown] = useState(false);
  const closed = (type === 'NC') !== down;
  const cell = (op: 'XIC' | 'XIO', bit: 0 | 1) => {
    const isTrue = (op === 'XIC') === (bit === 1);
    const now = Number(closed) === bit;
    return (
      <td key={bit} className={`border border-line p-3 text-center ${now ? 'bg-accent-soft outline-2 -outline-offset-2 outline-accent' : ''}`}>
        <Badge tone={isTrue ? 'live' : 'danger'} icon={isTrue ? 'check' : 'close'}>{isTrue ? 'TRUE' : 'FALSE'}</Badge>
        {now && <span className="mt-1 block text-[11px] font-semibold text-accent">now</span>}
      </td>
    );
  };
  return (
    <Figure>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Contact type" value={type} onChange={setType} options={[{ id: 'NO', label: 'NO button' }, { id: 'NC', label: 'NC button (E-stop)' }]} />
        <Momentary label="Hold the button" down={down} onChange={setDown} />
        <span className="flex items-center gap-1.5 text-xs">
          {down ? 'Pressed' : 'At rest'} <Icon name="arrow-right" size={13} /> contact {closed ? 'closed' : 'open'} <Icon name="arrow-right" size={13} />
          bit I:0/0 is <strong className="font-mono text-base">{closed ? 1 : 0}</strong>
        </span>
      </div>
      <table className="mt-3 w-full text-xs">
        <thead><tr><th /><th className="p-2 font-semibold">Bit is 0</th><th className="p-2 font-semibold">Bit is 1</th></tr></thead>
        <tbody>
          <tr><th className="p-2 text-left font-mono text-sm">XIC <span className="font-sans text-xs font-normal text-muted">is it 1?</span></th>{cell('XIC', 0)}{cell('XIC', 1)}</tr>
          <tr><th className="p-2 text-left font-mono text-sm">XIO <span className="font-sans text-xs font-normal text-muted">is it 0?</span></th>{cell('XIO', 0)}{cell('XIO', 1)}</tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">Switch between NO and NC. The table never changes. Only the bit moves to the other column.</p>
    </Figure>
  );
}

const KINDS = ['TON', 'TOF', 'RTO'] as const;
const PRESET = 3;
const HISTORY = 160;
const SIGNALS = ['Rung', 'EN', 'TT', 'DN'] as const;

/** All three timers on one button, with what they did during the last 8 seconds. */
function TimerDemo() {
  const rungs = useMemo(() => ladder(KINDS.map((op, i) => `XIC I:0/0 ${op} T4:${i} 0.01 ${PRESET * 100}`).join('\n')), []);
  const [plc] = useState(() => {
    const processor = new Plc();
    processor.start(rungs, 'RUN');
    return processor;
  });
  const [down, setDown] = useState(false);
  const history = useRef<{ rung: boolean; timers: { EN: boolean; TT: boolean; DN: boolean; acc: number }[] }[]>([]);
  useScanning(
    plc,
    () => plc.mem.writeBit(parseAddress('I:0/0')!, down),
    () => {
      const timers = KINDS.map((_, i) => { const { EN, TT, DN, acc } = plc.mem.T4[i]; return { EN, TT, DN, acc }; });
      history.current = [...history.current, { rung: down, timers }].slice(-HISTORY);
    },
  );
  useEffect(() => () => { history.current = []; }, []);
  const reset = () => Object.assign(plc.mem.T4[2], { acc: 0, rest: 0, DN: false });
  const x = (i: number) => 44 + ((HISTORY - history.current.length + i) / HISTORY) * 200;

  return (
    <Figure>
      <div className="grid grid-cols-3 gap-3">
        {KINDS.map((op, k) => {
          const timer = plc.mem.T4[k];
          return (
            <div key={op} className="rounded-md border border-line bg-surface-1 p-2">
              <div className="flex items-baseline justify-between"><strong className="font-mono">{op}</strong><span className="font-mono text-xs text-muted">ACC {(timer.acc / 100).toFixed(1)} / {PRESET}.0 s</span></div>
              <svg viewBox="0 0 250 150" className="mt-1 w-full" role="img" aria-label={`${op} waveforms`}>
                {SIGNALS.map((signal, row) => {
                  const base = 22 + row * 24;
                  const value = (h: (typeof history.current)[number]) => (signal === 'Rung' ? h.rung : h.timers[k][signal]);
                  const last = history.current.at(-1);
                  return (
                    <g key={signal}>
                      <text x={2} y={base - 2} fontSize={11} fontWeight={signal === 'DN' ? 700 : 400} fill="var(--ink)">{signal}</text>
                      <path d={`M44 ${base}H244`} stroke="var(--line)" />
                      <polyline points={history.current.map((h, i) => `${x(i)},${value(h) ? base - 15 : base}`).join(' ')} fill="none" strokeWidth={signal === 'DN' ? 2.5 : 1.8} stroke={last && value(last) ? LIVE : 'var(--accent)'} strokeLinejoin="round" />
                    </g>
                  );
                })}
                <text x={2} y={140} fontSize={11} fill="var(--ink)">ACC</text>
                <path d="M44 144H244" stroke="var(--line)" /><path d="M44 110H244" stroke="var(--line)" strokeDasharray="4 4" />
                <polyline points={history.current.map((h, i) => `${x(i)},${144 - Math.min(1, h.timers[k].acc / (PRESET * 100)) * 34}`).join(' ')} fill="none" stroke="var(--warn)" strokeWidth={2} />
              </svg>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Momentary label="Hold the button (rung true)" down={down} onChange={setDown} />
        <Button size="md" onClick={reset}>RES the RTO</Button>
        <span className="text-xs text-muted">Hold for 2 s, let go, and hold again. Only RTO keeps its time.</span>
      </div>
      <details className="mt-3 border-t border-line pt-2 text-xs"><summary className="font-medium text-accent">Show the program</summary><LadderPreview rungs={rungs} plc={plc} /></details>
    </Figure>
  );
}
