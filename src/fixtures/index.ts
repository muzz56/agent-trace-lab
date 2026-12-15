import supportRefund from './support-refund.json';
import travelRunA from './travel-run-a.json';
import travelRunB from './travel-run-b.json';
import researchParallel from './research-parallel.json';
import guardrailApproval from './guardrail-approval.json';
import { TraceSchema, type Trace } from '../trace/schema';

/** Raw recorded fixtures, in display order. */
export const rawFixtures: unknown[] = [supportRefund, travelRunA, travelRunB, researchParallel, guardrailApproval];

/** Fixtures validated with the same schema that checks imported traces. */
export const demoTraces: Trace[] = rawFixtures.map((raw) => TraceSchema.parse(raw));
