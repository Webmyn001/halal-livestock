import { Schema, model, type HydratedDocument, type PopulatedDoc } from 'mongoose';
import type { UserDoc } from './User';

export const SUPPLIER_CATEGORIES = ['livestock', 'frozen_poultry', 'frozen_fish', 'meat', 'grains', 'other'] as const;
export type SupplierCategory = (typeof SUPPLIER_CATEGORIES)[number];
export const SUPPLIER_VERIFICATION_STATUSES = ['draft', 'pending_review', 'approved', 'rejected', 'suspended'] as const;
export type SupplierVerificationStatus = (typeof SUPPLIER_VERIFICATION_STATUSES)[number];

export interface ISupplier {
  businessName: string;
  ownerName: string;
  phoneNumber: string;
  alternatePhone?: string;
  category: SupplierCategory;
  state: string;
  town: string;
  community?: string;
  address: string;
  landmark?: string;
  shopPhotoUrl?: string;
  shopPhotoPublicId?: string;
  description?: string;
  operatingDays?: string;
  operatingHours?: string;
  verificationStatus: SupplierVerificationStatus;
  verificationNote?: string;
  verifiedAt?: Date;
  verifiedBy?: string;
  originalRecruitingAgentId?: PopulatedDoc<UserDoc>;
  currentAssignedAgentId?: PopulatedDoc<UserDoc>;
  createdBy?: string;
  updatedBy?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type SupplierDoc = HydratedDocument<ISupplier>;

const supplierSchema = new Schema<ISupplier>(
  {
    businessName: { type: String, required: true, trim: true, maxlength: 160 },
    ownerName: { type: String, required: true, trim: true, maxlength: 120 },
    phoneNumber: { type: String, required: true, trim: true, maxlength: 20, index: true },
    alternatePhone: { type: String, trim: true, maxlength: 20 },
    category: { type: String, enum: SUPPLIER_CATEGORIES, required: true, index: true },
    state: { type: String, required: true, trim: true, maxlength: 60, index: true },
    town: { type: String, required: true, trim: true, maxlength: 80, index: true },
    community: { type: String, trim: true, maxlength: 80, index: true },
    address: { type: String, required: true, trim: true, maxlength: 240 },
    landmark: { type: String, trim: true, maxlength: 160 },
    shopPhotoUrl: String,
    shopPhotoPublicId: String,
    description: { type: String, trim: true, maxlength: 1500 },
    operatingDays: { type: String, trim: true, maxlength: 120 },
    operatingHours: { type: String, trim: true, maxlength: 120 },
    verificationStatus: { type: String, enum: SUPPLIER_VERIFICATION_STATUSES, default: 'draft', index: true },
    verificationNote: { type: String, trim: true, maxlength: 800 },
    verifiedAt: Date,
    verifiedBy: String,
    originalRecruitingAgentId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    currentAssignedAgentId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    createdBy: String,
    updatedBy: String,
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

supplierSchema.index({ createdAt: -1 });
supplierSchema.index({ businessName: 'text', town: 'text', community: 'text', address: 'text' });

export const Supplier = model<ISupplier>('Supplier', supplierSchema);
