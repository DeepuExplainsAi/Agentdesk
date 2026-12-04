import { createSignal, createResource, For, Show, onCleanup } from 'solid-js';
import { command, act, snapshot, notify, identity } from '../api';
import { Field, Modal } from './UI';
import { downloadText } from './Depth';
export function Customers() {
  const [query, setQuery] = createSignal(''),
    [editing, setEditing] = createSignal<any>(),
    [name, setName] = createSignal(''),
    [email, setEmail] = createSignal(''),
    [notes, setNotes] = createSignal(''),
    [tags, setTags] = createSignal('');
  const [rows, { refetch }] = createResource(query, (q) => command('customer.list', { query: q }));
  const edit = (row: any = {}) => {
    setName(row.name || '');
    setEmail(row.email || '');
    setNotes(row.notes || '');
    setTags(row.tags?.join(', ') || '');
    setEditing(row);
  };
  return (
    <div class="page-content depth-page">
      <h1>Customers</h1>
      <p>Local customer records only. No payment or external customer synchronization.</p>
      <div class="crm-actions">
        <input
          aria-label="Search customers"
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <button onClick={() => edit()}>New customer</button>
        <button
          onClick={async () => {
            const r = await act('customer.csv');
            if (r) downloadText('customers.csv', r.csv, 'text/csv');
          }}
        >
          Export customers CSV
        </button>
      </div>
      <Field label="Import customers CSV">
        <input
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const field = e.currentTarget;
            try {
              const f = field.files?.[0];
              if (f) {
                if (f.size > 1000000) throw Error('CSV exceeds 1MB');
                await act('customer.csv', { csv: await f.text() });
                await refetch();
              }
            } catch (e: any) {
              notify(e.message);
            } finally {
              field.value = '';
            }
          }}
        />
      </Field>
      <p>{rows()?.length || 0} customers</p>
      <For each={rows()}>
        {(r) => (
          <article class="setting-row">
            <span>
              <strong>{r.name}</strong>
              <small>
                {r.email} · {r.tags.join(', ')}
              </small>
              <small>{r.notes}</small>
            </span>
            <button onClick={() => edit(r)}>Edit {r.name}</button>
            <button
              onClick={async () => {
                await act('customer.delete', { id: r.id });
                await refetch();
              }}
            >
              Delete {r.name}
            </button>
          </article>
        )}
      </For>
      <Show when={editing()}>
        <Modal
          title={editing()?.id ? 'Edit customer' : 'New customer'}
          onClose={() => setEditing(undefined)}
        >
          <form
            class="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await act('customer.save', {
                id: editing()?.id,
                name: name(),
                email: email(),
                notes: notes(),
                tags: tags()
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              });
              if (r) {
                setEditing(undefined);
                await refetch();
              }
            }}
          >
            <Field label="Customer name">
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label="Customer email">
              <input
                type="email"
                value={email()}
                onInput={(e) => setEmail(e.currentTarget.value)}
              />
            </Field>
            <Field label="Customer notes">
              <textarea value={notes()} onInput={(e) => setNotes(e.currentTarget.value)} />
            </Field>
            <Field label="Customer tags">
              <input value={tags()} onInput={(e) => setTags(e.currentTarget.value)} />
            </Field>
            <button>Save customer</button>
          </form>
        </Modal>
      </Show>
    </div>
  );
}
export function MailPage() {
  const [data, { refetch }] = createResource(() => command('depth.list'));
  const [configure, setConfigure] = createSignal(false),
    [compose, setCompose] = createSignal(false),
    [selected, setSelected] = createSignal<any>(),
    [folder, setFolder] = createSignal('INBOX'),
    [host, setHost] = createSignal(''),
    [imap, setImap] = createSignal(993),
    [smtp, setSmtp] = createSignal(465),
    [user, setUser] = createSignal(''),
    [password, setPassword] = createSignal(''),
    [tls, setTls] = createSignal(true),
    [to, setTo] = createSignal(''),
    [subject, setSubject] = createSignal(''),
    [body, setBody] = createSignal(''),
    [draft, setDraft] = createSignal<string>(),
    [agent, setAgent] = createSignal(''),
    [template, setTemplate] = createSignal('');
  let timer: ReturnType<typeof setTimeout> | undefined,
    chain = Promise.resolve<any>(undefined);
  const save = () => {
    const value = { to: to(), subject: subject(), text: body() };
    chain = chain
      .catch(() => {})
      .then(async () => {
        const r = await command('mail.draft', { ...value, id: draft() });
        setDraft(r.id);
        return r;
      });
    return chain;
  };
  const changed = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void save().catch((e: any) => notify(e.message)), 600);
  };
  const closeCompose = async () => {
    clearTimeout(timer);
    try {
      await save();
      await refetch();
      setCompose(false);
    } catch (e: any) {
      notify(e.message);
    }
  };
  onCleanup(() => {
    clearTimeout(timer);
  });
  const run = async (c: string, v: unknown = {}) => {
    const r = await act(c, v);
    await refetch();
    return r;
  };
  return (
    <div class="page-content depth-page">
      <h1>Email</h1>
      <p>
        IMAP / SMTP · local protocol-fixture tested; real servers untested. Plain-text reader only.
        Secrets encrypted at rest.
      </p>
      <button onClick={() => setConfigure(true)}>Mail connection</button>
      <button disabled={!data()?.mailStatus?.[0]?.configured} onClick={() => void run('mail.sync')}>
        Sync mailbox
      </button>
      <button
        onClick={() => {
          setDraft(undefined);
          setTo('');
          setSubject('');
          setBody('');
          setCompose(true);
        }}
      >
        Compose email
      </button>
      <nav class="library-nav">
        <For each={data()?.mailFolders}>
          {(f) => (
            <button aria-pressed={folder() === f.name} onClick={() => setFolder(f.name)}>
              {f.name}
            </button>
          )}
        </For>
      </nav>
      <For each={data()?.mailMessages?.filter((m: any) => m.folder === folder())}>
        {(m) => (
          <button
            class="provider-list-row"
            aria-pressed={selected()?.id === m.id}
            onClick={() => setSelected(m)}
          >
            <span>
              <strong>{m.subject}</strong>
              <small>{m.from}</small>
            </span>
          </button>
        )}
      </For>
      <h3>Drafts</h3>
      <For each={data()?.mailDrafts?.filter((d: any) => !d.sentAt)}>
        {(d) => (
          <button
            onClick={() => {
              setDraft(d.id);
              setTo(d.to);
              setSubject(d.subject);
              setBody(d.text);
              setCompose(true);
            }}
          >
            {d.subject || 'Untitled draft'}
          </button>
        )}
      </For>
      <Show when={selected()}>
        <article>
          <h2>{selected().subject}</h2>
          <pre class="mail-plain">{selected().raw}</pre>
          <Field label="Reply suggestion model">
            <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
              <option value="">Choose agent</option>
              <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
            </select>
          </Field>
          <button
            disabled={!agent()}
            onClick={async () => {
              const r = await run('mail.suggest', { id: selected().id, agentId: agent() });
              if (r) {
                setDraft(undefined);
                setTo(selected().from.replace(/^.*<([^>]+)>.*$/, '$1'));
                setSubject('Re: ' + selected().subject);
                setBody(r.text);
                setCompose(true);
              }
            }}
          >
            Suggest reply (never sends)
          </button>
        </article>
      </Show>
      <Show when={configure()}>
        <Modal title="Mail connection" onClose={() => setConfigure(false)}>
          <form
            class="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await run('mail.configure', {
                host: host(),
                imapPort: imap(),
                smtpPort: smtp(),
                user: user(),
                password: password(),
                tls: tls(),
              });
              if (r) {
                setPassword('');
                setConfigure(false);
              }
            }}
          >
            <Field label="Mail host">
              <input required value={host()} onInput={(e) => setHost(e.currentTarget.value)} />
            </Field>
            <Field label="IMAP port">
              <input
                type="number"
                required
                min="1"
                max="65535"
                value={imap()}
                onInput={(e) => setImap(+e.currentTarget.value)}
              />
            </Field>
            <Field label="SMTP port">
              <input
                type="number"
                required
                min="1"
                max="65535"
                value={smtp()}
                onInput={(e) => setSmtp(+e.currentTarget.value)}
              />
            </Field>
            <Field label="Mail username">
              <input
                required
                type="email"
                value={user()}
                onInput={(e) => setUser(e.currentTarget.value)}
              />
            </Field>
            <Field label="Mail password">
              <input
                required
                type="password"
                value={password()}
                onInput={(e) => setPassword(e.currentTarget.value)}
              />
            </Field>
            <label>
              <input
                type="checkbox"
                checked={tls()}
                onChange={(e) => setTls(e.currentTarget.checked)}
              />{' '}
              Verified TLS (required except opted-in local fixtures)
            </label>
            <button>Save encrypted mail connection</button>
          </form>
        </Modal>
      </Show>
      <Show when={compose()}>
        <Modal title="Compose email" onClose={() => void closeCompose()}>
          <form
            class="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              clearTimeout(timer);
              try {
                const d = await save();
                const r = await run('mail.send', { id: d.id });
                if (r) setCompose(false);
              } catch (e: any) {
                notify(e.message);
              }
            }}
          >
            <Field label="Email recipient">
              <input
                required
                type="email"
                value={to()}
                onInput={(e) => {
                  setTo(e.currentTarget.value);
                  changed();
                }}
              />
            </Field>
            <Field label="Email subject">
              <input
                required
                value={subject()}
                onInput={(e) => {
                  setSubject(e.currentTarget.value);
                  changed();
                }}
              />
            </Field>
            <Field label="Email body">
              <textarea
                required
                value={body()}
                onInput={(e) => {
                  setBody(e.currentTarget.value);
                  changed();
                }}
              />
            </Field>
            <button type="button" onClick={() => void closeCompose()}>
              Save draft
            </button>
            <button disabled={!data()?.mailStatus?.[0]?.configured}>Send email</button>
            <Field label="Mail template name">
              <input value={template()} onInput={(e) => setTemplate(e.currentTarget.value)} />
            </Field>
            <button
              type="button"
              disabled={!template().trim() || !body().trim()}
              onClick={() => void run('mail.template', { name: template(), text: body() })}
            >
              Save mail template
            </button>
            <For each={data()?.mailTemplates}>
              {(t) => (
                <button
                  type="button"
                  onClick={() => {
                    setBody(t.text);
                    changed();
                  }}
                >
                  Use {t.name}
                </button>
              )}
            </For>
          </form>
        </Modal>
      </Show>
    </div>
  );
}
export function LocalCatalog() {
  const [rows, { refetch }] = createResource(() => command('catalog.list'));
  return (
    <section>
      <h2>Versioned local catalog</h2>
      <p>
        Catalog integrity is pinned by a bundled SHA-256 file, not an external publisher signature.
        Updates refuse modified local content.
      </p>
      <For each={rows()}>
        {(r: any) => (
          <div class="setting-row">
            <span>
              <strong>
                {r.name} · v{r.version}
              </strong>
              <small>{r.installed ? 'Installed v' + r.installed.version : 'Not installed'}</small>
            </span>
            <button
              onClick={async () => {
                await act('catalog.install', { id: r.id });
                await refetch();
              }}
            >
              {r.installed ? 'Update' : 'Install'} {r.name}
            </button>
            <Show when={r.installed}>
              <button
                onClick={async () => {
                  await act('catalog.uninstall', { id: r.id });
                  await refetch();
                }}
              >
                Uninstall {r.name}
              </button>
            </Show>
          </div>
        )}
      </For>
    </section>
  );
}
