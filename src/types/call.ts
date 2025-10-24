import { z } from 'zod';

export const CreateCallSchema = z.object({
  to: z.string().min(5),
  scriptId: z.string().min(1),
  metadata: z.record(z.any()).optional(),
});

export type CreateCallInput = z.infer<typeof CreateCallSchema>;

export const UpdateCallSchema = z.object({
  to: z.string().min(5).optional(),
  scriptId: z.string().min(1).optional(),
  metadata: z.record(z.any()).optional(),
});

export type UpdateCallInput = z.infer<typeof UpdateCallSchema>;

export const ProviderCallbackSchema = z.object({
  callId: z.string(),
  status: z.enum(['COMPLETED','FAILED','BUSY','NO_ANSWER']),
  durationSec: z.number().int().optional(),
  completedAt: z.string().datetime().optional(),
});
