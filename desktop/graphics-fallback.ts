// Spec file 01 (AUD-01-006-A): the graphics fallback decision. Pure. The desktop entry applies the result before any
// window is created (Electron only honours the switch before the app is ready). The preference read from disk and
// the driver-instability signal are wired separately.
export function graphicsSwitch(input: {
  hardwareAccelerationEnabled: boolean;
  recoveringFromDriverInstability: boolean;
}): 'hardware' | 'software' {
  return input.hardwareAccelerationEnabled && !input.recoveringFromDriverInstability ? 'hardware' : 'software';
}
