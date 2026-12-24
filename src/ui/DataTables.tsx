import { useState } from 'react';
import { parseAddress, STRUCT_COUNT } from '../engine/address';
import { symbolFor, useStore } from '../store';

const FILES = ['O', 'I', 'B3', 'T4', 'C5', 'N7'] as const;
type File = (typeof FILES)[number];
const BITS = Array.from({ length: 16 }, (_, i) => 15 - i);

/** Live view of processor memory. B3, N7 and the timer and counter words can be edited. */
export function DataTables() {
  const [file, setFile] = useState<File>('I');
  const sim = useStore((s) => s.sim)!;
  const labId = useStore((s) => s.labId);
  const symbols = useStore((s) => s.work.symbols);
  const { mem } = sim.plc;
  const name = (address: string) => symbolFor(address, labId, symbols);

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex w-14 shrink-0 flex-col gap-0.5 border-r border-line p-1.5">
        {FILES.map((f) => (
          <button key={f} type="button" aria-pressed={f === file} onClick={() => setFile(f)}
            className={`rounded px-1.5 py-0.5 text-left font-mono text-xs font-bold ${f === file ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'}`}>
            {f}
          </button>
        ))}
      </div>
      <div className="min-w-0 flex-1 overflow-auto p-2">
        {(file === 'I' || file === 'O' || file === 'B3') && (
          <table className="font-mono text-xs">
            <thead>
              <tr className="text-muted">
                <th className="pr-3 text-left font-medium">Word</th>
                {BITS.map((b) => <th key={b} className="w-6 font-medium">{b}</th>)}
              </tr>
            </thead>
            <tbody>
              {Array.from(mem.words[file], (_, word) => (
                <tr key={word}>
                  <td className="pr-3">{file}:{word}</td>
                  {BITS.map((bit) => {
                    const address = `${file}:${word}/${bit}`;
                    const ref = parseAddress(address)!;
                    const on = mem.readBit(ref);
                    return (
                      <td key={bit} className="p-px">
                        <button type="button" disabled={file !== 'B3'} title={`${address} ${name(address)}`} aria-label={`${address} is ${on ? 1 : 0}`}
                          onClick={() => mem.writeBit(ref, !on)}
                          className={`h-5 w-6 rounded-sm ${on ? 'bg-live font-bold text-white dark:text-black' : 'bg-surface-2 text-muted'} ${file === 'B3' ? 'hover:outline hover:outline-accent' : ''}`}>
                          {on ? 1 : 0}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {(file === 'T4' || file === 'C5') && (
          <table className="w-full font-mono text-xs">
            <thead>
              <tr className="text-left text-muted">
                {[file === 'T4' ? 'Timer' : 'Counter', 'PRE', 'ACC', ...(file === 'T4' ? ['Base', 'EN', 'TT', 'DN'] : ['CU', 'CD', 'DN', 'OV', 'UN']), 'Symbol'].map((h) => (
                  <th key={h} className="pr-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: STRUCT_COUNT }, (_, i) => (
                <tr key={i}>
                  <td className="pr-3">{file}:{i}</td>
                  <td className="pr-3"><WordCell address={`${file}:${i}.PRE`} /></td>
                  <td className="pr-3"><WordCell address={`${file}:${i}.ACC`} /></td>
                  {file === 'T4' && <td className="pr-3">{mem.T4[i].base / 1000}</td>}
                  {(file === 'T4' ? ['EN', 'TT', 'DN'] : ['CU', 'CD', 'DN', 'OV', 'UN']).map((flag) => {
                    const on = mem.readBit(parseAddress(`${file}:${i}/${flag}`)!);
                    return <td key={flag} className={`pr-3 ${on ? 'font-bold text-live' : 'text-muted'}`}>{on ? 1 : 0}</td>;
                  })}
                  <td className="font-sans text-muted">{name(`${file}:${i}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {file === 'N7' && (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-4 gap-y-1 font-mono text-xs">
            {Array.from(mem.words.N7, (_, i) => (
              <label key={i} className="flex items-center gap-2" title={name(`N7:${i}`)}>
                <span className="w-9 text-muted">N7:{i}</span>
                <WordCell address={`N7:${i}`} />
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function WordCell({ address }: { address: string }) {
  const { plc } = useStore((s) => s.sim)!;
  const [draft, setDraft] = useState<string | null>(null);
  const ref = parseAddress(address)!;
  const commit = () => {
    const value = Number(draft);
    if (draft?.trim() && Number.isInteger(value) && Math.abs(value) <= 32767) plc.mem.writeWord(ref, value);
    setDraft(null);
  };
  return (
    <input
      aria-label={address}
      className="w-14 rounded-sm bg-surface-2 px-1 text-right select-text"
      value={draft ?? plc.mem.readWord(ref)}
      onFocus={(e) => { setDraft(e.target.value); e.target.select(); }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}
