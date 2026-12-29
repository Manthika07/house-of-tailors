import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader } from '../../components/ui';
import DesignNav from './DesignNav';

export default function DesignFormScreen({ designId = null }) {
  const { navigate } = useRouter();
  const isEdit = Boolean(designId);
  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [fabrics, setFabrics] = useState([]);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    audience: 'For Him',
    category: 'Formal Suits',
    subcategory: '',
    collectionId: '',
    designType: 'Standard',
    status: 'Active',
    description: '',
    fitType: 'Tailored Fit',
    defaultFabric: '',
    availableColors: '',
    basePrice: 35000,
    estimatedMaterialCost: 14000,
    estimatedLabourCost: 10000,
    customizationCharges: 0,
    measurementTemplateId: '',
    isFeatured: false,
    tags: '',
    internalNotes: '',
    specs: { collar: 'Notch Lapel', sleeve: 'Full Sleeve', pocket: 'Flap Pocket', buttons: '2-Button' },
  });

  useEffect(() => {
    Promise.all([
      api.get('/api/designs/categories'),
      api.get('/api/designs/collections'),
      api.get('/api/measurements/templates'),
      api.get('/api/designs/fabrics'),
    ]).then(([c, col, t, f]) => {
      setCategories(c.categories || []);
      setCollections(col.collections || []);
      setTemplates(t.templates || []);
      setFabrics(f.fabrics || []);
    });

    if (isEdit) {
      api.get(`/api/designs/${designId}`).then(({ design: d }) => {
        setForm({
          name: d.name || '',
          audience: d.audience || 'For Him',
          category: d.category || 'Formal Suits',
          subcategory: d.subcategory || '',
          collectionId: d.collection_id || '',
          designType: d.design_type || 'Standard',
          status: d.status || 'Active',
          description: d.description || '',
          fitType: d.fit_type || 'Tailored Fit',
          defaultFabric: d.default_fabric || '',
          availableColors: d.available_colors || '',
          basePrice: d.base_price || 0,
          estimatedMaterialCost: d.estimated_material_cost || 0,
          estimatedLabourCost: d.estimated_labour_cost || 0,
          customizationCharges: d.customization_charges || 0,
          measurementTemplateId: d.measurement_template_id || '',
          isFeatured: Boolean(d.is_featured),
          tags: d.tags || '',
          internalNotes: d.internal_notes || '',
          specs: d.specs || {},
        });
      });
    }
  }, [designId, isEdit]);

  const audienceCats = categories.filter((c) => c.audience === form.audience);
  const currentCat = audienceCats.find((c) => c.name === form.category);

  async function save(status = 'Active') {
    setError('');
    if (!form.name.trim()) {
      setError('Design name is required.');
      return;
    }
    try {
      const payload = { ...form, status };
      const res = isEdit
        ? await api.put(`/api/designs/${designId}`, payload)
        : await api.post('/api/designs', payload);
      navigate(`/designs/${res.design.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit Catalogue Design' : 'Add New Design'} subtitle="Structured 8-section bespoke design registration linked to Materials & Measurement Templates" />
      <DesignNav />
      {error && <div className="hot-alert-error">{error}</div>}

      <div className="om-section-card">
        <h3 className="om-section-title"><span><span className="om-section-num">A</span>Basic Design Information</span></h3>
        <div className="hot-form-grid">
          <div className="hot-field"><label>Design Name *</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="hot-field"><label>Collection Group</label>
            <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
              <option value="For Him">For Him</option>
              <option value="For Her">For Her</option>
            </select>
          </div>
          <div className="hot-field"><label>Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {audienceCats.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Subcategory</label>
            <select value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })}>
              <option value="">-- Select --</option>
              {(currentCat?.subcategories || []).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Bespoke Collection</label>
            <select value={form.collectionId} onChange={(e) => setForm({ ...form, collectionId: e.target.value })}>
              <option value="">-- None --</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Design Type</label>
            <select value={form.designType} onChange={(e) => setForm({ ...form, designType: e.target.value })}>
              <option value="Standard">Standard Catalogue</option>
              <option value="Bespoke">Bespoke / Custom</option>
            </select>
          </div>
          <div className="hot-field full"><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
      </div>

      <div className="hot-grid-2">
        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">C</span>Style Specifications</span></h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Fit Type</label><input value={form.fitType} onChange={(e) => setForm({ ...form, fitType: e.target.value })} /></div>
            <div className="hot-field"><label>Collar / Lapel / Neckline</label><input value={form.specs.collar || ''} onChange={(e) => setForm({ ...form, specs: { ...form.specs, collar: e.target.value } })} /></div>
            <div className="hot-field"><label>Sleeve Style</label><input value={form.specs.sleeve || ''} onChange={(e) => setForm({ ...form, specs: { ...form.specs, sleeve: e.target.value } })} /></div>
            <div className="hot-field"><label>Pocket / Closure</label><input value={form.specs.pocket || ''} onChange={(e) => setForm({ ...form, specs: { ...form.specs, pocket: e.target.value } })} /></div>
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">D</span>Fabrics, Materials & Colours</span></h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Recommended Fabric</label>
              <input list="hot-fabrics" value={form.defaultFabric} onChange={(e) => setForm({ ...form, defaultFabric: e.target.value })} />
              <datalist id="hot-fabrics">{fabrics.map((f) => <option key={f.id} value={f.name} />)}</datalist>
            </div>
            <div className="hot-field"><label>Available Colours</label><input value={form.availableColors} onChange={(e) => setForm({ ...form, availableColors: e.target.value })} placeholder="Midnight Navy, Charcoal, Black" /></div>
          </div>
        </div>
      </div>

      <div className="hot-grid-2">
        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">F</span>Pricing & Cost Structure (LKR)</span></h3>
          <div className="hot-form-grid">
            <div className="hot-field"><label>Selling / Base Price</label><input type="number" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} /></div>
            <div className="hot-field"><label>Est. Material Cost</label><input type="number" value={form.estimatedMaterialCost} onChange={(e) => setForm({ ...form, estimatedMaterialCost: e.target.value })} /></div>
            <div className="hot-field"><label>Est. Labour Cost</label><input type="number" value={form.estimatedLabourCost} onChange={(e) => setForm({ ...form, estimatedLabourCost: e.target.value })} /></div>
            <div className="hot-field"><label>Customization Charge</label><input type="number" value={form.customizationCharges} onChange={(e) => setForm({ ...form, customizationCharges: e.target.value })} /></div>
          </div>
        </div>

        <div className="om-section-card">
          <h3 className="om-section-title"><span><span className="om-section-num">G</span>Measurements & Catalogue Settings</span></h3>
          <div className="hot-field" style={{ marginBottom: 10 }}>
            <label>Linked Measurement Template</label>
            <select value={form.measurementTemplateId} onChange={(e) => setForm({ ...form, measurementTemplateId: e.target.value })}>
              <option value="">-- Select Template --</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.template_code} · {t.name}</option>)}
            </select>
          </div>
          <div className="hot-field" style={{ marginBottom: 10 }}><label>Tags</label><input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="Bespoke, Wedding, Executive" /></div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.85rem', fontWeight: 600 }}>
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> Highlight as Featured Design
          </label>
        </div>
      </div>

      <div className="om-section-card" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <button type="button" className="btn-outline" onClick={() => navigate('/designs')}>Cancel</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn-dark" onClick={() => save('Draft')}>Save as Draft</button>
          <button type="button" className="btn-gold" onClick={() => save('Active')}><Save size={15} /> Save & Publish</button>
        </div>
      </div>
    </div>
  );
}
