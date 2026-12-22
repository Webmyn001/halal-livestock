import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FaMagnifyingGlass, FaXmark } from 'react-icons/fa6';
import { Alert } from '../../components/common/Alert';
import { Button, Spinner } from '../../components/common/Button';
import { ListingCard } from '../../components/marketplace/ListingCard';
import { ApiRequestError } from '../../services/apiClient';
import { listingService } from '../../services/listingService';
import { createAvailabilityRequest, listPublicProducts, type PublicSupplierProduct } from '../../services/supplierService';
import { useAuth } from '../../hooks/useAuth';
import {
  LISTING_SPECIES,
  LISTING_TYPES,
  type Listing,
  type ListingFilters,
  type ListingSort,
  type ListingSpecies,
  type ListingType,
} from '../../types';
import { LISTING_TYPE_SHORT, SPECIES_PLURALS } from '../../utils/listingMeta';

const SORT_LABELS: Record<ListingSort, string> = {
  newest: 'Newest first',
  price_low: 'Price low to high',
  price_high: 'Price high to low',
};

function readSpecies(value: string | null): ListingSpecies | undefined {
  return (LISTING_SPECIES as readonly string[]).includes(value ?? '') ? (value as ListingSpecies) : undefined;
}

function readType(value: string | null): ListingType | undefined {
  return (LISTING_TYPES as readonly string[]).includes(value ?? '') ? (value as ListingType) : undefined;
}

function readSort(value: string | null): ListingSort {
  return value === 'price_low' || value === 'price_high' ? value : 'newest';
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
        active
          ? 'bg-brand-600 text-white shadow-sm'
          : 'bg-stone-100 text-ink-700 ring-1 ring-inset ring-stone-200 hover:bg-stone-200'
      }`}
    >
      {children}
    </button>
  );
}

export function MarketplacePage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo<ListingFilters>(
    () => ({
      species: readSpecies(searchParams.get('species')),
      type: readType(searchParams.get('type')),
      q: searchParams.get('q') ?? undefined,
      sort: readSort(searchParams.get('sort')),
      page: Number(searchParams.get('page')) || 1,
    }),
    [searchParams]
  );

  const [searchDraft, setSearchDraft] = useState(filters.q ?? '');
  const [result, setResult] = useState<{ listings: Listing[]; total: number; pages: number } | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  function update(next: Partial<ListingFilters>) {
    const merged = { ...filters, ...next };
    const params = new URLSearchParams();
    if (merged.species) params.set('species', merged.species);
    if (merged.type) params.set('type', merged.type);
    if (merged.q) params.set('q', merged.q);
    if (merged.sort && merged.sort !== 'newest') params.set('sort', merged.sort);
    if (merged.page && merged.page > 1) params.set('page', String(merged.page));
    setSearchParams(params, { replace: true });
  }

  // The query box would otherwise start a request on every keystroke.
  useEffect(() => {
    if (searchDraft === (filters.q ?? '')) return;
    const timer = setTimeout(() => update({ q: searchDraft.trim() || undefined, page: 1 }), 400);
    return () => clearTimeout(timer);
  }, [searchDraft]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    listingService
      .list(filters)
      .then((data) => {
        if (cancelled) return;
        setResult({ listings: data.listings, total: data.total, pages: data.pages });
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiRequestError ? err : new ApiRequestError('Could not load the marketplace', 'UNKNOWN'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filters]);

  const [supplierProducts, setSupplierProducts] = useState<PublicSupplierProduct[]>([]);
  const [supplierLoading, setSupplierLoading] = useState(false);
  const [supplierMsg, setSupplierMsg] = useState('');
  const [supplierCategory, setSupplierCategory] = useState('');
  const [supplierState, setSupplierState] = useState('');
  const [supplierTown, setSupplierTown] = useState('');
  const [supplierSort, setSupplierSort] = useState<'recent' | 'price_low' | 'price_high'>('recent');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setSupplierLoading(true);
    const params: Record<string, string> = {};
    if (filters.q) params.q = filters.q;
    if (supplierCategory) params.category = supplierCategory;
    if (supplierState) params.state = supplierState;
    if (supplierTown) params.town = supplierTown;
    listPublicProducts(params)
      .then((d) => { if (!cancelled) setSupplierProducts(d.items ?? []); })
      .catch(() => { if (!cancelled) setSupplierProducts([]); })
      .finally(() => { if (!cancelled) setSupplierLoading(false); });
    return () => { cancelled = true; };
  }, [filters.q, supplierCategory, supplierState, supplierTown]);

  const visibleSupplierProducts = useMemo(() => {
    const items = [...supplierProducts];
    if (supplierSort === 'price_low') items.sort((a, b) => a.priceKobo - b.priceKobo);
    else if (supplierSort === 'price_high') items.sort((a, b) => b.priceKobo - a.priceKobo);
    return items;
  }, [supplierProducts, supplierSort]);

  const compareItems = visibleSupplierProducts.filter((p) => compareIds.includes(p.id));
  const locationOptions = useMemo(() => {
    const states = new Set<string>();
    const towns = new Set<string>();
    for (const p of supplierProducts) {
      if (p.supplier?.state) states.add(p.supplier.state);
      if (p.supplier?.town) towns.add(p.supplier.town);
    }
    return { states: [...states].sort(), towns: [...towns].sort() };
  }, [supplierProducts]);

  function toggleCompare(id: string) {
    setCompareIds((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id].slice(-3));
  }

  async function requestAvailability(productId: string) {
    setSupplierMsg('');
    try {
      await createAvailabilityRequest({ supplierProductId: productId, quantity: 1, note: 'Please confirm availability.' });
      setSupplierMsg('Availability request sent. The assigned agent/supplier will confirm.');
    } catch (err: any) {
      setSupplierMsg(err?.response?.data?.error?.message || err?.message || 'Could not send request. Sign in as a buyer first.');
    }
  }

  const hasFilters = Boolean(filters.species || filters.type || filters.q);
  const listings = result?.listings ?? [];

  // Buyers browse, farmers post. Suppliers are onboarded by agents.
  const sellCta =
    user?.role === 'farmer'
      ? { to: '/farmer/post-livestock', label: 'Post your livestock' }
      : user?.role === 'agent'
        ? { to: '/agent/dashboard', label: 'Manage suppliers' }
        : !user
          ? { to: '/register', label: 'Register as buyer or agent' }
          : null;

  return (
    <div>
      <section className="border-b border-stone-200 bg-stone-50">
        <div className="page-shell py-11 sm:py-14">
          <p className="eyebrow">Community marketplace â€¢ Starting from Ibadan</p>
          <h1 className="mt-3 text-balance text-3xl font-bold text-ink-900 sm:text-4xl">
            Source livestock and food supplies from verified local suppliers
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-500">
            Browse confirmed products from agent-onboarded suppliers. Livestock is available now; frozen poultry and fish are rolling out as stock is confirmed. Prices are shown per unit, with platform fees itemized at checkout.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { name: 'Live livestock', img: '/images/sheep.jpg', note: 'Available now' },
              { name: 'Frozen poultry', img: '/images/frozen-poultry.jpg', note: 'Phased rollout' },
              { name: 'Frozen fish', img: '/images/frozen-fish.jpg', note: 'Phased rollout' },
            ].map((c) => (
              <button key={c.name} type="button" onClick={() => { setSupplierCategory(c.name === 'Live livestock' ? 'livestock' : c.name === 'Frozen poultry' ? 'frozen_poultry' : 'frozen_fish'); document.getElementById('supplier-products')?.scrollIntoView({ behavior: 'smooth' }); }} className="group overflow-hidden rounded-2xl bg-white text-left ring-1 ring-stone-200 shadow-card hover:shadow-lift transition">
                <img src={c.img} alt={c.name} className="h-28 w-full object-cover group-hover:scale-[1.02] transition duration-300" loading="lazy" />
                <div className="p-3 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink-900">{c.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${c.note === 'Available now' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{c.note}</span>
                </div>
              </button>
            ))}
          </div>

          <form
            role="search"
            className="mt-7 flex max-w-2xl items-center gap-2 rounded-2xl bg-white p-2 ring-1 ring-stone-200 shadow-card focus-within:ring-2 focus-within:ring-brand-500"
            onSubmit={(event) => {
              event.preventDefault();
              update({ q: searchDraft.trim() || undefined, page: 1 });
            }}
          >
            <FaMagnifyingGlass aria-hidden="true" className="ml-2 size-4 shrink-0 text-stone-400" />
            <label htmlFor="marketplace-search" className="sr-only">
              Search listings
            </label>
            <input
              id="marketplace-search"
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search rabbits, sheep, town or breed"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink-900 placeholder:text-stone-400 focus:outline-none"
            />
            {searchDraft ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setSearchDraft('')} aria-label="Clear search">
                <FaXmark aria-hidden="true" className="size-3.5" />
              </Button>
            ) : null}
            <Button type="submit" size="sm">
              Search
            </Button>
          </form>
        </div>
      </section>

      <div className="page-shell py-10 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="space-y-3">
            <div role="group" aria-label="Livestock type" className="flex flex-wrap gap-2">
              <Chip active={!filters.species} onClick={() => update({ species: undefined, page: 1 })}>
                All livestock
              </Chip>
              {LISTING_SPECIES.map((species) => (
                <Chip
                  key={species}
                  active={filters.species === species}
                  onClick={() => update({ species: filters.species === species ? undefined : species, page: 1 })}
                >
                  {SPECIES_PLURALS[species]}
                </Chip>
              ))}
            </div>
            <div role="group" aria-label="Form" className="flex flex-wrap gap-2">
              <Chip active={!filters.type} onClick={() => update({ type: undefined, page: 1 })}>
                Live and processed
              </Chip>
              {LISTING_TYPES.map((type) => (
                <Chip
                  key={type}
                  active={filters.type === type}
                  onClick={() => update({ type: filters.type === type ? undefined : type, page: 1 })}
                >
                  {LISTING_TYPE_SHORT[type]}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="marketplace-sort" className="text-sm text-ink-500">
              Sort
            </label>
            <select
              id="marketplace-sort"
              value={filters.sort}
              onChange={(event) => update({ sort: readSort(event.target.value), page: 1 })}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/12"
            >
              {(Object.keys(SORT_LABELS) as ListingSort[]).map((value) => (
                <option key={value} value={value}>
                  {SORT_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <section id="supplier-products" className="mt-10 mb-10 border-b border-stone-200 pb-10">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Community suppliers (agent-onboarded)</p>
            <h2 className="mt-2 text-2xl font-bold text-ink-900">Confirmed products from local suppliers</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">
              Starting from Ibadan. Livestock is available now; frozen poultry, frozen fish, and selected categories are added as suppliers are onboarded and stock is confirmed. Compare price per unit, location, and freshness before ordering.
            </p></div>
          {supplierMsg ? <div className="mt-4"><Alert tone="info">{supplierMsg}</Alert></div> : null}
          <div className="mt-6 flex flex-wrap gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <label className="text-xs text-ink-600">Category
              <select value={supplierCategory} onChange={(e) => setSupplierCategory(e.target.value)} className="ml-2 rounded-xl border border-stone-300 px-3 py-2 text-sm text-ink-900">
                <option value="">All categories</option>
                {['livestock','frozen_poultry','frozen_fish','meat','grains','other'].map((c) => <option key={c} value={c}>{c.replaceAll('_',' ')}</option>)}
              </select>
            </label>
            <label className="text-xs text-ink-600">State
              <select value={supplierState} onChange={(e) => { setSupplierState(e.target.value); setSupplierTown(''); }} className="ml-2 rounded-xl border border-stone-300 px-3 py-2 text-sm text-ink-900">
                <option value="">All states</option>
                {locationOptions.states.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="text-xs text-ink-600">Town
              <select value={supplierTown} onChange={(e) => setSupplierTown(e.target.value)} className="ml-2 rounded-xl border border-stone-300 px-3 py-2 text-sm text-ink-900">
                <option value="">All towns</option>
                {locationOptions.towns.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="text-xs text-ink-600">Sort
              <select value={supplierSort} onChange={(e) => setSupplierSort(e.target.value as any)} className="ml-2 rounded-xl border border-stone-300 px-3 py-2 text-sm text-ink-900">
                <option value="recent">Recently updated</option>
                <option value="price_low">Price low to high</option>
                <option value="price_high">Price high to low</option>
              </select>
            </label>
            <Button variant="secondary" size="sm" onClick={() => { setSupplierCategory(''); setSupplierState(''); setSupplierTown(''); setSupplierSort('recent'); }}>Clear</Button>
          </div>
          {compareItems.length > 0 ? (
            <div className="mt-4 overflow-x-auto rounded-2xl border border-brand-200 bg-brand-50/40 p-4">
              <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-ink-900">Compare selected ({compareItems.length}/3)</p><Button size="sm" variant="ghost" onClick={() => setCompareIds([])}>Clear comparison</Button></div>
              <table className="mt-2 min-w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-ink-500"><tr><th className="px-2 py-2">Product</th><th className="px-2 py-2">Supplier / location</th><th className="px-2 py-2">Price per unit</th><th className="px-2 py-2">Availability</th><th className="px-2 py-2">Last confirmed</th></tr></thead>
                <tbody className="divide-y divide-stone-200">
                  {compareItems.map((p) => <tr key={p.id}>
                    <td className="px-2 py-2 font-medium">{p.name}</td>
                    <td className="px-2 py-2">{p.supplier?.businessName} â€¢ {p.supplier?.town}, {p.supplier?.state}</td>
                    <td className="px-2 py-2">â‚¦{((p.priceKobo ?? 0)/100).toLocaleString()} / {p.unit}</td>
                    <td className="px-2 py-2">{p.availabilityStatus.replaceAll('_',' ')} â€¢ {p.quantityAvailable ?? 'â€”'}</td>
                    <td className="px-2 py-2">{p.lastConfirmedAt ? new Date(p.lastConfirmedAt).toLocaleString() : 'Not confirmed'}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          ) : null}
          {supplierLoading ? <div className="mt-6 flex items-center gap-2 text-ink-600"><Spinner className="size-5" /> Loading supplier products...</div> : null}
          {!supplierLoading && visibleSupplierProducts.length === 0 ? (
            <p className="mt-6 text-sm text-ink-500">No supplier products match these filters. Livestock listings above are still available.</p>
          ) : null}
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSupplierProducts.map((p) => {
              const stale = !p.lastConfirmedAt || (Date.now() - new Date(p.lastConfirmedAt).getTime() > 24 * 60 * 60 * 1000);
              return (
                <article key={p.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                  {p.images?.[0]?.url ? (
                    <img src={p.images[0].url} alt={p.name} loading="lazy" className="mb-4 h-40 w-full rounded-xl object-cover" />
                  ) : null}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{p.category.replaceAll('_', ' ')}</p>
                      <h3 className="mt-1 text-lg font-semibold text-ink-900">{p.name}</h3>
                      <p className="text-sm text-ink-600">{p.supplier?.businessName} â€¢ {p.supplier?.town}, {p.supplier?.state}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.availabilityStatus === 'available' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {p.availabilityStatus.replaceAll('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-4 text-2xl font-bold text-ink-900">â‚¦{((p.priceKobo ?? 0) / 100).toLocaleString()} <span className="text-sm font-medium text-ink-500">/ {p.unit}</span></p>
                  <p className="mt-1 text-sm text-ink-600">Qty: {p.quantityAvailable ?? 'Check availability'}</p>
                  <p className={`mt-2 text-xs ${stale ? 'text-amber-700' : 'text-ink-500'}`}>
                    {p.lastConfirmedAt ? `Last confirmed: ${new Date(p.lastConfirmedAt).toLocaleString()}` : 'Not recently confirmed'}
                    {stale ? ' â€¢ confirm before ordering' : ''}
                  </p>
                  {p.description ? <p className="mt-3 text-sm text-ink-600">{p.description}</p> : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link to={`/suppliers/${p.supplier?.id}`} className="inline-flex items-center rounded-xl px-3 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700">Order / view</Link>
                    <Button size="sm" variant="secondary" onClick={() => void requestAvailability(p.id)}>Request confirmation</Button>
                    <Button size="sm" variant={compareIds.includes(p.id) ? 'gold' : 'ghost'} onClick={() => toggleCompare(p.id)}>{compareIds.includes(p.id) ? 'Comparing' : 'Compare'}</Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {error ? (
          <div className="mt-8">
            <Alert tone="error" title="We could not load the marketplace">
              {error.message}
            </Alert>
          </div>
        ) : null}

        <div className="mt-8 flex items-center justify-between gap-4">
          <p className="text-sm text-ink-500" aria-live="polite">
            {isLoading
              ? 'Loading listings'
              : `${result?.total ?? 0} ${result?.total === 1 ? 'listing' : 'listings'}`}
          </p>
          {sellCta ? (
            <Link to={sellCta.to}>
              <Button variant="secondary" size="sm">
                {sellCta.label}
              </Button>
            </Link>
          ) : null}
        </div>

        {isLoading ? (
          <div className="mt-14 grid place-items-center text-brand-600">
            <Spinner className="size-8" />
          </div>
        ) : listings.length === 0 ? (
          <div className="mt-10 rounded-card bg-white p-10 text-center ring-1 ring-stone-200 shadow-card">
            <h2 className="font-display text-lg font-semibold text-ink-900">
              {hasFilters ? 'No listing matches that search' : 'Farmers have not posted stock yet'}
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-500">
              {hasFilters
                ? 'Try a wider species, a different form, or clear the search to see everything on the platform.'
                : 'Be the first. Post the livestock you have on the farm, add up to four photos and buyers in Oyo State will see them here.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {hasFilters ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearchDraft('');
                    setSearchParams(new URLSearchParams(), { replace: true });
                  }}
                >
                  Clear all filters
                </Button>
              ) : null}
              {sellCta ? (
                <Link to={sellCta.to}>
                  <Button>{sellCta.label}</Button>
                </Link>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => (
                <li key={listing.id}>
                  <ListingCard listing={listing} />
                </li>
              ))}
            </ul>

            {result && result.pages > 1 ? (
              <nav aria-label="More listings" className="mt-10 flex items-center justify-center gap-4">
                <Button
                  variant="secondary"
                  disabled={(filters.page ?? 1) <= 1}
                  onClick={() => update({ page: (filters.page ?? 1) - 1 })}
                >
                  Previous
                </Button>
                <p className="text-sm text-ink-500">
                  Page {filters.page} of {result.pages}
                </p>
                <Button
                  variant="secondary"
                  disabled={(filters.page ?? 1) >= result.pages}
                  onClick={() => update({ page: (filters.page ?? 1) + 1 })}
                >
                  Next
                </Button>
              </nav>
            ) : null}
          </>
        )}

      </div>
    </div>
  );
}
