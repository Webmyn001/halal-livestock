import { randomBytes } from 'crypto';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';
import { Listing } from '../models/Listing';
import { Notification } from '../models/Notification';
import { Order } from '../models/Order';
import { PushSubscription } from '../models/PushSubscription';
import { User, hashPassword } from '../models/User';
import { VerificationToken } from '../models/VerificationToken';
import { deleteImage, kycFolder } from './imageStore';

const TERMINAL_ORDER_STATUSES = ['completed', 'cancelled', 'refunded'];

/**
 * Admin deletion is a soft delete with anonymized contact details. The user id stays in place so
 * order, settlement and dispute history still resolves, but the person cannot sign in again and
 * their email/phone are free for a fresh registration. Nothing here touches the payout bank details
 * because pending settlements still need them to be paid.
 */
export async function deleteUserAccount(userId: string, adminId: string, reason?: string): Promise<void> {
  const user = await User.findById(userId);
  if (!user || user.deletedAt) throw ApiError.notFound('That account does not exist');
  if (user.role !== 'buyer' && user.role !== 'farmer') {
    throw ApiError.badRequest('Only buyer and farmer accounts can be deleted');
  }
  if (user.id === adminId) throw ApiError.badRequest('You cannot delete your own account');

  const openOrders = await Order.countDocuments({
    $or: [{ buyerId: user._id }, { farmerId: user._id }],
    status: { $nin: TERMINAL_ORDER_STATUSES },
  } as any);
  if (openOrders > 0) {
    throw ApiError.conflict(
      `Resolve the ${openOrders} active order${openOrders === 1 ? '' : 's'} on this account before deleting it.`
    );
  }

  const id = user.id;
  const note = reason?.trim() || 'Deleted from the admin console';

  await Promise.all([
    VerificationToken.deleteMany({ userId: id }),
    PushSubscription.deleteMany({ userId: id }),
    Notification.deleteMany({ userId: id }),
    Notification.updateMany({}, { $pull: { readBy: id, dismissedBy: id } }),
  ]);

  if (user.farmerProfile?.documentPublicId) {
    await deleteImage(user.farmerProfile.documentPublicId, kycFolder(id)).catch(() => undefined);
  }
  if (user.role === 'farmer') {
    // Keep photos for old order snapshots, but take every listing out of the marketplace.
    await Listing.updateMany({ farmerId: user._id }, { $set: { status: 'removed', soldAt: undefined } });
  }

  user.fullName = user.role === 'farmer' ? 'Deleted farmer' : 'Deleted buyer';
  user.email = `deleted-${id}@invalid.local`;
  user.phoneNumber = `deleted-${id}`;
  user.passwordHash = await hashPassword(randomBytes(24).toString('hex'));
  user.isEmailVerified = false;
  user.isActive = false;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.deletedAt = new Date();
  user.deletedBy = adminId;
  user.deletionReason = note;
  user.lastLogin = undefined;

  if (user.farmerProfile) {
    user.farmerProfile.farmName = undefined;
    user.farmerProfile.businessName = undefined;
    user.farmerProfile.address = undefined;
    user.farmerProfile.town = undefined;
    user.farmerProfile.state = undefined;
    user.farmerProfile.idType = undefined;
    user.farmerProfile.idNumber = undefined;
    user.farmerProfile.cacNumber = undefined;
    user.farmerProfile.documentUrl = undefined;
    user.farmerProfile.documentPublicId = undefined;
    user.farmerProfile.reviewNote = 'Account deleted by admin';
    // bankName, accountName, accountNumber and the approved status stay for pending payouts.
  }

  await user.save();
  logger.info('User deleted by admin', { userId: id, adminId, role: user.role, reason: note });
}
