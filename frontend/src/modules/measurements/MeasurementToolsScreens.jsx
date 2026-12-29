import { useEffect, useState } from 'react';
import { Edit, Plus, PlusCircle, Printer, RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { DataTable, PageHeader, StatusBadge } from '../../components/ui';
import MeasurementNav from './MeasurementNav';

// TEMPLATE LIST
export function MeasurementTemplatesScreen() {
  const { navigate } = useRouter();
  const [templates, setTemplates] = useState([]);
  useEffect(() => {
    api.get('/api/measurements/templates').then((d) => setTemplates(d.templates || [])).catch(() => {});
  }, []);

  return (
    <div>
      <PageHeader
        title="Measurement Templates Management"
        subtitle="Garment templates are decoupled from customer profiles so updates never lose history"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/measurements/templates/new')}><PlusCircle size={15} /> Create Template</button>}
      />
      <MeasurementNav />
      <div className="hot-grid-3">
        {templates.map((t) => (
          <div key={t.id} className="hot-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ color: '#9B7520' }}>{t.template_code} · {t.gender}</strong>
              <StatusBadge status={t.is_active ? 'Active' : 'Inactive'} />
            </div>
            <h3 style={{ margin: '0 0 0.35rem', fontSize: '1rem' }}>{t.name}</h3>
            <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginBottom: 10 }}>
              {t.fields.length} fields · Unit: {t.default_unit}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 12 }}>
              {t.fields.map((f) => (
                <span key={f.key} className="badge badge-gray">{f.label}{f.required ? ' *' : ''}</span>
              ))}
            </div>
            <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/measurements/templates/${t.id}/edit`)}><Edit size={13} /> Edit Template</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// CREATE / EDIT TEMPLATE
export function TemplateFormScreen({ templateId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(templateId);
  const [form, setForm] = useState({
    name: '',
    gender: 'Men',
    garmentType: '',
    defaultUnit: 'inches',
    instructions: '',
    isActive: true,
    fields: [{ key: 'chest', label: 'Chest', required: true }, { key: 'waist', label: 'Waist', required: true }],
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/api/measurements/templates/${templateId}`).then(({ template: t }) => {
        setForm({
          name: t.name,
          gender: t.gender,
          garmentType: t.garment_type,
          defaultUnit: t.default_unit,
          instructions: t.instructions || '',
          isActive: Boolean(t.is_active),
          fields: t.fields || [],
        });
      });
    }
  }, [templateId, isEdit]);

  function addField() {
    setForm((f) => ({ ...f, fields: [...f.fields, { key: `field_${f.fields.length + 1}`, label: '', required: false }] }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanFields = form.fields.map((fld) => ({
      key: (fld.key || fld.label).toLowerCase().replace(/\s+/g, '_'),
      label: fld.label,
      required: Boolean(fld.required),
    }));
    if (isEdit) await api.put(`/api/measurements/templates/${templateId}`, { ...form, fields: cleanFields });
    else await api.post('/api/measurements/templates', { ...form, fields: cleanFields });
    navigate('/measurements/templates');
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Measurement Template' : 'Create Measurement Template'} subtitle="Configure dynamic fields, required flags, and instructions" />
      <MeasurementNav />
      <form className="hot-card" onSubmit={handleSubmit}>
        <div className="hot-form-grid" style={{ marginBottom: '1rem' }}>
          <div className="hot-field"><label>Template Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="hot-field"><label>Garment Type *</label><input required value={form.garmentType} onChange={(e) => setForm({ ...form, garmentType: e.target.value })} /></div>
          <div className="hot-field"><label>Category</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="Men">Men</option><option value="Women">Women</option></select></div>
          <div className="hot-field"><label>Default Unit</label><select value={form.defaultUnit} onChange={(e) => setForm({ ...form, defaultUnit: e.target.value })}><option value="inches">Inches</option><option value="cm">CM</option></select></div>
          <div className="hot-field full"><label>Measurement Instructions</label><textarea rows={2} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <strong>Template Fields ({form.fields.length})</strong>
          <button type="button" className="btn-outline btn-sm" onClick={addField}><Plus size={14} /> Add Field</button>
        </div>
        {form.fields.map((fld, idx) => (
          <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 38px', gap: 8, alignItems: 'center', marginBottom: 6 }}>
            <input placeholder="Field Label (e.g. Chest)" value={fld.label} onChange={(e) => setForm((f) => ({ ...f, fields: f.fields.map((x, i) => i === idx ? { ...x, label: e.target.value, key: e.target.value.toLowerCase().replace(/\s+/g, '_') } : x) }))} style={{ height: 34, padding: '0 0.65rem', borderRadius: 6, border: '1px solid #E8E5DE' }} />
            <label style={{ fontSize: '0.8rem', display: 'flex', gap: 4, alignItems: 'center' }}>
              <input type="checkbox" checked={fld.required} onChange={(e) => setForm((f) => ({ ...f, fields: f.fields.map((x, i) => i === idx ? { ...x, required: e.target.checked } : x) }))} /> Required
            </label>
            <button type="button" className="btn-outline btn-sm" onClick={() => setForm((f) => ({ ...f, fields: f.fields.filter((_, i) => i !== idx) }))}><Trash2 size={13} /></button>
          </div>
        ))}
        <div style={{ marginTop: '1.2rem', display: 'flex', gap: 8 }}>
          <button type="submit" className="btn-gold">Save Template</button>
          <button type="button" className="btn-outline" onClick={() => navigate('/measurements/templates')}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

// HISTORY
export function MeasurementHistoryScreen() {
  const { navigate } = useRouter();
  const [versions, setVersions] = useState([]);
  useEffect(() => {
    api.get('/api/measurements/history').then((d) => setVersions(d.versions || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Measurement History & Version Log" subtitle="Immutable chronological log of every measurement revision" />
      <MeasurementNav />
      <DataTable
        rows={versions}
        exportName="measurement-version-history.csv"
        columns={[
          { header: 'Measurement ID', accessor: 'measurement_code', render: (r) => <button type="button" className="om-link" onClick={() => navigate(`/measurements/${r.measurement_id}`)}>{r.measurement_code}</button> },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Profile', accessor: 'profile_name' },
          { header: 'Version', accessor: 'version_no', render: (r) => <StatusBadge status={`V${r.version_no}`} /> },
          { header: 'Change Reason', accessor: 'change_reason' },
          { header: 'Updated By', accessor: 'updated_by' },
          { header: 'Timestamp', accessor: 'created_at' },
        ]}
      />
    </div>
  );
}

// COMPARE
export function MeasurementCompareScreen() {
  const [list, setList] = useState([]);
  const [idA, setIdA] = useState('');
  const [idB, setIdB] = useState('');

  useEffect(() => {
    api.get('/api/measurements').then((d) => {
      const m = d.measurements || [];
      setList(m);
      if (m[0]) setIdA(m[0].id);
      if (m[1]) setIdB(m[1].id);
    });
  }, []);

  const profA = list.find((x) => x.id === idA);
  const profB = list.find((x) => x.id === idB);
  const allKeys = Array.from(new Set([...Object.keys(profA?.values || {}), ...Object.keys(profB?.values || {})]));

  return (
    <div>
      <PageHeader title="Measurement Comparison" subtitle="Compare any two measurement profiles side by side to review fitting differences" />
      <MeasurementNav />
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="hot-field"><label>Profile A</label><select value={idA} onChange={(e) => setIdA(e.target.value)}>{list.map((m) => <option key={m.id} value={m.id}>{m.measurement_code} · {m.profile_name}</option>)}</select></div>
        <div className="hot-field"><label>Profile B</label><select value={idB} onChange={(e) => setIdB(e.target.value)}>{list.map((m) => <option key={m.id} value={m.id}>{m.measurement_code} · {m.profile_name}</option>)}</select></div>
      </div>

      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Measurement Field</th><th>{profA?.profile_name || 'Profile A'}</th><th>{profB?.profile_name || 'Profile B'}</th><th>Difference</th></tr></thead>
          <tbody>
            {allKeys.map((k) => {
              const a = profA?.values?.[k];
              const b = profB?.values?.[k];
              const diff = a != null && b != null ? (Number(b) - Number(a)).toFixed(1) : '—';
              return (
                <tr key={k}>
                  <td style={{ textTransform: 'capitalize' }}><strong>{k.replace(/_/g, ' ')}</strong></td>
                  <td>{a != null ? `${a} ${profA?.unit}` : '—'}</td>
                  <td>{b != null ? `${b} ${profB?.unit}` : '—'}</td>
                  <td>{diff !== '—' ? <span className="badge badge-gold">{Number(diff) > 0 ? `+${diff}` : diff}</span> : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// SHEETS HUB
export function MeasurementSheetsScreen() {
  const { navigate } = useRouter();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api.get('/api/measurements').then((d) => setRows(d.measurements || [])).catch(() => {});
  }, []);
  return (
    <div>
      <PageHeader title="Printable Measurement Sheets (A4 / PDF)" subtitle="Select any profile to open a branded printable measurement sheet with signature area" />
      <MeasurementNav />
      <div className="hot-grid-3">
        {rows.map((m) => (
          <div key={m.id} className="hot-card">
            <strong style={{ color: '#9B7520' }}>{m.measurement_code}</strong>
            <h3 style={{ margin: '0.25rem 0', fontSize: '1rem' }}>{m.profile_name}</h3>
            <div style={{ fontSize: '0.82rem', color: '#6B6A65', marginBottom: 10 }}>{m.customer_name} · {m.garment_type}</div>
            <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/measurements/${m.id}/print`)}><Printer size={14} /> Open A4 Sheet</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ARCHIVE
export function ArchivedMeasurementsScreen() {
  const [rows, setRows] = useState([]);
  const load = () => api.get('/api/measurements/archived').then((d) => setRows(d.measurements || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function restore(id) {
    await api.patch(`/api/measurements/${id}/restore`, {});
    load();
  }
  return (
    <div>
      <PageHeader title="Archived Measurement Profiles" subtitle="Restore archived profiles without losing version history" />
      <MeasurementNav />
      <DataTable
        rows={rows}
        emptyText="No archived measurement profiles."
        columns={[
          { header: 'ID', accessor: 'measurement_code' },
          { header: 'Customer', accessor: 'customer_name' },
          { header: 'Profile', accessor: 'profile_name' },
          { header: 'Garment', accessor: 'garment_type' },
          { header: 'Archived At', accessor: 'archived_at' },
          { header: 'Reason', accessor: 'archive_reason' },
          { header: 'Action', render: (r) => <button type="button" className="btn-gold btn-sm" onClick={() => restore(r.id)}><RotateCcw size={13} /> Restore</button> },
        ]}
      />
    </div>
  );
}
