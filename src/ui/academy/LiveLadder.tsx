import { useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import type { Demo } from '../../academy/lessons';
import { parseAddress } from '../../engine/address';
import { ladder } from '../../engine/mnemonic';
import { Plc } from '../../engine/plc';
import { LadderPreview } from '../../ladder/LadderPreview';
import { SCAN_MS } from '../../sim/simulation';
import { Button } from '../controls';
import { Icon } from '../icons';

const FRAME_MS = 50;

export function Figure({ children }: { children: ReactNode }) {
  return <figure className="rounded-lg border border-line bg-surface-2 p-3">{children}</figure>;
}

/** Scan in real time while the component is on screen. `scan` runs before each program scan. */
export function useScanning(plc: Plc, before: () => void, after?: () => void): void {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(() => {
      for (let ms = 0; ms < FRAME_MS; ms += SCAN_MS) {
        before();
        plc.scan(SCAN_MS);
      }
      after?.();
      redraw();
    }, FRAME_MS);
    return () => clearInterval(timer);
  });
}

/** A button that is pressed for as long as it is held, by mouse or keyboard. */
export function Momentary({ label, down, onChange }: { label: string; down: boolean; onChange: (down: boolean) => void }) {
  return (
    <Button size="md" active={down} aria-pressed={down} style={{ touchAction: 'none' }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onChange(true); }}
      onLostPointerCapture={() => onChange(false)}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onChange(true); } }}
      onKeyUp={() => onChange(false)} onBlur={() => onChange(false)}>
      {label}
    </Button>
  );
}

export function Indicator({ label, on }: { label: string; on: boolean }) {
  return (
    <span className="flex items-center gap-2 text-xs font-medium">
      <span className={`size-4 rounded-full border-2 ${on ? 'border-live bg-live shadow-[0_0_10px_var(--live)]' : 'border-muted'}`} />
      {label} <span className="font-mono text-muted">{on ? 1 : 0}</span>
    </span>
  );
}

/** A small program that really runs, with its own buttons and lamps. */
export function LiveLadder({ demo }: { demo: Demo }) {
  const rungs = useMemo(() => ladder(demo.program), [demo]);
  const [plc] = useState(() => {
    const processor = new Plc();
    processor.start(rungs, 'RUN');
    return processor;
  });
  const [pressed, setPressed] = useState<ReadonlySet<string>>(new Set());
  const press = (address: string, down: boolean) =>
    setPressed((s) => new Set(down ? [...s, address] : [...s].filter((a) => a !== address)));

  useScanning(plc, () => {
    for (const { address, kind } of demo.inputs) plc.mem.writeBit(parseAddress(address)!, pressed.has(address) !== (kind === 'nc'));
  });
  const restart = () => {
    plc.stop();
    plc.start(rungs, 'RUN');
  };

  return (
    <Figure>
      <LadderPreview rungs={rungs} plc={plc} symbols={demo.symbols} />
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {demo.inputs.map(({ address, label, kind }) =>
          kind === 'switch' ? (
            <Button key={address} size="md" active={pressed.has(address)} role="switch" aria-checked={pressed.has(address)} onClick={() => press(address, !pressed.has(address))}>
              {label}: {pressed.has(address) ? 'ON' : 'OFF'}
            </Button>
          ) : (
            <Momentary key={address} label={label} down={pressed.has(address)} onChange={(down) => press(address, down)} />
          ))}
        {demo.restart && <Button size="md" variant="ghost" icon="refresh" onClick={restart}>Restart the PLC</Button>}
        <div className="ml-auto flex flex-wrap gap-4">
          {demo.watch.map(({ address, label }) => {
            const ref = parseAddress(address)!;
            return ref.kind === 'bit' || ref.kind === 'flag' ? (
              <Indicator key={address} label={label} on={plc.mem.readBit(ref)} />
            ) : (
              <span key={address} className="text-xs font-medium">{label} <strong className="ml-1 font-mono text-sm">{plc.mem.readWord(ref)}</strong></span>
            );
          })}
        </div>
      </div>
      {plc.fault && <p role="alert" className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">Processor fault {plc.fault}</p>}
      <figcaption className="mt-3 text-xs text-muted">
        {demo.tryThis.map((text) => <p key={text} className="flex gap-1.5"><Icon name="right" size={13} className="mt-0.5 text-accent" />{text}</p>)}
      </figcaption>
    </Figure>
  );
}
