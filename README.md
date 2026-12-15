# Agent Trace Lab

A browser-only visual debugger for AI agent runs that call MCP-style tools. Load a recorded run and play it back step by step, with model turns, tool calls, retries, guardrail stops, latency, tokens and cost. You can also compare two runs of the same task or import your own trace.

**Live demo: https://muzz56.github.io/agent-trace-lab/**

> **Recorded demo traces, no live model calls.** Every run here is a hand-written JSON fixture. There are no API keys, no backend and no network calls to any model provider. Model names, companies, people and prices are fictional; costs are illustrative.

![Agent Trace Lab showing the travel booking run with two timed-out tool calls, a retry and the span details panel](docs/screenshot.png)

## What it does

- **Animated timeline**: a waterfall of every span (agent, model turn, tool call, guardrail, human approval) with latency bars, a playhead and tree connectors. A **flow graph** view (SVG) lays the same run out left to right, with parallel calls stacked.
- **Playback**: play, pause, step to the previous or next event, scrub, and speed from 0.5× to 8×. Keys: <kbd>Space</kbd> plays or pauses, <kbd>←</kbd> <kbd>→</kbd> step.
- **Live counters**: tokens in and out, cost, model turns, tool calls, retries, errors and guardrail stops, all counted up to the playhead.
- **Span details**: arguments, results, errors and metadata as pretty, copyable JSON. Links are shareable: `#/trace/<trace-id>/<span-id>`.
- **Compare runs**: aligns two runs span by span (longest common subsequence on kind + name) and shows what was added, removed or changed, plus wall time, token, cost and error deltas.
- **Import your own trace**: paste or drop a JSON file. It is validated with [zod](https://zod.dev) and you get plain-language errors that point at the field (for example `spans[3].durationMs: durationMs must be a number`). Imported traces stay in your browser's localStorage.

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
- Tailwind CSS v4
- zod for the trace schema and import validation
- Hand-built SVG flow graph and HTML/CSS waterfall (no chart library)
- Vitest for schema, metrics and diff tests
- GitHub Pages, served from the `gh-pages` branch

Accessibility: every span is a keyboard-reachable button with a full text description, the scrubber reports its time to screen readers, there is a skip link, and `prefers-reduced-motion` turns smooth playback into event-by-event steps with no autoplay or pulsing. The layout goes from a stacked timeline at 360 px to timeline plus details panel on desktop.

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

## Project layout

```
src/
  fixtures/       recorded demo traces (JSON)
  trace/          schema (zod), metrics, diff + tests
  hooks/          playback clock, media queries
  components/     Waterfall, FlowGraph, PlaybackBar, Counters, Inspector, DiffView, ImportPanel
```

---

Fictional traces. Built with AI-assisted engineering (Claude Code).

MIT License.
