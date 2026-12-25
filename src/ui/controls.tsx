import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from './icons';

/**
 * Colours belong to the variant. Exactly one variant applies, so two background classes can never compete.
 * Use `className` only for layout.
 */
const VARIANTS = {
  default: 'border-line bg-surface-2 text-ink shadow-xs enabled:hover:border-accent enabled:hover:text-accent',
  primary: 'border-transparent bg-primary text-white shadow-xs enabled:hover:bg-primary-hover',
  success: 'border-transparent bg-live text-on-status shadow-xs enabled:hover:brightness-110',
  danger: 'border-danger/50 bg-danger-soft text-danger enabled:hover:border-danger',
  ghost: 'border-transparent bg-transparent text-ink enabled:hover:bg-accent-soft enabled:hover:text-accent',
  active: 'border-accent bg-accent-soft text-accent',
};
const SIZES = {
  sm: 'h-7 gap-1.5 px-2.5 text-xs',
  md: 'h-8 gap-1.5 px-3 text-[13px]',
  lg: 'h-10 gap-2 px-4 text-sm',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Exclude<keyof typeof VARIANTS, 'active'>;
  size?: keyof typeof SIZES;
  active?: boolean;
  icon?: IconName;
  /** Icon after the text. */
  iconEnd?: IconName;
};

export function Button({ variant = 'default', size = 'sm', active = false, icon, iconEnd, className = '', children, ...props }: Props) {
  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center rounded-md border font-medium whitespace-nowrap transition-colors disabled:opacity-45 ${SIZES[size]} ${VARIANTS[active ? 'active' : variant]} ${className}`}
      {...props}
    >
      {icon && <Icon name={icon} size={size === 'lg' ? 18 : 15} />}
      {children}
      {iconEnd && <Icon name={iconEnd} size={size === 'lg' ? 18 : 15} />}
    </button>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, end, fill = false }: {
  tabs: readonly { id: T; label: ReactNode; icon?: IconName }[];
  value: T;
  onChange: (id: T) => void;
  end?: ReactNode;
  /** Share the full width between the tabs. */
  fill?: boolean;
}) {
  return (
    <div className={`flex shrink-0 items-center gap-1 border-b border-line ${fill ? 'px-1' : 'px-2'}`}>
      <div role="tablist" className={`flex min-w-0 ${fill ? 'flex-1' : ''}`}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === value}
            onClick={() => onChange(tab.id)}
            className={`-mb-px flex items-center justify-center border-b-2 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              fill ? 'flex-1 flex-col gap-0.5 px-1' : 'gap-1.5 px-2.5'
            } ${tab.id === value ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {tab.icon && <Icon name={tab.icon} size={fill ? 17 : 14} />}
            {tab.label}
          </button>
        ))}
      </div>
      {end && <div className="ml-auto flex items-center gap-1.5">{end}</div>}
    </div>
  );
}

const TONES = {
  neutral: 'border-line bg-surface-2 text-muted',
  accent: 'border-transparent bg-accent-soft text-accent',
  live: 'border-transparent bg-live-soft text-live',
  warn: 'border-transparent bg-warn-soft text-warn',
  danger: 'border-transparent bg-danger-soft text-danger',
  gold: 'border-transparent bg-gold-soft text-gold',
};

export function Badge({ tone = 'neutral', icon, children, title }: { tone?: keyof typeof TONES; icon?: IconName; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap ${TONES[tone]}`}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

/** Pick one of a few options. */
export function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit shrink-0 rounded-md border border-line bg-surface-2 p-0.5">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}
          className={`h-6 rounded px-2.5 text-xs font-medium whitespace-nowrap ${o.id === value ? 'bg-primary text-white' : 'text-muted hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value, max, label, done = false }: { value: number; max: number; label: string; done?: boolean }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2 overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full transition-[width] duration-500 ${done ? 'bg-live' : 'bg-primary'}`} style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}

/** A window over the app. Escape, the close button and a click outside all close it. */
export function Dialog({ title, onClose, children, className = 'w-[44rem]', side = false }: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  /** Attach it to the right edge as a drawer. */
  side?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current!.showModal(); }, []);
  return (
    <dialog ref={dialog} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      className={`fixed max-w-[calc(100vw-2rem)] flex-col border border-line bg-surface-1 p-0 text-ink shadow-float open:flex ${
        side ? 'inset-y-0 right-0 left-auto m-0 h-screen max-h-none rounded-l-xl' : 'm-auto max-h-[calc(100vh-3rem)] rounded-xl'} ${className}`}>
      <header className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-3">
        <h2 className="min-w-0 flex-1 truncate text-base font-bold">{title}</h2>
        <Button variant="ghost" icon="close" aria-label="Close" onClick={onClose} />
      </header>
      {children}
    </dialog>
  );
}
