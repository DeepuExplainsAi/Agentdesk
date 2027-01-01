/**
 * One place for stacking (order 2). Every overlay declares its kind, and its placed layer comes only
 * from the 3.2 scale tokens in src/tokens.css (canvas 1, header 10, dropdown 20, panel 30, sheet 40,
 * dialog 50, toast 60, tooltip 70). Open order is applied by closing, not by number: a newly opened
 * menu closes what it would otherwise sit behind, so no kind has to be placed above another.
 */
export type SurfaceKind =
  'page-panel' | 'drawer' | 'popover' | 'dialog' | 'menu' | 'sheet' | 'notice';

const PLACED: Record<SurfaceKind, string> = {
  'page-panel': 'var(--layer-panel)',
  drawer: 'var(--layer-sheet)',
  popover: 'var(--layer-dropdown)',
  dialog: 'var(--layer-dialog)',
  menu: 'var(--layer-dropdown)',
  sheet: 'var(--layer-sheet)',
  notice: 'var(--layer-toast)',
};

/** The placed z-index of a surface of this kind. */
export function placedLayer(kind: SurfaceKind): string {
  return PLACED[kind];
}

/**
 * The earlier surfaces a newly opened menu closes. A page panel is an overlay only at narrow widths,
 * so it is closed only when it is one; the Settings sheet is always closed.
 */
export function closedByMenu(panelOverlays: boolean): SurfaceKind[] {
  return panelOverlays ? ['page-panel', 'sheet'] : ['sheet'];
}
