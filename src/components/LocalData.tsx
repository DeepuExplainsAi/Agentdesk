import { t as tr } from '../i18n';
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
      <h1>{tr('maabe76f1f4ec')}</h1>
      <p>{tr('m1cc94b3c5f75')}</p>
      <div class="crm-actions">
        <input
          aria-label={tr('mc3d89ed9176e')}
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <button onClick={() => edit()}>{tr('m403db2b935d8')}</button>
        <button
          onClick={async () => {
            const r = await act('customer.csv');
            if (r) downloadText('customers.csv', r.csv, 'text/csv');
          }}
        >
          {tr('m22c272637658')}
        </button>
      </div>
      <Field label={tr('ma4d1d9c18ea9')}>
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
      <p>
        {rows()?.length || 0}
        {tr('m72be68e517ac')}
      </p>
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
            <button onClick={() => edit(r)}>
              {tr('m4a683d9ac9f3')}
              {r.name}
            </button>
            <button
              onClick={async () => {
                await act('customer.delete', { id: r.id });
                await refetch();
              }}
            >
              {tr('m85941fb9c992')}
              {r.name}
            </button>
          </article>
        )}
      </For>
      <Show when={editing()}>
        <Modal
          title={editing()?.id ? tr('m0a8f082edb6f') : tr('m403db2b935d8')}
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
            <Field label={tr('m560fe7530e9c')}>
              <input required value={name()} onInput={(e) => setName(e.currentTarget.value)} />
            </Field>
            <Field label={tr('mfb326abd8a99')}>
              <input
                type="email"
                value={email()}
                onInput={(e) => setEmail(e.currentTarget.value)}
              />
            </Field>
            <Field label={tr('m0d40589dc78c')}>
              <textarea value={notes()} onInput={(e) => setNotes(e.currentTarget.value)} />
            </Field>
            <Field label={tr('m27f28182d716')}>
              <input value={tags()} onInput={(e) => setTags(e.currentTarget.value)} />
            </Field>
            <button>{tr('md993fbd08571')}</button>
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
    [template, setTemplate] = createSignal(''),
    [tagFilter, setTagFilter] = createSignal(''),
    [tags, setTags] = createSignal(''),
    [ruleField, setRuleField] = createSignal('subject'),
    [ruleMatch, setRuleMatch] = createSignal(''),
    [ruleTag, setRuleTag] = createSignal('');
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
    <div class="page-content depth-page" data-mail="true">
      <h1>{tr('m969ccbd3cf63')}</h1>
      <p>{tr('m01573b1b5aae')}</p>
      <button onClick={() => setConfigure(true)}>{tr('m77963278016b')}</button>
      <button disabled={!data()?.mailStatus?.[0]?.configured} onClick={() => void run('mail.sync')}>
        {tr('m93a8c8e26f2a')}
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
        {tr('m6589a9896f9c')}
      </button>
      <section class="mail-rules" aria-label={tr('r11MailRules')}>
        <h2>{tr('r11MailRules')}</h2>
        <p>{tr('r11MailRulesHelp')}</p>
        <form
          class="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run('mail.rule', { field: ruleField(), contains: ruleMatch(), tag: ruleTag() })
            ) {
              setRuleMatch('');
              setRuleTag('');
            }
          }}
        >
          <Field label={tr('r11RuleField')}>
            <select value={ruleField()} onChange={(e) => setRuleField(e.currentTarget.value)}>
              <option value="subject">{tr('r11Subject')}</option>
              <option value="from">{tr('r11Sender')}</option>
            </select>
          </Field>
          <Field label={tr('r11Contains')}>
            <input
              required
              maxLength={200}
              value={ruleMatch()}
              onInput={(e) => setRuleMatch(e.currentTarget.value)}
            />
          </Field>
          <Field label={tr('r11Tag')}>
            <input
              required
              maxLength={40}
              value={ruleTag()}
              onInput={(e) => setRuleTag(e.currentTarget.value)}
            />
          </Field>
          <button type="submit">{tr('r11SaveRule')}</button>
        </form>
        <For each={data()?.mailRules}>
          {(r) => (
            <div class="setting-row">
              <span>
                {r.field}: {r.contains} → {r.tag}
              </span>
              <button onClick={() => void run('mail.ruledelete', { id: r.id })}>
                {tr('r11DeleteRule')}
              </button>
            </div>
          )}
        </For>
        <Field label={tr('r11FilterTag')}>
          <input value={tagFilter()} onInput={(e) => setTagFilter(e.currentTarget.value)} />
        </Field>
      </section>
      <div class="mail-workspace">
        <nav class="library-nav mail-folders">
          <For each={data()?.mailFolders}>
            {(f) => (
              <button aria-pressed={folder() === f.name} onClick={() => setFolder(f.name)}>
                {f.name}
              </button>
            )}
          </For>
        </nav>
        <div class="mail-message-list">
          <For
            each={data()?.mailMessages?.filter(
              (m: any) => m.folder === folder() && (!tagFilter() || m.tags?.includes(tagFilter())),
            )}
          >
            {(m) => (
              <button
                class="provider-list-row"
                aria-pressed={selected()?.id === m.id}
                onClick={() => {
                  setSelected(m);
                  setTags((m.tags || []).join(', '));
                }}
              >
                <span>
                  <strong>{m.subject}</strong>
                  <small>{m.from}</small>
                  <small>{(m.tags || []).join(', ')}</small>
                </span>
              </button>
            )}
          </For>
          <h3>{tr('mf592e6a4db3c')}</h3>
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
                {d.subject || tr('mde75377521da')}
              </button>
            )}
          </For>
        </div>
        <div class="mail-reader-pane">
          <Show when={selected()}>
            <article>
              <h2>{selected().subject}</h2>
              <pre class="mail-plain">{selected().raw}</pre>
              <Field label={tr('r11MailTags')}>
                <input value={tags()} onInput={(e) => setTags(e.currentTarget.value)} />
              </Field>
              <button
                onClick={async () => {
                  const row = await run('mail.tags', {
                    id: selected().id,
                    tags: tags()
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean),
                  });
                  if (row) setSelected(row);
                }}
              >
                {tr('r11SaveTags')}
              </button>
              <Field label={tr('m5a8718be2e5e')}>
                <select value={agent()} onChange={(e) => setAgent(e.currentTarget.value)}>
                  <option value="">{tr('mf7c0bf69c3cf')}</option>
                  <For each={snapshot()?.agents}>
                    {(a) => <option value={a.id}>{a.name}</option>}
                  </For>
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
                {tr('me62e95baf7f6')}
              </button>
            </article>
          </Show>
        </div>
      </div>
      <Show when={configure()}>
        <Modal title={tr('m77963278016b')} onClose={() => setConfigure(false)}>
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
            <Field label={tr('m07206c7e5424')}>
              <input required value={host()} onInput={(e) => setHost(e.currentTarget.value)} />
            </Field>
            <Field label={tr('m7df335223c7e')}>
              <input
                type="number"
                required
                min="1"
                max="65535"
                value={imap()}
                onInput={(e) => setImap(+e.currentTarget.value)}
              />
            </Field>
            <Field label={tr('m525308ed2bc4')}>
              <input
                type="number"
                required
                min="1"
                max="65535"
                value={smtp()}
                onInput={(e) => setSmtp(+e.currentTarget.value)}
              />
            </Field>
            <Field label={tr('m2f5d5a6481b7')}>
              <input
                required
                type="email"
                value={user()}
                onInput={(e) => setUser(e.currentTarget.value)}
              />
            </Field>
            <Field label={tr('m0d3af13e71b1')}>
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
              {tr('mc62d7e905d78')}
            </label>
            <button>{tr('m559ec4d2aca3')}</button>
          </form>
        </Modal>
      </Show>
      <Show when={compose()}>
        <Modal title={tr('m6589a9896f9c')} onClose={() => void closeCompose()}>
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
            <Field label={tr('m327b1a37421e')}>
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
            <Field label={tr('m848f0ca2c125')}>
              <input
                required
                value={subject()}
                onInput={(e) => {
                  setSubject(e.currentTarget.value);
                  changed();
                }}
              />
            </Field>
            <Field label={tr('mf69ea3f5d424')}>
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
              {tr('m3de100106dd4')}
            </button>
            <button disabled={!data()?.mailStatus?.[0]?.configured}>{tr('me0622cb6890a')}</button>
            <Field label={tr('m04a8dafb30ab')}>
              <input value={template()} onInput={(e) => setTemplate(e.currentTarget.value)} />
            </Field>
            <button
              type="button"
              disabled={!template().trim() || !body().trim()}
              onClick={() => void run('mail.template', { name: template(), text: body() })}
            >
              {tr('m3d9dbd100cdb')}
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
                  {tr('mbb33dbdb2f21')}
                  {t.name}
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
      <h2>{tr('m9c9ea20db4b0')}</h2>
      <p>{tr('m370b6cef8a65')}</p>
      <For each={rows()}>
        {(r: any) => (
          <div class="setting-row">
            <span>
              <strong>
                {r.name}
                {tr('m63e470a09666')}
                {r.version}
              </strong>
              <small>
                {r.installed ? tr('mea486559e124') + r.installed.version : tr('md177cdc09a4e')}
              </small>
            </span>
            <button
              onClick={async () => {
                await act('catalog.install', { id: r.id });
                await refetch();
              }}
            >
              {r.installed ? tr('mc1c1009d3f37') : tr('m569ca49f4aaf')} {r.name}
            </button>
            <Show when={r.installed}>
              <button
                onClick={async () => {
                  await act('catalog.uninstall', { id: r.id });
                  await refetch();
                }}
              >
                {tr('mf4f60a8d0722')}
                {r.name}
              </button>
            </Show>
          </div>
        )}
      </For>
    </section>
  );
}
