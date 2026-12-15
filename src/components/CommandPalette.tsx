import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Kbd } from './Kbd';

export interface Command {
  id: string;
  group: string;
  label: string;
  detail?: string;
  keywords?: string;
  shortcut?: string[];
  icon?: ReactNode;
  run: () => void;
}

/** Subsequence match with a bonus for word starts and contiguous runs. Higher is better; -1 = no match. */
function score(query: string, text: string): number {
  if (!query) return 0;
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  const direct = t.indexOf(q);
  if (direct >= 0) return 1000 - direct + (direct === 0 || /[\s›_.-]/.test(t[direct - 1]) ? 200 : 0);
  let ti = 0;
  let s = 0;
  let run = 0;
  for (const ch of q) {
    const found = t.indexOf(ch, ti);
    if (found < 0) return -1;
    run = found === ti ? run + 1 : 0;
    s += 10 + run * 5 - (found - ti);
    ti = found + 1;
  }
  return s;
}

interface Props {
  open: boolean;
  onClose: () => void;
  commands: Command[];
}

export function CommandPalette({ open, onClose, commands }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const listId = useId();

  useEffect(() => {
    if (open) {
      restore.current = document.activeElement as HTMLElement | null;
      setQuery('');
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      restore.current?.focus?.();
    }
  }, [open]);

  const results = useMemo(() => {
    const scored = commands
      .map((c) => ({ c, s: score(query, `${c.label} ${c.detail ?? ''} ${c.keywords ?? ''} ${c.group}`) }))
      .filter((r) => r.s >= 0);
    if (query) scored.sort((a, b) => b.s - a.s);
    return scored.map((r) => r.c).slice(0, 60);
  }, [commands, query]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const runAt = (i: number) => {
    const cmd = results[i];
    if (!cmd) return;
    onClose();
    // Let focus restore before the command moves it.
    requestAnimationFrame(() => cmd.run());
  };

  // Group while keeping the (possibly score-sorted) order.
  const groups: { name: string; items: { cmd: Command; index: number }[] }[] = [];
  results.forEach((cmd, index) => {
    const g = query ? 'Results' : cmd.group;
    let grp = groups.find((x) => x.name === g);
    if (!grp) groups.push((grp = { name: g, items: [] }));
    grp.items.push({ cmd, index });
  });

  return (
    <div className="anim-fade fixed inset-0 z-40 bg-black/45 p-3 pt-[12vh] sm:p-6 sm:pt-[14vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
        className="anim-pop mx-auto flex max-h-[70vh] w-full max-w-[600px] flex-col overflow-hidden rounded-[14px] bg-pop shadow-pop glass"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-3.5">
          <Search size={16} className="shrink-0 text-fg-3" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(results.length - 1, a + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runAt(active);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'Tab') {
                e.preventDefault();
              }
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            placeholder="Search spans, traces and actions…"
            className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-3 focus-visible:outline-none"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} id={listId} role="listbox" aria-label="Commands" className="scroll-thin overflow-y-auto p-1.5">
          {results.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-fg-3">
              Nothing matches “{query}”. Try a tool name like <span className="font-mono text-fg-2">search_flights</span>.
            </p>
          )}
          {groups.map((g) => (
            <div key={g.name} role="group" aria-label={g.name} className="mb-1">
              <div className="px-2.5 pt-2 pb-1 text-2xs font-medium text-fg-3">{g.name}</div>
              {g.items.map(({ cmd, index }) => (
                <div
                  key={cmd.id}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => setActive(index)}
                  onClick={() => runAt(index)}
                  className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2.5 py-1.5 text-sm sm:min-h-9 ${
                    index === active ? 'bg-selected text-fg' : 'text-fg-2'
                  }`}
                >
                  <span className="grid w-4 shrink-0 place-items-center text-fg-3" aria-hidden="true">
                    {cmd.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className={cmd.group === 'Spans' ? 'font-mono text-[12.5px]' : ''}>{cmd.label}</span>
                    {cmd.detail && <span className="ml-2 text-xs text-fg-3">{cmd.detail}</span>}
                  </span>
                  {cmd.shortcut && (
                    <span className="hidden shrink-0 gap-1 sm:flex">
                      {cmd.shortcut.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="hidden items-center gap-4 border-t border-line px-3.5 py-2 text-2xs text-fg-3 sm:flex">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> move
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>↵</Kbd> run
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>?</Kbd> all shortcuts
          </span>
        </div>
      </div>
    </div>
  );
}
