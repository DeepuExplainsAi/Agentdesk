import { sideQuestionSchema } from '../shared/side-question';
import { browserProcedure } from '../shared/browser-teaching';
import { questionSchema } from '../shared/question-contracts';
import { z } from 'zod';
import { depthSchemas } from '../shared/depth-contracts';
const id = z.string().regex(/^[a-zA-Z0-9-]{1,200}$/),
  time = z.number().int().min(0),
  text = z.string().max(64000);
export const depthBackupSchemas = {
  fileFolders: z.object({
    id,
    folder: z.string().max(120),
    updatedAt: time.optional(),
  }),
  sideQuestions: sideQuestionSchema.transform((row) =>
    row.status === 'running'
      ? { ...row, status: 'error' as const, result: 'Interrupted. Ask again to retry.' }
      : row,
  ),
  browserLessons: z.preprocess(
    (value) => (value && typeof value === 'object' ? { version: 1, ...value } : value),
    browserProcedure.safeExtend({ id, agentId: id, tabId: id, name: z.string().min(1).max(100) }),
  ),
  questions: questionSchema
    .extend({
      id,
      conversationId: id,
      status: z.enum(['pending', 'answered', 'skipped']),
      createdAt: time,
      resolvedAt: time.optional(),
      answer: z.string().max(12000).optional(),
      answerDeliveryId: id.optional(),
      resolution: z.literal('permission').optional(),
    })
    .strict()
    .refine(
      (question) =>
        question.resolution === 'permission'
          ? // Explicit permission resolution: answered or skipped by the owner, no continuation turn.
            question.status !== 'pending' &&
            !question.answerDeliveryId &&
            question.resolvedAt !== undefined &&
            question.answer !== undefined
          : question.status === 'pending'
            ? !question.answerDeliveryId && question.resolvedAt === undefined
            : !!question.answerDeliveryId &&
              question.resolvedAt !== undefined &&
              question.answer !== undefined,
      'Invalid question resolution',
    ),
  customers: depthSchemas['customer.save'].extend({ id, updatedAt: time.optional() }),
  communicationPolicies: z.object({ id, allowed: z.array(id).max(200) }),
  channelTasks: z.object({
    id,
    ownerId: id,
    status: z.enum(['running', 'stopped', 'archived']).transform(() => 'stopped'),
  }),
  reviews: z.object({
    id,
    agentId: id,
    text,
    status: z.enum(['pending', 'approved', 'rejected']),
    createdAt: time,
  }),
  helpers: z.object({
    id,
    agentId: id,
    text,
    result: text.optional(),
    status: z
      .enum(['running', 'complete', 'error'])
      .transform((s) => (s === 'running' ? 'error' : s)),
    createdAt: time,
  }),
  routineOptions: z.object({ id, quiet: z.boolean().optional() }),
  routineResults: z.object({
    id,
    deliveryId: id.optional(),
    status: z.enum(['error', 'complete', 'stopped']),
    digest: z.string().max(128).optional(),
    changed: z.boolean().optional(),
    notice: text,
    createdAt: time,
  }),
  mailDrafts: depthSchemas['mail.draft'].extend({ id, updatedAt: time, sentAt: time.optional() }),
  mailMessages: z.object({
    id,
    folder: z.string().max(200),
    uid: z.string().regex(/^\d{1,20}$/),
    subject: z.string().max(2000),
    from: z.string().max(2000),
    raw: z.string().max(128000),
  }),
  mailFolders: z.object({ id, name: z.string().max(200) }),
  mailTemplates: depthSchemas['mail.template'].extend({ id }),
  catalogInstalls: z.object({
    id,
    version: z.number().int().min(1),
    kind: z.enum(['agent', 'skill']),
    recordId: id,
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  }),
};
