import { verify, createHash } from 'node:crypto';
import { writeFileSync, readFileSync, renameSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
export type UpdateManifest = {
  version: number;
  platform: string;
  url: string;
  sha256: string;
  size: number;
  signature: string;
};
export function unsignedManifest(m: Omit<UpdateManifest, 'signature'>) {
  return JSON.stringify({
    version: m.version,
    platform: m.platform,
    url: m.url,
    sha256: m.sha256,
    size: m.size,
  });
}
export function verifyManifest(
  m: UpdateManifest,
  publicKey: string,
  current: number,
  platform: string,
) {
  if (
    !Number.isSafeInteger(m.version) ||
    m.version <= current ||
    m.platform !== platform ||
    !/^https:\/\//.test(m.url) ||
    !/^([a-f0-9]{64})$/.test(m.sha256) ||
    !Number.isSafeInteger(m.size) ||
    m.size < 1 ||
    m.size > 300000000
  )
    throw Error('Update policy refused');
  if (
    !verify(null, Buffer.from(unsignedManifest(m)), publicKey, Buffer.from(m.signature, 'base64'))
  )
    throw Error('Update signature invalid');
  return m;
}
/** Stages an installer, never executes an unsigned binary or replaces running application files. */
export function stageUpdate(dir: string, m: UpdateManifest, bytes: Buffer) {
  if (bytes.length !== m.size || createHash('sha256').update(bytes).digest('hex') !== m.sha256)
    throw Error('Update hash/size mismatch');
  const path = join(dir, 'pending-installer'),
    tmp = path + '.tmp';
  writeFileSync(tmp, bytes, { mode: 0o600, flag: 'wx' });
  try {
    if (existsSync(path)) renameSync(path, path + '.previous');
    renameSync(tmp, path);
    writeFileSync(path + '.json', JSON.stringify(m), { mode: 0o600 });
  } finally {
    rmSync(tmp, { force: true });
  }
  return path;
}
export function rollbackUpdate(dir: string) {
  const path = join(dir, 'pending-installer');
  if (!existsSync(path + '.previous')) throw Error('No previous staged installer');
  rmSync(path, { force: true });
  renameSync(path + '.previous', path);
  return readFileSync(path);
}

export async function checkUpdate(
  url: string,
  publicKey: string,
  current: number,
  platform: string,
  request: typeof fetch = fetch,
) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
    throw Error('Update check requires a configured HTTPS manifest');
  const r = await request(parsed, { redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Error('Update manifest unavailable');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const b of r.body as any) {
    size += b.length;
    if (size > 32000) throw Error('Update manifest size limit');
    chunks.push(Buffer.from(b));
  }
  const m = JSON.parse(Buffer.concat(chunks).toString('utf8')) as UpdateManifest;
  verifyManifest(m, publicKey, current, platform);
  return {
    available: true,
    version: m.version,
    url: m.url,
    notice:
      'Verified metadata only. Installer launch and installed-app rollback require a reviewed release integration.',
  };
}
