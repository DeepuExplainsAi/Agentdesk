import { it, expect } from 'vitest';
import { resolveTarget, verifyFingerprint, CASCADE } from '../server/target-cascade';

// AUD-01-016-A: target resolution cascade. Sources are tried in order: snapshot refs (stale generations are ignored),
// selector, rendered text, accessibility role and label. The first source with matches decides; more than one match
// is ambiguous and reports each candidate's box and description. State-changing actions re-verify the fingerprint.
const box = (x: number, y: number) => ({ x, y, w: 40, h: 20 });

it('names the timeouts and retry counts from the spec', () => {
  expect(CASCADE.actionTimeoutMs).toBe(10_000);
  expect(CASCADE.maxWaitMs).toBe(30_000);
  expect(CASCADE.queueWaitMs).toBe(120_000);
  expect(CASCADE.clickPressRetries).toBe(3);
});

it('uses a snapshot ref from the current generation and ignores a stale one', () => {
  const stale = resolveTarget({
    generation: 2,
    sources: [{ kind: 'snapshot-ref', candidates: [{ ref: 'r1', generation: 1, box: box(0, 0), description: 'Save', fingerprint: 'f' }] }, { kind: 'selector', candidates: [{ box: box(5, 5), description: 'Save btn', fingerprint: 'g' }] }],
  });
  expect(stale).toMatchObject({ status: 'found', kind: 'selector' });
  const fresh = resolveTarget({
    generation: 2,
    sources: [{ kind: 'snapshot-ref', candidates: [{ ref: 'r1', generation: 2, box: box(0, 0), description: 'Save', fingerprint: 'f' }] }],
  });
  expect(fresh).toMatchObject({ status: 'found', kind: 'snapshot-ref' });
});

it('falls through to text and then accessibility when earlier sources have no match', () => {
  const out = resolveTarget({
    generation: 1,
    sources: [
      { kind: 'selector', candidates: [] },
      { kind: 'text', candidates: [] },
      { kind: 'a11y', candidates: [{ box: box(1, 1), description: 'button Submit', fingerprint: 'x' }] },
    ],
  });
  expect(out).toMatchObject({ status: 'found', kind: 'a11y' });
});

it('reports ambiguity with every candidate box and description, and not-found when nothing matches', () => {
  const amb = resolveTarget({
    generation: 1,
    sources: [{ kind: 'selector', candidates: [{ box: box(0, 0), description: 'A', fingerprint: 'a' }, { box: box(100, 0), description: 'B', fingerprint: 'b' }] }],
  });
  expect(amb.status).toBe('ambiguous');
  expect(amb.status === 'ambiguous' && amb.candidates.map((c) => c.description)).toEqual(['A', 'B']);
  expect(resolveTarget({ generation: 1, sources: [{ kind: 'text', candidates: [] }] })).toEqual({ status: 'not-found' });
});

it('re-verifies the fingerprint before input dispatch', () => {
  expect(verifyFingerprint('abc', 'abc')).toBe(true);
  expect(verifyFingerprint('abc', 'abd')).toBe(false);
});
