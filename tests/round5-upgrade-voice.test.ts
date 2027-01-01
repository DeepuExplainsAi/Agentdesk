import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { Store } from '../server/db';
import { speakBrowserText, startBrowserDictation } from '../src/browser-voice';
it('upgrades a populated previous-schema database transactionally and reopens idempotently', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-migrate-'));
  let store: Store | undefined;
  try {
    const db = new DatabaseSync(join(dir, 'agentdesk.db'));
    db.exec(`CREATE TABLE migrations(version INTEGER PRIMARY KEY,applied_at INTEGER NOT NULL);
      INSERT INTO migrations VALUES(1,1);
      CREATE TABLE documents(collection TEXT NOT NULL,id TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(collection,id));
      CREATE TABLE messages(id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,created_at INTEGER NOT NULL,data TEXT NOT NULL);
      CREATE INDEX messages_conversation ON messages(conversation_id,created_at,id);
      CREATE TABLE deliveries(id TEXT PRIMARY KEY,agent_id TEXT NOT NULL,client_message_id TEXT NOT NULL UNIQUE,queue_order INTEGER NOT NULL,created_at INTEGER NOT NULL,status TEXT NOT NULL,data TEXT NOT NULL);
      CREATE INDEX deliveries_queue ON deliveries(agent_id,status,queue_order,created_at,id);`);
    db.prepare('INSERT INTO documents VALUES(?,?,?)').run(
      'agents',
      'legacy',
      JSON.stringify({ id: 'legacy', name: 'Preserved' }),
    );
    db.close();
    store = new Store(dir);
    expect(store.get('agents', 'legacy')).toEqual({ id: 'legacy', name: 'Preserved' });
    expect(
      store.db
        .prepare('SELECT version FROM migrations ORDER BY version')
        .all()
        .map((r) => r.version),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35]);
    expect(store.db.prepare('SELECT COUNT(*) AS n FROM auth_users').get()?.n).toBe(0);
    expect(() => store!.migrate(36, 'CREATE TABLE rolled_back(id TEXT); INVALID SQL')).toThrow();
    expect(
      store.db.prepare("SELECT name FROM sqlite_master WHERE name='rolled_back'").get(),
    ).toBeUndefined();
    store.close();
    store = new Store(dir);
    expect(store.get('agents', 'legacy')).toHaveProperty('name', 'Preserved');
    expect(store.db.prepare('SELECT COUNT(*) AS n FROM migrations').get()?.n).toBe(35);
  } finally {
    store?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
it('feature-detects browser speech, handles recognition text/errors and cancels synthesis', () => {
  const status = vi.fn(),
    text = vi.fn(),
    cancel = vi.fn(),
    speak = vi.fn();
  let recognition: any;
  class Recognition {
    start = vi.fn();
    abort = vi.fn();
    constructor() {
      recognition = this;
    }
  }
  class Utterance {
    constructor(public text: string) {}
  }
  try {
    vi.stubGlobal('window', {});
    startBrowserDictation(text, status)();
    speakBrowserText('hello', status)();
    expect(status.mock.calls.flat().join(' ')).toContain('unavailable');
    vi.stubGlobal('navigator', { language: 'en' });
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    vi.stubGlobal('window', {
      SpeechRecognition: Recognition,
      SpeechSynthesisUtterance: Utterance,
      speechSynthesis: { cancel, speak },
    });
    const stop = startBrowserDictation(text, status);
    recognition.onresult({ results: [[{ transcript: 'Fixture dictation' }]] });
    expect(text).toHaveBeenCalledWith('Fixture dictation');
    recognition.onerror({ error: 'not-allowed' });
    stop();
    expect(recognition.abort).toHaveBeenCalledOnce();
    const stopSpeech = speakBrowserText('Fixture read aloud', status);
    expect(speak.mock.calls[0][0].text).toBe('Fixture read aloud');
    speak.mock.calls[0][0].onerror();
    stopSpeech();
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(status.mock.calls.flat().join(' ')).toContain('online service');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('ignores late dictation callbacks after stopping or leaving the conversation', () => {
  const onText = vi.fn();
  let recognition: any;
  class Recognition {
    start() {}
    abort() {}
    constructor() {
      recognition = this;
    }
  }
  try {
    vi.stubGlobal('navigator', { language: 'en' });
    vi.stubGlobal('window', { SpeechRecognition: Recognition });
    const stop = startBrowserDictation(onText, vi.fn());
    stop();
    recognition.onresult({ results: [[{ transcript: 'Late text for the previous chat' }]] });
    expect(onText).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
