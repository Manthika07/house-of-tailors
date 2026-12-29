import { useEffect, useState } from 'react';
import { Plus, Printer, Save, Trash2, Upload, UserPlus } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader } from '../../components/ui';
import OrderNav from './OrderNav';
import './orders.css';

const GARMENT_TYPES = {
  'For Him': ['Formal Suit', 'Casual Shirt', 'Denim', 'Formal Trousers', 'Linen Shirt'],
  'For Her': ['Designer Wear', "Women's Pants", "Women's Shirts", 'Blouse', 'Skirt'],
};

const blankGarment = () => ({
  garmentCategory: 'For Him',
  garmentType: 'Formal Suit',
  designId: '',
  style: 'Classic Tailored',
  fabric: 'Super 120s Wool',
  color: 'Midnight Navy',
  quantity: 1,
  unitPrice: 45000,
  notes: '',
});

export default function OrderFormScreen({ orderId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(orderId);
  const today = new Date().toISOString().slice(0, 10);

  const [customers, setCustomers] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [measurements, setMeasurements] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [error, setError] = useState('');
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ fullName: '', phone: '', email: '', address: '', gender: 'Men' });

  const [form, setForm] = useState({
    orderDate: today,
    orderType: 'Custom Tailoring',
    branch: 'Colombo 07 - Flagship',
    priority: 'Normal',
    dueDate: '2027-01-12',
    orderSource: 'Walk-in',
    customerId: '',
    measurementId: '',
    measurementUnit: 'inches',
    measurementDate: today,
    measurementNotes: '',
    assignedTailorId: '',
    productionStartDate: today,
    expectedCompletionDate: '2027-01-10',
    productionInstructions: '',
    serviceCharges: 0,
    materialCharges: 0,
    discount: 0,
    tax: 0,
    advancePaid: 0,
    paymentMethod: 'Cash',
    paymentReference: '',
    notes: '',
    attachments: [],
  });

  const [items, setItems] = useState([blankGarment()]);

  useEffect(() => {
    Promise.all([
      api.get('/api/customers'),
      api.get('/api/designs'),
      api.get('/api/measurements'),
      api.get('/api/employees'),
    ]).then(([c, d, m, e]) => {
      setCustomers(c.customers || []);
      setDesigns(d.designs || []);
      setMeasurements(m.measurements || []);
      setEmployees((e.employees || []).filter((x) => x.role === 'Tailor' || x.role === 'Production Staff'));
      if (!isEdit && c.customers?.[0]) {
        setForm((f) => ({ ...f, customerId: c.customers[0].id }));
      }
    });

    if (isEdit) {
      api.get(`/api/orders/${orderId}`).then(({ order, items: ordItems }) => {
        setForm((f) => ({
          ...f,
          orderDate: order.order_date || today,
          orderType: order.order_type || 'Custom Tailoring',
          branch: order.branch || 'Colombo 07 - Flagship',
          priority: order.priority || 'Normal',
          dueDate: order.due_date || '',
          orderSource: order.order_source || 'Walk-in',
          customerId: order.customer_id,
          measurementId: order.measurement_id || '',
          assignedTailorId: order.assigned_tailor_id || '',
          productionInstructions: order.production_instructions || '',
          serviceCharges: order.service_charges || 0,
          materialCharges: order.material_charges || 0,
          discount: order.discount || 0,
          tax: order.tax || 0,
          advancePaid: order.advance_paid || 0,
          paymentMethod: order.payment_method || 'Cash',
          paymentReference: order.payment_reference || '',
          notes: order.notes || '',
        }));
        if (ordItems && ordItems.length > 0) {
          setItems(ordItems.map((it) => ({
            garmentCategory: it.garment_category || 'For Him',
            garmentType: it.garment_name,
            designId: it.design_id || '',
            style: it.style || '',
            fabric: it.fabric || '',
            color: it.color || '',
            quantity: it.quantity || 1,
            unitPrice: it.unit_price || 0,
            notes: it.notes || '',
          })));
        } else {
          setItems([{
            garmentCategory: order.garment_category || 'For Him',
            garmentType: order.garment_type,
            designId: order.design_id || '',
            style: '',
            fabric: order.fabric || '',
            color: order.color || '',
            quantity: order.quantity || 1,
            unitPrice: order.total_amount || 0,
            notes: order.notes || '',
          }]);
        }
      });
    }
  }, [orderId, isEdit]);

  const selectedCustomer = customers.find((c) => c.id === form.customerId);
  const customerMeasurements = measurements.filter((m) => !form.customerId || m.customer_id === form.customerId);

  const garmentSubtotal = items.reduce((s, it) => s + Number(it.quantity || 1) * Number(it.unitPrice || 0), 0);
  const subtotal = garmentSubtotal + Number(form.serviceCharges || 0) + Number(form.materialCharges || 0);
  const grandTotal = Math.max(0, subtotal - Number(form.discount || 0) + Number(form.tax || 0));
  const balance = Math.max(0, grandTotal - Number(form.advancePaid || 0));
  const paymentStatus = grandTotal > 0 && balance === 0 ? 'Paid' : Number(form.advancePaid || 0) > 0 ? 'Partial' : 'Unpaid';

  function updateItem(idx, patch) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function saveInlineCustomer(e) {
    e.preventDefault();
    if (!newCustomer.fullName || !newCustomer.phone) return;
    const res = await api.post('/api/customers', newCustomer);
    setCustomers((prev) => [res.customer, ...prev]);
    setForm((f) => ({ ...f, customerId: res.customer.id }));
    setNewCustomer({ fullName: '', phone: '', email: '', address: '', gender: 'Men' });
    setNewCustomerOpen(false);
  }

  function handleAttachment(e) {
    const files = Array.from(e.target.files || []).map((f) => ({ name: f.name, size: f.size, type: f.type }));
    setForm((f) => ({ ...f, attachments: [...f.attachments, ...files] }));
  }

  async function submitOrder(statusOverride = 'Confirmed', printAfter = false) {
    setError('');
    if (!form.customerId || !form.dueDate) {
      setError('Please select a customer and expected delivery date.');
      return;
    }
    try {
      const payload = {
        ...form,
        items,
        totalAmount: grandTotal,
        garmentCategory: items[0]?.garmentCategory,
        garmentType: items[0]?.garmentType,
        fabric: items[0]?.fabric,
        color: items[0]?.color,
        quantity: items.reduce((s, it) => s + Number(it.quantity || 1), 0),
        status: isEdit ? undefined : statusOverride,
      };
      if (isEdit) {
        await api.put(`/api/orders/${orderId}`, payload);
        navigate(printAfter ? `/orders/${orderId}/print` : `/orders/${orderId}`);
      } else {
        const res = await api.post('/api/orders', payload);
        navigate(printAfter ? `/orders/${res.order.id}/print` : `/orders/${res.order.id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Order' : 'Create New Order'}
        subtitle="Structured 9-section order intake linked to Customers, Designs, Measurements, Production & Billing"
      />
      <OrderNav />
      {error && <div className="hot-alert-error">{error}</div>}

      {/* Section 1: Order Information */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">1</span>Order Information</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Order ID (Auto-generated)</label><input value={isEdit ? orderId : 'AUTO (HOT-2026-XXXX)'} disabled /></div>
          <div className="hot-field"><label>Order Date</label><input type="date" value={form.orderDate} onChange={(e) => setForm({ ...form, orderDate: e.target.value })} /></div>
          <div className="hot-field">
            <label>Order Type</label>
            <select value={form.orderType} onChange={(e) => setForm({ ...form, orderType: e.target.value })}>
              <option>Custom Tailoring</option>
              <option>Alteration Order</option>
              <option>Bridal / Wedding</option>
              <option>Corporate / Bulk</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Branch</label>
            <select value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })}>
              <option>Colombo 07 - Flagship</option>
              <option>Colombo 03 - Liberty</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Priority</label>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="Low">Low</option>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
          <div className="hot-field"><label>Expected Delivery Date *</label><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} required /></div>
          <div className="hot-field">
            <label>Order Source</label>
            <select value={form.orderSource} onChange={(e) => setForm({ ...form, orderSource: e.target.value })}>
              <option>Walk-in</option>
              <option>Phone</option>
              <option>WhatsApp</option>
              <option>Online</option>
            </select>
          </div>
        </div>
      </div>

      {/* Section 2: Customer Information */}
      <div className="om-section-card">
        <h3 className="om-section-title">
          <span><span className="om-section-num">2</span>Customer Information</span>
          <button type="button" className="btn-outline btn-sm" onClick={() => setNewCustomerOpen(true)}>
            <UserPlus size={14} /> Register New Customer
          </button>
        </h3>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Select Existing Customer *</label>
            <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} disabled={isEdit}>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.customer_code || c.id} · {c.full_name} ({c.phone})</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Customer Contact Preview</label>
            <div style={{ padding: '0.55rem 0.75rem', background: '#F8F7F3', borderRadius: 8, fontSize: '0.82rem' }}>
              {selectedCustomer ? `${selectedCustomer.phone} · ${selectedCustomer.email || 'No email'} · ${selectedCustomer.address || 'No address'}` : 'Select a customer'}
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Garment Information (Multiple Garments) */}
      <div className="om-section-card">
        <h3 className="om-section-title">
          <span><span className="om-section-num">3</span>Garment Information ({items.length} items)</span>
          <button type="button" className="btn-outline btn-sm" onClick={() => setItems((prev) => [...prev, blankGarment()])}>
            <Plus size={14} /> Add Garment
          </button>
        </h3>
        {items.map((it, idx) => (
          <div key={idx} style={{ padding: '0.9rem', border: '1px solid #E8E5DE', borderRadius: 10, marginBottom: '0.75rem', background: '#FCFBF8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <strong style={{ fontSize: '0.84rem' }}>Garment #{idx + 1}</strong>
              {items.length > 1 && (
                <button type="button" className="btn-outline btn-sm" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}>
                  <Trash2 size={13} /> Remove
                </button>
              )}
            </div>
            <div className="hot-form-grid">
              <div className="hot-field">
                <label>Category</label>
                <select value={it.garmentCategory} onChange={(e) => updateItem(idx, { garmentCategory: e.target.value, garmentType: GARMENT_TYPES[e.target.value][0] })}>
                  <option value="For Him">For Him</option>
                  <option value="For Her">For Her</option>
                </select>
              </div>
              <div className="hot-field">
                <label>Garment Type</label>
                <select value={it.garmentType} onChange={(e) => updateItem(idx, { garmentType: e.target.value })}>
                  {GARMENT_TYPES[it.garmentCategory]?.map((t) => <option key={t} value={t}>{t}</option>)}
                  {!GARMENT_TYPES[it.garmentCategory]?.includes(it.garmentType) && <option value={it.garmentType}>{it.garmentType}</option>}
                </select>
              </div>
              <div className="hot-field">
                <label>Design Catalogue</label>
                <select value={it.designId} onChange={(e) => {
                  const des = designs.find((d) => d.id === e.target.value);
                  updateItem(idx, { designId: e.target.value, garmentType: des ? des.name : it.garmentType, fabric: des ? des.default_fabric : it.fabric, unitPrice: des ? des.base_price : it.unitPrice });
                }}>
                  <option value="">-- Custom --</option>
                  {designs.map((d) => <option key={d.id} value={d.id}>{d.name} ({formatLKR(d.base_price)})</option>)}
                </select>
              </div>
              <div className="hot-field"><label>Style / Fit</label><input value={it.style} onChange={(e) => updateItem(idx, { style: e.target.value })} /></div>
              <div className="hot-field"><label>Fabric</label><input value={it.fabric} onChange={(e) => updateItem(idx, { fabric: e.target.value })} /></div>
              <div className="hot-field"><label>Colour</label><input value={it.color} onChange={(e) => updateItem(idx, { color: e.target.value })} /></div>
              <div className="hot-field"><label>Quantity</label><input type="number" min="1" value={it.quantity} onChange={(e) => updateItem(idx, { quantity: e.target.value })} /></div>
              <div className="hot-field"><label>Unit Price (LKR)</label><input type="number" value={it.unitPrice} onChange={(e) => updateItem(idx, { unitPrice: e.target.value })} /></div>
              <div className="hot-field full"><label>Special Instructions</label><input value={it.notes} onChange={(e) => updateItem(idx, { notes: e.target.value })} /></div>
            </div>
          </div>
        ))}
      </div>

      {/* Section 4 & 5: Measurements & Production */}
      <div className="hot-grid-2">
        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">4</span>Measurement Information</span></h3>
          <div className="hot-field" style={{ marginBottom: 10 }}>
            <label>Existing Measurement Profile</label>
            <select value={form.measurementId} onChange={(e) => setForm({ ...form, measurementId: e.target.value })}>
              <option value="">-- Record New Later --</option>
              {customerMeasurements.map((m) => <option key={m.id} value={m.id}>{m.profile_name} ({m.garment_type})</option>)}
            </select>
          </div>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Unit</label><select value={form.measurementUnit} onChange={(e) => setForm({ ...form, measurementUnit: e.target.value })}><option value="inches">Inches</option><option value="cm">CM</option></select></div>
            <div className="hot-field"><label>Date</label><input type="date" value={form.measurementDate} onChange={(e) => setForm({ ...form, measurementDate: e.target.value })} /></div>
            <div className="hot-field full"><label>Measurement Notes</label><textarea rows={2} value={form.measurementNotes} onChange={(e) => setForm({ ...form, measurementNotes: e.target.value })} /></div>
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">5</span>Production Information</span></h3>
          <div className="hot-field" style={{ marginBottom: 10 }}>
            <label>Assign Tailor</label>
            <select value={form.assignedTailorId} onChange={(e) => setForm({ ...form, assignedTailorId: e.target.value })}>
              <option value="">-- Assign Later --</option>
              {employees.map((t) => <option key={t.id} value={t.id}>{t.full_name} ({t.role})</option>)}
            </select>
          </div>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Start Date</label><input type="date" value={form.productionStartDate} onChange={(e) => setForm({ ...form, productionStartDate: e.target.value })} /></div>
            <div className="hot-field"><label>Expected Completion</label><input type="date" value={form.expectedCompletionDate} onChange={(e) => setForm({ ...form, expectedCompletionDate: e.target.value })} /></div>
            <div className="hot-field full"><label>Production Instructions</label><textarea rows={2} value={form.productionInstructions} onChange={(e) => setForm({ ...form, productionInstructions: e.target.value })} /></div>
          </div>
        </div>
      </div>

      {/* Section 6 & 7: Pricing & Payment */}
      <div className="hot-grid-2">
        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">6</span>Pricing Information</span></h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Garment Subtotal</label><input value={formatLKR(garmentSubtotal)} disabled /></div>
            <div className="hot-field"><label>Service Charges (LKR)</label><input type="number" value={form.serviceCharges} onChange={(e) => setForm({ ...form, serviceCharges: e.target.value })} /></div>
            <div className="hot-field"><label>Material Charges (LKR)</label><input type="number" value={form.materialCharges} onChange={(e) => setForm({ ...form, materialCharges: e.target.value })} /></div>
            <div className="hot-field"><label>Discount (LKR)</label><input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></div>
            <div className="hot-field"><label>Tax (LKR)</label><input type="number" value={form.tax} onChange={(e) => setForm({ ...form, tax: e.target.value })} /></div>
            <div className="hot-field"><label>Grand Total</label><input value={formatLKR(grandTotal)} disabled style={{ fontWeight: 700, color: '#171717' }} /></div>
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">7</span>Payment Information</span></h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Advance Payment (LKR)</label><input type="number" value={form.advancePaid} onChange={(e) => setForm({ ...form, advancePaid: e.target.value })} disabled={isEdit} /></div>
            <div className="hot-field">
              <label>Payment Method</label>
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <div className="hot-field"><label>Payment Reference</label><input value={form.paymentReference} onChange={(e) => setForm({ ...form, paymentReference: e.target.value })} /></div>
            <div className="hot-field"><label>Remaining Balance ({paymentStatus})</label><input value={formatLKR(balance)} disabled style={{ fontWeight: 700, color: balance > 0 ? '#991B1B' : '#166534' }} /></div>
          </div>
        </div>
      </div>

      {/* Section 8: Attachments */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">8</span>Reference Attachments</span></h3>
        <label className="btn-outline" style={{ display: 'inline-flex', cursor: 'pointer' }}>
          <Upload size={15} /> Attach Design / Fabric Reference
          <input type="file" multiple hidden onChange={handleAttachment} />
        </label>
        {form.attachments.length > 0 && (
          <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {form.attachments.map((f, i) => (
              <span key={i} className="badge badge-gold">{f.name}</span>
            ))}
          </div>
        )}
      </div>

      {/* Section 9: Final Actions */}
      <div className="om-section-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'space-between', alignItems: 'center' }}>
        <button type="button" className="btn-outline" onClick={() => navigate('/orders')}>Cancel</button>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          {!isEdit && (
            <button type="button" className="btn-dark" onClick={() => submitOrder('Draft', false)}>
              Save as Draft
            </button>
          )}
          <button type="button" className="btn-gold" onClick={() => submitOrder('Confirmed', false)}>
            <Save size={15} /> {isEdit ? 'Save Changes' : 'Save Order'}
          </button>
          <button type="button" className="btn-gold" onClick={() => submitOrder('Confirmed', true)}>
            <Printer size={15} /> Save and Print
          </button>
        </div>
      </div>

      {/* Inline New Customer Modal */}
      {newCustomerOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" onSubmit={saveInlineCustomer}>
            <h3 style={{ marginTop: 0 }}>Register New Customer</h3>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Full Name *</label><input required value={newCustomer.fullName} onChange={(e) => setNewCustomer({ ...newCustomer, fullName: e.target.value })} /></div>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Mobile Number *</label><input required value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} /></div>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Email</label><input type="email" value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} /></div>
            <div className="hot-field" style={{ marginBottom: 8 }}><label>Address</label><input value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} /></div>
            <div className="hot-field" style={{ marginBottom: 14 }}>
              <label>Gender</label>
              <select value={newCustomer.gender} onChange={(e) => setNewCustomer({ ...newCustomer, gender: e.target.value })}>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-outline" onClick={() => setNewCustomerOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Save & Select Customer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
