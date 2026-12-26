import { endSessionAfter } from '../browserFailedMessages';
import { clearQuestionDraftsInTab } from '../question-drafts';
import { t as tr, label as displayLabel } from '../i18n';
import { createSignal, Show, For, type JSX } from 'solid-js';
import { identity, authState, authRequest, connect, notify, snapshot, setSnapshot } from '../api';
import { logRequest } from '../net-log';
import Logo from '../assets/Logo';
export function AuthGate(props: { children: JSX.Element }) {
  const [email, setEmail] = createSignal('');
  const [password, setPassword] = createSignal('');
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal('');
  const invite = () => new URLSearchParams(location.search).get('invite');
  return (
    <Show
      when={identity()}
      fallback={
        <main class="onboarding">
          <section class="onboarding-auth">
            <div class="auth-brand">
              <span class="auth-logo">
                <Logo />
              </span>
              <strong>{tr('m5b6a58f5aedb')}</strong>
            </div>
            <h2>
              {authState().setupRequired
                ? tr('m75d8201c860a')
                : invite()
                  ? tr('m7e17aadc3039')
                  : tr('macbd0fe4beff')}
            </h2>
            <p>{tr('m8c58ef470309')}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError('');
                try {
                  await authRequest(
                    authState().setupRequired ? 'setup' : invite() ? 'accept' : 'login',
                    { email: email(), password: password(), token: invite() },
                  );
                  if (invite()) history.replaceState({}, '', location.pathname);
                  await connect();
                } catch (e: any) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                {tr('m969ccbd3cf63')}
                <input
                  type="email"
                  autocomplete="username"
                  required
                  maxlength="254"
                  value={email()}
                  onInput={(e) => setEmail(e.currentTarget.value)}
                />
              </label>
              <label>
                {tr('me7cf3ef4f17c')}
                <input
                  type="password"
                  autocomplete={authState().setupRequired ? 'new-password' : 'current-password'}
                  required
                  minlength="12"
                  maxlength="256"
                  value={password()}
                  onInput={(e) => setPassword(e.currentTarget.value)}
                />
              </label>
              <p>{tr('mff9b673fca13')}</p>
              <Show when={error()}>
                <p role="alert">{error()}</p>
              </Show>
              <button class="primary" disabled={busy() || authState().loading}>
                {busy()
                  ? tr('m4660a983366f')
                  : authState().setupRequired
                    ? tr('mf3d579b55aff')
                    : invite()
                      ? tr('m5bc5bd172d1c')
                      : tr('mbfd402b2f6f3')}
              </button>
            </form>
          </section>
        </main>
      }
    >
      {props.children}
    </Show>
  );
}
export function AccountSettings() {
  const [current, setCurrent] = createSignal(''),
    [password, setPassword] = createSignal('');
  return (
    <section class="settings-group account-group">
      <h3>{tr('m7e1b0d5641f2')}</h3>
      <p>
        {identity()?.email} · {identity()?.role}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await authRequest('password', { currentPassword: current(), password: password() });
            setCurrent('');
            setPassword('');
            notify(tr('mb7d11472a4c2'));
          } catch (e: any) {
            notify(e.message);
          }
        }}
      >
        <label>
          {tr('m72ed2bd767ce')}
          <input
            type="password"
            autocomplete="current-password"
            required
            value={current()}
            onInput={(e) => setCurrent(e.currentTarget.value)}
          />
        </label>
        <label>
          {tr('m3dd9df4441fb')}
          <input
            type="password"
            autocomplete="new-password"
            minlength="12"
            maxlength="256"
            required
            value={password()}
            onInput={(e) => setPassword(e.currentTarget.value)}
          />
        </label>
        <button class="subtle" disabled={!current() || !password()}>
          {tr('m3f9c991f63a9')}
        </button>
        <Show when={!current() || !password()}>
          <span class="soon-reason">{tr('c3NeedPasswords')}</span>
        </Show>
        <button
          type="button"
          class="subtle"
          onClick={async () => {
            await endSessionAfter(() => authRequest('logout'));
            clearQuestionDraftsInTab();
            setSnapshot(undefined);
            await connect();
          }}
        >
          {tr('m48f0d3d397d4')}
        </button>
      </form>
    </section>
  );
}
export function Ownership(props: { auditOnly?: boolean; view?: 'members' | 'permissions' }) {
  const [data, setData] = createSignal<any>();
  const [email, setEmail] = createSignal('');
  const [role, setRole] = createSignal('member');
  const [grants, setGrants] = createSignal<string[]>([]);
  const [link, setLink] = createSignal('');
  const admin = () => ['owner', 'admin'].includes(identity()?.role || '');
  const team = async (action: string, input: any = {}) => {
    const r = await fetch('/api/team/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': authState().csrf || '' },
      body: JSON.stringify(input),
    });
    logRequest('request', 'team.' + action, String(r.status));
    const body = await r.json();
    if (!r.ok) throw new Error(body.error);
    return body.result;
  };
  const [refreshNote, setRefreshNote] = createSignal('');
  const load = async () => {
    try {
      setData(await team('list'));
      return true;
    } catch (e: any) {
      notify(e.message);
      return false;
    }
  };
  // A refresh that finds the same members still reports its result, as Integrations does. The
  // time and the check count make each result new on screen: a repeat with the same text
  // changes nothing visible.
  let refreshChecks = 0;
  const refresh = async () => {
    if (!(await load())) return;
    refreshChecks++;
    setRefreshNote(
      [
        tr('c3UpToDate'),
        new Date().toLocaleTimeString(),
        tr('m4b9e2d7a1c35', { n: refreshChecks }),
      ].join(' · '),
    );
  };
  return (
    <section class={props.auditOnly ? 'ownership audit-only' : 'ownership'}>
      <h2>
        {props.auditOnly
          ? tr('me4d36f9a4e22')
          : props.view === 'permissions'
            ? displayLabel('Permissions')
            : tr('m5982e4a152c9')}
      </h2>
      <Show
        when={admin()}
        fallback={
          <p>
            {tr('mcf9c60d614e6')}
            {identity()?.role}
            {tr('m907c0b112c01')}
          </p>
        }
      >
        <button class="subtle" onClick={refresh}>
          {tr('m6230f7a0536b')}
          {props.auditOnly ? tr('m83825da33d61') : tr('m17373ca1c763')}
        </button>
        <span role="status">{refreshNote()}</span>
        <Show when={!props.auditOnly}>
          <Show when={props.view !== 'permissions'}>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const result = await team('invite', {
                    email: email(),
                    role: role(),
                    agentIds: grants(),
                  });
                  setLink(location.origin + '/?invite=' + result.token);
                  await load();
                } catch (e: any) {
                  notify(e.message);
                }
              }}
            >
              <h3>{tr('mfd0c1f55fb90')}</h3>
              <p>{tr('mbe2d1f3d0425')}</p>
              <label>
                {tr('m6dd1f32b413f')}
                <input
                  type="email"
                  required
                  value={email()}
                  onInput={(e) => setEmail(e.currentTarget.value)}
                />
              </label>
              <label>
                {tr('m6e2f67157a27')}
                <select value={role()} onChange={(e) => setRole(e.currentTarget.value)}>
                  <Show when={identity()?.role === 'owner'}>
                    <option value="admin">{tr('m8c6976e5b541')}</option>
                  </Show>
                  <option value={'member'}>{tr('me31ab643c44f')}</option>
                  <option value={'read-only'}>{tr('m4fed3970dcc0')}</option>
                </select>
              </label>
              <fieldset>
                <legend>{tr('mab33e0e83e79')}</legend>
                <For each={snapshot()?.agents}>
                  {(a) => (
                    <label>
                      <input
                        type="checkbox"
                        checked={grants().includes(a.id)}
                        onChange={(e) =>
                          setGrants(
                            e.currentTarget.checked
                              ? [...grants(), a.id]
                              : grants().filter((id) => id !== a.id),
                          )
                        }
                      />
                      {a.name}
                    </label>
                  )}
                </For>
              </fieldset>
              <button class="primary" disabled={!email().trim()}>
                {tr('m7ca8e79a8334')}
              </button>
              <Show when={!email().trim()}>
                <span class="soon-reason">{tr('c3NeedEmail')}</span>
              </Show>
            </form>
            <Show when={link()}>
              <label>
                {tr('m589119aeae8a')}
                <input readonly value={link()} />
              </label>
              <button
                class="subtle"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link());
                    notify(tr('ma4c64c220f74'));
                  } catch {
                    notify(tr('m6e64a0541b31'));
                  }
                }}
              >
                {tr('m74554e40cdde')}
              </button>
            </Show>
          </Show>
          <For each={data()?.users}>
            {(u: any) => (
              <article class="settings-group">
                <strong>{u.email}</strong>
                <p>
                  {u.role} · {u.agentIds.length}
                  {tr('mecea81cecc37')}
                </p>
                <Show
                  when={
                    u.id !== identity()?.id &&
                    u.role !== 'owner' &&
                    (identity()?.role === 'owner' || u.role !== 'admin')
                  }
                >
                  <label>
                    {tr('m4aea0649cf37')}
                    {u.email}
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        try {
                          await team('update', {
                            ...u,
                            role: e.currentTarget.value,
                            disabled: false,
                          });
                          await load();
                        } catch (e: any) {
                          notify(e.message);
                        }
                      }}
                    >
                      <Show when={identity()?.role === 'owner'}>
                        <option value={'admin'}>{tr('m8c6976e5b541')}</option>
                      </Show>
                      <option value={'member'}>{tr('me31ab643c44f')}</option>
                      <option value={'read-only'}>{tr('m4fed3970dcc0')}</option>
                    </select>
                  </label>
                  <fieldset>
                    <legend>
                      {tr('m352c20cc6695')}
                      {u.email}
                    </legend>
                    <For each={snapshot()?.agents}>
                      {(a) => (
                        <label>
                          <input
                            type="checkbox"
                            checked={
                              (u.agentAccess?.[a.id] ??
                                (u.role === 'admin'
                                  ? 'manage'
                                  : u.agentIds.includes(a.id)
                                    ? u.role === 'read-only'
                                      ? 'view'
                                      : 'chat'
                                    : 'none')) !== 'none'
                            }
                            onChange={async (e) => {
                              try {
                                await team('update', {
                                  ...u,
                                  disabled: false,
                                  agentAccess: {
                                    ...u.agentAccess,
                                    [a.id]: e.currentTarget.checked
                                      ? u.role === 'admin'
                                        ? 'manage'
                                        : u.role === 'read-only'
                                          ? 'view'
                                          : 'chat'
                                      : 'none',
                                  },
                                  agentIds: e.currentTarget.checked
                                    ? [...u.agentIds, a.id]
                                    : u.agentIds.filter((id: string) => id !== a.id),
                                });
                                await load();
                              } catch (e: any) {
                                notify(e.message);
                              }
                            }}
                          />
                          {a.name}
                          <select
                            aria-label={tr('m7cedc473ccc5', { v0: a.name })}
                            value={
                              u.agentAccess?.[a.id] ??
                              (u.role === 'admin'
                                ? 'manage'
                                : u.agentIds.includes(a.id)
                                  ? u.role === 'read-only'
                                    ? 'view'
                                    : 'chat'
                                  : 'none')
                            }
                            onChange={async (e) => {
                              const level = e.currentTarget.value;
                              try {
                                await team('update', {
                                  ...u,
                                  disabled: false,
                                  agentAccess: { ...u.agentAccess, [a.id]: level },
                                  agentIds:
                                    level === 'none'
                                      ? u.agentIds.filter((id: string) => id !== a.id)
                                      : [...new Set([...u.agentIds, a.id])],
                                });
                                await load();
                              } catch (error: any) {
                                notify(error.message);
                              }
                            }}
                          >
                            <option value="none">{tr('m9b1f0823459d')}</option>
                            <option value="view">{tr('m9b4c6c8590e9')}</option>
                            <Show when={u.role !== 'read-only'}>
                              <option value="chat">{tr('m460b3a7da007')}</option>
                              <option value="manage">{tr('m5a23444828db')}</option>
                            </Show>
                          </select>
                        </label>
                      )}
                    </For>
                  </fieldset>
                  <button
                    class="subtle"
                    onClick={async () => {
                      try {
                        await team('update', { ...u, disabled: true });
                        await load();
                        notify(tr('m5d9b34bbd26f'));
                      } catch (e: any) {
                        notify(e.message);
                      }
                    }}
                  >
                    {tr('m91c787a1204d')}
                    {u.email}
                  </button>
                </Show>
              </article>
            )}
          </For>
        </Show>
        <Show when={props.view !== 'permissions'}>
          <h3>{tr('m694d0d902369')}</h3>
          <Show when={!data()?.audit?.length}>
            <p>{tr('r24kAuditEmpty')}</p>
          </Show>
          <For each={data()?.audit}>
            {(r: any) => (
              <div class="settings-group">
                <strong>{r.action}</strong>
                <p>
                  {new Date(r.created_at).toLocaleString()} · {r.actor} · {r.target} · {r.outcome}
                </p>
              </div>
            )}
          </For>
        </Show>
      </Show>
    </section>
  );
}
