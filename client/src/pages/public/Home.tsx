import { Link } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { dashboardPath } from '../../components/layout/Navbar';

const HERO_CHIPS = ['Agent-verified suppliers', 'Clear price per unit', 'Pay only on platform'];

const CATEGORIES = [
  {
    name: 'Live Livestock',
    image: '/images/sheep.jpg',
    alt: 'Sheep at a local farm',
    body: 'Cattle, goats, sheep and poultry from verified local suppliers. Available now.',
    note: 'Available now',
  },
  {
    name: 'Frozen Poultry',
    image: 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?auto=format&fit=crop&w=900&q=80',
    alt: 'Fresh poultry prepared for cold-chain handling',
    body: 'Whole chicken, parts and cartons listed by confirmed suppliers with clear unit pricing.',
    note: 'Phased rollout',
  },
  {
    name: 'Frozen Fish',
    image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=80',
    alt: 'Fresh fish on ice at a market',
    body: 'Frozen fish sourced through onboarded suppliers. Stock is shown only when confirmed.',
    note: 'Phased rollout',
  },
];

const STEPS = [
  {
    title: 'Supplier is onboarded by a field agent',
    body: 'An approved HalalLivestock field agent registers the supplier, captures a signed registration form, and submits details for admin review before listings go live.',
  },
  {
    title: 'Buyer checks real stock and price',
    body: 'Browse by category, location and supplier. See price per unit, availability, and last confirmation time. Request confirmation when stock is stale.',
  },
  {
    title: 'Pay safely, confirm receipt',
    body: 'Pay product amount plus the HalalLivestock platform fee through checkout. Delivery/pickup is arranged separately. Confirm receipt before payout is released.',
  },
];

const SUPPLIER_POINTS = [
  'No supplier self-serve account needed — a HalalLivestock field agent registers and manages your listings.',
  'Your business profile, products, and bank details are handled separately for accuracy and safety.',
  'Stock is updated by the assigned agent so buyers see clear availability and price per unit.',
];

const AGENT_POINTS = [
  'Register local suppliers, collect signed registration forms, and keep product/stock information fresh.',
  'Earn commission from HalalLivestock platform fees on completed sales (not from product price).',
  'Work within assigned supplier scope with transparent admin oversight.',
];

const BUYER_POINTS = [
  'Buy from verified local suppliers with visible location, unit price, and stock confirmation status.',
  'Compare similar products by price, location, and availability before ordering.',
  'Report issues with evidence if goods are missing, wrong, or not delivered as agreed.',
];

export function HomePage() {
  const { status, user } = useAuth();
  const accountLink = status === 'authenticated' && user ? dashboardPath(user.role) : '/register';

  return (
    <div>
      <section className="relative isolate overflow-hidden bg-brand-900">
        <img
          src="/images/hero.jpg"
          alt="Livestock and farm produce sourcing in Nigeria"
          className="absolute inset-0 size-full object-cover opacity-40"
          width="1600"
          height="1067"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-900 via-brand-900/85 to-brand-900/40" />

        <div className="page-shell relative py-24 sm:py-32">
          <p className="eyebrow text-gold-300">Community sourcing across Nigeria, starting locally</p>
          <h1 className="mt-4 max-w-4xl text-balance text-4xl font-bold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
            A trusted local market for livestock and essential food supplies
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-brand-100">
            HalalLivestock connects buyers to verified local suppliers through approved field agents. We start with livestock and roll in frozen poultry, fish, and selected food categories as supplier stock is confirmed.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link to={accountLink}>
              <Button size="lg" variant="gold">
                {status === 'authenticated' ? 'Go to my dashboard' : 'Create free account'}
              </Button>
            </Link>
            <Link to="/marketplace">
              <Button size="lg" variant="secondary">
                Browse the marketplace
              </Button>
            </Link>
            <Link to="/how-it-works">
              <Button size="lg" variant="ghost" className="text-white hover:bg-white/10">
                See how it works
              </Button>
            </Link>
          </div>

          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-brand-100">
            {HERO_CHIPS.map((chip) => (
              <li key={chip} className="flex items-center gap-2">
                <CheckIcon className="size-4 text-gold-300" />
                {chip}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="page-shell py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">What you can source</p>
            <h2 className="mt-2 text-3xl font-bold text-ink-900">Organised categories, real availability</h2>
          </div>
          <p className="max-w-md text-sm text-ink-500">
            We only show categories as available when confirmed by suppliers/agents. No fake listings, no guessed prices.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {CATEGORIES.map((category) => (
            <article
              key={category.name}
              className="group overflow-hidden rounded-card bg-white ring-1 ring-stone-200 shadow-card transition hover:shadow-lift"
            >
              <div className="aspect-[4/3] overflow-hidden bg-stone-100">
                <img
                  src={category.image}
                  alt={category.alt}
                  loading="lazy"
                  width="900"
                  height="675"
                  className="size-full object-cover transition duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-ink-900">{category.name}</h3>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${category.note === 'Available now' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{category.note}</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{category.body}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-stone-200 bg-stone-50 py-20">
        <div className="page-shell">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold text-ink-900">
            Agent-assisted sourcing, with buyer control at checkout
          </h2>

          <ol className="mt-12 grid gap-8 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="grid size-10 place-items-center rounded-full bg-brand-600 font-display text-lg font-semibold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold text-ink-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="page-shell grid items-center gap-12 py-20 lg:grid-cols-2">
        <div className="overflow-hidden rounded-card shadow-lift">
          <img
            src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=1200&q=80"
            alt="Fresh food products arranged at a local market"
            loading="lazy"
            width="1200"
            height="800"
            className="size-full object-cover"
          />
        </div>

        <div className="grid gap-10">
          <div>
            <p className="eyebrow">For suppliers</p>
            <h2 className="mt-2 text-2xl font-bold text-ink-900">Sell through a trusted local channel</h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink-700">
              {SUPPLIER_POINTS.map((point) => (
                <li key={point} className="flex gap-3">
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-500" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow">For buyers</p>
            <h2 className="mt-2 text-2xl font-bold text-ink-900">Know the supplier, price, and availability</h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink-700">
              {BUYER_POINTS.map((point) => (
                <li key={point} className="flex gap-3">
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-500" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-y border-stone-200 bg-white py-20">
        <div className="page-shell grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">For field agents</p>
            <h2 className="mt-2 text-3xl font-bold text-ink-900">Bring trusted suppliers into the market</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">
              Field agents are the bridge between local suppliers and buyers. They onboard suppliers physically, collect signed registration forms, and keep stock updates reliable.
            </p>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink-700">
              {AGENT_POINTS.map((point) => (
                <li key={point} className="flex gap-3">
                  <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-500" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Link to="/register"><Button variant="secondary">Register as agent</Button></Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-card shadow-lift">
            <img
              src="https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=1200&q=80"
              alt="Business partners shaking hands after an agreement"
              loading="lazy"
              width="1200"
              height="800"
              className="size-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="page-shell pb-20 pt-20">
        <div className="rounded-card bg-brand-900 px-6 py-12 text-center sm:px-12">
          <h2 className="mx-auto max-w-2xl text-balance text-3xl font-bold text-white">
            Transparent fees. Real suppliers. Confirmed stock.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-brand-100">
            Buyers see product price and HalalLivestock platform fee separately. Delivery is arranged separately. Agent commissions come from platform fees only.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/marketplace">
              <Button size="lg" variant="gold">Browse marketplace</Button>
            </Link>
            <Link to={accountLink}>
              <Button size="lg" variant="secondary">
                {status === 'authenticated' ? 'Open my dashboard' : 'Create account'}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4 10.5 8 14.5 16 6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
