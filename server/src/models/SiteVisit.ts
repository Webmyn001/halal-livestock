import { Schema, model, type HydratedDocument } from 'mongoose';

/**
 * Privacy-light daily visitor ledger. One row per anonymous browser per calendar day,
 * so refreshes and extra tabs do not inflate the admin graph.
 */
export interface ISiteVisit {
  visitorId: string;
  /** YYYY-MM-DD in the marketplace's business timezone. */
  date: string;
  createdAt: Date;
  updatedAt: Date;
}

export type SiteVisitDoc = HydratedDocument<ISiteVisit>;

const siteVisitSchema = new Schema<ISiteVisit>(
  {
    visitorId: { type: String, required: true, trim: true, maxlength: 120, index: true },
    date: { type: String, required: true, trim: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
  },
  { timestamps: true }
);

siteVisitSchema.index({ visitorId: 1, date: 1 }, { unique: true });
siteVisitSchema.index({ date: 1 });

export const SiteVisit = model<ISiteVisit>('SiteVisit', siteVisitSchema);
