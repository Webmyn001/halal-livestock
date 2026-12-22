import { Schema, model, type HydratedDocument, type PopulatedDoc } from 'mongoose';
import type { SupplierDoc } from './Supplier';

export const BANK_VERIFICATION_STATUSES = ['unverified', 'pending_review', 'verified', 'rejected'] as const;
export type BankVerificationStatus = (typeof BANK_VERIFICATION_STATUSES)[number];

export interface ISupplierBankAccount {
  supplierId: PopulatedDoc<SupplierDoc>;
  bankName: string;
  accountName: string;
  accountNumber: string; // sensitive; API serializers must mask/redact by role
  accountLast4: string;
  preferredSettlementMethod?: string;
  verificationStatus: BankVerificationStatus;
  verifiedBy?: string;
  verifiedAt?: Date;
  verificationNote?: string;
  isActive: boolean;
  createdBy: string;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type SupplierBankAccountDoc = HydratedDocument<ISupplierBankAccount>;

const schema = new Schema<ISupplierBankAccount>(
  {
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    bankName: { type: String, required: true, trim: true, maxlength: 80 },
    accountName: { type: String, required: true, trim: true, maxlength: 120 },
    accountNumber: { type: String, required: true, trim: true, maxlength: 20 },
    accountLast4: { type: String, required: true, trim: true, maxlength: 4 },
    preferredSettlementMethod: { type: String, trim: true, maxlength: 40 },
    verificationStatus: { type: String, enum: BANK_VERIFICATION_STATUSES, default: 'unverified', index: true },
    verifiedBy: String,
    verifiedAt: Date,
    verificationNote: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: String, required: true },
    updatedBy: String,
  },
  { timestamps: true }
);

schema.index({ supplierId: 1, isActive: 1 });
export const SupplierBankAccount = model<ISupplierBankAccount>('SupplierBankAccount', schema);
