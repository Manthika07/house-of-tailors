import { useEffect, useState } from 'react';
import { Edit, Eye, PlusCircle, Printer, Ruler } from 'lucide-react';
import { api } from '../api/client';
import { useRouter } from '../router';
import { DataTable, PageHeader, SubNavTabs } from '../components/ui';

const MEASUREMENT_TABS = [
  { label: 'Measurement List', path: '/measurements' },
  { label: 'Add Measurement', path: '/measurements/new' },
  { label: 'Measurement Templates', path: '/measurements/templates' },
  { label: 'Measurement History', path: '/measurements/history' },
];

const GARMENT_TEMPLATES = {
  Men: ['Formal Suit', 'Shirt', 'Trouser', 'Waistcoat', 'Jacket'],
  Women: ['Designer Wear', 'Blouse', 'Skirt', "Women's Trousers", 'Dress'],
};

export function MeasurementListScreen({ isHistory = false }) {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  const [genderFilter, setGenderFilter] = useState('ALL');

  useEffect(() => {
    api.get('/api/measurements').then((d) => setRows(d.measurements || [])).catch(() => {});
  }, []);

  const filtered = rows.filter((r) => genderFilter === 'ALL' || r.gender === genderFilter);

  return (
    <div>
      <PageHeader
        title={isHistory ? 'Measurement History' : 'Measurement Management'}
        subtitle="Body measurement profiles for Men & Women garments"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/measurements/new')}><PlusCircle size={15} /> Add Measurement</button>}
      />
      <SubNavTabs items={MEASUREMENT_TABS} />
      <DataTable
        rows={filtered}
        exportName="house-of-tailors-measurements.csv"
        filterSlot={
          <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} style={{ height: 36, borderRadius: 8, border: '1px solid #E8E5DE', padding: '0 0.65rem' }}>
            <option value="ALL">All Categories</option>
            <option value="Men">Men</option>
            <option value="Women">Women</option>
          </select>
        }
        columns={[
          { header: 'Profile Name', accessor: 'profile_name', render: (r) => <strong>{r.profile_name}</strong> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Gender', accessor: 'gender' },
          { header: 'Garment Type', accessor: 'garment_type' },
          { header: 'Unit', accessor: 'unit' },
          { header: 'Chest / Waist / Hip', render: (r) => `${r.chest ?? '-'} / ${r.waist ?? '-'} / ${r.hip ?? '-'}` },
          { header: 'Recorded By', accessor: 'recorded_by' },
          { header: 'Date', accessor: 'measured_date' },
          {
            header: 'Actions',
            render: (r) => (
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${r.id}`)}><Eye size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${r.id}/edit`)}><Edit size={13} /></button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/${r.id}/print`)}><Printer size={13} /></button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function MeasurementFormScreen({ measurementId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(measurementId);
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    customerId: '',
    profileName: '',
    gender: 'Men',
    garmentType: 'Formal Suit',
    unit: 'inches',
    chest: '',
    waist: '',
    hip: '',
    shoulder: '',
    sleeveLength: '',
    neck: '',
    inseam: '',
    outseam: '',
    garmentLength: '',
    notes: '',
  });

  useEffect(() => {
    api.get('/api/customers').then((d) => {
      setCustomers(d.customers || []);
      if (!isEdit && d.customers?.[0]) {
        setForm((f) => ({ ...f, customerId: d.customers[0].id }));
      }
    });
    if (isEdit) {
      api.get('/api/measurements').then((d) => {
        const m = (d.measurements || []).find((x) => x.id === measurementId);
        if (m) {
          setForm({
            customerId: m.customer_id,
            profileName: m.profile_name,
            gender: m.gender,
            garmentType: m.garment_type,
            unit: m.unit || 'inches',
            chest: m.chest ?? '',
            waist: m.waist ?? '',
            hip: m.hip ?? '',
            shoulder: m.shoulder ?? '',
            sleeveLength: m.sleeve_length ?? '',
            neck: m.neck ?? '',
            inseam: m.inseam ?? '',
            outseam: m.outseam ?? '',
            garmentLength: m.garment_length ?? '',
            notes: m.notes || '',
          });
        }
      });
    }
  }, [measurementId, isEdit]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (isEdit) {
        await api.put(`/api/measurements/${measurementId}`, form);
        navigate(`/measurements/${measurementId}`);
      } else {
        const res = await api.post('/api/measurements', form);
        navigate(`/measurements/${res.measurement.id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Measurement' : 'Add Measurement'} subtitle="Record precision body measurements" />
      <SubNavTabs items={MEASUREMENT_TABS} />
      <form className="hot-card" onSubmit={handleSubmit}>
        {error && <div className="hot-alert-error">{error}</div>}
        <div className="hot-form-grid">
          <div className="hot-field">
            <label>Customer *</label>
            <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} disabled={isEdit}>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Measurement Profile Name *</label>
            <input type="text" placeholder="e.g. Nimal - Navy Wedding Suit" value={form.profileName} onChange={(e) => setForm({ ...form, profileName: e.target.value })} required />
          </div>
          <div className="hot-field">
            <label>Category (Gender)</label>
            <select
              value={form.gender}
              onChange={(e) => {
                const g = e.target.value;
                setForm({ ...form, gender: g, garmentType: GARMENT_TEMPLATES[g][0] });
              }}
            >
              <option value="Men">Men</option>
              <option value="Women">Women</option>
            </select>
          </div>
          <div className="hot-field">
            <label>Garment Type</label>
            <select value={form.garmentType} onChange={(e) => setForm({ ...form, garmentType: e.target.value })}>
              {GARMENT_TEMPLATES[form.gender].map((gt) => <option key={gt} value={gt}>{gt}</option>)}
            </select>
          </div>
          <div className="hot-field">
            <label>Measurement Unit</label>
            <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
              <option value="inches">Inches (in)</option>
              <option value="cm">Centimeters (cm)</option>
            </select>
          </div>
          <div className="hot-field"><label>Chest / Bust ({form.unit})</label><input type="number" step="0.1" value={form.chest} onChange={(e) => setForm({ ...form, chest: e.target.value })} /></div>
          <div className="hot-field"><label>Waist ({form.unit})</label><input type="number" step="0.1" value={form.waist} onChange={(e) => setForm({ ...form, waist: e.target.value })} /></div>
          <div className="hot-field"><label>Hip ({form.unit})</label><input type="number" step="0.1" value={form.hip} onChange={(e) => setForm({ ...form, hip: e.target.value })} /></div>
          <div className="hot-field"><label>Shoulder ({form.unit})</label><input type="number" step="0.1" value={form.shoulder} onChange={(e) => setForm({ ...form, shoulder: e.target.value })} /></div>
          <div className="hot-field"><label>Sleeve Length ({form.unit})</label><input type="number" step="0.1" value={form.sleeveLength} onChange={(e) => setForm({ ...form, sleeveLength: e.target.value })} /></div>
          <div className="hot-field"><label>Neck / Collar ({form.unit})</label><input type="number" step="0.1" value={form.neck} onChange={(e) => setForm({ ...form, neck: e.target.value })} /></div>
          <div className="hot-field"><label>Inseam ({form.unit})</label><input type="number" step="0.1" value={form.inseam} onChange={(e) => setForm({ ...form, inseam: e.target.value })} /></div>
          <div className="hot-field"><label>Outseam ({form.unit})</label><input type="number" step="0.1" value={form.outseam} onChange={(e) => setForm({ ...form, outseam: e.target.value })} /></div>
          <div className="hot-field"><label>Garment Length ({form.unit})</label><input type="number" step="0.1" value={form.garmentLength} onChange={(e) => setForm({ ...form, garmentLength: e.target.value })} /></div>
          <div className="hot-field full">
            <label>Special Posture / Fitting Instructions</label>
            <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <div style={{ marginTop: '1.2rem', display: 'flex', gap: '0.65rem' }}>
          <button type="submit" className="btn-gold">{isEdit ? 'Update Measurement' : 'Save Measurement Profile'}</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/measurements')}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export function MeasurementTemplatesScreen() {
  const { navigate } = useRouter();
  return (
    <div>
      <PageHeader title="Measurement Templates" subtitle="Standard measurement fields for Men's & Women's garments" />
      <SubNavTabs items={MEASUREMENT_TABS} />
      <div className="hot-grid-2">
        {Object.entries(GARMENT_TEMPLATES).map(([gender, types]) => (
          <div key={gender} className="hot-card">
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Ruler size={18} color="#C49A3A" /> {gender}&apos;s Garment Templates
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {types.map((t) => (
                <div key={t} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', border: '1px solid #E8E5DE', borderRadius: 8 }}>
                  <strong>{t}</strong>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/measurements/new')}>Use Template</button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MeasurementDetailScreen({ measurementId, isPrint = false }) {
  const { navigate } = useRouter();
  const [m, setM] = useState(null);

  useEffect(() => {
    api.get('/api/measurements').then((d) => {
      setM((d.measurements || []).find((x) => x.id === measurementId) || null);
    });
  }, [measurementId]);

  if (!m) return <div className="hot-card">Loading measurement profile...</div>;

  return (
    <div>
      <PageHeader
        title={isPrint ? `Print Measurement Sheet — ${m.profile_name}` : m.profile_name}
        subtitle={`Customer: ${m.customer_name} · ${m.gender} · ${m.garment_type}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/measurements/${m.id}/edit`)}><Edit size={15} /> Edit</button>
            <button type="button" className="btn-gold" onClick={() => window.print()}><Printer size={15} /> Print Sheet</button>
          </>
        }
      />
      {!isPrint && <SubNavTabs items={MEASUREMENT_TABS} />}
      <div className="print-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #C49A3A', paddingBottom: '0.85rem', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ margin: 0 }}>HOUSE OF TAILORS — MEASUREMENT SHEET</h2>
            <div style={{ fontSize: '0.84rem', color: '#6B6A65' }}>Profile: {m.profile_name} · Unit: {m.unit}</div>
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.84rem' }}>
            <div><strong>Customer:</strong> {m.customer_name}</div>
            <div><strong>Date:</strong> {m.measured_date} · <strong>By:</strong> {m.recorded_by}</div>
          </div>
        </div>
        <div className="hot-grid-3">
          {[
            ['Chest / Bust', m.chest],
            ['Waist', m.waist],
            ['Hip', m.hip],
            ['Shoulder', m.shoulder],
            ['Sleeve Length', m.sleeve_length],
            ['Neck / Collar', m.neck],
            ['Inseam', m.inseam],
            ['Outseam', m.outseam],
            ['Garment Length', m.garment_length],
          ].map(([lbl, val]) => (
            <div key={lbl} style={{ padding: '0.7rem', border: '1px solid #E8E5DE', borderRadius: 8 }}>
              <div style={{ fontSize: '0.76rem', color: '#6B6A65' }}>{lbl}</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{val != null ? `${val} ${m.unit}` : '—'}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: '1rem', padding: '0.85rem', background: '#F8F7F3', borderRadius: 8 }}>
          <strong>Special Instructions:</strong> {m.notes || 'None'}
        </div>
      </div>
    </div>
  );
}
