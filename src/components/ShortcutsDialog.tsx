import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Kbd, MOD } from './Kbd';

const GROUPS: { title: string; items: [string[], string][] }[] = [
  {
    title: 'Playback',
    items: [
      [['Space'], 'Play or pause'],
      [['←'], 'Previous event'],
      [['→'], 'Next event'],
      [['['], 'Slower'],
      [[']'], 'Faster'],
    ],
  },
  {
    title: 'Spans',
    items: [
      [['j'], 'Next span'],
      [['k'], 'Previous span'],
      [['Enter'], 'Jump playhead to the selected span'],
      [['Esc'], 'Select the run'],
    ],
  },
  {
    title: 'View',
    items: [
      [['+'], 'Zoom in around the playhead'],
      [['−'], 'Zoom out'],
      [['0'], 'Fit the whole run'],
      [['g'], 'Timeline or graph'],
      [['t'], 'Light or dark theme'],
    ],
  },
  {
    title: 'Go to',
    items: [
      [[MOD, 'K'], 'Command palette'],
      [['1'], 'Timeline'],
      [['2'], 'Compare runs'],
      [['3'], 'Import a trace'],
      [['?'], 'This list'],
    ],
  },
];

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) {
      restore.current = document.activeElement as HTMLElement | null;
      requestAnimationFrame(() => closeRef.current?.focus());
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      };
      window.addEventListener('keydown', onKey, true);
      return () => window.removeEventListener('keydown', onKey, true);
    }
    restore.current?.focus?.();
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="anim-fade fixed inset-0 z-40 grid place-items-center bg-black/45 p-3" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="anim-pop max-h-[85vh] w-full max-w-[640px] overflow-y-auto rounded-[14px] bg-pop shadow-pop glass"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 id="shortcuts-title" className="text-base font-semibold tracking-[-0.01em]">
            Keyboard shortcuts
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-11 w-11 place-items-center rounded-md text-fg-2 hover:bg-surface-3 hover:text-fg sm:h-9 sm:w-9"
          >
            <X size={16} />
          </button>
        </div>
        <div className="grid gap-x-8 gap-y-5 p-4 sm:grid-cols-2">
          {GROUPS.map((g) => (
            <section key={g.title}>
              <h3 className="mb-1.5 text-2xs font-medium text-fg-3">{g.title}</h3>
              <dl className="divide-y divide-line">
                {g.items.map(([keys, what]) => (
                  <div key={what} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                    <dt className="text-fg-2">{what}</dt>
                    <dd className="flex gap-1">
                      {keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
