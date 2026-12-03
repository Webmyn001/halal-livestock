import { z } from 'zod';

export const recordVisitSchema = z.object({
  visitorId: z
    .string()
    .trim()
    .min(8)
    .max(120)
    .regex(/^[a-zA-Z0-9_-]+$/, { message: 'Invalid visitor identifier' }),
});

export const visitorAnalyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(30).default(14),
});

export type RecordVisitInput = z.infer<typeof recordVisitSchema>;
export type VisitorAnalyticsQuery = z.infer<typeof visitorAnalyticsQuerySchema>;
