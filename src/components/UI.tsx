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
        <Icon name={props.icon} size={25} />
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
}) {
  return (
    <button
      class="toggle"
      role="switch"
      aria-checked={props.value}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.value)}
    >
      <span />
    </button>
  );
}
export function Modal(props: {
  title: string;
  description?: string;
  onClose: () => void;
  children: JSX.Element;
  wide?: boolean;
}) {
  let dialog!: HTMLDivElement;
  let previous: Element | null;
  const listener = (e: KeyboardEvent) => {
    if (e.key === 'Escape') props.onClose();
    if (e.key === 'Tab') {
      const nodes = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
        ),
      );
      const first = nodes[0],
        last = nodes.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
  };
  onMount(() => {
    previous = document.activeElement;
    document.addEventListener('keydown', listener);
    queueMicrotask(() => dialog.querySelector<HTMLElement>('input,button')?.focus());
  });
  onCleanup(() => {
    document.removeEventListener('keydown', listener);
    (previous as HTMLElement)?.focus?.();
  });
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
          <IconButton icon="close" label="Close dialog" onClick={props.onClose} />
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
