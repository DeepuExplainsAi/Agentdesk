import { label as displayLabel } from '../i18n';
import { t as tr, language, formatNumber } from '../i18n';
import { filterUsage, usageGroups, usageCsv, usageShare } from '../../shared/usage';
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
      ? new Intl.NumberFormat(language(), {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: 6,
        }).format(knownCost(rows).reduce((n, d) => n + (d.usage?.cost || 0), 0))
      : tr('r11NoCost');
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
          {tr('mf17f692a4c1b')}
          <input type="date" value={from()} onInput={(e) => setFrom(e.currentTarget.value)} />
        </label>
        <label>
          {tr('m4c91bf437e83')}
          <input type="date" value={to()} onInput={(e) => setTo(e.currentTarget.value)} />
        </label>
        <button
          onClick={() => {
            downloadText('reported-usage.csv', usageCsv(deliveries()), 'text/csv');
          }}
        >
          {tr('md827e0822f86')}
        </button>
      </div>
      <p>{tr('r11CostCoverage', { known: knownCost().length, total: deliveries().length })}</p>
      <div class="usage-summary">
        <section>
          <h1>{cost()}</h1>
          <p>
            {deliveries().length}
            {tr('mfbd40c6f98c0')}
          </p>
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
            <h2>{tr('m77086c018197')}</h2>
            <button class="subtle small" aria-expanded={daily()} onClick={() => setDaily(!daily())}>
              {tr('mfb73e097441a')}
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
      <h2>{tr('m6bd6df68b5e9')}</h2>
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
              <span>{displayLabel(label)}</span>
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
          <span>{tr('m341331bec3e1')}</span>
          <strong>{snapshot()?.messages.filter((m) => m.role === 'user').length || 0}</strong>
        </div>
        <div>
          <span>{tr('m440ad653fd2a')}</span>
          <strong>{complete().length}</strong>
        </div>
        <div>
          <span>{tr('m1d432f58690c')}</span>
          <strong>{new Set(snapshot()?.messages.map((m) => m.conversationId)).size}</strong>
        </div>
      </div>
      <div class="section-heading">
        <h2>{tr('m3ffe201a2034')}</h2>
        <div class="segment">
          <For each={['Model', 'Agent', 'Provider', 'Day', 'Skill']}>
            {(label) => (
              <button
                disabled={label === 'Skill'}
                title={label === 'Skill' ? tr('m8b7968605f69') : undefined}
                classList={{ active: breakdown() === label }}
                onClick={() => {
                  setBreakdown(label);
                }}
              >
                {displayLabel(label)}
              </button>
            )}
          </For>
        </div>
      </div>
      <div class="usage-breakdown">
        <div>
          <span>{breakdown() === 'Agent' ? tr('m11b39c93777e') : tr('m51686a90ea97')}</span>
          <span>{tr('m204a5eb2cd28')}</span>
          <span>{tr('m22a970d2e5b1')}</span>
          <span>{tr('ma039dfb9628b')}</span>
        </div>
        <For each={groups()}>
          {(g) => (
            <div>
              <span>{g.name}</span>
              <span>{cost(g.rows)}</span>
              <span>
                {usageShare(g.rows, deliveries()) === undefined
                  ? tr('madadface0166')
                  : new Intl.NumberFormat(language(), {
                      style: 'percent',
                      maximumFractionDigits: 1,
                    }).format(usageShare(g.rows, deliveries())!)}
              </span>
              <span>
                {g.rows.some(
                  (d) =>
                    d.usage?.promptTokens !== undefined || d.usage?.completionTokens !== undefined,
                )
                  ? g.rows.reduce(
                      (n, d) => n + (d.usage?.promptTokens || 0) + (d.usage?.completionTokens || 0),
                      0,
                    )
                  : tr('madadface0166')}
              </span>
            </div>
          )}
        </For>
      </div>
      <div class="notice">
        <Icon name="circle" size="var(--size-15px)" />
        {tr('m55a86106f65e')}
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
