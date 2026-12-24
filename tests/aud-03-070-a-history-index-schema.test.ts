import { it, expect } from 'vitest';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { openHistoryIndex } from '../server/history-index';

// Spec file 03, row 137 (Provider History Index DB). Proof test: the log_entries columns match the spec list exactly,
// and uuid is unique. The four tables and their checks are also covered by tests/aud-03-008-history-index.test.ts.
it('log_entries has exactly the spec columns, with a unique uuid', () => {
  const db = openHistoryIndex(mkdtempSync(join(tmpdir(), 'ad-hidx-')), 'thread-proof');
  const cols = (db.prepare('PRAGMA table_info(log_entries)').all() as { name: string }[]).map(
    (c) => c.name,
  );
  expect(cols).toEqual([
    'seq',
    'uuid',
    'byte_offset',
    'byte_length',
    'parent_uuid',
    'tool_use_parent_uuid',
    'agent_parent_uuid',
    'is_sidechain',
    'is_meta',
    'compaction_metadata',
    'is_user_visible',
  ]);
  db.prepare('INSERT INTO log_entries VALUES(1,?,0,10,NULL,NULL,NULL,0,0,NULL,1)').run('uuid-a');
  expect(() =>
    db.prepare('INSERT INTO log_entries VALUES(2,?,10,5,NULL,NULL,NULL,0,0,NULL,1)').run('uuid-a'),
  ).toThrow();
  db.close();
});
