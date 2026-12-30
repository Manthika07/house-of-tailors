import { useEffect, useState } from 'react';
import { Archive, Calculator, Layers, Plus, Scissors, Tag } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import OrderNav from './OrderNav';

const CAT_TABS = [
  { label: 'Category Dashboard', path: '/orders/categories/dashboard' },
  { label: 'All Categories', path: '/orders/categories' },
  { label: 'Create Category', path: '/orders/categories/create' },
  { label: 'Tailoring Types', path: '/orders/tailoring-types' },
  { label: 'Service Catalogue', path: '/orders/service-catalogue' },
  { label: 'Category Pricing', path: '/orders/category-pricing' },
  { label: 'Price Lists', path: '/orders/price-lists' },
  { label: 'Custom Pricing Rules', path: '/orders/custom-pricing' },
  { label: 'Reports', path: '/orders/categories/reports' },
];

export function ServiceCatalogueNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="no-print">
      <OrderNav />
      <div style={{ display: 'flex', gap: '0.32rem', flexWrap: 'wrap', marginBottom: '0.9rem', padding: '0.4rem 0.5rem', background: '#FAF8F2', borderRadius: 10, border: '1px solid #EAE4D6' }}>
        {CAT_TABS.map((t) => (
          <button key={t.path} type="button" onClick={() => navigate(t.path)} style={{ border: path === t.path ? '1px solid #C49A3A' : '1px solid transparent', background: path === t.path ? '#171717' : 'transparent', color: path === t.path ? '#C49A3A' : '#4E4B43', padding: '0.28rem 0.58rem', borderRadius: 7, fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- 1. CATEGORY DASHBOARD ----------------
export function CategoryDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/service-catalogue/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Tailoring Service Catalogue...</div>;
  const k = data.kpis;
  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader
        title="Tailoring Categories & Service Catalogue"
        subtitle="Central pricing source shared by Order Management & POS (unique CAT-### & MFW-### codes never reused)"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/orders/service-catalogue')}><Calculator size={14} /> Price Calculator</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/orders/categories/create')}><Plus size={14} /> Create Category</button>
          </>
        }
      />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold"><div className="om-kpi-label"><Layers size={13} /> Categories</div><div className="om-kpi-val">{k.totalCategories}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label">Active Categories</div><div className="om-kpi-val">{k.activeCategories}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/orders/tailoring-types')}><div className="om-kpi-label"><Scissors size={13} /> Tailoring Types</div><div className="om-kpi-val">{k.totalTypes}</div></div>
        <div className="om-kpi-card purple" onClick={() => navigate('/orders/price-lists')}><div className="om-kpi-label"><Tag size={13} /> Price Lists</div><div className="om-kpi-val">{k.priceLists}</div></div>
        <div className="om-kpi-card gold" onClick={() => navigate('/orders/custom-pricing')}><div className="om-kpi-label">Pricing Rules</div><div className="om-kpi-val">{k.pricingRules}</div></div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.85rem' }}>
        {data.categories.map((c) => (
          <div key={c.id} className="hot-card" style={{ borderTop: '4px solid #C49A3A', cursor: 'pointer' }} onClick={() => navigate(`/orders/categories/${c.id}`)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#9B7520', letterSpacing: '0.06em' }}>{c.category_no} • {c.code}</span>
              <StatusBadge status={c.status} />
            </div>
            <div style={{ fontFamily: "'Courier New', monospace", fontSize: '0.76rem', fontWeight: 800, color: '#171717', background: '#F6F2E7', display: 'inline-block', padding: '0.12rem 0.45rem', borderRadius: 5, marginTop: 4, letterSpacing: '0.08em' }}>
              {c.digital_code}
            </div>
            <h3 style={{ margin: '0.35rem 0 0.2rem', fontSize: '1rem' }}>{c.name}</h3>
            <div style={{ fontSize: '0.76rem', color: '#6B6A65', marginBottom: '0.6rem' }}>{c.description}</div>
            <div className="pos-summary-line"><span>Tailoring Types</span><strong>{c.typeCount}</strong></div>
            <div className="pos-summary-line"><span>Price Range</span><strong>{c.minPrice ? `${formatLKR(c.minPrice)} – ${formatLKR(c.maxPrice)}` : 'Custom'}</strong></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- 2. ALL CATEGORIES ----------------
export function AllCategoriesScreen() {
  const { navigate } = useRouter();
  const [cats, setCats] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/service-catalogue/categories').then((d) => setCats(d.categories || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function archiveCat(id) {
    const r = await api.put(`/api/service-catalogue/categories/${id}/archive`);
    setMsg(`Archived ${r.categoryNo} (number permanently reserved & never reused).`); load();
  }
  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader title="All Tailoring Categories" subtitle="Unique auto-generated category numbering (CAT-###) preserved permanently even after archiving" actions={<button type="button" className="btn-gold" onClick={() => navigate('/orders/categories/create')}><Plus size={14} /> Create Category</button>} />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Digital Code (12d)</th><th>Category #</th><th>Code</th><th>Name</th><th>Gender</th><th>Types</th><th>Lead</th><th>Status</th><th>Actions</th></tr></thead><tbody>{cats.map((c) => <tr key={c.id}><td><code style={{ fontWeight: 800, letterSpacing: '0.06em', background: '#FAF3DF', padding: '0.15rem 0.4rem', borderRadius: 5 }}>{c.digital_code}</code></td><td><strong>{c.category_no}</strong></td><td><code>{c.code}</code></td><td><strong>{c.name}</strong></td><td>{c.gender}</td><td>{c.type_count}</td><td>{c.default_delivery_days}d</td><td><StatusBadge status={c.status} /></td><td style={{ display: 'flex', gap: 5 }}><button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/orders/categories/${c.id}`)}>View Types</button>{c.status === 'Active' && <button type="button" className="btn-outline btn-sm" onClick={() => archiveCat(c.id)}><Archive size={12} /></button>}</td></tr>)}</tbody></table></div>
    </div>
  );
}

// ---------------- 3. CREATE CATEGORY ----------------
export function CreateCategoryScreen() {
  const { navigate } = useRouter();
  const [nextNo, setNextNo] = useState('CAT-009');
  const [form, setForm] = useState({ name: '', code: '', description: '', gender: 'Unisex', garmentGroup: 'Bespoke', defaultDeliveryDays: 10, measurementTemplate: 'Formal Suit', branchScope: 'All Branches' });
  const [err, setErr] = useState('');
  useEffect(() => { api.get('/api/service-catalogue/categories').then((d) => setNextNo(d.nextCategoryNo || 'CAT-009')).catch(() => {}); }, []);
  async function submit(e) {
    e.preventDefault(); setErr('');
    try {
      const r = await api.post('/api/service-catalogue/categories', form);
      navigate(`/orders/categories/${r.category.id}`);
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader title="Create Tailoring Category" subtitle={`Next auto-assigned permanent number: ${nextNo}`} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <form className="hot-card" style={{ maxWidth: 680 }} onSubmit={submit}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Category No. (Auto)</label><input readOnly value={nextNo} /></div>
          <div className="hot-field"><label>Short Code * (e.g. TRW)</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="TRW" /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Category Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Traditional Sri Lankan Wear" /></div>
          <div className="hot-field"><label>Gender</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option>Men</option><option>Women</option><option>Unisex</option></select></div>
          <div className="hot-field"><label>Lead Days</label><input type="number" value={form.defaultDeliveryDays} onChange={(e) => setForm({ ...form, defaultDeliveryDays: Number(e.target.value) })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '0.9rem' }}>Create Category & Add Types</button>
      </form>
    </div>
  );
}

// ---------------- 4. CATEGORY DETAILS & ADD TAILORING TYPE ----------------
export function CategoryDetailScreen({ categoryId }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ name: '', startingPrice: 10000, standardPrice: 12000, premiumPrice: 18000, expressSurcharge: 2500, fabricRequirement: '2.0 m', productionDays: 7 });
  const load = () => api.get(`/api/service-catalogue/categories/${categoryId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [categoryId]);
  async function addType(e) {
    e.preventDefault();
    await api.post('/api/service-catalogue/types', { ...form, categoryId: data.category.id });
    setForm({ ...form, name: '' }); load();
  }
  if (!data) return <div className="hot-card">Loading category...</div>;
  const c = data.category;
  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader title={`${c.category_no} — ${c.name}`} subtitle={`Digital Code: ${c.digital_code || '—'} • Short Code: ${c.code} • ${c.description || ''}`} />
      <div className="hot-grid-2">
        <div className="hot-card"><h3 style={{ marginTop: 0 }}>Tailoring Types</h3><table className="hot-table"><thead><tr><th>Digital Code (12d)</th><th>Type #</th><th>Name</th><th>Starting</th><th>Standard</th><th>Premium</th></tr></thead><tbody>{data.types.map((t) => <tr key={t.id}><td><code style={{ fontWeight: 800, letterSpacing: '0.06em', background: '#FAF3DF', padding: '0.15rem 0.4rem', borderRadius: 5 }}>{t.digital_code}</code></td><td><strong>{t.type_no}</strong></td><td>{t.name}</td><td>{formatLKR(t.starting_price)}</td><td><strong>{formatLKR(t.standard_price)}</strong></td><td>{formatLKR(t.premium_price)}</td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={addType} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Add Tailoring Type under {c.code}</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Type Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Tuxedo Jacket" /></div>
            <div className="hot-field"><label>Starting (LKR)</label><input type="number" value={form.startingPrice} onChange={(e) => setForm({ ...form, startingPrice: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Standard (LKR)</label><input type="number" value={form.standardPrice} onChange={(e) => setForm({ ...form, standardPrice: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Premium (LKR)</label><input type="number" value={form.premiumPrice} onChange={(e) => setForm({ ...form, premiumPrice: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Express Add-on</label><input type="number" value={form.expressSurcharge} onChange={(e) => setForm({ ...form, expressSurcharge: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><Plus size={14} /> Add Tailoring Type</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- 5. INTERACTIVE SERVICE CATALOGUE & PRICE CALCULATOR ----------------
export function ServiceCatalogueScreen() {
  const [cats, setCats] = useState([]);
  const [types, setTypes] = useState([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [tier, setTier] = useState('standard');
  const [designCharge, setDesignCharge] = useState(3000);
  const [fabricCharge, setFabricCharge] = useState(5000);
  const [customCharge, setCustomCharge] = useState(2000);
  const [express, setExpress] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [qty, setQty] = useState(1);
  const [calc, setCalc] = useState(null);

  useEffect(() => {
    api.get('/api/service-catalogue/categories').then((d) => { setCats(d.categories || []); if (d.categories?.[0]) setSelectedCat(d.categories[0].id); }).catch(() => {});
    api.get('/api/service-catalogue/types').then((d) => { setTypes(d.types || []); }).catch(() => {});
  }, []);

  const filteredTypes = types.filter((t) => !selectedCat || t.category_id === selectedCat);
  useEffect(() => { if (filteredTypes.length > 0 && !filteredTypes.some((t) => t.id === selectedType)) setSelectedType(filteredTypes[0].id); }, [selectedCat, types]);

  async function calculate() {
    if (!selectedType) return;
    const res = await api.post('/api/service-catalogue/calculate-price', { typeId: selectedType, tier, designCharge, fabricCharge, customisationCharge: customCharge, express, discount, quantity: qty });
    setCalc(res);
  }
  useEffect(() => { if (selectedType) calculate(); }, [selectedType, tier, designCharge, fabricCharge, customCharge, express, discount, qty]);

  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader title="Central Service Catalogue & Price Calculator" subtitle="Select Category → Tailoring Type → Add-ons to compute transparent multi-component tailoring price" />
      <div className="hot-grid-2">
        <div className="hot-card">
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>1. Tailoring Category</label><select value={selectedCat} onChange={(e) => setSelectedCat(e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.category_no} — {c.name}</option>)}</select></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>2. Tailoring Type</label><select value={selectedType} onChange={(e) => setSelectedType(e.target.value)}>{filteredTypes.map((t) => <option key={t.id} value={t.id}>{t.type_no} — {t.name} ({formatLKR(t.starting_price)}+)</option>)}</select></div>
            <div className="hot-field"><label>Pricing Tier</label><select value={tier} onChange={(e) => setTier(e.target.value)}><option value="starting">Starting</option><option value="standard">Standard</option><option value="premium">Premium</option></select></div>
            <div className="hot-field"><label>Quantity</label><input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
            <div className="hot-field"><label>Design Charge (LKR)</label><input type="number" min={0} value={designCharge} onChange={(e) => setDesignCharge(Number(e.target.value))} /></div>
            <div className="hot-field"><label>Fabric Upgrade (LKR)</label><input type="number" min={0} value={fabricCharge} onChange={(e) => setFabricCharge(Number(e.target.value))} /></div>
            <div className="hot-field"><label>Customisation (LKR)</label><input type="number" min={0} value={customCharge} onChange={(e) => setCustomCharge(Number(e.target.value))} /></div>
            <div className="hot-field"><label>Discount (LKR)</label><input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} /></div>
            <label style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', cursor: 'pointer' }}><input type="checkbox" checked={express} onChange={(e) => setExpress(e.target.checked)} /> Express 48–72h Tailoring Service</label>
          </div>
        </div>
        <div className="hot-card" style={{ background: '#FAF8F2', borderTop: '4px solid #C49A3A' }}>
          <h3 style={{ marginTop: 0 }}>Live Price Breakdown</h3>
          {calc ? (
            <>
              <div style={{ fontSize: '0.78rem', color: '#9B7520', fontWeight: 700, marginBottom: '0.7rem' }}>{calc.categoryNo} • {calc.typeNo} — {calc.typeName}</div>
              <div className="pos-summary-line"><span>Base Tailoring Price</span><strong>{formatLKR(calc.breakdown.basePrice)}</strong></div>
              <div className="pos-summary-line"><span>Design Charge</span><span>+{formatLKR(calc.breakdown.designCharge)}</span></div>
              <div className="pos-summary-line"><span>Special Fabric Charge</span><span>+{formatLKR(calc.breakdown.fabricCharge)}</span></div>
              <div className="pos-summary-line"><span>Customisation Charge</span><span>+{formatLKR(calc.breakdown.customisationCharge)}</span></div>
              <div className="pos-summary-line"><span>Express Service Charge</span><span>+{formatLKR(calc.breakdown.expressCharge)}</span></div>
              <div className="pos-summary-line"><span>Discount</span><span>−{formatLKR(calc.breakdown.discount)}</span></div>
              <div className="pos-summary-total"><span>Final Price (×{calc.breakdown.quantity})</span><span>{formatLKR(calc.breakdown.finalPrice)}</span></div>
            </>
          ) : <div>Select a tailoring type.</div>}
        </div>
      </div>
    </div>
  );
}

// ---------------- 6. TYPES REGISTER, PRICE LISTS, RULES & HISTORY ----------------
export function TailoringTypesScreen() {
  const [types, setTypes] = useState([]);
  const [scanCode, setScanCode] = useState('');
  useEffect(() => { api.get('/api/service-catalogue/types').then((d) => setTypes(d.types || [])).catch(() => {}); }, []);
  const visible = scanCode.trim()
    ? types.filter((t) => `${t.digital_code || ''} ${t.type_no} ${t.name} ${t.category_code}`.toLowerCase().includes(scanCode.trim().toLowerCase()))
    : types;
  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader title="All Tailoring Types" subtitle="Unique 12-digit digital codes (e.g. 852058526594) ready for scanner/numpad lookup" />
      <div className="hot-card" style={{ marginBottom: '0.8rem', display: 'flex', gap: '0.5rem' }}>
        <input className="hot-input" style={{ maxWidth: 360, fontFamily: "'Courier New', monospace", letterSpacing: '0.06em' }} placeholder="Scan or enter 12-digit digital code (e.g. 852058526594)..." value={scanCode} onChange={(e) => setScanCode(e.target.value)} />
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}><table className="hot-table"><thead><tr><th>Digital Code (12d)</th><th>Type #</th><th>Category</th><th>Tailoring Type</th><th>Starting</th><th>Standard</th><th>Premium</th><th>Express</th><th>Days</th></tr></thead><tbody>{visible.map((t) => <tr key={t.id}><td><code style={{ fontWeight: 800, letterSpacing: '0.06em', background: '#FAF3DF', padding: '0.15rem 0.4rem', borderRadius: 5 }}>{t.digital_code}</code></td><td><strong>{t.type_no}</strong></td><td>{t.category_no} ({t.category_code})</td><td><strong>{t.name}</strong></td><td>{formatLKR(t.starting_price)}</td><td><strong>{formatLKR(t.standard_price)}</strong></td><td>{formatLKR(t.premium_price)}</td><td>+{formatLKR(t.express_surcharge)}</td><td>{t.production_days}d</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function PriceListsScreen() {
  const [lists, setLists] = useState([]);
  useEffect(() => { api.get('/api/service-catalogue/price-lists').then((d) => setLists(d.priceLists || [])).catch(() => {}); }, []);
  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader title="Price Lists" subtitle="Standard, Premium, Corporate, Branch & Seasonal tariff adjustments" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Price List</th><th>Type</th><th>Adjustment</th><th>Branch</th><th>Effective From</th><th>Status</th></tr></thead><tbody>{lists.map((l) => <tr key={l.id}><td><strong>{l.code}</strong></td><td>{l.name}</td><td>{l.list_type}</td><td><strong>{l.adjustment_pct > 0 ? `+${l.adjustment_pct}%` : `${l.adjustment_pct}%`}</strong></td><td>{l.branch_name}</td><td>{l.effective_from}</td><td><StatusBadge status={l.status} /></td></tr>)}</tbody></table></div>
    </div>
  );
}

export function CustomPricingRulesScreen() {
  const [rules, setRules] = useState([]);
  useEffect(() => { api.get('/api/service-catalogue/pricing-rules').then((d) => setRules(d.rules || [])).catch(() => {}); }, []);
  return (
    <div>
      <ServiceCatalogueNav />
      <PageHeader title="Custom Pricing & Surcharge Rules" subtitle="Standard add-on components for design, fabric, customisation & express service" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Rule Name</th><th>Component</th><th>Default Charge</th><th>Description</th></tr></thead><tbody>{rules.map((r) => <tr key={r.id}><td><strong>{r.code}</strong></td><td><strong>{r.name}</strong></td><td>{r.component_type}</td><td><strong>{formatLKR(r.charge_lkr)}</strong></td><td>{r.description}</td></tr>)}</tbody></table></div>
    </div>
  );
}
