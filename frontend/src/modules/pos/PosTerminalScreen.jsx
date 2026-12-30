import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CreditCard,
  History,
  Keyboard,
  Maximize2,
  Minimize2,
  PauseCircle,
  PlayCircle,
  Plus,
  Scissors,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { useRouter } from '../../router';
import PosNav from './PosNav';
import { PosKeyboard, PosNumpad } from './PosTouchInput';
import './pos.css';

const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

export default function PosTerminalScreen() {
  const { navigate } = useRouter();
  const searchRef = useRef(null);

  const [catalog, setCatalog] = useState({ designs: [], services: [], taxes: [], discounts: [], customers: [], orders: [], measurements: [] });
  const [registerInfo, setRegisterInfo] = useState({ openShift: null });
  const [heldSales, setHeldSales] = useState([]);
  const [clock, setClock] = useState(new Date());
  const [fullscreen, setFullscreen] = useState(false);

  // Filters & Mode
  const [saleMode, setSaleMode] = useState('Ready-Made'); // Ready-Made | Bespoke
  const [selectedGroup, setSelectedGroup] = useState('ALL'); // ALL | For Him | For Her | Services | FAV
  const [selectedCat, setSelectedCat] = useState('');
  const [query, setQuery] = useState('');
  const [favs, setFavs] = useState(() => {
    try { return JSON.parse(localStorage.getItem('hot_pos_favs') || '[]'); } catch { return []; }
  });

  // Customer & Live Preview
  const [customerId, setCustomerId] = useState('');
  const [cusPreview, setCusPreview] = useState(null);
  const [growthCtx, setGrowthCtx] = useState({ activePromos: [], member: null, membership: null, openTickets: [], rewards: [] });
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [applyMemberPerk, setApplyMemberPerk] = useState(false);
  const [evalResult, setEvalResult] = useState(null);

  // Cart & Pricing
  const [cart, setCart] = useState([]);
  const [discountRuleId, setDiscountRuleId] = useState('');
  const [manualDiscount, setManualDiscount] = useState('');
  const [taxRuleId, setTaxRuleId] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [notes, setNotes] = useState('');

  // Modals
  const [bespokeOpen, setBespokeOpen] = useState(false);
  const [bespokeForm, setBespokeForm] = useState({
    garmentCategory: 'For Him', garmentType: 'Formal Suit (2-Piece)', designId: '', measurementId: '',
    fabric: 'Super 120s Wool', color: 'Midnight Navy', fit: 'Tailored Fit',
    lapel: 'Notch Lapel', cuff: '2-Button Classic', lining: 'Bemberg Gold Cupro',
    dueDate: '2027-01-12', price: 45000, quantity: 1, instructions: '',
  });
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [customItem, setCustomItem] = useState({ name: '', category: 'Custom Tailoring', price: '', qty: 1 });
  const [newCusOpen, setNewCusOpen] = useState(false);
  const [newCus, setNewCus] = useState({ fullName: '', phone: '', email: '', gender: 'Men' });

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  // On-screen Numpad & Touch Keyboard
  const [numpadOpen, setNumpadOpen] = useState(false);
  const [numTarget, setNumTarget] = useState('invDisc'); // qty | itemDisc | invDisc | delivery
  const [selectedCartIdx, setSelectedCartIdx] = useState(0);
  const [kbOpen, setKbOpen] = useState(false);
  const [kbTarget, setKbTarget] = useState('search'); // search | notes

  async function loadAll() {
    const [cat, held, reg] = await Promise.all([
      api.get('/api/pos/catalog'),
      api.get('/api/pos/held-sales'),
      api.get('/api/pos/register'),
    ]);
    setCatalog(cat);
    setHeldSales(held.heldSales || []);
    setRegisterInfo(reg);
    const defTax = (cat.taxes || []).find((t) => t.is_default === 1);
    if (defTax && !taxRuleId) setTaxRuleId(defTax.id);
    if (!customerId && cat.customers?.[0]?.id) setCustomerId(cat.customers[0].id);
  }

  useEffect(() => {
    loadAll().catch((e) => setErr(e.message));
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load live customer preview + growth context whenever customer changes
  useEffect(() => {
    setAppliedPromo(null);
    setApplyMemberPerk(false);
    setEvalResult(null);
    if (!customerId) {
      setCusPreview(null);
      setGrowthCtx({ activePromos: [], member: null, membership: null, openTickets: [], rewards: [] });
      return;
    }
    api.get(`/api/pos/customer-preview/${customerId}`).then(setCusPreview).catch(() => setCusPreview(null));
    api.get(`/api/growth/pos-context/${customerId}`).then(setGrowthCtx).catch(() => setGrowthCtx({ activePromos: [], member: null, membership: null, openTickets: [], rewards: [] }));
  }, [customerId]);

  // Keyboard shortcuts: F2 focus search, F8 hold sale, F9 checkout
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F2') { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === 'F8') { e.preventDefault(); if (cart.length > 0) holdSale(); }
      else if (e.key === 'F9') { e.preventDefault(); if (cart.length > 0) checkoutToSplitScreen(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cart, customerId]);

  const allItems = useMemo(() => [
    ...(catalog.designs || []).map((d) => ({ ...d, group: d.audience })),
    ...(catalog.services || []).map((s) => ({ ...s, group: 'Services' })),
  ], [catalog]);

  const subCategories = useMemo(() => {
    const pool = selectedGroup === 'ALL' || selectedGroup === 'FAV' ? allItems : allItems.filter((i) => i.group === selectedGroup);
    return [...new Set(pool.map((i) => i.category).filter(Boolean))];
  }, [allItems, selectedGroup]);

  const visibleItems = useMemo(() => {
    let list = allItems;
    if (selectedGroup === 'FAV') list = list.filter((i) => favs.includes(i.id));
    else if (selectedGroup !== 'ALL') list = list.filter((i) => i.group === selectedGroup);
    if (selectedCat) list = list.filter((i) => i.category === selectedCat);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((i) => `${i.name} ${i.code || ''} ${i.category || ''} ${i.fabric || ''}`.toLowerCase().includes(q));
    return list;
  }, [allItems, selectedGroup, selectedCat, query, favs]);

  function toggleFav(id, e) {
    e.stopPropagation();
    const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
    setFavs(next);
    try { localStorage.setItem('hot_pos_favs', JSON.stringify(next)); } catch { /* ignore */ }
  }

  function addToCart(item) {
    setErr('');
    if (saleMode === 'Bespoke' && item.group !== 'Services') {
      setBespokeForm((f) => ({
        ...f,
        garmentCategory: item.audience || 'For Him',
        garmentType: item.name,
        designId: item.id,
        fabric: item.fabric || f.fabric,
        price: Number(item.price || 0),
      }));
      setBespokeOpen(true);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.code === item.code && !c.isCustom);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, {
        code: item.code || 'SKU',
        name: item.name,
        category: item.category || 'Garment',
        price: Number(item.price || 0),
        qty: 1,
        discount: 0,
        notes: '',
        designId: item.group !== 'Services' ? item.id : null,
      }];
    });
  }

  async function submitBespokeOrder(e) {
    e.preventDefault();
    if (!customerId) return setErr('Select a customer before creating a bespoke order.');
    setErr('');
    try {
      const res = await api.post('/api/pos/bespoke-order', { ...bespokeForm, customerId });
      setCart((prev) => [...prev, res.cartItem]);
      setBespokeOpen(false);
      setMsg(`Bespoke Order ${res.order.order_no} created & linked to Production (${res.productionCode})!`);
    } catch (ex) { setErr(ex.message); }
  }

  const selectedDiscountRule = (catalog.discounts || []).find((d) => d.id === discountRuleId) || null;
  const selectedTaxRule = (catalog.taxes || []).find((t) => t.id === taxRuleId) || null;

  const summary = useMemo(() => {
    const subtotal = r2(cart.reduce((s, it) => s + Number(it.qty || 1) * Number(it.price || 0), 0));
    const itemDisc = r2(cart.reduce((s, it) => s + Math.min(Number(it.qty || 1) * Number(it.price || 0), Number(it.discount || 0)), 0));
    const afterItem = r2(Math.max(0, subtotal - itemDisc));
    let invDisc = 0;
    if (manualDiscount !== '') invDisc = Math.min(afterItem, Math.max(0, r2(manualDiscount)));
    else if (selectedDiscountRule && afterItem >= Number(selectedDiscountRule.min_order_amount || 0)) {
      invDisc = selectedDiscountRule.discount_type === 'Percentage' ? r2((afterItem * Number(selectedDiscountRule.value)) / 100) : r2(selectedDiscountRule.value);
      if (Number(selectedDiscountRule.max_discount_amount || 0) > 0) invDisc = Math.min(invDisc, Number(selectedDiscountRule.max_discount_amount));
      invDisc = Math.min(afterItem, invDisc);
    }
    const taxableBase = r2(Math.max(0, afterItem - invDisc));
    const rate = selectedTaxRule ? Number(selectedTaxRule.rate || 0) : 0;
    const inclusive = selectedTaxRule ? Number(selectedTaxRule.is_inclusive || 0) : 0;
    const tax = inclusive ? r2(taxableBase - (rate > 0 ? r2(taxableBase / (1 + rate / 100)) : taxableBase)) : r2((taxableBase * rate) / 100);
    const delChg = Math.max(0, r2(deliveryCharge));
    const grandTotal = inclusive ? r2(taxableBase + delChg) : r2(taxableBase + tax + delChg);
    return { subtotal, itemDisc, invDisc, tax, rate, inclusive, delChg, grandTotal };
  }, [cart, selectedDiscountRule, manualDiscount, selectedTaxRule, deliveryCharge]);

  const cartSubtotal = useMemo(() => r2(cart.reduce((s, it) => s + Number(it.qty || 1) * Number(it.price || 0), 0)), [cart]);

  const eligiblePromos = useMemo(() => {
    return (growthCtx.activePromos || []).filter((p) => cartSubtotal >= Number(p.min_purchase || 0));
  }, [growthCtx.activePromos, cartSubtotal]);

  function applyPromoCampaign(promo) {
    if (!promo) return;
    const base = Math.max(0, cartSubtotal - r2(cart.reduce((s, it) => s + Math.min(Number(it.qty || 1) * Number(it.price || 0), Number(it.discount || 0)), 0)));
    let disc = 0;
    if (String(promo.campaign_type || '').toLowerCase().includes('percent')) {
      disc = r2((base * Number(promo.discount_value || 0)) / 100);
    } else {
      disc = r2(promo.discount_value || 0);
    }
    if (Number(promo.max_discount || 0) > 0) disc = Math.min(disc, Number(promo.max_discount));
    disc = Math.min(base, disc);
    // Do not combine incompatible non-stackable offers
    if (!promo.is_stackable) {
      setDiscountRuleId('');
    }
    setManualDiscount(String(disc));
    setAppliedPromo(promo);
    setNotes((prev) => {
      const tag = `[Promo: ${promo.code} - ${formatLKR(disc)}]`;
      return prev.includes(promo.code) ? prev : `${prev ? `${prev} ` : ''}${tag}`;
    });
    setMsg(`Applied promotion ${promo.code} (${promo.name}): −${formatLKR(disc)}${promo.is_stackable ? '' : ' (non-stackable; replaced rule discount)'}`);
  }

  function clearAppliedPromo() {
    setAppliedPromo(null);
    setApplyMemberPerk(false);
    setEvalResult(null);
    setManualDiscount('');
  }

  async function validateWithEngagementEngine() {
    setErr('');
    try {
      const res = await api.post('/api/engagement/evaluate', {
        customerId,
        subtotal: cartSubtotal,
        promoId: appliedPromo?.id || null,
        couponCode: couponInput.trim(),
        applyMembership: applyMemberPerk,
      });
      setEvalResult(res);
      if (res.totalDiscount > 0) {
        setDiscountRuleId('');
        setManualDiscount(String(res.totalDiscount));
        setMsg(`Engagement Engine validated ${formatLKR(res.totalDiscount)} total discount.`);
      }
    } catch (ex) { setErr(ex.message); }
  }

  async function holdSale() {
    if (cart.length === 0) return setErr('Cart is empty.');
    try {
      const res = await api.post('/api/pos/held-sales', {
        customerId,
        customerName: cusPreview?.customer?.full_name || 'Walk-in',
        cart,
        billing: { discountRuleId, taxRuleId, deliveryCharge, notes },
        notes: `${cart.length} item(s) • ${formatLKR(summary.grandTotal)}`,
      });
      setCart([]);
      setMsg(`Held sale saved as ${res.heldSale.hold_no}. Retrieve anytime from Held Sales.`);
      loadAll();
    } catch (ex) { setErr(ex.message); }
  }

  async function createInvoice({ saveAsDraft = false, goCheckout = false } = {}) {
    if (!customerId) return setErr('Please select a customer.');
    if (cart.length === 0) return setErr('Add at least one garment or service.');
    setSaving(true); setErr('');
    try {
      const linkedOrder = cart.find((c) => c.orderId)?.orderId || null;
      const res = await api.post('/api/pos/invoices', {
        customerId,
        orderId: linkedOrder,
        invoiceType: saleMode === 'Bespoke' || linkedOrder ? 'Bespoke Order' : 'POS Sale',
        items: cart,
        invoiceDiscount: summary.invDisc,
        discountRuleId: discountRuleId || null,
        taxRuleId: taxRuleId || 'none',
        deliveryCharge: summary.delChg,
        notes,
        saveAsDraft,
      });
      setCart([]); setNotes(''); setManualDiscount(''); setDiscountRuleId(''); setAppliedPromo(null);
      if (goCheckout) navigate(`/pos/checkout/${res.invoice.id}`);
      else navigate(`/pos/invoices/${res.invoice.id}`);
    } catch (ex) { setErr(ex.message); } finally { setSaving(false); }
  }

  function checkoutToSplitScreen() {
    return createInvoice({ saveAsDraft: false, goCheckout: true });
  }

  async function handleQuickCustomer(e) {
    e.preventDefault();
    try {
      const res = await api.post('/api/customers', newCus);
      setNewCusOpen(false);
      setNewCus({ fullName: '', phone: '', email: '', gender: 'Men' });
      await loadAll();
      setCustomerId(res.customer.id);
      setMsg(`Customer ${res.customer.full_name} registered & selected.`);
    } catch (ex) { setErr(ex.message); }
  }

  const openShift = registerInfo.openShift;

  return (
    <div className={`apos-root ${fullscreen ? 'fullscreen' : ''}`}>
      {!fullscreen && <PosNav />}

      {/* Compact Luxury POS Status Bar */}
      <div className="apos-topbar no-print">
        <div className="apos-brand-cluster">
          <BrandLogo size={34} />
          <div>
            <div className="apos-brand-title">HOUSE OF TAILORS</div>
            <div className="apos-brand-sub">Advanced POS Terminal • Since 1977</div>
          </div>
        </div>

        <div className="apos-status-strip">
          <span className={`apos-pill ${openShift ? 'open' : 'closed'}`}>
            <span className="apos-dot" />
            {openShift ? `Register Open (${openShift.shift_no})` : 'Register Closed'}
          </span>
          <span className="apos-pill">Nugegoda Flagship</span>
          <span className="apos-pill">{clock.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
        </div>

        <div className="apos-top-actions">
          <button type="button" className={`apos-top-btn ${numpadOpen ? 'gold' : ''}`} onClick={() => { setNumpadOpen((v) => !v); setKbOpen(false); }}>
            <Calculator size={13} /> Numpad
          </button>
          <button type="button" className={`apos-top-btn ${kbOpen ? 'gold' : ''}`} onClick={() => { setKbOpen((v) => !v); setNumpadOpen(false); }}>
            <Keyboard size={13} /> Keyboard
          </button>
          <button type="button" className="apos-top-btn" onClick={holdSale} title="F8"><PauseCircle size={13} /> Hold</button>
          <button type="button" className="apos-top-btn" onClick={() => navigate('/pos/held-sales')}><PlayCircle size={13} /> Held ({heldSales.length})</button>
          <button type="button" className="apos-top-btn" onClick={() => navigate('/pos/history')}><History size={13} /> History</button>
          <button type="button" className="apos-top-btn gold" onClick={() => setFullscreen((f) => !f)}>
            {fullscreen ? <><Minimize2 size={13} /> Exit</> : <><Maximize2 size={13} /> Full Screen</>}
          </button>
        </div>
      </div>

      {err && <div className="hot-alert-error">{err}</div>}
      {msg && <div className="hot-alert-success">{msg}</div>}

      {/* 3-Column Retail Checkout */}
      <div className="apos-grid">
        {/* LEFT RAIL: Mode + Categories */}
        <aside className="apos-cat-rail">
          <div className="apos-mode-switch">
            <button type="button" className={`apos-mode-btn ${saleMode === 'Ready-Made' ? 'active' : ''}`} onClick={() => setSaleMode('Ready-Made')}>
              Ready-Made
            </button>
            <button type="button" className={`apos-mode-btn ${saleMode === 'Bespoke' ? 'active' : ''}`} onClick={() => setSaleMode('Bespoke')}>
              Bespoke
            </button>
          </div>

          <button type="button" className="btn-gold btn-sm" style={{ justifyContent: 'center', marginBottom: '0.4rem' }} onClick={() => setBespokeOpen(true)}>
            <Scissors size={13} /> New Bespoke Order
          </button>

          <div className="apos-rail-label">Collections</div>
          {[
            { id: 'ALL', label: 'All Products', count: allItems.length },
            { id: 'For Him', label: 'For Him', count: allItems.filter((i) => i.group === 'For Him').length },
            { id: 'For Her', label: 'For Her', count: allItems.filter((i) => i.group === 'For Her').length },
            { id: 'Services', label: 'Tailoring Services', count: allItems.filter((i) => i.group === 'Services').length },
            { id: 'FAV', label: '★ Favourites', count: favs.length },
          ].map((g) => (
            <button key={g.id} type="button" className={`apos-rail-btn ${selectedGroup === g.id && !selectedCat ? 'active' : ''}`} onClick={() => { setSelectedGroup(g.id); setSelectedCat(''); }}>
              <span>{g.label}</span>
              <span className="apos-rail-count">{g.count}</span>
            </button>
          ))}

          <div className="apos-rail-label">Categories</div>
          {subCategories.map((cat) => (
            <button key={cat} type="button" className={`apos-rail-btn ${selectedCat === cat ? 'active' : ''}`} onClick={() => setSelectedCat(cat)}>
              <span>{cat}</span>
            </button>
          ))}
        </aside>

        {/* CENTRE: Visual Garment & Service Catalogue */}
        <section className="apos-catalog-pane">
          <div className="apos-search-bar">
            <div className="apos-search-input-wrap">
              <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#6B6A65' }} />
              <input ref={searchRef} value={query} onFocus={() => setKbTarget('search')} onChange={(e) => setQuery(e.target.value)} placeholder="Search garments, SKU, barcode or fabric... (F2)" />
            </div>
            <button type="button" className="btn-outline btn-sm" onClick={() => { setKbTarget('search'); setKbOpen(true); setNumpadOpen(false); }} title="On-Screen Keyboard">
              <Keyboard size={13} />
            </button>
            <button type="button" className="btn-outline btn-sm" onClick={() => setCustomItemOpen(true)}>
              <Plus size={13} /> Custom Item
            </button>
          </div>

          <div style={{ fontSize: '0.73rem', color: '#6B6A65', display: 'flex', justifyContent: 'space-between' }}>
            <span>Showing <strong>{visibleItems.length}</strong> items • Mode: <strong style={{ color: '#9B7520' }}>{saleMode}</strong></span>
            <span>Shortcuts: <strong>F2</strong> Search • <strong>F8</strong> Hold • <strong>F9</strong> Checkout</span>
          </div>

          <div className="apos-product-grid">
            {visibleItems.map((item) => {
              const isFav = favs.includes(item.id);
              const mediaCls = item.group === 'For Her' ? 'her' : item.group === 'Services' ? 'svc' : '';
              return (
                <div key={item.id} className="apos-pcard" onClick={() => addToCart(item)}>
                  <div className={`apos-pcard-media ${mediaCls}`}>
                    {item.image ? (
                      <img src={item.image} alt={item.name} />
                    ) : (
                      <>
                        <Sparkles size={18} style={{ opacity: 0.75, marginBottom: 4 }} />
                        <span style={{ fontSize: '0.68rem', letterSpacing: '0.09em', fontWeight: 700, textTransform: 'uppercase', textAlign: 'center' }}>
                          {item.category?.slice(0, 16)}
                        </span>
                      </>
                    )}
                    <span className="apos-sku-badge">{item.code || 'SKU'}</span>
                    <button type="button" className="apos-fav-btn" onClick={(e) => toggleFav(item.id, e)} aria-label="Favourite">
                      <Star size={13} color="#C49A3A" fill={isFav ? '#C49A3A' : 'none'} />
                    </button>
                  </div>
                  <div className="apos-pcard-body">
                    <div className="apos-pcard-cat">{item.category}</div>
                    <div className="apos-pcard-name">{item.name}</div>
                    <div className="apos-pcard-meta">{item.fabric || (item.group === 'Services' ? 'Tailoring Service' : 'Bespoke Option')}</div>
                    <div className="apos-pcard-foot">
                      <span className="apos-pcard-price">{formatLKR(item.price)}</span>
                      <button type="button" className="apos-add-pill">{saleMode === 'Bespoke' && item.group !== 'Services' ? 'Customize' : '+ Add'}</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT: Sticky Customer Preview & Live Cart */}
        <aside className="apos-cart-pane">
          <div className="apos-customer-box">
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} style={{ flex: 1, padding: '0.4rem', borderRadius: 7, border: '1px solid #DDD7C9', fontSize: '0.8rem', fontWeight: 600 }}>
                <option value="">Select Customer...</option>
                {(catalog.customers || []).map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}
              </select>
              <button type="button" className="btn-outline btn-sm" onClick={() => setNewCusOpen(true)} title="Add New Customer"><UserPlus size={13} /></button>
            </div>
            {cusPreview && (
              <div className="apos-customer-metrics">
                <div><div style={{ color: '#7D786E' }}>Balance Due</div><strong style={{ color: cusPreview.stats.outstandingBalance > 0 ? '#B42318' : '#1F7A2B' }}>{formatLKR(cusPreview.stats.outstandingBalance)}</strong></div>
                <div><div style={{ color: '#7D786E' }}>Advance Avail.</div><strong style={{ color: '#9B7520' }}>{formatLKR(cusPreview.stats.advanceTotal)}</strong></div>
                <div>
                  <div style={{ color: '#7D786E' }}>Loyalty {growthCtx.member?.tier_name ? `(${growthCtx.member.tier_name})` : ''}</div>
                  <strong>{growthCtx.member ? `${growthCtx.member.points_balance} pts` : `${cusPreview.customer.loyalty_points || 0} pts`}</strong>
                </div>
              </div>
            )}
            {customerId && (
              <div style={{ marginTop: '0.45rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {growthCtx.membership && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', background: '#171717', color: '#F4ECE0', border: '1px solid #C49A3A', borderRadius: 6, padding: '0.28rem 0.5rem' }}>
                    <span>
                      <strong style={{ color: '#C49A3A' }}>{growthCtx.membership.tier_name} Member</strong>
                      {' • '}
                      {growthCtx.membership.discount_pct}% perk
                    </span>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.67rem', cursor: 'pointer' }}>
                        <input type="checkbox" checked={applyMemberPerk} onChange={(e) => setApplyMemberPerk(e.target.checked)} />
                        Apply
                      </label>
                      <button type="button" onClick={() => navigate(`/membership/members/${growthCtx.membership.id}`)} style={{ background: 'none', border: 0, color: '#C49A3A', fontWeight: 700, cursor: 'pointer', fontSize: '0.68rem', padding: 0 }}>Card</button>
                    </div>
                  </div>
                )}

                {growthCtx.member && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', background: '#FDF8EC', border: '1px solid #E8D5A3', borderRadius: 6, padding: '0.28rem 0.5rem' }}>
                    <span>
                      <strong style={{ color: '#9B7520' }}>Loyalty: {growthCtx.member.points_balance} pts</strong>
                      {' • '}
                      {growthCtx.rewards?.filter((r) => growthCtx.member.points_balance >= r.points_required).length || 0} reward(s)
                    </span>
                    <button type="button" onClick={() => navigate(`/loyalty/members/${customerId}`)} style={{ background: 'none', border: 0, color: '#9B7520', fontWeight: 700, cursor: 'pointer', fontSize: '0.7rem', padding: 0 }}>View</button>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 4 }}>
                  <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon (e.g. HOTNY10)" style={{ flex: 1, padding: '0.24rem 0.42rem', border: '1px solid #DDD8CE', borderRadius: 5, fontSize: '0.7rem' }} />
                  <button type="button" onClick={validateWithEngagementEngine} disabled={cart.length === 0} style={{ padding: '0.24rem 0.5rem', borderRadius: 5, border: '1px solid #C49A3A', background: '#FAF3DF', color: '#8A6510', fontSize: '0.68rem', fontWeight: 700, cursor: cart.length > 0 ? 'pointer' : 'not-allowed' }}>
                    Validate
                  </button>
                </div>

                {evalResult?.warnings?.length > 0 && (
                  <div style={{ fontSize: '0.67rem', color: '#B42318', background: '#FEF3F2', border: '1px solid #FECDCA', borderRadius: 5, padding: '0.24rem 0.45rem' }}>
                    {evalResult.warnings.map((w, i) => <div key={i}>• {w}</div>)}
                  </div>
                )}

                {growthCtx.activePromos?.length > 0 && (
                  <div style={{ background: '#F8F7F3', border: '1px solid #E5E0D5', borderRadius: 6, padding: '0.35rem 0.48rem', fontSize: '0.71rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                      <strong style={{ color: '#171717' }}>
                        Available Promotions ({eligiblePromos.length} eligible)
                      </strong>
                      {appliedPromo && (
                        <button type="button" onClick={clearAppliedPromo} style={{ background: 'none', border: 0, color: '#B42318', fontSize: '0.68rem', cursor: 'pointer', fontWeight: 700, padding: 0 }}>
                          Remove {appliedPromo.code}
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.22rem' }}>
                      {growthCtx.activePromos.slice(0, 3).map((p) => {
                        const eligible = cartSubtotal >= Number(p.min_purchase || 0);
                        const isApplied = appliedPromo?.id === p.id;
                        return (
                          <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, opacity: eligible ? 1 : 0.6 }}>
                            <div style={{ minWidth: 0 }}>
                              <strong style={{ color: isApplied ? '#1F7A2B' : '#9B7520' }}>{p.code}</strong>
                              <span style={{ color: '#5D5B55' }}>
                                {' '}({String(p.campaign_type || '').toLowerCase().includes('percent') ? `${p.discount_value}%` : formatLKR(p.discount_value)})
                                {!eligible && Number(p.min_purchase) > 0 ? ` • min ${formatLKR(p.min_purchase)}` : ''}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={!eligible || cart.length === 0}
                              onClick={() => applyPromoCampaign(p)}
                              style={{ padding: '0.12rem 0.42rem', borderRadius: 4, border: `1px solid ${isApplied ? '#1F7A2B' : '#C49A3A'}`, background: isApplied ? '#EAF6EC' : '#FFFFFF', color: isApplied ? '#1F7A2B' : '#9B7520', fontSize: '0.66rem', fontWeight: 700, cursor: eligible && cart.length > 0 ? 'pointer' : 'not-allowed' }}
                            >
                              {isApplied ? 'Applied' : 'Apply'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {growthCtx.openTickets?.length > 0 ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.71rem', background: '#FEF3F2', border: '1px solid #FECDCA', color: '#B42318', borderRadius: 6, padding: '0.26rem 0.5rem' }}>
                    <span><strong>{growthCtx.openTickets.length} Open Ticket{growthCtx.openTickets.length > 1 ? 's' : ''}:</strong> {growthCtx.openTickets[0].ticket_no}</span>
                    <button type="button" onClick={() => navigate(`/support/tickets/${growthCtx.openTickets[0].id}`)} style={{ background: 'none', border: 0, color: '#B42318', fontWeight: 700, cursor: 'pointer', fontSize: '0.69rem', padding: 0, textDecoration: 'underline' }}>Open</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="button" onClick={() => navigate('/support/create')} style={{ background: 'none', border: 0, color: '#6B6A65', fontSize: '0.68rem', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>+ Log Support Ticket</button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 5 }}><ShoppingBag size={15} /> Current Cart ({cart.length})</strong>
            {cart.length > 0 && <button type="button" className="btn-outline btn-sm" onClick={() => setCart([])}>Clear</button>}
          </div>

          <div className="apos-cart-list">
            {cart.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.8rem 0.5rem', color: '#7D786E', fontSize: '0.82rem' }}>
                Tap garments or services to add to cart
              </div>
            ) : cart.map((it, idx) => (
              <div key={`${it.code}-${idx}`} className={`apos-cart-item ${selectedCartIdx === idx && numpadOpen ? 'selected' : ''}`} onClick={() => setSelectedCartIdx(idx)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{it.name}</div>
                    <div style={{ fontSize: '0.68rem', color: '#6B6A65' }}>{it.code} • {formatLKR(it.price)} ea</div>
                  </div>
                  <button type="button" style={{ background: 'none', border: 0, cursor: 'pointer', color: '#B42318' }} onClick={(e) => { e.stopPropagation(); setCart((p) => p.filter((_, i) => i !== idx)); }}><Trash2 size={13} /></button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <div className="apos-qty-stepper">
                    <button type="button" onClick={(e) => { e.stopPropagation(); setCart((p) => p.map((r, i) => (i === idx ? { ...r, qty: Math.max(1, r.qty - 1) } : r))); }}>−</button>
                    <span style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setSelectedCartIdx(idx); setNumTarget('qty'); setNumpadOpen(true); setKbOpen(false); }}>{it.qty}</span>
                    <button type="button" onClick={(e) => { e.stopPropagation(); setCart((p) => p.map((r, i) => (i === idx ? { ...r, qty: r.qty + 1 } : r))); }}>+</button>
                  </div>
                  <input type="number" min={0} placeholder="Disc." value={it.discount || ''} onFocus={() => { setSelectedCartIdx(idx); setNumTarget('itemDisc'); }} onChange={(e) => setCart((p) => p.map((r, i) => (i === idx ? { ...r, discount: Number(e.target.value || 0) } : r)))} style={{ width: 68, padding: '0.2rem 0.35rem', border: '1px solid #DDD8CE', borderRadius: 6, fontSize: '0.73rem' }} />
                  <strong style={{ fontSize: '0.82rem', color: '#171717' }}>{formatLKR(Math.max(0, it.qty * it.price - (it.discount || 0)))}</strong>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
            <select value={discountRuleId} onChange={(e) => { setDiscountRuleId(e.target.value); setManualDiscount(''); }} style={{ padding: '0.35rem', borderRadius: 7, border: '1px solid #DDD8CE', fontSize: '0.75rem' }}>
              <option value="">Promo Rule: None</option>
              {(catalog.discounts || []).map((d) => <option key={d.id} value={d.id}>{d.code} ({d.discount_type === 'Percentage' ? `${d.value}%` : d.value})</option>)}
            </select>
            <input type="number" min={0} placeholder="Manual Disc LKR" value={manualDiscount} onFocus={() => setNumTarget('invDisc')} onChange={(e) => setManualDiscount(e.target.value)} style={{ padding: '0.35rem', borderRadius: 7, border: '1px solid #DDD8CE', fontSize: '0.75rem' }} />
            <select value={taxRuleId} onChange={(e) => setTaxRuleId(e.target.value)} style={{ padding: '0.35rem', borderRadius: 7, border: '1px solid #DDD8CE', fontSize: '0.75rem' }}>
              <option value="none">No Tax (0%)</option>
              {(catalog.taxes || []).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.rate}%)</option>)}
            </select>
            <input type="number" min={0} placeholder="Delivery LKR" value={deliveryCharge || ''} onFocus={() => setNumTarget('delivery')} onChange={(e) => setDeliveryCharge(Number(e.target.value || 0))} style={{ padding: '0.35rem', borderRadius: 7, border: '1px solid #DDD8CE', fontSize: '0.75rem' }} />
          </div>
          <input
            placeholder="Order / invoice notes (tap Keyboard)..."
            value={notes}
            onFocus={() => setKbTarget('notes')}
            onChange={(e) => setNotes(e.target.value)}
            style={{ padding: '0.35rem 0.5rem', borderRadius: 7, border: '1px solid #DDD8CE', fontSize: '0.74rem' }}
          />

          <div className="apos-totals-box">
            <div className="pos-summary-line"><span>Subtotal</span><strong>{formatLKR(summary.subtotal)}</strong></div>
            <div className="pos-summary-line"><span>Discounts</span><span>− {formatLKR(summary.itemDisc + summary.invDisc)}</span></div>
            <div className="pos-summary-line"><span>Tax ({summary.rate}%)</span><span>{formatLKR(summary.tax)}</span></div>
            {summary.delChg > 0 && <div className="pos-summary-line"><span>Delivery</span><span>{formatLKR(summary.delChg)}</span></div>}
            <div className="pos-summary-total"><span>Grand Total</span><span>{formatLKR(summary.grandTotal)}</span></div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
            <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'center' }} disabled={saving} onClick={() => createInvoice({ saveAsDraft: true })}>Save Draft</button>
            <button type="button" className="btn-dark btn-sm" style={{ justifyContent: 'center' }} disabled={saving} onClick={() => createInvoice({ saveAsDraft: false })}>Unpaid Invoice</button>
          </div>
          <button type="button" className="btn-gold" style={{ width: '100%', justifyContent: 'center', padding: '0.72rem' }} disabled={saving} onClick={checkoutToSplitScreen}>
            <CreditCard size={16} /> Proceed to Split Checkout (F9)
          </button>
        </aside>
      </div>

      {/* FLOATING TOUCH NUMPAD */}
      {numpadOpen && (() => {
        const activeItem = cart[selectedCartIdx] || null;
        const effectiveTarget = (numTarget === 'qty' || numTarget === 'itemDisc') && !activeItem ? 'invDisc' : numTarget;
        const val = effectiveTarget === 'qty'
          ? String(activeItem?.qty ?? '')
          : effectiveTarget === 'itemDisc'
            ? String(activeItem?.discount || '')
            : effectiveTarget === 'delivery'
              ? (deliveryCharge ? String(deliveryCharge) : '')
              : manualDiscount;
        const setVal = (next) => {
          if (effectiveTarget === 'qty' && activeItem) {
            setCart((p) => p.map((r, i) => (i === selectedCartIdx ? { ...r, qty: next === '' ? 1 : Math.max(1, parseInt(next, 10) || 1) } : r)));
          } else if (effectiveTarget === 'itemDisc' && activeItem) {
            setCart((p) => p.map((r, i) => (i === selectedCartIdx ? { ...r, discount: next === '' ? 0 : Number(next) } : r)));
          } else if (effectiveTarget === 'delivery') {
            setDeliveryCharge(next === '' ? 0 : Number(next));
          } else {
            setManualDiscount(next);
          }
        };
        const targetLabel = effectiveTarget === 'qty'
          ? `Qty — ${activeItem?.name?.slice(0, 18) || 'Item'}`
          : effectiveTarget === 'itemDisc'
            ? `Item Disc — ${activeItem?.name?.slice(0, 14) || 'Item'}`
            : effectiveTarget === 'delivery'
              ? 'Delivery Charge (LKR)'
              : 'Manual Discount (LKR)';
        const targets = [
          ...(activeItem ? [{ id: 'qty', label: 'Item Qty' }, { id: 'itemDisc', label: 'Item Disc' }] : []),
          { id: 'invDisc', label: 'Inv Disc' },
          { id: 'delivery', label: 'Delivery' },
        ];
        const presets = effectiveTarget === 'qty'
          ? [{ label: '1', value: 1 }, { label: '2', value: 2 }, { label: '3', value: 3 }, { label: '5', value: 5 }]
          : [{ label: '+500', value: 500, additive: true }, { label: '+1K', value: 1000, additive: true }, { label: '+2K', value: 2000, additive: true }];
        return (
          <PosNumpad
            label={targetLabel}
            value={val}
            onChange={setVal}
            showDecimal={effectiveTarget !== 'qty'}
            targets={targets}
            activeTarget={effectiveTarget}
            onSelectTarget={setNumTarget}
            presets={presets}
            onClose={() => setNumpadOpen(false)}
          />
        );
      })()}

      {/* FLOATING TOUCH KEYBOARD */}
      {kbOpen && (
        <PosKeyboard
          label={kbTarget === 'notes' ? 'Invoice Notes' : 'Search Catalogue'}
          value={kbTarget === 'notes' ? notes : query}
          onChange={(v) => (kbTarget === 'notes' ? setNotes(v) : setQuery(v))}
          targets={[
            { id: 'search', label: 'Search Products' },
            { id: 'notes', label: 'Invoice Notes' },
          ]}
          activeTarget={kbTarget}
          onSelectTarget={setKbTarget}
          onClose={() => setKbOpen(false)}
        />
      )}

      {/* BESPOKE ORDER MODAL */}
      {bespokeOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 620 }} onSubmit={submitBespokeOrder}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0, display: 'flex', gap: 6, alignItems: 'center' }}><Scissors size={16} color="#9B7520" /> Create Bespoke Tailoring Order</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setBespokeOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field"><label>Garment Category</label><select value={bespokeForm.garmentCategory} onChange={(e) => setBespokeForm({ ...bespokeForm, garmentCategory: e.target.value })}><option>For Him</option><option>For Her</option></select></div>
              <div className="hot-field"><label>Garment Type *</label><input required value={bespokeForm.garmentType} onChange={(e) => setBespokeForm({ ...bespokeForm, garmentType: e.target.value })} /></div>
              <div className="hot-field"><label>Fabric</label><input value={bespokeForm.fabric} onChange={(e) => setBespokeForm({ ...bespokeForm, fabric: e.target.value })} /></div>
              <div className="hot-field"><label>Colour</label><input value={bespokeForm.color} onChange={(e) => setBespokeForm({ ...bespokeForm, color: e.target.value })} /></div>
              <div className="hot-field"><label>Fitting Style</label><select value={bespokeForm.fit} onChange={(e) => setBespokeForm({ ...bespokeForm, fit: e.target.value })}><option>Slim Fit</option><option>Tailored Fit</option><option>Classic Fit</option></select></div>
              <div className="hot-field"><label>Lapel / Collar / Neckline</label><input value={bespokeForm.lapel} onChange={(e) => setBespokeForm({ ...bespokeForm, lapel: e.target.value })} /></div>
              <div className="hot-field"><label>Cuff / Buttons / Sleeve</label><input value={bespokeForm.cuff} onChange={(e) => setBespokeForm({ ...bespokeForm, cuff: e.target.value })} /></div>
              <div className="hot-field"><label>Measurement Profile</label><select value={bespokeForm.measurementId} onChange={(e) => setBespokeForm({ ...bespokeForm, measurementId: e.target.value })}><option value="">Schedule fitting later</option>{(cusPreview?.measurements || []).map((m) => <option key={m.id} value={m.id}>{m.profile_name} ({m.garment_type})</option>)}</select></div>
              <div className="hot-field"><label>Expected Completion *</label><input type="date" required value={bespokeForm.dueDate} onChange={(e) => setBespokeForm({ ...bespokeForm, dueDate: e.target.value })} /></div>
              <div className="hot-field"><label>Price (LKR) *</label><input type="number" required min={1} value={bespokeForm.price} onChange={(e) => setBespokeForm({ ...bespokeForm, price: Number(e.target.value) })} /></div>
              <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Special Instructions</label><textarea rows={2} value={bespokeForm.instructions} onChange={(e) => setBespokeForm({ ...bespokeForm, instructions: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setBespokeOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Create Order & Add to Cart</button>
            </div>
          </form>
        </div>
      )}

      {/* CUSTOM ITEM MODAL */}
      {customItemOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 400 }} onSubmit={(e) => { e.preventDefault(); setCart((p) => [...p, { code: 'CUSTOM', name: customItem.name, category: customItem.category, price: Number(customItem.price), qty: Number(customItem.qty), discount: 0, isCustom: true }]); setCustomItemOpen(false); }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}><h3 style={{ margin: 0 }}>Custom Item / Service</h3><button type="button" className="btn-outline btn-sm" onClick={() => setCustomItemOpen(false)}><X size={14} /></button></div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Name *</label><input required value={customItem.name} onChange={(e) => setCustomItem({ ...customItem, name: e.target.value })} /></div>
              <div className="hot-field"><label>Price (LKR) *</label><input type="number" required min={1} value={customItem.price} onChange={(e) => setCustomItem({ ...customItem, price: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: '1rem' }}><button type="button" className="btn-outline" onClick={() => setCustomItemOpen(false)}>Cancel</button><button type="submit" className="btn-gold">Add</button></div>
          </form>
        </div>
      )}

      {/* NEW CUSTOMER MODAL */}
      {newCusOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 400 }} onSubmit={handleQuickCustomer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.8rem' }}><h3 style={{ margin: 0 }}>Quick Register Customer</h3><button type="button" className="btn-outline btn-sm" onClick={() => setNewCusOpen(false)}><X size={14} /></button></div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Full Name *</label><input required value={newCus.fullName} onChange={(e) => setNewCus({ ...newCus, fullName: e.target.value })} /></div>
              <div className="hot-field"><label>Phone *</label><input required value={newCus.phone} onChange={(e) => setNewCus({ ...newCus, phone: e.target.value })} /></div>
              <div className="hot-field"><label>Email</label><input type="email" value={newCus.email} onChange={(e) => setNewCus({ ...newCus, email: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: '1rem' }}><button type="button" className="btn-outline" onClick={() => setNewCusOpen(false)}>Cancel</button><button type="submit" className="btn-gold">Register</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
