import { forwardRef, useRef, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

export type TipPos = 'center' | 'start' | 'end' | 'up-end';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  /** Shown in the tooltip after the label, e.g. "Space" or "⌘K". */
  shortcut?: string;
  tipPos?: TipPos;
  children: ReactNode;
  active?: boolean;
};

/** Tooltip text for a control: its label and, where there is one, its shortcut. */
export const tip = (label: string, shortcut?: string) => (shortcut ? `${label}  ${shortcut}` : label);

/**
 * Small square toolbar button with an icon and a tooltip. 44px on touch screens, 28px with a mouse.
 */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { label, shortcut, tipPos = 'center', children, active, className = '', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      data-tip={tip(label, shortcut)}
      data-tip-pos={tipPos === 'center' ? undefined : tipPos}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-sm text-fg-2 hover:bg-surface-3 hover:text-fg active:bg-line disabled:pointer-events-none disabled:opacity-40 sm:h-7 sm:w-7 ${
        active ? 'bg-brand-soft text-brand-text' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

/**
 * Toggle-button group (one choice of several). Arrow keys move the choice, like a radio group;
 * only the chosen button is in the tab order.
 */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className = '',
  buttonClassName = '',
}: {
  value: T;
  options: { value: T; label: ReactNode; tip?: string; ariaLabel?: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
  buttonClassName?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const move = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (i + move + options.length) % options.length;
    onChange(options[next].value);
    root.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <div ref={root} role="radiogroup" aria-label={label} className={`flex divide-x divide-line rounded-sm border border-line ${className}`}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.ariaLabel}
            tabIndex={on ? 0 : -1}
            data-tip={o.tip}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={`flex h-11 min-w-11 flex-1 items-center justify-center gap-1.5 px-2 text-xs whitespace-nowrap first:rounded-l-[1px] last:rounded-r-[1px] focus-visible:z-10 sm:h-[26px] sm:min-w-0 ${
              on ? 'bg-brand-soft text-brand-text shadow-[inset_0_-2px_0_var(--brand-line)]' : 'text-fg-2 hover:bg-surface-3 hover:text-fg'
            } ${buttonClassName}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export const Divider = ({ className = '' }: { className?: string }) => (
  <span aria-hidden="true" className={`mx-1 hidden h-4 w-px shrink-0 bg-line sm:block ${className}`} />
);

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

/** Uppercase pane header strip. */
export function PaneHeader({ title, children, id }: { title: ReactNode; children?: ReactNode; id?: string }) {
  return (
    <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface-2 pr-1 pl-3">
      <h2 id={id} className="label truncate">
        {title}
      </h2>
      {children}
    </div>
  );
}
