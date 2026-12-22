import { Schema, model, type HydratedDocument } from 'mongoose';

export const COMMISSION_STATUSES = ['pending', 'payable', 'paid', 'reversed', 'cancelled'] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];

export interface ICommissionLedger {
  orderId?: string;
  supplierId?: string;
  originalRecruitingAgentId?: string;
  currentAssignedAgentId?: string;
  platformFeeKobo: number;
  recruitingShareKobo: number;
  assignedShareKobo: number;
  status: CommissionStatus;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CommissionLedgerDoc = HydratedDocument<ICommissionLedger>;

const schema = new Schema<ICommissionLedger>(
  {
    orderId: { type: String, index: true },
    supplierId: { type: String, index: true },
    originalRecruitingAgentId: { type: String, index: true },
    currentAssignedAgentId: { type: String, index: true },
    platformFeeKobo: { type: Number, required: true, min: 0 },
    recruitingShareKobo: { type: Number, required: true, min: 0 },
    assignedShareKobo: { type: Number, required: true, min: 0 },
    status: { type: String, enum: COMMISSION_STATUSES, default: 'pending', index: true },
    note: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

schema.index({ createdAt: -1 });
export const CommissionLedger = model<ICommissionLedger>('CommissionLedger', schema);
