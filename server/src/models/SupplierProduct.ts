import { Schema, model, type HydratedDocument, type PopulatedDoc } from 'mongoose';
import type { SupplierDoc } from './Supplier';

export const PRODUCT_UNITS = ['kg', 'carton', 'bag', 'piece', 'unit', 'bundle', 'crate', 'head', 'bird'] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];
export const PRODUCT_AVAILABILITY = ['available', 'out_of_stock', 'requires_confirmation', 'inactive'] as const;
export type ProductAvailability = (typeof PRODUCT_AVAILABILITY)[number];

export interface IProductImage {
  url: string;
  publicId: string;
  bytes?: number;
  format?: string;
}

export interface ISupplierProduct {
  supplierId: PopulatedDoc<SupplierDoc>;
  name: string;
  category: string;
  description?: string;
  images: IProductImage[];
  priceKobo: number;
  unit: ProductUnit;
  quantityAvailable?: number;
  availabilityStatus: ProductAvailability;
  lastStockUpdateAt?: Date;
  lastConfirmedAt?: Date;
  updatedBy?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type SupplierProductDoc = HydratedDocument<ISupplierProduct>;

const imageSchema = new Schema<IProductImage>({ url: String, publicId: String, bytes: Number, format: String }, { _id: false });

const schema = new Schema<ISupplierProduct>(
  {
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, required: true, trim: true, maxlength: 80, index: true },
    description: { type: String, trim: true, maxlength: 1500 },
    images: { type: [imageSchema], default: [] },
    priceKobo: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: PRODUCT_UNITS, required: true },
    quantityAvailable: { type: Number, min: 0 },
    availabilityStatus: { type: String, enum: PRODUCT_AVAILABILITY, default: 'available', index: true },
    lastStockUpdateAt: Date,
    lastConfirmedAt: Date,
    updatedBy: String,
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

schema.index({ supplierId: 1, createdAt: -1 });
schema.index({ category: 1, availabilityStatus: 1, priceKobo: 1 });
export const SupplierProduct = model<ISupplierProduct>('SupplierProduct', schema);
