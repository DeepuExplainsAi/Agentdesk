import { label as displayLabel } from '../i18n';
import { t as tr, language, formatNumber } from '../i18n';
import {
  filterUsage,
  filterUsageMessages,
  usageGroups,
  usageCsv,
  usageShare,
  usageSummary,
} from '../../shared/usage';
import { downloadText } from './Depth';
import type { Delivery, Snapshot } from '../../shared/types';
import { createSignal, createEffect, on, onMount, onCleanup, For, Show } from 'solid-js';
import { snapshot, setSnapshot, identity, command, act } from '../api';
import Icon from './Icon';
import { Toggle } from './UI';
export function Usage(props: { agentId?: string } = {}) {
  const [agentId, setAgentId] = createSignal('');
  const [csvStarted, setCsvStarted] = createSignal(false);
  const [metric, setMetric] = createSignal<'cost' | 'tokens'>('cost');
  const [range, setRange] = createSignal('30');
  const [from, setFrom] = createSignal(''),
    [to, setTo] = createSignal('');
  const [breakdown, setBreakdown] = createSignal('Agent');
  const [day, setDay] = createSignal('');
  const [loading, setLoading] = createSignal(false),
    [error, setError] = createSignal('');
  const [updated, setUpdated] = createSignal<number>();
  const [refreshCount, setRefreshCount] = createSignal(0);
  const storageKey = () =>
    'agentdesk:usage:' + (identity()?.id || 'anonymous') + ':' + (props.agentId || 'all');
  const date = (value: unknown) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  createEffect(
    on(storageKey, (key) => {
      let saved: Record<string, unknown> = {};
      try {
        saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
      } catch {
        /* use safe defaults */
      }
      setAgentId(typeof saved.agentId === 'string' ? saved.agentId : '');
      setMetric(saved.metric === 'tokens' ? 'tokens' : 'cost');
      setRange(
        ['7', '30', '90', 'all', 'custom'].includes(String(saved.range))
          ? String(saved.range)
          : '30',
      );
      setFrom(date(saved.from));
      setTo(date(saved.to));
      setDay('');
    }),
  );
  createEffect(() => {
    const values = { agentId: agentId(), metric: metric(), range: range(), from: from(), to: to() };
    try {
      localStorage.setItem(storageKey(), JSON.stringify(values));
    } catch {
      /* accounting remains available without browser preference storage */
    }
  });
  const selectedAgent = () =>
    props.agentId || (snapshot()?.agents.some((agent) => agent.id === agentId()) ? agentId() : '');
  const dateTo = () =>
    range() === 'custom' ? to() : range() === 'all' ? '' : new Date().toISOString().slice(0, 10);
  const dateFrom = () =>
    range() === 'custom'
      ? from()
      : range() === 'all'
        ? ''
        : new Date(
            Date.parse(new Date().toISOString().slice(0, 10)) - (Number(range()) - 1) * 86400000,
          )
            .toISOString()
            .slice(0, 10);
  const invalid = () => !!dateFrom() && !!dateTo() && dateFrom() > dateTo();
  const deliveries = () =>
    invalid()
      ? []
      : filterUsage(snapshot()?.deliveries || [], selectedAgent(), dateFrom(), dateTo());
  const messages = () =>
    invalid()
      ? []
      : filterUsageMessages(snapshot()?.messages || [], selectedAgent(), dateFrom(), dateTo());
  const summary = () => usageSummary(deliveries());
  const cost = (rows = deliveries()) => {
    const value = usageSummary(rows).cost;
    return value === undefined
      ? tr('r11NoCost')
      : new Intl.NumberFormat(language(), {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: 6,
        }).format(value);
  };
  const number = (value: number | undefined) =>
    value === undefined ? tr('madadface0166') : formatNumber(value);
  const rate = (value: number | undefined) =>
    value === undefined
      ? tr('madadface0166')
      : new Intl.NumberFormat(language(), { style: 'percent', maximumFractionDigits: 1 }).format(
          value,
        );
  const metricValue = (rows: Delivery[]) =>
    metric() === 'cost' ? usageSummary(rows).cost : usageSummary(rows).processedTokens;
  const metricText = (rows: Delivery[]) =>
    metric() === 'cost' ? cost(rows) : number(usageSummary(rows).processedTokens);
  const days = () =>
    usageGroups(deliveries(), [], [], 'Day').sort((a, b) => a.id.localeCompare(b.id));
  const maximum = () =>
    days().reduce((max, group) => Math.max(max, metricValue(group.rows) || 0), 0);
  const groups = () =>
    usageGroups(
      day()
        ? deliveries().filter((row) => new Date(row.createdAt).toISOString().startsWith(day()))
        : deliveries(),
      snapshot()?.agents || [],
      snapshot()?.providers || [],
      breakdown(),
    );
  const collectionStart = () => {
    const events = [
      ...filterUsage(snapshot()?.deliveries || [], selectedAgent()).map((row) => row.createdAt),
      ...filterUsageMessages(snapshot()?.messages || [], selectedAgent()).map(
        (row) => row.createdAt,
      ),
    ];
    return events.length ? events.reduce((min, time) => Math.min(min, time), Infinity) : undefined;
  };
  const timestamp = (value: number | undefined) =>
    value === undefined ? tr('madadface0166') : new Date(value).toLocaleString(language());
  let alive = true;
  onCleanup(() => {
    alive = false;
  });
  async function reload() {
    if (loading()) return;
    setLoading(true);
    setError('');
    try {
      const next = await command<Snapshot>('workspace.snapshot');
      if (alive) {
        setSnapshot(next);
        setUpdated(Date.now());
        setRefreshCount((count) => count + 1);
      }
    } catch (reason) {
      if (alive) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (alive) setLoading(false);
    }
  }
  onMount(() => void reload());
  const changeDate = (which: 'from' | 'to', value: string) => {
    const priorFrom = dateFrom(),
      priorTo = dateTo();
    setFrom(which === 'from' ? value : priorFrom);
    setTo(which === 'to' ? value : priorTo);
    setRange('custom');
    setDay('');
  };
  return (
    <div class="page-content usage-page">
      <div class="usage-filters">
        <label>
          {tr('m11b39c93777e')}
          <select
            aria-label={tr('r16UsageAgent')}
            disabled={!!props.agentId || !snapshot()?.agents.length}
            title={!snapshot()?.agents.length ? tr('mbcdc1892bdd9') : undefined}
            value={selectedAgent()}
            onChange={(event) => {
              setAgentId(event.currentTarget.value);
              setDay('');
            }}
          >
            <option value="" selected={!selectedAgent()}>
              {tr('m54c32d3e2cfa')}
            </option>
            <For each={snapshot()?.agents}>
              {(agent) => (
                <option value={agent.id} selected={agent.id === selectedAgent()}>
                  {agent.name}
                </option>
              )}
            </For>
          </select>
        </label>
        <label>
          {tr('r16UsageMetric')}
          <select
            aria-label={tr('r16UsageMetric')}
            value={metric()}
            onChange={(event) => setMetric(event.currentTarget.value as 'cost' | 'tokens')}
          >
            <option value="cost">{tr('m204a5eb2cd28')}</option>
            <option value="tokens">{tr('ma039dfb9628b')}</option>
          </select>
        </label>
        <label>
          {tr('r16UsageRange')}
          <select
            aria-label={tr('r16UsageRange')}
            value={range()}
            onChange={(event) => {
              setRange(event.currentTarget.value);
              setDay('');
            }}
          >
            <For each={['7', '30', '90']}>
              {(days) => (
                <option value={days} selected={range() === days}>
                  {tr('r16UsageDays', { days })}
                </option>
              )}
            </For>
            <option value="all" selected={range() === 'all'}>
              {tr('r16UsageAllTime')}
            </option>
            <option value="custom" selected={range() === 'custom'}>
              {tr('r16UsageCustom')}
            </option>
          </select>
        </label>
        <label>
          {tr('mf17f692a4c1b')}
          <input
            type="date"
            value={dateFrom()}
            onInput={(event) => changeDate('from', event.currentTarget.value)}
          />
        </label>
        <label>
          {tr('m4c91bf437e83')}
          <input
            type="date"
            value={dateTo()}
            onInput={(event) => changeDate('to', event.currentTarget.value)}
          />
        </label>
        <button disabled={loading()} onClick={() => void reload()}>
          {tr('m0e9161011702')}
        </button>
        <button
          disabled={invalid()}
          onClick={() => {
            downloadText('reported-usage.csv', usageCsv(deliveries()), 'text/csv');
            setCsvStarted(true);
          }}
        >
          {tr('md827e0822f86')}
        </button>
        <Show when={csvStarted()}>
          <span role="status">{tr('c3DownloadStarted')}</span>
        </Show>
      </div>
      <Show when={invalid()}>
        <p role="alert">{tr('r16UsageInvalidRange')}</p>
      </Show>
      <Show when={error()}>
        <div class="notice" role="alert">
          {error()}
          <button onClick={() => void reload()} disabled={loading()}>
            {tr('m0e9161011702')}
          </button>
        </div>
      </Show>
      <p>{tr('r11CostCoverage', { known: summary().knownCostRows, total: summary().totalRows })}</p>
      <div class="usage-summary">
        <section>
          <h1>{metricText(deliveries())}</h1>
          <p>{tr('r16UsageDeliveries', { count: deliveries().length })}</p>
          <For each={usageGroups(deliveries(), [], snapshot()?.providers || [], 'Provider')}>
            {(provider) => (
              <div class="usage-provider">
                <Icon name="globe" size="var(--size-14px)" />
                <span>{provider.name}</span>
                <small>{metricText(provider.rows)}</small>
              </div>
            )}
          </For>
        </section>
        <section class="usage-daily">
          <header>
            <h2>{metric() === 'cost' ? tr('m77086c018197') : tr('r16UsageDailyTokens')}</h2>
          </header>
          <Show
            when={days().length}
            fallback={<p>{metric() === 'cost' ? tr('r11NoCost') : tr('madadface0166')}</p>}
          >
            <div class="usage-chart">
              <For each={days()}>
                {(group) => (
                  <button
                    class="usage-day"
                    aria-pressed={day() === group.id}
                    aria-label={group.id + ' · ' + metricText(group.rows)}
                    onClick={() => {
                      setDay(group.id);
                      setBreakdown('Day');
                    }}
                  >
                    <span class="usage-bar-track" aria-hidden="true">
                      <span
                        class="usage-bar-fill"
                        style={{
                          height:
                            (maximum() ? ((metricValue(group.rows) || 0) / maximum()) * 100 : 0) +
                            '%',
                        }}
                      />
                    </span>
                    <span>{group.id}</span>
                    <strong>{metricText(group.rows)}</strong>
                  </button>
                )}
              </For>
            </div>
          </Show>
        </section>
      </div>
      <h2>{tr('m6bd6df68b5e9')}</h2>
      <p>{tr('r16UsageCacheHint')}</p>
      <div class="usage-totals">
        <For
          each={
            [
              [displayLabel('Tokens without cache reads'), summary().tokensWithoutCacheReads],
              [displayLabel('Processed tokens with cache reads'), summary().processedTokens],
              [displayLabel('Cached input'), summary().cachedInputTokens],
              [displayLabel('Uncached input'), summary().uncachedInputTokens],
              [displayLabel('Cache creation'), summary().cacheCreationTokens],
              [displayLabel('Output'), summary().outputTokens],
            ] as [string, number | undefined][]
          }
        >
          {([name, value]) => (
            <div>
              <span>{name}</span>
              <strong>{number(value)}</strong>
            </div>
          )}
        </For>
        <div>
          <span>{tr('r16UsageCacheHit')}</span>
          <strong>{rate(summary().cacheHitRate)}</strong>
        </div>
        <div>
          <span>{tr('m341331bec3e1')}</span>
          <strong>
            {formatNumber(messages().filter((message) => message.role === 'user').length)}
          </strong>
        </div>
        <div>
          <span>{tr('r16UsageCompletedMessages')}</span>
          <strong>
            {formatNumber(
              messages().filter(
                (message) => message.role === 'assistant' && message.status === 'complete',
              ).length,
            )}
          </strong>
        </div>
        <div>
          <span>{tr('m1d432f58690c')}</span>
          <strong>
            {formatNumber(new Set(messages().map((message) => message.conversationId)).size)}
          </strong>
        </div>
      </div>
      <div class="section-heading">
        <h2>{tr('m3ffe201a2034')}</h2>
        <div class="segment">
          <For each={['Model', 'Agent', 'Provider', 'Day', 'Skill']}>
            {(name) => (
              <button
                disabled={name === 'Skill'}
                title={name === 'Skill' ? tr('m8b7968605f69') : undefined}
                classList={{ active: breakdown() === name }}
                onClick={() => setBreakdown(name)}
              >
                {displayLabel(name)}
              </button>
            )}
          </For>
        </div>
      </div>
      <Show when={day()}>
        <button class="subtle" onClick={() => setDay('')}>
          {tr('r16UsageClearDay', { day: day() })}
        </button>
      </Show>
      <div class="usage-breakdown">
        <div>
          <span>{breakdown() === 'Agent' ? tr('m11b39c93777e') : tr('m51686a90ea97')}</span>
          <span>{tr('m204a5eb2cd28')}</span>
          <span>{tr('r11Share')}</span>
          <span>{tr('ma039dfb9628b')}</span>
          <span>{tr('r16UsageCacheHit')}</span>
        </div>
        <For each={groups()}>
          {(group) => (
            <div>
              <span>{group.name}</span>
              <span>{cost(group.rows)}</span>
              <span>{rate(usageShare(group.rows, deliveries()))}</span>
              <span>{number(usageSummary(group.rows).processedTokens)}</span>
              <span>{rate(usageSummary(group.rows).cacheHitRate)}</span>
            </div>
          )}
        </For>
      </div>
      <details class="usage-estimates">
        <summary>{tr('r16UsageAbout')}</summary>
        <p>{tr('r16UsageAboutBody')}</p>
      </details>
      <footer class="usage-collection">
        <span>{tr('r16UsageCollection', { time: timestamp(collectionStart()) })}</span>
        <span role="status">
          {tr('r16UsageUpdated', { time: timestamp(updated()) })} · {tr('m0e9161011702')}{' '}
          {refreshCount()}
        </span>
      </footer>
    </div>
  );
}
export function Credits() {
  const [amount, setAmount] = createSignal('50');
  return (
    <div class="credits-preview">
      <section class="credit-slider">
        <header>
          <span>{tr('m995d3a11a2ee')}</span>
          <span>{tr('m23fe9ec0df0e')}</span>
        </header>
        <strong>{tr('m3949cf486ebd')}</strong>
        <p>{tr('mc838206a8e6d')}</p>
        <p>
          {tr('m18c582629853')}{' '}
          {snapshot()?.deliveries.some((d) => d.usage?.cost !== undefined)
            ? '$' +
              snapshot()!
                .deliveries.reduce((n, d) => n + (d.usage?.cost || 0), 0)
                .toFixed(6)
            : tr('mca1844969742')}{' '}
          {tr('m0d3894611899')}
        </p>
        <output class="credit-preview-value">
          {tr('me82debed22b7')}
          {amount()} <small>{tr('m406e7c377e4c')}</small>
        </output>
        <input
          aria-label={tr('m8e928174ecb4')}
          type="range"
          min="10"
          max="100"
          value={amount()}
          onInput={(e) => setAmount(e.currentTarget.value)}
        />
        <footer>
          <span>{tr('m314d978cc2b5')}</span>
          <span>{tr('mca7cafae91ee')}</span>
        </footer>
      </section>
      <div class="credit-packages">
        <For
          each={[
            'A little extra',
            'Everyday work',
            'Room to explore',
            'Bigger projects',
            'Shared work',
            'Custom needs',
          ]}
        >
          {(name, index) => (
            <section class={'credit-package credit-package-' + index()}>
              <div class="package-cover">
                <h2>{displayLabel(name)}</h2>
                <div class="package-art" aria-hidden="true">
                  ✦<i>✧</i>
                </div>
                <p>{tr('me867c0205680')}</p>
              </div>
              <ul>
                <li>{tr('ma99524c38e89')}</li>
                <li>{tr('me03d999baad4')}</li>
              </ul>
              <button disabled>{tr('ma943af8a2af6')}</button>
            </section>
          )}
        </For>
      </div>
      <div class="credits-options">
        <div class="setting-row">
          <span>
            <strong>{tr('m208e4a4f9865')}</strong>
            <small>{tr('m8f519c20fdec')}</small>
          </span>
          <Toggle
            label={tr('m208e4a4f9865')}
            value={!!snapshot()?.settings.agentsUseCredits}
            onChange={(agentsUseCredits) => void act('settings.update', { agentsUseCredits })}
          />
        </div>
        <div class="setting-row">
          <span>
            <strong>{tr('m5760ed4d4f50')}</strong>
            <small>{tr('m566d3659a906')}</small>
          </span>
          <Toggle
            label={tr('m5760ed4d4f50')}
            value={snapshot()?.settings.askForCredits !== false}
            onChange={(askForCredits) => void act('settings.update', { askForCredits })}
          />
        </div>
      </div>
    </div>
  );
}
