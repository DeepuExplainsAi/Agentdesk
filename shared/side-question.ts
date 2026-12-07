import { z } from 'zod';
const id = z.string().regex(/^[a-zA-Z0-9-]{1,120}$/);
export const sideQuestionSchema = z
  .object({
    id,
    agentId: id,
    conversationId: id,
    kind: z.enum(['question', 'overview']),
    text: z.string().trim().min(1).max(32000),
    result: z.string().max(64000).optional(),
    status: z.enum(['running', 'complete', 'error']),
    createdAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict()
  .refine((row) => row.updatedAt >= row.createdAt, 'Invalid side question timestamps')
  .refine(
    (row) => (row.status === 'running' ? row.result === undefined : !!row.result?.trim()),
    'A resolved side question requires a result',
  );
export type SideQuestion = z.infer<typeof sideQuestionSchema>;
