# Design review: Agent Trace Lab

> Historical. This review led to the second version. The current look, a flat, monospace, pane-based debugger, is described under Design in the [README](../README.md#design); `docs/after/` holds screenshots of it.

Checked against the shared design bar, using the first version at 375 px and 1440 px (screenshots in `docs/before/`).

## The 10 biggest problems in v1

1. **Default AI look.** Indigo-500 accent, indigo/violet radial glows behind the page and lavender text everywhere. It looks like a template, not a developer tool.
2. **No identity.** The logo is three pastel bars in a rounded square, the same shape as the favicon, with no wordmark treatment and nothing that says "trace" or "playhead".
3. **One font, one weight.** System Inter-alike at 400/600 with no type scale. Monospace is the OS default, so numbers don't line up between rows.
4. **Card soup.** Counters are eight identical rounded cards, the trace picker is a card, the playback bar is a card and the inspector stats are cards. Too much border, too little information density for a devtool.
5. **Palette is not a system.** Span colours are Tailwind defaults (violet, sky, amber, pink) with no retry colour, and the indigo agent colour is close to the model colour. Errors use red stripes, but retries are only told apart by a small chip.
6. **No light theme.** The app is dark only; the design bar asks for both, each designed on its own.
7. **Timeline is not precise.** Ticks are floating labels with no tick marks or gridlines, there is no zoom, and with 47 s of human wait the short spans in the guardrail run are slivers. There is no overview or minimap.
8. **Keyboard-second.** Space and the arrows work, but there is no command palette, no way to move between spans from the keyboard (j/k), and shortcuts are hidden in one line of grey text.
9. **Fixed layout.** The details panel is a fixed 400 px; you can't trade timeline width for JSON width. On mobile the header and tabs take half the first screen before any data shows.
10. **States and motion.** Running spans pulse forever (decorative motion), the import screen is a bare textarea with no sample schema, and import or removal happens silently with no toast and no undo. There is no OG image.

## Direction for v2

A dense, keyboard-first trace viewer in the family of Chrome DevTools, Honeycomb and Linear:
distinct, elevated panels on a deep ink-teal base in dark and frosted glass over an aqua mist in light,
one deep-cyan accent used only for the playhead, focus, the selected row and the primary action, Geist + Geist Mono, a separate seven-colour, colour-blind-safe categorical palette for span types
that never relies on colour alone, a ruler with major and minor ticks, a minimap with a zoom window,
a resizable split pane, ⌘K, j/k, and designed light and dark themes.
