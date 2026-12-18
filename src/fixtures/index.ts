import supportRefund from './support-refund.json';
import travelRunA from './travel-run-a.json';
import travelRunB from './travel-run-b.json';
import researchParallel from './research-parallel.json';
import guardrailApproval from './guardrail-approval.json';
import type { Span, Trace } from '../trace/schema';

/** Raw recorded fixtures, in display order. */
export const rawFixtures: unknown[] = [supportRefund, travelRunA, travelRunB, researchParallel, guardrailApproval];

/**
 * The recorded fixtures as traces. They are checked against the import schema in the tests
 * (`trace.test.ts`), so the app does not need to ship and run the validator on startup.
 * The only default the schema applies is `status: 'ok'`.
 */
export const demoTraces: Trace[] = rawFixtures.map((raw) => {
  const t = raw as Trace;
  return { ...t, spans: t.spans.map((s) => ({ ...s, status: (s.status ?? 'ok') as Span['status'] })) };
});
