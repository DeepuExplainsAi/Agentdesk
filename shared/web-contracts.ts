import { unfiledFolder } from './library';
import { lessonStep, lessonParameters, procedureValues } from './browser-teaching';
import { z } from 'zod';
const id = z.string().regex(/^[a-zA-Z0-9-]{1,120}$/);
const name = z.string().trim().min(1).max(100);
const cell = z.string().max(4000);
export const shortcutActions = [
  'search',
  'settings',
  'agents',
  'workflows',
  'threads',
  'usage',
  'schedule',
  'library',
  'stop',
] as const;
export const webSchemas = {
  'agent.clearHistory': z.object({ id, confirm: z.literal(true) }),
  'browser.profile': z.object({
    agentId: id,
    action: z.enum(['save', 'restore', 'delete', 'status']),
  }),
  'help.read': z.object({ topic: z.enum(['guide', 'changelog', 'diagnostics', 'credits']) }),
  'library.list': z.object({
    agentId: id.optional(),
    recent: z.boolean().default(false),
    folder: z.string().max(120).default(''),
  }),
  'library.folder': z.object({
    messageId: id,
    index: z.number().int().min(0).max(4),
    folder: z
      .string()
      .trim()
      .max(120)
      .refine((folder) => folder !== unfiledFolder, 'Choose a different folder name'),
  }),
  'storage.inspect': z.object({}),
  'storage.cleanup': z.object({ confirmation: z.string().min(1).max(100) }),
  'table.list': z.object({ agentId: id.optional() }),
  'table.save': z.object({
    id: id.optional(),
    name: z.string().trim().min(1).max(64),
    columns: z.array(name).min(1).max(30),
    grants: z.array(z.object({ agentId: id, write: z.boolean() })).max(200),
  }),
  'table.rows': z.object({
    id,
    agentId: id.optional(),
    rows: z.array(z.array(cell).max(30)).max(1000),
  }),
  'table.csv': z.object({ id, agentId: id.optional(), csv: z.string().max(1000000).optional() }),
  'table.delete': z.object({ id }),
  'user.preferences': z.object({
    value: z
      .object({
        shortcuts: z.partialRecord(z.enum(shortcutActions), z.string().max(60)).optional(),
        tabs: z
          .array(
            z.object({
              name,
              filter: z.enum(['All chats', 'Unread', 'Working', 'Hidden', 'Agents', 'Channels']),
              query: z.string().max(200).default(''),
            }),
          )
          .max(12)
          .optional(),
        notifications: z
          .object({
            quietStart: z.number().int().min(0).max(23).optional(),
            quietEnd: z.number().int().min(0).max(23).optional(),
            rules: z
              .array(
                z.object({
                  agentId: id.optional(),
                  channelId: id.optional(),
                  event: z.enum(['complete', 'error']),
                  enabled: z.boolean(),
                }),
              )
              .max(200),
          })
          .optional(),
      })
      .optional(),
  }),
  'site.list': z.object({}),
  'site.publish': z.object({
    id: id.optional(),
    name,
    agentId: id,
    files: z
      .array(
        z.object({
          path: z.string().max(180),
          // 10 MB per file; base64 of 10 MB is 13,333,336 characters.
          content: z.string().max(13_400_000),
          encoding: z.enum(['utf8', 'base64']).default('utf8'),
        }),
      )
      .min(1)
      .max(20),
  }),
  'site.toggle': z.object({ id, enabled: z.boolean() }),
  'site.delete': z.object({ id }),
  'connection.list': z.object({}),
  'connection.save': z.object({
    id: id.optional(),
    name,
    kind: z.enum(['http', 'command']),
    endpoint: z.string().max(2000).default(''),
    command: z.string().max(1000).default(''),
    args: z.array(z.string().max(4000)).max(40).default([]),
    credential: z.string().max(8000).optional(),
    agentIds: z.array(id).max(200),
    enabled: z.boolean().default(true),
  }),
  'connection.invoke': z.object({ id, agentId: id, input: z.string().max(32000) }),
  'connection.delete': z.object({ id }),
  'terminal.status': z.object({ agentId: id.optional() }),
  'terminal.run': z.object({
    agentId: id.optional(),
    command: z.string().min(1).max(1000),
    args: z.array(z.string().max(4000)).max(40).default([]),
  }),
  'terminal.kill': z.object({ id }),
  'browser.teach': z.object({ id, recording: z.boolean(), conversationId: id.optional() }),
  'browser.lesson': z.object({
    id: id.optional(),
    agentId: id,
    tabId: id,
    name,
    steps: z.array(lessonStep).min(1).max(100),
    parameters: lessonParameters.default({}),
  }),
  'browser.lessons': z.object({ agentId: id }),
  'browser.replay': z.object({ id, tabId: id, values: procedureValues.default({}) }),
  'browser.learnSkill': z
    .object({
      id,
      lessonId: id,
      name: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        .max(60),
      description: z.string().trim().min(1).max(1024),
    })
    .strict(),
  'browser.replaySkill': z
    .object({ id, skillId: id, values: procedureValues.default({}), deliveryId: id.optional() })
    .strict(),
};
