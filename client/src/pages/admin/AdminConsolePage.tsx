import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FaBell,
  FaChartLine,
  FaCircleCheck,
  FaChevronLeft,
  FaChevronRight,
  FaClipboardList,
  FaEnvelope,
  FaEnvelopesBulk,
  FaEnvelopeOpenText,
  FaGear,
  FaGaugeHigh,
  FaMoneyBillWave,
  FaPaperPlane,
  FaScaleBalanced,
  FaShieldHalved,
  FaTractor,
  FaUserCheck,
  FaUsers,
} from 'react-icons/fa6';
import { Alert } from '../../components/common/Alert';
import { Button, Spinner } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Textarea } from '../../components/common/Textarea';
import { api, ApiRequestError } from '../../services/apiClient';
import { adminService, type ComplaintWithContact, type KycQueueEntry } from '../../services/adminService';
import { notificationService } from '../../services/notificationService';
import type {
  AdminCounts,
  AdminUserCounts,
  BroadcastChannel,
  Dispute,
  Order,
  PlatformInfo,
  Settlement,
  User,
  VisitorAnalytics,
} from '../../types';
import { CATEGORY_LABELS, STATUS_LABELS as COMPLAINT_STATUS_LABELS } from '../../utils/complaintMeta';
import { formatDate, formatDateTime, formatNaira } from '../../utils/format';
import { UNIT_LABELS } from '../../utils/listingMeta';
import {
  DISPUTE_REASON_LABELS,
  ID_TYPE_LABELS,
  KYC_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  orderStatusStyle,
  payoutStatusLabel,
  settlementStatusLabel,
  disputeStatusLabel,
} from '../../utils/orderMeta';

const TAB_ITEMS = [
  { id: 'Overview', label: 'Overview', hint: 'Live numbers', Icon: FaGaugeHigh, aliases: ['home'] },
  { id: 'Users', label: 'Users', hint: 'Accounts & verification', Icon: FaUsers, aliases: ['accounts'] },
  { id: 'Agents', label: 'Agents', hint: 'Field agents', Icon: FaUserCheck, aliases: [] },
  { id: 'Suppliers', label: 'Suppliers', hint: 'Supplier registrations', Icon: FaTractor, aliases: [] },
  { id: 'Orders', label: 'Orders', hint: 'Market activity', Icon: FaClipboardList, aliases: [] },
  { id: 'Transactions & Payouts', label: 'Payouts', hint: 'Money movement', Icon: FaMoneyBillWave, aliases: ['payouts', 'transactions'] },
  { id: 'Commissions', label: 'Commissions', hint: 'Agent earnings', Icon: FaChartLine, aliases: [] },
  { id: 'Cases', label: 'Cases', hint: 'Disputes', Icon: FaScaleBalanced, aliases: ['disputes'] },
  { id: 'Farms', label: 'Farm verification', hint: 'KYC queue', Icon: FaTractor, aliases: ['verification', 'kyc'] },
  { id: 'Complaints', label: 'Complaints', hint: 'Support inbox', Icon: FaEnvelopeOpenText, aliases: ['support'] },
  { id: 'Audit Logs', label: 'Audit logs', hint: 'Sensitive actions', Icon: FaShieldHalved, aliases: ['audit'] },
  { id: 'Send Message', label: 'Messages & Email', hint: 'Broadcast', Icon: FaPaperPlane, aliases: ['broadcast', 'messages', 'email'] },
  { id: 'Settings', label: 'Settings', hint: 'Platform rules', Icon: FaGear, aliases: [] },
] as const;

type Tab = (typeof TAB_ITEMS)[number]['id'];

function sameTab(value: string, candidate: string): boolean {
  const normalize = (text: string) => text.toLowerCase().replace(/[\s_-]+/g, '');
  return normalize(value) === normalize(candidate);
}

function tabFromQuery(value: string | null): Tab {
  if (!value) return 'Overview';
  const match = TAB_ITEMS.find((item) => [item.id, item.label, ...item.aliases].some((candidate) => sameTab(value, candidate)));
  return match?.id ?? 'Overview';
}

export function AdminConsolePage() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => tabFromQuery(params.get('tab')));
  const [messageRecipient, setMessageRecipient] = useState<User | null>(null);

  useEffect(() => {
    const requested = params.get('tab');
    if (requested) setTab(tabFromQuery(requested));
  }, [params]);

  return (
    <div className="mx-auto w-full max-w-7xl px-5 pb-16 pt-10 sm:px-8 sm:pt-12">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow">Staff only Â· Operations centre</p>
          <h1 className="mt-2 text-2xl font-bold text-ink-900 sm:text-3xl">Admin Console</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-500">
            One place to see users, orders, payouts and site traffic. Payouts only move when you approve them.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-100">
          <span className="size-2 animate-pulse rounded-full bg-brand-500" aria-hidden="true" />
          Live operations
        </div>
      </header>

      <div className="mt-7 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-card">
        <div role="tablist" aria-label="Admin sections" className="flex gap-1 overflow-x-auto pb-1">
          {TAB_ITEMS.map((item) => {
            const Icon = item.Icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={item.hint}
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active ? 'bg-brand-900 text-white shadow-sm' : 'text-ink-700 hover:bg-brand-50 hover:text-brand-800'
                }`}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-7">
        {tab === 'Overview' ? <OverviewTab onNavigate={setTab} /> : null}
        {tab === 'Users' ? (
          <UsersTab onMessageUser={(user) => { setMessageRecipient(user); setTab('Send Message'); }} />
        ) : null}
        {tab === 'Agents' ? <AgentsTab /> : null}
        {tab === 'Suppliers' ? <SuppliersTab /> : null}
        {tab === 'Orders' ? <OrdersTab /> : null}
        {tab === 'Transactions & Payouts' ? <PayoutsTab /> : null}
        {tab === 'Commissions' ? <CommissionsTab /> : null}
        {tab === 'Cases' ? <CasesTab /> : null}
        {tab === 'Farms' ? <FarmsTab /> : null}
        {tab === 'Complaints' ? <ComplaintsTab /> : null}
        {tab === 'Audit Logs' ? <AuditLogsTab /> : null}
        {tab === 'Send Message' ? (
          <MessagesTab
            initialUser={messageRecipient}
            onInitialUserHandled={() => setMessageRecipient(null)}
          />
        ) : null}
        {tab === 'Settings' ? <SettingsTab /> : null}
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="grid place-items-center py-16 text-brand-600">
      <Spinner className="size-8" />
    </div>
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <Alert tone="error" title="We could not open this">
      {message}
    </Alert>
  );
}

function OverviewTab({ onNavigate }: { onNavigate: (tab: Tab) => void }) {
  const [counts, setCounts] = useState<AdminCounts | null>(null);
  const [analytics, setAnalytics] = useState<VisitorAnalytics | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    adminService
      .counts()
      .then((data) => !cancelled && setCounts(data))
      .catch((err: unknown) => !cancelled && setError(err instanceof ApiRequestError ? err.message : 'No numbers to show.'));
    adminService
      .visitorAnalytics(14)
      .then((data) => !cancelled && setAnalytics(data))
      .catch(() => {
        // The rest of the console still works if the visitor ledger is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <LoadError message={error} />;
  if (!counts) return <Loading />;

  const users = counts.users;
  const ordersPlaced = Object.values(counts.orders).reduce((sum, value) => sum + value, 0);
  const successfulTransactions =
    (counts.orders['completed'] ?? 0) + (counts.orders['awaiting_farmer_payout'] ?? 0) + (counts.orders['confirmed'] ?? 0);
  const ordersActive = (['funded', 'preparing', 'out_for_delivery', 'awaiting_buyer_confirmation', 'delivery_overdue'] as const).reduce(
    (sum, status) => sum + (counts.orders[status] ?? 0),
    0,
  );

  return (
    <div className="space-y-7">
      <section>
        <SectionHeading
          eyebrow="Portfolio"
          title="At a glance"
          aside={<span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-stone-200">Refreshed on load</span>}
        />
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={<FaUsers />}
            label="Registered users"
            value={formatNumber(users.total)}
            hint={`${formatNumber(users.active)} active Â· ${formatNumber(users.inactive)} inactive`}
            tone="brand"
          />
          <KpiCard
            icon={<FaUserCheck />}
            label="Buyers"
            value={formatNumber(users.buyers)}
            hint={`${formatNumber(users.emailVerifiedBuyers)} email confirmed Â· ${formatNumber(users.activeBuyers)} active`}
            tone="gold"
          />
          <KpiCard
            icon={<FaTractor />}
            label="Farmers"
            value={formatNumber(users.farmers)}
            hint={`${formatNumber(users.kycApprovedFarmers)} KYC approved Â· ${formatNumber(users.kycSubmittedFarmers)} awaiting review`}
            tone="brand"
          />
          <KpiCard
            icon={<FaChartLine />}
            label="Visitors today"
            value={analytics ? formatNumber(analytics.todayVisitors) : 'â€”'}
            hint={analytics ? `${formatNumber(analytics.periodVisitors)} in the last ${analytics.days} days` : 'Visitor tracking starting'}
            tone="stone"
          />
        </dl>
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">{analytics ? <VisitorChart analytics={analytics} /> : <VisitorChartPlaceholder />}</div>
        <UserHealthCard users={users} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <MoneyOverview counts={counts} ordersPlaced={ordersPlaced} successfulTransactions={successfulTransactions} ordersActive={ordersActive} />
        </div>
        <AttentionCard counts={counts} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-NG').format(value);
}

function SectionHeading({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-1 text-lg font-bold text-ink-900">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  tone: 'brand' | 'gold' | 'stone';
}) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700 ring-brand-100',
    gold: 'bg-gold-100 text-gold-700 ring-gold-300/40',
    stone: 'bg-stone-100 text-ink-700 ring-stone-200',
  };
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <dt className="text-sm font-medium text-ink-500">{label}</dt>
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${tones[tone]}`} aria-hidden="true">
          {icon}
        </span>
      </div>
      <dd className="mt-3 text-3xl font-bold tracking-tight text-ink-900">{value}</dd>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{hint}</p>
    </div>
  );
}

function VisitorChart({ analytics }: { analytics: VisitorAnalytics }) {
  const max = Math.max(1, ...analytics.series.map((day) => day.visitors));
  const summary = `Visitor history, ${analytics.series.map((day) => `${day.fullLabel}: ${day.visitors}`).join(', ')}`;

  return (
    <section className="h-full rounded-2xl bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Traffic</p>
          <h2 className="mt-1 text-lg font-bold text-ink-900">Daily site visitors</h2>
          <p className="mt-1 text-xs text-ink-500">One count per browser per day Â· times shown in {analytics.timezone}</p>
        </div>
        <div className="rounded-xl bg-brand-50 px-4 py-2 text-right ring-1 ring-inset ring-brand-100">
          <p className="text-[11px] font-medium text-brand-700">Last {analytics.days} days</p>
          <p className="text-lg font-bold text-brand-900">{formatNumber(analytics.periodVisitors)}</p>
        </div>
      </div>

      <div
        role="img"
        aria-label={summary}
        className="mt-7 flex h-52 items-end gap-1.5 border-b border-stone-200 sm:gap-2.5"
      >
        {analytics.series.map((day, index) => {
          const height = day.visitors === 0 ? 3 : Math.max(10, Math.round((day.visitors / max) * 100));
          const isToday = index === analytics.series.length - 1;
          return (
            <div key={day.date} className="group flex h-full min-w-0 flex-1 flex-col justify-end" title={`${day.fullLabel}: ${day.visitors} visitors`}>
              <span className="mb-1 text-center text-[10px] font-semibold text-ink-500 opacity-0 transition group-hover:opacity-100">
                {day.visitors || ''}
              </span>
              <div
                className={`w-full rounded-t-lg bg-gradient-to-t transition-all duration-300 group-hover:opacity-90 ${
                  isToday ? 'from-gold-700 to-gold-300' : 'from-brand-600 to-brand-300'
                }`}
                style={{ height: `${height}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2.5">
        {analytics.series.map((day, index) => (
          <span
            key={day.date}
            className={`min-w-0 flex-1 truncate text-center text-[10px] ${index === analytics.series.length - 1 ? 'font-bold text-gold-700' : 'text-ink-500'}`}
          >
            {index % 2 === 0 || index === analytics.series.length - 1 ? day.label : ''}
          </span>
        ))}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-stone-100 pt-5 text-center sm:grid-cols-4">
        <div>
          <dt className="text-[11px] text-ink-500">Today</dt>
          <dd className="mt-0.5 text-lg font-bold text-ink-900">{formatNumber(analytics.todayVisitors)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-ink-500">Daily average</dt>
          <dd className="mt-0.5 text-lg font-bold text-ink-900">{formatNumber(analytics.averageVisitors)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-ink-500">Best day</dt>
          <dd className="mt-0.5 text-lg font-bold text-ink-900">{formatNumber(analytics.peakVisitors)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-ink-500">Unique browsers</dt>
          <dd className="mt-0.5 text-lg font-bold text-ink-900">{formatNumber(analytics.uniqueVisitors)}</dd>
        </div>
      </dl>
    </section>
  );
}

function VisitorChartPlaceholder() {
  return (
    <section className="h-full rounded-2xl bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
      <p className="eyebrow">Traffic</p>
      <h2 className="mt-1 text-lg font-bold text-ink-900">Daily site visitors</h2>
      <div className="mt-8 grid h-52 place-items-center rounded-xl bg-stone-50 text-sm text-ink-500">
        Visitor history is not available yet.
      </div>
    </section>
  );
}

function UserHealthCard({ users }: { users: AdminUserCounts }) {
  const rows = [
    { label: 'Active accounts', value: users.active, total: users.total, tone: 'bg-brand-500' },
    { label: 'Email confirmed', value: users.emailVerified, total: users.total, tone: 'bg-gold-500' },
    {
      label: 'Farms KYC approved',
      value: users.kycApprovedFarmers,
      total: Math.max(1, users.farmers),
      tone: 'bg-brand-600',
    },
  ];

  return (
    <section className="rounded-2xl bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
      <div className="flex items-center gap-2">
        <FaShieldHalved className="size-4 text-brand-600" aria-hidden="true" />
        <h2 className="text-lg font-bold text-ink-900">Account health</h2>
      </div>
      <dl className="mt-6 space-y-5">
        {rows.map((row) => {
          const percent = Math.min(100, Math.round((row.value / Math.max(1, row.total)) * 100));
          return (
            <div key={row.label}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <dt className="text-ink-500">{row.label}</dt>
                <dd className="font-semibold text-ink-900">
                  {formatNumber(row.value)} <span className="font-normal text-ink-500">/ {formatNumber(row.total)}</span>
                </dd>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
                <div className={`h-full rounded-full ${row.tone}`} style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })}
      </dl>
      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-stone-100 pt-5 text-xs">
        <div>
          <p className="text-ink-500">Drivers</p>
          <p className="mt-0.5 font-semibold text-ink-900">{formatNumber(users.drivers)} registered</p>
        </div>
        <div>
          <p className="text-ink-500">Staff admins</p>
          <p className="mt-0.5 font-semibold text-ink-900">{formatNumber(users.admins)} registered</p>
        </div>
        <div>
          <p className="text-ink-500">KYC submitted</p>
          <p className="mt-0.5 font-semibold text-ink-900">{formatNumber(users.kycSubmittedFarmers)} awaiting review</p>
        </div>
        <div>
          <p className="text-ink-500">KYC rejected</p>
          <p className="mt-0.5 font-semibold text-ink-900">{formatNumber(users.kycRejectedFarmers)} need attention</p>
        </div>
      </div>
    </section>
  );
}

function MoneyOverview({
  counts,
  ordersPlaced,
  successfulTransactions,
  ordersActive,
}: {
  counts: AdminCounts;
  ordersPlaced: number;
  successfulTransactions: number;
  ordersActive: number;
}) {
  const processed = counts.payouts.releasedKobo + counts.payouts.pendingKobo + counts.payouts.heldKobo;
  return (
    <section className="rounded-2xl bg-brand-900 p-6 text-brand-100 shadow-card sm:p-7">
      <SectionHeading
        eyebrow="Money & orders"
        title="Platform position"
        aside={<FaMoneyBillWave className="size-5 text-gold-300" aria-hidden="true" />}
      />
      <dl className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <dt className="text-xs text-brand-200">Total processed</dt>
          <dd className="mt-1 text-xl font-bold text-white">{formatNaira(processed)}</dd>
        </div>
        <div>
          <dt className="text-xs text-brand-200">Ready to release</dt>
          <dd className="mt-1 text-xl font-bold text-white">{formatNaira(counts.payouts.pendingKobo)}</dd>
        </div>
        <div>
          <dt className="text-xs text-brand-200">Frozen in disputes</dt>
          <dd className="mt-1 text-xl font-bold text-white">{formatNaira(counts.payouts.heldKobo)}</dd>
        </div>
        <div>
          <dt className="text-xs text-brand-200">Already paid out</dt>
          <dd className="mt-1 text-xl font-bold text-white">{formatNaira(counts.payouts.releasedKobo)}</dd>
        </div>
      </dl>
      <div className="mt-6 grid gap-3 border-t border-white/10 pt-5 text-xs sm:grid-cols-3">
        <div>
          <p className="text-brand-200">Orders placed</p>
          <p className="mt-0.5 text-base font-bold text-white">{formatNumber(ordersPlaced)}</p>
        </div>
        <div>
          <p className="text-brand-200">Successful / in progress</p>
          <p className="mt-0.5 text-base font-bold text-white">
            {formatNumber(successfulTransactions)} / {formatNumber(ordersActive)}
          </p>
        </div>
        <div>
          <p className="text-brand-200">Payout rule</p>
          <p className="mt-0.5 leading-relaxed text-white">Released only after you record the transfer.</p>
        </div>
      </div>
    </section>
  );
}

function AttentionCard({ counts, onNavigate }: { counts: AdminCounts; onNavigate: (tab: Tab) => void }) {
  const queue = [
    { label: 'Farm reviews waiting', value: counts.users.kycSubmittedFarmers, tab: 'Farms' as Tab },
    { label: 'Open disputes', value: counts.openDisputes, tab: 'Cases' as Tab },
    { label: 'Open complaints', value: counts.openComplaints, tab: 'Complaints' as Tab },
    { label: 'Overdue deliveries', value: counts.orders.deliveryOverdue ?? 0, tab: 'Orders' as Tab },
  ];

  return (
    <section className="rounded-2xl bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
      <SectionHeading eyebrow="Action needed" title="Today's queues" />
      <ul className="mt-5 divide-y divide-stone-100">
        {queue.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-3 py-3">
            <span className="text-sm text-ink-700">{item.label}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${item.value ? 'bg-gold-100 text-gold-700' : 'bg-stone-100 text-ink-500'}`}>
              {formatNumber(item.value)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-5 space-y-2">
        <Button className="w-full" size="sm" onClick={() => onNavigate('Send Message')}>
          <FaPaperPlane aria-hidden="true" className="size-3.5" /> Send an announcement
        </Button>
        <Button variant="secondary" className="w-full" size="sm" onClick={() => onNavigate('Users')}>
          <FaUsers aria-hidden="true" className="size-3.5" /> Review registered users
        </Button>
      </div>
    </section>
  );
}

function OrdersTab() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [payoutStatus, setPayoutStatus] = useState('');
  const [dispute, setDispute] = useState('');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setOrders(null);
    setError('');
    adminService
      .orders({ status: status || undefined, q: q.trim() || undefined, payoutStatus: payoutStatus || undefined, dispute: dispute || undefined })
      .then(setOrders)
      .catch((err: unknown) => setError(err instanceof ApiRequestError ? err.message : 'No orders to show.'));
  }, [status, q, payoutStatus, dispute]);

  useEffect(load, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Input label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order code, buyer, farmer, supplier..." className="w-full sm:w-64" />
        <label className="block">
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12">
            <option value="">Every status</option>
            {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Payout state</span>
          <select value={payoutStatus} onChange={(e) => setPayoutStatus(e.target.value)} className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12">
            <option value="">Any payout state</option>
            <option value="not_eligible">Not eligible</option>
            <option value="awaiting_payout">Awaiting payout</option>
            <option value="held">Held</option>
            <option value="paid">Paid</option>
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Dispute state</span>
          <select value={dispute} onChange={(e) => setDispute(e.target.value)} className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12">
            <option value="">Any dispute state</option>
            <option value="open">Dispute open</option>
            <option value="none">No dispute</option>
          </select>
        </label>
        <Button variant="secondary" size="sm" onClick={load}>Refresh</Button>
      </div>

      {error ? <LoadError message={error} /> : !orders ? <Loading /> : orders.length === 0 ? (
        <p className="rounded-card bg-white p-6 text-sm text-ink-500 ring-1 ring-stone-200">No orders match these filters.</p>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li key={order.id} className="flex flex-wrap items-center gap-3 rounded-card bg-white p-4 ring-1 ring-stone-200 shadow-card">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">{order.snapshot.title}</span>
                <span className="mt-0.5 block truncate text-xs text-ink-500">
                  {order.orderCode} • {order.buyer?.fullName ?? 'Buyer'} to {order.farmer?.fullName ?? (order.supplierId ? 'Supplier' : 'Farm')} • {order.quantity} {UNIT_LABELS[order.snapshot.unit]}{order.supplierId ? ' • supplier order' : ''}
                </span>
                <span className="mt-1 block text-xs text-ink-400">
                  Payout: {payoutStatusLabel(order.payoutStatus)}{order.disputeOpen ? ' • Dispute open' : ''}
                </span>
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${orderStatusStyle(order.status)}`}>
                {ORDER_STATUS_LABELS[order.status]}
              </span>
              <span className="shrink-0 text-sm font-semibold text-ink-900">{formatNaira(order.totalKobo)}</span>
              <Link to={`/orders/${order.id}`}>
                <Button size="sm" variant="secondary">View details</Button>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PayoutsTab() {
  const [status, setStatus] = useState('pending');
  const [rows, setRows] = useState<Settlement[] | null>(null);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState('');
  const [references, setReferences] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    setError('');
    adminService
      .settlements(status || undefined)
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof ApiRequestError ? err.message : 'No payouts to show.'));
  }, [status]);

  useEffect(load, [load]);

  async function release(id: string, event: FormEvent) {
    event.preventDefault();
    const reference = (references[id] ?? '').trim();
    if (reference.length < 4) return;
    if (!confirm[id]) {
      setProblem('Review the payout details and confirm the transfer has been sent before recording it.');
      return;
    }

    setBusyId(id);
    setProblem('');
    try {
      const settlement = await adminService.releaseSettlement(id, {
        reference,
        note: (notes[id] ?? '').trim() || undefined,
        payoutEvidence: (evidence[id] ?? '').trim() || undefined,
      });
      setRows((current) => (current ?? []).map((row) => (row.id === settlement.id ? settlement : row)));
      setReferences((current) => ({ ...current, [id]: '' }));
      setNotes((current) => ({ ...current, [id]: '' }));
      setEvidence((current) => ({ ...current, [id]: '' }));
      setConfirm((current) => ({ ...current, [id]: false }));
    } catch (err) {
      setProblem(err instanceof ApiRequestError ? err.message : 'That payout stayed where it was.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {problem ? <Alert tone="error">{problem}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="block">
          <span className="sr-only">Filter payouts</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12"
          >
            <option value="">Every payout</option>
            <option value="pending">Ready to release</option>
            <option value="held">Held back</option>
            <option value="released">Paid out</option>
          </select>
        </label>
        <Button variant="secondary" size="sm" onClick={load}>
          Refresh
        </Button>
      </div>

      {error ? <LoadError message={error} /> : !rows ? <Loading /> : rows.length === 0 ? (
        <p className="rounded-card bg-white p-6 text-sm text-ink-500 ring-1 ring-stone-200">
          Nothing in this pile. A payout record is written the moment a handover is confirmed.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const bank = row.bank ?? row.farmerBank;
            return (
              <li key={row.id} className="rounded-card bg-white p-4 ring-1 ring-stone-200 shadow-card sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-900">{row.farmerName ?? (row.supplierId ? 'Supplier' : 'Farm')} • {row.orderCode}</p>
                    <p className="mt-1 text-xs text-ink-500">Created {formatDate(row.createdAt)}</p>
                    {bank ? (
                      <p className="mt-1 text-xs text-ink-700">
                        <span className="font-semibold">{row.bank ? 'Paid to' : 'Pay this account'}</span>{' '}
                        {bank.bankName} • {bank.accountName} • {bank.accountNumber}
                      </p>
                    ) : null}
                    {row.note ? <p className="mt-1.5 text-xs text-amber-800">{row.note}</p> : null}
                    {row.reference ? <p className="mt-1.5 text-xs text-ink-500">Transfer reference: {row.reference}</p> : null}
                    {row.payoutEvidence ? <p className="mt-1 text-xs text-ink-500">Evidence: {row.payoutEvidence}</p> : null}
                    {row.releasedAt ? <p className="mt-1 text-xs text-ink-500">Released {formatDateTime(row.releasedAt)}{row.releasedById ? ` by ${row.releasedById}` : ''}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-ink-900">{formatNaira(row.netKobo)}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {formatNaira(row.productAmountKobo ?? row.grossKobo)} product • {formatNaira(row.platformFeeKobo ?? row.commissionKobo)} platform fee • {formatNaira(row.deliveryFeeKobo ?? 0)} delivery
                    </p>
                    <span className="mt-1.5 inline-flex rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-ink-700 ring-1 ring-inset ring-stone-200">
                      {settlementStatusLabel(row.status)}
                    </span>
                  </div>
                </div>

                {row.status !== 'released' ? (
                  <form onSubmit={(event) => release(row.id, event)} className="mt-4 space-y-3 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
                    <p className="text-xs font-semibold text-ink-700">Review before payout</p>
                    <p className="text-xs text-ink-500">Confirm bank details, transfer manually through your payout process, then record the reference. This action is auditable and cannot be duplicated.</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        label="Transfer reference"
                        value={references[row.id] ?? ''}
                        onChange={(event) => setReferences((current) => ({ ...current, [row.id]: event.target.value }))}
                        hint="Required. Use the bank/provider transfer reference."
                      />
                      <Input
                        label="Evidence / receipt note (optional)"
                        value={evidence[row.id] ?? ''}
                        onChange={(event) => setEvidence((current) => ({ ...current, [row.id]: event.target.value }))}
                        hint="Receipt URL, transfer note, or internal evidence reference."
                      />
                    </div>
                    <Textarea
                      label="Admin note (optional)"
                      rows={2}
                      value={notes[row.id] ?? ''}
                      onChange={(event) => setNotes((current) => ({ ...current, [row.id]: event.target.value }))}
                    />
                    <label className="flex items-start gap-2 text-xs text-ink-700">
                      <input
                        type="checkbox"
                        checked={Boolean(confirm[row.id])}
                        onChange={(event) => setConfirm((current) => ({ ...current, [row.id]: event.target.checked }))}
                        className="mt-0.5 size-4 rounded border-stone-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span>I have reviewed the bank details and confirmed the transfer was sent. I understand this records the payout as paid.</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        size="sm"
                        isLoading={busyId === row.id}
                        disabled={(references[row.id] ?? '').trim().length < 4 || !confirm[row.id]}
                      >
                        Record payout as paid
                      </Button>
                      <Link to={`/orders/${row.orderId}`} className="self-center">
                        <Button size="sm" variant="ghost" type="button">
                          View order
                        </Button>
                      </Link>
                    </div>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CasesTab() {
  const [status, setStatus] = useState('open');
  const [rows, setRows] = useState<Dispute[] | null>(null);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    setError('');
    adminService
      .disputes(status || undefined)
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof ApiRequestError ? err.message : 'No cases to show.'));
  }, [status]);

  useEffect(load, [load]);

  async function rule(id: string, outcome: 'refund' | 'release') {
    const note = (notes[id] ?? '').trim();
    if (note.length < 10) {
      setProblem('Write the reasoning first. Both sides read it.');
      return;
    }
    setBusyId(id);
    setProblem('');
    try {
      const dispute = await adminService.ruleDispute(id, outcome, note);
      setRows((current) => (current ?? []).map((row) => (row.id === dispute.id ? dispute : row)));
    } catch (err) {
      setProblem(err instanceof ApiRequestError ? err.message : 'That ruling was not recorded.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {problem ? <Alert tone="error">{problem}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="block">
          <span className="sr-only">Filter cases</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12"
          >
            <option value="">Every case</option>
            <option value="open">Open</option>
            <option value="in_review">Being reviewed</option>
            <option value="refund_agreed">Refunded</option>
            <option value="release_agreed">Released</option>
            <option value="rejected">Closed</option>
          </select>
        </label>
        <Button variant="secondary" size="sm" onClick={load}>
          Refresh
        </Button>
      </div>

      {error ? <LoadError message={error} /> : !rows ? <Loading /> : rows.length === 0 ? (
        <p className="rounded-card bg-white p-6 text-sm text-ink-500 ring-1 ring-stone-200">
          No case in this state. Open cases freeze the payout on the order until you rule.
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="rounded-card bg-white p-5 ring-1 ring-stone-200 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink-900">{DISPUTE_REASON_LABELS[row.reason]}</p>
                  <p className="mt-0.5 text-xs text-ink-500">
                    {row.orderCode} Â· on {formatNaira(row.orderTotalKobo ?? 0)} Â· opened by{' '}
                    {row.openedByRole === 'buyer' ? 'the buyer' : 'the farm'} Â· {formatDateTime(row.createdAt)}
                  </p>
                </div>
                <span className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold text-ink-700 ring-1 ring-inset ring-stone-200">
                  {disputeStatusLabel(row.status)}
                </span>
              </div>

              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-700">{row.description}</p>

              {row.images.length > 0 ? (
                <ul className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {row.images.map((image) => (
                    <li key={image.url} className="aspect-square overflow-hidden rounded-lg bg-stone-100">
                      <img src={image.url} alt="Evidence" loading="lazy" className="size-full object-cover" />
                    </li>
                  ))}
                </ul>
              ) : null}

              {row.resolutionNote ? (
                <p className="mt-4 rounded-xl bg-stone-50 px-4 py-3 text-xs leading-relaxed text-ink-700 ring-1 ring-inset ring-stone-200">
                  Ruling on file: {row.resolutionNote}
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  <Textarea
                    label="Ruling for both sides"
                    rows={3}
                    value={notes[row.id] ?? ''}
                    onChange={(event) => setNotes((current) => ({ ...current, [row.id]: event.target.value }))}
                    hint="At least ten characters. What you read, what you decided, and what happens to the money."
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="danger"
                      isLoading={busyId === row.id}
                      onClick={() => rule(row.id, 'refund')}
                    >
                      Refund the buyer
                    </Button>
                    <Button size="sm" variant="secondary" isLoading={busyId === row.id} onClick={() => rule(row.id, 'release')}>
                      Release to the farm
                    </Button>
                    <Link to={`/orders/${row.orderId}`}>
                      <Button size="sm" variant="ghost" type="button">
                        Read the messages
                      </Button>
                    </Link>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FarmsTab() {
  const [status, setStatus] = useState('submitted');
  const [rows, setRows] = useState<KycQueueEntry[] | null>(null);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    setError('');
    adminService
      .kycQueue(status)
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof ApiRequestError ? err.message : 'No farms to show.'));
  }, [status]);

  useEffect(load, [load]);

  async function decide(id: string, decision: 'approved' | 'rejected') {
    const note = (notes[id] ?? '').trim();
    if (note.length < 5) {
      setProblem('Add a short note. The farmer reads it.');
      return;
    }
    setBusyId(id);
    setProblem('');
    try {
      await adminService.reviewKyc(id, decision, note);
      setRows((current) => (current ?? []).filter((row) => row.id !== id));
    } catch (err) {
      setProblem(err instanceof ApiRequestError ? err.message : 'That decision was not saved.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {problem ? <Alert tone="error">{problem}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="block">
          <span className="sr-only">Filter verifications</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12"
          >
            {(['submitted', 'approved', 'rejected', 'none'] as const).map((value) => (
              <option key={value} value={value}>
                {KYC_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <Button variant="secondary" size="sm" onClick={load}>
          Refresh
        </Button>
      </div>

      {error ? <LoadError message={error} /> : !rows ? <Loading /> : rows.length === 0 ? (
        <p className="rounded-card bg-white p-6 text-sm text-ink-500 ring-1 ring-stone-200">
          Nobody in this queue.
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="rounded-card bg-white p-5 ring-1 ring-stone-200 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">{row.profile?.farmName ?? row.fullName}</p>
                  <p className="mt-0.5 text-xs text-ink-500">
                    {row.fullName} Â· {row.email} Â· {row.phoneNumber}
                  </p>
                  <p className="mt-1 text-xs text-ink-500">
                    {row.isEmailVerified ? 'Email confirmed' : 'Email not confirmed'}
                  </p>
                </div>
                <span className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold text-ink-700 ring-1 ring-inset ring-stone-200">
                  {KYC_STATUS_LABELS[row.profile?.status ?? 'none']}
                </span>
              </div>

              <dl className="mt-4 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                <Line label="Address" value={`${row.profile?.address ?? ''}, ${row.profile?.town ?? ''}`} />
                <Line label="State" value={row.profile?.state ?? ''} />
                <Line
                  label="ID"
                  value={
                    row.profile?.idType
                      ? `${ID_TYPE_LABELS[row.profile.idType] ?? row.profile.idType} ${row.profile?.idNumber ?? ''}`.trim()
                      : 'Not provided'
                  }
                />
                <Line label="CAC" value={row.profile?.cacNumber ?? 'None'} />
                <Line label="Bank" value={row.profile?.bankName ?? ''} />
                <Line label="Account name" value={row.profile?.accountName ?? ''} />
                <Line label="Account number" value={row.profile?.accountNumber ?? ''} />
                <Line label="Business" value={row.profile?.businessName ?? 'None'} />
              </dl>

              <p className="mt-3 text-xs text-ink-500">
                No identity photo is collected. Confirm the phone number, farm address and bank account before approving.
              </p>

              {row.profile?.status === 'submitted' ? (
                <div className="mt-4 space-y-3">
                  <Input
                    label="Note to the farmer"
                    value={notes[row.id] ?? ''}
                    onChange={(event) => setNotes((current) => ({ ...current, [row.id]: event.target.value }))}
                    hint="What you checked, and what they must fix if you are rejecting this."
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" isLoading={busyId === row.id} onClick={() => decide(row.id, 'approved')}>
                      Approve the farm
                    </Button>
                    <Button size="sm" variant="danger" isLoading={busyId === row.id} onClick={() => decide(row.id, 'rejected')}>
                      Send it back
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-ink-500">
                  {row.profile?.reviewNote ? `Last note: ${row.profile.reviewNote}` : 'Decision already recorded.'}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-stone-100 pb-1">
      <dt className="shrink-0 text-ink-500">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium text-ink-900">{value || 'Not given'}</dd>
    </div>
  );
}

const VERIFICATION_FILTERS = [
  { value: 'all', label: 'All verification states' },
  { value: 'active', label: 'Active accounts' },
  { value: 'inactive', label: 'Inactive accounts' },
  { value: 'email_verified', label: 'Email confirmed' },
  { value: 'email_unverified', label: 'Email not confirmed' },
  { value: 'kyc_approved', label: 'Farm KYC approved' },
  { value: 'kyc_submitted', label: 'Farm KYC awaiting review' },
  { value: 'kyc_rejected', label: 'Farm KYC rejected' },
] as const;

function AdminBadge({
  children,
  tone,
}: {
  children: ReactNode;
  tone: 'success' | 'warning' | 'danger' | 'info' | 'muted';
}) {
  const tones = {
    success: 'bg-brand-50 text-brand-700 ring-brand-100',
    warning: 'bg-gold-100 text-gold-700 ring-gold-300/40',
    danger: 'bg-red-50 text-red-700 ring-red-200',
    info: 'bg-blue-50 text-blue-700 ring-blue-200',
    muted: 'bg-stone-100 text-ink-500 ring-stone-200',
  };
  const Icon =
    tone === 'success' ? FaCircleCheck : tone === 'warning' ? FaBell : tone === 'danger' ? FaShieldHalved : tone === 'info' ? FaEnvelope : null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${tones[tone]}`}>
      {Icon ? <Icon aria-hidden="true" className="size-3" /> : null}
      {children}
    </span>
  );
}

function UsersTab({ onMessageUser }: { onMessageUser: (user: User) => void }) {
  const [rows, setRows] = useState<{ users: User[]; total: number; page: number; pages: number } | null>(null);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [verification, setVerification] = useState('all');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      adminService
        .users({
          q: q.trim() || undefined,
          role: role || undefined,
          verification: verification === 'all' ? undefined : verification,
          page,
          limit: 10,
        })
        .then((data) => {
          if (!cancelled) {
            setRows(data);
            setLoading(false);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setError(err instanceof ApiRequestError ? err.message : 'The user list could not be loaded.');
            setLoading(false);
          }
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, role, verification, page]);

  async function handleDelete(user: User) {
    if (user.role === 'admin' || user.role === 'driver') return;
    const confirmed = window.confirm(
      `Delete ${user.fullName}? This removes their sign-in access and hides their farm listings. Order and payout records stay for records.`
    );
    if (!confirmed) return;
    setBusyId(user.id);
    setProblem('');
    try {
      await adminService.deleteUser(user.id);
      setRows((current) =>
        current
          ? {
              ...current,
              users: current.users.map((row) =>
                row.id === user.id ? { ...row, isActive: false, deletedAt: new Date().toISOString() } : row
              ),
            }
          : current
      );
    } catch (err) {
      setProblem(err instanceof ApiRequestError ? err.message : 'That account could not be deleted.');
    } finally {
      setBusyId(null);
    }
  }

  const selectClass =
    'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/12';
  const showingFrom = rows && rows.total > 0 ? (rows.page - 1) * 10 + 1 : 0;
  const showingTo = rows ? Math.min(rows.page * 10, rows.total) : 0;

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow="Directory"
        title="Registered users"
        aside={
          <span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-stone-200">
            {rows ? `${formatNumber(rows.total)} accounts` : 'Loading accounts'}
          </span>
        }
      />

      <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200 shadow-card sm:p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Search users"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
            placeholder="Name, email or phone number"
          />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink-700">Role</span>
            <select
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">All roles</option>
              <option value="buyer">Buyers</option>
              <option value="farmer">Farmers</option>
              <option value="driver">Drivers</option>
              <option value="admin">Admins</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink-700">Verification & status</span>
            <select
              value={verification}
              onChange={(event) => {
                setVerification(event.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              {VERIFICATION_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {problem ? <div className="mt-5"><Alert tone="error">{problem}</Alert></div> : null}
        {error ? <div className="mt-5"><LoadError message={error} /></div> : null}

        {!error && !rows && loading ? <Loading /> : null}

        {!error && rows && rows.users.length === 0 ? (
          <p className="mt-5 rounded-xl bg-stone-50 p-6 text-sm text-ink-500">No accounts match these filters.</p>
        ) : null}

        {!error && rows && rows.users.length > 0 ? (
          <>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[900px] border-separate border-spacing-0 text-left text-sm">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wide text-ink-500">
                    <th className="border-b border-stone-200 pb-3 pr-4 font-semibold">User</th>
                    <th className="border-b border-stone-200 pb-3 pr-4 font-semibold">Role</th>
                    <th className="border-b border-stone-200 pb-3 pr-4 font-semibold">Verification</th>
                    <th className="border-b border-stone-200 pb-3 pr-4 font-semibold">Account</th>
                    <th className="border-b border-stone-200 pb-3 pr-4 font-semibold">Activity</th>
                    <th className="border-b border-stone-200 pb-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className={loading ? 'opacity-60 transition' : 'transition'}>
                  {rows.users.map((user) => {
                    const kycStatus = user.farmerProfile?.status ?? 'none';
                    return (
                      <tr key={user.id} className="align-top">
                        <td className="border-b border-stone-100 py-4 pr-4">
                          <p className="font-semibold text-ink-900">{user.fullName}</p>
                          <p className="mt-0.5 text-xs text-ink-500">{user.email}</p>
                          <p className="text-xs text-ink-500">{user.phoneNumber}</p>
                        </td>
                        <td className="border-b border-stone-100 py-4 pr-4">
                          <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold capitalize text-ink-700">{user.role}</span>
                        </td>
                        <td className="border-b border-stone-100 py-4 pr-4">
                          <div className="flex flex-wrap gap-1.5">
                            <AdminBadge tone={user.isEmailVerified ? 'success' : 'warning'}>
                              {user.isEmailVerified ? 'Email confirmed' : 'Email pending'}
                            </AdminBadge>
                            {user.role === 'farmer' ? (
                              <AdminBadge
                                tone={kycStatus === 'approved' ? 'success' : kycStatus === 'submitted' ? 'warning' : kycStatus === 'rejected' ? 'danger' : 'muted'}
                              >
                                KYC: {KYC_STATUS_LABELS[kycStatus]}
                              </AdminBadge>
                            ) : null}
                          </div>
                        </td>
                        <td className="border-b border-stone-100 py-4 pr-4">
                          <AdminBadge tone={user.deletedAt ? 'danger' : user.isActive ? 'success' : 'muted'}>
                            {user.deletedAt ? 'Deleted' : user.isActive ? 'Active' : 'Inactive'}
                          </AdminBadge>
                        </td>
                        <td className="border-b border-stone-100 py-4 pr-4 text-xs text-ink-500">
                          <p>Joined {formatDate(user.createdAt)}</p>
                          <p className="mt-0.5">Last login {user.lastLogin ? formatDateTime(user.lastLogin) : 'Never'}</p>
                        </td>
                        <td className="border-b border-stone-100 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <Button size="sm" variant="secondary" onClick={() => onMessageUser(user)}>
                              Message
                            </Button>
                            {(user.role === 'buyer' || user.role === 'farmer') && !user.deletedAt ? (
                              <Button
                                size="sm"
                                variant="danger"
                                isLoading={busyId === user.id}
                                onClick={() => handleDelete(user)}
                              >
                                Delete
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
              <p className="text-xs text-ink-500">
                Showing {showingFrom}â€“{showingTo} of {formatNumber(rows.total)}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={rows.page <= 1 || loading}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  <FaChevronLeft aria-hidden="true" className="size-3" /> Previous
                </Button>
                <span className="text-xs font-medium text-ink-700">
                  Page {rows.page} of {rows.pages}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={rows.page >= rows.pages || loading}
                  onClick={() => setPage((current) => Math.min(rows.pages, current + 1))}
                >
                  Next <FaChevronRight aria-hidden="true" className="size-3" />
                </Button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ComplaintsTab() {
  const [status, setStatus] = useState('open');
  const [rows, setRows] = useState<ComplaintWithContact[] | null>(null);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState('');
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setRows(null);
    setError('');
    adminService
      .complaints(status)
      .then(setRows)
      .catch((err: unknown) => setError(err instanceof ApiRequestError ? err.message : 'No complaints to show.'));
  }, [status]);

  useEffect(load, [load]);

  async function review(id: string, next: 'under_review' | 'resolved' | 'closed') {
    const response = (responses[id] ?? '').trim();
    if (response.length < 5) {
      setProblem('Write a short reply first.');
      return;
    }
    setBusyId(id);
    setProblem('');
    try {
      await adminService.reviewComplaint(id, next, response);
      setRows((current) => (current ?? []).filter((row) => row.id !== id));
    } catch (err) {
      setProblem(err instanceof ApiRequestError ? err.message : 'That reply was not saved.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {problem ? <Alert tone="error">{problem}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="block">
          <span className="sr-only">Filter complaints</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-500/12"
          >
            <option value="open">Open</option>
            <option value="under_review">Being reviewed</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <Button variant="secondary" size="sm" onClick={load}>
          Refresh
        </Button>
      </div>

      {error ? <LoadError message={error} /> : !rows ? <Loading /> : rows.length === 0 ? (
        <p className="rounded-card bg-white p-6 text-sm text-ink-500 ring-1 ring-stone-200">
          Nothing waiting in this pile.
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="rounded-card bg-white p-5 ring-1 ring-stone-200 shadow-card">
              <p className="text-sm font-semibold text-ink-900">{CATEGORY_LABELS[row.category]}</p>
              <p className="mt-0.5 text-xs text-ink-500">
                {row.reporterName ?? 'Anonymous'} Â· {row.reporterEmail}
                {row.reporterPhone ? ` Â· ${row.reporterPhone}` : ''} Â· {formatDateTime(row.createdAt)}
              </p>
              {row.orderReference ? <p className="mt-1 text-xs text-ink-500">Order {row.orderReference}</p> : null}
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-700">{row.message}</p>

              <div className="mt-4 space-y-3">
                <Textarea
                  label="Reply"
                  rows={2}
                  value={responses[row.id] ?? ''}
                  onChange={(event) => setResponses((current) => ({ ...current, [row.id]: event.target.value }))}
                  hint="The sender gets this by email."
                />
                <div className="flex flex-wrap gap-2">
                  {(['under_review', 'resolved', 'closed'] as const).map((next) => (
                    <Button
                      key={next}
                      size="sm"
                      variant={next === 'under_review' ? 'secondary' : 'ghost'}
                      isLoading={busyId === row.id}
                      onClick={() => review(row.id, next)}
                    >
                      Mark {COMPLAINT_STATUS_LABELS[next]}
                    </Button>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SettingsTab() {
  const [settings, setSettings] = useState<PlatformInfo | null>(null);
  const [error, setError] = useState('');
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminService
      .settings()
      .then((data) => !cancelled && setSettings(data))
      .catch((err: unknown) => !cancelled && setError(err instanceof ApiRequestError ? err.message : 'No settings to show.'));
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setIsBusy(true);
    setProblem('');
    setSaved(false);
    try {
      setSettings(await adminService.saveSettings(settings));
      setSaved(true);
    } catch (err) {
      setProblem(err instanceof ApiRequestError ? err.message : 'That change was not saved.');
    } finally {
      setIsBusy(false);
    }
  }

  if (error) return <LoadError message={error} />;
  if (!settings) return <Loading />;

  return (
    <form onSubmit={handleSave} className="max-w-2xl space-y-5 rounded-card bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink-900">Platform settings</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
          These apply to every order created after you save. Orders already on the ledger keep the rate written on them.
        </p>
      </div>

      {problem ? <Alert tone="error">{problem}</Alert> : null}
      {saved ? <Alert tone="success">Settings saved.</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Commission in basis points"
          value={String(settings.commissionBps)}
          onChange={(event) => setSettings({ ...settings, commissionBps: Number(event.target.value.replace(/\D/g, '')) || 0 })}
          inputMode="numeric"
          hint={`${(settings.commissionBps / 100).toFixed(2)} percent taken from each completed order.`}
        />
        <Input
          label="Dispute window in days"
          value={String(settings.disputeWindowDays)}
          onChange={(event) => setSettings({ ...settings, disputeWindowDays: Number(event.target.value.replace(/\D/g, '')) || 0 })}
          inputMode="numeric"
          hint="How long a buyer has after handover to open a case."
        />
        <Input
          label="Recruiting agent share (bps of platform commission)"
          value={String(settings.recruitingAgentCommissionShareBps ?? 5000)}
          onChange={(event) => setSettings({ ...settings, recruitingAgentCommissionShareBps: Number(event.target.value.replace(/\D/g, '')) || 0 })}
          inputMode="numeric"
          hint={`${((settings.recruitingAgentCommissionShareBps ?? 5000) / 100).toFixed(2)}% of platform commission on the first completed sale from a recruited supplier.`}
        />
        <Input
          label="Assigned agent share (bps of platform commission)"
          value={String(settings.assignedAgentCommissionShareBps ?? 3000)}
          onChange={(event) => setSettings({ ...settings, assignedAgentCommissionShareBps: Number(event.target.value.replace(/\D/g, '')) || 0 })}
          inputMode="numeric"
          hint={`${((settings.assignedAgentCommissionShareBps ?? 3000) / 100).toFixed(2)}% of platform commission on subsequent completed sales.`}
        />
        <Input
          label="Support email"
          value={settings.supportEmail}
          onChange={(event) => setSettings({ ...settings, supportEmail: event.target.value })}
        />
        <Input
          label="Support phone"
          value={settings.supportPhone}
          onChange={(event) => setSettings({ ...settings, supportPhone: event.target.value })}
        />
      </div>

      <Textarea
        label="Notice shown to buyers at checkout (optional)"
        rows={2}
        value={settings.maintenanceNote ?? ''}
        onChange={(event) => setSettings({ ...settings, maintenanceNote: event.target.value })}
      />

      <label className="flex items-center gap-3 rounded-xl bg-stone-50 px-4 py-3.5 ring-1 ring-inset ring-stone-200">
        <input
          type="checkbox"
          checked={settings.paymentsOpen}
          onChange={(event) => setSettings({ ...settings, paymentsOpen: event.target.checked })}
          className="size-4 rounded border-stone-300 text-brand-600 focus:ring-brand-500"
        />
        <span className="text-sm text-ink-700">
          Payments are open
          <span className="block text-xs text-ink-500">
            Switch this off to stop new checkouts while you fix something, without taking listings down.
          </span>
        </span>
      </label>

      <Button type="submit" isLoading={isBusy}>
        Save settings
      </Button>
    </form>
  );
}

function MessagesTab({
  initialUser,
  onInitialUserHandled,
}: {
  initialUser: User | null;
  onInitialUserHandled: () => void;
}) {
  const [target, setTarget] = useState<'all' | 'role' | 'user'>('all');
  const [role, setRole] = useState<'buyer' | 'farmer'>('buyer');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [userResults, setUserResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);

  const [channel, setChannel] = useState<BroadcastChannel>('in_app');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [tone, setTone] = useState<'info' | 'warning' | 'success'>('info');
  const [link, setLink] = useState('');

  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!initialUser) return;
    setTarget('user');
    setSelectedUser(initialUser);
    setUserSearch('');
    setFeedback(null);
    onInitialUserHandled();
  }, [initialUser, onInitialUserHandled]);

  useEffect(() => {
    if (target !== 'user') return;
    const q = userSearch.trim();
    if (q.length < 2) {
      setUserResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    adminService
      .users({ q, limit: 10 })
      .then((data) => {
        if (!cancelled) setUserResults(data.users);
      })
      .catch(() => {
        if (!cancelled) setUserResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userSearch, target]);

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);

    if (target === 'user' && !selectedUser) {
      setFeedback({ type: 'error', text: 'Choose the user you want to message.' });
      return;
    }

    setIsSending(true);
    try {
      const result = await notificationService.adminSend({
        target,
        userId: target === 'user' ? selectedUser?.id : undefined,
        role: target === 'role' ? role : undefined,
        channel,
        title: title.trim(),
        message: message.trim(),
        tone,
        link: link.trim() || undefined,
      });
      setFeedback({ type: 'success', text: result.message });
      setTitle('');
      setMessage('');
      setLink('');
      setSelectedUser(null);
      setUserSearch('');
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof ApiRequestError ? err.message : 'The message was not sent.' });
    } finally {
      setIsSending(false);
    }
  }

  const audiences = [
    { id: 'all' as const, label: 'Everyone', hint: 'All active accounts', Icon: FaUsers },
    { id: 'role' as const, label: 'A user group', hint: 'Buyers or farmers', Icon: FaUserCheck },
    { id: 'user' as const, label: 'One user', hint: 'Search and select', Icon: FaEnvelope },
  ];
  const channels = [
    { id: 'in_app' as const, label: 'Notification', hint: 'Appears in the bell inbox', Icon: FaBell },
    { id: 'email' as const, label: 'Bulk email', hint: 'Sent to registered emails', Icon: FaEnvelopesBulk },
    { id: 'both' as const, label: 'Both', hint: 'Notification and email', Icon: FaPaperPlane },
  ];
  const sendLabel = channel === 'in_app' ? 'Send notification' : channel === 'email' ? 'Send bulk email' : 'Send notification & email';

  return (
    <div className="space-y-5">
      <SectionHeading
        eyebrow="Communication"
        title="Messages & bulk email"
        aside={<span className="rounded-full bg-white px-3 py-1 text-[11px] font-medium text-ink-500 ring-1 ring-inset ring-stone-200">Choose one channel or both</span>}
      />

      <form onSubmit={handleSend} className="space-y-5">
        {feedback ? <Alert tone={feedback.type === 'success' ? 'success' : 'error'}>{feedback.text}</Alert> : null}

        <section className="rounded-2xl bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
          <div className="flex items-center gap-2">
            <FaUsers className="size-4 text-brand-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink-900">1. Who should receive it?</h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {audiences.map((option) => {
              const Icon = option.Icon;
              const active = target === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setTarget(option.id);
                    setSelectedUser(null);
                  }}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                    active ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-500/15' : 'border-stone-200 hover:border-brand-300 hover:bg-brand-50/40'
                  }`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${active ? 'bg-brand-600 text-white' : 'bg-stone-100 text-ink-600'}`}>
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink-900">{option.label}</span>
                    <span className="block truncate text-xs text-ink-500">{option.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {target === 'role' ? (
            <div className="mt-5 max-w-sm">
              <label htmlFor="admin-audience-role" className="mb-1.5 block text-sm font-medium text-ink-700">
                User group
              </label>
              <select
                id="admin-audience-role"
                value={role}
                onChange={(event) => setRole(event.target.value as 'buyer' | 'farmer')}
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/12"
              >
                <option value="buyer">All buyers</option>
                <option value="farmer">All farmers</option>
              </select>
            </div>
          ) : null}

          {target === 'user' ? (
            <div className="mt-5 max-w-2xl space-y-3">
              <Input
                label="Search user"
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Full name, email or phone number"
                hint="Type at least two characters to find an account."
              />
              {searching ? <p className="text-xs text-ink-500">Searching accountsâ€¦</p> : null}
              {selectedUser ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 p-4 ring-1 ring-brand-200">
                  <div>
                    <p className="text-sm font-semibold text-brand-900">{selectedUser.fullName}</p>
                    <p className="text-xs text-brand-700">
                      {selectedUser.email} Â· {selectedUser.phoneNumber} Â· {selectedUser.role}
                    </p>
                  </div>
                  <Button type="button" size="sm" variant="secondary" onClick={() => setSelectedUser(null)}>
                    Change user
                  </Button>
                </div>
              ) : userResults.length > 0 ? (
                <ul className="max-h-52 overflow-y-auto divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white shadow-sm">
                  {userResults.map((user) => (
                    <li key={user.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUser(user);
                          setUserResults([]);
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-stone-50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-ink-900">{user.fullName}</span>
                          <span className="block truncate text-xs text-ink-500">{user.email}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold uppercase text-ink-600">
                          {user.role}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : userSearch.trim().length >= 2 && !searching ? (
                <p className="text-xs text-ink-500">No account matches that search.</p>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
          <div className="flex items-center gap-2">
            <FaEnvelopesBulk className="size-4 text-brand-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink-900">2. How should it be delivered?</h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {channels.map((option) => {
              const Icon = option.Icon;
              const active = channel === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setChannel(option.id)}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                    active ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-500/15' : 'border-stone-200 hover:border-brand-300 hover:bg-brand-50/40'
                  }`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${active ? 'bg-brand-600 text-white' : 'bg-stone-100 text-ink-600'}`}>
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink-900">{option.label}</span>
                    <span className="block truncate text-xs text-ink-500">{option.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-4 rounded-xl bg-stone-50 px-4 py-3 text-xs leading-relaxed text-ink-500">
            {channel === 'in_app'
              ? 'Only the notification inbox is used. No email is sent.'
              : channel === 'email'
                ? 'Only email is sent. Nothing is added to the notification inbox.'
                : 'Recipients get both an inbox notification and an email.'}
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 ring-1 ring-stone-200 shadow-card sm:p-7">
          <div className="flex items-center gap-2">
            <FaPaperPlane className="size-4 text-brand-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink-900">3. Write the message</h2>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-5">
            <div className="space-y-4 lg:col-span-3">
              <Input
                label="Title / subject"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Holiday delivery notice"
                required
                minLength={5}
                maxLength={150}
              />
              <Textarea
                label="Message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={6}
                placeholder="Write the information you want recipients to see."
                required
                minLength={5}
                maxLength={2000}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="admin-tone" className="mb-1.5 block text-sm font-medium text-ink-700">
                    Notice tone
                  </label>
                  <select
                    id="admin-tone"
                    value={tone}
                    onChange={(event) => setTone(event.target.value as 'info' | 'warning' | 'success')}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/12"
                  >
                    <option value="info">Information</option>
                    <option value="warning">Important / warning</option>
                    <option value="success">Good news</option>
                  </select>
                </div>
                <Input
                  label="Action link (optional)"
                  value={link}
                  onChange={(event) => setLink(event.target.value)}
                  placeholder="/marketplace or https://â€¦"
                  hint="Users can open this from the alert or email."
                  maxLength={300}
                />
              </div>
            </div>

            <aside className="lg:col-span-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Preview</p>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                <div className="flex gap-3 rounded-xl bg-white p-4 ring-1 ring-stone-200">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700" aria-hidden="true">
                    {channel === 'email' ? <FaEnvelope className="size-4" /> : <FaBell className="size-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900">{title || 'Your message title'}</p>
                    <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-ink-500">
                      {message || 'Your message will appear here before you send it.'}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
                  {target === 'all'
                    ? 'Audience: everyone on the platform.'
                    : target === 'role'
                      ? `Audience: all ${role}s.`
                      : selectedUser
                        ? `Audience: ${selectedUser.fullName}.`
                        : 'Audience: select a user to continue.'}
                </p>
              </div>
            </aside>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-stone-100 pt-5">
            <p className="mr-auto text-xs text-ink-500">Double-check the audience and channel before sending.</p>
            <Button type="submit" size="lg" isLoading={isSending} disabled={!title.trim() || !message.trim() || (target === 'user' && !selectedUser)}>
              {sendLabel}
            </Button>
          </div>
        </section>
      </form>
    </div>
  );
}

function AgentsTab() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setItems(await adminService.listAgents()); setError(''); }
    catch (err) { setError(err instanceof ApiRequestError ? err.message : 'Could not load agents.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function review(userId: string, status: string) {
    const note = window.prompt(`Optional note for ${status}:`) ?? '';
    setBusy(userId);
    try { await adminService.reviewAgent(userId, status, note); await load(); }
    catch (err) { window.alert(err instanceof ApiRequestError ? err.message : 'Action failed.'); }
    finally { setBusy(null); }
  }

  if (error) return <LoadError message={error} />;
  if (!items.length && !error) return <div className="space-y-4"><h2 className="font-display text-lg font-semibold text-ink-900">Agents</h2><p className="text-sm text-ink-500">No agent accounts found.</p></div>;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink-900">Field agents</h2>
        <p className="mt-1 text-sm text-ink-500">Approve agents before they can register suppliers or manage stock. Agents cannot self-approve.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-card">
        <table className="min-w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-ink-500">
            <tr><th className="px-4 py-3">Agent</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Suppliers</th><th className="px-4 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {items.map((a) => (
              <tr key={a.user?.id ?? a.id}>
                <td className="px-4 py-3"><p className="font-medium text-ink-900">{a.user?.fullName ?? '—'}</p><p className="text-xs text-ink-500">{a.user?.email}</p></td>
                <td className="px-4 py-3 text-ink-700">{a.user?.phoneNumber ?? '—'}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold capitalize text-ink-700">{a.profile?.approvalStatus ?? 'pending'}</span></td>
                <td className="px-4 py-3 text-ink-700">{a.supplierCount ?? 0}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => void review(a.user?.id, 'approved')} disabled={busy === a.user?.id || a.profile?.approvalStatus === 'approved'}>Approve</Button>
                    <Button size="sm" variant="secondary" onClick={() => void review(a.user?.id, 'suspended')} disabled={busy === a.user?.id || a.profile?.approvalStatus === 'suspended'}>Suspend</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SuppliersTab() {
  const [items, setItems] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const [suppliers, agentList] = await Promise.all([adminService.listSuppliers(), adminService.listAgents().catch(() => [])]);
      setItems(suppliers); setAgents(agentList); setError('');
    } catch (err) { setError(err instanceof ApiRequestError ? err.message : 'Could not load suppliers.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function openSupplier(id: string) {
    setBusy('open');
    try { setSelected(await adminService.getSupplier(id)); }
    catch (err) { window.alert(err instanceof ApiRequestError ? err.message : 'Could not load supplier.'); }
    finally { setBusy(''); }
  }

  async function reviewSupplier(status: string) {
    if (!selected?.supplier?.id) return;
    const note = window.prompt(`Optional note for ${status}:`) ?? '';
    setBusy('review');
    try { await adminService.reviewSupplier(selected.supplier.id, status, note); await openSupplier(selected.supplier.id); await load(); }
    catch (err) { window.alert(err instanceof ApiRequestError ? err.message : 'Review failed.'); }
    finally { setBusy(''); }
  }

  async function assignSupplier() {
    if (!selected?.supplier?.id) return;
    const agentId = window.prompt('Enter agent user ID to assign (see Agents tab):');
    if (!agentId) return;
    const reason = window.prompt('Reason (optional):') ?? '';
    setBusy('assign');
    try { await adminService.assignSupplier(selected.supplier.id, agentId.trim(), reason); await openSupplier(selected.supplier.id); await load(); }
    catch (err) { window.alert(err instanceof ApiRequestError ? err.message : 'Assignment failed.'); }
    finally { setBusy(''); }
  }

  async function reviewDoc(docId: string, status: string) {
    const note = window.prompt(`Optional note for ${status}:`) ?? '';
    setBusy(docId);
    try { await adminService.reviewSupplierDocument(docId, status, note); if (selected?.supplier?.id) await openSupplier(selected.supplier.id); }
    catch (err) { window.alert(err instanceof ApiRequestError ? err.message : 'Document review failed.'); }
    finally { setBusy(''); }
  }

  async function reviewBank(bankId: string, status: string) {
    const note = window.prompt(`Optional note for ${status}:`) ?? '';
    setBusy(bankId);
    try { await adminService.reviewSupplierBank(bankId, status, note); if (selected?.supplier?.id) await openSupplier(selected.supplier.id); }
    catch (err) { window.alert(err instanceof ApiRequestError ? err.message : 'Bank review failed.'); }
    finally { setBusy(''); }
  }

  async function downloadDoc(docId: string) {
    try {
      const res = await api.get(`/admin/supplier-documents/${docId}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data as Blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      window.alert('Could not download document. Make sure you are logged in as admin.');
    }
  }

  if (error) return <LoadError message={error} />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink-900">Suppliers</h2>
        <p className="mt-1 text-sm text-ink-500">Review supplier registrations, signed forms, bank verification, and assignment. Signed forms are private.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-card">
          <table className="min-w-full text-sm">
            <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-ink-500">
              <tr><th className="px-4 py-3">Business</th><th className="px-4 py-3">Location</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"></th></tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {items.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3"><p className="font-medium text-ink-900">{s.businessName}</p><p className="text-xs text-ink-500">{s.ownerName} • {s.phoneNumber}</p></td>
                  <td className="px-4 py-3 text-ink-700">{s.town}, {s.state}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold capitalize">{s.verificationStatus}</span></td>
                  <td className="px-4 py-3"><Button size="sm" variant="secondary" onClick={() => void openSupplier(s.id)}>Open</Button></td>
                </tr>
              ))}
              {!items.length ? <tr><td className="px-4 py-6 text-sm text-ink-500" colSpan={4}>No suppliers found.</td></tr> : null}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          {!selected ? <p className="text-sm text-ink-500">Select a supplier to review details.</p> : (
            <div className="space-y-4">
              <div>
                <p className="text-lg font-semibold text-ink-900">{selected.supplier?.businessName}</p>
                <p className="text-sm text-ink-600">{selected.supplier?.ownerName} • {selected.supplier?.phoneNumber}</p>
                <p className="text-sm text-ink-600">{selected.supplier?.address}, {selected.supplier?.town}, {selected.supplier?.state}</p>
                <p className="text-xs text-ink-500 mt-1">Status: {selected.supplier?.verificationStatus} • Active: {String(selected.supplier?.isActive)}</p>
                <p className="text-xs text-ink-500">Assigned agent: {String(selected.supplier?.currentAssignedAgentId ?? '—')} • Recruiting agent: {String(selected.supplier?.originalRecruitingAgentId ?? '—')}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void reviewSupplier('approved')} disabled={busy==='review'}>Approve</Button>
                <Button size="sm" variant="secondary" onClick={() => void reviewSupplier('rejected')} disabled={busy==='review'}>Reject</Button>
                <Button size="sm" variant="secondary" onClick={() => void reviewSupplier('needs_correction')} disabled={busy==='review'}>Needs correction</Button>
                <Button size="sm" variant="secondary" onClick={() => void assignSupplier()} disabled={busy==='assign'}>Assign/Reassign</Button>
              </div>

              <div>
                <p className="font-medium text-ink-900">Documents</p>
                <div className="mt-2 space-y-2">
                  {(selected.documents ?? []).map((d: any) => (
                    <div key={d.id} className="rounded-xl border border-stone-200 p-3 text-sm">
                      <p className="font-medium">{d.type} <span className="text-xs text-ink-500">({d.verificationStatus})</span></p>
                      <p className="text-xs text-ink-500">{d.originalName}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" variant="secondary" onClick={() => void downloadDoc(d.id)}>Download/View</Button>
                        <Button size="sm" onClick={() => void reviewDoc(d.id, 'approved')} disabled={busy===d.id}>Approve</Button>
                        <Button size="sm" variant="secondary" onClick={() => void reviewDoc(d.id, 'rejected')} disabled={busy===d.id}>Reject</Button>
                      </div>
                    </div>
                  ))}
                  {!selected.documents?.length ? <p className="text-sm text-ink-500">No documents uploaded.</p> : null}
                </div>
              </div>

              <div>
                <p className="font-medium text-ink-900">Bank accounts</p>
                <div className="mt-2 space-y-2">
                  {(selected.bankAccounts ?? []).map((b: any) => (
                    <div key={b.id} className="rounded-xl border border-stone-200 p-3 text-sm">
                      <p className="font-medium">{b.bankName} • {b.accountName}</p>
                      <p className="text-xs text-ink-500">{b.accountNumberMasked ?? '****'} • {b.verificationStatus}{b.isActive ? ' • active' : ''}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => void reviewBank(b.id, 'verified')} disabled={busy===b.id}>Verify</Button>
                        <Button size="sm" variant="secondary" onClick={() => void reviewBank(b.id, 'rejected')} disabled={busy===b.id}>Reject</Button>
                      </div>
                    </div>
                  ))}
                  {!selected.bankAccounts?.length ? <p className="text-sm text-ink-500">No bank account submitted.</p> : null}
                </div>
              </div>

              <div>
                <p className="font-medium text-ink-900">Assignment history</p>
                <div className="mt-2 space-y-1 text-xs text-ink-600">
                  {(selected.assignments ?? []).map((h: any) => (
                    <div key={h.id} className="rounded-lg bg-stone-50 px-3 py-2">
                      {h.previousAgentId ? String(h.previousAgentId) : 'none'} → {String(h.newAgentId)} • {new Date(h.createdAt).toLocaleString()} {h.reason ? `• ${h.reason}` : ''}
                    </div>
                  ))}
                  {!selected.assignments?.length ? <p className="text-sm text-ink-500">No assignment history.</p> : null}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <p className="text-xs text-ink-500">Agent IDs for assignment: {agents.map((a: any) => `${a.user?.fullName} (${a.user?.id})`).join(' • ') || 'No agents loaded'}</p>
    </div>
  );
}

function CommissionsTab() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setItems(await adminService.listCommissions()); setError(''); }
    catch (err) { setError(err instanceof ApiRequestError ? err.message : 'Could not load commissions.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function updateStatus(id: string, status: string) {
    const note = window.prompt(`Optional note for ${status}:`) ?? '';
    setBusy(id);
    try { await adminService.updateCommissionStatus(id, status, note); await load(); }
    catch (err) { window.alert(err instanceof ApiRequestError ? err.message : 'Could not update commission.'); }
    finally { setBusy(''); }
  }

  if (error) return <LoadError message={error} />;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink-900">Agent commissions</h2>
        <p className="mt-1 text-sm text-ink-500">Commissions are calculated from platform fee only (never product price). Payable only after successful completion.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-card">
        <table className="min-w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-ink-500">
            <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Order</th><th className="px-4 py-3">Recruiting share</th><th className="px-4 py-3">Assigned share</th><th className="px-4 py-3">Platform fee</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {items.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 text-ink-700">{c.createdAt ? new Date(c.createdAt).toLocaleString() : '—'}</td>
                <td className="px-4 py-3 text-ink-700">{String(c.orderId ?? '—').slice(-8)}</td>
                <td className="px-4 py-3 text-ink-700">{formatNaira(c.recruitingShareKobo ?? 0)}{c.originalRecruitingAgentId ? <div className="text-xs text-ink-500">{String(c.originalRecruitingAgentId).slice(-6)}</div> : null}</td>
                <td className="px-4 py-3 text-ink-700">{formatNaira(c.assignedShareKobo ?? 0)}{c.currentAssignedAgentId ? <div className="text-xs text-ink-500">{String(c.currentAssignedAgentId).slice(-6)}</div> : null}</td>
                <td className="px-4 py-3 font-medium text-ink-900">{formatNaira(c.platformFeeKobo ?? 0)}</td>
                <td className="px-4 py-3"><span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold capitalize">{c.status}</span><div className="text-xs text-ink-500 mt-1">{c.note ?? ''}</div></td>
                <td className="px-4 py-3">
                  {c.status !== 'reversed' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => void updateStatus(c.id, 'paid')} disabled={busy === c.id || c.status === 'paid'}>Mark paid</Button>
                      <Button size="sm" variant="secondary" onClick={() => void updateStatus(c.id, 'payable')} disabled={busy === c.id || c.status === 'payable'}>Mark payable</Button>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
            {!items.length ? <tr><td className="px-4 py-6 text-sm text-ink-500" colSpan={7}>No commission records yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AuditLogsTab() {
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { adminService.listAuditLogs().then(setItems).catch((err) => setError(err instanceof ApiRequestError ? err.message : 'Could not load audit logs.')); }, []);
  if (error) return <LoadError message={error} />;
  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink-900">Audit logs</h2>
        <p className="mt-1 text-sm text-ink-500">Sensitive admin/agent actions are recorded here.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-card">
        <table className="min-w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-ink-500">
            <tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Summary</th></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {items.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 text-ink-700 whitespace-nowrap">{l.createdAt ? new Date(l.createdAt).toLocaleString() : 'â€”'}</td>
                <td className="px-4 py-3 text-ink-700">{String(l.actorRole ?? 'system')}{l.actorUserId ? ` (${String(l.actorUserId).slice(-6)})` : ''}</td>
                <td className="px-4 py-3 text-ink-700">{l.action}</td>
                <td className="px-4 py-3 text-ink-700">{l.entityType}{l.entityId ? ` #${String(l.entityId).slice(-6)}` : ''}</td>
                <td className="px-4 py-3 text-ink-700">{l.summary ?? 'â€”'}</td>
              </tr>
            ))}
            {!items.length ? <tr><td className="px-4 py-6 text-sm text-ink-500" colSpan={5}>No audit logs yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

