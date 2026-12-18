import { describe, expect, it } from 'vitest';
import { rawFixtures, demoTraces } from '../fixtures';
import { parseTraceText, validateTrace } from './schema';
import { diffTraces } from './diff';
import { buildRows, eventTimes, flowColumns, totalsAt, traceDuration } from './metrics';

describe('fixtures', () => {
  it('all recorded traces pass the schema', () => {
    for (const raw of rawFixtures) {
      const r = validateTrace(raw);
      expect(r.ok, JSON.stringify(!r.ok && r.issues)).toBe(true);
    }
  });

  it('the app copy of each fixture matches what the schema produces', () => {
    rawFixtures.forEach((raw, i) => {
      const r = validateTrace(raw);
      expect(r.ok && r.trace).toEqual(demoTraces[i]);
    });
  });

  it('every span sits inside its trace and has a row', () => {
    for (const t of demoTraces) {
      expect(buildRows(t)).toHaveLength(t.spans.length);
      const root = t.spans.find((s) => !s.parentId)!;
      expect(root.startMs + root.durationMs).toBe(traceDuration(t));
    }
  });
});

describe('validation errors', () => {
  it('explains bad JSON with a position', () => {
    const r = parseTraceText('{ "schemaVersion": "1", }');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0].message).toMatch(/not valid JSON/);
  });

  it('points at the bad field', () => {
    const r = validateTrace({
      schemaVersion: '1',
      id: 'x',
      title: 'x',
      task: 'x',
      agent: { name: 'a', model: 'm' },
      spans: [{ id: 'a', kind: 'robot', name: 'n', startMs: 0, durationMs: '5' }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const where = r.issues.map((i) => i.where);
      expect(where).toContain('spans[0].kind');
      expect(where).toContain('spans[0].durationMs');
    }
  });

  it('catches dangling parent ids and duplicates', () => {
    const r = validateTrace({
      schemaVersion: '1',
      id: 'x',
      title: 'x',
      task: 'x',
      agent: { name: 'a', model: 'm' },
      spans: [
        { id: 'a', kind: 'agent', name: 'n', startMs: 0, durationMs: 5 },
        { id: 'a', kind: 'tool', name: 'n', startMs: 0, durationMs: 5, parentId: 'zzz' },
      ],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => /duplicate span id/.test(i.message))).toBe(true);
      expect(r.issues.some((i) => /does not match any span id/.test(i.message))).toBe(true);
    }
  });
});

describe('metrics and diff', () => {
  const a = demoTraces.find((t) => t.id === 'travel-run-a')!;
  const b = demoTraces.find((t) => t.id === 'travel-run-b')!;

  it('counts retries and errors', () => {
    const t = totalsAt(a);
    expect(t.retries).toBe(2);
    expect(t.errors).toBe(2);
    expect(t.costUsd).toBeGreaterThan(0);
  });

  it('only counts finished spans at the playhead', () => {
    expect(totalsAt(a, 0).inputTokens).toBe(0);
    expect(totalsAt(a, 1300).inputTokens).toBe(2100);
  });

  it('steps through start and end events in order', () => {
    const stops = eventTimes(a);
    expect(stops[0]).toBe(0);
    expect([...stops].sort((x, y) => x - y)).toEqual(stops);
  });

  it('groups parallel calls into one flow column', () => {
    const research = demoTraces.find((t) => t.id === 'research-parallel')!;
    expect(flowColumns(research).map((c) => c.length)).toEqual([1, 3, 1, 3, 1, 1, 1]);
  });

  it('diffs run A against run B', () => {
    const d = diffTraces(a, b);
    expect(d.rows.filter((r) => r.kind === 'removed').map((r) => r.a!.name)).toContain('search_flights');
    expect(d.durationB).toBeLessThan(d.durationA);
    expect(d.totalsB.errors).toBe(0);
  });
});
