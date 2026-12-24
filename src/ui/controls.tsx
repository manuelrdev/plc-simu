import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean };

export function Button({ active, className = '', ...props }: Props) {
  const look = active
    ? 'border-accent bg-accent-soft text-accent'
    : 'border-line bg-sheet text-ink enabled:hover:border-accent';
  return (
    <button
      type="button"
      className={`h-7 rounded border px-2.5 text-xs font-medium whitespace-nowrap disabled:opacity-45 ${look} ${className}`}
      {...props}
    />
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, end }: {
  tabs: readonly { id: T; label: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  end?: ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-line px-2">
      <div role="tablist" className="flex min-w-0">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === value}
            onClick={() => onChange(tab.id)}
            className={`-mb-px border-b-2 px-2.5 py-2 text-xs font-medium whitespace-nowrap ${
              tab.id === value ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {end && <div className="ml-auto flex items-center gap-1.5">{end}</div>}
    </div>
  );
}
