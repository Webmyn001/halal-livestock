import { z } from 'zod';

const phone = z.string().trim().min(7).max(20);
const moneyKobo = z.coerce.number().int().min(0);

export const createSupplierSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  ownerName: z.string().trim().min(2).max(120),
  phoneNumber: phone,
  alternatePhone: phone.optional().or(z.literal('')),
  category: z.enum(['livestock', 'frozen_poultry', 'frozen_fish', 'meat', 'grains', 'other']),
  state: z.string().trim().min(2).max(60),
  town: z.string().trim().min(2).max(80),
  community: z.string().trim().max(80).optional().or(z.literal('')),
  address: z.string().trim().min(5).max(240),
  landmark: z.string().trim().max(160).optional().or(z.literal('')),
  description: z.string().trim().max(1500).optional().or(z.literal('')),
  operatingDays: z.string().trim().max(120).optional().or(z.literal('')),
  operatingHours: z.string().trim().max(120).optional().or(z.literal('')),
});

export const updateSupplierSchema = createSupplierSchema.partial();

export const createSupplierProductSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1500).optional().or(z.literal('')),
  priceKobo: moneyKobo.positive(),
  unit: z.enum(['kg', 'carton', 'bag', 'piece', 'unit', 'bundle', 'crate', 'head', 'bird']),
  quantityAvailable: z.coerce.number().min(0).optional(),
  availabilityStatus: z.enum(['available', 'out_of_stock', 'requires_confirmation', 'inactive']).optional(),
});

export const updateSupplierProductSchema = createSupplierProductSchema.partial();

export const supplierBankSchema = z.object({
  bankName: z.string().trim().min(2).max(80),
  accountName: z.string().trim().min(2).max(120),
  accountNumber: z.string().trim().regex(/^\d{10}$/, 'Account number must be 10 digits'),
  preferredSettlementMethod: z.string().trim().max(40).optional().or(z.literal('')),
});

export const reviewSchema = z.object({
  note: z.string().trim().max(800).optional().or(z.literal('')),
});

export const supplierReviewSchema = reviewSchema.extend({
  status: z.enum(['approved', 'rejected', 'suspended', 'pending_review']),
});

export const agentReviewSchema = reviewSchema.extend({
  status: z.enum(['pending', 'approved', 'rejected', 'suspended']),
});

export const documentReviewSchema = reviewSchema.extend({
  status: z.enum(['pending_review', 'approved', 'rejected']),
});

export const bankReviewSchema = reviewSchema.extend({
  status: z.enum(['unverified', 'pending_review', 'verified', 'rejected']),
});

export const assignSupplierSchema = z.object({
  agentId: z.string().trim().min(1),
  reason: z.string().trim().max(500).optional().or(z.literal('')),
});

export const commissionConfigSchema = z.object({
  recruitingAgentShareBps: z.coerce.number().int().min(0).max(10000),
  assignedAgentShareBps: z.coerce.number().int().min(0).max(10000),
  applyToFirstCompletedSaleOnly: z.boolean().optional(),
});
