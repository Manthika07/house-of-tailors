import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  FileText,
  GitCompare,
  History,
  Plus,
  Printer,
  Ruler,
  Save,
  ShoppingCart,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import MeasurementNav from './MeasurementNav';

const STEPS = [
  { id: 1, label: 'Customer & Profile' },
  { id: 2, label: 'Body Measurements' },
  { id: 3, label: 'Additional Details' },
  { id: 4, label: 'Preview & Save' },
];

const EXTRA_GROUPS = {
  trousers: [
    { key: 'trouser_waist', label: 'Trouser Waist' },
    { key: 'seat_hip', label: 'Seat / Hip' },
    { key: 'thigh', label: 'Thigh' },
    { key: 'knee', label: 'Knee' },
    { key: 'bottom_hem', label: 'Bottom Opening' },
    { key: 'outseam', label: 'Outseam Length' },
    { key: 'inseam', label: 'Inseam Length' },
    { key: 'front_rise', label: 'Front Rise' },
  ],
  vest: [
    { key: 'vest_chest', label: 'Vest Chest' },
    { key: 'vest_waist', label: 'Vest Waist' },
    { key: 'vest_front_length', label: 'Front Length' },
    { key: 'vest_back_length', label: 'Back Length' },
    { key: 'vest_shoulder', label: 'Vest Shoulder' },
  ],
  general: [
    { key: 'height', label: 'Total Height' },
    { key: 'weight_kg', label: 'Weight (kg)', noConvert: true },
    { key: 'neck_base', label: 'Neck Base' },
    { key: 'across_front', label: 'Across Front' },
    { key: 'across_back', label: 'Across Back' },
    { key: 'armhole', label: 'Armhole' },
  ],
};

function getInitials(name = '') {
  return String(name).trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'C';
}

// Technical Front & Back Garment SVG Schematic (tailor measurement lines)
function GarmentFrontBackSvg({ group = 'template' }) {
  if (group === 'trousers') {
    return (
      <svg width="170" height="128" viewBox="0 0 170 128" fill="none">
        <g transform="translate(8,6)">
          <path d="M18 12 H58 L62 108 H42 L38 48 L34 108 H14 Z" fill="#FDFBF6" stroke="#171717" strokeWidth="1.4" strokeLinejoin="round" />
          <line x1="18" y1="22" x2="58" y2="22" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
          <line x1="16" y1="42" x2="60" y2="42" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
          <line x1="15" y1="74" x2="36" y2="74" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
          <text x="38" y="121" fontSize="9" fill="#6B6A65" textAnchor="middle">Front</text>
        </g>
        <g transform="translate(92,6)">
          <path d="M18 12 H58 L62 108 H42 L38 48 L34 108 H14 Z" fill="#FDFBF6" stroke="#171717" strokeWidth="1.4" strokeLinejoin="round" />
          <line x1="38" y1="12" x2="38" y2="48" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
          <line x1="16" y1="36" x2="60" y2="36" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
          <text x="38" y="121" fontSize="9" fill="#6B6A65" textAnchor="middle">Back</text>
        </g>
      </svg>
    );
  }
  return (
    <svg width="176" height="128" viewBox="0 0 176 128" fill="none">
      {/* Front Jacket */}
      <g transform="translate(6,4)">
        <path d="M24 14 L38 8 L52 14 L70 28 L64 78 L54 78 L54 44 L54 102 L22 102 L22 44 L22 78 L12 78 L6 28 Z" fill="#FDFBF6" stroke="#171717" strokeWidth="1.35" strokeLinejoin="round" />
        <path d="M38 8 L38 56 M32 11 L38 36 L44 11" stroke="#171717" strokeWidth="1.1" />
        <line x1="22" y1="38" x2="54" y2="38" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="22" y1="62" x2="54" y2="62" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="22" y1="84" x2="54" y2="84" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
        <text x="38" y="118" fontSize="9" fill="#6B6A65" textAnchor="middle">Front View</text>
      </g>
      {/* Back Jacket */}
      <g transform="translate(94,4)">
        <path d="M24 14 L38 10 L52 14 L70 28 L64 78 L54 78 L54 44 L54 102 L22 102 L22 44 L22 78 L12 78 L6 28 Z" fill="#FDFBF6" stroke="#171717" strokeWidth="1.35" strokeLinejoin="round" />
        <line x1="38" y1="10" x2="38" y2="102" stroke="#9B7520" strokeWidth="0.9" strokeDasharray="2 2" />
        <line x1="16" y1="26" x2="60" y2="26" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="22" y1="44" x2="54" y2="44" stroke="#C49A3A" strokeWidth="1.2" strokeDasharray="3 2" />
        <text x="38" y="118" fontSize="9" fill="#6B6A65" textAnchor="middle">Back View</text>
      </g>
    </svg>
  );
}

// Mini suit preview graphic for right panel
function MiniSuitBadge() {
  return (
    <svg width="62" height="72" viewBox="0 0 62 72" fill="none">
      <rect x="1" y="1" width="60" height="70" rx="10" fill="#FAF6EC" stroke="#E5D9B9" />
      <path d="M20 14 L31 10 L42 14 L52 24 L48 56 L42 56 L42 32 L41 62 H21 L20 32 L20 56 L14 56 L10 24 Z" fill="#1F2A44" stroke="#111827" strokeWidth="1" />
      <path d="M27 12 L31 32 L35 12" fill="#FFFFFF" />
      <path d="M30 16 L32 16 L31.5 29 L30.5 29 Z" fill="#C49A3A" />
    </svg>
  );
}

export default function MeasurementFormScreen({ measurementId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(measurementId);
  const today = new Date().toISOString().slice(0, 10);

  const [step, setStep] = useState(1);
  const [measTab, setMeasTab] = useState('template');
  const [customers, setCustomers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [existingProfiles, setExistingProfiles] = useState([]);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [selectedTplId, setSelectedTplId] = useState('');
  const [autoNumber, setAutoNumber] = useState(true);
  const [currentVersion, setCurrentVersion] = useState(1);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [customVal, setCustomVal] = useState('');
  const [saving, setSaving] = useState(false);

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
    Promise.all([
      api.get('/api/customers'),
      api.get('/api/measurements/templates'),
      api.get('/api/measurements'),
    ]).then(([c, t, ex]) => {
      setCustomers(c.customers || []);
      setExistingProfiles(ex.measurements || []);
      const activeTpls = (t.templates || []).filter((x) => x.is_active);
      setTemplates(activeTpls);
      if (!isEdit) {
        const firstCus = c.customers?.[0];
        const firstTpl = activeTpls.find((x) => x.gender === 'Men') || activeTpls[0];
        setForm((f) => ({
          ...f,
          customerId: firstCus?.id || '',
          profileName: firstCus ? `${firstCus.full_name.split(' ')[0]} – ${firstTpl?.garment_type || 'Formal Suit'}` : '',
          gender: firstTpl?.gender || 'Men',
          garmentType: firstTpl?.garment_type || '',
          unit: firstTpl?.default_unit || 'inches',
        }));
        setSelectedTplId(firstTpl?.id || '');
      }
    }).catch(() => {});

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
        setCurrentVersion((m.current_version || 1) + 1);
        if (m.template_id) setSelectedTplId(m.template_id);
      }).catch((ex) => setError(ex.message));
    }
  }, [measurementId, isEdit]);

  const genderTemplates = templates.filter((t) => t.gender === form.gender);
  const activeTemplate = templates.find((t) => t.id === selectedTplId) || genderTemplates.find((t) => t.garment_type === form.garmentType) || genderTemplates[0];
  const selectedCustomer = customers.find((c) => c.id === form.customerId);

  const templateFields = activeTemplate?.fields || [];
  const templateKeys = useMemo(() => new Set(templateFields.map((f) => f.key)), [templateFields]);
  const extraGroupKeys = useMemo(() => {
    const s = new Set();
    Object.values(EXTRA_GROUPS).forEach((arr) => arr.forEach((f) => s.add(f.key)));
    return s;
  }, []);
  const customEntries = Object.entries(form.values).filter(([k]) => !templateKeys.has(k) && !extraGroupKeys.has(k));

  // Progress Metrics
  const reqFields = templateFields.filter((f) => f.required);
  const optFields = templateFields.filter((f) => !f.required);
  const reqDone = reqFields.filter((f) => form.values[f.key] !== undefined && form.values[f.key] !== '').length;
  const optDone = optFields.filter((f) => form.values[f.key] !== undefined && form.values[f.key] !== '').length;
  const tplDone = reqDone + optDone;
  const totalTpl = templateFields.length || 1;
  const progressPct = Math.round((tplDone / totalTpl) * 100);
  const unitShort = form.unit === 'cm' ? 'cm' : 'in';

  function flash(text) {
    setMsg(text);
    setTimeout(() => setMsg(''), 2800);
  }

  // Live automatic unit conversion (in <-> cm)
  function handleUnitChange(nextUnit) {
    if (nextUnit === form.unit) return;
    const factor = nextUnit === 'cm' ? 2.54 : 1 / 2.54;
    const converted = {};
    for (const [k, v] of Object.entries(form.values)) {
      if (v === '' || v === null || v === undefined || k === 'weight_kg' || Number.isNaN(Number(v))) {
        converted[k] = v;
      } else {
        converted[k] = String(Math.round(Number(v) * factor * 10) / 10);
      }
    }
    setForm((f) => ({ ...f, unit: nextUnit, values: converted }));
    flash(`Converted all entered values to ${nextUnit === 'cm' ? 'Centimeters (cm)' : 'Inches (in)'}.`);
  }

  function handleImportDefaults() {
    if (!activeTemplate) return;
    const nextVals = { ...form.values };
    for (const f of templateFields) {
      if (nextVals[f.key] === undefined || nextVals[f.key] === '') {
        nextVals[f.key] = f.default_value ?? '';
      }
    }
    setForm((f) => ({ ...f, values: nextVals }));
    flash(`Synced ${templateFields.length} fields from template ${activeTemplate.template_code}.`);
  }

  function handleCopyExisting(profile) {
    setCopyModalOpen(false);
    const vals = profile.values || {};
    setForm((f) => ({ ...f, unit: profile.unit || f.unit, values: { ...f.values, ...vals } }));
    flash(`Copied measurements from "${profile.profile_name}".`);
  }

  function handleAddCustomField() {
    if (!customKey.trim()) return;
    const key = customKey.trim().toLowerCase().replace(/\s+/g, '_');
    setForm((f) => ({ ...f, values: { ...f.values, [key]: customVal } }));
    setCustomKey('');
    setCustomVal('');
  }

  function removeCustomField(key) {
    setForm((f) => {
      const next = { ...f.values };
      delete next[key];
      return { ...f, values: next };
    });
  }

  async function save(status = 'Active', nextAction = 'view') {
    setError('');
    if (!form.customerId || !form.profileName.trim()) {
      setError('Customer and Measurement Profile Name are required.');
      setStep(1);
      return;
    }
    if (status === 'Active' && activeTemplate) {
      const missing = reqFields.filter((f) => form.values[f.key] === undefined || form.values[f.key] === '');
      if (missing.length > 0) {
        setError(`Please fill required fields: ${missing.map((m) => m.label).join(', ')}`);
        setStep(2);
        return;
      }
    }
    setSaving(true);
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
      if (nextAction === 'order') navigate('/orders/create');
      else if (nextAction === 'print') navigate(`/measurements/${id}/print`);
      else navigate(`/measurements/${id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const filledEntries = Object.entries(form.values).filter(([, v]) => v !== '' && v !== null && v !== undefined);

  return (
    <div>
      {/* Breadcrumb */}
      <div className="mbm-breadcrumb no-print">
        <span>House of Tailors</span>
        <span>›</span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/measurements')}>Measurements</span>
        <span>›</span>
        <strong>{isEdit ? 'Edit Profile' : 'Create Profile'}</strong>
      </div>

      {/* Header */}
      <div className="mbd-header" style={{ marginBottom: '0.65rem' }}>
        <div>
          <h1 className="mbd-title">{isEdit ? 'Edit Measurement Profile (New Version)' : 'Create Measurement Profile'}</h1>
          <div className="mbd-subtitle">Build a reusable measurement profile with templates, live unit conversion, body measurements, and fitting details.</div>
        </div>
      </div>

      <MeasurementNav />
      {error && <div className="hot-alert-error no-print" style={{ marginBottom: '0.8rem' }}>{error}</div>}
      {msg && <div className="hot-alert-success no-print" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      {/* Main 2-Column Studio Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 310px', gap: '0.95rem', alignItems: 'start' }}>
        {/* LEFT: Stepper + Active Form Sections */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {/* 4-Step Wizard Bar */}
          <div className="mbd-panel no-print" style={{ padding: '0.7rem 1rem', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            {STEPS.map((s) => {
              const active = step === s.id;
              const done = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    background: 'none',
                    border: 0,
                    cursor: 'pointer',
                    padding: '0.2rem 0.35rem',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                    color: active ? '#171717' : done ? '#1B7A2C' : '#6B6A65',
                  }}
                >
                  <span style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    background: active ? '#C49A3A' : done ? '#EAF7EC' : '#F1EFE9',
                    color: active ? '#FFFFFF' : done ? '#1B7A2C' : '#5D5A52',
                  }}>
                    {done ? '✓' : s.id}
                  </span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          {/* STEP 1: Customer & Profile (Also visible cleanly when step === 1) */}
          {step === 1 && (
            <>
              <div className="mbd-panel">
                <div className="mbd-panel-head" style={{ marginBottom: '0.65rem' }}>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#C49A3A', color: '#FFFFFF', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>A</span>
                    Customer Information
                  </h3>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '0.85rem', alignItems: 'end' }}>
                  <div className="hot-field">
                    <label>Select Customer *</label>
                    <select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} disabled={isEdit} style={{ height: 42 }}>
                      {customers.map((c) => <option key={c.id} value={c.id}>{c.customer_code} — {c.full_name} ({c.phone})</option>)}
                    </select>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#5D5A52' }}>Customer Summary</span>
                    <div style={{ padding: '0.52rem 0.85rem', borderRadius: 11, background: '#FAF6EC', border: '1px solid #EAE0C4', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="mbm-avatar" style={{ width: 34, height: 34, fontSize: '0.74rem' }}>{getInitials(selectedCustomer?.full_name)}</span>
                        <div style={{ fontSize: '0.8rem' }}>
                          <div style={{ fontWeight: 800, color: '#171717' }}>{selectedCustomer?.full_name || '—'} <span style={{ color: '#9B7520', fontWeight: 600 }}>| {selectedCustomer?.gender || '—'}</span></div>
                          <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{selectedCustomer?.phone || '—'}</div>
                        </div>
                      </div>
                      {selectedCustomer && (
                        <button type="button" className="mbm-icon-btn" title="Open Customer" onClick={() => navigate(`/customers/${selectedCustomer.id}`)}><Edit3 size={13} /></button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mbd-panel">
                <div className="mbd-panel-head" style={{ marginBottom: '0.65rem' }}>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#C49A3A', color: '#FFFFFF', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>B</span>
                    Measurement Profile & Template
                  </h3>
                </div>
                <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                  <div className="hot-field">
                    <label>Profile Name *</label>
                    <input value={form.profileName} onChange={(e) => setForm({ ...form, profileName: e.target.value })} placeholder="e.g. Nimal – Navy Formal Suit" />
                  </div>
                  <div className="hot-field">
                    <label>Garment Category *</label>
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
                      {genderTemplates.map((t) => <option key={t.id} value={t.id}>{t.template_code} — {t.name}</option>)}
                    </select>
                  </div>
                  <div className="hot-field">
                    <label>Measurement Unit * <span style={{ fontSize: '0.68rem', color: '#9B7520', fontWeight: 600 }}>(Auto-converts!)</span></label>
                    <select value={form.unit} onChange={(e) => handleUnitChange(e.target.value)}>
                      <option value="inches">Inches (in)</option>
                      <option value="cm">Centimeters (cm)</option>
                    </select>
                  </div>
                  <div className="hot-field">
                    <label>Measurement Date *</label>
                    <input type="date" value={form.measuredDate} onChange={(e) => setForm({ ...form, measuredDate: e.target.value })} />
                  </div>
                  <div className="hot-field">
                    <label>Version</label>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 40, padding: '0 0.75rem', borderRadius: 8, border: '1px solid #E5DFD2', background: '#FAF9F5' }}>
                      <strong style={{ fontSize: '0.86rem' }}>V{currentVersion}</strong>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: 0, fontSize: '0.73rem', fontWeight: 600, cursor: 'pointer' }}>
                        <span>Auto Number</span>
                        <input type="checkbox" checked={autoNumber} onChange={(e) => setAutoNumber(e.target.checked)} style={{ accentColor: '#C49A3A' }} />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* STEP 2: Body Measurements Studio */}
          {step === 2 && (
            <div className="mbd-panel">
              <div className="mbd-panel-head" style={{ flexWrap: 'wrap', gap: 8 }}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#C49A3A', color: '#FFFFFF', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>C</span>
                  Body Measurements — {activeTemplate?.name || form.garmentType} ({form.unit})
                </h3>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }} className="no-print">
                  <div style={{ display: 'inline-flex', borderRadius: 8, border: '1px solid #E5DFD2', overflow: 'hidden', background: '#FAF9F5' }}>
                    {[
                      { id: 'inches', label: 'in' },
                      { id: 'cm', label: 'cm' },
                    ].map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleUnitChange(u.id)}
                        title={`Convert all entered values to ${u.id === 'cm' ? 'Centimeters' : 'Inches'}`}
                        style={{
                          padding: '0.3rem 0.62rem',
                          border: 0,
                          fontSize: '0.73rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          background: form.unit === u.id ? '#C49A3A' : 'transparent',
                          color: form.unit === u.id ? '#FFFFFF' : '#5D5A52',
                        }}
                      >
                        {u.label}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="btn-outline btn-sm" onClick={handleImportDefaults}><FileText size={12} /> Import from Template</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => setCopyModalOpen(true)}><Copy size={12} /> Copy from Existing</button>
                </div>
              </div>

              {/* Inner Sub-Tabs */}
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                {[
                  { id: 'template', label: `${activeTemplate?.garment_type || 'Upper'} (Template)` },
                  { id: 'trousers', label: 'Trousers (Lower)' },
                  { id: 'vest', label: 'Vest (Optional)' },
                  { id: 'general', label: 'General' },
                  { id: 'custom', label: `Custom Fields (${customEntries.length})` },
                ].map((tb) => (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setMeasTab(tb.id)}
                    style={{
                      padding: '0.36rem 0.72rem',
                      borderRadius: 8,
                      border: measTab === tb.id ? '1.5px solid #C49A3A' : '1px solid #E6E0D3',
                      background: measTab === tb.id ? 'linear-gradient(135deg, #FBF0CD, #F2DD99)' : '#FFFFFF',
                      color: '#171717',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {tb.label}
                  </button>
                ))}
              </div>

              {/* Tailor Guide */}
              <div style={{ padding: '0.52rem 0.8rem', background: '#FEF9EC', border: '1px solid #EFE1B8', borderRadius: 9, fontSize: '0.76rem', color: '#6E5212', marginBottom: '0.85rem' }}>
                <strong>Tailor Guide:</strong> {activeTemplate?.instructions || 'Measure over a dress shirt. Keep tape snug but not tight around chest, waist, and hips.'}
              </div>

              {measTab !== 'custom' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '190px minmax(0, 1fr)', gap: '1rem', alignItems: 'start' }}>
                  <div style={{ background: '#FAF8F2', border: '1px solid #ECE7DA', borderRadius: 12, padding: '0.7rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <GarmentFrontBackSvg group={measTab} />
                    <span style={{ fontSize: '0.67rem', color: '#7D786E', fontWeight: 600, marginTop: 4 }}>Unit: {form.unit}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.72rem' }}>
                    {(measTab === 'template' ? templateFields : EXTRA_GROUPS[measTab] || []).map((f) => (
                      <div key={f.key} className="hot-field">
                        <label style={{ fontSize: '0.75rem' }}>{f.label} {f.required && <span style={{ color: '#B42318' }}>*</span>}</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type="number"
                            step="0.1"
                            value={form.values[f.key] ?? ''}
                            onChange={(e) => setForm((prev) => ({ ...prev, values: { ...prev.values, [f.key]: e.target.value } }))}
                            placeholder="0.0"
                            style={{ paddingRight: '2.3rem', fontWeight: 700 }}
                          />
                          <span style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', fontSize: '0.7rem', fontWeight: 700, color: '#8A857B' }}>
                            {f.noConvert ? '' : unitShort}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: '0.8rem' }}>
                    {customEntries.length === 0 ? (
                      <div style={{ color: '#6B6A65', fontSize: '0.8rem' }}>No custom fields added yet.</div>
                    ) : customEntries.map(([k, v]) => (
                      <div key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0.36rem 0.7rem', borderRadius: 8, background: '#FAF5E8', border: '1px solid #EAE0C4', fontSize: '0.8rem' }}>
                        <strong style={{ textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}:</strong> {v} {unitShort}
                        <button type="button" style={{ background: 'none', border: 0, color: '#B42318', cursor: 'pointer', padding: 0, display: 'inline-flex' }} onClick={() => removeCustomField(k)}><Trash2 size={12} /></button>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input placeholder="Field name (e.g. Elbow, Cuff Width)" value={customKey} onChange={(e) => setCustomKey(e.target.value)} style={{ height: 38, flex: '1 1 200px', padding: '0 0.75rem', borderRadius: 8, border: '1px solid #E5DFD2' }} />
                    <input type="number" step="0.1" placeholder={`Value (${unitShort})`} value={customVal} onChange={(e) => setCustomVal(e.target.value)} style={{ height: 38, width: 120, padding: '0 0.75rem', borderRadius: 8, border: '1px solid #E5DFD2' }} />
                    <button type="button" className="btn-gold btn-sm" onClick={handleAddCustomField}><Plus size={14} /> Add Custom Field</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Additional Details */}
          {step === 3 && (
            <div className="mbd-panel">
              <div className="mbd-panel-head">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#C49A3A', color: '#FFFFFF', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>D</span>
                  Fit Preferences, Posture & Fitting Notes
                </h3>
              </div>
              <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className="hot-field">
                  <label>Fit Preference</label>
                  <select value={form.fitPreference} onChange={(e) => setForm({ ...form, fitPreference: e.target.value })}>
                    <option>Slim Fit</option>
                    <option>Tailored Fit</option>
                    <option>Classic Fit</option>
                    <option>Relaxed Fit</option>
                  </select>
                </div>
                <div className="hot-field">
                  <label>Posture / Shoulder Notes</label>
                  <input value={form.postureNotes} onChange={(e) => setForm({ ...form, postureNotes: e.target.value })} placeholder="e.g. Slight right shoulder slope, erect posture" />
                </div>
                <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
                  <label>Special Requirements</label>
                  <input value={form.specialRequirements} onChange={(e) => setForm({ ...form, specialRequirements: e.target.value })} placeholder="e.g. Extra seam allowance in waist for future adjustment" />
                </div>
                <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
                  <label>Tailoring Notes</label>
                  <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Additional notes for the master cutter & stitching floor..." />
                </div>
                {isEdit && (
                  <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Version Change Reason</label>
                    <input value={form.changeReason} onChange={(e) => setForm({ ...form, changeReason: e.target.value })} placeholder="e.g. Updated after first fitting trial" />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Preview & Save Sheet */}
          {step === 4 && (
            <div className="mbd-panel">
              <div className="mbd-panel-head">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Eye size={17} color="#9B7520" /> Measurement Sheet Preview
                </h3>
                <button type="button" className="btn-outline btn-sm no-print" onClick={() => window.print()}><Printer size={13} /> Print Sheet</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', padding: '0.75rem', borderRadius: 10, background: '#FAF8F2', border: '1px solid #ECE7DA', marginBottom: '0.9rem', fontSize: '0.82rem' }}>
                <div><strong>Profile:</strong> {form.profileName || '—'}</div>
                <div><strong>Customer:</strong> {selectedCustomer?.full_name || '—'}</div>
                <div><strong>Garment:</strong> {form.gender} • {activeTemplate?.name || form.garmentType}</div>
                <div><strong>Fit:</strong> {form.fitPreference}</div>
                <div><strong>Unit:</strong> {form.unit}</div>
                <div><strong>Date / Version:</strong> {form.measuredDate} (V{currentVersion})</div>
              </div>
              {filledEntries.length === 0 ? (
                <div style={{ color: '#6B6A65', fontSize: '0.82rem', padding: '1rem', textAlign: 'center' }}>No measurement values entered yet. Go to Step 2 to record measurements.</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem' }}>
                  {filledEntries.map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0.65rem', borderRadius: 8, border: '1px solid #EFECE3', fontSize: '0.8rem' }}>
                      <span style={{ color: '#5D5A52', textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</span>
                      <strong>{v} {k === 'weight_kg' ? 'kg' : unitShort}</strong>
                    </div>
                  ))}
                </div>
              )}
              {(form.postureNotes || form.specialRequirements || form.notes) && (
                <div style={{ marginTop: '0.9rem', paddingTop: '0.7rem', borderTop: '1px solid #EFECE3', fontSize: '0.8rem', color: '#3E3B34' }}>
                  {form.postureNotes && <div><strong>Posture:</strong> {form.postureNotes}</div>}
                  {form.specialRequirements && <div><strong>Special Requirements:</strong> {form.specialRequirements}</div>}
                  {form.notes && <div><strong>Notes:</strong> {form.notes}</div>}
                </div>
              )}
            </div>
          )}

          {/* Bottom Navigation Action Bar */}
          <div className="mbd-panel no-print" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '0.75rem 1rem' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-outline" onClick={() => navigate('/measurements')}><ChevronLeft size={14} /> Cancel</button>
              {step > 1 && <button type="button" className="btn-outline" onClick={() => setStep((s) => s - 1)}>Previous</button>}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn-outline" disabled={saving} onClick={() => save('Draft')}>Save as Draft</button>
              {step < 4 ? (
                <button type="button" className="btn-gold" onClick={() => setStep((s) => s + 1)}>
                  Next: {STEPS[step]?.label} <ChevronRight size={14} />
                </button>
              ) : (
                <button type="button" className="btn-gold" disabled={saving} onClick={() => save('Active')}>
                  <Save size={14} /> {saving ? 'Saving...' : 'Save Measurement Profile'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Sticky Profile Overview, Progress, Quick Actions & Related */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', position: 'sticky', top: '1rem' }} className="no-print">
          {/* Profile Overview */}
          <div className="mbd-panel">
            <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.94rem', fontWeight: 800 }}>Profile Overview</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '0.94rem', color: '#171717', lineHeight: 1.25 }}>{form.profileName || 'Untitled Profile'}</div>
                <div style={{ fontSize: '0.72rem', color: '#6B6A65', marginTop: 2 }}>{form.gender}&apos;s Garments • {activeTemplate?.garment_type || form.garmentType}</div>
                {activeTemplate && (
                  <span style={{ display: 'inline-block', marginTop: 6, padding: '0.16rem 0.5rem', borderRadius: 6, background: '#EAF7EC', color: '#1B7A2C', fontSize: '0.67rem', fontWeight: 800 }}>
                    Template: {activeTemplate.template_code}
                  </span>
                )}
                <div style={{ marginTop: 8, fontSize: '0.73rem', color: '#4E4A42', lineHeight: 1.65 }}>
                  <div><strong>Customer:</strong> {selectedCustomer?.full_name || '—'}</div>
                  <div><strong>Unit:</strong> {form.unit === 'cm' ? 'Centimeters (cm)' : 'Inches (in)'}</div>
                  <div><strong>Date:</strong> {form.measuredDate}</div>
                  <div><strong>Version:</strong> V{currentVersion}</div>
                </div>
              </div>
              <MiniSuitBadge />
            </div>
          </div>

          {/* Measurement Progress */}
          <div className="mbd-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800 }}>Measurement Progress</h3>
              <span style={{ fontSize: '0.69rem', color: '#6B6A65', fontWeight: 600 }}>{tplDone} of {templateFields.length}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '0.65rem' }}>
              <div style={{ flex: 1, height: 8, borderRadius: 99, background: '#EEEAE0', overflow: 'hidden' }}>
                <div style={{ width: `${progressPct}%`, height: '100%', borderRadius: 99, background: progressPct === 100 ? '#1F7A2B' : '#C49A3A', transition: 'width 0.25s ease' }} />
              </div>
              <strong style={{ fontSize: '0.78rem', color: '#171717' }}>{progressPct}%</strong>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.75rem', color: '#3E3B34' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><CheckCircle2 size={13} color={reqDone === reqFields.length ? '#1F7A2B' : '#C49A3A'} /> Required Measurements</span>
                <strong>{reqDone}/{reqFields.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Ruler size={13} color="#9B7520" /> Optional Measurements</span>
                <strong>{optDone}/{optFields.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><CheckCircle2 size={13} color="#1F7A2B" /> Total Recorded Fields</span>
                <strong>{filledEntries.length}</strong>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mbd-panel">
            <h3 style={{ margin: '0 0 0.6rem', fontSize: '0.92rem', fontWeight: 800 }}>Quick Actions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'center' }} onClick={() => save('Draft')}><Save size={12} /> Save Draft</button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'center' }} onClick={() => setStep(4)}><Eye size={12} /> Preview</button>
              <button type="button" className="btn-outline btn-sm" style={{ justifyContent: 'center' }} onClick={() => window.print()}><Printer size={12} /> Print</button>
              <button type="button" className="btn-gold btn-sm" style={{ justifyContent: 'center' }} onClick={() => save('Active', 'order')}><ShoppingCart size={12} /> Save & Order</button>
            </div>
          </div>

          {/* Related Links */}
          <div className="mbd-panel">
            <h3 style={{ margin: '0 0 0.55rem', fontSize: '0.92rem', fontWeight: 800 }}>Related</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {[
                { label: 'View Customer Profile', icon: User, path: selectedCustomer ? `/customers/${selectedCustomer.id}` : '/customers' },
                { label: 'Measurement History', icon: History, path: '/measurements/history' },
                { label: 'Compare Measurements', icon: GitCompare, path: '/measurements/compare' },
                { label: 'Create Order for Profile', icon: ShoppingCart, path: '/orders/create' },
              ].map((rl) => {
                const Icon = rl.icon;
                return (
                  <button
                    key={rl.label}
                    type="button"
                    onClick={() => navigate(rl.path)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.48rem 0.62rem', borderRadius: 8, border: '1px solid #EFECE3', background: '#FDFBF6', cursor: 'pointer', fontSize: '0.76rem', fontWeight: 600, color: '#24221D' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><Icon size={13} color="#9B7520" /> {rl.label}</span>
                    <ChevronRight size={13} color="#8A857B" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Copy from Existing Profile Modal */}
      {copyModalOpen && (
        <div className="hot-modal-backdrop" onClick={() => setCopyModalOpen(false)}>
          <div className="hot-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0 }}>Copy from Existing Measurement Profile</h3>
              <button type="button" className="mbm-icon-btn" aria-label="Close modal" onClick={() => setCopyModalOpen(false)}><X size={14} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 320, overflowY: 'auto' }}>
              {existingProfiles.length === 0 ? (
                <div style={{ color: '#6B6A65', fontSize: '0.84rem' }}>No saved profiles available yet.</div>
              ) : existingProfiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleCopyExisting(p)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', borderRadius: 9, border: '1px solid #E8E3D7', background: '#FDFBF6', cursor: 'pointer', textAlign: 'left' }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#171717' }}>{p.profile_name}</div>
                    <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{p.customer_name} • {p.garment_type} • {p.unit}</div>
                  </div>
                  <span className="badge badge-gold">Clone</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
