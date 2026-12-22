import { z } from 'zod';
import { COMPLAINT_STATUSES } from '../models/Complaint';

export const reviewComplaintSchema = z.object({
  status: z.enum(COMPLAINT_STATUSES.filter((status) => status !== 'open'), { message: 'Choose a status' }),
  response: z.string().trim().min(5).max(2000),
});

export const reviewKycSchema = z.object({
  decision: z.enum(['approved', 'rejected'], { message: 'Approve or reject the details' }),
  note: z.string().trim().min(5).max(500),
});

export const releaseSettlementSchema = z.object({
  reference: z.string().trim().min(4).max(120),
  note: z.string().trim().max(500).optional(),
  payoutEvidence: z.string().trim().max(1000).optional(),
});

export const deleteUserSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const settingsSchema = z
  .object({
    commissionBps: z.coerce.number().int().min(0).max(5_000),
    recruitingAgentCommissionShareBps: z.coerce.number().int().min(0).max(10_000).optional(),
    assignedAgentCommissionShareBps: z.coerce.number().int().min(0).max(10_000).optional(),
    disputeWindowDays: z.coerce.number().int().min(0).max(30),
    supportEmail: z.string().trim().min(5).max(120),
    supportPhone: z.string().trim().min(7).max(20),
    paymentsOpen: z.boolean(),
    maintenanceNote: z.string().trim().max(300).optional(),
  })
  .strict();

export const moderateListingSchema = z.object({
  action: z.enum(['restore', 'remove'], { message: 'Choose restore or remove' }),
  reason: z.string().trim().min(5).max(300).optional(),
});

export const userListQuerySchema = z.object({
  role: z.enum(['buyer', 'farmer', 'driver', 'admin', 'agent']).optional(),
  verification: z
    .enum(['all', 'active', 'inactive', 'email_verified', 'email_unverified', 'kyc_approved', 'kyc_submitted', 'kyc_rejected'])
    .optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const adminNotificationSchema = z
  .object({
    target: z.enum(['user', 'role', 'all']),
    userId: z.string().trim().min(1).optional(),
    role: z.enum(['buyer', 'farmer', 'admin', 'all']).optional(),
    channel: z.enum(['in_app', 'email', 'both']).default('in_app'),
    title: z.string().trim().min(5).max(150),
    message: z.string().trim().min(5).max(2000),
    tone: z.enum(['info', 'warning', 'success']).default('info'),
    link: z
      .string()
      .trim()
      .max(300)
      .optional()
      .refine((value) => !value || value.startsWith('/') || /^https?:\/\//i.test(value), {
        message: 'Use a link that starts with / or https://',
      }),
  })
  .superRefine((value, ctx) => {
    if (value.target === 'user' && !value.userId) {
      ctx.addIssue({ code: 'custom', path: ['userId'], message: 'Select a user to message' });
    }
    if (value.target === 'role' && !value.role) {
      ctx.addIssue({ code: 'custom', path: ['role'], message: 'Choose a user group' });
    }
  });

export type ReviewComplaintInput = z.infer<typeof reviewComplaintSchema>;
export type ReviewKycInput = z.infer<typeof reviewKycSchema>;
export type DeleteUserInput = z.infer<typeof deleteUserSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
export type AdminNotificationInput = z.infer<typeof adminNotificationSchema>;

