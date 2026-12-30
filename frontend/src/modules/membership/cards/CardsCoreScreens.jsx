import { useEffect, useState } from 'react';
import { Copy, CreditCard, Eye, Layers, Palette, Plus, Printer, ShieldAlert, Smartphone } from 'lucide-react';
import { api, formatLKR } from '../../../api/client';
import { PageHeader, StatusBadge } from '../../../components/ui';
import { useRouter } from '../../../router';
import { MembershipNav } from '../MembershipScreens';
import CardVisual, { CARD_THEME_PRESETS } from './CardVisual';

const CARDS_TABS = [
  { label: 'Card Dashboard', path: '/membership/cards/dashboard' },
  { label: 'All Cards', path: '/membership/cards' },
  { label: 'Card Types', path: '/membership/cards/types' },
  { label: 'Design Studio', path: '/membership/cards/design-studio' },
  { label: 'Customer Preview', path: '/membership/cards/customers' },
  { label: 'QR & Barcode', path: '/membership/cards/identifiers' },
  { label: 'Printing', path: '/membership/cards/printing' },
  { label: 'Renewal & Replace', path: '/membership/cards/management' },
  { label: 'Verify Card', path: '/membership/cards/verify' },
  { label: 'History', path: '/membership/cards/history' },
  { label: 'Config', path: '/membership/cards/settings' },
];

export function CardsSubNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="no-print">
      <MembershipNav />
      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.9rem', padding: '0.4rem 0.5rem', background: '#FAF8F2', borderRadius: 10, border: '1px solid #EAE4D6' }}>
        {CARDS_TABS.map((t) => (
          <button
            key={t.path}
            type="button"
            onClick={() => navigate(t.path)}
            style={{
              border: path === t.path ? '1px solid #C49A3A' : '1px solid transparent',
              background: path === t.path ? '#171717' : 'transparent',
              color: path === t.path ? '#C49A3A' : '#4E4B43',
              padding: '0.3rem 0.62rem',
              borderRadius: 7,
              fontSize: '0.73rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------- 1. CARD DASHBOARD ----------------
export function CardDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/membership-cards/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Card Dashboard...</div>;
  const k = data.kpis;
  return (
    <div>
      <CardsSubNav />
      <PageHeader
        title="Membership Card Dashboard"
        subtitle="Card types, studio templates, physical/digital passes & security verification overview"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate('/membership/cards/design-studio')}><Palette size={14} /> Design Studio</button>
            <button type="button" className="btn-gold" onClick={() => navigate('/membership/cards/customers')}><Eye size={14} /> Customer Live Preview</button>
          </>
        }
      />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', marginBottom: '1rem' }}>
        <div className="om-kpi-card gold" onClick={() => navigate('/membership/cards')}><div className="om-kpi-label"><CreditCard size={13} /> Total Cards</div><div className="om-kpi-val">{k.totalCards}</div></div>
        <div className="om-kpi-card green"><div className="om-kpi-label">Active Cards</div><div className="om-kpi-val">{k.activeCards}</div></div>
        <div className="om-kpi-card blue"><div className="om-kpi-label"><Printer size={13} /> Physical / Hybrid</div><div className="om-kpi-val">{k.physicalCards}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><Smartphone size={13} /> Digital Passes</div><div className="om-kpi-val">{k.digitalCards}</div></div>
        <div className="om-kpi-card gold" onClick={() => navigate('/membership/cards/types')}><div className="om-kpi-label"><Layers size={13} /> Card Types</div><div className="om-kpi-val">{k.cardTypes}</div></div>
        <div className="om-kpi-card blue" onClick={() => navigate('/membership/cards/printing')}><div className="om-kpi-label">Pending Prints</div><div className="om-kpi-val">{k.pendingPrints}</div></div>
        <div className="om-kpi-card purple"><div className="om-kpi-label"><ShieldAlert size={13} /> Lost / Flagged</div><div className="om-kpi-val">{k.flagged}</div></div>
      </div>

      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Cards by Type</h3>
          <table className="hot-table">
            <thead><tr><th>Card Type</th><th>Format</th><th>Issued</th></tr></thead>
            <tbody>{data.byType.map((t) => <tr key={t.name}><td><strong>{t.name}</strong></td><td>{t.format}</td><td>{t.count}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Recent Issued Cards</h3>
          <table className="hot-table">
            <thead><tr><th>Card #</th><th>Holder</th><th>Tier</th><th>Type</th><th>Status</th></tr></thead>
            <tbody>
              {data.recentCards.map((c) => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/membership/cards/${c.id}`)}>
                  <td><strong>{c.card_no}</strong></td><td>{c.holder_name}</td><td>{c.tier_name}</td><td>{c.card_type_name}</td><td><StatusBadge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- 2. ALL MEMBERSHIP CARDS ----------------
export function AllCardsScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState({ cards: [], statuses: [] });
  const [types, setTypes] = useState([]);
  const [members, setMembers] = useState([]);
  const [filters, setFilters] = useState({ search: '', status: '', typeId: '', tier: '' });
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueForm, setIssueForm] = useState({ memberId: '', cardTypeId: 'ctype_phys', templateId: 'tmpl_gld', notes: '' });
  const [templates, setTemplates] = useState([]);
  const [msg, setMsg] = useState('');

  const load = () => {
    const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
    api.get(`/api/membership-cards/cards${q ? `?${q}` : ''}`).then(setData).catch(() => {});
  };
  useEffect(() => {
    load();
    api.get('/api/membership-cards/types').then((d) => setTypes(d.types || [])).catch(() => {});
    api.get('/api/membership-cards/templates').then((d) => setTemplates(d.templates || [])).catch(() => {});
    api.get('/api/membership/members').then((d) => { setMembers(d.members || []); if (d.members?.[0]) setIssueForm((f) => ({ ...f, memberId: d.members[0].id })); }).catch(() => {});
  }, []);

  async function issueCard(e) {
    e.preventDefault();
    const res = await api.post('/api/membership-cards/cards/issue', issueForm);
    setIssueOpen(false);
    setMsg(`Issued ${res.card.card_no} with fresh opaque verification token.`);
    load();
  }

  return (
    <div>
      <CardsSubNav />
      <PageHeader
        title="All Membership Cards"
        subtitle="Manage physical, digital, corporate, family, lifetime, temporary & replacement cards"
        actions={<button type="button" className="btn-gold" onClick={() => setIssueOpen(true)}><Plus size={14} /> Issue New Card</button>}
      />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card" style={{ marginBottom: '0.85rem', display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        <input className="hot-input" style={{ maxWidth: 220 }} placeholder="Search card #, member, phone..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <select className="hot-input" style={{ maxWidth: 180 }} value={filters.typeId} onChange={(e) => setFilters({ ...filters, typeId: e.target.value })}>
          <option value="">All Card Types</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select className="hot-input" style={{ maxWidth: 160 }} value={filters.tier} onChange={(e) => setFilters({ ...filters, tier: e.target.value })}>
          <option value="">All Tiers</option>
          <option>Silver</option><option>Gold</option><option>Platinum</option><option>VIP</option>
        </select>
        <select className="hot-input" style={{ maxWidth: 170 }} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
          <option value="">All Statuses</option>
          {(data.statuses || []).map((s) => <option key={s}>{s}</option>)}
        </select>
        <button type="button" className="btn-dark btn-sm" onClick={load}>Apply Filters</button>
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Card #</th><th>Member #</th><th>Holder</th><th>Card Type</th><th>Tier</th><th>Valid Thru</th><th>Ver.</th><th>Prints</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {data.cards.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.card_no}</strong></td>
                <td>{c.member_no}</td>
                <td>{c.holder_name}</td>
                <td>{c.card_type_name || '—'} <span style={{ fontSize: '0.68rem', color: '#8C887E' }}>({c.card_format})</span></td>
                <td><strong>{c.tier_name}</strong></td>
                <td>{c.valid_until}</td>
                <td>v{c.version_no || 1}</td>
                <td>{c.printed_count || 0}</td>
                <td><StatusBadge status={c.status} /></td>
                <td style={{ display: 'flex', gap: 5 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/membership/cards/preview/${c.id}`)}>Preview</button>
                  <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/membership/cards/${c.id}`)}>Manage</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {issueOpen && (
        <div className="hot-modal-backdrop">
          <form className="hot-modal" style={{ maxWidth: 500 }} onSubmit={issueCard}>
            <h3 style={{ marginTop: 0 }}>Issue New Membership Card</h3>
            <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr' }}>
              <div className="hot-field"><label>Member *</label><select required value={issueForm.memberId} onChange={(e) => setIssueForm({ ...issueForm, memberId: e.target.value })}>{members.map((m) => <option key={m.id} value={m.id}>{m.member_no} — {m.full_name} ({m.tier_name})</option>)}</select></div>
              <div className="hot-field"><label>Card Type (separate from Tier!)</label><select value={issueForm.cardTypeId} onChange={(e) => setIssueForm({ ...issueForm, cardTypeId: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.format})</option>)}</select></div>
              <div className="hot-field"><label>Design Template</label><select value={issueForm.templateId} onChange={(e) => setIssueForm({ ...issueForm, templateId: e.target.value })}>{templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.status})</option>)}</select></div>
              <div className="hot-field"><label>Notes</label><input value={issueForm.notes} onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: '1rem' }}>
              <button type="button" className="btn-outline" onClick={() => setIssueOpen(false)}>Cancel</button>
              <button type="submit" className="btn-gold">Issue Card</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- 3. CARD TYPES (Separate from Membership Tier!) ----------------
export function CardTypesScreen() {
  const [types, setTypes] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', format: 'Physical', material: 'PVC Matte', replacementFeeLkr: 1000, defaultTheme: 'gold', description: '' });
  const [err, setErr] = useState('');
  const load = () => api.get('/api/membership-cards/types').then((d) => setTypes(d.types || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault(); setErr('');
    try { await api.post('/api/membership-cards/types', form); setForm({ ...form, code: '', name: '', description: '' }); load(); } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <CardsSubNav />
      <PageHeader title="Membership Card Types" subtitle="Card Type and Membership Tier are separate concepts (e.g., a customer can hold a Digital Gold or Physical Gold card)" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.9rem', marginBottom: '1rem' }}>
        {types.map((t) => {
          const theme = CARD_THEME_PRESETS[t.default_theme] || CARD_THEME_PRESETS.gold;
          return (
            <div key={t.id} className="hot-card" style={{ borderTop: `4px solid ${theme.accentColor}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.92rem' }}>{t.name}</strong>
                <StatusBadge status={t.status} />
              </div>
              <div style={{ fontSize: '0.7rem', color: '#9B7520', fontWeight: 700, marginTop: 2 }}>{t.code} • {t.format}</div>
              <div style={{ fontSize: '0.78rem', color: '#5D5A52', margin: '0.45rem 0 0.7rem' }}>{t.description}</div>
              <div className="pos-summary-line"><span>Material</span><strong>{t.material}</strong></div>
              <div className="pos-summary-line"><span>Replacement Fee</span><strong>{formatLKR(t.replacement_fee_lkr)}</strong></div>
              <div className="pos-summary-line"><span>Issued Cards</span><strong>{t.card_count}</strong></div>
            </div>
          );
        })}
      </div>

      <form className="hot-card" style={{ maxWidth: 780 }} onSubmit={save}>
        <h3 style={{ marginTop: 0 }}>Add Custom Card Type</h3>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CORP-METAL" /></div>
          <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="hot-field"><label>Format</label><select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}><option>Physical</option><option>Digital</option><option>Hybrid</option></select></div>
          <div className="hot-field"><label>Material</label><input value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} /></div>
          <div className="hot-field"><label>Replacement Fee (LKR)</label><input type="number" min={0} value={form.replacementFeeLkr} onChange={(e) => setForm({ ...form, replacementFeeLkr: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Default Theme</label><select value={form.defaultTheme} onChange={(e) => setForm({ ...form, defaultTheme: e.target.value })}><option value="gold">Gold</option><option value="silver">Silver</option><option value="platinum">Platinum</option><option value="vip">VIP Black</option></select></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '0.85rem' }}><Plus size={14} /> Add Card Type</button>
      </form>
    </div>
  );
}

// ---------------- 4. CARD DESIGN STUDIO (3-Column Full Modern UI) ----------------
export function CardDesignStudioScreen() {
  const [templates, setTemplates] = useState([]);
  const [types, setTypes] = useState([]);
  const [tiers, setTiers] = useState([]);
  const [members, setMembers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [side, setSide] = useState('front');
  const [previewMode, setPreviewMode] = useState('physical'); // physical | digital | print
  const [sampleMemberId, setSampleMemberId] = useState('');
  const [msg, setMsg] = useState('');

  const [design, setDesign] = useState({
    name: 'New Bespoke Gold Card',
    code: '',
    cardTypeId: 'ctype_phys',
    tierId: 'mtier_gld',
    theme: 'gold',
    ...CARD_THEME_PRESETS.gold,
    fontFamily: 'Montserrat, sans-serif',
    orientation: 'landscape',
    widthMm: 85.6,
    heightMm: 53.98,
    showPhoto: false,
    showQr: true,
    showBarcode: true,
    showExpiry: true,
    showBenefits: true,
    frontTagline: 'ESTABLISHED SINCE 1977',
    backTerms: 'Property of House of Tailors (Pvt) Ltd, Sri Lanka. Non-transferable. Verify securely via opaque token.',
    numberFormat: 'HOT-MB-XXXXXX',
    logoDataUrl: '',
    bgImageUrl: '',
    status: 'Draft',
  });

  const loadMeta = () => {
    api.get('/api/membership-cards/templates').then((d) => setTemplates(d.templates || [])).catch(() => {});
    api.get('/api/membership-cards/types').then((d) => setTypes(d.types || [])).catch(() => {});
    api.get('/api/membership/tiers').then((d) => setTiers(d.tiers || [])).catch(() => {});
    api.get('/api/membership/members').then((d) => { setMembers(d.members || []); if (d.members?.[0] && !sampleMemberId) setSampleMemberId(d.members[0].id); }).catch(() => {});
  };
  useEffect(() => { loadMeta(); }, []);

  function loadTemplate(t) {
    setSelectedId(t.id);
    setDesign({
      name: t.name, code: t.code, cardTypeId: t.card_type_id || '', tierId: t.tier_id || '',
      theme: t.theme || 'gold', bgPrimary: t.bg_primary, bgSecondary: t.bg_secondary, accentColor: t.accent_color, textColor: t.text_color,
      fontFamily: t.font_family || 'Montserrat, sans-serif', orientation: t.orientation || 'landscape',
      widthMm: t.width_mm || 85.6, heightMm: t.height_mm || 53.98,
      showPhoto: Boolean(t.show_photo), showQr: Boolean(t.show_qr), showBarcode: Boolean(t.show_barcode),
      showExpiry: Boolean(t.show_expiry), showBenefits: Boolean(t.show_benefits),
      frontTagline: t.front_tagline || 'ESTABLISHED SINCE 1977', backTerms: t.back_terms || '',
      numberFormat: t.number_format || 'HOT-MB-XXXXXX', logoDataUrl: t.logo_data_url || '', bgImageUrl: t.bg_image_url || '',
      status: t.status || 'Draft',
    });
  }

  function applyPreset(themeKey) {
    setDesign((d) => ({ ...d, theme: themeKey, ...(CARD_THEME_PRESETS[themeKey] || CARD_THEME_PRESETS.gold) }));
  }

  function handleLogoFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setDesign((d) => ({ ...d, logoDataUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  }

  async function saveTemplate(statusOverride) {
    const payload = { ...design, status: statusOverride || design.status };
    if (selectedId) {
      await api.put(`/api/membership-cards/templates/${selectedId}`, payload);
      setMsg(`Template "${payload.name}" updated (${payload.status}).`);
    } else {
      const r = await api.post('/api/membership-cards/templates', payload);
      setSelectedId(r.template.id);
      setMsg(`Template "${payload.name}" created (${payload.status}).`);
    }
    loadMeta();
  }

  async function duplicateTemplate() {
    const r = await api.post('/api/membership-cards/templates', { ...design, name: `${design.name} (Copy)`, code: '', status: 'Draft' });
    setSelectedId(r.template.id);
    setMsg(`Duplicated as "${r.template.name}".`);
    loadMeta();
  }

  const sampleMember = members.find((m) => m.id === sampleMemberId) || {};
  const sampleCard = {
    holder_name: sampleMember.full_name || 'Nimal Perera',
    member_no: sampleMember.member_no || 'HOT-MB-001001',
    card_no: 'PREVIEW-001',
    tier_name: tiers.find((t) => t.id === design.tierId)?.name || sampleMember.tier_name || 'Gold',
    card_type_name: types.find((t) => t.id === design.cardTypeId)?.name || 'Premium Physical Card',
    valid_until: sampleMember.end_date || '2027-12-31',
    issued_date: sampleMember.start_date || '2026-12-30',
    status: sampleMember.status || 'Active',
    benefits_summary: tiers.find((t) => t.id === design.tierId)?.benefits_summary,
    verification_token: 'hot_studio_sample_opaque_token',
    barcode_value: 'HOT00001001',
  };

  return (
    <div>
      <CardsSubNav />
      <PageHeader
        title="Card Design Studio"
        subtitle="Design once with live front/back preview — automatically applied to issued customer cards"
        actions={
          <>
            <button type="button" className="btn-outline" onClick={duplicateTemplate}><Copy size={14} /> Duplicate</button>
            <button type="button" className="btn-dark" onClick={() => saveTemplate('Draft')}>Save Draft</button>
            <button type="button" className="btn-gold" onClick={() => saveTemplate('Published')}>Publish Template</button>
          </>
        }
      />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '290px minmax(0, 1fr) 275px', gap: '0.85rem', alignItems: 'start' }}>
        {/* LEFT PANEL: Design Controls */}
        <div className="hot-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <h4 style={{ margin: 0, color: '#9B7520', textTransform: 'uppercase', letterSpacing: '0.07em', fontSize: '0.74rem' }}>Design Controls</h4>
          <div className="hot-field">
            <label>Load Existing Template</label>
            <select value={selectedId} onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) loadTemplate(t); }}>
              <option value="">+ New Blank Template</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.status})</option>)}
            </select>
          </div>
          <div className="hot-field"><label>Template Name</label><input value={design.name} onChange={(e) => setDesign({ ...design, name: e.target.value })} /></div>
          <div className="hot-field"><label>Card Type</label><select value={design.cardTypeId} onChange={(e) => setDesign({ ...design, cardTypeId: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <div className="hot-field"><label>Tier Theme Preset</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
              {Object.keys(CARD_THEME_PRESETS).map((k) => (
                <button key={k} type="button" onClick={() => applyPreset(k)} style={{ padding: '0.28rem', borderRadius: 6, border: design.theme === k ? '2px solid #C49A3A' : '1px solid #DDD8CE', background: CARD_THEME_PRESETS[k].bgPrimary, color: CARD_THEME_PRESETS[k].accentColor, fontSize: '0.64rem', fontWeight: 700, cursor: 'pointer', textTransform: 'uppercase' }}>{k}</button>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
            <div className="hot-field"><label>Primary BG</label><input type="color" value={design.bgPrimary} onChange={(e) => setDesign({ ...design, bgPrimary: e.target.value })} /></div>
            <div className="hot-field"><label>Secondary BG</label><input type="color" value={design.bgSecondary} onChange={(e) => setDesign({ ...design, bgSecondary: e.target.value })} /></div>
            <div className="hot-field"><label>Accent Gold</label><input type="color" value={design.accentColor} onChange={(e) => setDesign({ ...design, accentColor: e.target.value })} /></div>
            <div className="hot-field"><label>Text Colour</label><input type="color" value={design.textColor} onChange={(e) => setDesign({ ...design, textColor: e.target.value })} /></div>
          </div>
          <div className="hot-field"><label>Tagline</label><input value={design.frontTagline} onChange={(e) => setDesign({ ...design, frontTagline: e.target.value })} /></div>
          <div className="hot-field"><label>Upload Custom Logo</label><input type="file" accept="image/*" onChange={handleLogoFile} style={{ fontSize: '0.72rem' }} /></div>
          <div className="hot-field"><label>Font Family</label><select value={design.fontFamily} onChange={(e) => setDesign({ ...design, fontFamily: e.target.value })}><option value="Montserrat, sans-serif">Montserrat</option><option value="Georgia, serif">Georgia Serif</option><option value="'Courier New', monospace">Monospace</option></select></div>
        </div>

        {/* CENTRE PANEL: Live Front / Back Card Preview */}
        <div className="hot-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', alignItems: 'center', background: '#F4F1E8' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" className={side === 'front' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setSide('front')}>Front</button>
              <button type="button" className={side === 'back' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setSide('back')}>Back</button>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {['physical', 'digital', 'print'].map((m) => (
                <button key={m} type="button" className={previewMode === m ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setPreviewMode(m)} style={{ textTransform: 'capitalize' }}>{m}</button>
              ))}
            </div>
          </div>

          <div style={{ padding: '1.25rem 0.5rem', width: '100%' }}>
            <CardVisual card={sampleCard} design={design} side={side} mode={previewMode} />
          </div>

          <div className="hot-field" style={{ width: '100%', maxWidth: 380 }}>
            <label>Preview With Real Customer Data</label>
            <select value={sampleMemberId} onChange={(e) => setSampleMemberId(e.target.value)}>
              {members.map((m) => <option key={m.id} value={m.id}>{m.member_no} — {m.full_name} ({m.tier_name})</option>)}
            </select>
          </div>
          <div style={{ fontSize: '0.7rem', color: '#6B6A65', textAlign: 'center' }}>
            Opaque token QR pattern — zero sensitive customer data embedded inside the QR code.
          </div>
        </div>

        {/* RIGHT PANEL: Card Settings & Visibility */}
        <div className="hot-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <h4 style={{ margin: 0, color: '#9B7520', textTransform: 'uppercase', letterSpacing: '0.07em', fontSize: '0.74rem' }}>Card Settings</h4>
          <div className="hot-field"><label>Membership Tier</label><select value={design.tierId} onChange={(e) => setDesign({ ...design, tierId: e.target.value })}>{tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <div className="hot-field"><label>Orientation</label><select value={design.orientation} onChange={(e) => setDesign({ ...design, orientation: e.target.value })}><option value="landscape">Landscape (CR80)</option><option value="portrait">Portrait (Mobile)</option></select></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
            <div className="hot-field"><label>Width (mm)</label><input type="number" step="0.1" value={design.widthMm} onChange={(e) => setDesign({ ...design, widthMm: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Height (mm)</label><input type="number" step="0.1" value={design.heightMm} onChange={(e) => setDesign({ ...design, heightMm: Number(e.target.value) })} /></div>
          </div>
          <div className="hot-field"><label>Number Format</label><input value={design.numberFormat} onChange={(e) => setDesign({ ...design, numberFormat: e.target.value })} /></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', padding: '0.4rem 0' }}>
            {[
              ['showPhoto', 'Show Customer Photo'],
              ['showQr', 'Show Verification QR'],
              ['showBarcode', 'Show Barcode'],
              ['showExpiry', 'Show Expiry Date'],
              ['showBenefits', 'Show Benefits (Back)'],
            ].map(([k, lbl]) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
                <input type="checkbox" checked={Boolean(design[k])} onChange={(e) => setDesign({ ...design, [k]: e.target.checked })} />
                {lbl}
              </label>
            ))}
          </div>
          <div className="hot-field"><label>Back Terms & Conditions</label><textarea rows={3} value={design.backTerms} onChange={(e) => setDesign({ ...design, backTerms: e.target.value })} /></div>
          <div><StatusBadge status={design.status} /></div>
        </div>
      </div>
    </div>
  );
}
