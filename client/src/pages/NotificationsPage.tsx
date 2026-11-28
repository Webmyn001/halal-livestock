import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useNotifications, type TransactionNotice } from '../context/NotificationsContext';
import { notificationService } from '../services/notificationService';
import { formatDateTime } from '../utils/format';

function kindLabel(kind: TransactionNotice['kind']) {
  if (kind === 'order') return 'Order update';
  if (kind === 'support') return 'Support';
  return 'Update';
}

function actionForNotice(item: TransactionNotice): { label: string; hint: string } | null {
  const text = `${item.title} ${item.body}`.toLowerCase();
  if (text.includes('confirm receipt') || text.includes('confirm when received') || text.includes('awaiting buyer confirmation')) {
    return { label: item.orderCode ? `Open order ${item.orderCode}` : 'Confirm delivery', hint: 'Confirm you received the livestock, or report a problem if something is wrong.' };
  }
  if (text.includes('set delivery time') || text.includes('set how many days') || text.includes('start preparing')) {
    return { label: item.orderCode ? `Open order ${item.orderCode}` : 'Set delivery time', hint: 'Tell the buyer how many days delivery will take.' };
  }
  if (text.includes('awaiting admin payout') || text.includes('review and pay') || text.includes('payout reminder')) {
    return { label: item.orderCode ? `Review order ${item.orderCode}` : 'Review payout', hint: 'Review the order and process the farmer payout when ready.' };
  }
  if (text.includes('dispute') || text.includes('report a problem')) {
    return { label: item.orderCode ? `Open order ${item.orderCode}` : 'View details', hint: 'Review this update and take the needed action.' };
  }
  if (item.link || item.orderId) return { label: item.orderCode ? `Open order ${item.orderCode}` : 'View details', hint: '' };
  return null;
}

function TrashIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function NoticeRow({
  item,
  open,
  onToggle,
  onDelete,
}: {
  item: TransactionNotice;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const targetUrl = item.link || (item.orderId ? `/orders/${item.orderId}` : null);
  const action = actionForNotice(item);
  const timeLabel = item.createdAt ? formatDateTime(item.createdAt) : '';
  const sender = item.senderName || kindLabel(item.kind);

  return (
    <li className={`group relative border-b border-stone-100 last:border-b-0 ${!item.isRead ? 'bg-brand-50/30' : 'bg-white'} ${open ? 'bg-stone-50/60' : ''}`}>
      <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
        <button
          type="button"
          onClick={onToggle}
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full"
          aria-label={open ? 'Collapse notification' : 'Open notification'}
        >
          <span className={`size-2.5 rounded-full ${item.isRead ? 'bg-stone-200' : 'bg-brand-600'}`} />
        </button>

        <button type="button" onClick={onToggle} className="min-w-0 flex-1 text-left">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className={`truncate text-sm ${item.isRead ? 'font-medium text-ink-700' : 'font-semibold text-ink-950'}`}>{sender}</p>
                <span className="hidden text-stone-300 sm:inline">•</span>
                <span className="text-xs text-ink-400">{kindLabel(item.kind)}</span>
                {!item.isRead ? <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-100">Unread</span> : null}
              </div>
              <p className={`mt-0.5 truncate text-sm ${item.isRead ? 'text-ink-800' : 'font-medium text-ink-900'}`}>{item.title}</p>
              {!open ? <p className="mt-0.5 truncate text-sm text-ink-500">{item.body}</p> : null}
            </div>
            <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
              {timeLabel ? <span className="text-xs text-ink-400">{timeLabel}</span> : null}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onDelete}
          className="mt-0.5 shrink-0 rounded-lg p-2 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
          aria-label="Delete notification"
          title="Delete notification"
        >
          <TrashIcon />
        </button>
      </div>

      {open ? (
        <div className="px-4 pb-4 sm:px-5 sm:pl-[4.5rem]">
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
              <span className="rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-700">{kindLabel(item.kind)}</span>
              <span className={`rounded-full px-2.5 py-1 font-medium ${item.isRead ? 'bg-stone-100 text-stone-600' : 'bg-brand-50 text-brand-700'}`}>{item.isRead ? 'Read' : 'Unread'}</span>
              {item.senderName ? <span className="text-ink-400">From {item.senderName}</span> : null}
              {timeLabel ? <span className="text-ink-400">· {timeLabel}</span> : null}
            </div>

            <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-700">{item.body}</p>

            {action?.hint ? (
              <div className="mt-4 flex gap-3 rounded-xl bg-amber-50 px-3.5 py-3 ring-1 ring-amber-100">
                <span className="mt-0.5 text-amber-600" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4"><circle cx="12" cy="12" r="9" /><path d="M12 8v4l3 2" /></svg>
                </span>
                <p className="text-sm text-amber-900"><span className="font-semibold">Action needed: </span>{action.hint}</p>
              </div>
            ) : null}

            {targetUrl && action ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to={targetUrl} className="inline-flex items-center justify-center rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800">
                  {action.label}
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </li>
  );
}

function NoticeSection({
  title,
  description,
  items,
  empty,
  openId,
  onOpen,
  onDelete,
}: {
  title: string;
  description: string;
  items: TransactionNotice[];
  empty: string;
  openId: string | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const unread = items.filter((i) => !i.isRead).length;
  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-ink-900">{title}</h2>
            {unread > 0 ? <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">{unread}</span> : null}
          </div>
          <p className="mt-0.5 text-sm text-ink-500">{description}</p>
        </div>
        <span className="text-xs text-ink-400">{items.length} {items.length === 1 ? 'message' : 'messages'}</span>
      </div>
      {items.length === 0 ? (
        <div className="px-4 py-10 text-center sm:px-5">
          <p className="text-sm font-medium text-ink-600">{empty}</p>
          <p className="mt-1 text-sm text-ink-400">New updates will appear here.</p>
        </div>
      ) : (
        <ul>{items.map((item) => <NoticeRow key={item.id} item={item} open={openId === item.id} onToggle={() => onOpen(item.id)} onDelete={() => onDelete(item.id)} />)}</ul>
      )}
    </section>
  );
}

export function NotificationsPage() {
  const { user } = useAuth();
  const { messages, notices, unreadMessages, unreadNotices, loading, refresh, markNoticeRead, markAllRead, deleteNotice } = useNotifications();
  const [openId, setOpenId] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<'loading' | 'unsupported' | 'unconfigured' | 'granted' | 'denied' | 'default' | 'subscribed'>('loading');
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    let active = true;
    notificationService.pushStatus().then((s) => { if (active) setPushStatus(s); }).catch(() => { if (active) setPushStatus('unsupported'); });
    return () => { active = false; };
  }, []);

  const orderNotices = useMemo(() => notices.filter((n) => n.kind === 'order'), [notices]);
  const supportNotices = useMemo(() => notices.filter((n) => n.kind !== 'order'), [notices]);
  const totalUnread = unreadMessages + unreadNotices;

  function handleOpen(id: string) {
    const next = openId === id ? null : id;
    setOpenId(next);
    if (next) void markNoticeRead(next);
  }

  function handleDelete(id: string) {
    if (openId === id) setOpenId(null);
    void deleteNotice(id);
  }

  async function handleEnablePush() {
    setPushBusy(true);
    try {
      const result = await notificationService.enablePush();
      if (result === 'enabled') setPushStatus('subscribed');
      else if (result === 'denied') setPushStatus('denied');
      else if (result === 'unconfigured') setPushStatus('unconfigured');
      else if (result === 'unsupported') setPushStatus('unsupported');
    } finally {
      setPushBusy(false);
    }
  }

  return (
    <div className="page-shell py-8 sm:py-10">
      <header className="mb-6 flex flex-col gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Inbox</p>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">Notifications</h1>
            {totalUnread > 0 ? <span className="rounded-full bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white">{totalUnread} new</span> : null}
          </div>
          <p className="mt-2 text-sm text-ink-500">Your messages, order updates, and actions in one place.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unreadNotices > 0 ? (
            <button type="button" onClick={() => void markAllRead()} className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-stone-50">
              Mark all as read
            </button>
          ) : null}
          <button type="button" onClick={() => void refresh()} className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-stone-50">
            Refresh
          </button>
        </div>
      </header>

      {pushStatus === 'default' || pushStatus === 'granted' ? (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-brand-100 bg-brand-50/50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5"><path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .53-.21 1.04-.6 1.4L4 17h5" /><path d="M9 17a3 3 0 0 0 6 0" /></svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-900">Enable device notifications</p>
              <p className="text-sm text-ink-500">Get notified when you receive messages or important order updates.</p>
            </div>
          </div>
          <button type="button" onClick={() => void handleEnablePush()} disabled={pushBusy} className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60">
            {pushBusy ? 'Enabling...' : 'Enable notifications'}
          </button>
        </div>
      ) : null}
      {pushStatus === 'subscribed' ? (
        <div className="mb-6 rounded-2xl border border-emerald-100 bg-emerald-50/50 px-4 py-3 text-sm text-emerald-800 sm:px-5">Device notifications are enabled for this device.</div>
      ) : null}
      {pushStatus === 'denied' ? (
        <div className="mb-6 rounded-2xl border border-amber-100 bg-amber-50/50 px-4 py-3 text-sm text-amber-900 sm:px-5">Browser notifications are blocked. Allow notifications in your browser settings to receive alerts.</div>
      ) : null}

      <div className="space-y-6">
        {user?.role !== 'admin' ? (
          <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-4 py-4 sm:px-5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-ink-900">Messages</h2>
                  {unreadMessages > 0 ? <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">{unreadMessages}</span> : null}
                </div>
                <p className="mt-0.5 text-sm text-ink-500">Conversations with buyers and farmers.</p>
              </div>
              <span className="text-xs text-ink-400">{messages.length} {messages.length === 1 ? 'conversation' : 'conversations'}</span>
            </div>

            {loading && messages.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-ink-500 sm:px-5">Loading messages…</div>
            ) : messages.length === 0 ? (
              <div className="px-4 py-10 text-center sm:px-5">
                <p className="text-sm font-medium text-ink-600">No conversations yet</p>
                <p className="mt-1 text-sm text-ink-400">When you message a buyer or farmer, it will appear here.</p>
              </div>
            ) : (
              <ul>
                {messages.map((thread) => {
                  const isListing = thread.kind === 'listing' || (!thread.orderId && Boolean(thread.listingId));
                  const href = isListing ? `/marketplace/${thread.listingId}?thread=${thread.id}` : `/orders/${thread.orderId}`;
                  const title = isListing ? 'Listing inquiry' : `Order ${thread.orderCode ?? thread.orderId?.slice(-6) ?? ''}`;
                  return (
                    <li key={thread.id} className={`border-b border-stone-100 last:border-b-0 ${thread.unread > 0 ? 'bg-brand-50/30' : 'bg-white'}`}>
                      <Link to={href} className="group flex items-start gap-3 px-4 py-3.5 transition hover:bg-stone-50/70 sm:px-5">
                        <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full">
                          <span className={`size-2.5 rounded-full ${thread.unread > 0 ? 'bg-brand-600' : 'bg-stone-200'}`} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <p className={`truncate text-sm ${thread.unread > 0 ? 'font-semibold text-ink-950' : 'font-medium text-ink-700'}`}>{title}</p>
                                {thread.unread > 0 ? <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-100">Unread</span> : null}
                              </div>
                              <p className="mt-0.5 truncate text-sm text-ink-500">{thread.lastMessageBody || 'Open conversation'}</p>
                            </div>
                            <div className="shrink-0 text-xs text-ink-400">{thread.lastMessageAt ? formatDateTime(thread.lastMessageAt) : ''}</div>
                          </div>
                        </div>
                        <span className="mt-1 shrink-0 text-ink-300 transition group-hover:text-brand-600" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4"><path d="M9 6l6 6-6 6" /></svg>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        <NoticeSection
          title="Order updates"
          description="Payment, delivery, confirmation, and payout updates."
          items={orderNotices}
          empty="No order updates yet"
          openId={openId}
          onOpen={handleOpen}
          onDelete={handleDelete}
        />

        <NoticeSection
          title="Support & admin messages"
          description="Replies and messages from Admin Halallivestock and customer support."
          items={supportNotices}
          empty="No support messages yet"
          openId={openId}
          onOpen={handleOpen}
          onDelete={handleDelete}
        />
      </div>
    </div>
  );
}