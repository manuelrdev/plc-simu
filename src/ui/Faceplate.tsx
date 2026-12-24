import type { PlcLab } from '../labs/types';
import { useStore } from '../store';

/** Built-in points on a MicroLogix 1100. Labs that need more get the extra LEDs of an expansion module. */
const BUILT_IN = { I: 10, O: 6 };

export function Faceplate({ lab }: { lab: PlcLab }) {
  const { plc } = useStore((s) => s.sim)!;
  const led = (file: 'I' | 'O', bit: number) => ((plc.mem.words[file][0] >> bit) & 1) === 1 && (file === 'I' || plc.running);
  const count = (file: 'I' | 'O') => {
    const used = (file === 'I' ? lab.inputs : lab.outputs).filter((p) => p.address.startsWith(`${file}:`)).length;
    return used > BUILT_IN[file] ? 16 : BUILT_IN[file];
  };

  return (
    <section aria-label="MicroLogix 1100 faceplate" className="flex shrink-0 items-stretch gap-4 rounded-md bg-[#2b343b] px-3 py-2 text-[#dfe6ea]">
      <div className="w-40 rounded-sm bg-[#a9c39a] px-2 py-1 font-mono text-[11px] leading-snug text-[#17230f]" aria-live="off">
        <div className="flex justify-between font-bold">
          <span>{plc.mode === 'PROG' ? 'PROGRAM' : plc.mode}</span>
          <span>ML1100</span>
        </div>
        <div>SCANS {plc.scans}</div>
        <div className="truncate">{plc.fault ? `ERR ${plc.fault.slice(0, 5)}` : 'NO FAULTS'}</div>
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-1.5">
        {(['I', 'O'] as const).map((file) => (
          <div key={file} className="flex items-center gap-1.5">
            <span className="w-7 text-[10px] font-bold">{file === 'I' ? 'IN' : 'OUT'}</span>
            {Array.from({ length: count(file) }, (_, bit) => (
              <span key={bit} title={`${file}:0/${bit}`}
                className={`flex h-4 w-4.5 items-center justify-center rounded-xs font-mono text-[10px] ${led(file, bit) ? 'bg-[#ffb52e] font-bold text-black' : 'bg-[#465159] text-[#aab5bd]'}`}>
                {bit}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
