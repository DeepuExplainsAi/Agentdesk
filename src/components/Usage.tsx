import { createSignal, For, Show } from 'solid-js';
import { snapshot, notify, act } from '../api';
import Icon from './Icon';
import { Badge, Empty, Toggle, Modal, Field } from './UI';
export function Usage() {
  const [breakdown, setBreakdown] = createSignal('Agent');
  const deliveries = () => snapshot()?.deliveries || [];
  const complete = () => deliveries().filter((d) => d.status === 'complete');
  const groups = () =>
    breakdown() === 'Agent'
      ? (snapshot()?.agents || []).map((a) => ({
          id: a.id,
          name: a.name,
          count: complete().filter((d) => d.agentId === a.id).length,
        }))
      : [
          ...complete()
            .reduce((groups, d) => {
              const name = `${d.provider || 'Unknown provider'} / ${d.model || 'Unknown model'}`;
              groups.set(name, { id: name, name, count: (groups.get(name)?.count || 0) + 1 });
              return groups;
            }, new Map<string, { id: string; name: string; count: number }>())
            .values(),
        ];
  return (
    <div class="page-content usage-page">
      <div class="usage-summary">
        <section>
          <h1>No cost estimate</h1>
          <p>{deliveries().length} sessions · API estimate · USD</p>
          <For each={snapshot()?.providers}>
            {(p) => (
              <div class="usage-provider">
                <Icon name={p.kind === 'demo' ? 'sparkles' : 'globe'} size="var(--size-14px)" />
                <span>{p.name}</span>
                <small>No cost estimate</small>
              </div>
            )}
          </For>
        </section>
        <section class="usage-daily">
          <header>
            <h2>Daily cost</h2>
            <button
              class="subtle small"
              onClick={() => notify('Coming soon · Daily provider billing data is not collected.')}
            >
              View daily data
            </button>
          </header>
          <p>No cost estimate</p>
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
              <strong>—</strong>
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
          <For each={['Model', 'Agent', 'Day', 'Skill']}>
            {(label) => (
              <button
                classList={{ active: breakdown() === label }}
                onClick={() => {
                  if (label === 'Agent' || label === 'Model') setBreakdown(label);
                  else notify('Coming soon · ' + label + ' usage breakdown.');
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
              <span>No cost estimate</span>
              <span>{g.count}</span>
              <span>Unavailable</span>
            </div>
          )}
        </For>
      </div>
      <div class="notice">
        <Icon name="circle" size="var(--size-15px)" />
        Coming soon · Token counts, daily costs and model/skill billing. Only stored message and
        delivery counts are shown; no model charges are inferred. “Model” currently groups by
        provider, not individual model.
      </div>
    </div>
  );
}
export function Credits() {
  const [checkout, setCheckout] = createSignal(false);
  const [amount, setAmount] = createSignal('10');
  return (
    <div class="page-content">
      <div class="page-heading">
        <div>
          <div class="eyebrow">A LITTLE EXTRA ROOM</div>
          <h1>Keep the good work going.</h1>
          <p>A preview of credits. No payment service is connected.</p>
        </div>
        <Badge>BILLING PREVIEW</Badge>
      </div>
      <div class="credits-card">
        <div>
          <span>Available credits</span>
          <strong>
            0<span>.00</span>
          </strong>
          <p>No purchases, transfers, or real balance in this local build.</p>
          <button class="primary" onClick={() => setCheckout(true)}>
            <Icon name="plus" size="var(--size-14px)" />
            Preview checkout
          </button>
        </div>
        <div class="credits-art">
          <span>✦</span>
          <i />
          <i />
        </div>
      </div>
      <div class="credits-options">
        <div class="setting-row">
          <span>
            <strong>Agents can use credits</strong>
            <small>Preview preference only. Credit-based execution is coming soon.</small>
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
            <small>Preview preference only. No charges can be made.</small>
          </span>
          <Toggle
            label="Ask when credits are needed"
            value={snapshot()?.settings.askForCredits !== false}
            onChange={(askForCredits) => void act('settings.update', { askForCredits })}
          />
        </div>
      </div>
      <Empty
        icon="usage"
        title="A clean slate"
        description="Credit activity will appear here when a billing service is connected."
      />
      <Show when={checkout()}>
        <Modal
          title="A checkout, without the checkout."
          description="This is a billing preview. No payment is collected and no credits are added."
          onClose={() => setCheckout(false)}
        >
          <Field label="Amount to preview">
            <input
              type="number"
              min="1"
              max="1000"
              value={amount()}
              onInput={(e) => setAmount(e.currentTarget.value)}
            />
          </Field>
          <div class="notice">
            Coming soon · Real pricing, currency, taxes, checkout, invoices, and balance
            synchronization require a billing service.
          </div>
          <footer class="modal-footer">
            <button
              class="primary"
              onClick={() => {
                setCheckout(false);
                notify('Preview closed. No payment was processed.');
              }}
            >
              Done
              <Icon name="check" size="var(--size-14px)" />
            </button>
          </footer>
        </Modal>
      </Show>
    </div>
  );
}
