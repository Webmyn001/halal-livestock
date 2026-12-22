import { Schema, model, type HydratedDocument, type PopulatedDoc } from 'mongoose';
import type { SupplierProductDoc } from './SupplierProduct';
import type { SupplierDoc } from './Supplier';
import type { UserDoc } from './User';

export const AVAILABILITY_REQUEST_STATUSES = ['pending', 'confirmed', 'unavailable', 'cancelled'] as const;
export type AvailabilityRequestStatus = (typeof AVAILABILITY_REQUEST_STATUSES)[number];

export interface IAvailabilityRequest {
  buyerId: PopulatedDoc<UserDoc>;
  supplierId: PopulatedDoc<SupplierDoc>;
  supplierProductId: PopulatedDoc<SupplierProductDoc>;
  assignedAgentId?: PopulatedDoc<UserDoc>;
  quantity?: number;
  note?: string;
  status: AvailabilityRequestStatus;
  responseNote?: string;
  respondedBy?: string;
  respondedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type AvailabilityRequestDoc = HydratedDocument<IAvailabilityRequest>;

const schema = new Schema<IAvailabilityRequest>(
  {
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    supplierProductId: { type: Schema.Types.ObjectId, ref: 'SupplierProduct', required: true, index: true },
    assignedAgentId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    quantity: { type: Number, min: 1 },
    note: { type: String, trim: true, maxlength: 500 },
    status: { type: String, enum: AVAILABILITY_REQUEST_STATUSES, default: 'pending', index: true },
    responseNote: { type: String, trim: true, maxlength: 500 },
    respondedBy: String,
    respondedAt: Date,
  },
  { timestamps: true }
);

schema.index({ supplierId: 1, status: 1, createdAt: -1 });
export const AvailabilityRequest = model<IAvailabilityRequest>('AvailabilityRequest', schema);
