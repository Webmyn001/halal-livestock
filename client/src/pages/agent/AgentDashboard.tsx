import { useEffect, useState } from 'react';
import { Alert } from '../../components/common/Alert';
import { Button, Spinner } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import {
  createSupplierDraft,
  createSupplierProduct,
  deleteSupplierProductImage,
  getAgentMe,
  getMySupplier,
  listAgentAvailabilityRequests,
  listMyCommissions,
  listMySuppliers,
  respondAvailabilityRequest,
  submitSupplierForReview,
  updateSupplierProduct,
  uploadSupplierDocument,
  uploadSupplierProductImages,
  upsertSupplierBank,
} from '../../services/agentService';

type Supplier = any;

export function AgentDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [me, setMe] = useState<any>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [selected, setSelected] = useState<any>(null);
  const [requests, setRequests] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    businessName: '', ownerName: '', phoneNumber: '', category: 'livestock', state: '', town: '', community: '', address: '', landmark: '', description: '', operatingDays: '', operatingHours: ''
  });
  const [productForm, setProductForm] = useState({ name: '', category: 'livestock', description: '', priceNaira: '', unit: 'kg', quantityAvailable: '', availabilityStatus: 'available' });
  const [bankForm, setBankForm] = useState({ bankName: '', accountName: '', accountNumber: '', businessNameAtBank: '' });
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [productImageBusy, setProductImageBusy] = useState<string | null>(null);

  async function load(selectId?: string) {
    setLoading(true);
    setError('');
    try {
      const [meData, supplierData, reqData, commData] = await Promise.all([
        getAgentMe(),
        listMySuppliers().catch(() => ({ items: [] })),
        listAgentAvailabilityRequests().catch(() => ({ items: [] })),
        listMyCommissions().catch(() => ({ items: [] })),
      ]);
      setMe(meData);
      setSuppliers(supplierData.items ?? []);
      setRequests(reqData.items ?? []);
      setCommissions(commData.items ?? []);
      const id = selectId ?? selectedId ?? supplierData.items?.[0]?.id ?? '';
      if (id) {
        setSelectedId(id);
        const detail = await getMySupplier(id).catch(() => null);
        setSelected(detail);
        if (detail?.bankAccount) {
          setBankForm({
            bankName: detail.bankAccount.bankName ?? '',
            accountName: detail.bankAccount.accountName ?? '',
            accountNumber: '',
            businessNameAtBank: detail.bankAccount.businessNameAtBank ?? '',
          });
        }
      }
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || e?.message || 'Could not load agent dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const profile = me?.profile;
  const approved = profile?.approvalStatus === 'approved';

  async function onCreateSupplier(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      const res = await createSupplierDraft(form);
      setForm({ businessName: '', ownerName: '', phoneNumber: '', category: 'livestock', state: '', town: '', community: '', address: '', landmark: '', description: '', operatingDays: '', operatingHours: '' });
      await load(res?.supplier?.id);
    } catch (e: any) { setError(e?.response?.data?.error?.message || e?.message || 'Could not create supplier.'); }
    finally { setSaving(false); }
  }

  async function onUploadSignedForm(supplierId: string, file: File | null) {
    if (!file) return;
    setUploadingId(supplierId); setError('');
    try {
      const fd = new FormData();
      fd.append('document', file);
      fd.append('type', 'signed_registration_form');
      await uploadSupplierDocument(supplierId, fd);
      await load(supplierId);
    } catch (e: any) { setError(e?.response?.data?.error?.message || e?.message || 'Could not upload document.'); }
    finally { setUploadingId(null); }
  }

  async function onSubmitSupplier(supplierId: string) {
    setError('');
    try { await submitSupplierForReview(supplierId); await load(supplierId); }
    catch (e: any) { setError(e?.response?.data?.error?.message || e?.message || 'Could not submit supplier for review.'); }
  }

  async function onCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true); setError('');
    try {
      await createSupplierProduct(selectedId, {
        ...productForm,
        priceKobo: Math.round(Number(productForm.priceNaira || 0) * 100),
        quantityAvailable: productForm.quantityAvailable === '' ? undefined : Number(productForm.quantityAvailable),
      });
      setProductForm({ name: '', category: selected?.supplier?.category || 'livestock', description: '', priceNaira: '', unit: 'kg', quantityAvailable: '', availabilityStatus: 'available' });
      await load(selectedId);
    } catch (e: any) { setError(e?.response?.data?.error?.message || e?.message || 'Could not create product.'); }
    finally { setSaving(false); }
  }

  async function onUpdateStock(product: any) {
    const qty = window.prompt(`New quantity available for ${product.name}:`, String(product.quantityAvailable ?? 0));
    if (qty === null) return;
    const status = window.prompt('Availability status (available/limited/out_of_stock/preorder/seasonal):', product.availabilityStatus || 'available') || product.availabilityStatus;
    setError('');
    try {
      await updateSupplierProduct(selectedId, product.id, { quantityAvailable: Number(qty), availabilityStatus: status, lastConfirmedAt: new Date().toISOString() });
      await load(selectedId);
    } catch (e: any) { setError(e?.response?.data?.error?.message || e?.message || 'Could not update stock.'); }
  }

  async function onUploadProductImages(productId: string, files: FileList | null) {
    if (!files?.length || !selectedId) return;
    setProductImageBusy(productId);
    setError('');
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('images', f));
      await uploadSupplierProductImages(selectedId, productId, fd);
      await load(selectedId);
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || e?.message || 'Could not upload product image.');
    } finally {
      setProductImageBusy(null);
    }
  }

  async function onDeleteProductImage(productId: string, publicId: string) {
    if (!selectedId || !window.confirm('Remove this product image?')) return;
    setProductImageBusy(productId);
    setError('');
    try {
      await deleteSupplierProductImage(selectedId, productId, publicId);
      await load(selectedId);
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || e?.message || 'Could not remove image.');
    } finally {
      setProductImageBusy(null);
    }
  }

  async function onSaveBank(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true); setError('');
    try { await upsertSupplierBank(selectedId, bankForm); await load(selectedId); window.alert('Bank details submitted for verification.'); }
    catch (e: any) { setError(e?.response?.data?.error?.message || e?.message || 'Could not save bank details.'); }
    finally { setSaving(false); }
  }

  async function onRespondRequest(id: string, status: 'confirmed' | 'unavailable') {
    const note = window.prompt('Note to buyer (optional):') ?? '';
    try { await respondAvailabilityRequest(id, { status, note }); await load(selectedId); }
    catch (e: any) { setError(e?.response?.data?.error?.message || e?.message || 'Could not respond.'); }
  }

  function printRegistrationForm() {
    const s = selected?.supplier;
    const win = window.open('', '_blank');
    if (!win) return;
    const esc = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    win.document.write(`<!doctype html><html><head><title>Supplier Registration Form</title>
      <style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{margin:0 0 8px} .muted{color:#555} .box{border:1px solid #ccc;padding:12px;margin:12px 0;border-radius:8px} .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px} .line{margin-top:28px;border-top:1px solid #333;padding-top:6px} .sig{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:28px}</style>
      </head><body>
      <h1>HalalLivestock Supplier Registration Form</h1>
      <p class="muted">Physical registration / authorisation record. Signed copy must be uploaded before admin approval.</p>
      <div class="box"><strong>Supplier details</strong>
        <div class="grid">
          <div><b>Business name:</b> ${esc(s?.businessName || form.businessName)}</div>
          <div><b>Owner name:</b> ${esc(s?.ownerName || form.ownerName)}</div>
          <div><b>Phone:</b> ${esc(s?.phoneNumber || form.phoneNumber)}</div>
          <div><b>Category:</b> ${esc(s?.category || form.category)}</div>
          <div><b>State:</b> ${esc(s?.state || form.state)}</div>
          <div><b>Town/LGA:</b> ${esc(s?.town || form.town)}</div>
          <div><b>Community:</b> ${esc(s?.community || form.community)}</div>
          <div><b>Landmark:</b> ${esc(s?.landmark || form.landmark)}</div>
        </div>
        <div style="margin-top:8px"><b>Address:</b> ${esc(s?.address || form.address)}</div>
      </div>
      <div class="box"><strong>Authorisation</strong>
        <p>I confirm that the information provided is accurate and I authorise HalalLivestock and its approved field agent to list my products and manage stock updates on my behalf, subject to platform rules.</p>
      </div>
      <div class="sig">
        <div><div class="line">Supplier signature / thumbprint</div><p class="muted">Name: ____________________  Date: __________</p></div>
        <div><div class="line">Field agent signature</div><p class="muted">Name: ${esc(me?.user?.fullName ?? '')}  Date: __________</p></div>
      </div>
      <p class="muted" style="margin-top:24px;font-size:12px">HalalLivestock internal use: supplier ID ${esc(s?.id ?? 'draft')}.</p>
      <script>window.print()</script></body></html>`);
    win.document.close();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Field Agent</p>
        <h1 className="mt-2 text-3xl font-bold text-ink-900">Agent dashboard</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink-600">Recruit suppliers, upload signed registration forms, manage stock, and respond to availability requests. Suppliers do not need platform logins.</p>
      </div>

      {error ? <Alert tone="error" title="Action needed">{error}</Alert> : null}
      {loading ? <div className="flex items-center gap-2 text-ink-600"><Spinner className="size-5" /> Loading...</div> : null}

      {me ? (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-ink-900">Account status</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><p className="text-xs text-ink-500">Name</p><p className="font-medium">{me.user?.fullName}</p></div>
            <div><p className="text-xs text-ink-500">Approval</p><p className="font-medium capitalize">{profile?.approvalStatus ?? 'pending'}</p></div>
            <div><p className="text-xs text-ink-500">Suppliers</p><p className="font-medium">{me.summary?.suppliers ?? 0}</p></div>
            <div><p className="text-xs text-ink-500">Commissions (paid/payable/pending)</p><p className="font-medium">₦{((me.summary?.commissions?.paidKobo ?? 0)/100).toLocaleString()} / ₦{((me.summary?.commissions?.payableKobo ?? 0)/100).toLocaleString()} / ₦{((me.summary?.commissions?.pendingKobo ?? 0)/100).toLocaleString()}</p></div>
          </div>
          {!approved ? <p className="mt-3 text-sm text-amber-700">Your agent account is pending admin approval. Supplier management actions will be enabled after approval.</p> : null}
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink-900">Register new supplier (draft)</h2>
            <Button variant="secondary" size="sm" onClick={printRegistrationForm}>Print form</Button>
          </div>
          <p className="mt-1 mb-4 text-sm text-ink-600">Collect supplier details physically, then record them here. Upload the signed physical registration form before submitting for admin review.</p>
          <form onSubmit={onCreateSupplier} className="grid gap-3 md:grid-cols-2">
            <Input label="Business name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required />
            <Input label="Owner full name" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} required />
            <Input label="Phone number" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} required />
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink-800">Category</span>
              <select className="w-full rounded-xl border border-stone-300 px-3 py-2" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="livestock">Livestock</option><option value="frozen_poultry">Frozen poultry</option><option value="frozen_fish">Frozen fish</option><option value="meat">Meat</option><option value="grains">Grains</option><option value="other">Other</option>
              </select>
            </label>
            <Input label="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required />
            <Input label="Town / LGA" value={form.town} onChange={(e) => setForm({ ...form, town: e.target.value })} required />
            <Input label="Community" value={form.community} onChange={(e) => setForm({ ...form, community: e.target.value })} />
            <Input label="Landmark" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} />
            <label className="block text-sm md:col-span-2"><span className="mb-1 block font-medium text-ink-800">Business address</span><textarea className="w-full rounded-xl border border-stone-300 px-3 py-2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required /></label>
            <Input label="Operating days" value={form.operatingDays} onChange={(e) => setForm({ ...form, operatingDays: e.target.value })} />
            <Input label="Operating hours" value={form.operatingHours} onChange={(e) => setForm({ ...form, operatingHours: e.target.value })} />
            <div className="md:col-span-2"><Button type="submit" disabled={saving || !approved}>{saving ? 'Saving...' : 'Save supplier draft'}</Button></div>
          </form>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-ink-900">My suppliers</h2>
          <div className="mt-4 space-y-3">
            {suppliers.length === 0 ? <p className="text-sm text-ink-600">No suppliers yet.</p> : null}
            {suppliers.map((s) => (
              <button key={s.id} type="button" onClick={() => void load(s.id)} className={`w-full rounded-2xl border p-4 text-left ${selectedId===s.id ? 'border-brand-400 bg-brand-50/40' : 'border-stone-200'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink-900">{s.businessName}</p>
                    <p className="text-sm text-ink-600">{s.ownerName} • {s.phoneNumber}</p>
                    <p className="text-sm text-ink-600">{s.town}, {s.state}</p>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold capitalize text-ink-700">{s.verificationStatus}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {selected?.supplier ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-ink-900">Supplier: {selected.supplier.businessName}</h2>
              <Button variant="secondary" size="sm" onClick={printRegistrationForm}>Print form</Button>
            </div>
            <div className="space-y-2">
              <label className="block text-sm">
                <span className="mb-1 block text-ink-700">Upload signed form (PDF/JPG/PNG)</span>
                <input type="file" accept=".pdf,image/jpeg,image/png" onChange={(e) => void onUploadSignedForm(selected.supplier.id, e.target.files?.[0] ?? null)} disabled={!approved || uploadingId === selected.supplier.id} />
              </label>
              <Button variant="secondary" onClick={() => void onSubmitSupplier(selected.supplier.id)} disabled={!approved || selected.supplier.verificationStatus === 'pending_review' || selected.supplier.verificationStatus === 'approved'}>
                {uploadingId === selected.supplier.id ? 'Uploading...' : 'Submit for review'}
              </Button>
            </div>
            <div>
              <p className="font-medium text-ink-900">Documents</p>
              <div className="mt-2 space-y-2 text-sm">
                {(selected.documents ?? []).map((d: any) => (
                  <div key={d.id} className="rounded-xl border border-stone-200 px-3 py-2">
                    <span className="font-medium">{d.type}</span> <span className="text-ink-500">({d.verificationStatus})</span>
                    <div className="text-xs text-ink-500">{d.originalName}</div>
                  </div>
                ))}
                {!selected.documents?.length ? <p className="text-sm text-ink-500">No documents uploaded.</p> : null}
              </div>
            </div>
            <div>
              <p className="font-medium text-ink-900">Bank details (sensitive)</p>
              <p className="text-xs text-ink-500 mb-2">Bank details are used for settlement only. After submission, only masked/status info is shown.</p>
              <form onSubmit={onSaveBank} className="grid gap-3">
                <Input label="Bank name" value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} required />
                <Input label="Account name" value={bankForm.accountName} onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })} required />
                <Input label="Account number" value={bankForm.accountNumber} onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })} required />
                <Input label="Business name at bank (optional)" value={bankForm.businessNameAtBank} onChange={(e) => setBankForm({ ...bankForm, businessNameAtBank: e.target.value })} />
                <Button type="submit" disabled={!approved || saving}>Save bank details</Button>
              </form>
              {selected.bankAccount ? <p className="mt-2 text-sm text-ink-600">Current: {selected.bankAccount.bankName} • {selected.bankAccount.accountName} • {selected.bankAccount.accountNumberMasked ?? '****'} ({selected.bankAccount.verificationStatus})</p> : null}
            </div>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-lg font-semibold text-ink-900">Products / stock</h2>
            <form onSubmit={onCreateProduct} className="grid gap-3 md:grid-cols-2">
              <Input label="Product name" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required />
              <Input label="Price (NGN)" value={productForm.priceNaira} onChange={(e) => setProductForm({ ...productForm, priceNaira: e.target.value })} required />
              <Input label="Unit (kg, piece, crate...)" value={productForm.unit} onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })} required />
              <Input label="Quantity available" value={productForm.quantityAvailable} onChange={(e) => setProductForm({ ...productForm, quantityAvailable: e.target.value })} />
              <label className="block text-sm"><span className="mb-1 block font-medium text-ink-800">Availability</span>
                <select className="w-full rounded-xl border border-stone-300 px-3 py-2" value={productForm.availabilityStatus} onChange={(e) => setProductForm({ ...productForm, availabilityStatus: e.target.value })}>
                  <option value="available">Available</option><option value="limited">Limited</option><option value="out_of_stock">Out of stock</option><option value="preorder">Preorder</option><option value="seasonal">Seasonal</option>
                </select>
              </label>
              <label className="block text-sm md:col-span-2"><span className="mb-1 block font-medium text-ink-800">Description</span><textarea className="w-full rounded-xl border border-stone-300 px-3 py-2" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} /></label>
              <div className="md:col-span-2"><Button type="submit" disabled={!approved || saving}>Add product</Button></div>
            </form>
            <div className="space-y-2">
              {(selected.products ?? []).map((p: any) => (
                <div key={p.id} className="rounded-xl border border-stone-200 p-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-ink-900">{p.name}</p>
                      <p className="text-ink-600">₦{((p.priceKobo ?? 0)/100).toLocaleString()} / {p.unit} • Qty: {p.quantityAvailable ?? '—'}</p>
                      <p className="text-xs text-ink-500">{p.availabilityStatus} • Confirmed: {p.lastConfirmedAt ? new Date(p.lastConfirmedAt).toLocaleString() : 'never'}</p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => void onUpdateStock(p)}>Update stock</Button>
                  </div>
                  <div className="mt-3">
                    <p className="text-xs font-medium text-ink-700">Product images (public marketplace). Do not upload signed forms here.</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(p.images ?? []).map((img: any) => (
                        <div key={img.publicId || img.url} className="relative">
                          <img src={img.url} alt={p.name} className="h-16 w-16 rounded-lg object-cover border border-stone-200" />
                          <button type="button" className="absolute -top-2 -right-2 rounded-full bg-white border border-stone-300 px-1.5 text-xs" onClick={() => void onDeleteProductImage(p.id, img.publicId)} disabled={productImageBusy === p.id}>×</button>
                        </div>
                      ))}
                      {!p.images?.length ? <span className="text-xs text-ink-500">No image yet.</span> : null}
                    </div>
                    <label className="mt-2 inline-block text-xs text-ink-600">
                      <span className="mr-2">Add image</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void onUploadProductImages(p.id, e.target.files); e.currentTarget.value = ''; }} disabled={productImageBusy === p.id || !approved} />
                    </label>
                    {productImageBusy === p.id ? <span className="ml-2 text-xs text-ink-500">Uploading...</span> : null}
                  </div>
                </div>
              ))}
              {!selected.products?.length ? <p className="text-sm text-ink-500">No products yet.</p> : null}
            </div>
          </section>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-ink-900">Availability requests</h2>
          <p className="mt-1 text-sm text-ink-600">Buyers send these when stock is stale or unavailable. Confirm after checking with the supplier.</p>
          <div className="mt-4 space-y-2">
            {requests.map((r) => (
              <div key={r.id} className="rounded-xl border border-stone-200 p-3 text-sm">
                <p className="font-medium text-ink-900">{r.supplierProductId?.name ?? 'Product'} • {r.supplierId?.businessName ?? 'Supplier'}</p>
                <p className="text-ink-600">Qty: {r.quantity ?? '—'} • Status: {r.status}</p>
                {r.note ? <p className="text-ink-500">Note: {r.note}</p> : null}
                {r.status === 'pending' ? (
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => void onRespondRequest(r.id, 'confirmed')}>Confirm available</Button>
                    <Button size="sm" variant="secondary" onClick={() => void onRespondRequest(r.id, 'unavailable')}>Mark unavailable</Button>
                  </div>
                ) : null}
              </div>
            ))}
            {!requests.length ? <p className="text-sm text-ink-500">No availability requests.</p> : null}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-ink-900">Commission history</h2>
          <p className="mt-1 text-sm text-ink-600">Commissions are based on platform fee only and become payable after successful completion.</p>
          <div className="mt-4 space-y-2">
            {commissions.map((c) => {
              const mine = (String(c.originalRecruitingAgentId) === me?.user?.id ? (c.recruitingShareKobo ?? 0) : 0) + (String(c.currentAssignedAgentId) === me?.user?.id ? (c.assignedShareKobo ?? 0) : 0);
              const type = String(c.originalRecruitingAgentId) === me?.user?.id && (c.recruitingShareKobo ?? 0) > 0 ? 'Recruiting share' : 'Assigned share';
              return (
                <div key={c.id} className="rounded-xl border border-stone-200 p-3 text-sm">
                  <p className="font-medium text-ink-900">₦{(mine/100).toLocaleString()} <span className="font-normal text-ink-500">({c.status})</span></p>
                  <p className="text-ink-600">{type} • platform fee ₦{((c.platformFeeKobo ?? 0)/100).toLocaleString()}</p>
                  {c.note ? <p className="text-xs text-ink-500">{c.note}</p> : null}
                </div>
              );
            })}
            {!commissions.length ? <p className="text-sm text-ink-500">No commissions yet.</p> : null}
          </div>
        </section>
      </div>
    </div>
  );
}
