import { Link } from 'react-router-dom';
import { Alert } from '../../components/common/Alert';
import { Button } from '../../components/common/Button';

const STEPS = [
  {
    title: 'Supplier is onboarded by a field agent',
    body: 'A HalalLivestock-approved field agent registers the supplier physically, captures business details, and uploads a signed registration/authorisation form. Admin reviews and approves the supplier before products go live.',
  },
  {
    title: 'Products are listed with clear unit prices',
    body: 'The assigned agent manages product listings and stock updates for the supplier. Buyers see business name, location, price per unit, quantity/availability, and last confirmation time.',
  },
  {
    title: 'Buyer orders or requests availability confirmation',
    body: 'For fresh confirmed stock, buyers can place an order directly. If stock is stale or uncertain, buyers can request availability confirmation before relying on it.',
  },
  {
    title: 'Pay through HalalLivestock checkout',
    body: 'Buyers pay the product amount plus the HalalLivestock platform fee through checkout. Delivery/pickup is arranged separately. Any delivery pass-through collected is itemized and is not supplier settlement or agent commission.',
  },
  {
    title: 'Confirm receipt and settle transparently',
    body: 'After delivery/pickup, the buyer confirms receipt. Supplier payout and agent commission are processed only after successful completion, with admin oversight and audit records.',
  },
];

const RULES = [
  'Suppliers do not need a self-serve platform account; approved field agents onboard and manage supplier records.',
  'Signed physical registration forms are required before supplier activation.',
  'Bank/payout details are private, supplier-confirmed, and verified before payout use.',
  'Agent commissions are calculated from HalalLivestock platform fees only (never product price).',
  'No fake listings, no guessed prices, and stale stock is not presented as guaranteed.',
];

export function HowItWorksPage() {
  return (
    <div className="page-shell py-16 sm:py-20">
      <p className="eyebrow">How the marketplace works</p>
      <h1 className="mt-2 max-w-3xl text-balance text-4xl font-bold text-ink-900">
        Agent-assisted sourcing, built for trust
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-500">
        HalalLivestock connects buyers to verified local suppliers through approved field agents. Starting from Ibadan, with livestock now and frozen poultry/fish rolling out as stock is confirmed.
      </p>

      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((step, index) => (
          <div key={step.title} className="rounded-card bg-white p-7 ring-1 ring-stone-200 shadow-card flex flex-col justify-between">
            <div>
              <span className="grid size-10 place-items-center rounded-full bg-brand-600 font-display text-lg font-semibold text-white">
                {index + 1}
              </span>
              <h2 className="mt-5 text-lg font-semibold text-ink-900">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-500">{step.body}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="mt-14 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-bold text-ink-900">Marketplace standards</h2>
          <ul className="mt-5 space-y-3 text-sm leading-relaxed text-ink-700">
            {RULES.map((rule) => (
              <li key={rule} className="flex gap-3">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-gold-500" />
                {rule}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-5">
          <h2 className="text-2xl font-bold text-ink-900">Payments and protection</h2>
          <Alert tone="info" title="Clear fees and controlled payouts">
            Buyers pay product amount plus the HalalLivestock platform fee at checkout. Delivery is arranged separately. Supplier settlements and agent commissions are handled after successful confirmation, with admin review and audit logs.
          </Alert>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/register">
              <Button size="lg">Create account</Button>
            </Link>
            <Link to="/marketplace">
              <Button size="lg" variant="secondary">Browse marketplace</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
