import { createSignal, For, Show } from 'solid-js';
import { snapshot, notify, act } from '../api';
import Icon from './Icon';
import { Badge, Empty, Toggle, Modal, Field } from './UI';
export function Usage() {
  const deliveries = () => snapshot()?.deliveries || [];
  const days = () =>
    Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - 6 + i);
      return {
        label: date.toLocaleDateString([], { weekday: 'short' }),
        count: deliveries().filter(
          (d) => new Date(d.createdAt).toDateString() === date.toDateString(),
        ).length,
      };
    });
  const max = () => Math.max(1, ...days().map((d) => d.count));
  return (
    <div class="page-content">
      <div class="page-heading">
        <div>
          <div class="eyebrow">A LITTLE PERSPECTIVE</div>
          <h1>See your work, at a glance.</h1>
          <p>A clear view of the conversations and routines moving things forward.</p>
        </div>
        <Badge>LOCAL ACTIVITY</Badge>
      </div>
      <div class="usage-stats">
        <For
          each={
            [
              {
                label: 'Messages delivered',
                value: deliveries().filter((d) => d.status === 'complete').length,
                icon: 'chat',
              },
              { label: 'Active teammates', value: snapshot()?.agents.length || 0, icon: 'users' },
              { label: 'Workflow runs', value: snapshot()?.runs.length || 0, icon: 'workflow' },
              {
                label: 'Scheduled routines',
                value: snapshot()?.routines.filter((r) => r.enabled).length || 0,
                icon: 'calendar',
              },
            ] as const
          }
        >
          {(s) => (
            <div>
              <span>
                <Icon name={s.icon} size={17} />
                {s.label}
              </span>
              <strong>{s.value}</strong>
              <small>In this workspace</small>
            </div>
          )}
        </For>
      </div>
      <div class="activity-chart">
        <header>
          <h2>A little momentum, every day.</h2>
          <Badge>LAST 7 DAYS · MESSAGES</Badge>
        </header>
        <div class="chart-bars">
          <For each={days()}>
            {(day) => (
              <div>
                <span>{day.count}</span>
                <i style={{ height: `${Math.max(2, (day.count / max()) * 150)}px` }} />
                <small>{day.label}</small>
              </div>
            )}
          </For>
        </div>
      </div>
      <div class="section-heading space">
        <h2>By provider</h2>
        <Badge>DELIVERY COUNTS, NOT TOKEN BILLING</Badge>
      </div>
      <div class="record-list">
        <For each={snapshot()?.providers}>
          {(p) => (
            <div>
              <span class="list-icon">
                <Icon name={p.kind === 'demo' ? 'sparkles' : 'globe'} size={18} />
              </span>
              <span class="record-title">
                <strong>{p.name}</strong>
                <small>
                  {p.kind === 'demo'
                    ? 'Offline demo · No model usage costs'
                    : 'Compatible API · Check provider billing for actual costs'}
                </small>
              </span>
              <Badge>
                {
                  deliveries().filter(
                    (d) =>
                      (d.provider ||
                        snapshot()?.agents.find((a) => a.id === d.agentId)?.provider) === p.id &&
                      d.status === 'complete',
                  ).length
                }{' '}
                completed
              </Badge>
            </div>
          )}
        </For>
      </div>
      <div class="notice">
        <Icon name="circle" size={15} />
        Activity is computed from stored deliveries. Provider is recorded when each turn starts;
        older turns fall back to the agent’s current provider. Token counts, quotas, and costs are
        coming soon.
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
            <Icon name="plus" size={14} />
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
              <Icon name="check" size={14} />
            </button>
          </footer>
        </Modal>
      </Show>
    </div>
  );
}
