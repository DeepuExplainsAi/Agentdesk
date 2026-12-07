import { t as tr } from '../i18n';
import { Empty } from './UI';
export default function Dashboard() {
  return (
    <div class="page-content dashboard-page">
      <h1>{tr('r16Dashboard')}</h1>
      <Empty icon="usage" title={tr('r16DashboardEmpty')} description={tr('r16DashboardBody')}>
        <p>{tr('r16DashboardBoundary')}</p>
        <button disabled title={tr('r16DashboardBoundary')}>
          {tr('m4f7d64017689')}
        </button>
      </Empty>
    </div>
  );
}
