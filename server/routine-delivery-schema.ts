// Spec file 03 row 049: routine result destination and outbound delivery shapes. Pure zod schemas.
import { z } from 'zod';

export const DELIVERY_STATUSES = ['Pending', 'Sending', 'Sent', 'Failed', 'Uncertain', 'Quiet'] as const;

export const DELIVERY_SCHEMA = z.object({
  runId: z.string().min(1),
  status: z.enum(DELIVERY_STATUSES),
  attempts: z.number().int().min(0),
  bodyText: z.string().optional(),
  reason: z.string().optional(),
  nextAttemptAt: z.number().int().optional(),
  expiresAt: z.number().int().optional(),
  sentAt: z.number().int().optional(),
});

export const DESTINATION_SCHEMA = z.object({
  routineId: z.string().min(1),
  platform: z.string().min(1),
  connectionId: z.string().optional(),
  updatedAt: z.number().int().optional(),
});
