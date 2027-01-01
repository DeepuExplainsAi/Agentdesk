import { describe, it, expect } from 'vitest';
import { validateWorkflowDefinition } from '../server/workflow-definition-bounds';

// Spec file 03 row 051: title 1 to 160 characters; graph revision >= 0; canvas strokes default to an empty array;
// next run number >= 1; paused flag 0 or 1, default 0.
const base = { id: 'wf-1', title: 'Nightly', graphRevision: 0, nextRunNumber: 1 };

describe('AUD-03-051-B workflow definition bounds', () => {
  it('accepts a minimal valid definition and fills the defaults', () => {
    const r = validateWorkflowDefinition(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toMatchObject({ canvasStrokes: [], paused: 0 });
  });

  it('bounds the title to 1 through 160 characters', () => {
    expect(validateWorkflowDefinition({ ...base, title: '' }).ok).toBe(false);
    expect(validateWorkflowDefinition({ ...base, title: 'x'.repeat(160) }).ok).toBe(true);
    expect(validateWorkflowDefinition({ ...base, title: 'x'.repeat(161) }).ok).toBe(false);
  });

  it('requires a graph revision of at least 0 and a run number of at least 1', () => {
    expect(validateWorkflowDefinition({ ...base, graphRevision: -1 }).ok).toBe(false);
    expect(validateWorkflowDefinition({ ...base, nextRunNumber: 0 }).ok).toBe(false);
  });

  it('accepts the paused flag only as 0 or 1', () => {
    expect(validateWorkflowDefinition({ ...base, paused: 1 }).ok).toBe(true);
    expect(validateWorkflowDefinition({ ...base, paused: 2 }).ok).toBe(false);
  });
});
