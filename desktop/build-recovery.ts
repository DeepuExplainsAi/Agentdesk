import { resolve, sep } from 'node:path';
/** Never detach unrelated runner/system images: require the exact build output directory. */
export function ownedDmgDevices(info: any, output: string) {
  const prefix = resolve(output) + sep;
  return (Array.isArray(info?.images) ? info.images : [])
    .filter(
      (image: any) =>
        typeof image['image-path'] === 'string' && resolve(image['image-path']).startsWith(prefix),
    )
    .flatMap((image: any) =>
      (image['system-entities'] || [])
        .map((e: any) => e['dev-entry'])
        .filter((p: any) => typeof p === 'string' && /^\/dev\/disk\d+$/.test(p)),
    );
}
