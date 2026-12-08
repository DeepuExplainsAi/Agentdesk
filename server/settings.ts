import { PublicError } from './public-error';
import type { Core } from './core';
import { defaultSettings } from './core';
import { agentTemplates, skillTemplates } from '../shared/catalog';
import type { Skill, Agent } from '../shared/types';
export function registerSettings(core: Core) {
  core.handlers.set('team.capabilities', () => ({
    mode: 'authenticated-workspace',
    invites: true,
    roles: true,
    webrtc: false,
    mobileNative: false,
    extension: false,
  }));
  core.handlers.set('team.invite', () => ({
    available: false,
    message:
      'Use Team → Members to create an authenticated invitation link. This legacy command sends no email. No invite was sent.',
  }));
  core.handlers.set('settings.update', (input) => {
    const next = {
      ...defaultSettings,
      ...core.store.get<any>('settings', 'preferences'),
      ...input,
      id: 'preferences',
      analytics: false,
    };
    // Validate the merged pair: either field can be changed independently.
    if ('defaultProvider' in input || 'defaultModel' in input) {
      if (next.defaultProvider) core.validateProvider(next.defaultProvider, next.defaultModel);
      else if (next.defaultModel) throw new PublicError('Choose a default provider first');
    }
    return core.store.put('settings', next);
  });
  core.handlers.set('workspace.export', () => {
    const s = core.snapshot();
    return {
      format: 'agentdesk-workspace',
      version: 1,
      exportedAt: new Date().toISOString(),
      agents: s.agents,
      messages: s.messages,
      channels: s.channels,
      threads: s.threads,
      routines: s.routines,
      memories: s.memories,
      skills: s.skills,
      workflows: s.workflows,
      settings: s.settings,
      notice:
        'No vault, provider keys, credentials, browser cookies, delivery state, or workspace files are included.',
    };
  });
  const installing = new Map<string, Promise<Agent>>();
  core.handlers.set('marketplace.install', async ({ templateId }) => {
    const template = agentTemplates.find((t) => t.id === templateId);
    if (!template) throw new PublicError('Template not found');
    const installed = core.store.get<{ id: string; agentId: string }>('installations', templateId);
    if (installed && core.store.get('agents', installed.agentId))
      return core.require('agents', installed.agentId);
    const pending = installing.get(templateId);
    if (pending) return pending;
    // Requests from separate rendered controls/tabs share one in-flight install.
    const work = (async () => {
      const agent: Agent = await core.execute('agent.create', {
        name: template.name,
        title: template.title,
        instructions: template.instructions,
        hue: template.hue,
        shape: template.shape,
      });
      core.store.put('installations', { id: templateId, agentId: agent.id });
      return agent;
    })();
    installing.set(templateId, work);
    try {
      return await work;
    } finally {
      installing.delete(templateId);
    }
  });
  core.handlers.set('marketplace.skill', async ({ templateId, agentId }) => {
    const t = skillTemplates.find((t) => t.id === templateId);
    if (!t) throw new PublicError('Skill template not found');
    const old = core.store.all<Skill>('skills').find((s) => s.name === t.name);
    if (old && old.agentIds.includes(agentId)) return old;
    return core.execute('skill.save', {
      id: old?.id,
      name: t.name,
      description: t.description,
      content: old?.content || t.content,
      agentIds: [...(old?.agentIds || []), agentId],
      enabled: old?.enabled ?? true,
    });
  });
}
