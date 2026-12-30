import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Printer, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../../../api/client';
import { PageHeader, StatusBadge } from '../../../components/ui';
import { useRouter } from '../../../router';
import CardVisual from './CardVisual';
import { CardsSubNav } from './CardsCoreScreens';

async function downloadCardSvg(cardId, cardNo, side) {
  const token = localStorage.getItem('hot_token') || sessionStorage.getItem('hot_token');
  const res = await fetch(`/api/membership-cards/cards/${cardId}/preview/${side}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${cardNo || 'card'}-${side}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------- 5. CUSTOMER-WISE LIVE CARD PREVIEW ----------------
export function CustomerCardsScreen() {
  const { navigate } = useRouter();
  const [cards, setCards] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [side, setSide] = useState('front');
  const [mode, setMode] = useState('physical');
  const [msg, setMsg] = useState('');

  const load = () => {
    api.get(`/api/membership-cards/cards${search ? `?search=${encodeURIComponent(search)}` : ''}`)
      .then((d) => {
        const list = d.cards || [];
        setCards(list);
        if (list.length > 0 && !list.some((c) => c.id === selectedId)) setSelectedId(list[0].id);
      })
      .catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const selected = cards.find((c) => c.id === selectedId) || null;

  async function regenerateToken() {
    if (!selected) return;
    await api.post(`/api/membership-cards/cards/${selected.id}/regenerate-token`, { reason: 'Rotated from Customer Preview' });
    setMsg('New opaque QR token generated. Previous token is now invalidated.');
    load();
  }

  return (
    <div>
      <CardsSubNav />
      <PageHeader
        title="Customer-wise Live Card Preview"
        subtitle="Select any customer by name, mobile, or membership number to preview their live Front/Back card"
        actions={selected && <button type="button" className="btn-gold no-print" onClick={() => window.print()}><Printer size={14} /> Print / Save PDF</button>}
      />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '320px minmax(0, 1fr)', gap: '1rem', alignItems: 'start' }}>
        <div className="hot-card no-print">
          <div style={{ display: 'flex', gap: 5, marginBottom: '0.65rem' }}>
            <input className="hot-input" placeholder="Search name, phone, HOT-MB..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <button type="button" className="btn-dark btn-sm" onClick={load}>Go</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: 500, overflowY: 'auto' }}>
            {cards.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                style={{
                  textAlign: 'left',
                  padding: '0.6rem 0.7rem',
                  borderRadius: 9,
                  border: c.id === selectedId ? '1.5px solid #C49A3A' : '1px solid #ECE8DF',
                  background: c.id === selectedId ? '#FDF8EC' : '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{c.holder_name}</div>
                <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{c.member_no} • {c.tier_name} • {c.card_type_name}</div>
                <div style={{ marginTop: 3 }}><StatusBadge status={c.status} /></div>
              </button>
            ))}
          </div>
        </div>

        <div className="hot-card" style={{ background: '#F4F1E8' }}>
          {!selected ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#6B6A65' }}>Select a customer card on the left.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center' }}>
              <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button type="button" className={side === 'front' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setSide('front')}>Front</button>
                  <button type="button" className={side === 'back' ? 'btn-dark btn-sm' : 'btn-outline btn-sm'} onClick={() => setSide('back')}>Back</button>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button type="button" className={mode === 'physical' ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setMode('physical')}>Physical</button>
                  <button type="button" className={mode === 'digital' ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setMode('digital')}>Digital Pass</button>
                </div>
              </div>

              <div style={{ padding: '1rem 0', width: '100%' }}>
                <CardVisual card={selected} design={selected} side={side} mode={mode} />
              </div>

              <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => downloadCardSvg(selected.id, selected.card_no, 'front')}>Download Front (SVG)</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => downloadCardSvg(selected.id, selected.card_no, 'back')}>Download Back (SVG)</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigator.clipboard?.writeText(selected.verification_token || '')}>
                  <Copy size={13} /> Copy Verify Token
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={regenerateToken}>
                  <RefreshCw size={13} /> Regenerate QR Token
                </button>
                <button type="button" className="btn-dark btn-sm" onClick={() => navigate(`/membership/cards/${selected.id}`)}>
                  Manage / Versions
                </button>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>
                Card {selected.card_no} • v{selected.version_no || 1} • Token: <code>{selected.verification_token?.slice(0, 14)}…</code> (no customer PII stored in QR)
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- 6. DEDICATED CARD PREVIEW (/membership/cards/preview/:id) ----------------
export function CardPreviewScreen({ cardId }) {
  const [data, setData] = useState(null);
  const [mode, setMode] = useState('physical');
  useEffect(() => { api.get(`/api/membership-cards/cards/${cardId}`).then(setData).catch(() => {}); }, [cardId]);
  if (!data) return <div className="hot-card">Loading card preview...</div>;
  const c = data.card;
  return (
    <div>
      <CardsSubNav />
      <PageHeader
        title={`Live Preview — ${c.card_no}`}
        subtitle={`${c.holder_name} • ${c.tier_name} • ${c.card_type_name}`}
        actions={
          <>
            <button type="button" className={mode === 'physical' ? 'btn-dark btn-sm no-print' : 'btn-outline btn-sm no-print'} onClick={() => setMode('physical')}>Physical</button>
            <button type="button" className={mode === 'digital' ? 'btn-dark btn-sm no-print' : 'btn-outline btn-sm no-print'} onClick={() => setMode('digital')}>Digital</button>
            <button type="button" className="btn-outline btn-sm no-print" onClick={() => downloadCardSvg(c.id, c.card_no, 'front')}>Front SVG</button>
            <button type="button" className="btn-outline btn-sm no-print" onClick={() => downloadCardSvg(c.id, c.card_no, 'back')}>Back SVG</button>
            <button type="button" className="btn-gold no-print" onClick={() => window.print()}><Printer size={14} /> Print / PDF</button>
          </>
        }
      />
      <div className="hot-grid-2" style={{ background: '#F4F1E8', padding: '1.5rem', borderRadius: 14 }}>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: '0.7rem', fontWeight: 700, marginBottom: 8, color: '#6B6A65' }}>FRONT</div><CardVisual card={c} design={c} side="front" mode={mode} /></div>
        <div style={{ textAlign: 'center' }}><div style={{ fontSize: '0.7rem', fontWeight: 700, marginBottom: 8, color: '#6B6A65' }}>BACK</div><CardVisual card={c} design={c} side="back" mode={mode} /></div>
      </div>
    </div>
  );
}

// ---------------- 7. CARD DETAILS & 10-STATUS LIFECYCLE (/membership/cards/:cardId) ----------------
export function CardDetailScreen({ cardId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [newStatus, setNewStatus] = useState('Active');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => api.get(`/api/membership-cards/cards/${cardId}`).then((d) => { setData(d); setNewStatus(d.card.status); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [cardId]);

  async function applyStatus(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.put(`/api/membership-cards/cards/${data.card.id}/status`, { status: newStatus, reason });
      setMsg(`Card status updated to ${newStatus}.`); setReason(''); load();
    } catch (ex) { setErr(ex.message); }
  }

  async function rotateToken() {
    setErr(''); setMsg('');
    const r = await api.post(`/api/membership-cards/cards/${data.card.id}/regenerate-token`, { reason: reason || 'Manual security rotation' });
    setMsg(`QR token regenerated (v${r.versionNo}). Old token invalidated.`); load();
  }

  async function replaceCard() {
    setErr(''); setMsg('');
    const r = await api.post(`/api/membership-cards/cards/${data.card.id}/replace`, { reason: reason || 'Replacement requested' });
    setMsg(`Issued replacement card ${r.newCard.card_no}.`);
    navigate(`/membership/cards/${r.newCard.id}`);
  }

  async function markPrinted() {
    await api.post(`/api/membership-cards/cards/${data.card.id}/print`);
    setMsg('Print event recorded.'); load();
  }

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading card details...</div>;
  const c = data.card;

  return (
    <div>
      <CardsSubNav />
      <PageHeader
        title={`Card ${c.card_no} — ${c.holder_name}`}
        subtitle={`${c.member_no} • ${c.tier_name} Tier • ${c.card_type_name} (${c.card_format})`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/membership/cards/preview/${c.id}`)}>Full Preview</button>
            <button type="button" className="btn-gold" onClick={markPrinted}><Printer size={14} /> Mark Printed ({c.printed_count || 0})</button>
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}

      <div className="hot-grid-2" style={{ marginBottom: '1rem' }}>
        <div className="hot-card" style={{ background: '#F4F1E8' }}>
          <CardVisual card={c} design={c} side="front" mode="physical" />
          <div style={{ marginTop: '0.8rem', fontSize: '0.76rem', color: '#4B4840', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span><strong>Token:</strong> <code>{c.verification_token}</code></span>
            <span><strong>Barcode:</strong> <code>{c.barcode_value}</code></span>
          </div>
        </div>

        <form className="hot-card" onSubmit={applyStatus}>
          <h3 style={{ marginTop: 0 }}>Security & 10-Status Lifecycle</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field">
              <label>Card Status</label>
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                {(data.statuses || []).map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="hot-field"><label>Current Version</label><input readOnly value={`v${c.version_no || 1}`} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}>
              <label>Reason (required for status changes)</label>
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Customer reported card lost" />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: '0.9rem' }}>
            <button type="submit" className="btn-gold btn-sm">Update Status</button>
            <button type="button" className="btn-dark btn-sm" onClick={rotateToken}><RefreshCw size={13} /> Regenerate QR</button>
            <button type="button" className="btn-outline btn-sm" onClick={replaceCard}>Issue Replacement</button>
          </div>
        </form>
      </div>

      <div className="hot-card">
        <h3 style={{ marginTop: 0 }}>Card Version & Audit History</h3>
        <table className="hot-table">
          <thead><tr><th>Date</th><th>Event</th><th>Status Change</th><th>Token</th><th>Reason</th><th>By</th></tr></thead>
          <tbody>
            {data.versions.map((v) => (
              <tr key={v.id}><td>{String(v.created_at).slice(0, 16)}</td><td><strong>{v.event_type}</strong></td><td>{v.old_status || '—'} → {v.new_status || '—'}</td><td><code>{v.new_token_prefix || '—'}</code></td><td>{v.reason}</td><td>{v.actor}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- 8. QR & BARCODE MANAGEMENT ----------------
export function CardIdentifiersScreen() {
  const [cards, setCards] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/membership-cards/cards').then((d) => setCards(d.cards || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function rotate(id) {
    await api.post(`/api/membership-cards/cards/${id}/regenerate-token`, { reason: 'QR/Barcode manager rotation' });
    setMsg('Token rotated securely.'); load();
  }
  return (
    <div>
      <CardsSubNav />
      <PageHeader title="QR & Barcode Management" subtitle="Opaque verification tokens (zero customer PII embedded inside QR codes)" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Card #</th><th>Holder</th><th>Opaque QR Token</th><th>Barcode Value</th><th>Ver.</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {cards.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.card_no}</strong></td><td>{c.holder_name}</td>
                <td><code style={{ fontSize: '0.72rem' }}>{c.verification_token}</code></td>
                <td><code>{c.barcode_value}</code></td><td>v{c.version_no || 1}</td>
                <td><StatusBadge status={c.status} /></td>
                <td><button type="button" className="btn-outline btn-sm" onClick={() => rotate(c.id)}><RefreshCw size={12} /> Rotate</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- 9. CARD PRINTING QUEUE ----------------
export function CardPrintingScreen() {
  const [cards, setCards] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/membership-cards/cards').then((d) => setCards((d.cards || []).filter((c) => c.card_format !== 'Digital'))).catch(() => {});
  useEffect(() => { load(); }, []);
  async function printCard(id) {
    await api.post(`/api/membership-cards/cards/${id}/print`);
    setMsg('Marked printed. Use browser Print / Save PDF for CR80 card sheet.'); load();
  }
  return (
    <div>
      <CardsSubNav />
      <PageHeader title="Card Printing Sheet (CR80)" subtitle="Physical & hybrid cards ready for PVC / foil printing" actions={<button type="button" className="btn-gold no-print" onClick={() => window.print()}><Printer size={14} /> Print Sheet</button>} />
      {msg && <div className="hot-alert-success no-print" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(390px, 1fr))', gap: '1rem' }}>
        {cards.map((c) => (
          <div key={c.id} className="hot-card" style={{ padding: '0.85rem' }}>
            <CardVisual card={c} design={c} side="front" mode="print" />
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.55rem', fontSize: '0.75rem' }}>
              <span>Printed <strong>{c.printed_count || 0}×</strong> • {c.card_type_name}</span>
              <button type="button" className="btn-dark btn-sm" onClick={() => printCard(c.id)}>Log Print</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- 10. RENEWAL & REPLACEMENT ----------------
export function CardManagementScreen() {
  const { navigate } = useRouter();
  const [cards, setCards] = useState([]);
  useEffect(() => { api.get('/api/membership-cards/cards').then((d) => setCards(d.cards || [])).catch(() => {}); }, []);
  return (
    <div>
      <CardsSubNav />
      <PageHeader title="Card Renewal & Replacement" subtitle="Manage lost, stolen, damaged, expired & replaced cards" />
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>Card #</th><th>Holder</th><th>Type</th><th>Valid Thru</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {cards.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.card_no}</strong></td><td>{c.holder_name}</td><td>{c.card_type_name}</td><td>{c.valid_until}</td><td><StatusBadge status={c.status} /></td>
                <td><button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/membership/cards/${c.id}`)}>Renew / Replace</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- 11. LIVE BACKEND QR VERIFICATION ----------------
export function CardVerifyScreen() {
  const [token, setToken] = useState('');
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');

  async function verify(e) {
    e.preventDefault(); setResult(null); setErr('');
    try {
      const res = await api.get(`/api/membership-cards/verify/${encodeURIComponent(token.trim())}`);
      setResult(res);
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <CardsSubNav />
      <PageHeader title="Card Verification Terminal" subtitle="Verify an opaque QR verification token live against the backend (zero PII exposed)" />
      <form className="hot-card" style={{ maxWidth: 580, marginBottom: '1rem' }} onSubmit={verify}>
        <div className="hot-field" style={{ marginBottom: '0.7rem' }}>
          <label>Verification Token (paste from Card Preview or QR & Barcode screen)</label>
          <input required value={token} onChange={(e) => setToken(e.target.value)} placeholder="hot_xxxxxxxxxxxxxxxxxxxxxxxx" />
        </div>
        <button type="submit" className="btn-gold"><ShieldCheck size={14} /> Verify Token</button>
      </form>
      {err && <div className="hot-card" style={{ maxWidth: 580, borderLeft: '4px solid #B42318', display: 'flex', gap: 10, alignItems: 'center' }}><XCircle color="#B42318" /><div><strong>INVALID TOKEN</strong><div style={{ fontSize: '0.82rem', color: '#6B6A65' }}>{err}</div></div></div>}
      {result && (
        <div className="hot-card" style={{ maxWidth: 580, borderLeft: `4px solid ${result.valid ? '#1F7A2B' : '#B42318'}` }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: '0.6rem' }}>
            {result.valid ? <CheckCircle2 color="#1F7A2B" /> : <XCircle color="#B42318" />}
            <strong>{result.valid ? 'VALID ACTIVE CARD' : `NOT VALID (${result.status})`}</strong>
          </div>
          <div className="pos-summary-line"><span>Card / Member</span><strong>{result.cardNo} / {result.memberNo}</strong></div>
          <div className="pos-summary-line"><span>Member Name</span><strong>{result.holderName}</strong></div>
          <div className="pos-summary-line"><span>Tier / Type</span><strong>{result.tierName} • {result.cardType}</strong></div>
          <div className="pos-summary-line"><span>Validity</span><strong>{result.issuedDate} → {result.validUntil}</strong></div>
          <div className="pos-summary-line"><span>Version</span><strong>v{result.versionNo}</strong></div>
          <div style={{ fontSize: '0.78rem', color: '#6B6A65', marginTop: '0.45rem' }}>{result.message}</div>
        </div>
      )}
    </div>
  );
}

// ---------------- 12. CARD HISTORY & 13. CONFIGURATION ----------------
export function CardHistoryScreen() {
  const [history, setHistory] = useState([]);
  useEffect(() => { api.get('/api/membership-cards/history').then((d) => setHistory(d.history || [])).catch(() => {}); }, []);
  return (
    <div>
      <CardsSubNav />
      <PageHeader title="Card Version & Activity History" subtitle="Immutable audit trail of card issuance, status changes, token rotations & prints" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Date</th><th>Card #</th><th>Holder</th><th>Event</th><th>Change</th><th>Token</th><th>Reason</th><th>Actor</th></tr></thead><tbody>{history.map((h) => <tr key={h.id}><td>{String(h.created_at).slice(0, 16)}</td><td><strong>{h.card_no}</strong></td><td>{h.holder_name}</td><td>{h.event_type}</td><td>{h.old_status || '—'} → {h.new_status || '—'}</td><td><code>{h.new_token_prefix || '—'}</code></td><td>{h.reason}</td><td>{h.actor}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function CardSettingsScreen() {
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api.get('/api/membership-cards/settings').then((d) => setForm(d.settings)).catch(() => {}); }, []);
  if (!form) return <div className="hot-card">Loading card configuration...</div>;
  async function save(e) { e.preventDefault(); await api.put('/api/membership-cards/settings', form); setMsg('Card configuration saved.'); }
  return (
    <div>
      <CardsSubNav />
      <PageHeader title="Card Configuration" subtitle="Default CR80 dimensions, numbering format, QR expiry & terms" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 680 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Card Number Prefix</label><input value={form.number_prefix} onChange={(e) => setForm({ ...form, number_prefix: e.target.value })} /></div>
          <div className="hot-field"><label>Member Number Format</label><input value={form.member_format} onChange={(e) => setForm({ ...form, member_format: e.target.value })} /></div>
          <div className="hot-field"><label>Default Width (mm)</label><input type="number" step="0.1" value={form.default_width_mm} onChange={(e) => setForm({ ...form, default_width_mm: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Default Height (mm)</label><input type="number" step="0.1" value={form.default_height_mm} onChange={(e) => setForm({ ...form, default_height_mm: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Barcode Format</label><select value={form.barcode_format} onChange={(e) => setForm({ ...form, barcode_format: e.target.value })}><option>CODE128</option><option>EAN13</option><option>CODE39</option></select></div>
          <div className="hot-field"><label>QR Token Validity (days)</label><input type="number" value={form.qr_expiry_days} onChange={(e) => setForm({ ...form, qr_expiry_days: Number(e.target.value) })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Default Back Terms & Conditions</label><textarea rows={3} value={form.default_terms} onChange={(e) => setForm({ ...form, default_terms: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '0.9rem' }}>Save Configuration</button>
      </form>
    </div>
  );
}
