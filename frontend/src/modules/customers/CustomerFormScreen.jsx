import { useEffect, useState } from 'react';
import { PlusCircle, Ruler, Save } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader } from '../../components/ui';
import CustomerNav from './CustomerNav';

const EMPTY = {
  firstName: '',
  lastName: '',
  fullName: '',
  gender: 'Men',
  dob: '',
  customerType: 'New',
  phone: '',
  secondaryPhone: '',
  whatsapp: '',
  email: '',
  preferredContact: 'Phone',
  address: '',
  addressLine2: '',
  city: 'Colombo',
  district: 'Colombo',
  province: 'Western',
  postalCode: '',
  country: 'Sri Lanka',
  preferredCategories: 'Formal Suits',
  preferredStyles: '',
  preferredFabric: '',
  preferredColors: '',
  preferredUnit: 'inches',
  specialRequirements: '',
  notes: '',
  source: 'Walk-in',
  assignedStaff: 'Sinethyaa K.',
  status: 'Active',
};

export default function CustomerFormScreen({ customerId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(customerId);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isEdit) {
      api.get(`/api/customers/${customerId}`).then(({ customer: c }) => {
        setForm({
          firstName: c.first_name || '',
          lastName: c.last_name || '',
          fullName: c.full_name || '',
          gender: c.gender || 'Men',
          dob: c.dob || '',
          customerType: c.customer_type || 'Returning',
          phone: c.phone || '',
          secondaryPhone: c.secondary_phone || '',
          whatsapp: c.whatsapp || '',
          email: c.email || '',
          preferredContact: c.preferred_contact || 'Phone',
          address: c.address || '',
          addressLine2: c.address_line2 || '',
          city: c.city || 'Colombo',
          district: c.district || 'Colombo',
          province: c.province || 'Western',
          postalCode: c.postal_code || '',
          country: c.country || 'Sri Lanka',
          preferredCategories: c.preferred_categories || '',
          preferredStyles: c.preferred_styles || c.preferences || '',
          preferredFabric: c.preferred_fabric || '',
          preferredColors: c.preferred_colors || '',
          preferredUnit: c.preferred_unit || 'inches',
          specialRequirements: c.special_requirements || '',
          notes: c.notes || '',
          source: c.source || 'Walk-in',
          assignedStaff: c.assigned_staff || 'Sinethyaa K.',
          status: c.status || 'Active',
        });
      });
    }
  }, [customerId, isEdit]);

  async function submitCustomer(nextAction = 'profile') {
    setError('');
    const computedFull = (form.fullName || `${form.firstName} ${form.lastName}`).trim();
    if (!computedFull || !form.phone.trim()) {
      setError('Customer full name and primary mobile number are required.');
      return;
    }
    try {
      const payload = { ...form, fullName: computedFull };
      const res = isEdit
        ? await api.put(`/api/customers/${customerId}`, payload)
        : await api.post('/api/customers', payload);

      const savedId = res.customer.id;
      if (nextAction === 'order') navigate('/orders/create');
      else if (nextAction === 'measurement') navigate('/measurements/new');
      else navigate(`/customers/${savedId}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Customer' : 'Add New Customer'}
        subtitle="Structured 5-section CRM registration with automatic Customer ID & duplicate detection"
      />
      <CustomerNav />
      {error && <div className="hot-alert-error">{error}</div>}

      {/* Section A: Personal Information */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">A</span>Personal Information</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Customer ID (Auto-generated)</label><input value={isEdit ? customerId : 'AUTO (CUS-XXXX)'} disabled /></div>
          <div className="hot-field"><label>Customer Type</label>
            <select value={form.customerType} onChange={(e) => setForm({ ...form, customerType: e.target.value })}>
              <option value="New">New</option>
              <option value="Returning">Returning</option>
              <option value="VIP">VIP</option>
            </select>
          </div>
          <div className="hot-field"><label>First Name</label><input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value, fullName: `${e.target.value} ${form.lastName}`.trim() })} /></div>
          <div className="hot-field"><label>Last Name</label><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value, fullName: `${form.firstName} ${e.target.value}`.trim() })} /></div>
          <div className="hot-field"><label>Full Name *</label><input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></div>
          <div className="hot-field"><label>Gender</label>
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="hot-field"><label>Date of Birth (Optional)</label><input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></div>
        </div>
      </div>

      {/* Section B: Contact Information */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">B</span>Contact Information</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Primary Mobile Number *</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+94 77 123 4567" required /></div>
          <div className="hot-field"><label>Secondary Mobile Number</label><input value={form.secondaryPhone} onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })} /></div>
          <div className="hot-field"><label>WhatsApp Number</label><input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></div>
          <div className="hot-field"><label>Email Address</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="hot-field"><label>Preferred Contact Method</label>
            <select value={form.preferredContact} onChange={(e) => setForm({ ...form, preferredContact: e.target.value })}>
              <option value="Phone">Phone</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
              <option value="SMS">SMS</option>
            </select>
          </div>
        </div>
      </div>

      {/* Section C: Address Information */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">C</span>Address Information</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Address Line 1</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="hot-field"><label>Address Line 2</label><input value={form.addressLine2} onChange={(e) => setForm({ ...form, addressLine2: e.target.value })} /></div>
          <div className="hot-field"><label>City</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          <div className="hot-field"><label>District</label><input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} /></div>
          <div className="hot-field"><label>Province</label><input value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} /></div>
          <div className="hot-field"><label>Postal Code</label><input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></div>
          <div className="hot-field"><label>Country</label><input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
        </div>
      </div>

      {/* Section D: Preferences */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">D</span>Customer Preferences</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Preferred Garment Categories</label><input value={form.preferredCategories} onChange={(e) => setForm({ ...form, preferredCategories: e.target.value })} /></div>
          <div className="hot-field"><label>Preferred Styles</label><input value={form.preferredStyles} onChange={(e) => setForm({ ...form, preferredStyles: e.target.value })} placeholder="Slim fit, Italian notch lapel..." /></div>
          <div className="hot-field"><label>Preferred Fabric</label><input value={form.preferredFabric} onChange={(e) => setForm({ ...form, preferredFabric: e.target.value })} /></div>
          <div className="hot-field"><label>Preferred Colours</label><input value={form.preferredColors} onChange={(e) => setForm({ ...form, preferredColors: e.target.value })} /></div>
          <div className="hot-field"><label>Preferred Measurement Unit</label>
            <select value={form.preferredUnit} onChange={(e) => setForm({ ...form, preferredUnit: e.target.value })}>
              <option value="inches">Inches</option>
              <option value="cm">Centimeters (cm)</option>
            </select>
          </div>
          <div className="hot-field full"><label>Special Requirements</label><textarea rows={2} value={form.specialRequirements} onChange={(e) => setForm({ ...form, specialRequirements: e.target.value })} /></div>
        </div>
      </div>

      {/* Section E: Additional Information */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">E</span>Additional Information</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Customer Source</label>
            <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              <option>Walk-in</option>
              <option>Referral</option>
              <option>Instagram</option>
              <option>Facebook</option>
              <option>WhatsApp</option>
              <option>Website</option>
            </select>
          </div>
          <div className="hot-field"><label>Assigned Staff Member</label><input value={form.assignedStaff} onChange={(e) => setForm({ ...form, assignedStaff: e.target.value })} /></div>
          <div className="hot-field"><label>Customer Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="hot-field full"><label>Customer Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </div>

      {/* Form Actions */}
      <div className="om-section-card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-outline" onClick={() => navigate('/customers')}>Cancel</button>
          {!isEdit && <button type="button" className="btn-outline" onClick={() => setForm(EMPTY)}>Reset</button>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-gold" onClick={() => submitCustomer('profile')}><Save size={15} /> Save Customer</button>
          {!isEdit && (
            <>
              <button type="button" className="btn-dark" onClick={() => submitCustomer('order')}><PlusCircle size={15} /> Save & Create Order</button>
              <button type="button" className="btn-outline" onClick={() => submitCustomer('measurement')}><Ruler size={15} /> Save & Add Measurement</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
