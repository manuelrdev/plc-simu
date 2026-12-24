import { useState, type ComponentType } from 'react';
import type { Device, PlcLab, RigKind } from '../labs/types';
import { ConveyorScene } from '../scenes/ConveyorScene';
import { HighwayScene } from '../scenes/HighwayScene';
import { GameShowScene, PumpScene, StopwatchScene, StrobeScene } from '../scenes/SmallScenes';
import { TankScene } from '../scenes/TankScene';
import { TrafficScene } from '../scenes/TrafficScene';
import { useStore } from '../store';
import { DeviceView, Lamp, LAMP_COLORS } from './devices';
import { Faceplate } from './Faceplate';

const SCENES: Record<RigKind, ComponentType> = {
  conveyor: ConveyorScene,
  tank: TankScene,
  gameshow: GameShowScene,
  pumps: PumpScene,
  stopwatch: StopwatchScene,
  strobe: StrobeScene,
  highway: HighwayScene,
  traffic: TrafficScene,
};

export function MachinePane({ lab }: { lab: PlcLab }) {
  const sim = useStore((s) => s.sim)!;
  useStore((s) => s.frame);
  const Scene = SCENES[lab.rig];
  const at = (place?: Device['place']) => lab.devices.filter((d) => d.place === place);
  const lamps = lab.outputs.filter((p) => p.lamp);
  const box = at();

  return (
    <aside className="flex w-[34%] min-w-96 shrink-0 flex-col gap-2 overflow-y-auto border-l border-line p-2">
      <Faceplate lab={lab} />
      <section aria-label="Machine" className="rounded-md border border-line bg-panel p-2">
        <Scene />
        {at('line').length > 0 && <div className="mt-2 flex justify-around">{at('line').map((d) => <DeviceView key={d.id} device={d} />)}</div>}
        {at('podium').length > 0 && <div className="mt-2 flex justify-around">{at('podium').map((d) => <DeviceView key={d.id} device={d} />)}</div>}
      </section>
      {at('hmi').length > 0 && (
        <section aria-label="HMI touchscreen" className="rounded-md border-8 border-[#39434c] bg-[#d5dde3] p-2 text-black">
          <h2 className="mb-1 text-center text-xs font-bold">BREAD LINE HMI</h2>
          <div className="grid grid-cols-3 justify-items-center gap-y-1">{at('hmi').map((d) => <DeviceView key={d.id} device={d} />)}</div>
        </section>
      )}
      {(box.length > 0 || lamps.length > 0) && (
        <section aria-label="Operator control box" className="rounded-md border border-line bg-panel p-2">
          <div className="flex flex-wrap items-start justify-center gap-x-2 gap-y-3">
            {box.map((d) => <DeviceView key={d.id} device={d} />)}
          </div>
          {lamps.length > 0 && (
            <div className={`flex flex-wrap justify-center gap-2 ${box.length ? 'mt-2 border-t border-line pt-2' : ''}`}>
              {lamps.map((p) => <Lamp key={p.key} label={p.symbol} color={LAMP_COLORS[p.lamp!]} on={!!sim.actuators[p.key]} />)}
            </div>
          )}
          {lab.devices.some((d) => d.kind === 'estop') && <EStopNote />}
        </section>
      )}
    </aside>
  );
}

function EStopNote() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 text-xs">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="text-accent hover:underline">
        Why is an E-stop normally closed?
      </button>
      {open && (
        <p className="mt-1 text-muted">
          At rest the contact is closed, so the input is 1. Pressing it opens the circuit and the input becomes 0. A cut
          wire, a loose terminal or a dead supply also gives 0, so every failure stops the machine. A normally open
          E-stop with a broken wire would do nothing when you need it.
        </p>
      )}
    </div>
  );
}
