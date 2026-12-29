import { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader } from '../../components/ui';
import { useRouter } from '../../router';
import PosNav from './PosNav';

const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

export default function PosTerminalScreen() {
  const { navigate } = useRouter();
  const [catalog, setCatalog] = useState({ designs: [], services: [], taxes: [], discounts: [], customers: [], orders: [], measurements: [] });
  const [heldSales, setHeldSales] = useState([]);
  const [activeTab, setActiveTab] = useState('For Him');
  const [itemSearch, setItemSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [invoiceType, setInvoiceType] = useState('POS Sale');
  const [cart, setCart] = useState([]);
  const [discountRuleId, setDiscountRuleId] = useState('');
  const [manualInvoiceDiscount, setManualInvoiceDiscount] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [taxRuleId, setTaxRuleId] = useState('');
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [notes, setNotes] = useState('');

  // Customization panel state
  const [customOpen, setCustomOpen] = useState(false);
  const [customization, setCustomization] = useState({ fabric: '', color: '', fit: 'Tailored Fit', measurementId: '', notes: '' });

  // Custom item modal
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [customItem, setCustomItem] = useState({ name: '', category: 'Bespoke Tailoring', price: '', qty: 1, notes: '' });

  // New customer quick modal
  const [newCusOpen, setNewCusOpen] = useState(false);
  const [newCus, setNewCus] = useState({ fullName: '', phone: '', email: '', gender: 'Men' });

  // Held sales modal
  const [heldOpen, setHeldOpen] = useState(false);

  // Payment checkout modal (explicit confirmation so generating an invoice never auto-marks paid!)
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Cash', paymentType: 'Final', transactionRef: '', cardLast4: '', bankName: '', notes: '' });

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    const [cat, held] = await Promise.all([api.get('/api/pos/catalog'), api.get('/api/pos/held-sales')]);
    setCatalog(cat);
    setHeldSales(held.heldSales || []);
    const defTax = (cat.taxes || []).find((t) => t.is_default === 1);
    if (defTax && !taxRuleId) setTaxRuleId(defTax.id);
    if (!customerId && cat.customers?.[0]?.id) setCustomerId(cat.customers[0].id);
  }

  useEffect(() => {
    loadAll().catch((e) => setErr(e.message));
  }, []);

  const selectedCustomer = useMemo(
    () => (catalog.customers || []).find((c) => c.id === customerId) || null,
    [catalog.customers, customerId]
  );

  const customerOrders = useMemo(
    () => (catalog.orders || []).filter((o) => o.customer_id === customerId),
    [catalog.orders, customerId]
  );

  const customerMeasurements = useMemo(
    () => (catalog.measurements || []).filter((m) => m.customer_id === customerId),
    [catalog.measurements, customerId]
  );

  const visibleItems = useMemo(() => {
    const base = activeTab === 'Services'
      ? catalog.services
      : catalog.designs.filter((d) => d.audience === activeTab);
    const q = itemSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((it) => `${it.name} ${it.code} ${it.category}`.toLowerCase().includes(q));
  }, [catalog, activeTab, itemSearch]);

  const addToCart = (item) => {
    setErr('');
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.code === item.code && !c.isCustom);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          code: item.code || 'ITEM',
          name: item.name,
          category: item.category || activeTab,
          price: Number(item.price || 0),
          qty: 1,
          discount: 0,
          notes: '',
          designId: item.audience !== 'Services' ? item.id : null,
        },
      ];
    });
  };

  const loadOrderIntoCart = (ordId) => {
    setOrderId(ordId);
    const ord = customerOrders.find((o) => o.id === ordId);
    if (!ord) return;
    setInvoiceType('Bespoke Order');
    setCart((prev) => [
      ...prev,
      {
        code: ord.order_no,
        name: `${ord.garment_type} (${ord.order_no})`,
        category: ord.garment_category || 'Bespoke',
        price: Number(ord.total_amount || 0),
        qty: 1,
        discount: 0,
        notes: `Linked order ${ord.order_no} • Existing advance: ${formatLKR(ord.advance_paid)}`,
        orderId: ord.id,
        isCustom: true,
      },
    ]);
  };

  const selectedDiscountRule = useMemo(
    () => (catalog.discounts || []).find((d) => d.id === discountRuleId) || null,
    [catalog.discounts, discountRuleId]
  );

  const selectedTaxRule = useMemo(
    () => (catalog.taxes || []).find((t) => t.id === taxRuleId) || null,
    [catalog.taxes, taxRuleId]
  );

  const summary = useMemo(() => {
    const subtotal = r2(cart.reduce((s, it) => s + Number(it.qty || 1) * Number(it.price || 0), 0));
    const itemDiscount = r2(cart.reduce((s, it) => s + Math.min(Number(it.qty || 1) * Number(it.price || 0), Number(it.discount || 0)), 0));
    const afterItem = r2(Math.max(0, subtotal - itemDiscount));

    let invDiscount = 0;
    if (manualInvoiceDiscount !== '') {
      invDiscount = Math.min(afterItem, Math.max(0, r2(manualInvoiceDiscount)));
    } else if (selectedDiscountRule && afterItem >= Number(selectedDiscountRule.min_order_amount || 0)) {
      invDiscount = selectedDiscountRule.discount_type === 'Percentage'
        ? r2((afterItem * Number(selectedDiscountRule.value || 0)) / 100)
        : r2(selectedDiscountRule.value || 0);
      if (Number(selectedDiscountRule.max_discount_amount || 0) > 0) {
        invDiscount = Math.min(invDiscount, Number(selectedDiscountRule.max_discount_amount));
      }
      invDiscount = Math.min(afterItem, invDiscount);
    }

    const addChg = Math.max(0, r2(additionalCharges));
    const delChg = Math.max(0, r2(deliveryCharge));
    const taxableBase = r2(Math.max(0, afterItem - invDiscount) + addChg);
    const rate = selectedTaxRule ? Number(selectedTaxRule.rate || 0) : 0;
    const inclusive = selectedTaxRule ? Number(selectedTaxRule.is_inclusive || 0) : 0;

    let taxableAmount = taxableBase;
    let tax = 0;
    let grandTotal = 0;
    if (inclusive) {
      taxableAmount = rate > 0 ? r2(taxableBase / (1 + rate / 100)) : taxableBase;
      tax = r2(taxableBase - taxableAmount);
      grandTotal = r2(taxableBase + delChg);
    } else {
      tax = r2((taxableBase * rate) / 100);
      grandTotal = r2(taxableBase + tax + delChg);
    }

    return { subtotal, itemDiscount, invDiscount, totalDiscount: r2(itemDiscount + invDiscount), taxableAmount, tax, rate, inclusive, delChg, addChg, grandTotal };
  }, [cart, selectedDiscountRule, manualInvoiceDiscount, selectedTaxRule, deliveryCharge, additionalCharges]);

  const linkedAdvance = useMemo(() => {
    const ord = customerOrders.find((o) => o.id === orderId);
    return ord ? Number(ord.advance_paid || 0) : 0;
  }, [customerOrders, orderId]);

  async function submitInvoice({ saveAsDraft = false, initialPayment = null } = {}) {
    if (!customerId) return setErr('Please select or add a customer.');
    if (cart.length === 0) return setErr('Add at least one garment or service to the cart.');
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const payload = {
        customerId,
        orderId: orderId || null,
        invoiceType,
        items: cart,
        invoiceDiscount: summary.invDiscount,
        discountRuleId: discountRuleId || null,
        discountReason: discountReason || selectedDiscountRule?.name || '',
        taxRuleId: taxRuleId || 'none',
        deliveryCharge: summary.delChg,
        additionalCharges: summary.addChg,
        notes,
        saveAsDraft,
        customization: customOpen ? customization : null,
        initialPayment,
      };
      const res = await api.post('/api/pos/invoices', payload);
      setPayModalOpen(false);
      setMsg(`${saveAsDraft ? 'Draft saved' : 'Invoice issued'}: ${res.invoice.invoice_no} (Status: ${res.invoice.payment_status})`);
      setCart([]);
      setNotes('');
      setManualInvoiceDiscount('');
      setDiscountRuleId('');
      setOrderId('');
      if (!saveAsDraft) {
        navigate(`/pos/invoices/${res.invoice.id}`);
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function holdSale() {
    if (cart.length === 0) return setErr('Cart is empty.');
    try {
      const res = await api.post('/api/pos/held-sales', {
        customerId: customerId || null,
        customerName: selectedCustomer?.full_name || 'Walk-in',
        cart,
        billing: { discountRuleId, taxRuleId, deliveryCharge, additionalCharges, notes },
        notes: `${cart.length} item(s)`,
      });
      setMsg(`Sale held under ${res.heldSale.hold_no}`);
      setCart([]);
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function retrieveHeldSale(h) {
    try {
      const parsedCart = JSON.parse(h.cart_json || '[]');
      const parsedBill = JSON.parse(h.billing_json || '{}');
      setCart(parsedCart);
      if (h.customer_id) setCustomerId(h.customer_id);
      if (parsedBill.taxRuleId) setTaxRuleId(parsedBill.taxRuleId);
      if (parsedBill.discountRuleId) setDiscountRuleId(parsedBill.discountRuleId);
      if (parsedBill.deliveryCharge !== undefined) setDeliveryCharge(parsedBill.deliveryCharge);
      if (parsedBill.additionalCharges !== undefined) setAdditionalCharges(parsedBill.additionalCharges);
      if (parsedBill.notes) setNotes(parsedBill.notes);
      await api.del(`/api/pos/held-sales/${h.id}`);
      setHeldOpen(false);
      setMsg(`Retrieved held sale ${h.hold_no}`);
      loadAll();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function handleQuickCustomer(e) {
    e.preventDefault();
    try {
      const res = await api.post('/api/customers', newCus);
      setNewCusOpen(false);
      setNewCus({ fullName: '', phone: '', email: '', gender: 'Men' });
      await loadAll();
      setCustomerId(res.customer.id);
      setMsg(`Registered customer ${res.customer.full_name}`);
    } catch (ex) {
      setErr(ex.message);
    }
  }

  function addCustomItemToCart(e) {
    e.preventDefault();
    if (!customItem.name || Number(customItem.price) <= 0) return;
    setCart((prev) => [
      ...prev,
      {
        code: 'CUSTOM',
        name: customItem.name,
        category: customItem.category,
        price: Number(customItem.price),
        qty: Math.max(1, Number(customItem.qty || 1)),
        discount: 0,
        notes: customItem.notes,
        isCustom: true,
      },
    ]);
    setCustomItem({ name: '', category: 'Bespoke Tailoring', price: '', qty: 1, notes: '' });
    setCustomItemOpen(false);
  }

  return (
    <div>
      <PosNav />
      <PageHeader
        title="POS Terminal"
        subtitle="Tailoring point-of-sale for bespoke orders, ready-made garments, alterations & deliveries"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => setHeldOpen(true)}>
              <PlayCircle size={15} /> Held Sales ({heldSales.length})
            </button>
            <button type="button" className="btn-outline" onClick={() => setCustomItemOpen(true)}>
              <Plus size={15} /> Custom Item
            </button>
            <button type="button" className="btn-dark" onClick={() => navigate('/pos/invoices')}>
              All Invoices
            </button>
          </>
        }
      />

      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      {/* Top Customer Selection Strip */}
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.8rem', alignItems: 'end' }}>
        <div className="hot-field" style={{ flex: '1 1 280px' }}>
          <label>Customer *</label>
          <select value={customerId} onChange={(e) => { setCustomerId(e.target.value); setOrderId(''); }}>
            <option value="">— Select Customer —</option>
            {(catalog.customers || []).map((c) => (
              <option key={c.id} value={c.id}>{c.customer_code} — {c.full_name} ({c.phone})</option>
            ))}
          </select>
        </div>
        <div className="hot-field" style={{ flex: '0 1 220px' }}>
          <label>Link Existing Order</label>
          <select value={orderId} onChange={(e) => loadOrderIntoCart(e.target.value)} disabled={!customerId || customerOrders.length === 0}>
            <option value="">None (New Sale)</option>
            {customerOrders.map((o) => (
              <option key={o.id} value={o.id}>{o.order_no} — {o.garment_type}</option>
            ))}
          </select>
        </div>
        <div className="hot-field" style={{ width: 155 }}>
          <label>Invoice Type</label>
          <select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value)}>
            <option>POS Sale</option>
            <option>Bespoke Order</option>
            <option>Ready-Made</option>
            <option>Alteration</option>
            <option>Delivery</option>
          </select>
        </div>
        <button type="button" className="btn-outline" onClick={() => setNewCusOpen(true)}>
          <UserPlus size={15} /> New Customer
        </button>
        {selectedCustomer && Number(selectedCustomer.outstanding_balance || 0) > 0 && (
          <div style={{ background: '#FEF3F2', border: '1px solid #FECDCA', color: '#B42318', padding: '0.45rem 0.7rem', borderRadius: 8, fontSize: '0.78rem', fontWeight: 600 }}>
            Outstanding Balance: {formatLKR(selectedCustomer.outstanding_balance)}
          </div>
        )}
      </div>

      <div className="pos-layout">
        {/* AREA 1: Catalogue Selection */}
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              {['For Him', 'For Her', 'Services'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={activeTab === tab ? 'btn-dark btn-sm' : 'btn-outline btn-sm'}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div style={{ position: 'relative', flex: '1 1 160px', maxWidth: 220 }}>
              <Search size={14} style={{ position: 'absolute', left: 9, top: 10, color: '#6B6A65' }} />
              <input
                type="text"
                placeholder="Search item..."
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                style={{ width: '100%', padding: '0.42rem 0.6rem 0.42rem 1.8rem', border: '1px solid #DDD8CE', borderRadius: 8, fontSize: '0.82rem' }}
              />
            </div>
          </div>

          <div className="pos-cat-grid">
            {visibleItems.map((item) => (
              <button key={item.id} type="button" className="pos-item-card" onClick={() => addToCart(item)}>
                <div className="pos-item-thumb">
                  {item.image ? <img src={item.image} alt={item.name} /> : <span>{item.code || item.category?.slice(0, 6)}</span>}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#9B7520', fontWeight: 700 }}>{item.category}</div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#171717', lineHeight: 1.25 }}>{item.name}</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#171717', marginTop: 'auto' }}>{formatLKR(item.price)}</div>
              </button>
            ))}
          </div>
        </div>

        {/* AREA 2: Shopping Cart + Bespoke Customization */}
        <div className="hot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShoppingBag size={16} /> Invoice Cart ({cart.length})
            </h3>
            {cart.length > 0 && (
              <button type="button" className="btn-outline btn-sm" onClick={() => setCart([])}>Clear</button>
            )}
          </div>

          {cart.length === 0 ? (
            <div style={{ padding: '2.2rem 1rem', textAlign: 'center', color: '#6B6A65', fontSize: '0.85rem', border: '1px dashed #DDD8CE', borderRadius: 10 }}>
              Click items from the catalogue or add a custom tailoring service.
            </div>
          ) : (
            <div style={{ maxHeight: 330, overflowY: 'auto' }}>
              {cart.map((it, idx) => (
                <div key={`${it.code}-${idx}`} className="pos-cart-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{it.name}</div>
                      <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{it.code} • {it.category}</div>
                    </div>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      style={{ color: '#B42318', padding: '0.2rem 0.45rem' }}
                      onClick={() => setCart((p) => p.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr 1fr', gap: '0.4rem' }}>
                    <div>
                      <label style={{ fontSize: '0.67rem', color: '#6B6A65' }}>Qty</label>
                      <input
                        type="number"
                        min={1}
                        value={it.qty}
                        onChange={(e) => setCart((p) => p.map((r, i) => (i === idx ? { ...r, qty: Math.max(1, Number(e.target.value || 1)) } : r)))}
                        style={{ width: '100%', padding: '0.28rem 0.4rem', border: '1px solid #DDD8CE', borderRadius: 6, fontSize: '0.8rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.67rem', color: '#6B6A65' }}>Unit Price</label>
                      <input
                        type="number"
                        min={0}
                        value={it.price}
                        onChange={(e) => setCart((p) => p.map((r, i) => (i === idx ? { ...r, price: Math.max(0, Number(e.target.value || 0)) } : r)))}
                        style={{ width: '100%', padding: '0.28rem 0.4rem', border: '1px solid #DDD8CE', borderRadius: 6, fontSize: '0.8rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.67rem', color: '#6B6A65' }}>Item Disc.</label>
                      <input
                        type="number"
                        min={0}
                        value={it.discount}
                        onChange={(e) => setCart((p) => p.map((r, i) => (i === idx ? { ...r, discount: Math.max(0, Number(e.target.value || 0)) } : r)))}
                        style={{ width: '100%', padding: '0.28rem 0.4rem', border: '1px solid #DDD8CE', borderRadius: 6, fontSize: '0.8rem' }}
                      />
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.8rem', fontWeight: 700, color: '#9B7520' }}>
                    Line Total: {formatLKR(Math.max(0, it.qty * it.price - (it.discount || 0)))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Optional Bespoke Customization Link */}
          <div style={{ marginTop: '0.8rem', paddingTop: '0.7rem', borderTop: '1px solid #ECEAE3' }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => setCustomOpen((o) => !o)}>
              {customOpen ? 'Hide' : 'Add'} Bespoke Customization Link
            </button>
            {customOpen && (
              <div className="hot-form-grid" style={{ marginTop: '0.6rem', gridTemplateColumns: '1fr 1fr' }}>
                <div className="hot-field">
                  <label>Fabric</label>
                  <input value={customization.fabric} onChange={(e) => setCustomization({ ...customization, fabric: e.target.value })} placeholder="Super 120s Wool" />
                </div>
                <div className="hot-field">
                  <label>Colour</label>
                  <input value={customization.color} onChange={(e) => setCustomization({ ...customization, color: e.target.value })} placeholder="Midnight Navy" />
                </div>
                <div className="hot-field">
                  <label>Fit Type</label>
                  <select value={customization.fit} onChange={(e) => setCustomization({ ...customization, fit: e.target.value })}>
                    <option>Slim Fit</option><option>Tailored Fit</option><option>Classic Fit</option>
                  </select>
                </div>
                <div className="hot-field">
                  <label>Measurement Profile</label>
                  <select value={customization.measurementId} onChange={(e) => setCustomization({ ...customization, measurementId: e.target.value })}>
                    <option value="">None linked</option>
                    {customerMeasurements.map((m) => <option key={m.id} value={m.id}>{m.profile_name} ({m.garment_type})</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* AREA 3: Billing & Payment Summary */}
        <div className="hot-card pos-summary-col">
          <h3 style={{ marginTop: 0, fontSize: '0.96rem' }}>Billing Summary</h3>

          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: '0.6rem' }}>
            <div className="hot-field">
              <label>Discount Rule</label>
              <select value={discountRuleId} onChange={(e) => { setDiscountRuleId(e.target.value); setManualInvoiceDiscount(''); }}>
                <option value="">No promo rule</option>
                {(catalog.discounts || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.discount_type === 'Percentage' ? `${d.value}%` : formatLKR(d.value)}</option>
                ))}
              </select>
            </div>
            <div className="hot-field">
              <label>Manual Disc. (LKR)</label>
              <input type="number" min={0} placeholder="0" value={manualInvoiceDiscount} onChange={(e) => setManualInvoiceDiscount(e.target.value)} />
            </div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label>Tax Rule (Configured)</label>
              <select value={taxRuleId} onChange={(e) => setTaxRuleId(e.target.value)}>
                <option value="none">No Tax (0%)</option>
                {(catalog.taxes || []).map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.rate}% {t.is_inclusive ? 'Inclusive' : 'Exclusive'})</option>
                ))}
              </select>
            </div>
            <div className="hot-field">
              <label>Delivery Charge</label>
              <input type="number" min={0} value={deliveryCharge} onChange={(e) => setDeliveryCharge(e.target.value)} />
            </div>
            <div className="hot-field">
              <label>Additional Charges</label>
              <input type="number" min={0} value={additionalCharges} onChange={(e) => setAdditionalCharges(e.target.value)} />
            </div>
          </div>

          <div className="pos-summary-line"><span>Subtotal</span><strong>{formatLKR(summary.subtotal)}</strong></div>
          <div className="pos-summary-line"><span>Item Discounts</span><span>− {formatLKR(summary.itemDiscount)}</span></div>
          <div className="pos-summary-line"><span>Invoice Discount</span><span>− {formatLKR(summary.invDiscount)}</span></div>
          <div className="pos-summary-line"><span>Taxable Amount</span><span>{formatLKR(summary.taxableAmount)}</span></div>
          <div className="pos-summary-line">
            <span>Tax ({summary.rate}% {summary.inclusive ? 'Incl.' : 'Excl.'})</span>
            <span>{formatLKR(summary.tax)}</span>
          </div>
          {summary.addChg > 0 && <div className="pos-summary-line"><span>Additional Charges</span><span>{formatLKR(summary.addChg)}</span></div>}
          {summary.delChg > 0 && <div className="pos-summary-line"><span>Delivery Charge</span><span>{formatLKR(summary.delChg)}</span></div>}
          <div className="pos-summary-total"><span>Grand Total</span><span>{formatLKR(summary.grandTotal)}</span></div>
          {linkedAdvance > 0 && (
            <div className="pos-summary-line" style={{ color: '#1F7A2B' }}>
              <span>Existing Order Advance</span>
              <strong>{formatLKR(linkedAdvance)}</strong>
            </div>
          )}

          {selectedDiscountRule?.requires_approval === 1 && (
            <div style={{ background: '#FFFAEB', border: '1px solid #FEC84B', color: '#B54708', padding: '0.45rem 0.6rem', borderRadius: 8, fontSize: '0.74rem', marginBottom: '0.5rem' }}>
              Manager Approval Notice: {selectedDiscountRule.name} exceeds standard cashier discount limit.
            </div>
          )}

          <div className="hot-field" style={{ marginBottom: '0.7rem' }}>
            <label>Invoice Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Garment handover instructions, fitting remarks..." />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <button type="button" className="btn-outline" onClick={() => submitInvoice({ saveAsDraft: true })} disabled={saving}>
              Save Draft
            </button>
            <button type="button" className="btn-outline" onClick={holdSale} disabled={saving}>
              <PauseCircle size={14} /> Hold Sale
            </button>
          </div>
          <button
            type="button"
            className="btn-dark"
            style={{ width: '100%', justifyContent: 'center', marginBottom: '0.5rem' }}
            onClick={() => submitInvoice({ saveAsDraft: false })}
            disabled={saving}
          >
            Generate Invoice (Unpaid)
          </button>
          <button
            type="button"
            className="btn-gold"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => {
              if (!customerId || cart.length === 0) return setErr('Select a customer and add items first.');
              setPayForm({ amount: String(summary.grandTotal), method: 'Cash', paymentType: 'Final', transactionRef: '', cardLast4: '', bankName: '', notes: '' });
              setPayModalOpen(true);
            }}
            disabled={saving}
          >
            <CreditCard size={15} /> Proceed to Payment
          </button>
          <div style={{ fontSize: '0.7rem', color: '#6B6A65', marginTop: '0.45rem', textAlign: 'center' }}>
            Generating an invoice keeps status as <strong>Unpaid</strong> until payment is recorded.
          </div>
        </div>
      </div>

      {/* Checkout Payment Modal */}
      {payModalOpen && (
        <div className="hot-modal-backdrop">
          <div className="hot-modal" style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Confirm Payment & Issue Invoice</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setPayModalOpen(false)}><X size={14} /></button>
            </div>
            <div style={{ background: '#FAF8F2', padding: '0.65rem', borderRadius: 8, marginBottom: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
              <span>Invoice Grand Total</span>
              <strong>{formatLKR(summary.grandTotal)}</strong>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="hot-field">
                <label>Payment Amount (LKR) *</label>
                <input type="number" min={1} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
              </div>
              <div className="hot-field">
                <label>Payment Method</label>
                <select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>
                  <option>Cash</option>
                  <option>Credit Card</option>
                  <option>Debit Card</option>
                  <option>Bank Transfer</option>
                  <option>Digital Payment</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="hot-field">
                <label>Payment Type</label>
                <select value={payForm.paymentType} onChange={(e) => setPayForm({ ...payForm, paymentType: e.target.value })}>
                  <option>Advance</option><option>Partial</option><option>Final</option>
                </select>
              </div>
              <div className="hot-field">
                <label>Transaction Ref (Unique)</label>
                <input value={payForm.transactionRef} onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })} placeholder="Optional slip/ref #" />
              </div>
              {payForm.method.includes('Card') && (
                <div className="hot-field">
                  <label>Card Last 4 Digits Only</label>
                  <input maxLength={4} value={payForm.cardLast4} onChange={(e) => setPayForm({ ...payForm, cardLast4: e.target.value })} placeholder="4242" />
                </div>
              )}
              {payForm.method === 'Bank Transfer' && (
                <div className="hot-field">
                  <label>Bank Name</label>
                  <input value={payForm.bankName} onChange={(e) => setPayForm({ ...payForm, bankName: e.target.value })} placeholder="Commercial Bank" />
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setPayModalOpen(false)}>Cancel</button>
              <button
                type="button"
                className="btn-gold"
                disabled={saving}
                onClick={() => submitInvoice({ saveAsDraft: false, initialPayment: { ...payForm, amount: Number(payForm.amount || 0) } })}
              >
                Issue & Record Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Held Sales Modal */}
      {heldOpen && (
        <div className="hot-modal-backdrop">
          <div className="hot-modal" style={{ maxWidth: 520 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Held Sales</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setHeldOpen(false)}><X size={14} /></button>
            </div>
            {heldSales.length === 0 ? (
              <div style={{ color: '#6B6A65', fontSize: '0.85rem' }}>No held sales waiting.</div>
            ) : heldSales.map((h) => (
              <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0', borderBottom: '1px solid #ECEAE3' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{h.hold_no} — {h.customer_name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#6B6A65' }}>{h.notes} • {h.held_by}</div>
                </div>
                <button type="button" className="btn-gold btn-sm" onClick={() => retrieveHeldSale(h)}>Retrieve</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Custom Item Modal */}
      {customItemOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 420 }} onSubmit={addCustomItemToCart}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Add Custom Garment / Service</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setCustomItemOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Item / Service Name *</label><input required value={customItem.name} onChange={(e) => setCustomItem({ ...customItem, name: e.target.value })} /></div>
              <div className="hot-field"><label>Category</label><input value={customItem.category} onChange={(e) => setCustomItem({ ...customItem, category: e.target.value })} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="hot-field"><label>Unit Price (LKR) *</label><input type="number" required min={1} value={customItem.price} onChange={(e) => setCustomItem({ ...customItem, price: e.target.value })} /></div>
                <div className="hot-field"><label>Qty</label><input type="number" min={1} value={customItem.qty} onChange={(e) => setCustomItem({ ...customItem, qty: e.target.value })} /></div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setCustomItemOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Add to Cart</button>
            </div>
          </form>
        </div>
      )}

      {/* Quick New Customer Modal */}
      {newCusOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 420 }} onSubmit={handleQuickCustomer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <h3 style={{ margin: 0 }}>Quick Register Customer</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setNewCusOpen(false)}><X size={14} /></button>
            </div>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Full Name *</label><input required value={newCus.fullName} onChange={(e) => setNewCus({ ...newCus, fullName: e.target.value })} /></div>
              <div className="hot-field"><label>Mobile Number *</label><input required value={newCus.phone} onChange={(e) => setNewCus({ ...newCus, phone: e.target.value })} /></div>
              <div className="hot-field"><label>Email</label><input type="email" value={newCus.email} onChange={(e) => setNewCus({ ...newCus, email: e.target.value })} /></div>
              <div className="hot-field"><label>Gender</label><select value={newCus.gender} onChange={(e) => setNewCus({ ...newCus, gender: e.target.value })}><option>Men</option><option>Women</option><option>Other</option></select></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setNewCusOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Register & Select</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
