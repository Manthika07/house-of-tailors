import { useEffect, useState } from 'react';
import { Plus, Printer, Save } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader } from '../../components/ui';
import MeasurementNav from './MeasurementNav';

export default function MeasurementFormScreen({ measurementId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(measurementId);
  const today = new Date().toISOString().slice(0, 10);

  const [customers, setCustomers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedTplId, setSelectedTplId] = useState('');
  const [error, setError] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [customVal, setCustomVal] = useState('');

  const [form, setForm] = useState({
    customerId: '',
    profileName: '',
    gender: 'Men',
    garmentType: '',
    unit: 'inches',
    measuredDate: today,
    fitPreference: 'Tailored Fit',
    postureNotes: '',
    specialRequirements: '',
    notes: '',
    changeReason: '',
    values: {},
  });

  useEffect(() => {
    Promise.all([api.get('/api/customers'), api.get('/api/measurements/templates')]).then(([c, t]) => {
      setCustomers(c.customers || []);
      const activeTpls = (t.templates || []).filter((x) => x.is_active);
      setTemplates(activeTpls);
      if (!isEdit) {
        const firstCus = c.customers?.[0];
        const firstTpl = activeTpls.find((x) => x.gender === 'Men') || activeTpls[0];
        setForm((f) => ({
          ...f,
          customerId: firstCus?.id || '',
          gender: firstTpl?.gender || 'Men',
          garmentType: firstTpl?.garment_type || '',
          unit: firstTpl?.default_unit || 'inches',
        }));
        setSelectedTplId(firstTpl?.id || '');
      }
    });

    if (isEdit) {
      api.get(`/api/measurements/${measurementId}`).then(({ measurement: m }) => {
        setForm({
          customerId: m.customer_id,
          profileName: m.profile_name,
          gender: m.gender,
          garmentType: m.garment_type,
          unit: m.unit || 'inches',
          measuredDate: m.measured_date || today,
          fitPreference: m.fit_preference || 'Tailored Fit',
          postureNotes: m.posture_notes || '',
          specialRequirements: m.special_requirements || '',
          notes: m.notes || '',
          changeReason: '',
          values: m.values || {},
        });
        if (m.template_id) setSelectedTplId(m.template_id);
      });
    }
  }, [measurementId, isEdit]);

  const genderTemplates = templates.filter((t) => t.gender === form.gender);
  const activeTemplate =
    templates.find((t) => t.id === selectedTplId) ||
    genderTemplates.find((t) => t.garment_type === form.garmentType) ||
    genderTemplates[0];

  const selectedCustomer = customers.find((c) => c.id === form.customerId);
  const templateKeys = new Set((activeTemplate?.fields || []).map((f) => f.key));
  const extraEntries = Object.entries(form.values).filter(([k]) => !templateKeys.has(k));

  function handleAddCustomField() {
    if (!customKey.trim()) return;
    const key = customKey.trim().toLowerCase().replace(/\s+/g, '_');
    setForm((f) => ({ ...f, values: { ...f.values, [key]: customVal } }));
    setCustomKey('');
    setCustomVal('');
  }

  async function save(status = 'Active', printAfter = false) {
    setError('');
    if (!form.customerId || !form.profileName.trim()) {
      setError('Customer and Measurement Profile Name are required.');
      return;
    }
    if (status === 'Active' && activeTemplate) {
      const missing = (activeTemplate.fields || []).filter((f) => f.required && (form.values[f.key] === undefined || form.values[f.key] === ''));
      if (missing.length > 0) {
        setError(`Please fill required fields: ${missing.map((m) => m.label).join(', ')}`);
        return;
      }
    }
    try {
      const payload = {
        ...form,
        templateId: activeTemplate?.id || null,
        garmentType: activeTemplate?.garment_type || form.garmentType,
        status,
      };
      const res = isEdit
        ? await api.put(`/api/measurements/${measurementId}`, payload)
        : await api.post('/api/measurements', payload);
      const id = res.measurement.id;
      navigate(printAfter ? `/measurements/${id}/print` : `/measurements/${id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Measurement Profile (Creates New Version)' : 'Create Measurement Profile'}
        subtitle="Selecting a garment template dynamically loads only the relevant measurement fields"
      />
      <MeasurementNav />
      {error && <div className="hot-alert-error">{error}</div>}

      {/* Section A: Customer Information */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">A</span>Customer Information</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Select Customer *</label>
            <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} disabled={isEdit}>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.customer_code} · {c.full_name} ({c.phone})</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Customer Summary</label>
            <div style={{ padding: '0.55rem 0.75rem', background: '#F8F7F3', borderRadius: 8, fontSize: '0.82rem' }}>
              {selectedCustomer ? `${selectedCustomer.full_name} · ${selectedCustomer.gender} · ${selectedCustomer.phone}` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Section B: Profile Information & Template Selection */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">B</span>Measurement Profile & Template</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Profile Name *</label><input placeholder="e.g. Nimal – Navy Formal Suit" value={form.profileName} onChange={(e) => setForm({ ...form, profileName: e.target.value })} /></div>
          <div className="hot-field">
            <label>Garment Category</label>
            <select
              value={form.gender}
              onChange={(e) => {
                const g = e.target.value;
                const first = templates.find((t) => t.gender === g);
                setForm({ ...form, gender: g, garmentType: first?.garment_type || '' });
                setSelectedTplId(first?.id || '');
              }}
            >
              <option value="Men">Men&apos;s Garments</option>
              <option value="Women">Women&apos;s Garments</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Garment Template *</label>
            <select
              value={activeTemplate?.id || ''}
              onChange={(e) => {
                const tpl = templates.find((t) => t.id === e.target.value);
                setSelectedTplId(e.target.value);
                if (tpl) setForm({ ...form, garmentType: tpl.garment_type, unit: tpl.default_unit || form.unit });
              }}
            >
              {genderTemplates.map((t) => <option key={t.id} value={t.id}>{t.template_code} · {t.name}</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Measurement Unit</label>
            <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
              <option value="inches">Inches (in)</option>
              <option value="cm">Centimeters (cm)</option>
            </select>
          </div>
          <div className="hot-field"><label>Measurement Date</label><input type="date" value={form.measuredDate} onChange={(e) => setForm({ ...form, measuredDate: e.target.value })} /></div>
          {isEdit && (
            <div className="hot-field"><label>Version Change Reason</label><input placeholder="e.g. Updated after fitting" value={form.changeReason} onChange={(e) => setForm({ ...form, changeReason: e.target.value })} /></div>
          )}
        </div>
      </div>

      {/* Section C: Dynamic Body Measurements */}
      <div className="om-section-card">
        <h3 className="om-section-title">
          <span><span className="om-section-num">C</span>Body Measurements — {activeTemplate?.name || form.garmentType} ({form.unit})</span>
        </h3>
        {activeTemplate?.instructions && (
          <div style={{ padding: '0.6rem 0.85rem', background: '#FAF5E8', border: '1px solid #EADFC4', borderRadius: 8, fontSize: '0.82rem', marginBottom: '0.9rem', color: '#6E5212' }}>
            <strong>Tailor Guide:</strong> {activeTemplate.instructions}
          </div>
        )}
        <div className="hot-grid-3">
          {(activeTemplate?.fields || []).map((f) => (
            <div key={f.key} className="hot-field">
              <label>{f.label} {f.required && <span style={{ color: '#991B1B' }}>*</span>} ({form.unit})</label>
              <input
                type="number"
                step="0.1"
                value={form.values[f.key] ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, values: { ...prev.values, [f.key]: e.target.value } }))}
                placeholder={`Enter ${f.label.toLowerCase()}`}
              />
            </div>
          ))}
        </div>

        {/* Custom extra fields */}
        <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: '1px solid #F0EDE6' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 8 }}>Additional Custom Fields</div>
          {extraEntries.map(([k, v]) => (
            <div key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 8, marginBottom: 6, padding: '0.3rem 0.65rem', background: '#FAF5E8', borderRadius: 6, fontSize: '0.8rem' }}>
              <strong>{k.replace(/_/g, ' ')}:</strong> {v} {form.unit}
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            <input placeholder="Custom field name (e.g. Elbow)" value={customKey} onChange={(e) => setCustomKey(e.target.value)} style={{ height: 34, padding: '0 0.65rem', border: '1px solid #E8E5DE', borderRadius: 6 }} />
            <input type="number" step="0.1" placeholder="Value" value={customVal} onChange={(e) => setCustomVal(e.target.value)} style={{ height: 34, width: 100, padding: '0 0.65rem', border: '1px solid #E8E5DE', borderRadius: 6 }} />
            <button type="button" className="btn-outline btn-sm" onClick={handleAddCustomField}><Plus size={14} /> Add Field</button>
          </div>
        </div>
      </div>

      {/* Section D: Additional Information */}
      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">D</span>Fit Preferences & Notes</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Fit Preference</label>
            <select value={form.fitPreference} onChange={(e) => setForm({ ...form, fitPreference: e.target.value })}>
              <option>Slim Fit</option>
              <option>Tailored Fit</option>
              <option>Classic Fit</option>
              <option>Relaxed Fit</option>
            </select>
          </div>
          <div className="hot-field"><label>Posture / Fitting Notes</label><input value={form.postureNotes} onChange={(e) => setForm({ ...form, postureNotes: e.target.value })} placeholder="e.g. Slight right shoulder slope" /></div>
          <div className="hot-field full"><label>Special Tailoring Notes</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </div>

      {/* Section E: Actions */}
      <div className="om-section-card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="btn-outline" onClick={() => navigate('/measurements')}>Cancel</button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-dark" onClick={() => save('Draft', false)}>Save Draft</button>
          <button type="button" className="btn-gold" onClick={() => save('Active', false)}><Save size={15} /> {isEdit ? 'Save New Version' : 'Save Measurement'}</button>
          <button type="button" className="btn-gold" onClick={() => save('Active', true)}><Printer size={15} /> Save and Print</button>
        </div>
      </div>
    </div>
  );
}
