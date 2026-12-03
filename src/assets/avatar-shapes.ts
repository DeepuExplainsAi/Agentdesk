/** Original, deterministic radial geometry. No images, traced paths or vendor avatars. */
const profiles = [
  [0, 0, 1, 0.92],
  [3, 0.13, 0.94, 1],
  [4, 0.11, 1, 0.86],
  [5, 0.12, 0.96, 1],
  [2, 0.17, 1, 0.78],
  [6, 0.09, 1, 1],
  [3, 0.23, 1, 0.88],
  [4, 0.21, 0.86, 1],
  [5, 0.24, 1, 0.92],
  [7, 0.15, 0.92, 1],
  [2, 0.26, 0.82, 1],
  [8, 0.18, 1, 0.86],
];
export const avatarSilhouettes = profiles.map(([lobes, amplitude, x, y], index) => {
  const points = Array.from({ length: 80 }, (_, i) => {
    const angle = (i / 80) * Math.PI * 2;
    const radius = (1 + amplitude * Math.cos(lobes * angle + index * 0.37)) / (1 + amplitude);
    return `${(50 + 48 * x * radius * Math.cos(angle)).toFixed(2)}% ${(50 + 48 * y * radius * Math.sin(angle)).toFixed(2)}%`;
  });
  return `polygon(${points.join(',')})`;
});
