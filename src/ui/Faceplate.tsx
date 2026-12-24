import type { IoPoint, PlcLab } from '../labs/types';
import { SCAN_MS } from '../sim/simulation';
import { useStore } from '../store';

/** Built-in points on a MicroLogix 1100. Labs that need more get the extra LEDs of an expansion module. */
const BUILT_IN = { I: 10, O: 6 };

/** The controller keeps its own dark plastic look in both themes. */
export function Faceplate({ lab }: { lab: PlcLab }) {
  const { plc } = useStore((s) => s.sim)!;
  const fault = plc.mode === 'FAULT';
  const points = (file: 'I' | 'O'): (IoPoint | undefined)[] => {
    const used = (file === 'I' ? lab.inputs : lab.outputs).filter((p) => p.address.startsWith(`${file}:`));
    const count = used.length > BUILT_IN[file] ? 16 : BUILT_IN[file];
    return Array.from({ length: count }, (_, bit) => used.find((p) => p.address === `${file}:0/${bit}`));
  };
  const lit = (file: 'I' | 'O', bit: number) => ((plc.mem.words[file][0] >> bit) & 1) === 1 && (file === 'I' || plc.running);

  return (
    <section aria-label="MicroLogix 1100 faceplate" className="relative shrink-0 px-1 py-2 text-[#dbe4ee]">
      {/* DIN rail behind the housing */}
      <div className="absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 rounded-sm bg-linear-to-b from-[#c4ccd6] via-[#8a95a3] to-[#b6bfca]" aria-hidden />
      <div className="relative rounded-lg border border-[#0c121a] bg-linear-to-b from-[#3c4856] to-[#232c37] p-2.5 shadow-[inset_0_1px_0_#ffffff40,inset_0_-2px_0_#00000060,0_3px_8px_#00000050]">
        <div className="mb-2 flex items-center justify-between text-[10px] font-bold">
          <span>MicroLogix 1100</span>
          <span className="flex gap-3">
            <Status name="POWER" on color="#34d399" />
            <Status name="RUN" on={plc.running} color="#34d399" />
            <Status name="FORCE" on={false} color="#ffb52e" title="On when an input or output is forced. This trainer has no forces." />
            <Status name="FAULT" on={fault} color="#ff5a4d" />
          </span>
        </div>
        <div className="flex items-stretch gap-3">
          <div className={`w-42 shrink-0 rounded-md border-2 border-[#0c121a] px-2 py-1 font-mono text-[11px] leading-[1.45] shadow-[inset_0_2px_6px_#00000070] ${fault ? 'bg-[#f0b3a4] text-[#3d0d05]' : 'bg-[#b5d3a0] text-[#14210c]'}`} aria-live="off">
            <div className="font-bold">{plc.mode === 'PROG' ? 'REMOTE PROG' : fault ? 'FAULT' : plc.mode === 'STEP' ? 'REMOTE STEP' : 'REMOTE RUN'}</div>
            <div>SCANS {plc.scans}</div>
            <div>SCAN TIME {SCAN_MS}ms</div>
            <div className="truncate" title={plc.fault}>{plc.fault ? `ERR ${plc.fault.slice(0, 5)}` : 'NO FAULTS'}</div>
          </div>
          <div className="flex min-w-0 flex-col justify-center gap-2">
            {(['I', 'O'] as const).map((file) => (
              <div key={file} className="flex items-center gap-1">
                <span className="w-6 shrink-0 text-[10px] font-bold">{file === 'I' ? 'IN' : 'OUT'}</span>
                <div className="flex flex-wrap gap-1">
                  {points(file).map((point, bit) => {
                    const on = lit(file, bit);
                    return (
                      <span key={bit} title={`${file}:0/${bit}${point ? ` — ${point.symbol}` : ' — not wired'}`}
                        className={`flex h-4.5 w-4.5 items-center justify-center rounded-xs font-mono text-[10px] ${
                          on ? 'bg-[#ffb52e] font-bold text-black shadow-[0_0_7px_#ffb52e]' : point ? 'bg-[#141b24] text-[#c3cedb]' : 'bg-[#141b24]/50 text-[#8c99a8]'}`}>
                        {bit}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Status({ name, on, color, title }: { name: string; on: boolean; color: string; title?: string }) {
  return (
    <span title={title} className="flex items-center gap-1" aria-label={`${name} ${on ? 'on' : 'off'}`}>
      <span className="size-2 rounded-full bg-[#141b24]" style={on ? { background: color, boxShadow: `0 0 6px ${color}` } : undefined} />
      {name}
    </span>
  );
}
