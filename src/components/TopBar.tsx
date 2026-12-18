import { Keyboard, Moon, Search, Sun } from 'lucide-react';
import type { Theme } from '../hooks/useTheme';
import { Kbd, MOD } from './Kbd';
import { LogoMark, Wordmark } from './Logo';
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
    <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/** Top toolbar: product mark, view tabs with their number keys, search, shortcuts and theme. */
export function TopBar({ view, onView, hrefFor, theme, onTheme, onPalette, onShortcuts }: Props) {
  return (
    <header className="flex h-[45px] shrink-0 items-stretch border-b border-line bg-surface-2 pr-0.5 md:h-9 md:pr-1.5 md:pl-3">
      <a
        href={hrefFor('trace')}
        onClick={(e) => {
          e.preventDefault();
          onView('trace');
        }}
        className="flex w-11 shrink-0 items-center justify-center focus-visible:-outline-offset-2 md:mr-4 md:w-auto"
        aria-label="Agent Trace Lab, timeline"
      >
        <span className="md:hidden">
          <LogoMark />
        </span>
        <span className="hidden md:inline">
          <Wordmark />
        </span>
      </a>
      <nav aria-label="Views" className="flex min-w-0 flex-1 items-stretch md:flex-none">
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
              aria-keyshortcuts={t.hotkey}
              className={`flex flex-1 items-center justify-center gap-2 px-2 text-xs focus-visible:-outline-offset-2 md:flex-none md:px-3 ${
                on ? 'bg-surface text-fg shadow-[inset_0_-2px_0_var(--brand-line)]' : 'text-fg-2 hover:bg-surface-3 hover:text-fg'
              }`}
            >
              {t.label}
              <span className="hidden lg:fine:inline-flex">
                <Kbd>{t.hotkey}</Kbd>
              </span>
            </a>
          );
        })}
      </nav>
      <span className="hidden flex-1 md:block" />
      <button
        type="button"
        onClick={onPalette}
        aria-keyshortcuts="Meta+K Control+K"
        className="my-auto mr-1.5 hidden h-[26px] w-[300px] items-center gap-2 whitespace-nowrap rounded-sm border border-line bg-well px-2 text-xs text-fg-3 hover:border-line-strong hover:text-fg-2 lg:flex"
      >
        <Search size={13} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left">Search spans and actions</span>
        <Kbd>{MOD}</Kbd>
        <Kbd>K</Kbd>
      </button>
      <IconButton label="Search" shortcut={`${MOD}K`} onClick={onPalette} className="my-auto lg:hidden">
        <Search size={16} />
      </IconButton>
      <IconButton label="Keyboard shortcuts" shortcut="?" tipPos="end" onClick={onShortcuts} className="my-auto hidden md:grid">
        <Keyboard size={15} />
      </IconButton>
      <IconButton
        label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        shortcut="T"
        tipPos="end"
        onClick={onTheme}
        className="my-auto"
      >
        {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
      </IconButton>
      <a
        href="https://github.com/muzz56/agent-trace-lab"
        aria-label="Source on GitHub"
        data-tip="Source on GitHub"
        data-tip-pos="end"
        className="my-auto hidden h-7 w-7 place-items-center rounded-sm text-fg-2 hover:bg-surface-3 hover:text-fg md:grid"
      >
        <GitHubMark />
      </a>
    </header>
  );
}
