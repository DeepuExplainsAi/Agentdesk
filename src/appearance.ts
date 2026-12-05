import { parsePalette, type Palette } from '../shared/palette';
import { createSignal } from 'solid-js';
export type Appearance = {
  theme: 'dark' | 'light' | 'system';
  accent: 'purple' | 'blue' | 'green';
  zoom: number;
  font: number;
  motion: boolean;
  contrast: boolean;
  palette?: Palette;
};
const defaults: Appearance = {
  theme: 'dark',
  accent: 'purple',
  zoom: 100,
  font: 13,
  motion: false,
  contrast: false,
};
let value = defaults;
try {
  value = { ...defaults, ...JSON.parse(localStorage.getItem('agentdesk:appearance') || '{}') };
  if (value.palette) value.palette = parsePalette(value.palette);
} catch {
  value = defaults;
}
export const [appearance, setAppearanceSignal] = createSignal(value);
export function applyAppearance() {
  const v = appearance(),
    root = document.documentElement;
  for (const name of [
    '--surface-canvas',
    '--surface-control',
    '--surface-raised',
    '--surface-rail',
    '--surface-popover',
    '--text-primary',
    '--text-muted',
    '--accent-primary',
    '--readable-background',
    '--readable-foreground',
  ])
    root.style.removeProperty(name);
  if (v.palette) {
    const p = parsePalette(v.palette);
    for (const name of [
      '--surface-canvas',
      '--surface-control',
      '--surface-raised',
      '--surface-rail',
      '--surface-popover',
      '--readable-background',
    ])
      root.style.setProperty(name, p.background);
    for (const name of ['--text-primary', '--text-muted', '--readable-foreground'])
      root.style.setProperty(name, p.foreground);
    root.style.setProperty('--accent-primary', p.accent);
  }
  root.style.fontSize = 'var(--interface-font)';
  root.dataset.theme =
    v.theme === 'system'
      ? matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : v.theme;
  root.dataset.accent = v.accent;
  root.dataset.contrast = String(v.contrast);
  root.dataset.motion = String(v.motion);
  root.style.setProperty('--interface-zoom', String(Math.min(1.25, Math.max(0.8, v.zoom / 100))));
  root.style.setProperty('--interface-font', `${Math.min(18, Math.max(12, v.font))}px`);
}
export function setAppearance(value: Partial<Appearance>) {
  if (value.palette) value.palette = parsePalette(value.palette);
  setAppearanceSignal({ ...appearance(), ...value });
  localStorage.setItem('agentdesk:appearance', JSON.stringify(appearance()));
  applyAppearance();
}
