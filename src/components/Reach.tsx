import { t as tr } from '../i18n';
import { createSignal, createResource, For, Show, onMount, onCleanup } from 'solid-js';
import { act, command, snapshot, notify } from '../api';
import { Field } from './UI';
import { appearance, setAppearance } from '../appearance';
import { language, setLanguage, languageNames, type Language } from '../i18n';
export function AppearanceControls() {
  return (
    <section aria-label={tr('m2be72c27f553')}>
      <h3>{tr('m2be72c27f553')}</h3>
      <p>{tr('m0b715e68e935')}</p>
      <Field label={tr('m8027f432a7fb')}>
        <select value={language()} onChange={(e) => setLanguage(e.currentTarget.value as Language)}>
          <For each={Object.entries(languageNames)}>
            {([id, name]) => <option value={id}>{name}</option>}
          </For>
        </select>
      </Field>
      <Show when={!['en', 'hi', 'es', 'de'].includes(language())}>
        <p class="notice">{tr('r14LocaleFallback')}</p>
      </Show>
      <Field label={tr('m475074224fc2')}>
        <select
          value={appearance().theme}
          onChange={(e) => setAppearance({ theme: e.currentTarget.value as any })}
        >
          <option value={'dark'}>{tr('me6bb5689beec')}</option>
          <option value={'light'}>{tr('m99a7026172d4')}</option>
          <option value={'system'}>{tr('mbbc5e661e106')}</option>
        </select>
      </Field>
      <Field label={tr('ma5c6fb18c9af')}>
        <select
          value={appearance().accent}
          onChange={(e) => setAppearance({ accent: e.currentTarget.value as any })}
        >
          <option value={'purple'}>{tr('m8e0a1b0ada42')}</option>
          <option value={'blue'}>{tr('m16477688c0e0')}</option>
          <option value={'green'}>{tr('mba4788b226aa')}</option>
        </select>
      </Field>
      <Field label={tr('md4207c54a6bf')}>
        <input
          type="range"
          min="80"
          max="125"
          value={appearance().zoom}
          onInput={(e) => setAppearance({ zoom: +e.currentTarget.value })}
        />
      </Field>
      <Field label={tr('m3bce24cf9dd6')}>
        <input
          type="range"
          min="12"
          max="18"
          value={appearance().font}
          onInput={(e) => setAppearance({ font: +e.currentTarget.value })}
        />
      </Field>
      <label class="check-row">
        <input
          type="checkbox"
          checked={appearance().motion}
          onChange={(e) => setAppearance({ motion: e.currentTarget.checked })}
        />
        {tr('m1fd516a54881')}
      </label>
      <label class="check-row">
        <input
          type="checkbox"
          checked={appearance().contrast}
          onChange={(e) => setAppearance({ contrast: e.currentTarget.checked })}
        />
        {tr('m415a8336713e')}
      </label>
    </section>
  );
}
export function AdapterManager() {
  const [rows, { refetch }] = createResource<any[]>(() => command('adapter.list'));
  return (
    <section aria-label={tr('m4dc2f79e4aeb')}>
      <h3>{tr('m4dc2f79e4aeb')}</h3>
      <p>{tr('m2ebc37314db2')}</p>
      <For each={rows()}>
        {(a) => (
          <article>
            <strong>{a.name}</strong>
            <p>
              {a.status.state} · {a.status.signIn || tr('m7d3a45c23f13')} ·{' '}
              {a.verifiedFlags ? tr('mde49a11041c2') : tr('md290784b96f3')}
            </p>
            <button
              onClick={async () => {
                await act('adapter.inspect', { id: a.id });
                await refetch();
              }}
            >
              {tr('m07905be18482')}
              {a.name}
            </button>
            <button
              disabled={a.status.state === 'missing'}
              onClick={async () => {
                const r = await act('adapter.test', { id: a.id });
                if (r) notify(tr('mf5ab5e634ce0'));
              }}
            >
              {tr('m5bcf311b19d8')}
              {a.name}
            </button>
          </article>
        )}
      </For>
    </section>
  );
}
export function OperationsPanel() {
  const [data, { refetch }] = createResource(() => command('operations.status'));
  const [note, setNote] = createSignal(''),
    [interval, setInterval] = createSignal('off'),
    [retention, setRetention] = createSignal(7),
    [encrypted, setEncrypted] = createSignal(false);
  return (
    <section aria-label={tr('mdaf15b9739b8')}>
      <h3>{tr('mdaf15b9739b8')}</h3>
      <p>
        {tr('m3b2fe03e3689')}
        {data()?.queueDepth || 0}
        {tr('mbdecc2178e6d')}
        {data()?.active || 0}
        {tr('ma9a14d96a338')}
        {data()?.providerErrors || 0}
        {tr('m0f29ef3011d1')}
        {data()?.diskBytes || 0}
        {tr('m277089d91c0b')}
      </p>
      <button
        onClick={async () => {
          await refetch();
          setNote(tr('c3UpToDate'));
        }}
      >
        {tr('m6c761980b0c2')}
      </button>
      <button
        onClick={async () => {
          const r = await act('operations.integrity');
          if (r) notify(r.ok ? tr('mc7fd9a73feb7') : tr('m0bfa14a49490'));
        }}
      >
        {tr('m29cb41635ed7')}
      </button>
      <Field label={tr('m64fa16ca3c1e')}>
        <select value={interval()} onChange={(e) => setInterval(e.currentTarget.value)}>
          <option value={'off'}>{tr('mb4dc66dde806')}</option>
          <option value={'daily'}>{tr('m6f31304cdfd0')}</option>
          <option value={'weekly'}>{tr('m8850eced986e')}</option>
        </select>
      </Field>
      <Field label={tr('m2bb27baba5e4')}>
        <input
          type="number"
          min="1"
          max="30"
          value={retention()}
          onInput={(e) => setRetention(+e.currentTarget.value)}
        />
      </Field>
      <label>
        <input
          type="checkbox"
          checked={encrypted()}
          onChange={(e) => setEncrypted(e.currentTarget.checked)}
        />
        {tr('md28f06f2167a')}
      </label>
      <button
        onClick={async () => {
          await act('operations.schedule', {
            interval: interval(),
            retention: retention(),
            encrypted: encrypted(),
          });
          await refetch();
          setNote(tr('c3Saved'));
        }}
      >
        {tr('m7ba081b8c297')}
      </button>
      <span role="status">{note()}</span>
      <button
        onClick={async () => {
          await act('operations.backup');
          await refetch();
        }}
      >
        {tr('m26c8ceb8ca39')}
      </button>
      <For each={data()?.files}>
        {(name: string) => (
          <p>
            {name}{' '}
            <button
              onClick={async () => {
                const r = await act('operations.dryrun', { name });
                if (r) notify(tr('md5b1b79eb4b7'));
              }}
            >
              {tr('m8690597fde16')}
              {name}
            </button>
          </p>
        )}
      </For>
    </section>
  );
}
export function CompanionPanel() {
  const [devices, { refetch }] = createResource<any[]>(() => command('extension.devices')),
    [push, { refetch: refreshPush }] = createResource<any[]>(() => command('push.devices')),
    [code, setCode] = createSignal(''),
    [site, setSite] = createSignal(''),
    [install, setInstall] = createSignal<any>();
  onMount(() => {
    const listener = (e: Event) => {
      e.preventDefault();
      setInstall(e);
    };
    window.addEventListener('beforeinstallprompt', listener);
    onCleanup(() => window.removeEventListener('beforeinstallprompt', listener));
  });
  return (
    <section aria-label={tr('m3bb6a1786f8c')}>
      <details class="companion-details">
        <summary class="companion-summary">{tr('m3bb6a1786f8c')}</summary>
        <p>{tr('m9fbc9b4da2fe')}</p>
        <Show when={!install()}>
          <span class="soon-reason">{tr('soonNativeService')}</span>
        </Show>
        <button disabled={!install()} onClick={() => void install()?.prompt()}>
          {tr('m6ef786b6f4ee')}
        </button>
        <button
          onClick={async () => {
            const r = await act('extension.code');
            if (r) setCode(r.code);
          }}
        >
          {tr('m6eb224de1230')}
        </button>
        <Show when={code()}>
          <p>{tr('m708330351cb6')}</p>
          <output>{code()}</output>
        </Show>
        <Field label={tr('m2722c0f895d9')}>
          <input
            value={site()}
            onInput={(e) => setSite(e.currentTarget.value)}
            placeholder={tr('m50d7a905e304')}
          />
        </Field>
        <For each={devices()}>
          {(d) => (
            <article>
              <p>{d.id}</p>
              <button
                onClick={async () => {
                  await act('extension.grant', { id: d.id, origin: site(), allowed: true });
                  await refetch();
                }}
              >
                {tr('me163e981a3b6')}
                {d.id}
              </button>
              <For each={d.grants}>
                {(origin: string) => (
                  <p>
                    {origin}
                    <button
                      onClick={async () => {
                        await act('extension.grant', { id: d.id, origin, allowed: false });
                        await refetch();
                      }}
                    >
                      {tr('m6b6c7b43972a')}
                      {origin}
                    </button>
                  </p>
                )}
              </For>
              <button
                onClick={async () => {
                  await act('extension.revoke', { id: d.id });
                  await refetch();
                }}
              >
                {tr('mae4c706e1472')}
                {d.id}
              </button>
            </article>
          )}
        </For>
        <Show when={!('serviceWorker' in navigator) || !('PushManager' in window)}>
          <span class="soon-reason">{tr('soonNativeService')}</span>
        </Show>
        <button
          disabled={!('serviceWorker' in navigator) || !('PushManager' in window)}
          onClick={async () => {
            try {
              if (
                !('Notification' in window) ||
                (await Notification.requestPermission()) !== 'granted'
              ) {
                notify(tr('me1deecaeebcd'));
                return;
              }
              const key = await command('push.key');
              const sw = await navigator.serviceWorker.ready;
              const raw = atob(key.publicKey.replace(/-/g, '+').replace(/_/g, '/'));
              const sub = await sw.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)),
              });
              await act('push.subscribe', { ...sub.toJSON(), name: 'Browser device' });
              await refreshPush();
            } catch {
              notify(tr('me1deecaeebcd'));
            }
          }}
        >
          {tr('mea9e7160c9c3')}
        </button>
        <For each={push()}>
          {(d) => (
            <p>
              {d.name}
              <button onClick={() => void act('push.test', { id: d.id })}>
                {tr('mc1bea76e7c93')}
                {d.id}
              </button>
              <button
                onClick={async () => {
                  await act('push.revoke', { id: d.id });
                  await refreshPush();
                }}
              >
                {tr('mdbb99a7035f5')}
                {d.id}
              </button>
            </p>
          )}
        </For>
      </details>
    </section>
  );
}
export function MessagingPanel() {
  const [rows, { refetch }] = createResource<any[]>(() => command('messaging.list'));
  const [kind, setKind] = createSignal('telegram'),
    [agent, setAgent] = createSignal(''),
    [token, setToken] = createSignal(''),
    [senders, setSenders] = createSignal(''),
    [destination, setDestination] = createSignal(''),
    [enabled, setEnabled] = createSignal(false);
  return (
    <section aria-label={tr('m1c07d7e1b4f3')}>
      <h3>{tr('m1c07d7e1b4f3')}</h3>
      <p>{tr('m8f2131a719ac')}</p>
      <form
        class="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          await act('messaging.save', {
            kind: kind(),
            agentId: agent(),
            token: token(),
            allowed: senders()
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            destination: destination(),
            enabled: enabled(),
          });
          setToken('');
          await refetch();
        }}
      >
        <Field label={tr('m6e609e34bf5c')}>
          <select onChange={(e) => setKind(e.currentTarget.value)}>
            <option value={'telegram'}>{tr('m3f40462915a3')}</option>
            <option value={'slack'}>{tr('m877c3aec832c')}</option>
            <option value={'discord'}>{tr('me1ba4807a15d')}</option>
            <option value={'webhook'}>{tr('m9fd09dc33545')}</option>
          </select>
        </Field>
        <Field label={tr('m7af6335c8b68')}>
          <select required value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
            <option value="">{tr('mf7c0bf69c3cf')}</option>
            <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
          </select>
        </Field>
        <Field label={tr('mc3f3d76fdada')}>
          <input
            type="password"
            required
            value={token()}
            onInput={(e) => setToken(e.currentTarget.value)}
          />
        </Field>
        <Field label={tr('m4102eef21c92')}>
          <input required value={senders()} onInput={(e) => setSenders(e.currentTarget.value)} />
        </Field>
        <Field label={tr('mead5fc806e40')}>
          <input value={destination()} onInput={(e) => setDestination(e.currentTarget.value)} />
        </Field>
        <label>
          <input
            type="checkbox"
            checked={enabled()}
            onChange={(e) => setEnabled(e.currentTarget.checked)}
          />
          {tr('me4fa33f4f309')}
        </label>
        <button>{tr('m619dbf0a78bf')}</button>
      </form>
      <For each={rows()}>
        {(r) => (
          <article>
            <p>
              {r.kind} · {r.state} · {r.realService}
            </p>
            <button onClick={() => void act('messaging.test', { id: r.id })}>
              {tr('m98684a405f8a')}
              {r.id}
            </button>
            <button disabled={!r.enabled} onClick={() => void act('messaging.poll', { id: r.id })}>
              {tr('m1a2303ede074')}
              {r.id}
            </button>
            <button
              onClick={async () => {
                await act('messaging.delete', { id: r.id });
                await refetch();
              }}
            >
              {tr('m0538f609d959')}
              {r.id}
            </button>
          </article>
        )}
      </For>
    </section>
  );
}
