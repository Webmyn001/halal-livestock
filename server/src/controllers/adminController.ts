import type { Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { logger } from '../utils/logger';
import { refId } from '../utils/refId';
import { Complaint, toPublicComplaint } from '../models/Complaint';
import { Dispute, toPublicDispute } from '../models/Dispute';
import { Listing, toPublicListing } from '../models/Listing';
import { createAppNotification } from '../services/appNotificationService';
import { Order, toPublicOrder } from '../models/Order';
import { loadSettings, toPublicSettings } from '../models/PlatformSettings';
import { Settlement, toPublicSettlement } from '../models/Settlement';
import { User, toPublicUser, type KycStatus } from '../models/User';
import { releaseSettlement, refundOrder } from '../services/orderFlow';
import { sendSupportReply } from '../services/supportMessages';
import { deleteUserAccount } from '../services/userDeletionService';
import type {
  DeleteUserInput,
  ReviewComplaintInput,
  ReviewKycInput,
  SettingsInput,
  UserListQuery,
} from '../validation/adminSchemas';
import {
  deleteUserSchema,
  reviewComplaintSchema,
  reviewKycSchema,
  settingsSchema,
  userListQuerySchema,
} from '../validation/adminSchemas';
import { resolveDisputeSchema, type ResolveDisputeInput } from '../validation/disputeSchemas';
import { moderateListingSchema } from '../validation/listingSchemas';

const escapeForRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function dashboardCounts(req: Request, res: Response): Promise<void> {
  const [
    activeBuyers,
    activeFarmers,
    activeDrivers,
    activeListings,
    awaitingPayment,
    funded,
    preparing,
    onTheRoad,
    awaitingBuyerConfirmation,
    deliveryOverdue,
    confirmed,
    awaitingFarmerPayout,
    completed,
    refunded,
    disputed,
    openComplaints,
    openDisputes,
    kycWaiting,
    money,
    totalUsers,
    activeUsers,
    emailVerifiedTotal,
    totalBuyers,
    totalFarmers,
    totalDrivers,
    adminUsers,
    emailVerifiedBuyers,
    emailVerifiedFarmers,
    kycApprovedFarmers,
    kycRejectedFarmers,
  ] = await Promise.all([
    User.countDocuments({ role: 'buyer', isActive: true }),
    User.countDocuments({ role: 'farmer', isActive: true }),
    User.countDocuments({ role: 'driver', isActive: true }),
    Listing.countDocuments({ status: 'active' }),
    Order.countDocuments({ status: 'awaiting_payment' }),
    Order.countDocuments({ status: 'funded' }),
    Order.countDocuments({ status: 'preparing' }),
    Order.countDocuments({ status: 'out_for_delivery' }),
    Order.countDocuments({ status: 'awaiting_buyer_confirmation' }),
    Order.countDocuments({ status: 'delivery_overdue' }),
    Order.countDocuments({ status: 'confirmed' }),
    Order.countDocuments({ status: 'awaiting_farmer_payout' }),
    Order.countDocuments({ status: 'completed' }),
    Order.countDocuments({ status: 'refunded' }),
    Order.countDocuments({ status: 'disputed' }),
    Complaint.countDocuments({ status: 'open' }),
    Dispute.countDocuments({ status: { $in: ['open', 'in_review'] } }),
    User.countDocuments({ role: 'farmer', 'farmerProfile.status': 'submitted' }),
    Settlement.aggregate([
      { $group: { _id: '$status', totalKobo: { $sum: '$netKobo' }, count: { $sum: 1 } } },
    ]),
    User.countDocuments({}),
    User.countDocuments({ isActive: true }),
    User.countDocuments({ isEmailVerified: true }),
    User.countDocuments({ role: 'buyer' }),
    User.countDocuments({ role: 'farmer' }),
    User.countDocuments({ role: 'driver' }),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: 'buyer', isEmailVerified: true }),
    User.countDocuments({ role: 'farmer', isEmailVerified: true }),
    User.countDocuments({ role: 'farmer', 'farmerProfile.status': 'approved' }),
    User.countDocuments({ role: 'farmer', 'farmerProfile.status': 'rejected' }),
  ]);

  const payoutRow = (status: string) => money.find((row) => row._id === status);

  sendSuccess(res, {
    counts: {
      // Kept for older admin clients; these are the active role counts.
      buyers: activeBuyers,
      farmers: activeFarmers,
      drivers: activeDrivers,
      activeListings,
      orders: {
        awaitingPayment,
        funded,
        preparing,
        onTheRoad,
        awaitingBuyerConfirmation,
        deliveryOverdue,
        confirmed,
        awaitingFarmerPayout,
        completed,
        refunded,
        disputed,
      },
      openComplaints,
      openDisputes,
      kycWaiting,
      users: {
        total: totalUsers,
        active: activeUsers,
        inactive: Math.max(0, totalUsers - activeUsers),
        buyers: totalBuyers,
        farmers: totalFarmers,
        drivers: totalDrivers,
        admins: adminUsers,
        activeBuyers,
        activeFarmers,
        activeDrivers,
        emailVerified: emailVerifiedTotal,
        emailVerifiedBuyers,
        emailVerifiedFarmers,
        kycApprovedFarmers,
        kycSubmittedFarmers: kycWaiting,
        kycRejectedFarmers,
      },
      payouts: {
        pendingKobo: payoutRow('pending')?.totalKobo ?? 0,
        heldKobo: payoutRow('held')?.totalKobo ?? 0,
        releasedKobo: payoutRow('released')?.totalKobo ?? 0,
      },
    },
  });
}

export async function listComplaints(req: Request, res: Response): Promise<void> {
  const status = req.query.status as string | undefined;
  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;

  const complaints = await Complaint.find(filter).sort({ status: 1, createdAt: -1 }).limit(100);
  sendSuccess(res, {
    complaints: complaints.map((complaint) => ({
      ...toPublicComplaint(complaint),
      reporterName: complaint.reporterName,
      reporterEmail: complaint.reporterEmail,
      reporterPhone: complaint.reporterPhone,
    })),
  });
}

export async function reviewComplaint(req: Request, res: Response): Promise<void> {
  const input = reviewComplaintSchema.parse(req.body) as ReviewComplaintInput;
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('That report no longer exists');

  complaint.status = input.status;
  complaint.adminResponse = input.response;
  complaint.handledAt = new Date();
  await complaint.save();

  if (complaint.userId) {
    try {
      await createAppNotification({
        userId: complaint.userId,
        kind: 'support',
        senderName: 'Admin Halallivestock',
        title: 'Reply from Admin Halallivestock',
        message: input.response.trim(),
        tone: 'info',
        link: '/notifications',
        isRead: false,
        readBy: [],
      });
    } catch (err) {
      logger.error('Could not create in-app support reply notification', err instanceof Error ? err.message : String(err));
    }
  }

  // The reply goes straight to the address on the report, whether or not the person has an
  // account. Delivery is fail-soft so Brevo being down cannot undo a saved decision.
  try {
    await sendSupportReply(complaint, input.response);
  } catch (err) {
    logger.error('Support reply email failed', err instanceof Error ? err.message : String(err));
  }

  sendSuccess(res, { complaint: toPublicComplaint(complaint) });
}

export async function listKycQueue(req: Request, res: Response): Promise<void> {
  const status = ((req.query.status as string | undefined) ?? 'submitted') as KycStatus;
  const users = await User.find({ role: 'farmer', 'farmerProfile.status': status })
    .sort({ updatedAt: -1 })
    .limit(100);

  sendSuccess(res, {
    farmers: users.map((user) => ({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      isEmailVerified: user.isEmailVerified,
      /** Staff read the full account number to match it against the name before approving. */
      profile: user.toObject().farmerProfile ?? null,
    })),
  });
}

export async function reviewKyc(req: Request, res: Response): Promise<void> {
  const input = reviewKycSchema.parse(req.body) as ReviewKycInput;
  const farmer = await User.findById(req.params.userId);
  if (!farmer || farmer.role !== 'farmer') throw ApiError.notFound('That farmer does not exist');
  if (!farmer.farmerProfile) throw ApiError.conflict('That farmer has not sent anything yet');

  farmer.farmerProfile.status = input.decision;
  farmer.farmerProfile.reviewNote = input.note;
  farmer.farmerProfile.reviewedAt = new Date();
  await farmer.save();

  // Approval is what unlocks payouts, so the records already held back for this farmer move now.
  if (input.decision === 'approved') {
    const held = await Settlement.find({ farmerId: farmer._id, status: 'held' });
    for (const settlement of held) {
      const order = await Order.findById(settlement.orderId).select('disputeOpen');
      if (!order || order.disputeOpen) continue;
      settlement.status = 'pending';
      settlement.note = undefined;
      await settlement.save();
    }
  }

  logger.info('KYC reviewed', { userId: farmer.id, decision: input.decision });
  sendSuccess(res, { farmer: toPublicUser(farmer) });
}

export async function listSettlements(req: Request, res: Response): Promise<void> {
  const status = req.query.status as string | undefined;
  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;

  const settlements = await Settlement.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('farmerId', 'fullName farmerProfile')
    .populate('orderId', 'orderCode');

  sendSuccess(res, { settlements: settlements.map(toPublicSettlement) });
}

export async function releaseSettlementById(req: Request, res: Response): Promise<void> {
  const { reference, note, payoutEvidence } = req.body as { reference?: string; note?: string; payoutEvidence?: string };
  if (!reference || reference.trim().length < 4) throw ApiError.badRequest('Add the transfer reference so this payout can be traced');

  const existing = await Settlement.findById(req.params.id);
  if (!existing) throw ApiError.notFound('That payout does not exist');

  const order = await Order.findById(existing.orderId)
    .populate('buyerId', 'fullName')
    .populate('farmerId', 'fullName')
    .populate('driverId', 'fullName');
  if (!order) throw ApiError.notFound('The order behind that payout is gone');

  const { settlement } = await releaseSettlement(order, req.user!.userId, reference.trim(), { note, payoutEvidence });

  sendSuccess(res, { settlement: toPublicSettlement(settlement), order: toPublicOrder(order, req.user!) });
}

export async function listAllDisputes(req: Request, res: Response): Promise<void> {
  const status = req.query.status as string | undefined;
  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;

  const disputes = await Dispute.find(filter)
    .sort({ status: 1, createdAt: -1 })
    .limit(100)
    .populate('orderId', 'orderCode totalKobo buyerId farmerId')
    .populate('openedById', 'fullName');

  sendSuccess(res, { disputes: disputes.map((dispute) => toPublicDispute(dispute, req.user!.userId)) });
}

export async function ruleDispute(req: Request, res: Response): Promise<void> {
  const input = resolveDisputeSchema.parse(req.body) as ResolveDisputeInput;
  const dispute = await Dispute.findById(req.params.id).populate('orderId');
  if (!dispute) throw ApiError.notFound('That case no longer exists');
  if (dispute.status !== 'open' && dispute.status !== 'in_review') throw ApiError.conflict('That case is already closed');

  const order = await Order.findById(dispute.orderId).populate('buyerId', 'fullName').populate('farmerId', 'fullName');
  if (!order) throw ApiError.notFound('The order behind that case is gone');

  if (input.outcome === 'refund') {
    await refundOrder(order, `Dispute ${dispute.id}: ${input.note}`);
    await Settlement.updateOne(
      { orderId: order._id, status: { $ne: 'released' } },
      { $set: { status: 'held', note: 'Refunded to the buyer after a dispute' } }
    );
    dispute.status = 'refund_agreed';
    order.disputeOpen = false;
    order.buyerConfirmationStatus = 'disputed';
    order.payoutStatus = 'not_eligible';
    order.timeline = order.timeline ?? [];
    order.timeline.push({ at: new Date(), actorRole: 'admin', actorId: req.user!.userId, type: 'dispute_refunded', label: 'Dispute resolved: refund to buyer', note: input.note });
  } else {
    await Settlement.updateOne(
      { orderId: order._id, status: 'held', note: 'Held while a dispute is open' },
      { $set: { status: 'pending', note: undefined } }
    );
    dispute.status = 'release_agreed';
    order.disputeOpen = false;
    const wasConfirmed = Boolean(order.confirmedAt) || ['confirmed', 'awaiting_farmer_payout', 'completed'].includes(order.status);
    if (wasConfirmed) {
      order.status = 'confirmed';
      order.buyerConfirmationStatus = 'confirmed';
      order.deliveryStatus = 'delivered';
      order.payoutStatus = 'awaiting_payout';
    } else if (order.dispatchedAt) {
      order.status = 'out_for_delivery';
      order.buyerConfirmationStatus = 'pending';
      order.deliveryStatus = order.expectedDeliveryAt && order.expectedDeliveryAt.getTime() < Date.now() ? 'delivery_overdue' : 'in_transit';
      order.payoutStatus = 'not_eligible';
    } else if (order.paidAt) {
      order.status = order.acceptedAt ? 'preparing' : 'funded';
      order.buyerConfirmationStatus = 'not_required';
      order.payoutStatus = 'not_eligible';
    }
    order.timeline = order.timeline ?? [];
    order.timeline.push({ at: new Date(), actorRole: 'admin', actorId: req.user!.userId, type: 'dispute_released', label: 'Dispute resolved: release to farmer', note: input.note });
  }

  await order.save();

  dispute.resolutionNote = input.note;
  dispute.resolvedById = req.user!.userId;
  dispute.resolvedAt = new Date();
  await dispute.save();
  await dispute.populate('orderId', 'orderCode totalKobo');

  const link = `/orders/${order.id}`;
  const outcomeText = input.outcome === 'refund' ? 'refunded to the buyer' : 'released for farmer payout processing';
  await Promise.allSettled([
    createAppNotification({ userId: refId(order.buyerId), kind: 'order', title: `Dispute update: ${order.orderCode}`, message: `Your dispute was resolved. Outcome: ${outcomeText}.`, tone: 'info', link, isRead: false, readBy: [] }),
    createAppNotification({ userId: refId(order.farmerId), kind: 'order', title: `Dispute update: ${order.orderCode}`, message: `A dispute on your order was resolved. Outcome: ${outcomeText}.`, tone: 'info', link, isRead: false, readBy: [] }),
  ]);

  logger.info('Dispute ruled', { disputeId: dispute.id, outcome: input.outcome, orderCode: order.orderCode });
  sendSuccess(res, { dispute: toPublicDispute(dispute, req.user!.userId), order: toPublicOrder(order, req.user!) });
}

export async function listAllOrders(req: Request, res: Response): Promise<void> {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const payoutStatus = typeof req.query.payoutStatus === 'string' ? req.query.payoutStatus : undefined;
  const dispute = typeof req.query.dispute === 'string' ? req.query.dispute : undefined;

  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') filter.status = status;
  if (payoutStatus && payoutStatus !== 'all') filter.payoutStatus = payoutStatus;
  if (dispute === 'open') filter.disputeOpen = true;
  if (dispute === 'none') filter.disputeOpen = false;

  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const users = await User.find({ $or: [{ fullName: rx }, { email: rx }, { phoneNumber: rx }] }).select('_id').limit(20).lean();
    const userIds = users.map((u) => u._id);
    filter.$or = [
      { orderCode: rx },
      ...(userIds.length ? [{ buyerId: { $in: userIds } }, { farmerId: { $in: userIds } }] : []),
    ];
  }

  const orders = await Order.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('buyerId', 'fullName email phoneNumber')
    .populate('farmerId', 'fullName email phoneNumber')
    .populate('driverId', 'fullName phoneNumber');

  sendSuccess(res, { orders: orders.map((order) => toPublicOrder(order, req.user!)) });
}

export async function moderateListing(req: Request, res: Response): Promise<void> {
  const input = moderateListingSchema.parse(req.body) as { action: 'restore' | 'remove'; reason?: string };
  const listing = await Listing.findById(req.params.id).populate('farmerId', 'fullName farmerProfile.status');
  if (!listing) throw ApiError.notFound('That listing no longer exists');

  if (input.action === 'restore') {
    listing.status = 'active';
    listing.soldAt = undefined;
    if (listing.quantity <= 0) listing.quantity = 1;
  } else {
    listing.status = 'removed';
    listing.soldAt = undefined;
  }
  await listing.save();

  logger.info('Listing moderated', { listingId: listing.id, action: input.action, reason: input.reason });
  sendSuccess(res, { listing: toPublicListing(listing, req.user!.userId) });
}

export async function listUsers(req: Request, res: Response): Promise<void> {
  const query = userListQuerySchema.parse(req.query) as UserListQuery;
  const filter: Record<string, unknown> = {};
  if (query.role) filter.role = query.role;
  if (query.verification === 'active') filter.isActive = true;
  if (query.verification === 'inactive') filter.isActive = false;
  if (query.verification === 'email_verified') filter.isEmailVerified = true;
  if (query.verification === 'email_unverified') filter.isEmailVerified = false;
  if (query.verification === 'kyc_approved') filter['farmerProfile.status'] = 'approved';
  if (query.verification === 'kyc_submitted') filter['farmerProfile.status'] = 'submitted';
  if (query.verification === 'kyc_rejected') filter['farmerProfile.status'] = 'rejected';
  if (query.q) {
    const pattern = new RegExp(escapeForRegex(query.q), 'i');
    filter.$or = [{ fullName: pattern }, { email: pattern }, { phoneNumber: pattern }];
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
  ]);

  sendSuccess(res, {
    users: users.map(toPublicUser),
    page: query.page,
    pages: Math.max(1, Math.ceil(total / query.limit)),
    total,
  });
}

export async function deleteUser(req: Request, res: Response): Promise<void> {
  const input = deleteUserSchema.parse(req.body) as DeleteUserInput;
  await deleteUserAccount(String(req.params.id), req.user!.userId, input.reason);
  sendSuccess(res, { deleted: true });
}

export async function readSettings(req: Request, res: Response): Promise<void> {
  const settings = await loadSettings();
  sendSuccess(res, { settings: toPublicSettings(settings) });
}

export async function writeSettings(req: Request, res: Response): Promise<void> {
  const input = settingsSchema.parse(req.body) as SettingsInput;
  const settings = await loadSettings();

  Object.assign(settings, input);
  await settings.save();

  logger.info('Platform settings updated', { commissionBps: settings.commissionBps, paymentsOpen: settings.paymentsOpen });
  sendSuccess(res, { settings: toPublicSettings(settings) });
}

/** Not every setting belongs on a public page, so this only answers the checkout gate. */
export async function publicSettings(req: Request, res: Response): Promise<void> {
  const settings = await loadSettings();
  sendSuccess(res, {
    settings: {
      paymentsOpen: settings.paymentsOpen,
      commissionBps: settings.commissionBps,
      disputeWindowDays: settings.disputeWindowDays,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      maintenanceNote: settings.maintenanceNote,
    },
  });
}
