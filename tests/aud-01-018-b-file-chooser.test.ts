import { describe, it, expect } from 'vitest';
import { fileChooserDecision, FILE_CHOOSER_WAIT_MS } from '../server/file-chooser-policy';

// Spec file 01 row 018: file inputs intercept OS chooser triggers (5,000 ms wait limit) and supply approved paths
// programmatically, without raising a native picker.
describe('AUD-01-018-B file chooser interception', () => {
  it('names the 5,000 ms wait limit', () => {
    expect(FILE_CHOOSER_WAIT_MS).toBe(5000);
  });

  it('supplies approved paths at once and never opens the native picker', () => {
    expect(
      fileChooserDecision({ now: 1200, triggeredAt: 1000, approvedPaths: ['/a/report.pdf'] }),
    ).toEqual({ action: 'supply', paths: ['/a/report.pdf'] });
  });

  it('waits while no path is approved yet, inside the limit', () => {
    expect(fileChooserDecision({ now: 3000, triggeredAt: 1000, approvedPaths: [] })).toEqual({
      action: 'wait',
      paths: [],
    });
  });

  it('cancels once the limit passes with no approved path', () => {
    expect(fileChooserDecision({ now: 6001, triggeredAt: 1000, approvedPaths: [] })).toEqual({
      action: 'cancel',
      paths: [],
    });
  });

  it('drops empty path strings and treats an empty list after that as no approval', () => {
    expect(fileChooserDecision({ now: 1100, triggeredAt: 1000, approvedPaths: [''] }).action).toBe('wait');
  });
});
