import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert } from '../../components/common/Alert';
import { Spinner, Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { useAuth } from '../../hooks/useAuth';
import { orderService } from '../../services/orderService';
import { createAvailabilityRequest, getPublicSupplier, type PublicSupplierProduct } from '../../services/supplierService';

export function SupplierProfilePage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState<{ supplier: any; products: PublicSupplierProduct[] } | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [ordering, setOrdering] = useState<PublicSupplierProduct | null>(null);
  const [qty, setQty] = useState('1');
  const [collectionMode, setCollectionMode] = useState<'pickup' | 'delivery'>('pickup');
  const [deliveryFeeNaira, setDeliveryFeeNaira] = useState('0');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');
  const [town, setTown] = useState('');
  const [state, setState] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    getPublicSupplier(id)
      .then((d) => {
        setData(d);
        setContactName(user?.fullName ?? '');
        setContactPhone(user?.phoneNumber ?? '');
        setAddress(d.supplier?.address ?? '');
        setTown(d.supplier?.town ?? '');
        setState(d.supplier?.state ?? '');
      })
      .catch((e: any) => setError(e?.response?.data?.error?.message || e?.message || 'Could not load supplier.'));
  }, [id, user?.fullName, user?.phoneNumber]);

  async function requestAvailability(productId: string) {
    setMsg('');
    try {
      await createAvailabilityRequest({ supplierProductId: productId, quantity: 1, note: 'Please confirm availability.' });
      setMsg('Availability request sent.');
    } catch (e: any) {
      setMsg(e?.response?.data?.error?.message || e?.message || 'Could not send request. Sign in as a buyer first.');
    }
  }

  function startOrder(p: PublicSupplierProduct) {
    if (!user) { nav('/login'); return; }
    if (user.role !== 'buyer') { setMsg('Only buyer accounts can place orders.'); return; }
    setOrdering(p);
    setQty('1');
    setCollectionMode('pickup');
    setDeliveryFeeNaira('0');
    setMsg('');
  }

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!ordering || !data) return;
    const quantity = Number(qty);
    if (!Number.isFinite(quantity) || quantity < 1) { setMsg('Enter a valid quantity.'); return; }
    setBusy(ordering.id); setMsg('');
    try {
      const order = await orderService.createSupplierProductOrder({
        supplierProductId: ordering.id,
        quantity,
        collectionMode,
        deliveryFeeKobo: collectionMode === 'delivery' ? Math.round(Math.max(0, Number(deliveryFeeNaira || 0)) * 100) : 0,
        contactName,
        contactPhone,
        address,
        town,
        state,
        note: note || undefined,
      });
      const checkout = await orderService.startPayment(order.id);
      window.location.href = checkout.authorizationUrl;
    } catch (e: any) {
      setMsg(e?.response?.data?.error?.message || e?.message || 'Could not place order.');
    } finally { setBusy(''); }
  }

  if (error) return <div className="mx-auto max-w-4xl px-4 py-8"><Alert tone="error">{error}</Alert></div>;
  if (!data) return <div className="grid place-items-center py-16 text-brand-600"><Spinner className="size-8" /></div>;

  const s = data.supplier;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Supplier profile</p>
      <h1 className="mt-2 text-3xl font-bold text-ink-900">{s.businessName}</h1>
      <p className="mt-2 text-ink-600">{s.town}, {s.state}{s.community ? ` • ${s.community}` : ''}</p>
      {s.address ? <p className="text-sm text-ink-600">{s.address}{s.landmark ? ` (${s.landmark})` : ''}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-stone-100 px-3 py-1 text-ink-700 capitalize">{String(s.category || '').replaceAll('_', ' ')}</span>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 capitalize">{s.verificationStatus}</span>
        {s.operatingDays ? <span className="rounded-full bg-stone-100 px-3 py-1 text-ink-700">{s.operatingDays}</span> : null}
        {s.operatingHours ? <span className="rounded-full bg-stone-100 px-3 py-1 text-ink-700">{s.operatingHours}</span> : null}
      </div>
      {s.description ? <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-700">{s.description}</p> : null}
      {s.shopPhotoUrl ? <img src={s.shopPhotoUrl} alt={`${s.businessName} shop`} className="mt-4 h-48 w-full max-w-2xl rounded-2xl object-cover" /> : null}
      {msg ? <div className="mt-4"><Alert tone={msg.includes('Could not') || msg.includes('Only buyer') ? 'error' : 'info'}>{msg}</Alert></div> : null}

      {ordering ? (
        <form onSubmit={submitOrder} className="mt-8 rounded-2xl border border-brand-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-ink-900">Order: {ordering.name}</h2>
              <p className="text-sm text-ink-600">₦{((ordering.priceKobo ?? 0) / 100).toLocaleString()} / {ordering.unit}. Product price + platform fee are collected at checkout. Delivery is arranged separately.</p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOrdering(null)}>Close</Button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Input label="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} type="number" min={1} required />
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink-800">Collection mode</span>
              <select className="w-full rounded-xl border border-stone-300 px-3 py-2" value={collectionMode} onChange={(e) => setCollectionMode(e.target.value as 'pickup' | 'delivery')}>
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>
            </label>
            {collectionMode === 'delivery' ? (
              <Input label="Delivery fee pass-through (NGN)" value={deliveryFeeNaira} onChange={(e) => setDeliveryFeeNaira(e.target.value)} type="number" min={0} />
            ) : <div className="text-sm text-ink-500 self-end">Pickup: no delivery fee collected.</div>}
            <Input label="Contact name" value={contactName} onChange={(e) => setContactName(e.target.value)} required />
            <Input label="Contact phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required />
            <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} required />
            <Input label="Town" value={town} onChange={(e) => setTown(e.target.value)} required />
            <Input label="State" value={state} onChange={(e) => setState(e.target.value)} required />
            <label className="block text-sm md:col-span-2">
              <span className="mb-1 block font-medium text-ink-800">Note (optional)</span>
              <textarea className="w-full rounded-xl border border-stone-300 px-3 py-2" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </div>
          <p className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2">You will pay product amount + HalalLivestock platform fee{collectionMode === 'delivery' ? ' + delivery pass-through' : ''}. Delivery is arranged separately; pass-through delivery fee (if any) is not supplier settlement and not agent commission.</p>
          <Button type="submit" disabled={busy === ordering.id}>{busy === ordering.id ? 'Starting checkout...' : 'Continue to payment'}</Button>
        </form>
      ) : null}

      <h2 className="mt-10 text-xl font-semibold text-ink-900">Products</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.products.map((p) => {
          const stale = !p.lastConfirmedAt || (Date.now() - new Date(p.lastConfirmedAt).getTime() > 24 * 60 * 60 * 1000);
          return (
            <article key={p.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              {p.images?.[0]?.url ? (
                <img src={p.images[0].url} alt={p.name} loading="lazy" className="mb-4 h-40 w-full rounded-xl object-cover" />
              ) : null}
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{p.category.replaceAll('_', ' ')}</p>
              <h3 className="mt-1 text-lg font-semibold text-ink-900">{p.name}</h3>
              <p className="mt-3 text-2xl font-bold text-ink-900">₦{((p.priceKobo ?? 0) / 100).toLocaleString()} <span className="text-sm font-medium text-ink-500">/ {p.unit}</span></p>
              <p className="mt-1 text-sm text-ink-600">Qty: {p.quantityAvailable ?? 'Check availability'} • {p.availabilityStatus.replaceAll('_', ' ')}</p>
              <p className={`mt-2 text-xs ${stale ? 'text-amber-700' : 'text-ink-500'}`}>{p.lastConfirmedAt ? `Last confirmed: ${new Date(p.lastConfirmedAt).toLocaleString()}` : 'Not recently confirmed'}{stale ? ' • confirm before ordering' : ''}</p>
              {p.description ? <p className="mt-3 text-sm text-ink-600">{p.description}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => startOrder(p)} disabled={busy === p.id}>Order now</Button>
                <Button size="sm" variant="secondary" onClick={() => void requestAvailability(p.id)}>Request confirmation</Button>
              </div>
            </article>
          );
        })}
        {!data.products.length ? <p className="text-sm text-ink-500">No products listed yet.</p> : null}
      </div>
    </div>
  );
}
