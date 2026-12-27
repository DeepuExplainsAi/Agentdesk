// 0.96.7 delta (DLT-PREF-01..12): dedicated, versioned local preference files.
// Each store is its own file: <dir>/<id>.pref.json, written with a temp file and rename (atomic),
// mode 0600. A corrupt file or one from a newer version is refused, never silently reset.
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const PREFERENCE_FILE_VERSION = 1;

export const PREFERENCE_STORES = [
  { id: 'skill-capacity', title: 'Per-agent skill capacity limit (256 per agent)' },
  { id: 'app-studio', title: 'App Studio enablement' },
  { id: 'background-compaction', title: 'Background compaction toggle (default off)' },
  { id: 'computer-use-profiles', title: 'Computer Use signed-in browser profile account' },
  { id: 'mobile-widgets', title: 'Custom mobile home-screen widgets' },
  { id: 'held-code-host-route', title: 'Held code-host route state' },
  { id: 'default-agent-skills', title: 'Default skills for new agents' },
  { id: 'data-retention', title: 'Data retention policy' },
  { id: 'data-retention-progress', title: 'Data retention progress checkpoint' },
  { id: 'app-studio-games', title: 'Shared App Studio games registry' },
  { id: 'telemetry-disable', title: 'Global telemetry disable flag and install-ID clearing' },
  { id: 'voice-audio-forwarding', title: 'Voice-audio forwarding toggle' },
] as const;

export type PreferenceStoreId = (typeof PREFERENCE_STORES)[number]['id'];

export class PreferenceFileError extends Error {}

export class PreferenceFile {
  readonly path: string;
  private readonly dir: string;

  constructor(dir: string, id: PreferenceStoreId) {
    if (!PREFERENCE_STORES.some((s) => s.id === id)) throw new PreferenceFileError(`Unknown preference store: ${id}`);
    this.dir = dir;
    this.path = join(dir, `${id}.pref.json`);
  }

  read(): Record<string, unknown> {
    if (!existsSync(this.path)) return {};
    let envelope: { version?: unknown; data?: unknown };
    try {
      envelope = JSON.parse(readFileSync(this.path, 'utf8'));
    } catch {
      throw new PreferenceFileError('Preference file is corrupt');
    }
    if (typeof envelope.version !== 'number' || envelope.version > PREFERENCE_FILE_VERSION)
      throw new PreferenceFileError('Preference file was written by a newer version');
    return (envelope.data as Record<string, unknown>) ?? {};
  }

  write(data: Record<string, unknown>) {
    mkdirSync(this.dir, { recursive: true });
    const temp = this.path + '.tmp';
    writeFileSync(temp, JSON.stringify({ version: PREFERENCE_FILE_VERSION, data }), { mode: 0o600 });
    chmodSync(temp, 0o600);
    renameSync(temp, this.path);
  }
}
