/** Twelve original enamel-frame paths, designed on a 64-unit drawing plane. */
export const avatarSilhouettes = [
  'M14 4H50L60 18V46L50 60H14L4 46V18Z',
  'M32 3L57 16L61 43L44 60H20L3 43L7 16Z',
  'M18 4H46L60 28L50 58H14L4 28Z',
  'M6 14Q32 -6 58 14V48Q32 70 6 48Z',
  'M4 24L24 4H52L60 32L40 60H12Z',
  'M10 6H54V20L61 32L54 44V58H10V44L3 32L10 20Z',
  'M32 3L60 28L51 56H13L4 28Z',
  'M8 8H48L60 20V56H20L8 44Z',
  'M4 18L18 4H46L60 18V46L46 60H18L4 46Z',
  'M32 3L58 12L61 40L42 61L12 52L3 24Z',
  'M12 4H52L60 44L44 60H20L4 44Z',
  'M3 16L32 4L61 16L54 54L32 61L10 54Z',
];
export function avatarSeed(id: string) {
  let seed = 2166136261;
  for (const char of id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  return {
    frame: seed % 12,
    eyes: (seed >>> 4) % 3,
    texture: (seed >>> 8) % 4,
    smile: (seed >>> 12) % 3,
  };
}
