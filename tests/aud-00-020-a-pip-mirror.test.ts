import { it, expect } from 'vitest';
import { pipMirrorState } from '../desktop/pip-window';

// AUD-00-020-A: the always-on-top preview mirrors the active embedded tab only while the main window is minimized.
it('shows the mirror of the active tab when the main window is minimized and the preview is open', () => {
  expect(pipMirrorState({ mainMinimized: true, previewOpen: true, activeTabId: 'tab-1' })).toEqual({ show: true, tabId: 'tab-1' });
});

it('hides the mirror when the main window is visible, or when no tab is active', () => {
  expect(pipMirrorState({ mainMinimized: false, previewOpen: true, activeTabId: 'tab-1' })).toEqual({ show: false, tabId: undefined });
  expect(pipMirrorState({ mainMinimized: true, previewOpen: true, activeTabId: undefined })).toEqual({ show: false, tabId: undefined });
  expect(pipMirrorState({ mainMinimized: true, previewOpen: false, activeTabId: 'tab-1' })).toEqual({ show: false, tabId: undefined });
});
