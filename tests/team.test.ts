import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerSettings } from '../server/settings';
it('does not fabricate invites, memberships or remote capabilities', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-team-'));
  const c = new Core(new Store(dir));
  registerSettings(c);
  try {
    const capabilities = await c.execute('team.capabilities');
    expect(capabilities.webrtc).toBe(false);
    const result = await c.execute('team.invite', { email: 'person@example.com', role: 'member' });
    expect(result.available).toBe(false);
    expect(result.message).toContain('No invite was sent');
    expect(c.store.all('members')).toHaveLength(0);
    await expect(c.execute('team.invite', { email: 'invalid', role: 'member' })).rejects.toThrow();
  } finally {
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
