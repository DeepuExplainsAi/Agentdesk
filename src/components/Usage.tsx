import { filterUsage, usageGroups, usageCsv } from '../../shared/usage';
import { downloadText } from './Depth';
import type { Delivery } from '../../shared/types';
import { createSignal, For, Show } from 'solid-js';
import { snapshot, notify, act } from '../api';
import Icon from './Icon';
import { Toggle } from './UI';
export function Usage(props: { agentId?: string } = {}) {
  const [from, setFrom] = createSignal(''),
    [to, setTo] = createSignal('');
  const [daily, setDaily] = createSignal(false);
  const knownCost = (rows = deliveries()) => rows.filter((d) => d.usage?.cost !== undefined);
  const cost = (rows = deliveries()) =>
    knownCost(rows).length
      ? '$' +
        knownCost(rows)
          .reduce((n, d) => n + (d.usage?.cost || 0), 0)
          .toFixed(6)
      : 'No cost estimate';
  const tokens = (key: 'promptTokens' | 'completionTokens') =>
    deliveries().some((d) => d.usage?.[key] !== undefined)
      ? deliveries()
          .reduce((n, d) => n + (d.usage?.[key] || 0), 0)
          .toLocaleString()
      : '—';
  const [breakdown, setBreakdown] = createSignal('Agent');
  const deliveries = () => filterUsage(snapshot()?.deliveries || [], props.agentId, from(), to());
  const complete = () => deliveries().filter((d) => d.status === 'complete');
  const groups = () =>
    usageGroups(deliveries(), snapshot()?.agents || [], snapshot()?.providers || [], breakdown());
  return (
    <div class="page-content usage-page">
      <div class="form-grid">
        <label>
          Usage from
          <input type="date" value={from()} onInput={(e) => setFrom(e.currentTarget.value)} />
        </label>
        <label>
          Usage to
          <input type="date" value={to()} onInput={(e) => setTo(e.currentTarget.value)} />
        </label>
        <button
          onClick={() => {
            downloadText('reported-usage.csv', usageCsv(deliveries()), 'text/csv');
          }}
        >
          Export recorded usage CSV
        </button>
      </div>
      <div class="usage-summary">
        <section>
          <h1>{cost()}</h1>
          <p>{deliveries().length} sessions · API estimate · USD</p>
          <For each={snapshot()?.providers}>
            {(p) => (
              <div class="usage-provider">
                <Icon name={p.kind === 'demo' ? 'sparkles' : 'globe'} size="var(--size-14px)" />
                <span>{p.name}</span>
                <small>{cost(deliveries().filter((d) => d.provider === p.id))}</small>
              </div>
            )}
          </For>
        </section>
        <section class="usage-daily">
          <header>
            <h2>Daily cost</h2>
            <button class="subtle small" aria-expanded={daily()} onClick={() => setDaily(!daily())}>
              View daily data
            </button>
          </header>
          <p>
            {cost(
              deliveries().filter(
                (d) => new Date(d.createdAt).toDateString() === new Date().toDateString(),
              ),
            )}
          </p>
          <Show when={daily()}>
            <For
              each={[
                ...new Set(
                  deliveries().map((d) => new Date(d.createdAt).toISOString().slice(0, 10)),
                ),
              ]}
            >
              {(day) => (
                <p>
                  {day} ·{' '}
                  {cost(
                    deliveries().filter((d) => new Date(d.createdAt).toISOString().startsWith(day)),
                  )}
                </p>
              )}
            </For>
          </Show>
        </section>
      </div>
      <h2>Totals</h2>
      <div class="usage-totals">
        <For
          each={[
            'Tokens without cache reads',
            'Processed tokens with cache reads',
            'Cached input',
            'Uncached input',
            'Cache creation',
            'Output',
          ]}
        >
          {(label) => (
            <div>
              <span>{label}</span>
              <strong>
                {label === 'Uncached input'
                  ? tokens('promptTokens')
                  : label === 'Output'
                    ? tokens('completionTokens')
                    : '—'}
              </strong>
            </div>
          )}
        </For>
        <div>
          <span>User messages</span>
          <strong>{snapshot()?.messages.filter((m) => m.role === 'user').length || 0}</strong>
        </div>
        <div>
          <span>Completed deliveries</span>
          <strong>{complete().length}</strong>
        </div>
        <div>
          <span>Conversations</span>
          <strong>{new Set(snapshot()?.messages.map((m) => m.conversationId)).size}</strong>
        </div>
      </div>
      <div class="section-heading">
        <h2>Breakdown</h2>
        <div class="segment">
          <For each={['Model', 'Agent', 'Provider', 'Day', 'Skill']}>
            {(label) => (
              <button
                disabled={label === 'Skill'}
                title={
                  label === 'Skill'
                    ? 'Provider delivery records contain no skill-level attribution'
                    : undefined
                }
                classList={{ active: breakdown() === label }}
                onClick={() => {
                  setBreakdown(label);
                }}
              >
                {label}
              </button>
            )}
          </For>
        </div>
      </div>
      <div class="usage-breakdown">
        <div>
          <span>{breakdown() === 'Agent' ? 'Agent' : 'Provider / model'}</span>
          <span>Cost</span>
          <span>Completed</span>
          <span>Tokens</span>
        </div>
        <For each={groups()}>
          {(g) => (
            <div>
              <span>{g.name}</span>
              <span>{cost(g.rows)}</span>
              <span>{g.count}</span>
              <span>
                {g.rows.some(
                  (d) =>
                    d.usage?.promptTokens !== undefined || d.usage?.completionTokens !== undefined,
                )
                  ? g.rows.reduce(
                      (n, d) => n + (d.usage?.promptTokens || 0) + (d.usage?.completionTokens || 0),
                      0,
                    )
                  : 'Not reported'}
              </span>
            </div>
          )}
        </For>
      </div>
      <div class="notice">
        <Icon name="circle" size="var(--size-15px)" />
        Only provider-reported prompt/completion tokens and USD costs are totaled. Missing usage,
        demo turns and cache/skill attribution remain unknown; partial known totals are not a
        balance or an invoice.
      </div>
    </div>
  );
}
export function Credits() {
  const [amount, setAmount] = createSignal('50');
  return (
    <div class="credits-preview">
      <section class="credit-slider">
        <header>
          <span>Credits · Coming soon</span>
          <span>Balance unavailable</span>
        </header>
        <strong>Choose credits for your workspace</strong>
        <p>Pricing preview only · No payment service is connected</p>
        <p>
          Reported API spend:{' '}
          {snapshot()?.deliveries.some((d) => d.usage?.cost !== undefined)
            ? '$' +
              snapshot()!
                .deliveries.reduce((n, d) => n + (d.usage?.cost || 0), 0)
                .toFixed(6)
            : 'Unavailable'}{' '}
          · Not a credit balance
        </p>
        <output class="credit-preview-value">
          Preview level {amount()} <small>Not a price or credit balance</small>
        </output>
        <input
          aria-label="Credit amount preview"
          type="range"
          min="10"
          max="100"
          value={amount()}
          onInput={(e) => setAmount(e.currentTarget.value)}
        />
        <footer>
          <span>Fewer credits</span>
          <span>More credits</span>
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
                <h2>{name}</h2>
                <div class="package-art" aria-hidden="true">
                  ✦<i>✧</i>
                </div>
                <p>Coming soon · Details unavailable</p>
              </div>
              <ul>
                <li>Model access requires connected providers</li>
                <li>No price or credit balance is inferred</li>
              </ul>
              <button disabled>Pay · Coming soon</button>
            </section>
          )}
        </For>
      </div>
      <div class="credits-options">
        <div class="setting-row">
          <span>
            <strong>Agents can use credits</strong>
            <small>Preview preference only. No charges can be made.</small>
          </span>
          <Toggle
            label="Agents can use credits"
            value={!!snapshot()?.settings.agentsUseCredits}
            onChange={(agentsUseCredits) => void act('settings.update', { agentsUseCredits })}
          />
        </div>
        <div class="setting-row">
          <span>
            <strong>Ask when credits are needed</strong>
            <small>Credit-based execution is coming soon.</small>
          </span>
          <Toggle
            label="Ask when credits are needed"
            value={snapshot()?.settings.askForCredits !== false}
            onChange={(askForCredits) => void act('settings.update', { askForCredits })}
          />
        </div>
      </div>
    </div>
  );
}
