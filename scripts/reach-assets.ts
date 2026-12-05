import { writeFileSync } from 'node:fs';
import { iconPng } from '../desktop/icon';
for (const size of [192, 512]) writeFileSync(`public/app-${size}.png`, iconPng(size));

writeFileSync('desktop/assets/icon.png', iconPng());
