import type { Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { logger } from '../utils/logger';
import { toPublicFarmerProfile, User } from '../models/User';
import { deleteImage, kycFolder } from '../services/imageStore';
import { submitKycSchema, type SubmitKycInput } from '../validation/kycSchemas';

/**
 * A farmer with no approved details cannot be paid out or publish livestock, so this is the gate
 * the settlement ledger and the listing route lean on. Rejected submissions can be corrected and
 * sent again. Identity documents are no longer collected; staff verify phone, address and bank.
 */
export async function submitKyc(req: Request, res: Response): Promise<void> {
  const input = req.body as SubmitKycInput;
  const user = await User.findById(req.user!.userId);
  if (!user) throw ApiError.unauthorized('This account no longer exists');

  const current = user.farmerProfile;
  if (current?.status === 'submitted') throw ApiError.conflict('Your details are already with the verification team');
  if (current?.status === 'approved') throw ApiError.conflict('Your farm is already verified');

  // Older submissions may hold a photo from before document uploads were removed. Clear it so the
  // review queue only ever shows the phone/address/bank details we now verify.
  if (current?.documentPublicId) {
    await deleteImage(current.documentPublicId, kycFolder(user.id)).catch(() => undefined);
  }

  user.farmerProfile = {
    ...input,
    documentUrl: undefined,
    documentPublicId: undefined,
    status: 'submitted',
    reviewNote: undefined,
    reviewedAt: undefined,
  };

  await user.save();
  logger.info('KYC submitted', { userId: user.id });

  sendSuccess(res, { farmerProfile: toPublicFarmerProfile(user.farmerProfile) });
}
