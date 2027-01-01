// Spec file 03 row 051: workflow definition field bounds. Pure validator.
import { z } from 'zod';

export const WORKFLOW_DEFINITION_SCHEMA = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(160),
  graphRevision: z.number().int().min(0),
  canvasStrokes: z.array(z.unknown()).default([]),
  nextRunNumber: z.number().int().min(1),
  paused: z.union([z.literal(0), z.literal(1)]).default(0),
});

export type WorkflowDefinition = z.infer<typeof WORKFLOW_DEFINITION_SCHEMA>;

export function validateWorkflowDefinition(
  input: unknown,
): { ok: true; value: WorkflowDefinition } | { ok: false } {
  const parsed = WORKFLOW_DEFINITION_SCHEMA.safeParse(input);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
}
