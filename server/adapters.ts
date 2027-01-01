import { adapters } from '../shared/adapters';
import { existsSync, accessSync, constants } from 'node:fs';
import { delimiter, join, isAbsolute } from 'node:path';
import { inspectCommand, runJsonLines, runnerSecretEnvironment, type Definition } from './runner';
import type { Core } from './core';
import type { Secrets } from './secrets';
import { PublicError } from './public-error';
import { HungBinaries, probeUnlessHung } from './hung-binaries';
export function findBinary(binary: string) {
  if (process.env.AGENTDESK_ADAPTERS_DISABLE_DETECTION === '1') return '';
  if (!/^[a-zA-Z0-9_-]+$/.test(binary)) return '';
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    if (!isAbsolute(dir)) continue;
    for (const ext of process.platform === 'win32' ? ['.exe', '.cmd', ''] : ['']) {
      const p = join(dir, binary + ext);
      try {
        if (existsSync(p)) {
          accessSync(p, constants.X_OK);
          return p;
        }
      } catch {}
    }
  }
  return '';
}
export function registerAdapters(core: Core, secrets: Secrets) {
  // AUD-04-045-A: a version check that timed out is not repeated for the life of this process.
  const hungBinaries = new HungBinaries();
  const definition = (id: string): Definition => {
    const a = adapters.find((a) => a.id === id);
    if (!a) throw new PublicError('Unknown adapter');
    const stored = core.store.get<any>('runners', 'adapter-' + id);
    const command = stored?.command || findBinary(a.binary);
    if (!command) throw new PublicError('Binary missing; configure an absolute path');
    return {
      id: 'adapter-' + id,
      name: a.name,
      command,
      args: [],
      adapterId: a.id,
      models: ['default'],
      enabled: true,
      versionArgs: ['--version'],
      modelsArgs: a.models,
      ...stored,
    };
  };
  core.handlers.set('adapter.list', () =>
    adapters.map((a) => ({
      ...a,
      status: core.store.get('adapterStatus', a.id) || {
        state: findBinary(a.binary) ? 'detected' : 'missing',
      },
      realService: 'untested',
    })),
  );
  core.handlers.set('adapter.inspect', async ({ id }) => {
    const a = adapters.find((a) => a.id === id)!;
    let result: any;
    try {
      const d = definition(id);
      const probe = await probeUnlessHung(hungBinaries, d.command, () => inspectCommand(d, ['--version']));
      if (probe.kind !== 'done')
        throw probe.kind === 'skipped' ? new Error('Binary marked hung') : probe.error;
      const version = probe.value;
      let signIn = 'unknown';
      if (a.auth.length) {
        try {
          await inspectCommand(d, a.auth);
          signIn = 'reported signed in';
        } catch {
          signIn = 'needs sign-in';
        }
      }
      let models: string[] = [];
      if (a.models.length) models = (await inspectCommand(d, a.models)).split('\n').slice(0, 100);
      result = { id, state: 'detected', version, signIn, models, checkedAt: Date.now() };
    } catch {
      result = { id, state: 'missing', checkedAt: Date.now() };
    }
    core.store.put('adapterStatus', result);
    return result;
  });
  core.handlers.set('adapter.test', async ({ id }) => {
    const d = definition(id),
      events: any[] = [];
    if (!d.enabled) throw new PublicError('Adapter disabled');
    await runJsonLines(
      d,
      { prompt: 'Reply with OK only.' },
      (e) => {
        if (events.length < 100) events.push(e);
      },
      new AbortController().signal,
      runnerSecretEnvironment(secrets.get('runner-' + d.id) || '{}'),
      15000,
      64000,
    );
    core.store.put('runners', d);
    core.store.put('providers', {
      id: d.id,
      name: d.name,
      kind: 'cli',
      baseUrl: '',
      models: d.models,
      enabled: true,
      hasKey: false,
      hasSignIn: !!d.signInArgs,
    });
    return {
      events,
      realService:
        'untested unless this host executable contacted its service; this test may incur usage',
    };
  });
}
