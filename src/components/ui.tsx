import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode; active?: boolean; compact?: boolean };

/** Square icon button: 44px touch target on phones, 32px on desktop. */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { label, children, active, compact, className = '', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg text-fg-2 transition-colors hover:bg-surface-3 hover:text-fg active:bg-line disabled:pointer-events-none disabled:opacity-40 ${compact ? 'sm:h-7 sm:w-7' : 'sm:h-8 sm:w-8'} ${
        active ? 'bg-surface-3 text-fg' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex rounded-lg bg-well p-0.5 shadow-[var(--well-shadow)] ring-1 ring-line ${className}`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`flex h-11 min-w-11 flex-1 items-center justify-center gap-1.5 rounded-[7px] px-2 text-sm whitespace-nowrap transition-colors sm:h-7 sm:min-w-0 ${
              on ? 'bg-surface-3 text-fg shadow-[var(--card-shadow)] ring-1 ring-line-strong' : 'text-fg-2 hover:text-fg'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const Divider = () => <span aria-hidden="true" className="mx-1 hidden h-5 w-px bg-line sm:block" />;

/**
 * A vertical playhead line at `pct` % across its container (which must clip overflow).
 * It moves with transform only, so playback never triggers layout or counts as a layout shift.
 */
export function PlayheadLine({ pct, className = '' }: { pct: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`} style={{ transform: `translateX(${pct}%)` }}>
      <span className="playhead absolute inset-y-0 left-0 w-px" />
    </span>
  );
}
