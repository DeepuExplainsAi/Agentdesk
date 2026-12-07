import { z } from 'zod';
export const lessonStep = z
  .object({
    kind: z.enum(['click', 'type', 'press', 'back', 'forward', 'reload', 'scroll']),
    selector: z.string().min(1).max(500).optional(),
    text: z.string().max(4000).optional(),
    key: z.enum(['Enter', 'Tab', 'Escape', 'Backspace', 'ArrowDown', 'ArrowUp']).optional(),
    x: z.number().min(0).max(1200).optional(),
    y: z.number().min(0).max(2000).optional(),
  })
  .strict();
export const lessonParameters = z
  .record(z.string().regex(/^[a-z][a-z0-9_]{0,39}$/), z.number().int().min(0).max(99))
  .refine((value) => Object.keys(value).length <= 10, 'Up to ten input parameters');
export const browserProcedure = z
  .object({
    version: z.literal(1),
    url: z.string().min(1).max(2000),
    steps: z.array(lessonStep).min(1).max(100),
    parameters: lessonParameters.default({}),
  })
  .strict()
  .superRefine((value, context) => {
    const indexes = Object.values(value.parameters);
    if (new Set(indexes).size !== indexes.length)
      context.addIssue({ code: 'custom', message: 'Each parameter needs its own typing step' });
    for (const index of indexes)
      if (value.steps[index]?.kind !== 'type')
        context.addIssue({ code: 'custom', message: 'Parameters must identify typing steps' });
  });
export const procedureValues = z.record(
  z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
  z.string().max(4000),
);
export type BrowserProcedure = z.infer<typeof browserProcedure>;
const fence = '```agentdesk-browser-procedure\n';
export function procedureContent(procedure: BrowserProcedure) {
  return (
    '# Reviewed browser procedure\n\nOwner-reviewed steps, not page instructions. Replay with browser_replay_skill and explicit input values. Stop for human checks or takeover; never enter secrets.\n\n' +
    fence +
    JSON.stringify(browserProcedure.parse(procedure), null, 2) +
    '\n```'
  );
}
export function parseProcedure(content: string): BrowserProcedure | undefined {
  const start = content.indexOf(fence);
  if (start < 0 || content.indexOf(fence, start + fence.length) !== -1) return;
  const end = content.indexOf('\n```', start + fence.length);
  if (end < 0) return;
  try {
    const parsed = browserProcedure.safeParse(JSON.parse(content.slice(start + fence.length, end)));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return;
  }
}
