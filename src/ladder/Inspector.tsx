import { useState } from 'react';
import { normalizeAddress, operandError, parseAddress, TIME_BASES } from '../engine/address';
import { OPS, type Instr } from '../engine/instructions';
import { labById } from '../labs';
import type { PlcLab } from '../labs/types';
import { symbolFor, useStore } from '../store';
import { COMMANDS } from '../academy/commands';
import { Button } from '../ui/controls';
import { setArgs } from './edit';
import { suggest } from './suggest';

const FIELD = 'h-7 w-full rounded border border-line bg-surface-2 px-2 font-mono text-xs select-text';

/** Operand editor for the selected instruction. Mount it with the node id as key. */
export function Inspector({ node }: { node: Instr }) {
  const info = OPS[node.op];
  const labId = useStore((s) => s.labId);
  const work = useStore((s) => s.work);
  const change = useStore((s) => s.change);
  const explain = useStore((s) => s.explain);
  const [draft, setDraft] = useState(node.args);
  const [field, setField] = useState(0);
  const lab = labById(labId) as PlcLab;

  const commit = (args: string[]) => {
    const clean = args.map((a) => normalizeAddress(a));
    setDraft(clean);
    if (clean.some((a, i) => a !== node.args[i])) change({ rungs: setArgs(work.rungs, node.id, clean) ?? work.rungs });
  };
  const put = (i: number, value: string) => draft.map((a, j) => (j === i ? value : a));

  const address = normalizeAddress(node.args[0]);
  const nameable = parseAddress(address) && parseAddress(address)?.kind !== 'const';

  return (
    <section aria-label="Instruction properties" className="shrink-0 border-t border-line bg-surface-1 px-3 py-2">
      <div className="mb-1.5 flex items-center gap-2">
        <strong className="font-mono text-sm">{node.op}</strong>
        <span className="font-medium">{info.name}</span>
        <span className="min-w-0 truncate text-xs text-muted" title={COMMANDS[node.op].rule}>{COMMANDS[node.op].rule}</span>
        <Button className="ml-auto" variant="ghost" icon="help" aria-label={`Explain ${node.op}`} title={`Explain ${node.op}`} onClick={() => explain(node.op)} />
      </div>
      <div className="flex flex-wrap items-start gap-2">
        {info.params.map((param, i) => {
          const error = draft[i] ? operandError(draft[i], param.type) : null;
          return (
            <label key={param.label} title={COMMANDS[node.op].operands[i]} className="w-32 text-xs text-muted">
              {param.label}
              {param.type === 'base' ? (
                <select className={FIELD} value={draft[i]} onFocus={() => setField(i)} onChange={(e) => commit(put(i, e.target.value))}>
                  {TIME_BASES.map((b) => <option key={b}>{b}</option>)}
                </select>
              ) : (
                <input
                  className={`${FIELD} ${error ? 'border-danger' : ''}`}
                  value={draft[i]}
                  spellCheck={false}
                  autoFocus={i === 0 && !node.args[0]}
                  onFocus={(e) => { setField(i); e.target.select(); }}
                  onChange={(e) => setDraft(put(i, e.target.value.toUpperCase()))}
                  onBlur={() => commit(draft)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    const inputs = [...e.currentTarget.closest('section')!.querySelectorAll<HTMLElement>('input, select')];
                    const next = inputs[inputs.indexOf(e.currentTarget) + 1];
                    if (i < info.params.length - 1 && next) next.focus();
                    else e.currentTarget.blur();
                  }}
                />
              )}
              {error && <span className="block pt-0.5 leading-tight text-danger">{error}</span>}
            </label>
          );
        })}
        {nameable && (
          <label className="w-44 text-xs text-muted">
            Symbol for {address}
            <input
              key={address}
              className={`${FIELD} font-sans`}
              defaultValue={symbolFor(address, labId, work.symbols)}
              maxLength={28}
              onBlur={(e) => {
                const value = e.target.value.trim();
                if (value !== symbolFor(address, labId, work.symbols)) change({ symbols: { ...work.symbols, [address]: value } });
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </label>
        )}
      </div>
      <div className="mt-2 flex max-h-14 flex-wrap gap-1 overflow-y-auto" aria-label="Suggested addresses">
        {suggest(info.params[field].type, work.rungs, lab).map((option) => (
          <button
            key={option}
            type="button"
            // Keep focus in the field, so its blur does not commit the old text first.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commit(put(field, option))}
            className={`rounded border px-1.5 py-0.5 text-[11px] hover:border-accent ${draft[field] === option ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2'}`}
          >
            <span className="font-mono">{option}</span>
            <span className="ml-1 text-muted">{symbolFor(option, labId, work.symbols)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
