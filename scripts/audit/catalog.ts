import { createServer as createHttpServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fixtureLogin } from './auth';
import { request as httpRequest } from 'playwright-core';
import type { Page, APIRequestContext } from 'playwright-core';
export type AuditContext = {
  page: Page;
  base: string;
  dataDir?: string;
  api: (command: string, input?: unknown) => Promise<any>;
  state: any;
  mail?: { imapPort: number; smtpPort: number };
  oauth?: { base: string };
  login?: { base: string };
};
export type AuditState = {
  id: string;
  profile: 'empty' | 'populated' | 'anonymous';
  open: (c: AuditContext) => Promise<void>;
  fast?: boolean;
};
export const personalTabs = [
  'General',
  'Appearance',
  'Notifications',
  'Voice',
  'Keyboard',
  'Profile',
  'Billing',
  'Invitations',
  'Mobile Connect',
  'App behavior',
  'Dynamic Island',
  'Agent dock',
  'Computer Use',
  'Updates',
];
export const localTabs = [
  'General',
  'Providers',
  'Personality',
  'Agent defaults',
  'Memory',
  'Vault',
  'Browser profiles',
  'Routines',
  'Sites',
  'Members',
  'Permissions',
  'Audit log',
  'Storage',
  'Remote desktop',
  'Import',
  'Transfer',
  'Experimental',
];
export const railPages = [
  'Workflows',
  'Threads',
  'Usage',
  'Schedule',
  'Library',
  'Dashboard',
  'Providers',
  'Marketplace',
  'Memories',
  'Vault',
  'Team',
  'Credits',
  'CRM',
  'Email',
];
export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '');
export async function button(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
}
export async function nav(page: Page, name: string) {
  const rail = page.getByRole('navigation', { name: 'Pages', exact: true });
  const target = rail.getByRole('button', { name, exact: true });
  if (await target.isVisible()) await target.click();
  else {
    await button(page, 'More pages');
    await page.locator('.rail-dropdown').getByRole('button', { name, exact: true }).click();
  }
}
export async function chat(c: AuditContext) {
  // A phone sidebar can legitimately cover/hide the conversation until an agent is selected.
  await c.page.locator('.conversation,.creating-agent').first().waitFor({ state: 'attached' });
  // A mounted sidebar may still be receiving its agent rows from the first
  // snapshot. Toggle only a genuinely hidden sidebar, not an unloaded row:
  // on desktop that same button would otherwise collapse it to compact mode.
  if (!(await c.page.locator('aside.sidebar').isVisible())) await button(c.page, 'Toggle sidebar');
  await c.page.locator('.agent-hit').first().click();
}
async function sidebar(p: Page) {
  if (!(await p.getByRole('button', { name: 'New chat', exact: true }).isVisible()))
    await button(p, 'Toggle sidebar');
}
async function edit(c: AuditContext) {
  await chat(c);
  await c.page.locator('.agent-title').click();
}
async function agentCollection(c: AuditContext, name: string) {
  await c.page
    .locator('.editing-agent details.agent-collection')
    .filter({ has: c.page.locator('summary').filter({ hasText: new RegExp('^' + name + '\\s') }) })
    .locator('summary')
    .click();
  await c.page.locator('.editing-agent').getByRole('button', { name, exact: true }).click();
}
async function panel(c: AuditContext, name: string) {
  await chat(c);
  await button(c.page, 'Open side panel');
  await button(c.page, 'Open ' + name);
}
async function settings(c: AuditContext, name: string, local = false) {
  await button(c.page, 'Settings');
  if (local) await button(c.page, 'Local server settings');
  await c.page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name, exact: true })
    .click();
}
export const states: AuditState[] = [];
function add(
  id: string,
  open: AuditState['open'],
  profile: AuditState['profile'] = 'populated',
  fast = false,
) {
  states.push({ id, open, profile, fast });
}
for (const profile of ['empty', 'populated'] as const) {
  for (const page of railPages)
    add(
      `${profile}-${slug(page)}`,
      async (c) => nav(c.page, page),
      profile,
      ['Schedule', 'Email', 'Library', 'Threads', 'Workflows', 'CRM', 'Team'].includes(page) &&
        profile === 'populated',
    );
}
for (const tab of personalTabs)
  add(
    'settings-' + slug(tab),
    (c) => settings(c, tab),
    'populated',
    tab === 'General' || tab === 'Billing',
  );
for (const tab of localTabs)
  add('local-' + slug(tab), (c) => settings(c, tab, true), 'populated', tab === 'General');
add('onboarding-team', async () => {}, 'empty', true);
add('onboarding-language', (c) => button(c.page, 'English'), 'empty'); // All four catalog choices persist through the shared language setter.
add(
  'onboarding-signin',
  async (c) => {
    await button(c.page, 'Preview emailed-code sign-in');
  },
  'empty',
);
add(
  'onboarding-unavailable',
  async (c) => {
    await button(c.page, 'Preview emailed-code sign-in');
    await c.page.getByRole('textbox', { name: 'Email', exact: true }).fill('owner@example.test');
    await button(c.page, 'Explain unavailable email codes');
  },
  'empty',
);
add(
  'onboarding-code',
  async (c) => {
    await button(c.page, 'Preview emailed-code sign-in');
    await c.page.getByRole('textbox', { name: 'Email', exact: true }).fill('owner@example.test');
    await button(c.page, 'Explain unavailable email codes');
    await button(c.page, 'Preview code screen · Unavailable');
  },
  'empty',
);
add(
  'new-agent',
  async (c) => {
    await c.page.keyboard.press('Control+Shift+A');
  },
  'populated',
  true,
);
add('agent-settings', edit, 'populated', true);
add('agent-model-picker', async (c) => {
  await edit(c);
  await button(c.page, 'Browse models');
});
for (const mode of ['empty', 'ordered', 'load-error'] as const)
  add('agent-backups-' + mode, async (c) => {
    const agentId = c.state.agents[0].id;
    const provider = await c.api('provider.save', {
      name: 'Backup audit provider',
      baseUrl: 'https://fixture.invalid/v1',
      models: ['backup-one', 'backup-two', 'backup-three'],
    });
    if (mode === 'ordered')
      await c.api('provider.backups', {
        agentId,
        models: [
          { provider: provider.id, model: 'backup-one' },
          { provider: provider.id, model: 'backup-two' },
        ],
      });
    if (mode === 'load-error') {
      let failed = false;
      await c.page.route('**/api/command', async (route) => {
        if (!failed && route.request().postDataJSON()?.command === 'provider.agentBackups') {
          failed = true;
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local load failure fixture' }),
          });
        } else await route.continue();
      });
    }
    await edit(c);
    await c.page
      .locator('.editing-agent')
      .getByRole('button', { name: /^Backup models/ })
      .click();
    await c.page.locator('.side-panel h2').filter({ hasText: 'Backup models' }).waitFor();
    if (mode === 'ordered') await c.page.locator('.backup-model-list li').first().waitFor();
    if (mode === 'load-error') await c.page.locator('.side-panel [role=alert]').waitFor();
  });
for (const tab of ['Local', 'Enabled'])
  add('agent-skills-' + tab.toLowerCase(), async (c) => {
    await edit(c);
    await agentCollection(c, 'Skills');
    await button(c.page, tab);
  });
add('depth-chat', chat, 'populated', true);
add('agent-avatars', async (c) => {
  await edit(c);
  await button(c.page, 'Change avatar');
});
for (const name of [
  'Instructions',
  'Memories',
  'Skills',
  'Files',
  'Tables',
  'Routines',
  'Usage',
  'Apps',
  'Permissions',
  'Folders',
  'Advanced',
])
  add('agent-' + slug(name), async (c) => {
    await edit(c);
    if (['Instructions', 'Memories', 'Skills', 'Files', 'Tables', 'Routines'].includes(name)) {
      await agentCollection(c, name);
    } else {
      const control = c.page.locator('.editing-agent').getByRole('button', { name, exact: true });
      await control.scrollIntoViewIfNeeded();
      await control.click();
    }
  });
for (const name of ['Browser', 'Files', 'Threads', 'Terminal', 'Agent settings'])
  add(
    'panel-' + slug(name),
    (c) => panel(c, name),
    'populated',
    name === 'Browser' || name === 'Terminal',
  );
add('panel-launcher', async (c) => {
  await chat(c);
  await button(c.page, 'Open side panel');
});
for (const name of ['Big picture', 'Ask about this chat'])
  add('panel-' + slug(name), (c) => panel(c, name));
add('panel-side-answer', async (c) => {
  await panel(c, 'Ask about this chat');
  const agentId = c.state.agents[0].id;
  await c.api('agent.question', { agentId, text: 'What is the next step?' });
  // Reopen to load the durable answer through the real scoped list command.
  await button(c.page, 'Panel menu');
  await button(c.page, 'Open Ask about this chat');
  await c.page.locator('.side-answer').first().waitFor();
});
add('browser-populated', async (c) => {
  await panel(c, 'Browser');
  await button(c.page, 'Open playground');
  await c.page
    .locator('.browser-footer')
    .getByText(/Snapshot view/)
    .waitFor();
});
add('browser-expanded', async (c) => {
  await panel(c, 'Browser');
  await button(c.page, 'Expand browser');
});
for (const name of ['New chat', 'Sidebar filters', 'Edit sidebar tabs'])
  add('menu-' + slug(name), async (c) => {
    await sidebar(c.page);
    await button(c.page, name);
  });
add('menu-agent-actions', async (c) => {
  await sidebar(c.page);
  await c.page.locator('.agent-row').first().hover();
  await c.page
    .getByRole('button', { name: /^Actions for / })
    .first()
    .click();
});
add('dialog-delete-agent', async (c) => {
  await sidebar(c.page);
  await c.page.locator('.agent-row').first().hover();
  await c.page
    .getByRole('button', { name: /^Actions for / })
    .first()
    .click();
  await button(c.page, 'Delete agent');
});
add('dialog-new-channel', async (c) => {
  await sidebar(c.page);
  await button(c.page, 'New chat');
  await c.page
    .locator('.sidebar-menu')
    .getByRole('button', { name: 'New channel', exact: true })
    .click();
});
add('dialog-new-folder', async (c) => {
  await sidebar(c.page);
  await button(c.page, 'New chat');
  await button(c.page, 'New folder');
});
for (const name of ['Workspace settings', 'More pages', 'Help and shortcuts'])
  add('menu-' + slug(name), (c) => button(c.page, name));
for (const name of ['Choose model', 'Add to prompt', 'Pinned messages', 'Search messages'])
  add(
    'chat-' + slug(name),
    async (c) => {
      await chat(c);
      await button(c.page, name);
    },
    'populated',
    name === 'Choose model' || name === 'Add to prompt',
  );
add('chat-message-hover', async (c) => {
  await chat(c);
  await c.page.locator('.message.assistant').first().hover();
});
add('chat-message-menu', async (c) => {
  await chat(c);
  await c.page.locator('.message.assistant').first().hover();
  await c.page.getByRole('button', { name: 'More message actions', exact: true }).first().click();
});
add('chat-reply', async (c) => {
  await chat(c);
  await c.page.locator('.message.assistant').first().hover();
  await c.page.getByRole('button', { name: 'Reply to message', exact: true }).first().click();
});
add('schedule-list', async (c) => {
  await nav(c.page, 'Schedule');
  await button(c.page, 'List');
});
add('routine-create', async (c) => {
  // An empty Calendar hides the header "New routine" by design (Batch 24n B2); List shows it.
  await nav(c.page, 'Schedule');
  await button(c.page, 'List');
  await button(c.page, 'New routine');
});
add('memory-create', async (c) => {
  await nav(c.page, 'Memories');
  await button(c.page, 'Add memory');
});
add('vault-create', async (c) => {
  await nav(c.page, 'Vault');
  await button(c.page, 'Add item');
});
for (const tab of ['Skills', 'MCP servers'])
  add('library-' + slug(tab), async (c) => {
    await nav(c.page, 'Library');
    await c.page.locator('.library-nav').getByRole('button', { name: tab, exact: true }).click();
  });
add('skill-create', async (c) => {
  await nav(c.page, 'Library');
  await c.page.locator('.library-nav').getByRole('button', { name: 'Skills', exact: true }).click();
  await c.page.getByRole('button', { name: 'Create skill', exact: true }).first().click();
});
add('provider-connect', async (c) => {
  await nav(c.page, 'Providers');
  await c.page.getByRole('button', { name: /Add custom provider/ }).click();
});
add('provider-demo', async (c) => {
  await nav(c.page, 'Providers');
  await c.page.locator('.provider-list-row').filter({ hasText: 'Offline demo' }).click();
});
async function marketplaceTab(c: AuditContext, tab: string) {
  // Audit replay establishes a named initial state, not a previous saved search.
  await c.page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('agentdesk:marketplace:')) localStorage.removeItem(key);
  });
  await nav(c.page, 'Marketplace');
  await c.page
    .locator('.marketplace-tabs')
    .getByRole('button', { name: new RegExp('^' + tab) })
    .click();
}

for (const tab of ['Apps', 'Agents', 'Skills'])
  add('marketplace-' + slug(tab), async (c) => {
    await marketplaceTab(c, tab);
  });
add('marketplace-agent-detail', async (c) => {
  await marketplaceTab(c, 'Agents');
  await c.page.locator('.featured-agents>button').first().click();
});
for (const tab of ['Roles & access', 'Remote & mobile'])
  add('team-' + slug(tab), async (c) => {
    await nav(c.page, 'Team');
    await button(c.page, tab);
  });
add(
  'server-pricing',
  async (c) => {
    await nav(c.page, 'Team');
    await button(c.page, 'Add a server · Coming soon');
  },
  'populated',
  true,
);
add('workflow-create', async (c) => {
  await nav(c.page, 'Workflows');
  await button(c.page, 'New workflow');
});
add('workflow-versions', async (c) => {
  await nav(c.page, 'Workflows');
  await button(c.page, 'Version history');
});
// Workflow extension surfaces get both control enumeration and all three layout widths.
async function workflowSurface(c: AuditContext, kind: 'output' | 'note') {
  const workflow = c.state.workflows[0];
  await c.api('workflow.save', {
    id: workflow.id,
    name: workflow.name,
    revision: workflow.revision,
    graph: {
      nodes: [
        {
          id: 'audit-step',
          kind,
          name: kind === 'note' ? 'Canvas note' : 'Canvas output',
          x: 0,
          y: 0,
          text: kind === 'note' ? 'Saved note' : 'Saved output',
          ...(kind === 'output' ? { outputMode: 'result', outputTitle: 'Receipt' } : {}),
        },
      ],
      edges: [],
    },
  });
  // The editor intentionally retains its draft across same-ID snapshot updates.
  // Mount against the completed fixture save, rather than racing an older SSE snapshot.
  await c.page.reload();
  await nav(c.page, 'Workflows');
  await c.page
    .getByRole('searchbox', { name: 'Search canvas nodes', exact: true })
    .fill(kind === 'note' ? 'Canvas note' : 'Canvas output');
  await c.page.locator('.workflow-node-search-results button').first().click();
  await c.page.getByRole('searchbox', { name: 'Search canvas nodes', exact: true }).fill('');
}
add('workflow-node-tools', async (c) => {
  await workflowSurface(c, 'note');
});
add('workflow-isolated-output', async (c) => {
  await workflowSurface(c, 'output');
  await c.page
    .locator('[data-node-id="audit-step"]')
    .getByRole('button', { name: 'Run step', exact: true })
    .click();
  await c.page.locator('.node-result summary').waitFor();
});
add('workflow-conditional-join', async (c) => {
  const workflow = c.state.workflows[0];
  await c.api('workflow.save', {
    id: workflow.id,
    name: workflow.name,
    revision: workflow.revision,
    graph: {
      nodes: [
        { id: 'seed', kind: 'prompt', name: 'Seed', x: 0, y: 0, text: 'Branch context' },
        {
          id: 'choice',
          kind: 'condition',
          name: 'Choice',
          x: 300,
          y: 0,
          text: '',
          check: 'not-empty',
        },
        {
          id: 'join',
          kind: 'output',
          name: 'Branch join',
          x: 600,
          y: 0,
          text: '',
          outputMode: 'result',
        },
      ],
      edges: [
        { id: 'a', from: 'seed', to: 'choice', type: 'text' },
        { id: 'yes', from: 'choice', to: 'join', type: 'text', branch: 'yes' },
        { id: 'no', from: 'choice', to: 'join', type: 'text', branch: 'no' },
      ],
    },
  });
  await c.api('workflow.run', { id: workflow.id, requestId: 'conditional-audit' });
  await c.page.reload();
  await nav(c.page, 'Workflows');
  await c.page
    .getByRole('searchbox', { name: 'Search canvas nodes', exact: true })
    .fill('Branch join');
  await c.page.locator('.workflow-node-search-results button').first().click();
  await c.page.locator('[data-node-id="join"] .node-result summary').waitFor();
});
add('workflow-output-notification', async (c) => {
  await workflowSurface(c, 'output');
  await c.page
    .getByRole('combobox', { name: 'Output destination', exact: true })
    .selectOption('notification');
});
add('workflow-node-search', async (c) => {
  await workflowSurface(c, 'note');
  await c.page.getByRole('searchbox', { name: 'Search canvas nodes', exact: true }).fill('Canvas');
});
add('workflow-paused', async (c) => {
  await workflowSurface(c, 'output');
  await button(c.page, 'Active · automatic triggers on');
  await c.page
    .getByRole('button', { name: 'Paused · automatic triggers off', exact: true })
    .waitFor();
});
add('workflow-add-node', async (c) => {
  await nav(c.page, 'Workflows');
  await c.page.locator('.add-node-button').click();
});
export async function fixtures(
  request: APIRequestContext,
  base: string,
  seed: boolean,
  anonymous = false,
  members = false,
) {
  if (anonymous)
    return { api: async () => ({ deliveries: [], runs: [], browserTabs: [] }), state: {} };
  await fixtureLogin(request, base);
  const api = async (command: string, input: unknown = {}) => {
    const session = await fixtureLogin(request, base);
    const r = await request.post(base + '/api/command', {
      data: { command, input, requestId: crypto.randomUUID() },
      headers: { 'X-CSRF-Token': session.csrf },
    });
    if (!r.ok()) throw new Error(`Fixture ${command}: ${r.status()} ${await r.text()}`);
    return (await r.json()).result;
  };
  await request.get(base + '/api/session');
  if (seed) {
    await api('workspace.demo');
    const s = await api('workspace.snapshot');
    await api('agent.create', {
      name: 'A very long teammate name that must never collide with adjacent controls or status'.slice(
        0,
        80,
      ),
      title: 'Long unbroken title ' + 'W'.repeat(150),
    });
    await api('memory.save', {
      agentId: s.agents[0].id,
      text: 'Audit long context ' + 'W'.repeat(200),
      always: false,
    });
    await api('thread.create', {
      agentId: s.agents[0].id,
      name: 'Audit thread with a long title that must wrap safely across narrow viewports',
    });
  }
  if (members) {
    const session = await fixtureLogin(request, base),
      snapshot = await api('workspace.snapshot');
    const response = await request.post(base + '/api/team/invite', {
      data: {
        email: 'audit-member@example.test',
        role: 'member',
        agentIds: [snapshot.agents[0].id],
      },
      headers: { 'X-CSRF-Token': session.csrf },
    });
    if (!response.ok()) throw Error('Fixture invitation failed');
    const token = (await response.json()).result.token;
    const member = await httpRequest.newContext({ extraHTTPHeaders: { Origin: base } });
    try {
      const accepted = await member.post(base + '/api/auth/accept', {
        data: {
          token,
          email: 'audit-member@example.test',
          password: 'Disposable-member-fixture-password-932!',
        },
      });
      if (!accepted.ok()) throw Error('Fixture invitation acceptance failed');
    } finally {
      await member.dispose();
    }
  }
  return { api, state: await api('workspace.snapshot') };
}

// Anonymous identity surfaces use real setup/login state in disposable audit servers.
for (const screen of ['setup', 'login', 'invite'] as const)
  states.push({
    id: 'auth-' + screen,
    profile: 'anonymous',
    fast: true,
    open: async ({ page, base }) => {
      if (screen !== 'setup') {
        const session = await fixtureLogin(page.request, base);
        if (screen === 'invite') {
          const response = await page.request.post(base + '/api/team/invite', {
            data: { email: 'invitee@example.test', role: 'member', agentIds: [] },
            headers: { 'X-CSRF-Token': session.csrf },
          });
          const data = await response.json();
          await page.context().clearCookies();
          await page.goto(base + '/?invite=' + data.result.token);
          return;
        }
      }
      await page.context().clearCookies();
      await page.goto(base);
    },
  });
add('workflow-triggers', async (c) => {
  await nav(c.page, 'Workflows');
  await button(c.page, 'Triggers');
});
add('team-members-loaded', async (c) => {
  await nav(c.page, 'Team');
  await button(c.page, 'Refresh members');
});
add('team-invite-created', async (c) => {
  await nav(c.page, 'Team');
  await c.page.getByLabel('Invitation email', { exact: true }).fill('layout-invite@example.test');
  await button(c.page, 'Create invitation link');
});

add('folders-populated', async (c) => {
  const folder = await c.api('folder.save', { name: 'Audit work' });
  await c.api('item.move', { kind: 'agents', id: c.state.agents[0].id, folder: folder.id });
  await c.page.reload();
  await sidebar(c.page);
  await button(c.page, 'New chat');
  await button(c.page, 'New folder');
});
add('mcp-pending-approval', async (c) => {
  const server = await c.api('mcp.save', {
    name: 'Local audit fixture',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs')],
    enabled: true,
  });
  await c.api('mcp.request', {
    id: server.id,
    tool: 'echo',
    args: { text: 'Explicit audit fixture' },
  });
  await nav(c.page, 'Library');
  await c.page
    .locator('.library-nav')
    .getByRole('button', { name: 'MCP servers', exact: true })
    .click();
});
add('workflow-private-webhook', async (c) => {
  await nav(c.page, 'Workflows');
  await button(c.page, 'Triggers');
  await button(c.page, 'Create or rotate webhook token');
});

add(
  'command-provider-manager',
  async (c) => {
    await nav(c.page, 'Providers');
    await button(c.page, 'Command providers & accounts');
  },
  'populated',
  true,
);
for (const tab of [
  'Ask & helpers',
  'Create & transfer',
  'Memory review',
  'Policies & tasks',
  'Routines & workflows',
])
  add(
    'agent-tools-' + slug(tab),
    async (c) => {
      await chat(c);
      await button(c.page, 'Workspace tools');
      await button(c.page, tab);
    },
    'populated',
    tab === 'Ask & helpers',
  );
add(
  'crm-create',
  async (c) => {
    await nav(c.page, 'CRM');
    await button(c.page, 'New customer');
  },
  'populated',
  true,
);
add('crm-records', async (c) => {
  await c.api('customer.save', {
    name: 'Explicit audit customer',
    email: 'fixture@example.test',
    notes: 'Local UI fixture only',
    tags: ['audit'],
  });
  await nav(c.page, 'CRM');
});
add(
  'mail-connection',
  async (c) => {
    await nav(c.page, 'Email');
    await button(c.page, 'Mail connection');
  },
  'populated',
  true,
);
add(
  'mail-compose',
  async (c) => {
    await nav(c.page, 'Email');
    await button(c.page, 'Compose email');
  },
  'populated',
  true,
);
add('mail-draft-template', async (c) => {
  await c.api('mail.draft', {
    to: 'fixture@example.test',
    subject: 'Explicit fixture draft',
    text: 'Unsent fixture',
  });
  await c.api('mail.template', { name: 'Fixture greeting', text: 'Fixture greeting body' });
  await nav(c.page, 'Email');
  await button(c.page, 'Explicit fixture draft');
});
add('marketplace-local-catalog', async (c) => {
  await nav(c.page, 'Marketplace');
  await button(c.page, 'Versioned local catalog');
});
add(
  'mcp-accounts-grants',
  async (c) => {
    await nav(c.page, 'Library');
    await c.page
      .locator('.library-nav')
      .getByRole('button', { name: 'MCP servers', exact: true })
      .click();
    await button(c.page, 'MCP accounts & grants');
  },
  'populated',
  true,
);

add('mail-reader', async (c) => {
  await c.api('mail.configure', {
    host: '127.0.0.1',
    imapPort: c.mail!.imapPort,
    smtpPort: c.mail!.smtpPort,
    user: 'owner@example.test',
    password: 'fixture-only-mail',
    tls: false,
  });
  await c.api('mail.sync');
  await nav(c.page, 'Email');
  await c.page.getByRole('button', { name: /^Fixture message/ }).click();
});
add('agent-tools-proposal-review', async (c) => {
  await chat(c);
  await button(c.page, 'Workspace tools');
  await button(c.page, 'Create & transfer');
  await c.page
    .getByLabel('Describe an agent', { exact: true })
    .fill('An explicit audit review assistant');
  await button(c.page, 'Propose agent');
  await c.page.getByLabel('Proposed name', { exact: true }).waitFor();
});
add('agent-tools-memory-proposal', async (c) => {
  await c.api('agent.review', { agentId: c.state.agents[0].id });
  await chat(c);
  await button(c.page, 'Workspace tools');
  await button(c.page, 'Memory review');
  await c.page.getByRole('button', { name: 'Approve review', exact: true }).first().waitFor();
});
add('agent-nested-helper', async (c) => {
  await c.api('agent.helper', { agentId: c.state.agents[0].id, text: 'Explicit audit sub-task' });
  // The existing depth resource loaded before this out-of-band fixture command.
  // Remount it from the completed helper before inventory/replay.
  await c.page.reload();
  await chat(c);
  await c.page.locator('summary').filter({ hasText: 'Nested helper · complete' }).waitFor();
});
add('agent-live-plan', async (c) => {
  await c.api('settings.update', { showSteps: true });
  const provider = await c.api('runner.save', {
    name: 'Audit command fixture',
    command: process.execPath,
    args: [resolve('tests/fixtures/command-agent.mjs')],
    models: ['fixture-model'],
  });
  const a = await c.api('agent.create', {
    name: 'Audit command agent',
    provider: provider.id,
    model: 'fixture-model',
  });
  await c.api('message.send', {
    agentId: a.id,
    text: 'Audit plan fixture',
    clientMessageId: 'audit-plan',
  });
  await c.page.reload();
  await sidebar(c.page);
  await c.page.locator('.agent-hit').filter({ hasText: 'Audit command agent' }).click();
  await c.page.getByText('Live plan', { exact: true }).waitFor();
});
add('command-provider-configured', async (c) => {
  const p = await c.api('runner.save', {
    name: 'Configured audit command',
    command: process.execPath,
    args: [resolve('tests/fixtures/command-agent.mjs')],
    models: ['fixture-model'],
    signInArgs: ['--signin'],
  });
  await c.api('runner.detect', { id: p.id });
  await nav(c.page, 'Providers');
  await button(c.page, 'Command providers & accounts');
});
add('crm-edit', async (c) => {
  await c.api('customer.save', {
    name: 'Edit fixture customer',
    notes: 'Explicit customer fixture',
  });
  await nav(c.page, 'CRM');
  await button(c.page, 'Edit Edit fixture customer');
});
add('mcp-agent-approval', async (c) => {
  const server = await c.api('mcp.save', {
    name: 'Agent approval fixture',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs')],
    enabled: true,
  });
  await c.api('mcp.grant', { serverId: server.id, agentId: c.state.agents[0].id, tools: [] });
  await c.api('mcp.request', {
    id: server.id,
    agentId: c.state.agents[0].id,
    tool: 'echo',
    args: { text: 'Agent approval fixture' },
  });
  await nav(c.page, 'Library');
  await c.page
    .locator('.library-nav')
    .getByRole('button', { name: 'MCP servers', exact: true })
    .click();
});
add('workflow-folder', async (c) => {
  await c.api('workflow.folder', { id: c.state.workflows[0].id, folder: 'Audit folder' });
  await nav(c.page, 'Workflows');
});

add('mcp-signin-flow', async (c) => {
  await c.api('mcp.save', {
    name: 'OAuth audit fixture',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs')],
    enabled: true,
  });
  await nav(c.page, 'Library');
  await c.page
    .locator('.library-nav')
    .getByRole('button', { name: 'MCP servers', exact: true })
    .click();
  await button(c.page, 'MCP accounts & grants');
  await c.page
    .getByLabel('Account/grant MCP server', { exact: true })
    .selectOption({ label: 'OAuth audit fixture' });
  for (const [label, value] of [
    ['MCP account name', 'Fixture account'],
    ['Authorization endpoint', c.oauth!.base + '/authorize'],
    ['Token endpoint', c.oauth!.base + '/token'],
    ['OAuth client ID', 'fixture-client'],
    ['Registered redirect URI', c.base + '/api/mcp/oauth/callback'],
  ])
    await c.page.getByLabel(label, { exact: true }).fill(value);
  await button(c.page, 'Start MCP sign-in');
  await c.page.getByLabel('Returned authorization code', { exact: true }).waitFor();
});

// Round 7: exercise live empty, populated, edit and confirmation states in both crawls.
add(
  'library-real-files',
  async (c) => {
    // Replay starts with the state's captured storage, which may contain its empty search.
    // Scope/view persistence is exercised by the dedicated journey, not fixture setup.
    await c.page.evaluate(() => {
      for (const key of Object.keys(localStorage))
        if (key.startsWith('agentdesk:library:') || key.startsWith('agentdesk:library-view:'))
          localStorage.removeItem(key);
    });
    await c.api('message.send', {
      agentId: c.state.agents[0].id,
      conversationId: c.state.agents[0].id,
      text: 'Fixture attachment',
      clientMessageId: 'audit-file-message',
      attachments: [{ name: 'fixture.txt', size: 3, content: 'data:text/plain;base64,YWJj' }],
    });
    await nav(c.page, 'Library');
  },
  'populated',
  true,
);
add(
  'storage-confirmation',
  async (c) => {
    if (!c.dataDir) throw Error('Disposable audit directory required');
    mkdirSync(join(c.dataDir, 'trash'), { recursive: true });
    writeFileSync(join(c.dataDir, 'trash', 'fixture-old.txt'), 'fixture cleanup candidate');
    await settings(c, 'Storage', true);
    await button(c.page, 'Inspect storage');
    await button(c.page, 'Review cleanup');
  },
  'populated',
  true,
);

add(
  'table-editor',
  async (c) => {
    await edit(c);
    await agentCollection(c, 'Tables');
    await button(c.page, 'New table');
  },
  'populated',
  true,
);
add(
  'table-populated',
  async (c) => {
    const t = await c.api('table.save', {
      name: 'Fixture table',
      columns: ['Name', 'Notes'],
      grants: [{ agentId: c.state.agents[0].id, write: true }],
    });
    await c.api('table.rows', { id: t.id, rows: [['Fixture', 'Actual stored row']] });
    await edit(c);
    await agentCollection(c, 'Tables');
  },
  'populated',
  true,
);
add(
  'site-published',
  async (c) => {
    await c.api('site.publish', {
      name: 'Fixture site',
      agentId: c.state.agents[0].id,
      files: [{ path: 'index.html', content: '<h1>Local fixture site</h1>' }],
    });
    await settings(c, 'Sites', true);
  },
  'populated',
  true,
);
add('browser-profile', (c) => settings(c, 'Browser profiles', true), 'populated', true);
add('sessions-live', (c) => settings(c, 'Profile'), 'populated', true);
add(
  'shortcut-recorder',
  async (c) => {
    await settings(c, 'Keyboard');
  },
  'populated',
  true,
);
add(
  'notification-rule',
  async (c) => {
    await settings(c, 'Notifications');
    await button(c.page, 'Add notification rule');
  },
  'populated',
  true,
);
add(
  'connection-configured',
  async (c) => {
    await c.api('connection.save', {
      name: 'Fixture argv',
      kind: 'command',
      command: process.execPath,
      args: ['-e', 'process.stdout.write("Fixture connection response")'],
      agentIds: [c.state.agents[0].id],
    });
    await nav(c.page, 'Marketplace');
    await button(c.page, 'Apps');
  },
  'populated',
  true,
);
add(
  'browser-teach',
  async (c) => {
    await panel(c, 'Browser');
    // Set up an actual ready playground, independent of prior page/browser-tab state.
    await c.api('browser.open', { agentId: c.state.agents[0].id, url: 'agentdesk://welcome' });
    await c.page.getByAltText('Live Chromium page screenshot. Click to interact.').waitFor();
    await button(c.page, 'Teach a task');
  },
  'populated',
  true,
);
add(
  'browser-voice',
  async (c) => {
    await chat(c);
    await c.page.getByRole('button', { name: 'Voice conversation', exact: true }).click();
  },
  'populated',
  true,
);

add(
  'saved-tabs-editor',
  async (c) => {
    await sidebar(c.page);
    await button(c.page, 'Edit sidebar tabs');
    await button(c.page, 'Manage saved tabs');
  },
  'populated',
  true,
);

add(
  'agent-history-confirmation',
  async (c) => {
    await edit(c);
    await c.page
      .locator('.editing-agent')
      .getByRole('button', { name: 'Advanced', exact: true })
      .click();
    await button(c.page, 'Delete history');
  },
  'populated',
);
add(
  'inline-routine-editor',
  async (c) => {
    await edit(c);
    await agentCollection(c, 'Routines');
    await button(c.page, 'Create routine in side panel');
  },
  'populated',
);
add(
  'browser-lesson-saved',
  async (c) => {
    const tab = await c.api('browser.open', { agentId: c.state.agents[0].id });
    await c.api('browser.lesson', {
      agentId: c.state.agents[0].id,
      tabId: tab.id,
      name: 'Fixture lesson',
      steps: [{ kind: 'type', selector: '#idea', text: 'A fixture idea' }],
    });
    await panel(c, 'Browser');
    await button(c.page, 'Teach a task');
  },
  'populated',
);
add(
  'terminal-output',
  async (c) => {
    await c.api('terminal.run', { command: process.execPath, args: ['--version'] });
    await panel(c, 'Terminal');
  },
  'populated',
  true,
);

for (const [id, label] of [
  ['operations-status', 'Operations status'],
  ['phone-companion', 'Phone and browser companion'],
  ['external-messaging', 'External messaging'],
] as const) {
  add(
    id,
    async (c) => {
      await settings(c, 'General');
      await c.page.getByRole('region', { name: label, exact: true }).scrollIntoViewIfNeeded();
    },
    'populated',
    true,
  );
}
add(
  'appearance-controls',
  async (c) => {
    await settings(c, 'Appearance');
    await c.page.getByRole('region', { name: 'Language and appearance' }).scrollIntoViewIfNeeded();
  },
  'populated',
  true,
);
add(
  'public-adapters',
  async (c) => {
    await nav(c.page, 'Providers');
    await button(c.page, 'Command providers & accounts');
    await c.page.getByRole('region', { name: 'Public command adapters' }).scrollIntoViewIfNeeded();
  },
  'populated',
  true,
);

add(
  'team-agent-permissions',
  async (c) => {
    await nav(c.page, 'Team');
    await button(c.page, 'Refresh members');
    await c.page
      .getByRole('combobox', { name: 'Role for audit-member@example.test', exact: true })
      .waitFor();
  },
  'populated',
  true,
);

add(
  'browser-profile-named',
  async (c) => {
    await settings(c, 'Browser profiles', true);
    await c.page.getByLabel('Session sharing', { exact: true }).selectOption('named');
    await c.page.getByLabel('Profile name', { exact: true }).fill('audit-profile');
  },
  'populated',
  true,
);

add(
  'browser-secure-input',
  async (c) => {
    if (!c.login) throw Error('Disposable login fixture required');
    const tab = await c.api('browser.open', { agentId: c.state.agents[0].id, url: c.login.base });
    const refs = await c.api('browser.snapshot', { id: tab.id });
    await c.api('vault.save', {
      name: 'Local audit login',
      kind: 'login',
      website: c.login.base,
      username: 'fixture',
      secret: 'fixture-not-a-real-secret',
    });
    await c.api('browser.login', {
      id: tab.id,
      usernameRef: refs.filter((r: any) => r.tag === 'input')[0].ref,
      passwordRef:
        refs.find((r: any) => r.tag === 'input' && r.type === 'password')?.ref ||
        refs.filter((r: any) => r.tag === 'input')[1].ref,
      submitRef: refs.find((r: any) => r.tag === 'button').ref,
    });
    await panel(c, 'Browser');
    await c.page.getByLabel('Secure login value', { exact: true }).waitFor();
  },
  'populated',
  true,
);

add(
  'task-preview-pending',
  async (c) => {
    const agent = c.state.agents[0];
    await c.api('agent.update', { id: agent.id, previewTasks: true });
    await c.api('message.send', {
      agentId: agent.id,
      text: 'Review this task and its execution boundary before any work. '.repeat(6),
      clientMessageId: 'audit-preview-pending',
    });
    await c.api('message.send', {
      agentId: agent.id,
      text: 'Independently review the second queued task and its permitted actions. '.repeat(6),
      clientMessageId: 'audit-preview-second',
    });
    await c.page.reload();
    await chat(c);
    await c.page.getByRole('region', { name: 'Task preview', exact: true }).first().waitFor();
  },
  'populated',
  true,
);

async function rotatedChat(c: AuditContext) {
  const agent = c.state.agents[0];
  await c.api('message.send', {
    agentId: agent.id,
    text: 'Retain the original context in its own readable thread. '.repeat(90),
    clientMessageId: 'audit-context-original',
  });
  const settle = async () => {
    if (!c.dataDir) throw new Error('Disposable fixture directory required');
    // This is fixture synchronization, not the command under audit. Read the local
    // database rather than flooding authenticated HTTP/session endpoints while the
    // real renderer and runtime are still working. Production quotas stay unchanged.
    const { Core } = await import('../../server/core');
    const { Store } = await import('../../server/db');
    const store = new Store(c.dataDir);
    const core = new Core(store);
    try {
      const until = Date.now() + 15000;
      while (Date.now() < until) {
        const state = core.snapshot();
        if (!state.deliveries.some((d) => ['running', 'queued'].includes(d.status))) return state;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw Error('Rotation fixture did not settle');
    } finally {
      store.close();
    }
  };
  await settle();
  await c.api('agent.update', { id: agent.id, contextWindow: 1024, autoRotateContext: true });
  await c.api('message.send', {
    agentId: agent.id,
    text: 'Use fresh context for this new chat.',
    clientMessageId: 'audit-context-fresh',
  });
  const state = await settle();
  const archive = state.threads.find((t: any) => t.rotationSource === agent.id);
  if (!archive) throw Error('Context rotation did not retain an archive');
  await c.page.reload();
  await chat(c);
  return archive;
}
add(
  'context-rotated',
  async (c) => {
    await rotatedChat(c);
  },
  'populated',
  true,
);
add(
  'context-archive',
  async (c) => {
    const archive = await rotatedChat(c);
    await c.page
      .locator('.thread-strip')
      .getByRole('button', { name: archive.name, exact: true })
      .click();
  },
  'populated',
);

add(
  'palette-file-loaded',
  async (c) => {
    await settings(c, 'Appearance');
    await c.page.getByLabel('Import palette file', { exact: true }).setInputFiles({
      name: 'original-palette.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          format: 'agentdesk-palette',
          version: 1,
          name: 'Original audit palette',
          background: '#101010',
          foreground: '#eeeeee',
          accent: '#aaaaaa',
        }),
      ),
    });
    await c.page
      .getByRole('region', { name: 'Palette files', exact: true })
      .scrollIntoViewIfNeeded();
  },
  'populated',
  true,
);
add(
  'notification-overrides',
  async (c) => {
    await c.api('agent.update', { id: c.state.agents[0].id, notificationLevel: 'needs-me' });
    await c.api('settings.update', { taskSound: 'soft', browserSound: true });
    await settings(c, 'Notifications');
  },
  'populated',
  true,
);
add(
  'mail-tagged',
  async (c) => {
    await c.api('mail.rule', { field: 'subject', contains: 'Fixture', tag: 'Review' });
    await states.find((s) => s.id === 'mail-reader')!.open(c);
    const rows = (await c.api('depth.list')).mailMessages;
    await c.api('mail.tags', { id: rows[0].id, tags: ['Keep'] });
    await c.page.reload();
    await nav(c.page, 'Email');
    await c.page
      .getByRole('button', { name: /^Fixture message/ })
      .first()
      .click();
  },
  'populated',
  true,
);

add(
  'usage-reported-shares',
  async (c) => {
    let calls = 0;
    const fixture = createHttpServer((_req, res) => {
      calls++;
      res.setHeader('Content-Type', 'text/event-stream');
      res.end(
        'data: ' +
          JSON.stringify({
            choices: [{ delta: { content: 'Local usage fixture result' } }],
            usage: {
              prompt_tokens: 10,
              completion_tokens: 5,
              cost: calls === 1 ? 1 : 3,
              prompt_tokens_details: { cached_tokens: 4, cache_creation_tokens: 1 },
            },
          }) +
          '\n\ndata: [DONE]\n\n',
      );
    });
    await new Promise<void>((r) => fixture.listen(0, '127.0.0.1', r));
    try {
      const port = (fixture.address() as { port: number }).port;
      const provider = await c.api('provider.save', {
        name: 'Local reported-usage fixture',
        baseUrl: `http://127.0.0.1:${port}/v1`,
        models: ['fixture'],
        apiKey: 'fixture-only',
      });
      for (const name of ['Reported quarter', 'Reported remainder']) {
        const agent = await c.api('agent.create', {
          name,
          provider: provider.id,
          model: 'fixture',
        });
        const delivery = await c.api('message.send', {
          agentId: agent.id,
          text: 'Local accounting fixture, not a live service.',
          clientMessageId: 'usage-' + name.replaceAll(' ', '-'),
        });
        const end = Date.now() + 6000;
        let complete = false;
        while (Date.now() < end) {
          const state = await c.api('workspace.snapshot');
          const row = state.deliveries.find((d: any) => d.id === delivery.id);
          if (row?.status === 'error') throw Error('Local reported usage fixture failed');
          if (row?.status === 'complete') {
            if (row.usage?.cost === undefined) throw Error('Fixture did not persist reported cost');
            complete = true;
            break;
          }
          await new Promise((r) => setTimeout(r, 20));
        }
        if (!complete) throw Error('Reported usage fixture did not complete');
      }
      await nav(c.page, 'Usage');
    } finally {
      fixture.closeAllConnections();
      await new Promise<void>((r) => fixture.close(() => r()));
    }
  },
  'populated',
  true,
);

// Additional depth disclosure/thread controls belong in the all-control inventory too.
add(
  'team-direct-thread',
  async (c) => {
    const member = (await c.api('team.state')).members.find(
      (m: any) => m.name === 'audit-member@example.test',
    );
    if (!member) throw new Error('Authenticated direct-thread peer missing');
    await c.api('team.send', {
      peerId: member.id,
      text: 'Local walkthrough thread',
      clientId: 'walkthrough-thread',
    });
    await nav(c.page, 'Team');
    await c.page.locator('.team-depth select').nth(1).selectOption(member.id);
    await c.page
      .locator('.direct-thread')
      .getByText('Local walkthrough thread', { exact: true })
      .waitFor();
  },
  'populated',
  true,
);

for (const expanded of [false, true])
  add(
    'depth-disclosures-' + (expanded ? 'open' : 'closed'),
    async (c) => {
      if (!c.dataDir) throw new Error('Disposable fixture directory required');
      const { Core } = await import('../../server/core');
      const { Store } = await import('../../server/db');
      const core = new Core(new Store(c.dataDir));
      try {
        const agent = c.state.agents[0],
          now = Date.now();
        for (const quiet of [false, true]) {
          const id = 'walkthrough-' + (quiet ? 'quiet' : 'trace');
          core.delivery({
            id,
            agentId: agent.id,
            conversationId: agent.id,
            clientMessageId: id,
            text: 'Local display fixture',
            status: 'complete',
            queueOrder: 0,
            createdAt: now,
            lane: 'main',
            quiet,
            suppressNotification: quiet,
            workSteps: quiet
              ? []
              : [
                  {
                    id: id + '-step',
                    sequence: 1,
                    tool: 'local.lookup',
                    inputShape: { query: 'string' },
                    outcome: 'done',
                    startedAt: now,
                    durationMs: 12,
                  },
                ],
          });
          core.message({
            id: id + '-answer',
            deliveryId: id,
            agentId: agent.id,
            conversationId: agent.id,
            role: 'assistant',
            text: quiet ? 'Quiet display fixture' : 'Trace display fixture',
            status: 'complete',
            pinned: false,
            createdAt: now,
          });
        }
      } finally {
        core.store.close();
      }
      await c.page.reload();
      await chat(c);
      const trace = c.page
        .locator('.delivery-trace')
        .filter({ has: c.page.locator('.work-steps li') });
      if (expanded) await trace.locator('summary').click();
      await c.page.locator('details.quiet-run summary').waitFor();
    },
    'populated',
    true,
  );

for (const variant of ['pending', 'selected', 'answered'] as const)
  add(
    'questions-' + variant,
    async (c) => {
      const answered = variant === 'answered';
      const rows = await c.api('workspace.snapshot');
      const agent =
        rows.agents.find((row: { name: string }) => row.name === 'Question audit teammate') ||
        (await c.api('agent.create', { name: 'Question audit teammate' }));
      const state = await c.api('workspace.snapshot');
      const question = state.questions.find((row: { agentId: string }) => row.agentId === agent.id);
      if (answered && question.status === 'pending')
        await c.api('question.answer', { id: question.id, option: 0 });
      // Seeded API mutations can occur before the page's first event subscription.
      await c.page.reload();
      await chat(c);
      await sidebar(c.page);
      await c.page
        .getByRole('button', { name: 'Open Question audit teammate', exact: true })
        .click();
      if (answered) await c.page.getByRole('button', { name: /^Questions \(0\)$/ }).click();
      await c.page.locator('.question-card').waitFor();
      if (variant === 'selected')
        await c.page.locator('.question-card input[type=radio]').first().check();
    },
    'populated',
    true,
  );

for (const ready of [false, true])
  add(
    'delegation-' + (ready ? 'ready' : 'pending'),
    async (c) => {
      const name = 'Delegation audit lead';
      const state = await c.api('workspace.snapshot');
      const lead =
        state.agents.find((row: { name: string }) => row.name === name) ||
        (await c.api('agent.create', { name }));
      const peer =
        state.agents.find((row: { name: string }) => row.name === 'Delegation audit peer') ||
        (await c.api('agent.create', { name: 'Delegation audit peer' }));
      if (!c.dataDir) throw new Error('Disposable fixture directory required');
      const { Core } = await import('../../server/core');
      const { Store } = await import('../../server/db');
      const core = new Core(new Store(c.dataDir));
      try {
        const source = core.enqueue({
          agentId: lead.id,
          text: 'Local display fixture task',
          clientMessageId: 'audit-delegation-root',
        });
        core.delivery({ ...source, status: 'complete', repliesPaused: true });
        const child = core.enqueue({
          agentId: peer.id,
          text: 'Local display fixture peer task',
          clientMessageId: 'audit-delegation-peer',
          sender: lead.id,
          parentDeliveryId: source.id,
          delegationPath: [lead.id, peer.id],
        });
        core.delivery({ ...child, status: ready ? 'complete' : 'held' });
        if (ready)
          core.message({
            id: 'audit-delegation-response',
            agentId: peer.id,
            conversationId: peer.id,
            deliveryId: child.id,
            role: 'assistant',
            text: 'Local display fixture reply',
            status: 'complete',
            createdAt: Date.now(),
            pinned: false,
          });
      } finally {
        core.store.close();
      }
      await c.page.reload();
      await chat(c);
      await sidebar(c.page);
      await c.page.getByRole('button', { name: 'Open ' + name, exact: true }).click();
      await c.page.locator('.delegation-card').waitFor();
    },
    'populated',
    true,
  );

add(
  'browser-parameterized-skill',
  async (c) => {
    const tab = await c.api('browser.open', { agentId: c.state.agents[0].id });
    await c.api('browser.lesson', {
      agentId: c.state.agents[0].id,
      tabId: tab.id,
      name: 'Reviewed idea',
      steps: [
        { kind: 'type', selector: '#idea', text: 'ordinary example' },
        { kind: 'press', key: 'Enter' },
      ],
      parameters: { idea: 0 },
    });
    await panel(c, 'Browser');
    await button(c.page, 'Teach a task');
  },
  'populated',
  true,
);
add(
  'browser-recording-status',
  async (c) => {
    const tab = await c.api('browser.open', { agentId: c.state.agents[0].id });
    await c.api('browser.takeover', { id: tab.id, takeover: true });
    await c.api('browser.teach', { id: tab.id, recording: true });
    await panel(c, 'Browser');
    await c.page.getByAltText('Live Chromium page screenshot. Click to interact.').waitFor();
    await c.page.locator('.browser-owner-input button:not(:disabled)').first().waitFor();
  },
  'populated',
  true,
);
add(
  'browser-activity-thumbnail',
  async (c) => {
    await c.api('browser.open', { agentId: c.state.agents[0].id });
    await c.api('browser.open', { agentId: c.state.agents[0].id });
    await chat(c);
    await button(c.page, 'Open side panel');
    await button(c.page, 'Refresh page thumbnail');
    await c.page.getByAltText('Current browser page thumbnail').waitFor();
  },
  'populated',
  true,
);

add(
  'browser-stop-recording',
  async (c) => {
    await states.find((state) => state.id === 'browser-recording-status')!.open(c);
    await button(c.page, 'Teach a task');
  },
  'populated',
  true,
);

for (const variant of ['tokens', 'invalid-range', 'empty-range', 'refresh-error', 'about'] as const)
  add(
    'usage-' + variant,
    async (c) => {
      await states.find((state) => state.id === 'usage-reported-shares')!.open(c);
      if (variant === 'tokens')
        await c.page.getByRole('combobox', { name: 'Metric', exact: true }).selectOption('tokens');
      if (variant === 'invalid-range' || variant === 'empty-range') {
        const tomorrow = new Date(Date.parse(new Date().toISOString().slice(0, 10)) + 86400000)
          .toISOString()
          .slice(0, 10);
        await c.page.getByLabel('Usage from', { exact: true }).fill(tomorrow);
        if (variant === 'empty-range')
          await c.page.getByLabel('Usage to', { exact: true }).fill(tomorrow);
      }
      if (variant === 'refresh-error') {
        await c.page.route('**/api/command', async (route) => {
          if (route.request().postDataJSON()?.command === 'workspace.snapshot') {
            await route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({ error: 'Local refresh unavailable' }),
            });
            await c.page.unroute('**/api/command');
          } else await route.continue();
        });
        await button(c.page, 'Refresh');
        await c.page.getByRole('alert').waitFor();
      }
      if (variant === 'about')
        await c.page.getByText('About these estimates', { exact: true }).click();
    },
    'populated',
    true,
  );

for (const variant of [
  'grid',
  'search-empty',
  'folder-draft',
  'folder-error',
  'refresh-error',
] as const)
  add(
    'library-' + variant,
    async (c) => {
      await states.find((state) => state.id === 'library-real-files')!.open(c);
      await c.page.locator('.library-file').first().waitFor();
      if (variant === 'grid') await button(c.page, 'Grid view');
      if (variant === 'search-empty')
        await c.page
          .getByRole('textbox', { name: 'Search files', exact: true })
          .fill('No matching fixture');
      if (variant === 'folder-draft' || variant === 'folder-error')
        await c.page.locator('.library-file').first().getByRole('textbox').fill('Research');
      if (variant === 'folder-error' || variant === 'refresh-error') {
        const command = variant === 'folder-error' ? 'library.folder' : 'library.list';
        await c.page.route('**/api/command', async (route) => {
          if (route.request().postDataJSON()?.command === command) {
            await route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({ error: 'Local file request interrupted' }),
            });
            await c.page.unroute('**/api/command');
          } else await route.continue();
        });
        if (variant === 'folder-error')
          await c.page
            .getByRole('button', { name: 'Save folder for fixture.txt', exact: true })
            .click();
        else await button(c.page, 'Refresh files');
        await c.page.locator('.file-library').getByRole('alert').waitFor();
      }
    },
    'populated',
    true,
  );

for (const variant of [
  'category',
  'search-empty',
  'load-error',
  'custom-error',
  'skills-category',
  'skill-error',
  'install-error',
] as const)
  add(
    'marketplace-' + variant,
    async (c) => {
      const interrupted = async (command: string) => {
        await c.page.route('**/api/command', async (route) => {
          if (route.request().postDataJSON()?.command === command) {
            await route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({ error: 'Local catalog operation interrupted' }),
            });
            await c.page.unroute('**/api/command');
          } else await route.continue();
        });
      };
      if (variant === 'load-error') await interrupted('connection.list');
      const tab =
        variant === 'install-error' ? 'Agents' : variant.startsWith('skill') ? 'Skills' : 'Apps';
      await marketplaceTab(c, tab);
      if (variant === 'load-error') {
        await c.page.getByRole('alert').waitFor();
        return;
      }
      if (variant === 'category') await button(c.page, 'See all Local connections');
      if (variant === 'search-empty')
        await c.page
          .getByRole('textbox', { name: 'Search marketplace', exact: true })
          .fill('No matching fixture');
      if (variant === 'skills-category')
        await c.page
          .getByRole('navigation', { name: 'Skill categories', exact: true })
          .getByRole('button', { name: 'Writing', exact: true })
          .click();
      if (variant === 'custom-error') {
        await button(c.page, 'Add custom');
        await c.page
          .getByRole('textbox', { name: 'Connection name', exact: true })
          .fill('Audit command');
        await c.page
          .getByRole('combobox', { name: 'Connection kind', exact: true })
          .selectOption('command');
        await c.page
          .getByRole('textbox', { name: 'Connection endpoint or absolute executable', exact: true })
          .fill(process.execPath);
        await c.page
          .getByRole('textbox', { name: 'Connection arguments JSON', exact: true })
          .fill('["--version"]');
        await c.page
          .getByRole('combobox', { name: 'Connection agent grant', exact: true })
          .selectOption(c.state.agents[0].id);
        await interrupted('connection.save');
        await button(c.page, 'Save custom connection');
      }
      if (variant === 'skill-error') {
        await c.page.locator('.skill-card').first().getByRole('button').click();
        await interrupted('marketplace.skill');
        await c.page
          .getByRole('dialog')
          .getByRole('button', { name: 'Add skill', exact: true })
          .click();
      }
      if (variant === 'install-error') {
        await interrupted('marketplace.install');
        await c.page
          .locator('.market-agent-list > div')
          .first()
          .getByRole('button', { name: 'Add agent', exact: true })
          .click();
      }
      if (variant.endsWith('error')) await c.page.getByRole('alert').first().waitFor();
    },
    'populated',
    true,
  );

for (const variant of ['default', 'detail', 'model-empty', 'save-error'])
  add('provider-phase-' + variant, async (c) => {
    const provider = await c.api('provider.save', {
      name: 'Configured local fixture',
      baseUrl: 'http://127.0.0.1:1/v1',
      models: ['fixture-alpha', 'fixture-beta'],
    });
    if (variant === 'default')
      await c.api('settings.update', {
        defaultProvider: provider.id,
        defaultModel: 'fixture-beta',
      });
    // Establish the seeded state before testing controls; fixture setup is not an SSE test.
    await c.page.reload();
    await nav(c.page, 'Providers');
    if (variant === 'default') return;
    await c.page
      .locator('.provider-list-row')
      .filter({ hasText: 'Configured local fixture' })
      .click();
    if (variant === 'model-empty')
      await c.page
        .getByRole('textbox', { name: 'Search models', exact: true })
        .fill('no matching model');
    if (variant === 'save-error') {
      await c.page.getByRole('button', { name: 'Edit', exact: true }).click();
      await c.page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON().command === 'provider.save')
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Fixture provider save interrupted' }),
          });
        else await route.continue();
      });
      await c.page
        .locator('.modal')
        .getByRole('button', { name: 'Save provider', exact: true })
        .click();
      await c.page
        .getByRole('alert')
        .filter({ hasText: 'Fixture provider save interrupted' })
        .waitFor();
    }
  });

add(
  'phase-import-preview',
  async (c) => {
    const backup = await c.api('workspace.backup');
    await button(c.page, 'Workspace settings');
    await button(c.page, 'Server settings');
    await c.page.getByRole('textbox', { name: 'Search settings', exact: true }).fill('Import');
    await button(c.page, 'Import');
    await c.page.locator('input[type=file]').setInputFiles({
      name: 'local-preview.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await c.page.getByRole('region', { name: 'Review import', exact: true }).waitFor();
  },
  'empty',
);

add('phase-vault-type-choices', async (c) => {
  await nav(c.page, 'Vault');
  await button(c.page, 'Choose new saved item type');
});

add('phase-vault-key-boundary', async (c) => {
  await nav(c.page, 'Vault');
  await button(c.page, 'Choose new saved item type');
  await c.page
    .getByRole('group', { name: 'Choose new saved item type', exact: true })
    .getByRole('button', { name: 'API keys', exact: true })
    .click();
});

add('phase-thread-groups', async (c) => {
  if (!c.dataDir) throw new Error('Disposable fixture directory required');
  const agent = c.state.agents[0];
  const threads = [];
  for (const name of ['Needs input fixture', 'Working fixture', 'Waiting fixture', 'Ready fixture'])
    threads.push(await c.api('thread.create', { agentId: agent.id, name }));
  const { Store } = await import('../../server/db');
  const { Core } = await import('../../server/core');
  const store = new Store(c.dataDir);
  const core = new Core(store);
  try {
    const question = store.all<any>('questions')[0];
    if (!question) throw new Error('Question fixture missing');
    store.put('questions', {
      ...question,
      id: 'phase-thread-question',
      conversationId: threads[0].id,
      status: 'pending',
    });
    for (const [index, status] of [
      [1, 'running'],
      [2, 'held'],
    ] as const)
      core.delivery({
        id: 'phase-thread-run-' + index,
        agentId: agent.id,
        conversationId: threads[index].id,
        clientMessageId: 'phase-thread-message-' + index,
        text: 'Local display fixture',
        status,
        queueOrder: 0,
        createdAt: Date.now(),
        lane: 'main',
      });
  } finally {
    store.close();
  }
  // These are explicitly static display fixtures, with no runtime worker. End
  // only these known rows when their page closes so rollback never waits for a
  // nonexistent executor. Real deliveries still use the ordinary settle gate.
  c.page.once('close', () => {
    const store = new Store(c.dataDir!);
    const core = new Core(store);
    try {
      for (const index of [1, 2]) {
        const row = core.getDelivery('phase-thread-run-' + index);
        if (row && ['running', 'held'].includes(row.status))
          core.delivery({ ...row, status: 'stopped' });
      }
    } finally {
      store.close();
    }
  });
  await c.page.reload();
  await nav(c.page, 'Threads');
  for (const name of ['Needs you', 'Working', 'Waiting', 'Ready'])
    await c.page.getByRole('region', { name, exact: true }).waitFor();
});
