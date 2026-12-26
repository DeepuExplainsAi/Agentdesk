// Spec file 04 (AUD-04-024-C): the disk alert banner, shown while a disk-full response stands.
import { Show } from 'solid-js';
import { t as tr } from '../i18n';
import { diskAlert, setDiskAlert } from '../disk-alert';

export function DiskAlertBanner() {
  return (
    <Show when={diskAlert()}>
      <div class="disk-alert" role="alert">
        <strong>{tr('m5fa783986393')}</strong> <span>{diskAlert()}</span>
        <button type="button" onClick={() => setDiskAlert(null)}>
          {tr('m48845bff334a')}
        </button>
      </div>
    </Show>
  );
}
