import { Customers, MailPage } from './LocalData';
import { Show } from 'solid-js';
export default function IntegrationPreviews(props: { kind: 'CRM' | 'Email' }) {
  return (
    <Show when={props.kind === 'CRM'} fallback={<MailPage />}>
      <Customers />
    </Show>
  );
}
