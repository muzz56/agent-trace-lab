import type { ReactNode } from 'react';

/** A keycap hint. Hidden from touch screens by the callers, since there is no keyboard to press. */
export function Kbd({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={`inline-flex h-4 min-w-4 items-center justify-center rounded-xs border border-line-strong px-[3px] font-mono text-[10px] leading-none font-medium text-fg-3 ${className}`}
    >
      {children}
    </kbd>
  );
}

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD = isMac ? '⌘' : 'Ctrl';
