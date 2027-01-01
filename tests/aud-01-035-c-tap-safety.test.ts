import { describe, it, expect } from 'vitest';
import {
  filterToolList,
  dragAllowed,
  compactInlineImage,
  blankFileOutputDropped,
  withProvenance,
  INLINE_IMAGE_CHAR_LIMIT,
} from '../server/action-tap-safety';

// Spec file 01 row 035: capability filtering, drag safety, blank file output removal, inline image compaction over
// 262,144 characters, and explicit proxy provenance tags.
describe('AUD-01-035-C action tap safety', () => {
  it('removes internal diagnostic and unreleased experimental tools from advertised lists', () => {
    const tools = [
      { name: 'click' },
      { name: 'debug_pointer', internal: true },
      { name: 'new_thing', experimental: true },
    ];
    expect(filterToolList(tools).map((t) => t.name)).toEqual(['click']);
  });

  it('blocks simultaneous parallel mouse drags in foreground delivery', () => {
    expect(dragAllowed({ mode: 'foreground', activeDrags: 1 })).toBe(false);
    expect(dragAllowed({ mode: 'foreground', activeDrags: 0 })).toBe(true);
    expect(dragAllowed({ mode: 'background', activeDrags: 1 })).toBe(true);
  });

  it('drops a blank file output override', () => {
    expect(blankFileOutputDropped('   ')).toBe(true);
    expect(blankFileOutputDropped('/tmp/out.png')).toBe(false);
  });

  it('compacts an inline base64 image over 262,144 characters and keeps a smaller one', () => {
    expect(INLINE_IMAGE_CHAR_LIMIT).toBe(262_144);
    const big = 'A'.repeat(INLINE_IMAGE_CHAR_LIMIT + 1);
    const small = 'A'.repeat(INLINE_IMAGE_CHAR_LIMIT);
    expect(compactInlineImage(big).compacted).toBe(true);
    expect(compactInlineImage(small)).toEqual({ compacted: false, value: small });
  });

  it('tags a proxied result with its provenance', () => {
    expect(withProvenance({ ok: true })).toEqual({ ok: true, provenance: 'action-tap' });
  });
});
