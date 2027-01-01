import { t as tr } from '../i18n';
import { Customers, MailPage } from './LocalData';
import { Ownership } from './Account';
import { Switch, Match } from 'solid-js';
import type { Page } from '../App';
import Providers from './Providers';
import Schedule from './Schedule';
import { Threads } from './Channels';
import { Memories, Library, Vault } from './Knowledge';
import Workflows from './Workflows';
import { Empty } from './UI';
import Marketplace from './Marketplace';
import { Usage, Credits } from './Usage';
import Dashboard from './Dashboard';
import Team from './Team';
import Network from './Network';
export default function WorkspacePages(props: {
  page: Page;
  onThread: (agentId: string, threadId: string) => void;
  onAgent: (id: string) => void;
}) {
  return (
    <Switch
      fallback={
        <div class="page-content">
          <div class="page-heading">
            <div>
              <div class="eyebrow">{tr('m206da8c7fc54')}</div>
              <h1>{props.page}</h1>
              <p>{tr('m109e7a0e2cd7')}</p>
            </div>
          </div>
          <Empty
            icon="sparkles"
            title={tr('mbb6c27c3c5e5', { v0: props.page })}
            description={tr('md9d79a8e6e70')}
          />
        </div>
      }
    >
      <Match when={props.page === 'Team'}>
        <Team />
      </Match>
      <Match when={props.page === 'Network'}>
        <Network />
      </Match>
      <Match when={props.page === 'Email' || props.page === 'CRM'}>
        <Switch>
          <Match when={props.page === 'Email'}>
            <MailPage />
          </Match>
          <Match when={props.page === 'CRM'}>
            <Customers />
          </Match>
        </Switch>
      </Match>
      <Match when={props.page === 'Marketplace'}>
        <Marketplace onAgent={props.onAgent} />
      </Match>
      <Match when={props.page === 'Usage'}>
        <Usage />
      </Match>
      <Match when={props.page === 'Credits'}>
        <Credits />
      </Match>
      <Match when={props.page === 'Providers'}>
        <Providers />
      </Match>
      <Match when={props.page === 'Schedule'}>
        <Schedule />
      </Match>
      <Match when={props.page === 'Threads'}>
        <Threads onOpen={props.onThread} />
      </Match>
      <Match when={props.page === 'Memories'}>
        <Memories />
      </Match>
      <Match when={props.page === 'Dashboard'}>
        <Dashboard />
      </Match>
      <Match when={props.page === 'Library'}>
        <Library />
      </Match>
      <Match when={props.page === 'Vault'}>
        <Vault />
      </Match>
      <Match when={props.page === 'Workflows'}>
        <Workflows />
      </Match>
    </Switch>
  );
}
