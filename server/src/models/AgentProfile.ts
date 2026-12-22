import { Schema, model, type HydratedDocument, type PopulatedDoc } from 'mongoose';
import type { UserDoc } from './User';

export const AGENT_APPROVAL_STATUSES = ['pending', 'approved', 'rejected', 'suspended'] as const;
export type AgentApprovalStatus = (typeof AGENT_APPROVAL_STATUSES)[number];

export interface IAgentProfile {
  userId: PopulatedDoc<UserDoc>;
  approvalStatus: AgentApprovalStatus;
  phoneNumber?: string;
  state?: string;
  town?: string;
  community?: string;
  address?: string;
  idType?: string;
  idNumber?: string;
  reviewNote?: string;
  approvedBy?: string;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type AgentProfileDoc = HydratedDocument<IAgentProfile>;

const schema = new Schema<IAgentProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    approvalStatus: { type: String, enum: AGENT_APPROVAL_STATUSES, default: 'pending', index: true },
    phoneNumber: { type: String, trim: true, maxlength: 20 },
    state: { type: String, trim: true, maxlength: 60 },
    town: { type: String, trim: true, maxlength: 80 },
    community: { type: String, trim: true, maxlength: 80 },
    address: { type: String, trim: true, maxlength: 240 },
    idType: { type: String, trim: true, maxlength: 40 },
    idNumber: { type: String, trim: true, maxlength: 60 },
    reviewNote: { type: String, trim: true, maxlength: 800 },
    approvedBy: String,
    approvedAt: Date,
  },
  { timestamps: true }
);

export const AgentProfile = model<IAgentProfile>('AgentProfile', schema);
