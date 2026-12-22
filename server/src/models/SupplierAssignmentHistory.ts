import { Schema, model, type HydratedDocument, type PopulatedDoc } from 'mongoose';
import type { UserDoc } from './User';
import type { SupplierDoc } from './Supplier';

export interface ISupplierAssignmentHistory {
  supplierId: PopulatedDoc<SupplierDoc>;
  fromAgentId?: PopulatedDoc<UserDoc>;
  toAgentId?: PopulatedDoc<UserDoc>;
  reason?: string;
  changedBy: string;
  createdAt: Date;
}

export type SupplierAssignmentHistoryDoc = HydratedDocument<ISupplierAssignmentHistory>;

const schema = new Schema<ISupplierAssignmentHistory>(
  {
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    fromAgentId: { type: Schema.Types.ObjectId, ref: 'User' },
    toAgentId: { type: Schema.Types.ObjectId, ref: 'User' },
    reason: { type: String, trim: true, maxlength: 500 },
    changedBy: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

schema.index({ supplierId: 1, createdAt: -1 });
export const SupplierAssignmentHistory = model<ISupplierAssignmentHistory>('SupplierAssignmentHistory', schema);
