// Click-through surface rules (Batch 25 C3). A press is recorded under a surface only when the page
// really is that surface; the list of controls is scoped to the surface's own root.
export function surfaceOpened(surface, state) {
  if (surface === 'settings: open') return state.settingsOpen === true;
  if (surface.startsWith('settings: ')) {
    return (
      state.settingsOpen === true && state.sectionCurrent === surface.slice('settings: '.length)
    );
  }
  if (surface === 'top: More pages') return state.moreOpen === true;
  if (surface.startsWith('top: ')) return state.railCurrent === surface.slice('top: '.length);
  return false;
}
export function scopeSelector(surface) {
  return surface.startsWith('settings: ') ? '.settings-layout' : 'main.main';
}
