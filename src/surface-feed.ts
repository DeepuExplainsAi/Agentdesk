import { createMemo, createRoot, createSignal } from 'solid-js';
import { snapshot } from './api';
import { SurfaceFeed } from '../shared/surfaces';
const [now, setNow] = createSignal(Date.now());
export const tickSurfaces = () => setNow(Date.now());
/** Single renderer feed shared by dock and island previews. */
export const surfaceEvents = createRoot(() => {
  const feed = new SurfaceFeed();
  return createMemo(() => {
    const state = snapshot();
    return state ? feed.update(state, now()) : [];
  });
});
