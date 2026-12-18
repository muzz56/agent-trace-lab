# Agent Trace Lab

A browser-only visual debugger for AI agent runs that call MCP-style tools. Load a recorded run and play it back step by step, with model turns, tool calls, retries, guardrail stops, latency, tokens and cost. You can also compare two runs of the same task or import your own trace.

**Live demo: https://muzz56.github.io/agent-trace-lab/**

> **Recorded demo traces, no live model calls.** Every run here is a hand-written JSON fixture. There are no API keys, no backend and no network calls to any model provider. Model names, companies, people and prices are fictional; costs are illustrative.

![Agent Trace Lab showing the travel booking run with two timed-out tool calls, a retry and the span details panel](docs/screenshot.png)

## What it does

- **Timeline**: a waterfall of every span (agent, model turn, tool call, guardrail, human approval) on a ruler with major and minor time ticks, gridlines and a playhead. Bars are coloured by category, and errors and guardrail stops are also hatched, so colour is never the only cue. A **flow graph** (SVG) lays the same run out left to right, with parallel calls stacked. On wide screens it sits in its own pane under the timeline, and you can switch between timeline, timeline + graph and graph with <kbd>g</kbd>. Hover a span to see its timing, tokens and cost.
- **Minimap and zoom**: an overview of the whole run above the timeline. Drag across it to zoom to a range, drag the window to pan, double-click to fit. <kbd>+</kbd> and <kbd>-</kbd> zoom around the playhead, and <kbd>0</kbd> fits the run.
- **Playback**: play, pause, step to the previous or next event, scrub the ruler with the pointer or arrow keys, and play at 0.5× to 8×. When zoomed in, the view follows the playhead.
- **Status bar**: playback state, plus tokens in and out, cost, model turns, tool calls, retries, errors and guardrail stops, all counted up to the playhead.
- **Resizable panes**: run list, timeline, flow graph and span details are split by 1 px dividers you can drag, or focus and move with the arrow keys (Enter resets). Sizes are remembered. On phones and tablets the panes stack behind a Timeline / Graph / Details / Runs tab bar.
- **Span details**: It shows arguments, results, errors and raw metadata as copyable, syntax-coloured JSON, plus links to the parent, children and the retried call. Links are shareable: `#/trace/<trace-id>/<span-id>`.
- **Command palette** (<kbd>⌘K</kbd> or <kbd>Ctrl K</kbd>): jump to any span, trace or view, or run any playback command, with fuzzy search.
- **Compare runs**: aligns two runs span by span (longest common subsequence on kind + name) and shows what was added, removed or changed, with timing bars and wall time, token, cost, tool call, retry and error deltas. Click a span to open it in the timeline.
- **Import your own trace**: drop or paste a JSON file, or start from the built-in sample. It is validated with [zod](https://zod.dev), and you get plain-language errors that point at the field (for example `spans[3].durationMs: durationMs must be a number`). Imported traces stay in your browser's localStorage, and removing one can be undone.
- **Light and dark themes**: each designed on its own and checked for WCAG AA contrast. The app opens in dark until you press <kbd>t</kbd>, and remembers your choice.

### Keyboard

| Keys | Action |
| --- | --- |
| <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd>, <kbd>/</kbd> | Command palette |
| <kbd>Space</kbd> | Play or pause |
| <kbd>←</kbd> <kbd>→</kbd> | Previous or next event |
| <kbd>j</kbd> <kbd>k</kbd> | Next or previous span |
| <kbd>Enter</kbd> | Move the playhead to the selected span |
| <kbd>Esc</kbd> | Select the whole run |
| <kbd>[</kbd> <kbd>]</kbd> | Slower or faster |
| <kbd>+</kbd> <kbd>-</kbd> <kbd>0</kbd> | Zoom in, zoom out, fit |
| <kbd>g</kbd> | Timeline or graph |
| <kbd>t</kbd> | Light or dark theme |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> | Timeline, Compare, Import |
| <kbd>?</kbd> | All shortcuts |

### Recorded demo traces

| Trace | Shows |
| --- | --- |
| Support agent: damaged-item refund | customer and order lookup, two tools in parallel, refund |
| Travel booking, run A | a flaky fares server: two timeouts, retries with backoff |
| Travel booking, run B | the same task after a fare cache and parallel search (diff target for run A) |
| Research agent | three parallel searches, three parallel fetches, one 404 the agent skips |
| Billing agent | a refund over the limit trips a guardrail and waits ~42 s for a human approver |

## Trace schema

A trace is one JSON object. Times are milliseconds from the start of the run. The schema lives in [`src/trace/schema.ts`](src/trace/schema.ts).

```jsonc
{
  "schemaVersion": "1",               // required, the string "1"
  "id": "travel-run-a",               // required, unique
  "title": "Travel booking, run A",   // required
  "task": "travel-booking",           // required: runs with the same task are paired in the diff view
  "description": "optional text",
  "agent": { "name": "trip-planner", "model": "any-model-name" },  // required
  "startedAt": "2026-12-02T09:15:40.000Z",                         // optional ISO time
  "pricing": { "inputPerMTok": 2.5, "outputPerMTok": 10 },         // optional, USD per million tokens
  "spans": [ /* at least one span */ ]
}
```

Each span:

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | required, unique in the trace |
| `parentId` | string or null | optional; must match another span's `id`. Spans without a parent are roots. |
| `kind` | `"agent"` \| `"model"` \| `"tool"` \| `"guardrail"` \| `"human"` | required |
| `name` | string | required, e.g. the tool name `search_flights` or `llm.generate` |
| `startMs` | number ≥ 0 | required, offset from the start of the run |
| `durationMs` | number ≥ 0 | required |
| `status` | `"ok"` \| `"error"` \| `"blocked"` | optional, default `"ok"`; `blocked` is for guardrail stops |
| `server` | string | optional MCP server name, e.g. `fares-mcp` |
| `attempt` | integer ≥ 1 | optional; 2 or more marks a retry |
| `retryOf` | string | optional id of the first attempt |
| `input` | any JSON | tool arguments, prompt excerpt, checked action… |
| `output` | any JSON | tool result, completion, guardrail decision… |
| `error` | `{ "code"?: string, "message": string }` | optional |
| `tokens` | `{ "input": int, "output": int }` | optional, used for counters and cost |
| `costUsd` | number ≥ 0 | optional; overrides the cost worked out from `tokens` × `pricing` |
| `note` | string | optional one-line caption shown under the span name |

Besides field types, validation checks that span ids are unique, that every `parentId` and `retryOf` points at a real span, and that parent links do not loop.

A minimal valid trace:

```json
{
  "schemaVersion": "1",
  "id": "my-first-trace",
  "title": "My agent run",
  "task": "weather-lookup",
  "agent": { "name": "my-agent", "model": "any-model" },
  "spans": [
    { "id": "root", "kind": "agent", "name": "my-agent", "startMs": 0, "durationMs": 1600 },
    { "id": "m1", "parentId": "root", "kind": "model", "name": "llm.generate", "startMs": 0, "durationMs": 900, "tokens": { "input": 420, "output": 40 } },
    { "id": "t1", "parentId": "root", "kind": "tool", "name": "get_weather", "server": "weather-mcp", "startMs": 920, "durationMs": 600, "input": { "city": "Oslo" }, "output": { "tempC": -3 } }
  ]
}
```

## Stack

- React 19 + TypeScript, built with Vite
- Tailwind CSS v4, with every colour, size and radius as a design token in [`src/index.css`](src/index.css)
- [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (Latin subset, self-hosted via Fontsource) with the system sans for prose, and [Lucide](https://lucide.dev) icons
- zod for the trace schema and import validation
- Hand-built SVG flow graph and HTML/CSS waterfall (no chart library)
- Vitest for schema, metrics and diff tests
- GitHub Pages, served from the `gh-pages` branch

Accessibility: every span is a keyboard-reachable button with a full text description, and the span list uses a roving tab stop. The ruler is a slider that reports its time to screen readers, every pane divider is a keyboard-operable separator, the pane tabs on phones are a tab list, and the palette is a combobox. There is a skip link and a visible focus ring, toasts are announced, and touch targets are at least 44 px on phones. `prefers-reduced-motion` turns smooth playback into event-by-event steps with no autoplay. The layout goes from tabbed panes at 360 px to run list, timeline, graph and details panes on desktop.

## Design

The look is a **pro developer tool**: a serious trace debugger rather than a dashboard of cards.

- **Type:** monospace first. [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (one Latin-subset variable file, preloaded) for the whole UI; the system sans only for long prose such as descriptions and notes.
- **Shape:** flat panes butted together and split by 1 px hairlines, square corners (2 to 4 px at most), no shadows on panes, no gradients, blur or glow. A top toolbar and a bottom status bar frame the panes, like a debugger window.
- **Controls:** small 28 px toolbar buttons with icons and tooltips that include their shortcut, toggle-button groups for speed and layout (arrow keys move the choice), and keycap hints for the main shortcuts. Hints and hover tooltips only appear with a mouse; on touch screens every target is at least 44 px.
- **Motion:** 120 ms or less, opacity and transform only, and none of it decorative. Playback moves the playhead and grows the bars with transforms; hover states change instantly.
- **Dark:** ink-teal panes (`#0A1A20`), toolbars and headers one step up (`#0D2128`), hairlines `#1C3A45`, hover `#143039`.
- **Light:** flat aqua-mist panes (`#F9FCFC`), toolbars `#EEF5F6`, hairlines `#D3E2E6`, no transparency.
- **Accent:** one cyan, `#12C6DE`, for the playhead, the primary button, focus rings and the selected row and tab. In light, `#0A7F91` is used for lines and focus and `#086A78` for text.

Each span category has its own colour and icon, from a separate palette per theme. In both themes every pair stays distinguishable under protanopia, deuteranopia and tritanopia simulation (minimum OKLab ΔE 11.6 in dark, 8.3 in light), and every colour has at least 3:1 contrast on every surface, the selected row included. Category colours are only used for bars, icons and graph edges. Text uses neutral or semantic colours, which pass WCAG AA on every surface; axe reports no violations in either theme. Errors are also hatched, and bars are flat blocks.

| Category | Means | Dark | Light |
| --- | --- | --- | --- |
| Agent | the run itself | `#748994` | `#46585E` |
| Model | a model turn | `#299AFF` | `#155ACF` |
| Tool | an MCP tool call | `#90DD93` | `#0B9760` |
| Retry | a later attempt of a tool call | `#FCF14A` | `#A87503` |
| Error | a failed span (also hatched) | `#FD255B` | `#99052B` |
| Guardrail | a policy check or stop (also hatched when blocked) | `#F68C02` | `#985524` |
| Human | waiting on a person | `#F6ABED` | `#C13094` |

[`docs/design-review.md`](docs/design-review.md) lists the ten biggest problems with the first version and what changed.

| Before | After, dark | After, light |
| --- | --- | --- |
| ![v1 timeline, 1440 px](docs/before/timeline-1440.png) | ![Timeline, 1440 px, dark](docs/after/timeline-1440.png) | ![Timeline, 1440 px, light](docs/after/timeline-1440-light.png) |
| | ![Timeline, 768 px, dark](docs/after/timeline-768.png) | ![Timeline, 768 px, light](docs/after/timeline-768-light.png) |
| ![v1 timeline, 375 px](docs/before/timeline-375.png) | ![Timeline, 375 px, dark](docs/after/timeline-375.png) | ![Timeline, 375 px, light](docs/after/timeline-375-light.png) |
| ![v1 import, 1440 px](docs/before/import-1440.png) | ![Import with sample schema, 1440 px](docs/after/import-1440.png) | ![Flow graph, 1440 px, light](docs/after/graph-1440-light.png) |

More: [compare at 768 px](docs/after/compare-768.png).

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173/agent-trace-lab/
npm test
npm run build
```

Requires Node 22.12 or newer.

## Deploy

The live site is the built `dist/` folder published to the `gh-pages` branch, which GitHub Pages serves (Settings → Pages → Deploy from a branch → `gh-pages` / root). To publish a new version:

```bash
npm run deploy
```

That runs [`scripts/deploy.sh`](scripts/deploy.sh): it builds, copies `dist/` into a fresh repository with a `.nojekyll` file, commits it and force-pushes it to the `gh-pages` branch of `origin`. Vite's `base` is `/agent-trace-lab/` to match the Pages URL.

Two helper scripts need Node 22 and Google Chrome and are not part of the build:

- `node scripts/shoot.mjs <url> <out.png> [width] [height] [dark|light] [full]` takes a screenshot at any viewport (down to 360 px), for the README. Set `PRESS="g"` to send keys first.
- `node scripts/og.mjs` regenerates `public/og.png` and `public/apple-touch-icon.png`.

## Project layout

```
src/
  fixtures/       recorded demo traces (JSON)
  trace/          schema (zod), metrics, diff + tests
  trace/axis.ts   ruler ticks and zoom maths
  hooks/          playback clock, theme, media queries, element width
  components/     Waterfall, Ruler, Minimap, FlowGraph, PlaybackBar, Counters, Inspector,
                  SplitPane, CommandPalette, DiffView, ImportPanel, TopBar, TraceList, Toasts
scripts/          deploy, screenshots, OG image
docs/             design review, before/after screenshots
```

---

Fictional traces. Built with AI-assisted engineering (Claude Code).

MIT License.
