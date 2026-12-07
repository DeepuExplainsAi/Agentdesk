import { readFileSync, writeFileSync, realpathSync, lstatSync } from 'node:fs';
import { resolve, relative, isAbsolute, join } from 'node:path';
import { createHash } from 'node:crypto';
export type RuntimePin = { version: string; executable: string; files: Record<string, string> };
export function verifyRuntime(
  root: string,
  pin: RuntimePin,
  blocked: { id: string; version: string }[],
  id: string,
) {
  if (!pin.version || blocked.some((b) => b.id === id && b.version === pin.version))
    throw new Error('Runtime release blocked');
  const base = realpathSync(root);
  if (!Object.keys(pin.files).length || !Object.hasOwn(pin.files, pin.executable))
    throw new Error('Pinned executable is missing');
  for (const [file, expected] of Object.entries(pin.files)) {
    if (
      file.toLowerCase() === 'pinned-version.json' ||
      isAbsolute(file) ||
      file.split(/[\\/]/).includes('..') ||
      !/^[a-f0-9]{64}$/.test(expected)
    )
      throw new Error('Invalid pinned file');
    const path = resolve(base, file),
      actual = realpathSync(path),
      rel = relative(base, actual);
    if (
      rel.startsWith('..') ||
      isAbsolute(rel) ||
      lstatSync(path).isSymbolicLink() ||
      !lstatSync(actual).isFile()
    )
      throw new Error('Pinned file escapes runtime');
    if (createHash('sha256').update(readFileSync(actual)).digest('hex') !== expected)
      throw new Error('Pinned file hash mismatch');
  }
  return join(base, pin.executable);
}
export function verifyInstalledRuntime(
  root: string,
  pin: RuntimePin,
  blocked: { id: string; version: string }[],
  id: string,
) {
  const disk = JSON.parse(readFileSync(join(root, 'pinned-version.json'), 'utf8'));
  if (JSON.stringify(disk) !== JSON.stringify(pin)) throw new Error('Runtime pin changed');
  return verifyRuntime(root, disk, blocked, id);
}
export class RuntimeReleaseManager {
  private activating = new Set<string>();
  constructor(
    readonly options: {
      blocked: () => { id: string; version: string }[];
      active: (id: string) => any;
      save: (id: string, value: any) => void;
      state: (id: string, state: string, error?: string) => void;
      hold: (id: string, value: boolean) => void;
      idle: (id: string) => Promise<void>;
    },
  ) {}
  async activate(
    id: string,
    stage: () => Promise<{ root: string; pin: RuntimePin }>,
    probe: (executable: string) => Promise<void>,
  ) {
    if (this.activating.has(id)) throw new Error('Runtime activation already in progress');
    this.activating.add(id);
    let old: any;
    try {
      old = this.options.active(id);
      this.options.hold(id, true);
      this.options.state(id, 'downloading');
      await this.options.idle(id);
      const candidate = await stage();
      this.options.state(id, 'finishing');
      const executable = verifyRuntime(candidate.root, candidate.pin, this.options.blocked(), id);
      await probe(executable);
      verifyRuntime(candidate.root, candidate.pin, this.options.blocked(), id);
      writeFileSync(
        join(candidate.root, 'pinned-version.json'),
        JSON.stringify(candidate.pin, null, 2) + '\n',
        { mode: 0o600 },
      );
      this.options.save(id, {
        ...candidate,
        executable,
        previous: old ? { ...old, previous: undefined } : undefined,
      });
      this.options.state(id, 'active');
      return { active: true, version: candidate.pin.version };
    } catch (error) {
      if (old) {
        try {
          verifyInstalledRuntime(old.root, old.pin, this.options.blocked(), id);
          this.options.save(id, old);
          this.options.state(id, 'active', 'Candidate failed; previous verified adapter restored');
        } catch {
          this.options.state(id, 'failed', 'Candidate and previous adapter unavailable');
        }
      } else {
        this.options.save(id, undefined);
        this.options.state(id, 'failed', 'Candidate activation failed');
      }
      throw error;
    } finally {
      this.activating.delete(id);
      this.options.hold(id, false);
    }
  }
}
