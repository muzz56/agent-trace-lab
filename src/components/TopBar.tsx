import { Keyboard, Moon, Search, Sun } from 'lucide-react';
import type { Theme } from '../hooks/useTheme';
import { Kbd, MOD } from './Kbd';
import { Wordmark } from './Logo';
import { IconButton } from './ui';

export type ViewKey = 'trace' | 'compare' | 'import';

interface Props {
  view: ViewKey;
  onView: (v: ViewKey) => void;
  hrefFor: (v: ViewKey) => string;
  theme: Theme;
  onTheme: () => void;
  onPalette: () => void;
  onShortcuts: () => void;
}

const TABS: { key: ViewKey; label: string; hotkey: string }[] = [
  { key: 'trace', label: 'Timeline', hotkey: '1' },
  { key: 'compare', label: 'Compare', hotkey: '2' },
  { key: 'import', label: 'Import', hotkey: '3' },
];

function GitHubMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function TopBar({ view, onView, hrefFor, theme, onTheme, onPalette, onShortcuts }: Props) {
  const nav = (mobile: boolean) => (
    <nav aria-label="Views" className={mobile ? 'flex gap-1 px-2 pb-2 md:hidden' : 'hidden items-center gap-1 md:flex'}>
      {TABS.map((t) => {
        const on = view === t.key;
        return (
          <a
            key={t.key}
            href={hrefFor(t.key)}
            onClick={(e) => {
              e.preventDefault();
              onView(t.key);
            }}
            aria-current={on ? 'page' : undefined}
            className={`relative flex items-center gap-2 rounded-lg px-3 text-sm transition-colors ${mobile ? 'h-11 flex-1 justify-center' : 'h-8'} ${
              on ? 'bg-surface-3 font-medium text-fg shadow-[var(--card-shadow)]' : 'text-fg-2 hover:bg-surface-3/60 hover:text-fg'
            }`}
          >
            {t.label}
            {!mobile && (
              <span className="hidden lg:inline">
                <Kbd>{t.hotkey}</Kbd>
              </span>
            )}
          </a>
        );
      })}
    </nav>
  );

  return (
    <header className="panel shrink-0">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-3.5 md:h-[52px]">
        <a
          href={hrefFor('trace')}
          onClick={(e) => {
            e.preventDefault();
            onView('trace');
          }}
          className="mr-2 flex h-11 items-center rounded md:h-8"
          aria-label="Agent Trace Lab, timeline"
        >
          <Wordmark />
        </a>
        {nav(false)}
        <span className="flex-1" />
        <p className="mr-2 hidden items-center gap-2 text-xs text-fg-2 xl:flex">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-warn" />
          Recorded demo traces · no live model calls
        </p>
        <button
          type="button"
          onClick={onPalette}
          className="hidden h-8 w-64 items-center gap-2 rounded-lg bg-well px-2.5 text-sm text-fg-3 shadow-[var(--well-shadow)] ring-1 ring-line transition-colors hover:text-fg-2 hover:ring-line-strong lg:flex"
        >
          <Search size={14} aria-hidden="true" />
          <span className="flex-1 text-left">Search spans and actions</span>
          <Kbd>{MOD}</Kbd>
          <Kbd>K</Kbd>
        </button>
        <IconButton label="Search (⌘K)" onClick={onPalette} className="lg:hidden">
          <Search size={18} />
        </IconButton>
        <IconButton label="Keyboard shortcuts (?)" onClick={onShortcuts} className="hidden md:grid">
          <Keyboard size={16} />
        </IconButton>
        <IconButton label={theme === 'dark' ? 'Switch to light theme (t)' : 'Switch to dark theme (t)'} onClick={onTheme}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </IconButton>
        <a
          href="https://github.com/muzz56/agent-trace-lab"
          aria-label="Source on GitHub"
          title="Source on GitHub"
          className="grid h-11 w-11 place-items-center rounded-lg text-fg-2 transition-colors hover:bg-surface-3 hover:text-fg sm:h-8 sm:w-8"
        >
          <GitHubMark />
        </a>
      </div>
      {nav(true)}
      <p className="flex h-8 items-center justify-center gap-2 border-t border-line text-xs text-fg-2 xl:hidden">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-warn" />
        Recorded demo traces · no live model calls
      </p>
    </header>
  );
}
