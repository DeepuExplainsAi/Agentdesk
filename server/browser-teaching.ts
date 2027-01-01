import { browserProcedure, parseProcedure, procedureContent } from '../shared/browser-teaching';
import type { BrowserService } from './browser';
import type { BrowserTab, Skill } from '../shared/types';
import { agentAccessLevel, currentActor } from './request-context';
import { PublicError } from './public-error';
import { safeTabUrl } from './browser-depth';

export function registerBrowserTeaching(service: BrowserService) {
  const core = service.core;
  core.handlers.set('browser.learnSkill', async ({ id, lessonId, name, description }) => {
    const tab = core.require<BrowserTab>('browserTabs', id);
    if (agentAccessLevel(currentActor(), tab.agentId) !== 'manage')
      throw new PublicError('Manage permission required to save skills');
    const lesson = core.require<{
      agentId: string;
      url: string;
      steps: unknown[];
      parameters?: Record<string, number>;
    }>('browserLessons', lessonId);
    if (lesson.agentId !== tab.agentId) throw new PublicError('Lesson agent mismatch');
    const procedure = browserProcedure.parse({
      version: 1,
      url: lesson.url,
      steps: lesson.steps.map((step, index) =>
        Object.values(lesson.parameters || {}).includes(index)
          ? { ...(step as object), text: '' }
          : step,
      ),
      parameters: lesson.parameters || {},
    });
    if (
      procedure.steps.some(
        (step) =>
          !['click', 'type', 'press', 'scroll'].includes(step.kind) ||
          (['click', 'type'].includes(step.kind) && !step.selector),
      )
    )
      throw new PublicError(
        'Review selectors and use click/type/press/scroll steps before saving a browser skill',
      );
    const content = procedureContent(procedure);
    if (content.length > 32000)
      throw new PublicError('Procedure is too large for a skill; shorten the reviewed lesson');
    const existing = core.snapshot().skills.find((skill) => skill.name === name);
    if (existing) {
      if (
        existing.content !== content ||
        existing.description !== description ||
        !existing.agentIds.includes(tab.agentId)
      )
        throw new PublicError('A different skill already uses this name');
      return {
        id: existing.id,
        name: existing.name,
        steps: procedure.steps.length,
        parameters: Object.keys(procedure.parameters),
        saved: true,
      };
    }
    const skill = await core.execute('skill.save', {
      name,
      description,
      content,
      agentIds: [tab.agentId],
      enabled: true,
    });
    core.message({
      id: 'learned-' + skill.id,
      agentId: tab.agentId,
      conversationId: tab.agentId,
      role: 'system',
      text:
        'Skill saved: ' +
        skill.name +
        '\n' +
        procedure.steps.length +
        ' reviewed browser steps. Inputs: ' +
        (Object.keys(procedure.parameters).join(', ') || 'none'),
      status: 'complete',
      createdAt: Date.now(),
      pinned: false,
    });
    return {
      id: skill.id,
      name: skill.name,
      steps: procedure.steps.length,
      parameters: Object.keys(procedure.parameters),
      saved: true,
    };
  });
  core.handlers.set('browser.replaySkill', async ({ id, skillId, values, deliveryId }) => {
    const tab = core.require<BrowserTab>('browserTabs', id),
      skill = core.require<Skill>('skills', skillId);
    if (!skill.enabled || !skill.agentIds.includes(tab.agentId))
      throw new PublicError('An enabled skill granted to this agent is required');
    const procedure = parseProcedure(skill.content);
    if (!procedure) throw new PublicError('This skill has no valid reviewed browser procedure');
    const reauthorize = () => {
      if (deliveryId) {
        const turn = core.getDelivery(deliveryId);
        if (turn.agentId !== tab.agentId || turn.status !== 'running' || turn.noTools)
          throw new PublicError('Agent turn is no longer active');
      }
      const latest = core.require<Skill>('skills', skillId);
      if (
        !latest.enabled ||
        !latest.agentIds.includes(tab.agentId) ||
        latest.content !== skill.content
      )
        throw new PublicError('Skill changed or permission revoked; review before replay');
      if (!['manage', 'chat'].includes(agentAccessLevel(currentActor(), tab.agentId)))
        throw new PublicError('Agent permission required');
    };
    const result = await service.replayProcedure(procedure, id, values, true, reauthorize);
    const current = core.require<BrowserTab>('browserTabs', id);
    return { ...result, title: current.title, url: safeTabUrl(current.url) };
  });
}

/** A bounded manifest, not a copy of typed values or a private browser profile. */
export function recordingAttachment(
  service: BrowserService,
  tab: BrowserTab,
  recording: { sessionId?: string; conversationId?: string; steps: unknown[] },
) {
  if (!recording.sessionId || !recording.steps.length) return;
  const core = service.core,
    id = 'recording-' + recording.sessionId;
  if (core.store.db.prepare('SELECT id FROM messages WHERE id=?').get(id)) return;
  const manifest = JSON.stringify(
    {
      format: 'agentdesk-recording-summary',
      recordingId: recording.sessionId,
      tabId: tab.id,
      url: safeTabUrl(tab.url),
      steps: recording.steps.map((step) => ({ kind: (step as { kind: string }).kind })),
      notice: 'Summary only. Review the complete steps in Teach before saving a reusable skill.',
    },
    null,
    2,
  );
  core.message({
    id,
    agentId: tab.agentId,
    conversationId: recording.conversationId || tab.agentId,
    role: 'user',
    text:
      'Browser recording summary: ' +
      recording.steps.length +
      ' steps. Review the full procedure in Teach before learning a skill.',
    status: 'complete',
    createdAt: Date.now(),
    pinned: false,
    attachments: [
      {
        name: 'browser-recording-summary.json',
        size: Buffer.byteLength(manifest),
        content: 'data:application/json;base64,' + Buffer.from(manifest).toString('base64'),
      },
    ],
  });
}

// AUD-03-096-A: a teaching session keeps at most 200 interactive demonstration steps.
export const TAUGHT_STEP_LIMIT = 200;

/** AUD-03-096: the recorder adds one interactive step; past TAUGHT_STEP_LIMIT it refuses rather than dropping steps. */
export function assertRecordingHasRoom(recording: { steps: unknown[] }): void {
  if (recording.steps.length >= TAUGHT_STEP_LIMIT) throw new PublicError('Recording limit reached');
}

export function recordInteractiveStep<T>(recording: { steps: T[] }, step: T): { steps: T[] } {
  assertRecordingHasRoom(recording);
  return { steps: [...recording.steps, step] };
}

export function appendTaughtStep<T>(steps: T[], step: T): { ok: boolean; steps: T[] } {
  if (steps.length >= TAUGHT_STEP_LIMIT) return { ok: false, steps };
  return { ok: true, steps: [...steps, step] };
}

// AUD-01-024-A: a demonstration recording stops at 600 seconds or 200 user actions, whichever comes first.
export const TEACH_DURATION_LIMIT_MS = 600_000;

export function teachingWithinLimits(input: { actions: number; elapsedMs: number }): boolean {
  return input.actions < TAUGHT_STEP_LIMIT && input.elapsedMs < TEACH_DURATION_LIMIT_MS;
}
