import { Schema, model, type HydratedDocument, type PopulatedDoc } from 'mongoose';
import type { SupplierDoc } from './Supplier';

export const SUPPLIER_DOCUMENT_TYPES = ['signed_registration_form', 'identity', 'business_proof', 'other'] as const;
export type SupplierDocumentType = (typeof SUPPLIER_DOCUMENT_TYPES)[number];
export const DOCUMENT_REVIEW_STATUSES = ['pending_review', 'approved', 'rejected'] as const;
export type DocumentReviewStatus = (typeof DOCUMENT_REVIEW_STATUSES)[number];

export interface ISupplierDocument {
  supplierId: PopulatedDoc<SupplierDoc>;
  type: SupplierDocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string; // private storage key; never expose as public URL
  checksum?: string;
  uploadedBy: string;
  reviewStatus: DocumentReviewStatus;
  reviewedBy?: string;
  reviewedAt?: Date;
  reviewNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type SupplierDocumentDoc = HydratedDocument<ISupplierDocument>;

const schema = new Schema<ISupplierDocument>(
  {
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    type: { type: String, enum: SUPPLIER_DOCUMENT_TYPES, required: true, index: true },
    fileName: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true, trim: true, maxlength: 120 },
    sizeBytes: { type: Number, required: true, min: 0 },
    storageKey: { type: String, required: true, trim: true, maxlength: 500 },
    checksum: { type: String, trim: true, maxlength: 128 },
    uploadedBy: { type: String, required: true, index: true },
    reviewStatus: { type: String, enum: DOCUMENT_REVIEW_STATUSES, default: 'pending_review', index: true },
    reviewedBy: String,
    reviewedAt: Date,
    reviewNote: { type: String, trim: true, maxlength: 800 },
  },
  { timestamps: true }
);

schema.index({ supplierId: 1, type: 1, createdAt: -1 });
export const SupplierDocument = model<ISupplierDocument>('SupplierDocument', schema);
