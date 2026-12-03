import type { Request, Response } from 'express';
import { Notification, toPublicNotification, type NotificationRole } from '../models/Notification';
import { createAppNotification } from '../services/appNotificationService';
import { getPublicVapidKey, isPushConfigured, removePushSubscription, savePushSubscription } from '../services/pushService';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { sendEmail } from '../services/notificationService';
import { logger } from '../utils/logger';
import { adminNotificationSchema, type AdminNotificationInput } from '../validation/adminSchemas';

export async function listNotifications(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const role = req.user!.role as NotificationRole;

  const docs = await Notification.find({
    $and: [
      { $or: [{ userId }, { recipientRole: { $in: [role, 'all'] } }] },
      { dismissedBy: { $ne: userId } },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(50);

  const notifications = docs.map((doc) => toPublicNotification(doc, userId));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  sendSuccess(res, { notifications, unreadCount });
}

export async function markNotificationsRead(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const role = req.user!.role as NotificationRole;
  const { id } = req.body as { id?: string };

  if (id) {
    const doc = await Notification.findById(id);
    if (doc && !(doc.dismissedBy ?? []).includes(userId)) {
      if (doc.userId === userId) {
        doc.isRead = true;
        await doc.save();
      } else if (doc.recipientRole && [role, 'all'].includes(doc.recipientRole)) {
        if (!doc.readBy.includes(userId)) {
          doc.readBy.push(userId);
          await doc.save();
        }
      }
    }
  } else {
    // Mark all as read
    await Promise.all([
      Notification.updateMany({ userId, isRead: false, dismissedBy: { $ne: userId } }, { $set: { isRead: true } }),
      Notification.updateMany(
        { recipientRole: { $in: [role, 'all'] }, readBy: { $ne: userId }, dismissedBy: { $ne: userId } },
        { $addToSet: { readBy: userId } }
      ),
    ]);
  }

  sendSuccess(res, { success: true });
}

export async function deleteNotification(req: Request, res: Response): Promise<void> {
  const userId = req.user!.userId;
  const role = req.user!.role as NotificationRole;
  const { id } = req.params;

  const doc = await Notification.findById(id);
  if (!doc) throw ApiError.notFound('Notification not found');

  const canSee =
    doc.userId === userId || (doc.recipientRole && [role, 'all'].includes(doc.recipientRole));
  const dismissedBy = doc.dismissedBy ?? [];
  if (!canSee || dismissedBy.includes(userId)) throw ApiError.notFound('Notification not found');

  if (doc.userId === userId) {
    await doc.deleteOne();
  } else {
    if (!doc.readBy.includes(userId)) doc.readBy.push(userId);
    if (!dismissedBy.includes(userId)) {
      doc.dismissedBy = [...dismissedBy, userId];
    }
    await doc.save();
  }

  sendSuccess(res, { success: true });
}

type BroadcastRecipient = { email: string; fullName: string };

const EMAIL_BATCH_SIZE = 20;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return entities[character] ?? character;
  });
}

function safeLink(value?: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}

async function broadcastRecipients(input: {
  target: 'user' | 'role' | 'all';
  userId?: string;
  role?: NotificationRole;
}): Promise<BroadcastRecipient[]> {
  if (input.target === 'user') {
    const user = await User.findById(input.userId).select('email fullName isActive').lean();
    if (!user) throw ApiError.notFound('User not found');
    return user.isActive && user.email ? [{ email: user.email, fullName: user.fullName }] : [];
  }

  const filter: Record<string, unknown> = { isActive: true };
  if (input.target === 'role' && input.role && input.role !== 'all') filter.role = input.role;

  const recipients: BroadcastRecipient[] = [];
  const batchSize = 500;
  let skip = 0;
  for (;;) {
    const users = await User.find(filter)
      .select('email fullName')
      .sort({ _id: 1 })
      .skip(skip)
      .limit(batchSize)
      .lean();
    recipients.push(...users.map((user) => ({ email: user.email, fullName: user.fullName })));
    if (users.length < batchSize) break;
    skip += batchSize;
  }
  return recipients;
}

function broadcastEmailHtml(title: string, message: string, link?: string, firstName?: string): string {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const greeting = firstName ? `Hello ${escapeHtml(firstName)},` : 'Hello,';
  const action = link
    ? `<div style="margin-top: 24px;"><a href="${escapeHtml(link)}" style="background-color: #15803d; color: #ffffff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">Open in app</a></div>`
    : '';

  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1c1917; line-height: 1.6;">
      <p style="font-size: 15px; color: #44403c;">${greeting}</p>
      <h2 style="color: #14532d; margin-bottom: 16px;">${safeTitle}</h2>
      <p style="white-space: pre-wrap; font-size: 15px; color: #44403c;">${safeMessage}</p>
      ${action}
      <hr style="margin-top: 32px; border: 0; border-top: 1px solid #e7e5e4;" />
      <p style="font-size: 12px; color: #78716c;">This is an official message from the Halal Livestocks administrative team.</p>
    </div>
  `;
}

async function dispatchBulkEmails(
  recipients: BroadcastRecipient[],
  subject: string,
  text: string,
  renderHtml: (firstName: string) => string
): Promise<void> {
  let failed = 0;
  for (let index = 0; index < recipients.length; index += EMAIL_BATCH_SIZE) {
    const batch = recipients.slice(index, index + EMAIL_BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map((recipient) => {
        const firstName = recipient.fullName.trim().split(' ')[0] || '';
        return sendEmail({ to: recipient.email, subject, text, html: renderHtml(firstName) });
      })
    );
    failed += results.filter((result) => result.status === 'rejected').length;
  }
  logger.info('Bulk email dispatch finished', { recipients: recipients.length, failed });
}

export async function adminSendNotification(req: Request, res: Response): Promise<void> {
  const input = adminNotificationSchema.parse(req.body) as AdminNotificationInput;
  const title = input.title.trim();
  const message = input.message.trim();
  const link = safeLink(input.link);
  const wantsInApp = input.channel !== 'email';
  const wantsEmail = input.channel !== 'in_app';

  const recipients = wantsEmail ? await broadcastRecipients(input) : [];
  const audience = wantsInApp
    ? input.target === 'user'
      ? 1
      : recipients.length ||
        (await User.countDocuments({
          isActive: true,
          ...(input.target === 'role' && input.role && input.role !== 'all' ? { role: input.role } : {}),
        }))
    : 0;

  if (wantsInApp) {
    if (input.target === 'user' && input.userId) {
      await createAppNotification({
        userId: input.userId,
        kind: 'support',
        senderName: 'Admin Halallivestock',
        title,
        message,
        tone: input.tone,
        link,
      });
    } else {
      await createAppNotification({
        recipientRole: input.target === 'all' ? 'all' : (input.role ?? 'all'),
        kind: 'support',
        senderName: 'Admin Halallivestock',
        title,
        message,
        tone: input.tone,
        link,
      });
    }
  }

  if (wantsEmail && recipients.length > 0) {
    const subject = `[Halal Livestocks] ${title}`;
    const text = `${title}\n\n${message}${link ? `\n\nOpen in app: ${link}` : ''}`;
    void dispatchBulkEmails(recipients, subject, text, (firstName) => broadcastEmailHtml(title, message, link, firstName)).catch((err) => {
      logger.error('Bulk email dispatch failed', err instanceof Error ? err.message : String(err));
    });
  }

  logger.info('Admin broadcast dispatched', {
    target: input.target,
    role: input.role,
    channel: input.channel,
    inAppAudience: audience,
    emailRecipients: recipients.length,
  });

  const countText = (value: number) => `${value} active user${value === 1 ? '' : 's'}`;
  const resultMessage =
    input.channel === 'email'
      ? `Email queued for ${countText(recipients.length)}.`
      : input.channel === 'both'
        ? `Notification posted and email queued for ${countText(recipients.length)}.`
        : `Notification posted to ${countText(audience)}.`;

  sendSuccess(res, {
    sent: true,
    channel: input.channel,
    inAppRecipients: audience,
    emailRecipients: recipients.length,
    recipientsNotified: Math.max(audience, recipients.length),
    message: resultMessage,
  });
}

export async function getPushPublicKey(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, {
    enabled: isPushConfigured(),
    publicKey: getPublicVapidKey(),
  });
}

export async function subscribePush(req: Request, res: Response): Promise<void> {
  if (!isPushConfigured()) throw ApiError.badRequest('Push notifications are not configured on this server');

  const { endpoint, keys, expirationTime } = req.body as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
    expirationTime?: number | null;
  };

  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    throw ApiError.badRequest('Invalid push subscription payload');
  }

  await savePushSubscription(
    req.user!.userId,
    { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, expirationTime: expirationTime ?? null },
    req.header('user-agent') ?? undefined
  );

  sendSuccess(res, { subscribed: true });
}

export async function unsubscribePush(req: Request, res: Response): Promise<void> {
  const { endpoint } = req.body as { endpoint?: string };
  if (!endpoint) throw ApiError.badRequest('Subscription endpoint is required');
  await removePushSubscription(req.user!.userId, endpoint);
  sendSuccess(res, { subscribed: false });
}
