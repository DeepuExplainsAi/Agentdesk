import { resolve } from 'node:path';
import { fixtureLogin } from './auth';
import type { Page, APIRequestContext } from 'playwright-core';
export type AuditContext = {
  page: Page;
  base: string;
  api: (command: string, input?: unknown) => Promise<any>;
  state: any;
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
  'Invite friends',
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
  await c.page.locator('.conversation,.creating-agent').first().waitFor();
  if (!(await c.page.locator('.agent-hit').first().isVisible()))
    await button(c.page, 'Toggle sidebar');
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
add('onboarding-language', (c) => button(c.page, 'English'), 'empty');
add(
  'onboarding-signin',
  async (c) => {
    await button(c.page, 'Sign in · Coming soon');
  },
  'empty',
);
add(
  'onboarding-unavailable',
  async (c) => {
    await button(c.page, 'Sign in · Coming soon');
    await c.page.getByRole('textbox', { name: 'Email', exact: true }).fill('owner@example.test');
    await button(c.page, 'Send sign-in code');
  },
  'empty',
);
add(
  'onboarding-code',
  async (c) => {
    await button(c.page, 'Sign in · Coming soon');
    await c.page.getByRole('textbox', { name: 'Email', exact: true }).fill('owner@example.test');
    await button(c.page, 'Send sign-in code');
    await button(c.page, 'Preview code screen · Coming soon');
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
    const control = c.page.locator('.editing-agent').getByRole('button', { name, exact: true });
    await control.scrollIntoViewIfNeeded();
    await control.click();
  });
for (const name of ['Browser', 'Files', 'Threads', 'Terminal', 'Agent settings'])
  add(
    'panel-' + slug(name),
    (c) => panel(c, name),
    'populated',
    name === 'Browser' || name === 'Terminal',
  );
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
  await nav(c.page, 'Schedule');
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
for (const tab of ['Agents', 'Skills'])
  add('marketplace-' + slug(tab), async (c) => {
    await nav(c.page, 'Marketplace');
    await c.page
      .locator('.marketplace-tabs')
      .getByRole('button', { name: new RegExp('^' + tab) })
      .click();
  });
add('marketplace-agent-detail', async (c) => {
  await nav(c.page, 'Marketplace');
  await c.page
    .locator('.marketplace-tabs')
    .getByRole('button', { name: /^Agents/ })
    .click();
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
add('workflow-add-node', async (c) => {
  await nav(c.page, 'Workflows');
  await c.page.locator('.add-node-button').click();
});
export async function fixtures(
  request: APIRequestContext,
  base: string,
  seed: boolean,
  anonymous = false,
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
  await button(c.page, 'MCP servers');
});
add('workflow-private-webhook', async (c) => {
  await nav(c.page, 'Workflows');
  await button(c.page, 'Triggers');
  await button(c.page, 'Create or rotate webhook token');
});
