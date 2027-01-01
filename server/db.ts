import { applyDatabaseCaps } from './database-caps';
import { unbindAuditStore } from './audit';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkDatabaseIntegrityWithProgress } from './db-integrity';
import { StatementCache } from './statement-cache';
import { mapWriteFailure } from './busy-retry';
import { RecoverableHandle } from './lost-handle';
/** The persisted database is from a newer binary. This binary refuses it and does not change it. */
import { createHaltMarker } from './start-halt';

export const HIGHEST_SUPPORTED_MIGRATION = 35;

export interface MigrationFinalization {
  checkpointBusy: number;
  vacuumed: boolean;
  foreignKeyViolations: number;
  quickCheck: string;
}
export class NewerDatabaseError extends Error {
  constructor(
    readonly persisted: number,
    readonly supported: number,
  ) {
    super(
      `Database schema ${persisted} is newer than this app supports (${supported}); nothing was read or changed. Update the app to open this data.`,
    );
  }
}
export class Store {
  db: DatabaseSync;
  private depth = 0;
  /** Spec file 00, row 260: bounded prepared-statement cache for new call sites. */
  statements!: StatementCache<ReturnType<DatabaseSync['prepare']>>;
  /** Spec file 00, row 222: the integrity check runs on a worker before the store opens at boot. */
  static async open(
    dir: string,
    window: { show: () => void; close: () => void } = { show() {}, close() {} },
  ): Promise<Store> {
    const path = join(dir, 'agentdesk.db');
    if (existsSync(path)) {
      const outcome = await checkDatabaseIntegrityWithProgress(path, window);
      if (!outcome.ok) throw new Error('Database integrity check failed');
      return new Store(dir, { verified: true });
    }
    return new Store(dir);
  }
  constructor(
    readonly dir: string,
    options: { verified?: boolean } = {},
  ) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    chmodSync(dir, 0o700);
    this.db = new DatabaseSync(join(dir, 'agentdesk.db'));
    this.statements = new StatementCache(64, (sql) => this.db.prepare(sql));
    try {
      this.db.exec(
        'PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL; PRAGMA cache_size=-65536; PRAGMA wal_autocheckpoint=2000;',
      );
      // Spec file 00 row 144: trusted schema off and the 65,536-page maximum on this handle.
      applyDatabaseCaps(this.db);
      // Spec file 01, row 4: a database newer than this binary is refused before any migration or write.
      const hasMigrations = this.db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='migrations'")
        .get();
      if (hasMigrations) {
        const persisted = (
          this.db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM migrations').get() as {
            v: number;
          }
        ).v;
        if (persisted > HIGHEST_SUPPORTED_MIGRATION) {
          // AUD-03-073-B: schema-1 halt marker fields, plus the fields the newer-schema test reads.
          const halt = createHaltMarker({
            reason: 'newer-database',
            appVersion: process.env.npm_package_version ?? 'unknown',
            now: Date.now(),
          });
          writeFileSync(
            join(dir, 'newer-database-halt.json'),
            JSON.stringify({ ...halt, persisted, supported: HIGHEST_SUPPORTED_MIGRATION, at: Date.now() }),
            { mode: 0o600 },
          );
          throw new NewerDatabaseError(persisted, HIGHEST_SUPPORTED_MIGRATION);
        }
      }
      if (
        !options.verified &&
        (this.db.prepare('PRAGMA integrity_check').get() as any).integrity_check !== 'ok'
      )
        throw new Error('Database integrity check failed');
      this.db.exec(
        'CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)',
      );
      const versionBeforeOpen = (
        this.db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM migrations').get() as {
          v: number;
        }
      ).v;
      this.migrate(
        1,
        `CREATE TABLE documents (collection TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(collection,id));
   CREATE TABLE messages(id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,created_at INTEGER NOT NULL,data TEXT NOT NULL);
   CREATE INDEX messages_conversation ON messages(conversation_id,created_at,id);
   CREATE TABLE deliveries(id TEXT PRIMARY KEY,agent_id TEXT NOT NULL,client_message_id TEXT NOT NULL UNIQUE,queue_order INTEGER NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,data TEXT NOT NULL);
   CREATE INDEX deliveries_queue ON deliveries(agent_id,status,queue_order,created_at,id);`,
      );
      this.migrate(
        2,
        `
      CREATE TABLE auth_users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,data TEXT NOT NULL);
      CREATE TABLE auth_sessions(id TEXT PRIMARY KEY,expires_at INTEGER NOT NULL,data TEXT NOT NULL);
      CREATE TABLE audit_log(id TEXT PRIMARY KEY,created_at INTEGER NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,outcome TEXT NOT NULL);
      CREATE INDEX audit_log_time ON audit_log(created_at);
    `,
      );
      this.migrate(
        3,
        `
      ALTER TABLE audit_log ADD COLUMN surface TEXT NOT NULL DEFAULT '';
      ALTER TABLE audit_log ADD COLUMN agent TEXT NOT NULL DEFAULT '';
      ALTER TABLE audit_log ADD COLUMN decision TEXT NOT NULL DEFAULT '';
      ALTER TABLE audit_log ADD COLUMN args TEXT NOT NULL DEFAULT '{}';
      CREATE TRIGGER audit_log_no_update BEFORE UPDATE ON audit_log
        BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
      CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log
        BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
    `,
      );
      // AUD-03-015: thread projection (one row per thread) and its sync log. A thread delete purges its sync rows.
      this.migrate(
        4,
        `
      CREATE TABLE thread_projection(thread_id TEXT PRIMARY KEY,agent_id TEXT NOT NULL,title TEXT NOT NULL,active_turn_id TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,last_event_seq INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE sync_log(id INTEGER PRIMARY KEY AUTOINCREMENT,thread_id TEXT NOT NULL,seq INTEGER NOT NULL,payload TEXT NOT NULL DEFAULT '{}');
      CREATE INDEX sync_log_thread ON sync_log(thread_id,seq);
      CREATE TRIGGER thread_projection_purge_sync AFTER DELETE ON thread_projection
        BEGIN DELETE FROM sync_log WHERE thread_id=old.thread_id; END;
      INSERT INTO thread_projection(thread_id,agent_id,title,active_turn_id,created_at,updated_at,last_event_seq)
        SELECT id, COALESCE(json_extract(data,'$.agentId'),''), COALESCE(json_extract(data,'$.name'),''), NULL,
          COALESCE(json_extract(data,'$.createdAt'),0), COALESCE(json_extract(data,'$.createdAt'),0), 0
        FROM documents WHERE collection='threads';
    `,
      );
      // AUD-03-013: file deletion outbox, coalesced by unique file path, with attempt counts.
      this.migrate(
        5,
        `
      CREATE TABLE file_deletion_outbox(file_path TEXT PRIMARY KEY,queued_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,last_error TEXT NOT NULL DEFAULT '');
    `,
      );
      // AUD-03-012: incremental sync change log, written by triggers on the messages table (thread and channel messages).
      this.migrate(
        6,
        `
      CREATE TABLE change_log(seq INTEGER PRIMARY KEY AUTOINCREMENT,entity TEXT NOT NULL,entity_id TEXT NOT NULL,op TEXT NOT NULL,at INTEGER NOT NULL);
      CREATE TRIGGER message_change_insert AFTER INSERT ON messages
        BEGIN INSERT INTO change_log(entity,entity_id,op,at) VALUES('message',new.id,'insert',CAST(strftime('%s','now') AS INTEGER)*1000); END;
      CREATE TRIGGER message_change_update AFTER UPDATE ON messages
        BEGIN INSERT INTO change_log(entity,entity_id,op,at) VALUES('message',new.id,'update',CAST(strftime('%s','now') AS INTEGER)*1000); END;
      CREATE TRIGGER message_change_delete AFTER DELETE ON messages
        BEGIN INSERT INTO change_log(entity,entity_id,op,at) VALUES('message',old.id,'delete',CAST(strftime('%s','now') AS INTEGER)*1000); END;
    `,
      );
      // AUD-03-020 and AUD-03-021: deleted-message tombstones and pinned thread messages, keyed by thread (cascades with it).
      this.migrate(
        7,
        `
      CREATE TABLE thread_message_tombstones(thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,message_id TEXT NOT NULL CHECK(length(message_id)>0),deleted_at TEXT NOT NULL,PRIMARY KEY(thread_id,message_id));
      CREATE TABLE thread_pinned_messages(thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,message_id TEXT NOT NULL CHECK(length(message_id)>0),pinned_at TEXT NOT NULL,pinned_by_kind TEXT NOT NULL CHECK(pinned_by_kind IN ('person','agent')),pinned_by_id TEXT CHECK(pinned_by_id IS NULL OR length(pinned_by_id)>0),pinned_by_name TEXT,PRIMARY KEY(thread_id,message_id),CHECK(pinned_by_kind='person' OR (pinned_by_id IS NOT NULL AND pinned_by_name IS NULL)));
    `,
      );
      // AUD-03-018: provider CLI sessions. Unique (family, external session id); state is active, inactive or failed.
      this.migrate(
        8,
        `
      CREATE TABLE provider_sessions(id TEXT PRIMARY KEY CHECK(length(id)>0),thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,provider_family TEXT NOT NULL CHECK(provider_family IN ('claude','codex','opencode','gemini','acp')),external_session_id TEXT NOT NULL CHECK(length(external_session_id)>0),model_id TEXT NOT NULL,reasoning_effort TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('active','inactive','failed')),resume_pointer TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,last_event_sequence INTEGER NOT NULL DEFAULT 0,UNIQUE(provider_family,external_session_id));
      CREATE INDEX provider_sessions_thread ON provider_sessions(thread_id);
    `,
      );
      // AUD-03-019: thread messages keyed by (thread, message), ordered by ordinal, with validated JSON content.
      this.migrate(
        9,
        `
      CREATE TABLE thread_messages(thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,message_id TEXT NOT NULL CHECK(length(message_id)>0),turn_id TEXT,author_role TEXT NOT NULL CHECK(length(author_role)>0),delivery_status TEXT NOT NULL,item_type TEXT,created_at TEXT NOT NULL,ordinal_position INTEGER NOT NULL,content_json TEXT NOT NULL CHECK(json_valid(content_json)),last_event_sequence INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(thread_id,message_id));
      CREATE INDEX thread_messages_ordinal ON thread_messages(thread_id,ordinal_position);
      CREATE INDEX thread_messages_turn ON thread_messages(thread_id,turn_id);
      CREATE INDEX thread_messages_display ON thread_messages(thread_id,created_at,ordinal_position);
      CREATE INDEX thread_messages_visible ON thread_messages(thread_id,delivery_status,ordinal_position);
    `,
      );
      // AUD-03-016: agent thread metadata. One row per thread; unique legacy task id; agent bound one-to-one to a routine and to a workflow.
      this.migrate(
        10,
        `
      CREATE TABLE thread_metadata(thread_id TEXT PRIMARY KEY REFERENCES thread_projection(thread_id) ON DELETE CASCADE,agent_id TEXT NOT NULL CHECK(length(agent_id)>0),legacy_task_id TEXT CHECK(legacy_task_id IS NULL OR length(legacy_task_id)>0),origin TEXT NOT NULL CHECK(origin IN ('user','agent')),title TEXT NOT NULL,title_source TEXT NOT NULL CHECK(title_source IN ('automatic','agent','user')),outcome TEXT CHECK(outcome IS NULL OR outcome IN ('completed','failed','interrupted')),error_text TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,archived_at TEXT,routine_id TEXT,workflow_id TEXT,last_event_sequence INTEGER NOT NULL DEFAULT 0);
      CREATE UNIQUE INDEX thread_metadata_legacy ON thread_metadata(legacy_task_id) WHERE legacy_task_id IS NOT NULL;
      CREATE UNIQUE INDEX thread_metadata_agent_routine ON thread_metadata(agent_id,routine_id) WHERE routine_id IS NOT NULL;
      CREATE UNIQUE INDEX thread_metadata_agent_workflow ON thread_metadata(agent_id,workflow_id) WHERE workflow_id IS NOT NULL;
      CREATE INDEX thread_metadata_agent_created ON thread_metadata(agent_id,created_at DESC);
      CREATE INDEX thread_metadata_open_updated ON thread_metadata(agent_id,updated_at DESC) WHERE archived_at IS NULL;
    `,
      );
      // AUD-03-010: append-only orchestration event stream. Sequence, unique event id, command id, aggregate tuple, validated JSON payload.
      this.migrate(
        11,
        `
      CREATE TABLE orchestration_events(seq INTEGER PRIMARY KEY AUTOINCREMENT,event_id TEXT NOT NULL UNIQUE CHECK(length(event_id)>0),command_id TEXT NOT NULL CHECK(length(command_id)>0),aggregate_type TEXT NOT NULL CHECK(length(aggregate_type)>0),aggregate_id TEXT NOT NULL CHECK(length(aggregate_id)>0),event_type TEXT NOT NULL CHECK(length(event_type)>0),occurred_at TEXT NOT NULL,payload_json TEXT NOT NULL CHECK(json_valid(payload_json)));
      CREATE INDEX orchestration_events_aggregate ON orchestration_events(aggregate_type,aggregate_id,seq);
      CREATE INDEX orchestration_events_command ON orchestration_events(command_id);
      CREATE INDEX orchestration_events_thread_type ON orchestration_events(event_type,seq) WHERE aggregate_type='thread';
      CREATE TRIGGER orchestration_events_no_update BEFORE UPDATE ON orchestration_events BEGIN SELECT RAISE(ABORT,'orchestration events are append-only'); END;
      CREATE TRIGGER orchestration_events_no_delete BEFORE DELETE ON orchestration_events BEGIN SELECT RAISE(ABORT,'orchestration events are append-only'); END;
    `,
      );
      // AUD-03-011: command receipts keyed by command id, with event sequence bounds and a validated JSON result.
      this.migrate(
        12,
        `
      CREATE TABLE command_receipts(command_id TEXT PRIMARY KEY CHECK(length(command_id)>0),accepted_at TEXT NOT NULL,first_event_seq INTEGER,last_event_seq INTEGER,result_json TEXT NOT NULL CHECK(json_valid(result_json)),CHECK((first_event_seq IS NULL AND last_event_seq IS NULL) OR (first_event_seq IS NOT NULL AND last_event_seq IS NOT NULL AND first_event_seq <= last_event_seq)));
    `,
      );
      // AUD-03-017: turn executions. Thread cascades; provider session link is cleared when the session is deleted.
      this.migrate(
        13,
        `
      CREATE TABLE turn_executions(turn_id TEXT PRIMARY KEY CHECK(length(turn_id)>0),thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,provider_session_id TEXT REFERENCES provider_sessions(id) ON DELETE SET NULL,status TEXT NOT NULL CHECK(length(status)>0),started_at TEXT NOT NULL,completed_at TEXT,last_event_sequence INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX turn_executions_thread ON turn_executions(thread_id);
      CREATE INDEX turn_executions_session ON turn_executions(provider_session_id);
      CREATE INDEX turn_executions_active ON turn_executions(thread_id,started_at) WHERE completed_at IS NULL;
    `,
      );
      // AUD-03-014: agents projection in sort order; configuration JSON with at most 32 shared folders.
      this.migrate(
        14,
        `
      CREATE TABLE agents_projection(agent_id TEXT PRIMARY KEY CHECK(length(agent_id)>0),primary_thread_id TEXT,active_model_id TEXT NOT NULL,updated_at TEXT,sort_order INTEGER NOT NULL,config_json TEXT NOT NULL CHECK(json_valid(config_json)) CHECK(json_type(config_json,'$.sharedFolders') IS NULL OR (json_type(config_json,'$.sharedFolders')='array' AND json_array_length(config_json,'$.sharedFolders')<=32)),last_event_sequence INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX agents_projection_order ON agents_projection(sort_order,agent_id);
    `,
      );
      // AUD-03-022: thread activities with a cascading thread key, validated JSON payload, indexed by thread and sequence.
      this.migrate(
        15,
        `
      CREATE TABLE thread_activities(activity_id TEXT PRIMARY KEY CHECK(length(activity_id)>0),thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,turn_id TEXT,activity_type TEXT NOT NULL CHECK(length(activity_type)>0),payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),created_at TEXT NOT NULL,last_event_sequence INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX thread_activities_thread_seq ON thread_activities(thread_id,last_event_sequence);
    `,
      );
      // AUD-03-023: conversation summaries carried forward through context compaction; cascading thread key.
      this.migrate(
        16,
        `
      CREATE TABLE thread_summaries(summary_id TEXT PRIMARY KEY CHECK(length(summary_id)>0),thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,through_message_id TEXT,summary_text TEXT NOT NULL,estimated_tokens INTEGER NOT NULL CHECK(estimated_tokens >= 0),created_at TEXT NOT NULL,last_event_sequence INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX thread_summaries_thread ON thread_summaries(thread_id);
    `,
      );
      // AUD-03-024: the compacted-through sequence per thread; replay starts after it. Cascades with the thread.
      this.migrate(
        17,
        `
      CREATE TABLE thread_event_compactions(thread_id TEXT PRIMARY KEY REFERENCES thread_projection(thread_id) ON DELETE CASCADE,compacted_through_seq INTEGER NOT NULL CHECK(compacted_through_seq >= 0),compacted_at TEXT NOT NULL);
    `,
      );
      // AUD-03-025: per-member read bookmarks and the per-thread read baseline; both cascade with the thread.
      this.migrate(
        18,
        `
      CREATE TABLE thread_read_bookmarks(thread_id TEXT NOT NULL REFERENCES thread_projection(thread_id) ON DELETE CASCADE,member_id TEXT NOT NULL CHECK(length(member_id)>0),through_message_id TEXT,updated_at TEXT NOT NULL,PRIMARY KEY(thread_id,member_id));
      CREATE TABLE thread_read_baselines(thread_id TEXT PRIMARY KEY REFERENCES thread_projection(thread_id) ON DELETE CASCADE,through_message_id TEXT,initialized_at TEXT NOT NULL);
    `,
      );
      // AUD-03-026: files and folders each thread's agent has touched, as JSON lists; indexed by agent.
      this.migrate(
        19,
        `
      CREATE TABLE thread_file_touches(thread_id TEXT PRIMARY KEY CHECK(length(thread_id)>0),agent_id TEXT NOT NULL CHECK(length(agent_id)>0),touched_file_paths TEXT NOT NULL CHECK(json_valid(touched_file_paths)),touched_folders TEXT NOT NULL CHECK(json_valid(touched_folders)),updated_at TEXT NOT NULL);
      CREATE INDEX thread_file_touches_agent ON thread_file_touches(agent_id);
    `,
      );
      // AUD-03-027: contentless trigram search over thread message text, a rowid map, a backfill state singleton,
      // and three triggers on thread_messages that keep the index in step.
      this.migrate(
        20,
        `
      CREATE VIRTUAL TABLE thread_message_search USING fts5(body, content='', contentless_delete=1, tokenize='trigram');
      CREATE TABLE thread_message_search_map(search_row_id INTEGER PRIMARY KEY AUTOINCREMENT,thread_id TEXT NOT NULL,message_id TEXT NOT NULL,UNIQUE(thread_id,message_id));
      CREATE TABLE thread_message_search_state(id INTEGER PRIMARY KEY CHECK(id = 1),backfill_complete INTEGER NOT NULL CHECK(backfill_complete IN (0,1)),last_backfilled_rowid INTEGER NOT NULL CHECK(last_backfilled_rowid >= 0));
      INSERT INTO thread_message_search_state(id, backfill_complete, last_backfilled_rowid) VALUES (1, 0, 0);
      CREATE TRIGGER thread_messages_search_insert AFTER INSERT ON thread_messages BEGIN
        INSERT INTO thread_message_search_map(thread_id, message_id) VALUES (NEW.thread_id, NEW.message_id);
        INSERT INTO thread_message_search(rowid, body) SELECT search_row_id, COALESCE(json_extract(NEW.content_json, '$.text'), '') FROM thread_message_search_map WHERE thread_id = NEW.thread_id AND message_id = NEW.message_id;
      END;
      CREATE TRIGGER thread_messages_search_update AFTER UPDATE ON thread_messages BEGIN
        DELETE FROM thread_message_search WHERE rowid IN (SELECT search_row_id FROM thread_message_search_map WHERE thread_id = OLD.thread_id AND message_id = OLD.message_id);
        UPDATE thread_message_search_map SET thread_id = NEW.thread_id, message_id = NEW.message_id WHERE thread_id = OLD.thread_id AND message_id = OLD.message_id;
        INSERT INTO thread_message_search(rowid, body) SELECT search_row_id, COALESCE(json_extract(NEW.content_json, '$.text'), '') FROM thread_message_search_map WHERE thread_id = NEW.thread_id AND message_id = NEW.message_id;
      END;
      CREATE TRIGGER thread_messages_search_delete AFTER DELETE ON thread_messages BEGIN
        DELETE FROM thread_message_search WHERE rowid IN (SELECT search_row_id FROM thread_message_search_map WHERE thread_id = OLD.thread_id AND message_id = OLD.message_id);
        DELETE FROM thread_message_search_map WHERE thread_id = OLD.thread_id AND message_id = OLD.message_id;
      END;
    `,
      );
      // AUD-03-028: provider history import jobs and two staging tables, with partial pending indexes for resumable ingestion.
      this.migrate(
        21,
        `
      CREATE TABLE provider_history_import_jobs(session_id TEXT PRIMARY KEY CHECK(length(session_id)>0),provider TEXT NOT NULL,external_id TEXT NOT NULL,thread_id TEXT REFERENCES thread_projection(thread_id) ON DELETE CASCADE,sync_bookmark_json TEXT CHECK(sync_bookmark_json IS NULL OR json_valid(sync_bookmark_json)),import_state TEXT NOT NULL CHECK(import_state IN ('pending','active','complete','failed')),created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,UNIQUE(provider,external_id));
      CREATE INDEX provider_history_jobs_pending ON provider_history_import_jobs(import_state) WHERE import_state IN ('pending','active');
      CREATE TABLE provider_history_staging_items(session_id TEXT NOT NULL,turn_id TEXT NOT NULL,item_key TEXT NOT NULL,item_index INTEGER NOT NULL CHECK(item_index >= 0),item_json TEXT NOT NULL CHECK(json_valid(item_json)),imported INTEGER NOT NULL DEFAULT 0 CHECK(imported IN (0,1)),PRIMARY KEY(session_id,turn_id,item_key));
      CREATE INDEX provider_history_items_pending ON provider_history_staging_items(session_id,turn_id) WHERE imported = 0;
      CREATE TABLE provider_history_staging_turns(session_id TEXT NOT NULL,turn_id TEXT NOT NULL,turn_status TEXT NOT NULL,started_epoch INTEGER NOT NULL CHECK(started_epoch >= 0),complete INTEGER NOT NULL DEFAULT 0 CHECK(complete IN (0,1)),imported INTEGER NOT NULL DEFAULT 0 CHECK(imported IN (0,1)),PRIMARY KEY(session_id,turn_id));
      CREATE INDEX provider_history_turns_pending ON provider_history_staging_turns(session_id,turn_id) WHERE imported = 0;
    `,
      );
      // AUD-03-029: durable root for every queued agent prompt or inter-agent transfer.
      this.migrate(
        22,
        `
      CREATE TABLE mailbox_messages(message_id TEXT PRIMARY KEY CHECK(length(message_id)>0),sender_kind TEXT NOT NULL CHECK(length(sender_kind)>0),sender_agent_id TEXT,body_text TEXT NOT NULL,reply_to_message_id TEXT,created_at TEXT NOT NULL,payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),last_event_sequence INTEGER NOT NULL CHECK(last_event_sequence >= 0));
    `,
      );
      // AUD-03-030: one row per recipient delivery of a mailbox message, cascading from the message.
      this.migrate(
        23,
        `
      CREATE TABLE mailbox_deliveries(delivery_id TEXT PRIMARY KEY CHECK(length(delivery_id)>0),message_id TEXT NOT NULL REFERENCES mailbox_messages(message_id) ON DELETE CASCADE,recipient_agent_id TEXT NOT NULL CHECK(length(recipient_agent_id)>0),delivery_status TEXT NOT NULL,turn_id TEXT,error_text TEXT,created_at TEXT NOT NULL,metadata_json TEXT NOT NULL CHECK(json_valid(metadata_json)),last_event_sequence INTEGER NOT NULL CHECK(last_event_sequence >= 0));
      CREATE INDEX mailbox_deliveries_message ON mailbox_deliveries(message_id);
      CREATE INDEX mailbox_deliveries_recipient ON mailbox_deliveries(recipient_agent_id, delivery_status);
    `,
      );
      // AUD-03-031: one row per submitted idempotency key, so retried submissions do not queue duplicate runs.
      this.migrate(
        24,
        `
      CREATE TABLE mailbox_idempotency_keys(idempotency_key TEXT PRIMARY KEY CHECK(length(idempotency_key)>0),message_id TEXT NOT NULL);
    `,
      );
      // AUD-03-032: queue pauses, failed-request tracking and restarted-turn markers, one row per agent plus the global row.
      this.migrate(
        25,
        `
      CREATE TABLE mailbox_queue_state(agent_id TEXT PRIMARY KEY CHECK(length(agent_id)>0),paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1)),metadata_json TEXT NOT NULL CHECK(json_valid(metadata_json)),last_event_sequence INTEGER NOT NULL CHECK(last_event_sequence >= 0));
    `,
      );
      // AUD-03-033: agents waiting on a request; sparse index on routine id for routine-owned waits.
      this.migrate(
        26,
        `
      CREATE TABLE agent_waits(wait_id TEXT PRIMARY KEY CHECK(length(wait_id)>0),agent_id TEXT NOT NULL,request_delivery_id TEXT NOT NULL,request_text TEXT NOT NULL,wakeup_note TEXT NOT NULL,routine_id TEXT,created_at TEXT NOT NULL,woken_at TEXT,wake_delivery_id TEXT);
      CREATE INDEX agent_waits_agent ON agent_waits(agent_id);
      CREATE INDEX agent_waits_routine ON agent_waits(routine_id) WHERE routine_id IS NOT NULL;
    `,
      );
      // AUD-03-044: agent routines, owned by an agent (cascade from the agents projection). Channel routines are not built.
      this.migrate(
        27,
        `
      CREATE TABLE agent_routines(routine_id TEXT PRIMARY KEY CHECK(length(routine_id)>0),owner_agent_id TEXT NOT NULL REFERENCES agents_projection(agent_id) ON DELETE CASCADE,routine_name TEXT NOT NULL,instruction_text TEXT NOT NULL,active INTEGER NOT NULL CHECK(active IN (0,1)),timezone TEXT NOT NULL,rate_limit_policy TEXT NOT NULL DEFAULT 'wait' CHECK(rate_limit_policy IN ('wait','skip')),missed_run_policy TEXT NOT NULL DEFAULT 'skip' CHECK(missed_run_policy IN ('skip','run_once')),execution_place TEXT NOT NULL DEFAULT 'chat' CHECK(execution_place IN ('chat','dedicated_thread')),pre_run_check_script TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,last_event_sequence INTEGER NOT NULL CHECK(last_event_sequence >= 0));
      CREATE INDEX agent_routines_owner ON agent_routines(owner_agent_id);
    `,
      );
      // AUD-03-033: the wait's routine id becomes a foreign key to agent_routines (set null on delete).
      // SQLite cannot add a foreign key in place, so the table is rebuilt; a routine id with no routine is cleared.
      this.migrate(
        28,
        `
      CREATE TABLE agent_waits_next(wait_id TEXT PRIMARY KEY CHECK(length(wait_id)>0),agent_id TEXT NOT NULL,request_delivery_id TEXT NOT NULL,request_text TEXT NOT NULL,wakeup_note TEXT NOT NULL,routine_id TEXT REFERENCES agent_routines(routine_id) ON DELETE SET NULL,created_at TEXT NOT NULL,woken_at TEXT,wake_delivery_id TEXT);
      INSERT INTO agent_waits_next SELECT wait_id,agent_id,request_delivery_id,request_text,wakeup_note,CASE WHEN routine_id IN (SELECT routine_id FROM agent_routines) THEN routine_id ELSE NULL END,created_at,woken_at,wake_delivery_id FROM agent_waits;
      DROP INDEX agent_waits_agent;
      DROP INDEX agent_waits_routine;
      DROP TABLE agent_waits;
      ALTER TABLE agent_waits_next RENAME TO agent_waits;
      CREATE INDEX agent_waits_agent ON agent_waits(agent_id);
      CREATE INDEX agent_waits_routine ON agent_waits(routine_id) WHERE routine_id IS NOT NULL;
    `,
      );
      // AUD-03-035: attachment registry with the SHA-256 checksum and draft TTL in validated metadata JSON.
      this.migrate(
        29,
        `
      CREATE TABLE attachment_files(attachment_id TEXT PRIMARY KEY CHECK(length(attachment_id)>0),owner_kind TEXT NOT NULL CHECK(length(owner_kind)>0),owner_id TEXT NOT NULL,original_filename TEXT NOT NULL,storage_path TEXT NOT NULL,metadata_json TEXT NOT NULL CHECK(json_valid(metadata_json) AND typeof(json_extract(metadata_json,'$.sha256')) = 'text' AND length(json_extract(metadata_json,'$.sha256')) = 64),created_at TEXT NOT NULL,last_event_sequence INTEGER NOT NULL CHECK(last_event_sequence >= 0));
      CREATE INDEX attachment_files_owner ON attachment_files(owner_kind, owner_id);
      CREATE INDEX attachment_files_owner_attachment ON attachment_files(owner_kind, attachment_id);
    `,
      );
      // AUD-03-036: agent usage metering, four tables with composite keys per agent and date-range indexes.
      this.migrate(
        30,
        `
      CREATE TABLE agent_usage_activity(agent_id TEXT NOT NULL,activity_id TEXT NOT NULL CHECK(length(activity_id)>0),session_id TEXT NOT NULL,turn_id TEXT,provider TEXT NOT NULL,model TEXT NOT NULL,activity_kind TEXT NOT NULL CHECK(activity_kind IN ('turn','user','assistant')),occurred_at TEXT NOT NULL,PRIMARY KEY(agent_id,activity_id));
      CREATE INDEX agent_usage_activity_agent_time ON agent_usage_activity(agent_id, occurred_at);
      CREATE INDEX agent_usage_activity_time ON agent_usage_activity(occurred_at);
      CREATE TABLE agent_usage_records(agent_id TEXT NOT NULL,record_id TEXT NOT NULL CHECK(length(record_id)>0),token_breakdown_json TEXT NOT NULL CHECK(json_valid(token_breakdown_json)),estimated_cost_usd REAL NOT NULL,rate_basis TEXT NOT NULL,occurred_at TEXT NOT NULL,recorded_at TEXT NOT NULL,PRIMARY KEY(agent_id,record_id));
      CREATE INDEX agent_usage_records_agent_time ON agent_usage_records(agent_id, occurred_at);
      CREATE INDEX agent_usage_records_time ON agent_usage_records(occurred_at);
      CREATE TABLE agent_usage_checkpoints(agent_id TEXT NOT NULL,counter_id TEXT NOT NULL CHECK(length(counter_id)>0),cumulative_tokens_json TEXT NOT NULL CHECK(json_valid(cumulative_tokens_json)),PRIMARY KEY(agent_id,counter_id));
      CREATE TABLE agent_skill_loads(agent_id TEXT NOT NULL,load_id TEXT NOT NULL CHECK(length(load_id)>0),skill_name TEXT NOT NULL CHECK(length(skill_name) BETWEEN 1 AND 128),token_count INTEGER NOT NULL CHECK(token_count >= 0),estimated_cost_usd REAL NOT NULL CHECK(estimated_cost_usd >= 0),occurred_at TEXT NOT NULL,PRIMARY KEY(agent_id,load_id));
      CREATE INDEX agent_skill_loads_agent_time ON agent_skill_loads(agent_id, occurred_at);
      CREATE INDEX agent_skill_loads_time ON agent_skill_loads(occurred_at);
    `,
      );
      // AUD-03-037: agent memories with unique normalized text per agent, selection tiers, and an FTS5 index kept by triggers.
      this.migrate(
        31,
        `
      CREATE TABLE agent_memories(memory_id TEXT PRIMARY KEY CHECK(length(memory_id)>0),agent_id TEXT NOT NULL,text TEXT NOT NULL CHECK(length(text)>0),normalized_text TEXT NOT NULL,origin TEXT NOT NULL CHECK(origin IN ('automatic','manual')),source_turn_id TEXT,associated_domain TEXT CHECK(associated_domain IS NULL OR length(associated_domain) BETWEEN 1 AND 253),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,sequence INTEGER NOT NULL CHECK(sequence >= 0),UNIQUE(agent_id,normalized_text));
      CREATE INDEX agent_memories_agent ON agent_memories(agent_id);
      CREATE INDEX agent_memories_domain ON agent_memories(associated_domain);
      CREATE TABLE agent_memory_selections(memory_id TEXT PRIMARY KEY REFERENCES agent_memories(memory_id) ON DELETE CASCADE,inclusion_tier TEXT NOT NULL DEFAULT 'searchable' CHECK(inclusion_tier IN ('essential','searchable')),user_controlled INTEGER NOT NULL DEFAULT 0 CHECK(user_controlled IN (0,1)),revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0));
      CREATE VIRTUAL TABLE agent_memory_search USING fts5(text, content='agent_memories', content_rowid='rowid', tokenize='unicode61');
      CREATE TRIGGER agent_memories_search_insert AFTER INSERT ON agent_memories BEGIN
        INSERT INTO agent_memory_search(rowid, text) VALUES (NEW.rowid, NEW.text);
      END;
      CREATE TRIGGER agent_memories_search_delete AFTER DELETE ON agent_memories BEGIN
        INSERT INTO agent_memory_search(agent_memory_search, rowid, text) VALUES ('delete', OLD.rowid, OLD.text);
      END;
      CREATE TRIGGER agent_memories_search_update AFTER UPDATE OF text ON agent_memories BEGIN
        INSERT INTO agent_memory_search(agent_memory_search, rowid, text) VALUES ('delete', OLD.rowid, OLD.text);
        INSERT INTO agent_memory_search(rowid, text) VALUES (NEW.rowid, NEW.text);
      END;
    `,
      );
      // AUD-03-045: one schedule per agent routine, with validated schedule JSON and a sorted next-run index for the routine timer.
      this.migrate(
        32,
        `
      CREATE TABLE agent_routine_schedules(trigger_id TEXT PRIMARY KEY CHECK(length(trigger_id)>0),routine_id TEXT NOT NULL UNIQUE REFERENCES agent_routines(routine_id) ON DELETE CASCADE,schedule_json TEXT NOT NULL CHECK(json_valid(schedule_json) AND typeof(json_extract(schedule_json,'$.frequency')) = 'text'),next_run_at TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,last_event_sequence INTEGER NOT NULL CHECK(last_event_sequence >= 0));
      CREATE INDEX agent_routine_schedules_next ON agent_routine_schedules(next_run_at);
    `,
      );
      // AUD-03-047: agent routine run history; unique per trigger and scheduled time, unique correlation id, open-status index.
      this.migrate(
        33,
        `
      CREATE TABLE agent_routine_runs(run_id TEXT PRIMARY KEY CHECK(length(run_id)>0),routine_id TEXT NOT NULL REFERENCES agent_routines(routine_id) ON DELETE CASCADE,owner_id TEXT NOT NULL,trigger_id TEXT NOT NULL,run_kind TEXT NOT NULL CHECK(run_kind IN ('scheduled','manual')),scheduled_at TEXT NOT NULL,routine_name TEXT NOT NULL,instruction_snapshot TEXT NOT NULL,correlation_id TEXT UNIQUE,run_source TEXT CHECK(run_source IS NULL OR run_source IN ('test','script','webhook')),status TEXT NOT NULL CHECK(status IN ('queued','running','needs_attention','succeeded','failed','interrupted','cancelled')),error_text TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,UNIQUE(trigger_id,scheduled_at));
      CREATE INDEX agent_routine_runs_routine_time ON agent_routine_runs(routine_id, scheduled_at);
      CREATE INDEX agent_routine_runs_open ON agent_routine_runs(status) WHERE status IN ('queued','running','needs_attention');
    `,
      );
      // AUD-03-067: browser profiles, proxies and profile links. Ids are 32 lowercase hex characters. Address proxies and
      // computer relays never share fields; a password needs a username; a computer relay's member id is unique.
      this.migrate(
        34,
        `
      CREATE TABLE browser_profiles(profile_id TEXT PRIMARY KEY CHECK(length(profile_id)=32 AND profile_id NOT GLOB '*[^0-9a-f]*'),display_name TEXT NOT NULL CHECK(length(display_name)>0),accent_hue INTEGER NOT NULL CHECK(accent_hue IN (0,30,55,100,150,185,215,245,280,320)),created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
      CREATE TABLE browser_proxies(proxy_id TEXT PRIMARY KEY CHECK(length(proxy_id)=32 AND proxy_id NOT GLOB '*[^0-9a-f]*'),kind TEXT NOT NULL CHECK(kind IN ('address','computer')),scheme TEXT CHECK(scheme IS NULL OR scheme IN ('socks5','http','https')),host TEXT CHECK(host IS NULL OR length(host) BETWEEN 1 AND 255),port INTEGER CHECK(port IS NULL OR port BETWEEN 1 AND 65535),username TEXT,password_blob BLOB,member_id TEXT CHECK(member_id IS NULL OR length(member_id)>0),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,
        CHECK((kind='address' AND scheme IS NOT NULL AND host IS NOT NULL AND port IS NOT NULL AND member_id IS NULL) OR (kind='computer' AND scheme IS NULL AND host IS NULL AND port IS NULL AND member_id IS NOT NULL)),
        CHECK(password_blob IS NULL OR username IS NOT NULL));
      CREATE UNIQUE INDEX browser_proxies_member ON browser_proxies(member_id) WHERE kind='computer';
      CREATE TABLE browser_profile_links(profile_id TEXT PRIMARY KEY REFERENCES browser_profiles(profile_id) ON DELETE CASCADE,proxy_id TEXT NOT NULL REFERENCES browser_proxies(proxy_id) ON DELETE CASCADE);
    `,
      );
      // AUD-00-224 slice B: trigram title index over thread_projection for Global Search. Kept by triggers on insert,
      // rename and delete; the existing rows are backfilled here.
      this.migrate(
        35,
        `
      CREATE VIRTUAL TABLE thread_title_search USING fts5(title, content='', contentless_delete=1, tokenize='trigram');
      CREATE TABLE thread_title_search_map(search_row_id INTEGER PRIMARY KEY AUTOINCREMENT,thread_id TEXT NOT NULL UNIQUE);
      CREATE TRIGGER thread_projection_title_insert AFTER INSERT ON thread_projection
        BEGIN
          INSERT INTO thread_title_search_map(thread_id) VALUES (NEW.thread_id);
          INSERT INTO thread_title_search(rowid, title) SELECT search_row_id, NEW.title FROM thread_title_search_map WHERE thread_id = NEW.thread_id;
        END;
      CREATE TRIGGER thread_projection_title_update AFTER UPDATE OF title ON thread_projection
        BEGIN
          DELETE FROM thread_title_search WHERE rowid IN (SELECT search_row_id FROM thread_title_search_map WHERE thread_id = OLD.thread_id);
          INSERT INTO thread_title_search(rowid, title) SELECT search_row_id, NEW.title FROM thread_title_search_map WHERE thread_id = NEW.thread_id;
        END;
      CREATE TRIGGER thread_projection_title_delete AFTER DELETE ON thread_projection
        BEGIN
          DELETE FROM thread_title_search WHERE rowid IN (SELECT search_row_id FROM thread_title_search_map WHERE thread_id = OLD.thread_id);
          DELETE FROM thread_title_search_map WHERE thread_id = OLD.thread_id;
        END;
      INSERT INTO thread_title_search_map(thread_id) SELECT thread_id FROM thread_projection;
      INSERT INTO thread_title_search(rowid, title) SELECT m.search_row_id, p.title FROM thread_title_search_map m JOIN thread_projection p ON p.thread_id = m.thread_id;
    `,
      );
      const versionAfterOpen = (
        this.db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM migrations').get() as {
          v: number;
        }
      ).v;
      if (versionAfterOpen > versionBeforeOpen) this.finalizeAfterMigration();
    } catch (error) {
      try {
        this.db.close();
      } catch {
        /* Keep the original initialization failure. */
      }
      throw error;
    }
  }
  /** AUD-03-003: post-migration finalization: truncating checkpoint, full vacuum, foreign-key check and a 20-row quick check. */
  finalizeAfterMigration(): MigrationFinalization {
    const checkpoint = this.db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get() as { busy: number };
    this.db.exec('VACUUM');
    const foreignKeyViolations = this.db.prepare('PRAGMA foreign_key_check').all().length;
    const quick = (
      this.db.prepare('PRAGMA quick_check(20)').all() as Array<{ quick_check: string }>
    ).map((r) => r.quick_check);
    return {
      checkpointBusy: checkpoint.busy,
      vacuumed: true,
      foreignKeyViolations,
      quickCheck: quick.length === 1 && quick[0] === 'ok' ? 'ok' : quick.join('; '),
    };
  }
  /** AUD-03-001: automatic checkpoint at 2,000 frames; 8,000 while the background checkpointer worker runs. */
  useWorkerCheckpoints(active: boolean): void {
    this.db.exec(`PRAGMA wal_autocheckpoint=${active ? 8000 : 2000}`);
  }

  migrate(version: number, sql: string) {
    if (!Number.isSafeInteger(version) || version < 1)
      throw new Error('Migration version must be a positive integer');
    this.transaction(() => {
      if (this.db.prepare('SELECT version FROM migrations WHERE version=?').get(version)) return;
      const state = this.db
        .prepare('SELECT COALESCE(MAX(version),0) AS latest, COUNT(*) AS count FROM migrations')
        .get() as { latest: number; count: number };
      if (state.latest !== state.count || version !== state.latest + 1)
        throw new Error('Migration sequence is invalid; existing data was not modified');
      this.db.exec(sql);
      // Spec file 03, row 36 (AUD-03-009-A): the applied timestamp is stored as ISO 8601 text.
      this.db.prepare('INSERT INTO migrations VALUES(?,?)').run(version, new Date().toISOString());
    });
  }
  private commitListeners: (() => void)[] = [];

  /** Called once after each top-level transaction commits. Nested savepoints and rollbacks do not call it. */
  onCommit(listener: () => void): () => void {
    this.commitListeners.push(listener);
    return () => {
      this.commitListeners = this.commitListeners.filter((l) => l !== listener);
    };
  }

  transaction<T>(fn: () => T): T {
    const nested = this.depth > 0;
    const point = `tx_${this.depth}`;
    try {
      this.db.exec(nested ? `SAVEPOINT ${point}` : 'BEGIN IMMEDIATE');
    } catch (e) {
      throw nested ? e : mapWriteFailure(e);
    }
    this.depth++;
    try {
      const out = fn();
      this.db.exec(nested ? `RELEASE SAVEPOINT ${point}` : 'COMMIT');
      if (!nested) for (const listener of this.commitListeners) listener();
      return out;
    } catch (e) {
      this.db.exec(nested ? `ROLLBACK TO SAVEPOINT ${point}` : 'ROLLBACK');
      if (nested) this.db.exec(`RELEASE SAVEPOINT ${point}`);
      throw nested ? e : mapWriteFailure(e);
    } finally {
      this.depth--;
    }
  }
  // AUD-04-025-C: reads outside a transaction use a read connection that reopens after a lost handle.
  // Inside a transaction they stay on the write connection, so they see that transaction's rows.
  private readHandle?: RecoverableHandle;
  read<T>(run: (db: DatabaseSync) => T): T {
    if (this.depth > 0) return run(this.db);
    this.readHandle ??= new RecoverableHandle(() => {
      const db = new DatabaseSync(join(this.dir, 'agentdesk.db'));
      db.exec('PRAGMA busy_timeout=5000');
      return db;
    });
    return this.readHandle.read(run);
  }
  all<T>(collection: string): T[] {
    return this.read((db) =>
      db
        .prepare('SELECT data FROM documents WHERE collection=? ORDER BY rowid')
        .all(collection)
        .map((r) => JSON.parse(r.data as string)),
    );
  }
  get<T>(collection: string, id: string): T | undefined {
    const r = this.read((db) =>
      db.prepare('SELECT data FROM documents WHERE collection=? AND id=?').get(collection, id),
    );
    return r ? JSON.parse(r.data as string) : undefined;
  }
  put<T extends { id: string }>(collection: string, value: T): T {
    this.db
      .prepare(
        'INSERT INTO documents VALUES(?,?,?) ON CONFLICT(collection,id) DO UPDATE SET data=excluded.data',
      )
      .run(collection, value.id, JSON.stringify(value));
    if (collection === 'threads') this.projectThread(value as any);
    return value;
  }
  // AUD-03-015: keep thread_projection and sync_log in step with the threads collection.
  private projectThread(t: { id: string; agentId?: string; name?: string; createdAt?: number }) {
    const now = Date.now();
    const current = this.db
      .prepare('SELECT last_event_seq FROM thread_projection WHERE thread_id=?')
      .get(t.id) as { last_event_seq: number } | undefined;
    const seq = (current?.last_event_seq ?? 0) + 1;
    this.db
      .prepare(
        `INSERT INTO thread_projection(thread_id,agent_id,title,active_turn_id,created_at,updated_at,last_event_seq)
         VALUES(?,?,?,NULL,?,?,?)
         ON CONFLICT(thread_id) DO UPDATE SET agent_id=excluded.agent_id,title=excluded.title,
           updated_at=excluded.updated_at,last_event_seq=excluded.last_event_seq`,
      )
      .run(t.id, t.agentId ?? '', t.name ?? '', t.createdAt ?? now, now, seq);
    this.db
      .prepare('INSERT INTO sync_log(thread_id,seq,payload) VALUES(?,?,?)')
      .run(t.id, seq, JSON.stringify(t));
  }
  remove(collection: string, id: string) {
    this.db.prepare('DELETE FROM documents WHERE collection=? AND id=?').run(collection, id);
    if (collection === 'threads')
      this.db.prepare('DELETE FROM thread_projection WHERE thread_id=?').run(id);
  }
  /** Queues a file for deletion. A path already queued keeps its row and its attempt count. */
  enqueueFileDeletion(filePath: string, now: number): void {
    this.db
      .prepare(
        "INSERT INTO file_deletion_outbox(file_path,queued_at,attempts,last_error) VALUES(?,?,0,'') ON CONFLICT(file_path) DO NOTHING",
      )
      .run(filePath, now);
  }
  fileDeletions(): { filePath: string; queuedAt: number; attempts: number; lastError: string }[] {
    return this.db
      .prepare(
        'SELECT file_path AS filePath, queued_at AS queuedAt, attempts, last_error AS lastError FROM file_deletion_outbox ORDER BY queued_at, file_path',
      )
      .all() as any[];
  }
  recordFileDeletionAttempt(filePath: string, error: string): void {
    this.db
      .prepare(
        'UPDATE file_deletion_outbox SET attempts=attempts+1, last_error=? WHERE file_path=?',
      )
      .run(error, filePath);
  }
  completeFileDeletion(filePath: string): void {
    this.db.prepare('DELETE FROM file_deletion_outbox WHERE file_path=?').run(filePath);
  }
  close() {
    unbindAuditStore(this.db);
    this.readHandle?.close();
    this.db.close();
  }
}
