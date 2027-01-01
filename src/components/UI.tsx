import { t as tr } from '../i18n';
import { type JSX, Show, onCleanup, onMount, createUniqueId } from 'solid-js';
import Icon, { type IconName } from './Icon';
export function IconButton(props: {
  icon: IconName;
  label: string;
  onClick?: () => void;
  active?: boolean;
  class?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      class={`icon-button ${props.active ? 'active' : ''} ${props.class || ''}`}
      title={props.label}
      aria-label={props.label}
      aria-pressed={props.active}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      <Icon name={props.icon} />
    </button>
  );
}
export function Badge(props: { children: JSX.Element; tone?: string }) {
  return <span class={`badge ${props.tone || ''}`}>{props.children}</span>;
}
export function Empty(props: {
  icon: IconName;
  title: string;
  description: string;
  children?: JSX.Element;
}) {
  return (
    <div class="empty-state">
      <span class="empty-icon">
        <Icon name={props.icon} size="var(--size-25px)" />
      </span>
      <h2>{props.title}</h2>
      <p>{props.description}</p>
      {props.children}
    </div>
  );
}
export function Toggle(props: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  /** Why the switch is disabled, when it is. */
  title?: string;
}) {
  return (
    <button
      class="toggle"
      role="switch"
      aria-checked={props.value}
      aria-label={props.label}
      disabled={props.disabled}
      title={props.title}
      onClick={() => props.onChange(!props.value)}
    >
      <span />
    </button>
  );
}
/** Only the foremost dialog owns Escape/Tab; nested editors must not close their parent. */
export function manageDialog(element: () => HTMLElement, onClose: () => void) {
  let previous: Element | null = null;
  const listener = (e: KeyboardEvent) => {
    const dialog = element();
    if (Array.from(document.querySelectorAll('[role="dialog"]')).at(-1) !== dialog) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const nodes = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
      ),
    ).filter((n) => !n.matches(':disabled') && n.getClientRects().length > 0);
    const first = nodes[0],
      last = nodes.at(-1);
    if (
      !dialog.contains(document.activeElement) ||
      (e.shiftKey && document.activeElement === first) ||
      (!e.shiftKey && document.activeElement === last)
    ) {
      e.preventDefault();
      (e.shiftKey ? last : first)?.focus();
    }
  };
  onMount(() => {
    previous = document.activeElement;
    document.addEventListener('keydown', listener);
    queueMicrotask(() => element().querySelector<HTMLElement>('input,button')?.focus());
  });
  onCleanup(() => {
    document.removeEventListener('keydown', listener);
    if (previous?.isConnected) (previous as HTMLElement).focus?.();
  });
}
export function Modal(props: {
  title: string;
  description?: string;
  onClose: () => void;
  children: JSX.Element;
  wide?: boolean;
}) {
  let dialog!: HTMLDivElement;
  manageDialog(() => dialog, props.onClose);
  return (
    <div
      class="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        class={`modal ${props.wide ? 'wide' : ''}`}
      >
        <header>
          <div>
            <h2>{props.title}</h2>
            <Show when={props.description}>
              <p>{props.description}</p>
            </Show>
          </div>
          <IconButton icon="close" label={tr('mc8df66c5fe3f')} onClick={props.onClose} />
        </header>
        {props.children}
      </div>
    </div>
  );
}
export function Field(props: { label: string; children: JSX.Element; hint?: string }) {
  const id = createUniqueId();
  let container!: HTMLDivElement;
  onMount(() => {
    const control = container.querySelector<HTMLElement>(
      ':scope > input, :scope > textarea, :scope > select',
    );
    if (control) {
      control.id = id + '-input';
      control.setAttribute('aria-labelledby', id + '-label');
      if (props.hint) control.setAttribute('aria-describedby', id + '-hint');
    }
  });
  return (
    <div class="field" ref={container}>
      <label id={id + '-label'} for={id + '-input'}>
        {props.label}
      </label>
      {props.children}
      <Show when={props.hint}>
        <small id={id + '-hint'}>{props.hint}</small>
      </Show>
    </div>
  );
}
