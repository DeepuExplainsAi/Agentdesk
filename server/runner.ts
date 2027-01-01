import { ProviderPool, type PoolHealth } from './provider-pool';
import { LaunchBreaker, LaunchGate } from './launch-gate';
/** AUD-01-098: one host-wide cold-launch gate; each provider key gets its own crash breaker. */
const coldLaunchGate = new LaunchGate();
import { providerTiming } from './provider-timing';
import {
  backgroundCompactionFailures,
  backgroundCompactionFromPreferences,
  estimateHistoryFill,
  runBackgroundCompactionPass,
} from './background-compaction';
import { recordSessionEvent } from './session-state';
import { noteTurnToolCalls } from './compaction';
import { turnHistory } from './turn-history';
import { ProviderQueue } from './provider-queue';
import { contextPolicy } from './provider-preferences';
import { beginWorkStep } from './work-steps';
import {
  RuntimeReleaseManager,
  verifyInstalledRuntime,
  verifyRuntime,
  type RuntimePin,
} from './runtime-release';
import { adapters, adapterArgs, adapterPrompt, parseAdapterEvent } from '../shared/adapters';
import { safePath } from './safe-path';
import {
  compactTurn,
  reservePeerContext,
  prepareTurnHistory,
  historyRevision,
  finalizeTurnHistory,
} from './compaction';
import { memoryContext, modelContent } from './model-context';
import { StringDecoder } from 'node:string_decoder';
import { execFileSync, spawn } from 'node:child_process';
import { currentActor } from './request-context';
import { recordAudit } from './audit';
import { isAbsolute, join, resolve, sep } from 'node:path';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  chmodSync,
  rmSync,
  statSync,
} from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { type Core, uid } from './core';
import type { Runtime } from './runtime';
import type { Agent, Delivery, Provider } from '../shared/types';
import type { Secrets } from './secrets';
import { childEnvironment } from './child-environment';
import { createChildLauncher } from './child-launcher';
import { startUtilityChild } from './utility-launcher';
import { runInChild } from './child-run';
import { registerSecretValue, redactSecrets } from './secret-redaction';
import { assertSpawnAllowed, trackProcess } from './safe-mode';
import { PublicError, SessionUnavailableError, ToollessUnsupportedError } from './public-error';
export type Definition = {
  adapterId?: string;
  /** Working directory for the command; absolute, an existing folder (checked on save). */
  cwd?: string;
  modelArgs?: string[];
  liveSteer?: boolean;
  /** One long-lived process serves many turns (server/provider-pool.ts). */
  persistent?: boolean;
  id: string;
  name: string;
  command: string;
  args: string[];
  models: string[];
  enabled: boolean;
  versionArgs: string[];
  modelsArgs: string[];
  signInArgs?: string[];
};
const eventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string().max(64000) }),
  z.object({ type: z.literal('session'), id: z.string().min(1).max(200) }),
  z.object({
    type: z.literal('plan'),
    steps: z
      .array(
        z.object({
          id: z.string().max(80),
          text: z.string().max(1000),
          status: z.enum(['pending', 'running', 'done', 'error']),
        }),
      )
      .max(30),
  }),
  z.object({
    type: z.literal('tool'),
    name: z.string().max(120),
    callId: z.string().min(1).max(200).optional(),
    status: z.enum(['requested', 'running', 'done', 'error']),
    text: z.string().max(4000).default(''),
  }),
  z.object({ type: z.literal('steer-ack'), id: z.string().max(80), accepted: z.boolean() }),
  z.object({ type: z.literal('error') }),
  z.object({ type: z.literal('finish') }),
]);
/** A process as observed in the OS table. `start` identifies the process across pid reuse. */
export type ProcessRow = { pid: number; pgid: number; state: string; start: string; name: string };
/**
 * A worker that may still run after its direct child exited, recorded as a named limitation.
 * `ownership-unproven`: live group members exist but no member proves they belong to this turn.
 * `ownership-unknown`: the pipe stayed open but the process group could not be enumerated.
 * `signal-unconfirmed`: the group signal was sent but members were still present.
 */
export type LeftoverRecord = {
  reason:
    'ownership-unproven' | 'ownership-unknown' | 'signal-unconfirmed' | 'pipe-open-after-stop';
  processes: ProcessRow[];
};
export const GROUP_LIMITATION =
  'Runner stopped; a leftover process could not be proven stopped and is recorded in the audit log.';
let processTable: () => ProcessRow[] | undefined = readProcessTable;
/** Test seam: replaces process enumeration to exercise platforms without ownership proof. */
export function setProcessTableForTests(read?: () => ProcessRow[] | undefined) {
  processTable = read ?? readProcessTable;
}
function readProcessTable(): ProcessRow[] | undefined {
  if (process.platform === 'win32') return undefined;
  try {
    if (existsSync('/proc/self/stat')) {
      const rows: ProcessRow[] = [];
      for (const entry of readdirSync('/proc')) {
        if (!/^\d+$/.test(entry)) continue;
        try {
          const stat = readFileSync(`/proc/${entry}/stat`, 'utf8');
          const close = stat.lastIndexOf(')');
          // Fields after the command name: state, ppid, pgrp, ..., starttime (field 22).
          const fields = stat.slice(close + 2).split(' ');
          rows.push({
            pid: Number(entry),
            pgid: Number(fields[2]),
            state: fields[0],
            start: fields[19],
            name: stat.slice(stat.indexOf('(') + 1, close),
          });
        } catch {
          // The process exited while the table was read.
        }
      }
      return rows;
    }
    const out = execFileSync('ps', ['-axo', 'pid=,pgid=,stat=,lstart='], {
      encoding: 'utf8',
      timeout: 2000,
    });
    return out.split('\n').flatMap((line) => {
      const f = line.trim().split(/\s+/);
      return f.length < 8
        ? []
        : [
            {
              pid: Number(f[0]),
              pgid: Number(f[1]),
              state: f[2],
              start: f.slice(3).join(' '),
              name: '',
            },
          ];
    });
  } catch {
    return undefined;
  }
}
/** Live members of a process group. Zombies have exited and no longer run. */
function groupMembers(
  rows: ProcessRow[] | undefined,
  pgid: number | undefined,
): ProcessRow[] | undefined {
  // An unreadable table is not an empty group: it is a failed proof, reported as undefined.
  if (!rows || !pgid) return undefined;
  // ps may print flags after the state letter (e.g. 'Z+'), so only the first letter decides.
  return rows.filter((r) => r.pgid === pgid && !r.state.startsWith('Z'));
}
/**
 * Parses `ps -axwwE` output (environment printed after each command). Matches the marker only as
 * a whole token, and never reports a zombie: it has exited.
 */
export function parseMarkedProcesses(psText: string, mark: string): ProcessRow[] {
  const token = `AGENTDESK_TURN_ID=${mark}`;
  return psText.split('\n').flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line);
    if (!match) return [];
    const [, pid, pgid, state, command] = match;
    const words = command.split(/\s+/);
    if (state.startsWith('Z') || !words.includes(token)) return [];
    return [{ pid: Number(pid), pgid: Number(pgid), state, start: '', name: words[0] ?? '' }];
  });
}
function linuxMarked(mark: string): ProcessRow[] | undefined {
  const needle = `\0AGENTDESK_TURN_ID=${mark}\0`;
  let entries: string[];
  try {
    entries = readdirSync('/proc');
  } catch {
    return undefined;
  }
  const rows: ProcessRow[] = [];
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      if (!`\0${readFileSync(`/proc/${entry}/environ`, 'utf8')}`.includes(needle)) continue;
      const stat = readFileSync(`/proc/${entry}/stat`, 'utf8');
      const close = stat.lastIndexOf(')');
      const fields = stat.slice(close + 2).split(' ');
      if (fields[0].startsWith('Z')) continue;
      rows.push({
        pid: Number(entry),
        pgid: Number(fields[2]),
        state: fields[0],
        start: fields[19],
        name: stat.slice(stat.indexOf('(') + 1, close),
      });
    } catch {
      // The process exited while it was read.
    }
  }
  return rows;
}
/**
 * Live processes that carry this turn's environment marker. The marker is inherited through fork,
 * exec, setsid and reparenting, so it finds a process that has left the turn's group.
 * Linux reads /proc; macOS reads `ps -E` for the caller's own processes. Windows and other
 * platforms have no environment scan here: undefined is a failed ownership proof, never success.
 */
export function turnMarkedProcesses(mark: string): ProcessRow[] | undefined {
  if (process.platform === 'win32') return undefined;
  if (existsSync('/proc/self/environ')) return linuxMarked(mark);
  if (process.platform === 'darwin') {
    try {
      const out = execFileSync('ps', ['-axwwE', '-o', 'pid=,pgid=,stat=,command='], {
        encoding: 'utf8',
        timeout: 2000,
      });
      return parseMarkedProcesses(out, mark);
    } catch {
      return undefined;
    }
  }
  return undefined;
}
/** Blocks briefly (bounded) so a just-signalled group can finish dying before it is judged. */
function waitUntil(check: () => boolean, ms: number) {
  const cell = new Int32Array(new SharedArrayBuffer(4));
  const end = Date.now() + ms;
  while (!check() && Date.now() < end) Atomics.wait(cell, 0, 0, 10);
}
/**
 * Lifetime-bound target. The anchor is the group leader: it runs the worker in the foreground,
 * reports the worker's status through the ordered stdout pipe, then blocks on fd 3. It stays
 * unreaped until the runner stops the group, so its pid and group ID cannot be reused meanwhile.
 */
const ANCHOR_SCRIPT =
  'mark=$1; shift; "$@" 3>&-; rc=$?; printf "\\n%s %s\\n" "$mark" "$rc"; read _ <&3';
/** Test seam: `false` simulates a platform without a lifetime-bound group target. */
let lifetimeAnchor = true;
export function setLifetimeAnchorForTests(enabled = true) {
  lifetimeAnchor = enabled;
}
/** Shown to the person when a turn is refused. Windows has no lifetime-bound group target yet. */
export const LIFETIME_UNSUPPORTED =
  'Provider turns are unavailable on this platform: the runner cannot yet prove that a stopped worker and its children are gone, so the turn was not started.';
/** Checked before a CLI turn is queued or spawned, and at the shared launch point for every subprocess. */
export function assertTurnSupported() {
  if (process.platform === 'win32' || !lifetimeAnchor) throw new PublicError(LIFETIME_UNSUPPORTED);
}
/**
 * The runner's saved secret set, parsed from its stored JSON. Each value is registered for redaction, so the child's
 * output never carries it (spec file 00 row 134). Callers that spawn with this set must load it through here.
 */
export function runnerSecretEnvironment(json: string): Record<string, string> {
  const env: Record<string, string> = JSON.parse(json || '{}');
  for (const value of Object.values(env)) if (typeof value === 'string' && value.length > 0) registerSecretValue(value);
  return env;
}

export async function runJsonLines(
  def: Definition,
  input: unknown,
  onEvent: (e: any) => void,
  signal: AbortSignal,
  env: NodeJS.ProcessEnv = {},
  timeout = 120000,
  cap = 1000000,
  controls?: {
    ready?: (steer: (text: string) => Promise<boolean>) => void;
    leftover?: (record: LeftoverRecord) => void;
    // A leftover was not proven stopped: the provider lease stays with this turn until `until`
    // resolves (recovery, or an operator release through `release`).
    holdLease?: (hold: LeaseHold) => void;
  },
) {
  assertTurnSupported();
  assertSpawnAllowed();
  if (signal.aborted) throw new PublicError('Runner stopped');
  if (!isAbsolute(def.command) || def.command.includes('\0'))
    throw new PublicError('Runner executable must be an absolute path');
  if (def.persistent) return runPersistentTurn(def, input, onEvent, signal, timeout, env, cap);
  // A one-shot turn is registered under its definition, so uninstall can stop it and wait for it.
  const local = new AbortController();
  const forward = () => local.abort();
  if (signal.aborted) local.abort();
  else signal.addEventListener('abort', forward, { once: true });
  let markSettled!: () => void;
  const entry = { stop: () => local.abort(), settled: new Promise<void>((r) => (markSettled = r)) };
  const turns = oneShotTurns.get(def.id) ?? new Set<typeof entry>();
  oneShotTurns.set(def.id, turns);
  turns.add(entry);
  try {
    return await runOneShot(def, input, onEvent, local.signal, env, timeout, cap, controls);
  } finally {
    turns.delete(entry);
    if (turns.size === 0) oneShotTurns.delete(def.id);
    signal.removeEventListener('abort', forward);
    markSettled();
  }
}
const oneShotTurns = new Map<string, Set<{ stop: () => void; settled: Promise<void> }>>();
/** Stops every running one-shot turn of a runtime and resolves once they have ended. */
export async function stopOneShotTurns(id: string) {
  const entries = [...(oneShotTurns.get(id) ?? [])];
  for (const entry of entries) entry.stop();
  await Promise.all(entries.map((entry) => entry.settled));
}
async function runOneShot(
  def: Definition,
  input: unknown,
  onEvent: (e: any) => void,
  signal: AbortSignal,
  env: NodeJS.ProcessEnv = {},
  timeout = 120000,
  cap = 1000000,
  controls?: Parameters<typeof runJsonLines>[7],
) {
  await new Promise<void>((resolve, reject) => {
    const adapter = adapters.find((a) => a.id === def.adapterId);
    if (def.adapterId && !adapter) throw new PublicError('Unknown adapter');
    const request = input as any;
    if (request.toolsAllowed === false && adapter && adapter.format !== 'acp')
      throw new ToollessUnsupportedError('This command adapter cannot enforce tool-less calls');
    if (adapter?.format === 'acp' && request.model && request.model !== 'default')
      throw new PublicError(
        'ACP non-default model selection needs a reviewed session model protocol mapping',
      );
    const exitMark = 'AGENTDESK_EXIT ' + randomUUID();
    const turnMark = randomUUID();
    const argv = adapter
      ? [
          ...def.args,
          ...adapterArgs(
            adapter,
            adapterPrompt(request),
            request.sessionId,
            request.model,
            def.modelArgs,
          ),
        ]
      : def.args;
    const child = spawn(
      '/bin/sh',
      ['-c', ANCHOR_SCRIPT, 'agentdesk-anchor', exitMark, def.command, ...argv],
      {
        cwd: def.cwd,
        shell: false,
        env: { ...childEnvironment(), ...env, AGENTDESK_TURN_ID: turnMark },
        stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
        detached: true,
      },
    );
    const steering = new Map<
      string,
      { resolve: (value: boolean) => void; timer: ReturnType<typeof setTimeout> }
    >();
    let settled = false,
      buffer = '',
      bytes = 0,
      finished = false;
    const decoder = new StringDecoder('utf8');
    const pgid = child.pid;
    let leaderAlive = true; // false once the leader itself has been reaped
    let signalled = false; // a group signal was sent while the leader was still unreaped
    let exitCode: number | null = null;
    let workerRc: number | undefined; // worker status reported by the anchor
    let pipesClosed = false;
    let leftover: LeftoverRecord | undefined,
      leftoverReported = false;
    const signalGroup = () => {
      // A process that carries this turn's marker is this turn's, even after it left the group.
      for (const row of turnMarkedProcesses(turnMark) ?? []) {
        if (row.pid === pgid) continue; // the leader is signalled through its group below
        try {
          signalled = true;
          process.kill(row.pid, 'SIGKILL');
        } catch {}
      }
      // After the leader is reaped its group ID may belong to another process: never signal then.
      if (!leaderAlive) return;
      try {
        if (pgid && process.platform !== 'win32') {
          signalled = true;
          process.kill(-pgid, 'SIGKILL');
        } else child.kill('SIGKILL');
      } catch {}
    };
    const noteLeftover = (record?: LeftoverRecord) => {
      if (!record || leftover) return;
      leftover = record;
      if (leftoverReported) return;
      leftoverReported = true;
      try {
        controls?.leftover?.(record);
      } catch {
        // The turn still fails with the named limitation even if the audit write fails.
      }
    };
    // Resolves once the group and every turn-marked process are gone. Retries the stop meanwhile.
    // Recovery retries every 250 ms until the group is empty. stop() cancels the pending retry, so an
    // operator release leaves no timer running and no further process-table reads.
    const recoverUntilStopped = () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let finish: () => void = () => {};
      const promise = new Promise<void>((resolve) => {
        finish = resolve;
        const check = () => {
          timer = undefined;
          signalGroup();
          const remaining = members();
          if (remaining?.length === 0) resolve();
          else timer = setTimeout(check, 250);
        };
        check();
      });
      return {
        promise,
        stop: () => {
          if (timer) clearTimeout(timer);
          timer = undefined;
          finish();
        },
      };
    };
    const members = () => {
      const group = groupMembers(processTable(), pgid);
      const marked = turnMarkedProcesses(turnMark);
      // An unreadable table or an unavailable marker scan is a failed proof, never an empty group.
      if (!group || !marked) return undefined;
      const seen = new Set(group.map((row) => row.pid));
      return [...group, ...marked.filter((row) => !seen.has(row.pid))];
    };
    const provenEmpty = () => members()?.length === 0;
    // Judges the stop. A group is stopped only when this runner signalled it while the anchor
    // was the unreaped leader and the inherited pipes then closed. A failed proof (unreadable
    // table, no anchor) is the named limitation whether or not pipes are held: success needs a
    // readable, empty group and closed pipes.
    const stopVerdict = (): LeftoverRecord | undefined => {
      if (signalled) {
        waitUntil(provenEmpty, 1000);
        const remaining = members();
        if (remaining === undefined) return { reason: 'ownership-unknown', processes: [] };
        if (!pipesClosed) return { reason: 'pipe-open-after-stop', processes: remaining };
        return remaining.length
          ? { reason: 'signal-unconfirmed', processes: remaining }
          : undefined;
      }
      const remaining = members();
      if (remaining === undefined) return { reason: 'ownership-unknown', processes: [] };
      if (remaining.length) return { reason: 'ownership-unproven', processes: remaining };
      return pipesClosed ? undefined : { reason: 'ownership-unknown', processes: [] };
    };
    let outcome: Error | undefined,
      finalized = false;
    let drainTimer: ReturnType<typeof setTimeout> | undefined;
    const finalize = () => {
      if (finalized) return;
      finalized = true;
      if (drainTimer) clearTimeout(drainTimer);
      noteLeftover(stopVerdict());
      untrack();
      if (leftover) {
        let forceRecovery: () => void = () => {};
        const forced = new Promise<void>((resolve) => (forceRecovery = resolve));
        const recovery = recoverUntilStopped();
        controls?.holdLease?.({
          until: Promise.race([recovery.promise, forced]),
          release: () => {
            // One more stop attempt, then the hold ends. Returns how many processes are still listed.
            recovery.stop();
            signalGroup();
            const remaining = members()?.length;
            forceRecovery();
            return remaining;
          },
        });
        reject(new PublicError(GROUP_LIMITATION));
      } else outcome ? reject(outcome) : resolve();
    };
    const resultCode = () => (workerRc !== undefined ? workerRc : exitCode);
    const failure = () =>
      (finished || !!adapter) && resultCode() === 0
        ? undefined
        : new PublicError('Runner crashed before finish; resume or retry available');
    const done = (error?: Error, closed = false) => {
      if (settled) return;
      settled = true;
      outcome = error;
      for (const row of steering.values()) {
        clearTimeout(row.timer);
        row.resolve(false);
      }
      steering.clear();
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      signalGroup();
      // A stop/finish request is not proof the child has exited. Keep the
      // provider lease until close confirms termination and drained pipes.
      if (closed) finalize();
    };
    const abort = () => done(new PublicError('Runner stopped'));
    const untrack = trackProcess(() => done(new PublicError('Server shutting down')));
    const timer = setTimeout(() => done(new PublicError('Runner timed out')), timeout);
    signal.addEventListener('abort', abort, { once: true });
    child.on('error', () => done(new PublicError('Runner could not start')));
    // Inherited pipes get a bounded window to close once the group is stopped or the leader ended.
    const boundPipes = () => {
      if (drainTimer) return;
      drainTimer = setTimeout(() => {
        child.stdin.destroy();
        child.stdout.destroy();
        child.stderr.destroy();
        // Closing fd 3 lets the anchor exit, so the leader is reaped and 'close' can fire.
        child.stdio[3]?.destroy();
        if (!settled) done(failure(), true);
        else finalize();
      }, 1000);
    };
    const workerExited = (rc: number) => {
      workerRc = rc;
      // Stdout is ordered, so the worker's last events were handled before this marker.
      signalGroup();
      boundPipes();
    };
    child.on('exit', (code) => {
      leaderAlive = false;
      exitCode = code;
      clearTimeout(timer);
      boundPipes();
    });
    child.on('close', () => {
      pipesClosed = true;
      if (settled) finalize();
      else done(failure(), true);
    });
    if (!adapter && def.liveSteer && controls)
      controls?.ready?.(
        (text) =>
          new Promise<boolean>((resolve) => {
            if (settled || child.stdin.destroyed || steering.size >= 4) return resolve(false);
            const id = randomUUID(),
              timer = setTimeout(() => {
                steering.delete(id);
                resolve(false);
              }, 1500);
            steering.set(id, { resolve, timer });
            child.stdin.write(JSON.stringify({ type: 'steer', id, text }) + '\n', (error) => {
              if (error) {
                clearTimeout(timer);
                steering.delete(id);
                resolve(false);
              }
            });
          }),
      );
    child.stdin.on('error', () => done(new PublicError('Runner input closed')));
    // ACP: a saved session the provider has lost is resumed once; a second refusal is final.
    let resumed = false;
    child.stderr.on('data', (b) => {
      bytes += b.length;
      if (bytes > cap) done(new PublicError('Runner output limit exceeded'));
    });
    child.stdout.on('data', (b) => {
      bytes += b.length;
      if (bytes > cap) {
        done(new PublicError('Runner output limit exceeded'));
        return;
      }
      buffer += decoder.write(b);
      let n;
      while (!settled && (n = buffer.indexOf('\n')) >= 0) {
        // Spec file 00 row 134: a registered secret is redacted in each complete line before anything parses it.
        const line = redactSecrets(buffer.slice(0, n));
        buffer = buffer.slice(n + 1);
        if (line.startsWith(exitMark + ' ')) {
          workerExited(Number(line.slice(exitMark.length + 1)));
          continue;
        }
        if (!line.trim()) continue;
        try {
          if (adapter?.format === 'acp') {
            let rpc: any;
            try {
              rpc = JSON.parse(line);
            } catch {}
            if (!rpc || typeof rpc !== 'object') {
              onEvent({ type: 'raw', text: line.slice(0, 8000) });
              continue;
            }
            const send = (data: any) =>
              child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
            if (
              rpc.error &&
              rpc.id === 2 &&
              request.sessionId &&
              !resumed &&
              /session.*not (loaded|found)/i.test(String(rpc.error.message || ''))
            ) {
              resumed = true;
              send({
                id: 4,
                method: 'session/load',
                params: { cwd: process.cwd(), mcpServers: [], sessionId: request.sessionId },
              });
              continue;
            }
            if (rpc.error && rpc.id === 4)
              throw new SessionUnavailableError(
                'The saved session could not be reopened. Start a new conversation or try again.',
              );
            if (rpc.error) throw new PublicError('ACP request refused');
            if (rpc.id === 1) {
              send({
                id: 2,
                method: request.sessionId ? 'session/load' : 'session/new',
                params: {
                  cwd: process.cwd(),
                  mcpServers: [],
                  ...(request.sessionId ? { sessionId: request.sessionId } : {}),
                },
              });
              continue;
            }
            if (rpc.id === 2 || rpc.id === 4) {
              const sessionId = rpc.result?.sessionId || request.sessionId;
              if (!sessionId) throw new PublicError('ACP session missing');
              onEvent({ type: 'session', id: sessionId });
              send({
                id: 3,
                method: 'session/prompt',
                params: { sessionId, prompt: [{ type: 'text', text: adapterPrompt(request) }] },
              });
              continue;
            }
            if (rpc.id === 3) {
              onEvent({ type: 'finish' });
              finished = true;
              done();
              continue;
            }
            if (rpc.id !== undefined && rpc.method) {
              send({
                id: rpc.id,
                ...(rpc.method === 'session/request_permission'
                  ? { result: { outcome: { outcome: 'cancelled' } } }
                  : { error: { code: -32601, message: 'Client capability not supported' } }),
              });
            }
          }
          const events = adapter
            ? parseAdapterEvent(adapter.format, line)
            : [eventSchema.parse(JSON.parse(line))];
          for (const e of events) {
            if (e.type === 'steer-ack') {
              const row = steering.get(e.id);
              if (row) {
                clearTimeout(row.timer);
                row.resolve(e.accepted);
                steering.delete(e.id);
              }
              continue;
            }
            if (e.type === 'error') {
              done(new PublicError('Runner reported an error'));
              return;
            }
            if (e.type === 'finish') finished = true;
            onEvent(e);
            if (e.type === 'finish' && !adapter && def.liveSteer) {
              done();
              return;
            }
          }
        } catch (error) {
          // Server-authored messages stay visible; anything else is a malformed line.
          done(
            error instanceof SessionUnavailableError
              ? error
              : new PublicError('Invalid runner event'),
          );
        }
      }
    });
    if (signal.aborted) abort();
    else if (adapter?.format === 'acp')
      child.stdin.write(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: 1,
            clientCapabilities: {},
            clientInfo: { name: 'AgentDesk', version: '0.1.0' },
          },
        }) + '\n',
      );
    else if (!adapter && def.liveSteer) child.stdin.write(JSON.stringify(input) + '\n');
    else child.stdin.end(adapter ? '' : JSON.stringify(input) + '\n');
  });
}
// Persistent providers: one child per definition serves many turns. A stopped or timed-out turn
// stops the child (an operator stop is not a crash and does not back off).
type PersistentEntry = { def: Definition; env: NodeJS.ProcessEnv; fingerprint: string };
const persistentDefs = new Map<string, PersistentEntry>();
let persistentPool: ProviderPool | undefined;
let untrackPool: (() => void) | undefined;
let healthSink: ((health: PoolHealth) => void) | undefined;
/** Every health change is written to the runner's status row (the store), not only kept in memory. */
export function setProcessHealthSink(sink?: (health: PoolHealth) => void) {
  healthSink = sink;
}
function providerPool(): ProviderPool {
  if (!persistentPool)
    persistentPool = new ProviderPool({
      ...providerTiming(),
      onHealth: (health) => healthSink?.(health),
      spawn: (key) => {
        const entry = persistentDefs.get(key);
        if (!entry) throw new PublicError('Unknown provider');
        const { def, env } = entry;
        return spawn(def.command, def.args, {
          cwd: def.cwd,
          shell: false,
          env: { ...childEnvironment(), ...env, AGENTDESK_PERSISTENT: '1' },
          stdio: ['pipe', 'pipe', 'pipe'],
          detached: process.platform !== 'win32',
        });
      },
      group: process.platform !== 'win32',
      launch: { gate: coldLaunchGate, breakerFor: () => new LaunchBreaker() },
    });
  // Spec file 00 row 255 / file 01 row 303: idle provider processes are reclaimed on the sweep; close() stops it.
  if (!persistentPool.sweepRunning()) persistentPool.startIdleSweep();
  // Production shutdown (stopProcesses) closes the pool, so no persistent child outlives the app.
  untrackPool = trackProcess(() => persistentPool?.close());
  return persistentPool;
}
/** Health of every persistent provider process, for the provider manager. */
export function providerHealth(): PoolHealth[] {
  return persistentPool?.health() ?? [];
}
/** Stops a provider's persistent process group now; the account and provider records are untouched. */
export function stopPersistentProvider(id: string) {
  return persistentPool?.stop(id) ?? Promise.resolve();
}
export function stopPersistentProviders() {
  persistentPool?.close();
  persistentPool = undefined;
  untrackPool?.();
  untrackPool = undefined;
}
async function runPersistentTurn(
  def: Definition,
  input: unknown,
  onEvent: (e: any) => void,
  signal: AbortSignal,
  timeout: number,
  env: NodeJS.ProcessEnv = {},
  _cap?: number,
) {
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([def.command, def.args, env]))
    .digest('hex');
  const pool = providerPool();
  const previous = persistentDefs.get(def.id);
  persistentDefs.set(def.id, { def, env, fingerprint });
  // A changed launch configuration retires the pooled child; the next turn starts a fresh one.
  if (previous && previous.fingerprint !== fingerprint) await pool.stop(def.id);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  // A timeout or stop cancels this turn's own request. It never stops the provider key, so other
  // queued requests are untouched. The failure is reported once the request has reached its
  // terminal state (its child has exited, or it was removed from the queue).
  const cancel = new AbortController();
  let failure: PublicError | undefined;
  const halt = (error: PublicError) => {
    failure ??= error;
    cancel.abort();
  };
  timer = setTimeout(() => halt(new PublicError('Runner timed out')), timeout);
  onAbort = () => halt(new PublicError('Runner stopped'));
  if (signal.aborted) onAbort();
  else signal.addEventListener('abort', onAbort, { once: true });
  try {
    await pool
      .run(
        def.id,
        input,
        (event) => {
          // An explicit provider error event rejects the turn with the neutral message, as the base
          // runner does. The worker's own text may carry tokens or hosts and is never shown.
          if (event?.type === 'error') throw new PublicError('Runner reported an error');
          const parsed = eventSchema.safeParse(event);
          if (parsed.success) onEvent(parsed.data);
        },
        cancel.signal,
      )
      .catch((error: unknown) => {
        throw failure ?? error;
      });
  } finally {
    clearTimeout(timer);
    if (onAbort) signal.removeEventListener('abort', onAbort);
  }
}
/** Bounded inspection also supports conventional plain-text --version/model commands. */
export type InspectLimits = { timeoutMs: number; maxBytes: number };
const INSPECT_LIMITS: InspectLimits = { timeoutMs: 10000, maxBytes: 64000 };
function definedEnvironment(env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(env)) if (value !== undefined) out[name] = value;
  return out;
}
// One launcher for every probe, so its startup fallback (spec file 00 row 151) persists across probes.
const probeLauncher = createChildLauncher(startUtilityChild);

/**
 * Runs a provider probe (version or model listing). The utility child spawns it when it starts; otherwise the
 * coordinator spawns it directly. Both paths share the timeout, the output cap and the messages.
 */
export async function inspectCommand(
  def: Definition,
  args: string[],
  env: NodeJS.ProcessEnv = {},
  limits: InspectLimits = INSPECT_LIMITS,
) {
  assertSpawnAllowed();
  const session = await probeLauncher.session();
  if (session.mode === 'direct') return inspectDirect(def, args, env, limits);
  const child = session.child;
  const untrack = trackProcess(() => void child.close());
  try {
    const result = await runInChild(
      child,
      def.command,
      [...def.args, ...args],
      definedEnvironment({ ...childEnvironment(), ...env }),
      { cwd: def.cwd, ...limits },
    );
    if (result.code !== 0) throw new PublicError('Command inspection failed');
    return result.stdout.slice(0, 4000).trim();
  } finally {
    untrack();
    await child.close();
  }
}

async function inspectDirect(def: Definition, args: string[], env: NodeJS.ProcessEnv, limits: InspectLimits) {
  assertSpawnAllowed();
  return new Promise<string>((resolve, reject) => {
    const child = spawn(def.command, [...def.args, ...args], {
      cwd: def.cwd,
      shell: false,
      env: { ...childEnvironment(), ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    let text = '',
      bytes = 0,
      ended = false;
    const finish = (error?: Error) => {
      if (ended) return;
      ended = true;
      untrack();
      clearTimeout(timer);
      try {
        if (child.pid && process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch {}
      error ? reject(error) : resolve(text.slice(0, 4000).trim());
    };
    const untrack = trackProcess(() => finish(new PublicError('Server shutting down')));
    const timer = setTimeout(() => finish(new PublicError('Command inspection timed out')), limits.timeoutMs);
    child.on('error', () => finish(new PublicError('Command not installed')));
    child.on('close', (code) =>
      finish(code === 0 ? undefined : new PublicError('Command inspection failed')),
    );
    child.stdout.on('data', (b) => {
      bytes += b.length;
      text += b.toString('utf8');
      if (bytes > limits.maxBytes) finish(new PublicError('Inspection output limit'));
    });
    child.stderr.on('data', (b) => {
      bytes += b.length;
      if (bytes > limits.maxBytes) finish(new PublicError('Inspection output limit'));
    });
  });
}
export type InstallLock = Record<
  string,
  { url: string; sha256: string; file: string; version: string }
>;
export async function installPinned(root: string, id: string, lock: InstallLock) {
  assertSpawnAllowed();
  const entry = lock[id];
  if (
    !entry ||
    !/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,79}$/.test(entry.version) ||
    !/^[-a-zA-Z0-9_.]+$/.test(entry.file) ||
    entry.file.toLowerCase() === 'pinned-version.json' ||
    !/^[-a-zA-Z0-9]+$/.test(id) ||
    !/^[a-f0-9]{64}$/.test(entry.sha256)
  )
    throw new PublicError('No pinned installer available for this provider');
  const url = new URL(entry.url);
  if (
    url.protocol !== 'https:' &&
    !(
      process.env.AGENTDESK_ALLOW_LOCAL_PROVIDERS === '1' &&
      url.protocol === 'http:' &&
      ['127.0.0.1', 'localhost'].includes(url.hostname)
    )
  )
    throw new PublicError('Installer requires HTTPS');
  const r = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error' });
  if (!r.ok) throw new PublicError('Installer download failed');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const b of r.body as any) {
    size += b.length;
    if (size > 32 * 1024 * 1024) {
      await r.body?.cancel().catch(() => {});
      throw new PublicError('Installer size limit');
    }
    chunks.push(Buffer.from(b));
  }
  const data = Buffer.concat(chunks);
  if (createHash('sha256').update(data).digest('hex') !== entry.sha256)
    throw new PublicError('Installer hash mismatch');
  const dir = safePath(
    root,
    'runtimes',
    id + '/' + entry.version + '-' + entry.sha256.slice(0, 12),
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const dest = safePath(root, dir, entry.file),
    tmp = dest + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(tmp, data, { flag: 'wx', mode: 0o700 });
    chmodSync(tmp, 0o700);
    renameSync(tmp, dest);
  } finally {
    rmSync(tmp, { force: true });
  }
  return {
    path: dest,
    version: entry.version,
    root: dir,
    pin: {
      version: entry.version,
      executable: entry.file,
      files: { [entry.file]: entry.sha256 },
    } satisfies RuntimePin,
  };
}
/** Records a leftover worker in the audit log. Only the executable name and identifiers, never arguments or environment. */
function auditLeftover(core: Core, deliveryId: string, record: LeftoverRecord) {
  const detail =
    record.processes
      .map((p) => `pid ${p.pid} pgid ${p.pgid} state ${p.state}${p.name ? ` name ${p.name}` : ''}`)
      .join('; ') || 'no group member listed; see reason';
  recordAudit(core.store.db, {
    actor: 'runner',
    surface: 'runner',
    action: 'runner.leftover',
    target: deliveryId,
    decision: 'none',
    outcome: `${record.reason}: ${detail}`,
  });
}
/** A lease kept by an unproven stop. `release` ends the hold for an operator. */
export type LeaseHold = { until: Promise<void>; release: () => number | undefined };
export function registerRunner(core: Core, secrets: Secrets, runtime: Runtime) {
  // AUD-03-112: a provider whose launch breaker has tripped holds its lanes at provider-start.
  runtime.providerLaunchTripped = (providerId) => persistentPool?.launchTripped(providerId) ?? false;
  const previous = runtime.external;
  const activeCalls = new Map<string, number>();
  const executionQueue = new ProviderQueue();
  const leaseHolds = new Map<
    string,
    { agentId: string; since: number; release: LeaseHold['release'] }
  >();
  // A hold lives only in this process: a flag left by a previous run is cleared at startup.
  for (const status of core.store.all<{ id: string; leaseHeld?: boolean }>('runnerStatus'))
    if (status.leaseHeld) core.store.put('runnerStatus', { ...status, leaseHeld: false });
  const setLeaseHeld = (id: string, leaseHeld: boolean) =>
    core.store.put('runnerStatus', { ...core.store.get<any>('runnerStatus', id), id, leaseHeld });
  const liveTurns = new Map<string, (text: string) => Promise<boolean>>();
  const previousSteer = runtime.steerRunning;
  runtime.steerRunning = (id, text) =>
    liveTurns.get(id)?.(text) || previousSteer?.(id, text) || Promise.resolve(false);
  const blocked = () =>
    JSON.parse(readFileSync(new URL('../config/runtime-blocklist.json', import.meta.url), 'utf8'));
  const releases = new RuntimeReleaseManager({
    blocked,
    active: (id) => core.store.get<any>('managedRuntimes', id),
    save: (id, value) =>
      value
        ? core.store.put('managedRuntimes', { ...value, id })
        : core.store.remove('managedRuntimes', id),
    state: (id, state, error) => {
      core.store.put('runnerStatus', {
        ...core.store.get<any>('runnerStatus', id),
        id,
        state,
        error,
        installed: state === 'active',
        version: core.store.get<any>('managedRuntimes', id)?.pin.version,
        checkedAt: Date.now(),
      });
      core.changed();
    },
    hold: (id, value) => {
      if (value) runtime.heldProviders.add(id);
      else {
        runtime.heldProviders.delete(id);
        runtime.schedule();
      }
    },
    idle: async (id) => {
      const until = Date.now() + 120000;
      while (
        (activeCalls.get(id) || 0) > 0 ||
        core
          .snapshot()
          .deliveries.some(
            (d) =>
              d.status === 'running' && core.store.get<Agent>('agents', d.agentId)?.provider === id,
          )
      ) {
        if (Date.now() > until)
          throw new PublicError('Current turn did not finish before activation');
        await new Promise((r) => setTimeout(r, 25));
      }
    },
  });
  const definition = (id: string) => {
    const definition = core.require<Definition>('runners', id);
    const managed = core.store.get<any>('managedRuntimes', id);
    if (!managed) return definition;
    return {
      ...definition,
      command: verifyInstalledRuntime(managed.root, managed.pin, blocked(), id),
    };
  };
  // A persisted status is not proof that an interrupted activation left a usable release.
  for (const managed of core.store.all<any>('managedRuntimes')) {
    let valid = false;
    try {
      verifyInstalledRuntime(managed.root, managed.pin, blocked(), managed.id);
      valid = true;
    } catch {
      /* Keep the pointer for owner recovery, but never advertise it as usable. */
    }
    core.store.put('runnerStatus', {
      ...core.store.get<any>('runnerStatus', managed.id),
      id: managed.id,
      installed: valid,
      state: valid ? 'active' : 'failed',
      checkedAt: Date.now(),
      error: valid ? undefined : 'Saved runtime failed verification',
    });
  }
  for (const status of core.store.all<{ id: string; state?: string }>('runnerStatus')) {
    if (
      ['downloading', 'finishing'].includes(status.state || '') &&
      !core.store.get('managedRuntimes', status.id)
    )
      core.store.put('runnerStatus', {
        ...status,
        state: 'failed',
        installed: false,
        error: 'Activation interrupted; retry installation',
        checkedAt: Date.now(),
      });
  }
  // Operator release of a lease held on an unproven stop. One attempt to stop the leftover first; the
  // release is recorded in the audit log with the actor who released it.
  core.handlers.set('runner.releaseLease', (input) => {
    const actor = currentActor();
    if (actor && !['owner', 'admin'].includes(actor.role))
      throw new PublicError('Administrator role required');
    const hold = leaseHolds.get(input.id);
    if (!hold) throw new PublicError('No held lease for this provider');
    const processesStillListed = hold.release();
    recordAudit(core.store.db, {
      actor: actor?.id || 'local',
      surface: 'runner',
      action: 'runner.lease.released',
      target: input.id,
      decision: 'allowed',
      outcome: 'released by operator',
      args: { processesStillListed: processesStillListed ?? null },
    });
    return { released: true, processesStillListed: processesStillListed ?? null };
  });
  // Dev-only test hook (AGENTDESK_DEV_TEST_HOOKS=1, never in a --production run). It sets the same
  // held-lease state the runner sets on an unproven stop; release still goes through runner.releaseLease.
  if (process.env.AGENTDESK_DEV_TEST_HOOKS === '1' && !process.argv.includes('--production')) {
    core.handlers.set('dev.forceLeaseHold', (input) => {
      const actor = currentActor();
      if (actor && actor.role !== 'owner') throw new PublicError('Owner role required');
      const id = String(input.id || '');
      if (!id) throw new PublicError('Provider id required');
      leaseHolds.set(id, {
        agentId: 'dev-hook',
        since: Date.now(),
        release: () => {
          leaseHolds.delete(id);
          setLeaseHeld(id, false);
          return 0;
        },
      });
      setLeaseHeld(id, true);
      return { held: true };
    });
  }
  setProcessHealthSink((health) =>
    core.store.put('runnerStatus', {
      ...core.store.get<any>('runnerStatus', health.key),
      id: health.key,
      processHealth: health,
    }),
  );
  core.handlers.set('runner.save', (input) => {
    if (!isAbsolute(input.command) || input.command.includes('\0'))
      throw new PublicError('Use an absolute executable path');
    if (input.cwd !== undefined) {
      if (!isAbsolute(input.cwd) || input.cwd.includes('\0'))
        throw new PublicError('Use an absolute folder path for the working directory');
      let isFolder = false;
      try {
        isFolder = statSync(input.cwd).isDirectory();
      } catch {}
      if (!isFolder) throw new PublicError('Working directory must be an existing folder');
    }
    for (const key of Object.keys(input.env))
      if (/^(NODE_OPTIONS|LD_|DYLD_|PATH$|HOME$|PYTHONPATH)/.test(key))
        throw new PublicError('Unsafe child environment override');
    if (
      input.id &&
      (['demo', 'openrouter-env'].includes(input.id) ||
        (core.store.get<any>('providers', input.id) &&
          core.store.get<any>('providers', input.id)?.kind !== 'cli'))
    )
      throw new PublicError('Reserved provider identity');
    const defaults = core.store.get<any>('settings', 'preferences');
    if (
      input.id &&
      defaults?.defaultProvider === input.id &&
      (!input.enabled || !input.models.includes(defaults.defaultModel))
    )
      throw new PublicError(
        'Choose another new-agent default before disabling this provider or removing its default model',
      );
    if (
      input.id &&
      core
        .snapshot()
        .agents.some(
          (agent) =>
            (agent.provider === input.id &&
              (!input.enabled || !input.models.includes(agent.model))) ||
            (agent.pendingProvider === input.id &&
              (!input.enabled || !input.models.includes(agent.pendingModel ?? agent.model))),
        )
    )
      throw new PublicError('Move assigned agents to another provider or keep their models first');
    const id = input.id || uid('runner');
    const { env, ...fields } = input;
    secrets.set('runner-' + id, JSON.stringify(env));
    core.store.put('runners', { ...fields, id });
    return core.store.put('providers', {
      id,
      name: input.name,
      kind: 'cli',
      baseUrl: '',
      models: input.models,
      disabledModels: core.store
        .get<Provider>('providers', id)
        ?.disabledModels?.filter((m) => input.models.includes(m)),
      enabled: input.enabled,
      hasKey: false,
      hasSignIn: !!input.signInArgs,
      persistent: !!input.persistent,
    });
  });
  const inspect = async (id: string, args: string[]) => {
    const d = definition(id);
    return inspectCommand(d, args, JSON.parse(secrets.get('runner-' + id) || '{}'));
  };
  core.handlers.set('runner.detect', async ({ id }) => {
    try {
      const d = definition(id);
      const result = {
        id,
        installed: true,
        version: await inspect(id, d.versionArgs),
        models: await inspect(id, d.modelsArgs),
        checkedAt: Date.now(),
      };
      core.store.put('runnerStatus', result);
      return result;
    } catch {
      const result = { id, installed: false, version: 'Not detected', checkedAt: Date.now() };
      core.store.put('runnerStatus', result);
      return result;
    }
  });
  core.handlers.set('runner.signin', async ({ id }) => {
    const d = definition(id);
    if (!d.signInArgs)
      throw new PublicError('No sign-in command configured; authenticate on the trusted host');
    return { instructions: await inspect(id, d.signInArgs) };
  });
  core.handlers.set('runner.install', async ({ id }) => {
    const definition = core.require<Definition>('runners', id);
    const registry = JSON.parse(
      readFileSync(new URL('../config/provider-lock.json', import.meta.url), 'utf8'),
    );
    if (!registry[id]) throw new PublicError('No verified installer in the host lock file');
    return releases.activate(
      id,
      async () =>
        installPinned(
          core.store.dir,
          id,
          JSON.parse(
            readFileSync(new URL('../config/provider-lock.json', import.meta.url), 'utf8'),
          ),
        ),
      async (command) => {
        await inspectCommand({ ...definition, command }, definition.versionArgs, {});
      },
    );
  });
  // Removes only the installed runtime: its process group, the verified files, and the runtime record.
  // Provider rows, accounts and their secrets are kept, so the provider can be installed again.
  core.handlers.set('runner.uninstall', async ({ id }) => {
    const actor = currentActor();
    if (actor && !['owner', 'admin'].includes(actor.role))
      throw new PublicError('Administrator role required');
    core.require<Definition>('runners', id);
    await stopPersistentProvider(id);
    await stopOneShotTurns(id);
    const installed = core.store.get<any>('managedRuntimes', id);
    if (installed?.root) {
      const runtimes = resolve(core.store.dir, 'runtimes');
      const root = resolve(installed.root);
      if (root.startsWith(runtimes + sep) && root !== runtimes)
        rmSync(root, { recursive: true, force: true });
    }
    core.store.remove('managedRuntimes', id);
    core.store.put('runnerStatus', {
      ...core.store.get<any>('runnerStatus', id),
      id,
      state: 'removed',
      installed: false,
      version: undefined,
      checkedAt: Date.now(),
    });
    core.changed();
    return { removed: true, providerKept: true };
  });
  core.handlers.set('runner.resume', ({ agentId, conversationId, text }) =>
    core.enqueue({ agentId, conversationId, text, clientMessageId: uid('resume') }),
  );
  runtime.external = async (a: Agent, d: Delivery, delta, signal) => {
    if (!core.store.get('runners', a.provider)) {
      if (previous) return previous(a, d, delta, signal);
      throw new PublicError('Provider unavailable');
    }
    if (runtime.heldProviders.has(a.provider))
      throw new PublicError('Runtime activation in progress');
    // Only CLI turns reach this point: HTTP-provider turns returned at the fallback above.
    // Refused before queueing, so an unsupported platform never waits for or starts a worker.
    assertTurnSupported();
    activeCalls.set(a.provider, (activeCalls.get(a.provider) || 0) + 1);
    let release: (() => void) | undefined;
    let held: Promise<void> | undefined;
    let holding = false;
    try {
      release = await executionQueue.acquire(a.provider, signal);
      if (signal.aborted) throw new PublicError('Runner stopped while queued');
      const def = definition(a.provider);
      // Snapshot the encrypted environment together with its definition before yielding.
      const runnerEnvironmentJson = secrets.get('runner-' + def.id) || '{}';
      const runnerEnvironment = runnerSecretEnvironment(runnerEnvironmentJson);
      if (!def.enabled) throw new PublicError('Runner disabled');
      const key = `${a.id}-${d.conversationId}`,
        session = core.store.get<any>('runnerSessions', key);
      const sessionRef = { id: key, agentId: a.id, conversationId: d.conversationId };
      const policy = contextPolicy(core, a);
      const context = reservePeerContext(
        d.packet,
        Math.max(
          512,
          (policy.mode === 'model' ? 1000000 : policy.tokens) -
            Math.ceil(a.instructions.length / 4) -
            2048,
        ),
        d.text,
      );
      // A shortened packet must not consume IDs for wholly omitted peer replies.
      if (context.packet.length < (d.packet?.length || 0)) d.contextMessageIds = [];
      const selectHistory = () =>
        turnHistory(
          core.snapshot().messages.filter((m) => m.conversationId === d.conversationId),
          d,
        ).filter(
          (m) =>
            m.status === 'complete' &&
            !m.deletedAt &&
            (!d.channelRequestId || m.id === d.id || m.agentId === a.id || m.role === 'user'),
        );
      let prepared = await prepareTurnHistory(
        core,
        d,
        selectHistory,
        context.historyBudget,
        policy.mode !== 'model',
        2,
        compactTurn,
      );
      if (historyRevision(core, d.conversationId) !== prepared.revision) {
        if (prepared.attempts >= 2)
          throw new PublicError(
            'Conversation history changed while preparing the turn. Please retry.',
          );
        prepared = await prepareTurnHistory(
          core,
          d,
          selectHistory,
          context.historyBudget,
          policy.mode !== 'model',
          1,
          compactTurn,
        );
        if (historyRevision(core, d.conversationId) !== prepared.revision)
          throw new PublicError(
            'Conversation history changed while preparing the turn. Please retry.',
          );
      }
      const history = finalizeTurnHistory(
        core,
        d,
        prepared,
        context.historyBudget,
        policy.mode !== 'model',
      ).map((m) => ({ role: m.role, content: modelContent(m) }));
      if (signal.aborted) throw new PublicError('Runner stopped');
      const reportedTools = new Map<string, ReturnType<typeof beginWorkStep>>();
      const finishTrace = (
        finish: ReturnType<typeof beginWorkStep> | undefined,
        outcome: 'done' | 'error' | 'unknown',
      ) => {
        try {
          finish?.(outcome);
        } catch {
          /* Optional trace persistence must not alter runner semantics. */
        }
      };
      let completed = false;
      try {
        // No asynchronous handoff occurs between this paired check and spawn.
        // A saved replacement must never inherit the old launch's history/session.
        if (
          JSON.stringify(definition(a.provider)) !== JSON.stringify(def) ||
          (secrets.get('runner-' + def.id) || '{}') !== runnerEnvironmentJson
        )
          throw new PublicError(
            'Runner configuration changed while preparing the turn. Please retry.',
          );
        await runJsonLines(
          def,
          {
            history,
            context: context.packet ? { peerReplies: context.packet } : undefined,
            memory: memoryContext(core, a.id, d.text),
            type: 'send',
            sessionId: session?.sessionId,
            prompt: d.text,
            steering: d.steering || '',
            model: a.model,
            toolsAllowed: !d.noTools,
            instructions: [
              core.store.get<any>('settings', 'preferences')?.sharedInstructions || '',
              a.instructions,
              a.compactReplies ? 'Keep replies concise.' : '',
              a.replyFormat === 'json' ? 'Reply with valid JSON.' : '',
            ]
              .filter(Boolean)
              .join('\n'),
          },
          (e) => {
            if (d.noTools && e.type === 'tool')
              throw new PublicError('Tool-less session refused a reported tool action');
            if (
              e.type === 'tool' &&
              core.store.db.prepare('SELECT id FROM deliveries WHERE id=?').get(d.id)
            ) {
              // IDs and legacy names are distinct namespaces, even when their text matches.
              const toolKey = e.callId ? `id:${e.callId}` : `name:${e.name}`;
              if (!reportedTools.has(toolKey)) {
                try {
                  reportedTools.set(
                    toolKey,
                    beginWorkStep(core, d.id, 'Runner tool', { reported: true }),
                  );
                } catch {
                  /* Optional trace persistence must not reject a valid tool report. */
                }
              }
              if (e.status === 'done' || e.status === 'error') {
                finishTrace(reportedTools.get(toolKey), e.status);
                reportedTools.delete(toolKey);
              }
            }
            if (e.type === 'delta') delta(e.text);
            else if (e.type === 'session')
              core.store.put('runnerSessions', {
                id: key,
                sessionId: e.id,
                agentId: a.id,
                conversationId: d.conversationId,
              });
            else {
              const id = e.type === 'plan' ? d.id + '-plan' : uid('event');
              core.store.put('runnerEvents', {
                id,
                agentId: a.id,
                conversationId: d.conversationId,
                deliveryId: d.id,
                event: e,
                createdAt: Date.now(),
              });
              core.changed();
            }
          },
          signal,
          runnerEnvironment,
          120000,
          1000000,
          {
            ready: (steer) => liveTurns.set(d.id, steer),
            leftover: (record) => auditLeftover(core, d.id, record),
            holdLease: (hold) => {
              held = hold.until;
              holding = true;
              leaseHolds.set(a.provider, {
                agentId: a.id,
                since: Date.now(),
                release: hold.release,
              });
              setLeaseHeld(a.provider, true);
            },
          },
        );
        completed = true;
        // DLT-COR-03 / DLT-ADD-01: after a finished turn, prepare history at 65 percent fill when the toggle is on (default off).
        if (
          !signal?.aborted &&
          backgroundCompactionFromPreferences(process.env.AGENTDESK_DATA_DIR || '.agentdesk').enabled
        ) {
          const conversationId = d.conversationId;
          const fill = estimateHistoryFill(selectHistory(), context.historyBudget);
          void runBackgroundCompactionPass({
            enabled: true,
            fill,
            failedPrepares: backgroundCompactionFailures.get(conversationId) ?? 0,
            prepare: async () => {
              try {
                await prepareTurnHistory(
                  core,
                  d,
                  selectHistory,
                  context.historyBudget,
                  policy.mode !== 'model',
                  1,
                  compactTurn,
                );
                return true;
              } catch {
                return false;
              }
            },
          })
            .then((r) => backgroundCompactionFailures.set(conversationId, r.failedPrepares))
            .catch(() => undefined);
        }
      } finally {
        // A user cancel is not a provider error, so it does not count toward Failed (AUD-03-113).
        // AUD-01-083: the compaction guard reads this turn's tool-call count before the next handoff.
        noteTurnToolCalls(d.conversationId, reportedTools.size);
        if (!signal?.aborted) recordSessionEvent(core.store, sessionRef, completed ? 'turn-ok' : 'turn-error');
        try {
          for (const finish of reportedTools.values())
            finishTrace(finish, completed ? 'unknown' : 'error');
        } finally {
          liveTurns.delete(d.id);
        }
      }
    } finally {
      const finish = () => {
        if (holding) {
          leaseHolds.delete(a.provider);
          setLeaseHeld(a.provider, false);
        }
        release?.();
        const count = (activeCalls.get(a.provider) || 1) - 1;
        if (count) activeCalls.set(a.provider, count);
        else activeCalls.delete(a.provider);
      };
      // An unproven stop keeps the place: the next queued turn starts only after recovery.
      if (held) void held.then(finish);
      else finish();
    }
  };
}
