import connectorCatalog from '../../config/connections.json';
import { t as tr, label } from '../i18n';
import { Connections } from './WebFeatures';
import { LocalCatalog } from './LocalData';
import { createSignal, For, Show } from 'solid-js';
import { agentTemplates, skillTemplates } from '../../shared/catalog';
import { snapshot, act, notify } from '../api';
import Avatar from './Avatar';
import Icon from './Icon';
import { Badge, Field, Modal, Empty } from './UI';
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
        `${label(t.name)} ${label(t.description)}`.toLowerCase().includes(query().toLowerCase()),
    );
  const installed = (id: string) =>
    snapshot()?.installations.find(
      (i) => i.id === id && snapshot()?.agents.some((a) => a.id === i.agentId),
    );
  return (
    <div class="page-content marketplace-page">
      <button onClick={() => setCatalogOpen(true)}>{tr('m9c9ea20db4b0')}</button>
      <Show when={catalogOpen()}>
        <Modal title={tr('m9c9ea20db4b0')} onClose={() => setCatalogOpen(false)} wide>
          <LocalCatalog />
        </Modal>
      </Show>
      <div class="page-heading">
        <div>
          <div class="eyebrow">{tr('m52e605838159')}</div>
          <h1>{label(tab())}</h1>
          <p>{tab() === 'Apps' ? tr('m9d2a3532674a') : tr('mcaeb88f8ace5')}</p>
        </div>
        <Badge>{tr('mb23e05d1dc6a')}</Badge>
      </div>
      <div class="marketplace-toolbar">
        <div class="marketplace-tabs">
          <h2>{tr('mc608981d8d68')}</h2>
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
                {label(t)}
                <span>
                  {t === 'Agents'
                    ? agentTemplates.length
                    : t === 'Skills'
                      ? skillTemplates.length
                      : connectorCatalog.length}
                </span>
              </button>
            )}
          </For>
          <div class="marketplace-your-apps">
            <h3>{tr('m13b17cc7974b')}</h3>
            <small>{tr('m1f0a37194627')}</small>
          </div>
        </div>
        <label class="page-search">
          <Icon name="search" size="var(--size-14px)" />
          <input
            placeholder={tr('m49c266baaaa7')}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </label>
        <Show when={tab() === 'Apps'}>
          <button
            class="primary market-add-custom"
            onClick={() => {
              document.querySelector<HTMLInputElement>('[aria-label="Connection name"]')?.focus();
              notify(tr('m509caa14d8fd'));
            }}
          >
            <Icon name="plus" size="var(--size-14px)" />
            {tr('m376b7b536bdd')}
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
                    <Avatar id={t.id} hue={t.hue} shape={t.shape} size="var(--size-95px)" />
                    <span class="art-dot" />
                  </div>
                  <div class="featured-content">
                    <span class="featured-category">
                      {label(t.category)}
                      {tr('m05eb1313f61a')}
                    </span>
                    <h2>{label(t.name)}</h2>
                    <p>{label(t.title)}</p>
                    <span>
                      {tr('mc3f37fb6e9b5')}
                      <Icon name="arrow" size="var(--size-13px)" />
                    </span>
                  </div>
                </button>
              )}
            </For>
          </div>
        </Show>
        <div class="section-heading space">
          <h2>{tr('ma43854426b36')}</h2>
          <div class="segment">
            <For each={['All', 'Research', 'Productivity', 'Writing', 'Coding', 'Creative']}>
              {(v) => (
                <button classList={{ active: category() === v }} onClick={() => setCategory(v)}>
                  {label(v)}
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
                  <Avatar id={t.id} hue={t.hue} shape={t.shape} size="var(--size-46px)" />
                  <span>
                    <strong>
                      {label(t.name)}
                      <Badge>{tr('m646c19373ac9')}</Badge>
                    </strong>
                    <small>{label(t.description)}</small>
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
                    if (a) notify(tr('mb3835acc5734', { v0: a.name }));
                  }}
                >
                  {busy() === t.id
                    ? tr('mc6de6f45c827')
                    : installed(t.id)
                      ? tr('m0600175af842')
                      : tr('md3e039d4537a')}
                  <Icon name={installed(t.id) ? 'arrow' : 'plus'} size="var(--size-12px)" />
                </button>
              </div>
            )}
          </For>
        </div>
        <Show when={!templates().length}>
          <Empty icon="search" title={tr('m6cd304355391')} description={tr('m7012ae8ddab7')} />
        </Show>
      </Show>
      <Show when={tab() === 'Skills'}>
        <div class="market-skills-intro">
          <Icon name="sparkles" size="var(--size-24px)" />
          <h2>{tr('mf36e09d0defc')}</h2>
          <p>{tr('m0c013f0e5387')}</p>
        </div>
        <div class="skill-grid">
          <For
            each={skillTemplates.filter((s) =>
              `${label(s.name)} ${label(s.description)}`
                .toLowerCase()
                .includes(query().toLowerCase()),
            )}
          >
            {(s) => (
              <div class="skill-card">
                <header>
                  <span class="list-icon">
                    <Icon name="file" size="var(--size-19px)" />
                  </span>
                  <Badge>{tr('m3ce780d2e681')}</Badge>
                </header>
                <h3>{label(s.name)}</h3>
                <p>{label(s.description)}</p>
                <footer>
                  <span>{tr('m70efd50878e9')}</span>
                  <button
                    onClick={() => {
                      if (!snapshot()?.agents.length) {
                        notify(tr('mffcf9c8d4c93'));
                        return;
                      }
                      setTarget(snapshot()!.agents[0].id);
                      setSkill(s.id);
                    }}
                  >
                    {tr('m04f15f0fd1ff')}
                    <Icon name="plus" size="var(--size-12px)" />
                  </button>
                </footer>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={tab() === 'Apps'}>
        <Connections query={query()} />
      </Show>
      <Show when={skill()}>
        <Modal
          title={tr('m95c39c8b3a1f')}
          description={tr('m7ea841c58397')}
          onClose={() => setSkill('')}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await act('marketplace.skill', { templateId: skill(), agentId: target() })) {
                notify(tr('m92432dcfaf65'));
                setSkill('');
              }
            }}
          >
            <Field label={tr('mab52c2138881')}>
              <select value={target()} onChange={(e) => setTarget(e.currentTarget.value)}>
                <For each={snapshot()?.agents}>{(a) => <option value={a.id}>{a.name}</option>}</For>
              </select>
            </Field>
            <footer class="modal-footer">
              <button class="subtle" type="button" onClick={() => setSkill('')}>
                {tr('m19766ed6ccb2')}
              </button>
              <button class="primary">
                {tr('mbc4db5d33761')}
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
            <Modal
              title={label(t().name)}
              description={label(t().title)}
              onClose={() => setDetail('')}
            >
              <div class="agent-template-detail">
                <Avatar id={t().id} hue={t().hue} shape={t().shape} size="var(--size-100px)" />
                <p>{label(t().description)}</p>
                <div class="notice">
                  <Icon name="shield" size="var(--size-15px)" />
                  {tr('mec252ec0f541')}
                </div>
                <h3>{tr('m5eaedca5afe8')}</h3>
                <p class="template-instructions">{t().instructions}</p>
              </div>
              <footer class="modal-footer">
                <button class="subtle" onClick={() => setDetail('')}>
                  {tr('m9edf76d8ee03')}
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
                  {installed(t().id) ? tr('m0600175af842') : tr('md3e039d4537a')}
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
