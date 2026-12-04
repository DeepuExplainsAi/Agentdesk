import { LocalCatalog } from './LocalData';
import { createSignal, For, Show } from 'solid-js';
import { agentTemplates, skillTemplates } from '../../shared/catalog';
import { snapshot, act, notify } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { Badge, Field, Modal, Empty } from './UI';
const apps = [
  {
    name: 'Slack',
    icon: 'hash',
    description: 'Team conversations in one place.',
    group: 'Productivity',
  },
  {
    name: 'Discord',
    icon: 'chat',
    description: 'A workspace for community conversations.',
    group: 'Productivity',
  },
  {
    name: 'Telegram',
    icon: 'send',
    description: 'Bring messaging into your workspace.',
    group: 'Productivity',
  },
  {
    name: 'GitHub',
    icon: 'branch',
    description: 'Issues, repositories and pull requests.',
    group: 'Productivity',
  },
  {
    name: 'Notion',
    icon: 'library',
    description: 'Notes and shared project knowledge.',
    group: 'Documents',
  },
  {
    name: 'Google Drive',
    icon: 'folder',
    description: 'Documents and files for your projects.',
    group: 'Documents',
  },
  {
    name: 'Canva',
    icon: 'file',
    description: 'Visual ideas and design documents.',
    group: 'Design',
  },
  {
    name: 'Figma',
    icon: 'file',
    description: 'Design files and collaborative feedback.',
    group: 'Design',
  },
] as const;
export default function Marketplace(props: { onAgent: (id: string) => void }) {
  const [catalogOpen, setCatalogOpen] = createSignal(false);
  const [tab, setTab] = createSignal('Apps');
  const [query, setQuery] = createSignal('');
  const [category, setCategory] = createSignal('All');
  const [skill, setSkill] = createSignal('');
  const [target, setTarget] = createSignal('');
  const [busy, setBusy] = createSignal('');
  const [detail, setDetail] = createSignal('');
  const templates = () =>
    agentTemplates.filter(
      (t) =>
        (category() === 'All' || t.category === category()) &&
        `${t.name} ${t.description}`.toLowerCase().includes(query().toLowerCase()),
    );
  const installed = (id: string) =>
    snapshot()?.installations.find(
      (i) => i.id === id && snapshot()?.agents.some((a) => a.id === i.agentId),
    );
  return (
    <div class="page-content marketplace-page">
      <button onClick={() => setCatalogOpen(true)}>Versioned local catalog</button>
      <Show when={catalogOpen()}>
        <Modal title="Versioned local catalog" onClose={() => setCatalogOpen(false)} wide>
          <LocalCatalog />
        </Modal>
      </Show>
      <div class="page-heading">
        <div>
          <div class="eyebrow">A LITTLE HELP GOES A LONG WAY</div>
          <h1>{tab()}</h1>
          <p>
            {tab() === 'Apps'
              ? 'Connect the tools and services that your agents work with.'
              : 'Thoughtful teammates. Useful skills. More ways to make it happen.'}
          </p>
        </div>
        <Badge>ORIGINAL LOCAL COLLECTION</Badge>
      </div>
      <div class="marketplace-toolbar">
        <div class="marketplace-tabs">
          <h2>Marketplace</h2>
          <For each={['Apps', 'Agents', 'Skills']}>
            {(t) => (
              <button
                classList={{ active: tab() === t }}
                onClick={() => {
                  setTab(t);
                  setCategory('All');
                }}
              >
                <Icon
                  name={t === 'Agents' ? 'bot' : t === 'Skills' ? 'sparkles' : 'market'}
                  size="var(--size-14px)"
                />
                {t}
                <span>
                  {t === 'Agents'
                    ? agentTemplates.length
                    : t === 'Skills'
                      ? skillTemplates.length
                      : apps.length}
                </span>
              </button>
            )}
          </For>
          <div class="marketplace-your-apps">
            <h3>Your apps</h3>
            <small>Coming soon · No apps connected</small>
          </div>
        </div>
        <label class="page-search">
          <Icon name="search" size="var(--size-14px)" />
          <input
            placeholder="Search"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <Show when={tab() === 'Apps'}>
          <button
            class="primary market-add-custom"
            onClick={() =>
              notify('Coming soon · Custom app connections require a secure integration runtime.')
            }
          >
            <Icon name="plus" size="var(--size-14px)" />
            Add custom
          </button>
        </Show>
      </div>
      <Show when={tab() === 'Agents'}>
        <Show when={!query() && category() === 'All'}>
          <div class="featured-agents">
            <For each={agentTemplates.slice(0, 3)}>
              {(t) => (
                <button onClick={() => setDetail(t.id)} style={{ '--card-hue': t.hue }}>
                  <div class="featured-art">
                    <span class="art-orbit" />
                    <span class="art-star">✦</span>
                    <Avatar hue={t.hue} shape={t.shape} size="var(--size-95px)" />
                    <span class="art-dot" />
                  </div>
                  <div class="featured-content">
                    <span class="featured-category">{t.category} · FEATURED</span>
                    <h2>{t.name}</h2>
                    <p>{t.title}</p>
                    <span>
                      Meet your teammate
                      <Icon name="arrow" size="var(--size-13px)" />
                    </span>
                  </div>
                </button>
              )}
            </For>
          </div>
        </Show>
        <div class="section-heading space">
          <h2>A good fit for the way you work</h2>
          <div class="segment">
            <For each={['All', 'Research', 'Productivity', 'Writing', 'Coding', 'Creative']}>
              {(v) => (
                <button classList={{ active: category() === v }} onClick={() => setCategory(v)}>
                  {v}
                </button>
              )}
            </For>
          </div>
        </div>
        <div class="market-agent-list">
          <For each={templates()}>
            {(t) => (
              <div>
                <button class="market-agent-hit" onClick={() => setDetail(t.id)}>
                  <Avatar hue={t.hue} shape={t.shape} size="var(--size-46px)" />
                  <span>
                    <strong>
                      {t.name}
                      <Badge>LOCAL</Badge>
                    </strong>
                    <small>{t.description}</small>
                  </span>
                </button>
                <button
                  class="subtle small"
                  disabled={busy() === t.id}
                  onClick={async () => {
                    const existing = installed(t.id);
                    if (existing) {
                      props.onAgent(existing.agentId);
                      return;
                    }
                    setBusy(t.id);
                    const a = await act('marketplace.install', { templateId: t.id });
                    setBusy('');
                    if (a) notify(`${a.name} joined your workspace.`);
                  }}
                >
                  {busy() === t.id ? 'Adding…' : installed(t.id) ? 'Open chat' : 'Add agent'}
                  <Icon name={installed(t.id) ? 'arrow' : 'plus'} size="var(--size-12px)" />
                </button>
              </div>
            )}
          </For>
        </div>
        <Show when={!templates().length}>
          <Empty
            icon="search"
            title="No teammates match"
            description="Try a different search or category."
          />
        </Show>
      </Show>
      <Show when={tab() === 'Skills'}>
        <div class="market-skills-intro">
          <Icon name="sparkles" size="var(--size-24px)" />
          <h2>A little know-how. A lot more capable.</h2>
          <p>Original, reusable instructions. Add a skill to a teammate and make it their own.</p>
        </div>
        <div class="skill-grid">
          <For
            each={skillTemplates.filter((s) =>
              `${s.name} ${s.description}`.toLowerCase().includes(query().toLowerCase()),
            )}
          >
            {(s) => (
              <div class="skill-card">
                <header>
                  <span class="list-icon">
                    <Icon name="file" size="var(--size-19px)" />
                  </span>
                  <Badge>ORIGINAL · LOCAL</Badge>
                </header>
                <h3>{s.name}</h3>
                <p>{s.description}</p>
                <footer>
                  <span>AgentDesk collection</span>
                  <button
                    onClick={() => {
                      if (!snapshot()?.agents.length) {
                        notify('Add a teammate first.');
                        return;
                      }
                      setTarget(snapshot()!.agents[0].id);
                      setSkill(s.id);
                    }}
                  >
                    Add to agents
                    <Icon name="plus" size="var(--size-12px)" />
                  </button>
                </footer>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={tab() === 'Apps'}>
        <div class="notice">
          <Icon name="link" size="var(--size-16px)" />
          External app connections are coming soon. These are integration previews; no accounts are
          connected.
        </div>
        <For each={['Productivity', 'Documents', 'Design']}>
          {(group) => (
            <Show
              when={apps.some(
                (a) => a.group === group && a.name.toLowerCase().includes(query().toLowerCase()),
              )}
            >
              <section class="app-category">
                <header>
                  <h2>{group}</h2>
                  <button
                    onClick={() =>
                      notify('Coming soon · The full integration catalog is not connected.')
                    }
                  >
                    See all <Icon name="right" size="var(--size-14px)" />
                  </button>
                </header>
                <div class="apps-grid">
                  <For
                    each={apps.filter(
                      (a) =>
                        a.group === group && a.name.toLowerCase().includes(query().toLowerCase()),
                    )}
                  >
                    {(a) => (
                      <button
                        onClick={() =>
                          notify(
                            `Coming soon · ${a.name} requires an integration runtime and account authorization.`,
                          )
                        }
                      >
                        <span class="app-logo">
                          <Icon name={a.icon} size="var(--size-24px)" />
                        </span>
                        <div>
                          <h3>{a.name}</h3>
                          <p>{a.description}</p>
                        </div>
                        <span class="connect-preview">+ Connect</span>
                      </button>
                    )}
                  </For>
                </div>
              </section>
            </Show>
          )}
        </For>
      </Show>
      <Show when={skill()}>
        <Modal
          title="A little more capable"
          description="Choose a teammate for this skill. You can edit its instructions in the Library."
          onClose={() => setSkill('')}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await act('marketplace.skill', { templateId: skill(), agentId: target() })) {
                notify('Skill added to your teammate.');
                setSkill('');
              }
            }}
          >
            <Field label="Teammate">
              <select value={target()} onChange={(e) => setTarget(e.currentTarget.value)}>
                <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
              </select>
            </Field>
            <footer class="modal-footer">
              <button class="subtle" type="button" onClick={() => setSkill('')}>
                Cancel
              </button>
              <button class="primary">
                Add skill
                <Icon name="plus" size="var(--size-14px)" />
              </button>
            </footer>
          </form>
        </Modal>
      </Show>
      <Show when={detail()}>
        {(() => {
          const t = () => agentTemplates.find((t) => t.id === detail())!;
          return (
            <Modal title={t().name} description={t().title} onClose={() => setDetail('')}>
              <div class="agent-template-detail">
                <Avatar hue={t().hue} shape={t().shape} size="var(--size-100px)" />
                <p>{t().description}</p>
                <div class="notice">
                  <Icon name="shield" size="var(--size-15px)" />
                  Installs locally with the offline demo provider. No files or memories from other
                  workspaces are included.
                </div>
                <h3>How this teammate thinks</h3>
                <p class="template-instructions">{t().instructions}</p>
              </div>
              <footer class="modal-footer">
                <button class="subtle" onClick={() => setDetail('')}>
                  Back to browsing
                </button>
                <button
                  class="primary"
                  onClick={async () => {
                    const a = await act('marketplace.install', { templateId: t().id });
                    if (a) {
                      setDetail('');
                      props.onAgent(a.id);
                    }
                  }}
                >
                  {installed(t().id) ? 'Open chat' : 'Add agent'}
                  <Icon name="arrow" size="var(--size-14px)" />
                </button>
              </footer>
            </Modal>
          );
        })()}
      </Show>
    </div>
  );
}
