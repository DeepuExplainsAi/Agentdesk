import { createSignal, Show, For, type JSX } from 'solid-js';
import { identity, authState, authRequest, connect, notify, snapshot, setSnapshot } from '../api';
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
              <strong>AgentDesk</strong>
            </div>
            <h2>
              {authState().setupRequired
                ? 'Create owner account'
                : invite()
                  ? 'Accept invitation'
                  : 'Sign in to AgentDesk'}
            </h2>
            <p>Private workspace · Email and password</p>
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
                Email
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
                Password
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
              <p>At least 12 characters. No default password.</p>
              <Show when={error()}>
                <p role="alert">{error()}</p>
              </Show>
              <button class="primary" disabled={busy() || authState().loading}>
                {busy()
                  ? 'Please wait…'
                  : authState().setupRequired
                    ? 'Create owner'
                    : invite()
                      ? 'Join workspace'
                      : 'Sign in'}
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
    <section class="settings-group">
      <h3>Account</h3>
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
            notify('Password changed. Other sessions signed out.');
          } catch (e: any) {
            notify(e.message);
          }
        }}
      >
        <label>
          Current password
          <input
            type="password"
            autocomplete="current-password"
            required
            value={current()}
            onInput={(e) => setCurrent(e.currentTarget.value)}
          />
        </label>
        <label>
          New password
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
        <button class="subtle">Change password</button>
      </form>
      <button
        class="subtle"
        onClick={async () => {
          await authRequest('logout');
          setSnapshot(undefined);
          await connect();
        }}
      >
        Sign out
      </button>
    </section>
  );
}
export function Ownership(props: { auditOnly?: boolean }) {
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
    const body = await r.json();
    if (!r.ok) throw new Error(body.error);
    return body.result;
  };
  const load = async () => {
    try {
      setData(await team('list'));
    } catch (e: any) {
      notify(e.message);
    }
  };
  return (
    <section class="ownership">
      <h2>{props.auditOnly ? 'Audit log' : 'Members and access'}</h2>
      <Show
        when={admin()}
        fallback={
          <p>
            Your role is {identity()?.role}. An administrator manages membership and audit records.
          </p>
        }
      >
        <button class="subtle" onClick={load}>
          Refresh {props.auditOnly ? 'audit log' : 'members'}
        </button>
        <Show when={!props.auditOnly}>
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
            <h3>Invite by link</h3>
            <p>Single use · expires in 24 hours. No email is sent. Share privately.</p>
            <label>
              Invitation email
              <input
                type="email"
                required
                value={email()}
                onInput={(e) => setEmail(e.currentTarget.value)}
              />
            </label>
            <label>
              Invitation role
              <select value={role()} onChange={(e) => setRole(e.currentTarget.value)}>
                <Show when={identity()?.role === 'owner'}>
                  <option value="admin">admin</option>
                </Show>
                <option>member</option>
                <option>read-only</option>
              </select>
            </label>
            <fieldset>
              <legend>Allowed agents</legend>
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
            <button class="primary">Create invitation link</button>
          </form>
          <Show when={link()}>
            <label>
              Private invitation link
              <input readonly value={link()} />
            </label>
            <button
              class="subtle"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link());
                  notify('Invitation copied');
                } catch {
                  notify('Select and copy the invitation link.');
                }
              }}
            >
              Copy invitation
            </button>
          </Show>
          <For each={data()?.users}>
            {(u: any) => (
              <article class="settings-group">
                <strong>{u.email}</strong>
                <p>
                  {u.role} · {u.agentIds.length} explicit agent grants
                </p>
                <Show
                  when={
                    u.id !== identity()?.id &&
                    u.role !== 'owner' &&
                    (identity()?.role === 'owner' || u.role !== 'admin')
                  }
                >
                  <label>
                    Role for {u.email}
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
                        <option>admin</option>
                      </Show>
                      <option>member</option>
                      <option>read-only</option>
                    </select>
                  </label>
                  <fieldset>
                    <legend>Agent access for {u.email}</legend>
                    <For each={snapshot()?.agents}>
                      {(a) => (
                        <label>
                          <input
                            type="checkbox"
                            checked={u.agentIds.includes(a.id)}
                            onChange={async (e) => {
                              try {
                                await team('update', {
                                  ...u,
                                  disabled: false,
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
                        notify('Account disabled and sessions revoked');
                      } catch (e: any) {
                        notify(e.message);
                      }
                    }}
                  >
                    Disable {u.email}
                  </button>
                </Show>
              </article>
            )}
          </For>
        </Show>
        <h3>Recent audit records</h3>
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
    </section>
  );
}
