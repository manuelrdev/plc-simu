import type { PointerEvent } from 'react';
import { BELT, type Block, type Conveyor } from '../sim/conveyor';
import { useStore } from '../store';
import { Button } from '../ui/controls';
import { AddressTag } from './AddressTag';

const PX = 4.8; // pixels per cm
const LEFT = 60;
const BELT_Y = 235;
const BLOCK_H = 24;
const at = (cm: number) => LEFT + cm * PX;

export function ConveyorScene() {
  const sim = useStore((s) => s.sim)!;
  const notify = useStore((s) => s.notify);
  const belt = sim.process as Conveyor;
  const { motor, top, bottom } = sim.actuators;
  const spin = belt.travel * PX;
  const magazineX = at(BELT.dropX);

  const drag = (e: PointerEvent<SVGGElement>, block: Block) => {
    const svg = e.currentTarget.ownerSVGElement!;
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    block.held = true;
    const move = (ev: globalThis.PointerEvent) => {
      const point = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
      belt.drag(block.id, (point.x - LEFT) / PX);
    };
    const stop = () => {
      block.held = false;
      target.removeEventListener('pointermove', move);
      target.removeEventListener('lostpointercapture', stop);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('lostpointercapture', stop);
  };

  return (
    <>
      <svg viewBox="0 0 640 330" className="w-full rounded" style={{ background: 'var(--scene)' }} role="img" aria-label={`Conveyor ${motor ? 'running' : 'stopped'}, ${belt.blocks.length} blocks, ${belt.fallen} fallen`}>
        <rect y={BELT_Y + 86} width={640} height={12} fill="var(--steel)" opacity={0.35} />
        {/* Bin for blocks that leave the belt */}
        <path d="M556 262v52h76v-52" fill="none" stroke="var(--steel)" strokeWidth={5} />
        <text x={594} y={300} textAnchor="middle" fontSize={22} fontWeight={700} fill="var(--ink)">{belt.fallen}</text>
        <text x={594} y={254} textAnchor="middle" fontSize={11} fill="var(--muted)">BIN</text>

        {/* Belt, rollers and legs */}
        {[90, 510].map((x) => <rect key={x} x={x} y={BELT_Y + 28} width={10} height={60} fill="var(--steel)" />)}
        <rect x={LEFT - 14} y={BELT_Y} width={BELT.end * PX + 14} height={30} rx={15} fill="#2f6fc0" />
        <rect x={LEFT - 14} y={BELT_Y + 6} width={BELT.end * PX + 14} height={18} rx={9} fill="#1c3f6b" />
        <line x1={LEFT} x2={at(BELT.end) - 14} y1={BELT_Y + 3} y2={BELT_Y + 3} stroke="#8fbcf0" strokeWidth={2} strokeDasharray="10 14" strokeDashoffset={-(spin % 24)} />
        {[LEFT, 180, 300, 420, at(BELT.end) - 15].map((x) => (
          <g key={x} transform={`rotate(${(spin * 6) % 360} ${x} ${BELT_Y + 15})`}>
            <circle cx={x} cy={BELT_Y + 15} r={8} fill="var(--steel)" />
            <line x1={x} x2={x} y1={BELT_Y + 8} y2={BELT_Y + 22} stroke="#1c3f6b" strokeWidth={2} />
          </g>
        ))}
        <rect x={20} y={BELT_Y + 40} width={62} height={34} rx={4} fill={motor ? 'var(--live)' : 'var(--steel)'} />
        <text x={51} y={BELT_Y + 61} textAnchor="middle" fontSize={11} fontWeight={700} fill={motor ? 'var(--on-status)' : 'var(--ink)'}>MOTOR</text>
        <AddressTag point="motor" name="MOTOR" x={150} y={BELT_Y + 57} />

        {([['PE1', 'pe1'], ['PE2', 'pe2']] as const).map(([label, key]) => {
          const x = at(BELT[key]);
          const blocked = belt.sense(key);
          return (
            <g key={key}>
              <rect x={x - 7} y={BELT_Y - 72} width={14} height={18} rx={3} fill="#2b3541" stroke="#8fa0b3" />
              <circle cx={x} cy={BELT_Y - 60} r={3} fill={blocked ? '#ffb52e' : '#6b7780'} />
              <line x1={x} x2={x} y1={BELT_Y - 54} y2={blocked ? BELT_Y - BLOCK_H : BELT_Y} stroke="#ff3b2f" strokeWidth={2} strokeDasharray={blocked ? '3 3' : undefined} />
              <AddressTag point={key} name={label} x={x + 48} y={BELT_Y - 63} />
            </g>
          );
        })}

        {belt.magazineSize > 0 && (
          <g>
            <path d={`M${magazineX - 24} 6V${BELT_Y - 60}M${magazineX + 24} 6V${BELT_Y - 60}`} stroke="var(--steel)" strokeWidth={4} />
            {belt.magazine.map((color, i) => (
              <BlockShape key={i} x={magazineX} y={BELT_Y - 118 - i * (BLOCK_H + 1)} color={color} />
            ))}
            {belt.chamber && <BlockShape x={magazineX} y={BELT_Y - 88} color={belt.chamber} />}
            <Gate x={magazineX} y={BELT_Y - 91} tagY={BELT_Y - 122} open={!!top} label="TOP" point="top" />
            <Gate x={magazineX} y={BELT_Y - 61} tagY={BELT_Y - 96} open={!!bottom} label="BOTTOM" point="bottom" />
          </g>
        )}

        {belt.blocks.map((b) => (
          <g key={b.id} style={{ cursor: b.state === 'belt' ? 'grab' : undefined }} onPointerDown={(e) => b.state === 'belt' && drag(e, b)}>
            <BlockShape x={at(b.x)} y={BELT_Y - BLOCK_H - b.y * 1.6} color={b.color} />
          </g>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button onClick={() => { if (!belt.place()) notify('Move the block at the entry first.', true); }}>Place block at PE1</Button>
        {belt.magazineSize > 0 && (
          <Button onClick={() => belt.refill()} disabled={belt.magazine.length === belt.magazineSize}>Refill magazine</Button>
        )}
        <Button onClick={() => belt.clear()}>Clear belt</Button>
        <span className="self-center text-xs text-muted">Drag blocks along the belt.</span>
      </div>
    </>
  );
}

function BlockShape({ x, y, color }: { x: number; y: number; color: string }) {
  const w = BELT.block * PX;
  return (
    <>
      <rect x={x - w / 2 + 2} y={y + BLOCK_H - 2} width={w} height={4} rx={2} fill="#000" opacity={0.18} />
      <rect x={x - w / 2} y={y} width={w} height={BLOCK_H} rx={3} fill={color} stroke="#00000055" />
      <rect x={x - w / 2 + 2} y={y + 1.5} width={w - 4} height={4} rx={2} fill="#fff" opacity={0.28} />
      <path d={`M${x - w / 2 + 4} ${y + 8}h${w - 8}M${x - w / 2 + 4} ${y + 16}h${w - 8}`} stroke="#00000022" />
    </>
  );
}

function Gate({ x, y, tagY, open, label, point }: { x: number; y: number; tagY: number; open: boolean; label: string; point: string }) {
  return (
    <>
      <rect x={open ? x + 24 : x - 24} y={y - 1} width={48} height={4} fill={open ? 'var(--live)' : 'var(--danger)'} />
      <path d={`M${x + 26} ${y + 1}H${x + 34}L${x + 44} ${tagY}H${x + 50}`} stroke="var(--muted)" fill="none" />
      <AddressTag point={point} name={label} x={x + 98} y={tagY} />
    </>
  );
}
