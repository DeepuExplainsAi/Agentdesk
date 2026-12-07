import { z } from 'zod';
const id = z.string().regex(/^[a-zA-Z0-9-]{1,120}$/);
export const questionOptions = z
  .array(
    z
      .object({
        label: z.string().trim().min(1).max(300),
        hint: z.string().trim().min(1).max(500),
      })
      .strict(),
  )
  .min(3)
  .max(4)
  .refine(
    (rows) => new Set(rows.map((row) => row.label)).size === rows.length,
    'Options must be distinct',
  );
export const questionSchema = z
  .object({
    agentId: id,
    conversationId: id.optional(),
    deliveryId: id.optional(),
    text: z.string().trim().min(1).max(4000),
    options: questionOptions,
  })
  .strict();
export const questionCommands = {
  'question.answer': z
    .object({
      id,
      option: z.number().int().min(0).max(3).optional(),
      text: z.string().trim().min(1).max(12000).optional(),
      skip: z.boolean().default(false),
    })
    .strict()
    .refine(
      (value) =>
        Number(value.option !== undefined) +
          Number(value.text !== undefined) +
          Number(value.skip) ===
        1,
      'Choose one answer method',
    ),
};
