// Spec file 00 row 260 (AUD-00-260-A): the schema manifest. One entry per migration in server/db.ts, listing the tables that
// migration creates. It is derived from the table rows that file 03 already builds; the migration runner itself stays in db.ts.
// Migration 3 only alters existing tables (no new table). Migration 28 rebuilds agent_waits and creates no new table.
export const SCHEMA_MANIFEST: Array<{ version: number; tables: string[] }> = [
  { version: 1, tables: ['documents', 'messages', 'deliveries'] },
  { version: 2, tables: ['auth_users', 'auth_sessions', 'audit_log'] },
  { version: 3, tables: [] },
  { version: 4, tables: ['thread_projection', 'sync_log'] },
  { version: 5, tables: ['file_deletion_outbox'] },
  { version: 6, tables: ['change_log'] },
  { version: 7, tables: ['thread_message_tombstones', 'thread_pinned_messages'] },
  { version: 8, tables: ['provider_sessions'] },
  { version: 9, tables: ['thread_messages'] },
  { version: 10, tables: ['thread_metadata'] },
  { version: 11, tables: ['orchestration_events'] },
  { version: 12, tables: ['command_receipts'] },
  { version: 13, tables: ['turn_executions'] },
  { version: 14, tables: ['agents_projection'] },
  { version: 15, tables: ['thread_activities'] },
  { version: 16, tables: ['thread_summaries'] },
  { version: 17, tables: ['thread_event_compactions'] },
  { version: 18, tables: ['thread_read_bookmarks', 'thread_read_baselines'] },
  { version: 19, tables: ['thread_file_touches'] },
  { version: 20, tables: ['thread_message_search_map', 'thread_message_search_state'] },
  { version: 21, tables: ['provider_history_import_jobs', 'provider_history_staging_items', 'provider_history_staging_turns'] },
  { version: 22, tables: ['mailbox_messages'] },
  { version: 23, tables: ['mailbox_deliveries'] },
  { version: 24, tables: ['mailbox_idempotency_keys'] },
  { version: 25, tables: ['mailbox_queue_state'] },
  { version: 26, tables: ['agent_waits'] },
  { version: 27, tables: ['agent_routines'] },
  { version: 28, tables: [] }, // rebuilds agent_waits through a temporary agent_waits_next table, renamed back
  { version: 29, tables: ['attachment_files'] },
  { version: 30, tables: ['agent_usage_activity', 'agent_usage_records', 'agent_usage_checkpoints', 'agent_skill_loads'] },
  { version: 31, tables: ['agent_memories', 'agent_memory_selections'] },
  { version: 32, tables: ['agent_routine_schedules'] },
  { version: 33, tables: ['agent_routine_runs'] },
  { version: 34, tables: ['browser_profiles', 'browser_proxies', 'browser_profile_links'] },
  { version: 35, tables: ['thread_title_search_map'] },
];

/** Full-text search virtual tables by the migration that creates them. */
export const FTS_VIRTUAL_TABLES: Record<number, string[]> = { 20: ['thread_message_search'], 31: ['agent_memory_search'], 35: ['thread_title_search'] };

/** Bookkeeping table written by the migration runner itself. */
export const BOOKKEEPING_TABLES = ['migrations'];
