import { describe, it, expect } from 'vitest';
import {
  AX_CATEGORIES, AX_STATUSES, AX_MAX_ENTRIES_PER_REPORT, AX_MAX_BATCH_IDS,
  AX_EVIDENCE_MAX, AX_IMPROVEMENT_MAX, AX_LOC_MAX, AX_RESOLUTION_MAX,
  AX_RESOLVED_BY_MAX, AX_SINK_MAX_BYTES,
  AxFeedbackEntryInputSchema, AxStatusUpdateInputSchema,
  AxFeedbackEntrySchema, AxFeedbackFileSchema,
} from '../../src/schema/ax-feedback.js';

const UUID = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const valid = { category: 'tooling', severity: 'medium', evidence: 'It took four calls.' };

describe('constants', () => {
  it('exposes the category and status lists', () => {
    expect([...AX_CATEGORIES]).toEqual(['tooling', 'context', 'instructions', 'handoff', 'codebase', 'other']);
    expect([...AX_STATUSES]).toEqual(['open', 'resolved', 'dismissed']);
  });
  it('exposes the caps', () => {
    expect(AX_MAX_ENTRIES_PER_REPORT).toBe(3);
    expect(AX_MAX_BATCH_IDS).toBe(50);
    expect(AX_SINK_MAX_BYTES).toBe(1048576);
  });
});

describe('AxFeedbackEntryInputSchema', () => {
  it('accepts a valid entry and trims', () => {
    const r = AxFeedbackEntryInputSchema.parse({ ...valid, evidence: '  x  ', improvement: 'y', loc: 'z' });
    expect(r.evidence).toBe('x');
  });
  it('rejects unknown category and severity', () => {
    expect(AxFeedbackEntryInputSchema.safeParse({ ...valid, category: 'nope' }).success).toBe(false);
    expect(AxFeedbackEntryInputSchema.safeParse({ ...valid, severity: 'critical' }).success).toBe(false);
  });
  it.each([
    ['evidence', AX_EVIDENCE_MAX],
    ['improvement', AX_IMPROVEMENT_MAX],
    ['loc', AX_LOC_MAX],
  ])('bounds %s', (field, max) => {
    const base = { ...valid, [field]: 'a' };
    expect(AxFeedbackEntryInputSchema.safeParse(base).success).toBe(true);
    expect(AxFeedbackEntryInputSchema.safeParse({ ...valid, [field]: 'a'.repeat(max) }).success).toBe(true);
    expect(AxFeedbackEntryInputSchema.safeParse({ ...valid, [field]: 'a'.repeat(max + 1) }).success).toBe(false);
    expect(AxFeedbackEntryInputSchema.safeParse({ ...valid, [field]: '   ' }).success).toBe(false);
  });
  it('requires evidence', () => {
    expect(AxFeedbackEntryInputSchema.safeParse({ category: 'tooling', severity: 'low' }).success).toBe(false);
  });
});

describe('AxStatusUpdateInputSchema', () => {
  it('requires status', () => {
    expect(AxStatusUpdateInputSchema.safeParse({}).success).toBe(false);
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'bogus' }).success).toBe(false);
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'resolved' }).success).toBe(true);
  });
  it('bounds resolution', () => {
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'resolved', resolution: '' }).success).toBe(false);
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'resolved', resolution: 'a'.repeat(AX_RESOLUTION_MAX) }).success).toBe(true);
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'resolved', resolution: 'a'.repeat(AX_RESOLUTION_MAX + 1) }).success).toBe(false);
  });
  it('restricts resolved_by to a slug of bounded length', () => {
    const ok = (v: string) => AxStatusUpdateInputSchema.safeParse({ status: 'resolved', resolved_by: v }).success;
    expect(ok('2026-12-17-some-plan')).toBe(true);
    expect(ok('docs/plans/x')).toBe(false);
    expect(ok('')).toBe(false);
    expect(ok('a'.repeat(AX_RESOLVED_BY_MAX))).toBe(true);
    expect(ok('a'.repeat(AX_RESOLVED_BY_MAX + 1))).toBe(false);
  });
  it('exposes no content-edit fields', () => {
    expect(Object.keys(AxStatusUpdateInputSchema.shape).sort()).toEqual(['duplicate_of', 'resolution', 'resolved_by', 'status']);
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'open', evidence: 'x' }).success).toBe(false);
  });
});

describe('duplicate_of', () => {
  it('is UUID-only and optional in the update input', () => {
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'dismissed', duplicate_of: UUID }).success).toBe(true);
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'dismissed' }).success).toBe(true);
    expect(AxStatusUpdateInputSchema.safeParse({ status: 'dismissed', duplicate_of: 'not-a-uuid' }).success).toBe(false);
  });
  it('is an optional permissive string in storage and survives parsing', () => {
    const base = { id: UUID, category: 'a', severity: 'b', evidence: 'e' };
    expect(AxFeedbackEntrySchema.parse(base).duplicate_of).toBeUndefined();
    expect(AxFeedbackEntrySchema.parse({ ...base, duplicate_of: 'anything' }).duplicate_of).toBe('anything');
  });
});

describe('storage schemas', () => {
  it('accepts whitespace-only evidence and rejects a non-UUID entry id', () => {
    expect(AxFeedbackEntrySchema.safeParse({ id: UUID, category: 'a', severity: 'b', evidence: '   ' }).success).toBe(true);
    expect(AxFeedbackEntrySchema.safeParse({ id: 'nope', category: 'a', severity: 'b', evidence: 'e' }).success).toBe(false);
  });
  it('accepts unknown stored values and defaults status', () => {
    const e = AxFeedbackEntrySchema.parse({ id: UUID, category: 'future', severity: 'extreme', evidence: 'e' });
    expect(e.status).toBe('open');
    expect(AxFeedbackEntrySchema.parse({ id: UUID, category: 'a', severity: 'b', evidence: 'e', status: 'archived' }).status).toBe('archived');
  });
  it('requires file version 1', () => {
    const file = { version: 1, last_updated: 't', reports: [] };
    expect(AxFeedbackFileSchema.safeParse(file).success).toBe(true);
    expect(AxFeedbackFileSchema.safeParse({ ...file, version: 2 }).success).toBe(false);
    expect(AxFeedbackFileSchema.safeParse({ last_updated: 't', reports: [] }).success).toBe(false);
  });
});
