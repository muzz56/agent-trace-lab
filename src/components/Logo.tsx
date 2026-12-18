/** Logo mark: three staggered spans on a timeline, cut by a playhead. Square, like the rest of the UI. */
export function LogoMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="2" fill="var(--brand)" />
      <rect x="4.5" y="5.5" width="9" height="3" fill="var(--brand-ink)" />
      <rect x="8" y="10.5" width="11.5" height="3" fill="var(--brand-ink)" />
      <rect x="6" y="15.5" width="5.5" height="3" fill="var(--brand-ink)" />
      <rect x="14.75" y="3" width="2" height="18" fill="var(--fg)" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      {!compact && (
        <span className="text-xs font-semibold whitespace-nowrap text-fg">
          Agent Trace <span className="text-fg-3">Lab</span>
        </span>
      )}
    </span>
  );
}
