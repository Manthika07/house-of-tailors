import { useEffect, useState } from 'react';
import { Bell, Building2, CheckCircle2, Clock, CreditCard, Download, Eye, History, Image, Layers, PauseCircle, Play, Plus, Printer, RefreshCw, Share2, ShieldAlert, ShieldCheck, Trash2, TrendingUp, Users } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import { LuxuryMembershipCard, MembershipNav } from './MembershipScreens';
import CardVisual from './cards/CardVisual';

// ---------------- 12-TAB FULL ENTERPRISE MEMBER PROFILE ----------------
const PROFILE_TABS = [
  ['overview', 'Overview'],
  ['personal', 'Personal'],
  ['membership', 'Membership'],
  ['cards', 'Cards'],
  ['benefits', 'Benefits'],
  ['payments', 'Payments'],
  ['renewals', 'Renewals'],
  ['upgrades', 'Upgrades'],
  ['loyalty', 'Loyalty'],
  ['orders', 'Orders'],
  ['appointments', 'Appointments'],
  ['activity', 'Activity'],
];

export function MembershipFullProfileScreen({ memberId }) {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [cardSubTab, setCardSubTab] = useState('overview');
  const [verifyRes, setVerifyRes] = useState(null);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => api.get(`/api/membership/members/${memberId}/full`).then(setData).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [memberId]);

  async function updateStatus(status) {
    setErr(''); setMsg('');
    try {
      await api.put(`/api/membership/members/${data.member.id}/status`, { status, reason });
      setMsg(`Status updated to ${status}.`); setReason(''); load();
    } catch (ex) { setErr(ex.message); }
  }

  async function renewNow() {
    setErr(''); setMsg('');
    const r = await api.post('/api/membership/renewals', { memberId: data.member.id, months: 12, feeLkr: data.member.fee_lkr || 0, paymentMethod: 'Card' });
    setMsg(`Renewed (${r.renewalNo}) until ${r.newEndDate}.`); load();
  }

  if (err && !data) return <div className="hot-alert-error">{err}</div>;
  if (!data) return <div className="hot-card">Loading 12-tab membership profile...</div>;
  const m = data.member;

  return (
    <div>
      <MembershipNav />
      <PageHeader
        title={`${m.full_name} — ${m.member_no}`}
        subtitle={`${m.plan_name} • ${m.tier_name} Tier (${m.discount_pct}% perk) • ${m.status}`}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => navigate(`/customers/${m.customer_id}`)}>Master Customer</button>
            <button type="button" className="btn-gold" onClick={renewNow}><RefreshCw size={14} /> Renew 12m</button>
          </>
        }
      />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}

      {/* 12 Profile Tabs */}
      <div style={{ display: 'flex', gap: '0.32rem', flexWrap: 'wrap', marginBottom: '0.9rem', background: '#FAF8F2', padding: '0.4rem', borderRadius: 10, border: '1px solid #EAE4D6' }}>
        {PROFILE_TABS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} style={{ border: tab === id ? '1px solid #C49A3A' : '1px solid transparent', background: tab === id ? '#171717' : 'transparent', color: tab === id ? '#C49A3A' : '#4E4B43', padding: '0.3rem 0.65rem', borderRadius: 7, fontSize: '0.73rem', fontWeight: 700, cursor: 'pointer' }}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="hot-grid-2">
          <div className="hot-card">
            <LuxuryMembershipCard tierName={m.tier_name} memberNo={m.member_no} holderName={m.full_name} validUntil={m.end_date} theme={m.card_theme} status={m.status} />
            <div style={{ marginTop: '0.85rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem', fontSize: '0.82rem' }}>
              <div><strong>Status:</strong> <StatusBadge status={m.status} /></div>
              <div><strong>Valid:</strong> {m.start_date} → {m.end_date}</div>
              <div><strong>Orders:</strong> {data.orders.length}</div>
              <div><strong>Loyalty Pts:</strong> {m.loyalty_points || 0} pts</div>
            </div>
          </div>
          <div className="hot-card">
            <h3 style={{ marginTop: 0 }}>Lifecycle Actions</h3>
            <div className="hot-field" style={{ marginBottom: '0.65rem' }}><label>Reason (required for status changes)</label><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Customer request" /></div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn-gold btn-sm" onClick={() => updateStatus('Active')}>Activate</button>
              <button type="button" className="btn-outline btn-sm" onClick={() => updateStatus('Suspended')}>Suspend</button>
              <button type="button" className="btn-outline btn-sm" style={{ color: '#B42318' }} onClick={() => updateStatus('Cancelled')}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'personal' && (
        <div className="hot-card" style={{ maxWidth: 640 }}>
          <h3 style={{ marginTop: 0 }}>Personal Details</h3>
          <div className="pos-summary-line"><span>Customer Code</span><strong>{m.customer_code}</strong></div>
          <div className="pos-summary-line"><span>Full Name</span><strong>{m.full_name}</strong></div>
          <div className="pos-summary-line"><span>Phone</span><strong>{m.phone}</strong></div>
          <div className="pos-summary-line"><span>Email</span><strong>{m.email || '—'}</strong></div>
          <div className="pos-summary-line"><span>Gender</span><strong>{m.gender || '—'}</strong></div>
          <div className="pos-summary-line"><span>Address</span><strong>{m.address || '—'}</strong></div>
        </div>
      )}

      {tab === 'membership' && (
        <div className="hot-card" style={{ maxWidth: 640 }}>
          <h3 style={{ marginTop: 0 }}>Membership Plan & Validity</h3>
          <div className="pos-summary-line"><span>Member #</span><strong>{m.member_no}</strong></div>
          <div className="pos-summary-line"><span>Plan</span><strong>{m.plan_name}</strong></div>
          <div className="pos-summary-line"><span>Tier</span><strong>{m.tier_name} ({m.discount_pct}% discount)</strong></div>
          <div className="pos-summary-line"><span>Validity</span><strong>{m.start_date} → {m.end_date}</strong></div>
          <div className="pos-summary-line"><span>Points Multiplier</span><strong>{m.points_multiplier}×</strong></div>
          <div className="pos-summary-line"><span>Alterations Used</span><strong>{m.alterations_used} / {m.free_alterations_per_year}</strong></div>
          <div className="pos-summary-line"><span>Delivery Benefit</span><strong>{m.doorstep_delivery_perk}</strong></div>
          <div className="pos-summary-line"><span>Cancellation Policy</span><strong>{m.cancellation_policy || 'Standard'}</strong></div>
        </div>
      )}

      {tab === 'cards' && (() => {
        const activeCard = data.cards.find((c) => c.status === 'Active') || data.cards[0] || null;
        const cardData = activeCard ? {
          ...activeCard,
          member_no: m.member_no,
          holder_name: m.full_name,
          tier_name: activeCard.tier_name || m.tier_name,
          card_type_name: activeCard.card_type_name || 'Physical & Digital',
          benefits_summary: m.benefits_summary,
        } : null;
        const cardDesign = {
          bgPrimary: '#171717',
          bgSecondary: '#302512',
          accentColor: '#C49A3A',
          textColor: '#FFFFFF',
          showPhoto: true,
          showQr: true,
          showBarcode: true,
          showExpiry: true,
          showBenefits: true,
        };

        async function dlSvg(side) {
          if (!activeCard) return;
          const token = localStorage.getItem('hot_token') || sessionStorage.getItem('hot_token');
          const r = await fetch(`/api/membership-cards/cards/${activeCard.id}/preview/${side}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          if (!r.ok) return;
          const blob = await r.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `${activeCard.card_no}-${side}.svg`; a.click();
          URL.revokeObjectURL(url);
        }

        async function cardAction(action) {
          if (!activeCard) return;
          setErr(''); setMsg('');
          try {
            if (action === 'suspend') {
              await api.post(`/api/membership-cards/cards/${activeCard.id}/suspend`, { reason: 'Suspended from Member Profile' });
              setMsg(`Card ${activeCard.card_no} suspended.`);
            } else if (action === 'revoke') {
              await api.post(`/api/membership-cards/cards/${activeCard.id}/revoke`, { reason: 'Revoked from Member Profile' });
              setMsg(`Card ${activeCard.card_no} revoked.`);
            } else if (action === 'replace') {
              const r = await api.post(`/api/membership-cards/cards/${activeCard.id}/replace`, { reason: 'Replacement requested from Member Profile' });
              setMsg(`Issued replacement card ${r.newCard.card_no}.`);
            } else if (action === 'verify') {
              const r = await api.get(`/api/membership-cards/verify/${activeCard.verification_token}`);
              setVerifyRes(r);
            }
            load();
          } catch (ex) { setErr(ex.message); }
        }

        return (
          <div>
            {/* Inner Card Sub-Tabs */}
            <div className="no-print" style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
              {[
                ['overview', 'Card Overview', CreditCard],
                ['design', 'Card Design', Layers],
                ['issuance', 'Issuance', CheckCircle2],
                ['history', 'History', History],
                ['verification', 'Verification', ShieldCheck],
              ].map(([id, lbl, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setCardSubTab(id); if (id === 'verification') cardAction('verify'); }}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    padding: '0.4rem 0.8rem', borderRadius: 9,
                    border: cardSubTab === id ? '1.5px solid #C49A3A' : '1px solid #E5E0D5',
                    background: cardSubTab === id ? '#171717' : '#FFFFFF',
                    color: cardSubTab === id ? '#C49A3A' : '#3D3B36',
                    fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  <Icon size={13} /> {lbl}
                </button>
              ))}
            </div>

            {!activeCard ? (
              <div className="hot-card" style={{ textAlign: 'center', padding: '2rem' }}>
                <div style={{ color: '#6B6A65', marginBottom: '0.8rem' }}>No membership card issued yet for {m.full_name}.</div>
                <button type="button" className="btn-gold" onClick={() => navigate('/membership/cards')}>Go to Cards & Issue</button>
              </div>
            ) : cardSubTab === 'overview' ? (
              <>
                {/* 3-Column Front | Back | Card Information */}
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 295px', gap: '0.9rem', marginBottom: '0.9rem', alignItems: 'stretch' }}>
                  <div className="hot-card" style={{ background: '#FCFBF8' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.84rem', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CreditCard size={14} /> Front Side
                    </div>
                    <CardVisual card={cardData} design={cardDesign} side="front" mode="physical" />
                  </div>
                  <div className="hot-card" style={{ background: '#FCFBF8' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.84rem', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CreditCard size={14} /> Back Side
                    </div>
                    <CardVisual card={cardData} design={cardDesign} side="back" mode="physical" />
                  </div>
                  <div className="hot-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    <h3 style={{ margin: '0 0 0.45rem', fontSize: '0.9rem' }}>Card Information</h3>
                    <div className="pos-summary-line"><span>Card Type</span><strong>{activeCard.card_format || 'Physical & Digital'}</strong></div>
                    <div className="pos-summary-line"><span>Card Status</span><StatusBadge status={activeCard.status} /></div>
                    <div className="pos-summary-line"><span>Card Number</span><strong>{m.member_no}</strong></div>
                    <div className="pos-summary-line"><span>Plan</span><strong>{m.plan_name}</strong></div>
                    <div className="pos-summary-line"><span>Tier</span><strong>{m.tier_name}</strong></div>
                    <div className="pos-summary-line"><span>Issue Date</span><strong>{activeCard.issued_date}</strong></div>
                    <div className="pos-summary-line"><span>Valid Thru</span><strong>{activeCard.valid_until}</strong></div>
                    <div className="pos-summary-line"><span>Auto Renewal</span><strong style={{ color: m.auto_renew ? '#1F7A2B' : '#6B6A65' }}>{m.auto_renew ? '✓ Enabled' : 'Disabled'}</strong></div>
                  </div>
                </div>

                {/* 7-Button Horizontal Action Bar */}
                <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem', marginBottom: '0.9rem' }}>
                  <button type="button" className="btn-gold" style={{ justifyContent: 'center' }} onClick={() => window.print()}><Printer size={14} /> Print Card</button>
                  <button type="button" className="btn-outline" style={{ justifyContent: 'center', background: '#FFFFFF' }} onClick={() => navigate(`/membership/cards/preview/${activeCard.id}`)}><Download size={14} /> Download PDF</button>
                  <button type="button" className="btn-outline" style={{ justifyContent: 'center', background: '#FFFFFF' }} onClick={() => dlSvg('front')}><Image size={14} /> Download Image</button>
                  <button type="button" className="btn-outline" style={{ justifyContent: 'center', background: '#FFFFFF' }} onClick={() => { navigator.clipboard?.writeText(activeCard.verification_token || ''); setMsg('Digital card verification token copied.'); }}><Share2 size={14} /> Share Digital Card</button>
                  <button type="button" className="btn-outline" style={{ justifyContent: 'center', background: '#FFFFFF' }} onClick={() => cardAction('replace')}><RefreshCw size={14} /> Replace Card</button>
                  <button type="button" className="btn-outline" style={{ justifyContent: 'center', background: '#FFFFFF' }} onClick={() => cardAction('suspend')}><PauseCircle size={14} /> Suspend Card</button>
                  <button type="button" className="btn-outline" style={{ justifyContent: 'center', background: '#FFFFFF', color: '#B42318', borderColor: '#F3B4B0' }} onClick={() => cardAction('revoke')}><Trash2 size={14} /> Revoke Card</button>
                </div>

                {/* Bottom 2-Column: Card Details | Card History */}
                <div className="hot-grid-2">
                  <div className="hot-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <h3 style={{ margin: 0, fontSize: '0.92rem' }}>Card Details</h3>
                      <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/membership/cards/design-studio')}><Eye size={12} /> Preview Template</button>
                    </div>
                    <div className="pos-summary-line"><span>Template</span><strong>{m.tier_name} – Signature v{activeCard.version_no || 1}</strong></div>
                    <div className="pos-summary-line"><span>Dimensions</span><strong>85.6 mm × 53.98 mm (CR80)</strong></div>
                    <div className="pos-summary-line"><span>Print Type</span><strong>PVC Card (0.76 mm)</strong></div>
                    <div className="pos-summary-line"><span>QR Code</span><strong>Enabled (Opaque Verification Token)</strong></div>
                    <div className="pos-summary-line"><span>Barcode</span><strong>Code128 ({activeCard.barcode_value || 'Auto'})</strong></div>
                    <div className="pos-summary-line"><span>Prints Logged</span><strong>{activeCard.printed_count || 0}</strong></div>
                  </div>

                  <div className="hot-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <h3 style={{ margin: 0, fontSize: '0.92rem' }}>Card History</h3>
                      <button type="button" style={{ background: 'none', border: 0, color: '#9B7520', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => navigate('/membership/cards/history')}>View All</button>
                    </div>
                    <table className="hot-table">
                      <thead><tr><th>Date</th><th>Action</th><th>Details</th><th>By</th></tr></thead>
                      <tbody>
                        {data.history.slice(0, 5).map((h) => (
                          <tr key={h.id}><td><Clock size={11} /> {String(h.created_at).slice(0, 10)}</td><td><StatusBadge status={h.event_type === 'Registered' ? 'Active' : 'Pending'} /> {h.event_type}</td><td>{h.reason}</td><td>{h.actor}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : cardSubTab === 'design' ? (
              <div className="hot-card">
                <h3 style={{ marginTop: 0 }}>Card Design Studio Integration</h3>
                <p style={{ fontSize: '0.84rem', color: '#5D5A52' }}>This card inherits its layout, theme colors, typography, QR & barcode placement from the central saved template.</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn-gold" onClick={() => navigate('/membership/cards/design-studio')}>Open Card Design Studio</button>
                  <button type="button" className="btn-outline" onClick={() => dlSvg('front')}>Download Front SVG</button>
                  <button type="button" className="btn-outline" onClick={() => dlSvg('back')}>Download Back SVG</button>
                </div>
              </div>
            ) : cardSubTab === 'issuance' ? (
              <div className="hot-card">
                <table className="hot-table"><thead><tr><th>Card #</th><th>Tier</th><th>Issued</th><th>Valid Thru</th><th>Ver.</th><th>Status</th><th></th></tr></thead><tbody>{data.cards.map((c) => <tr key={c.id}><td><strong>{c.card_no}</strong></td><td>{c.tier_name}</td><td>{c.issued_date}</td><td>{c.valid_until}</td><td>v{c.version_no || 1}</td><td><StatusBadge status={c.status} /></td><td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/membership/cards/${c.id}`)}>Manage</button></td></tr>)}</tbody></table>
              </div>
            ) : cardSubTab === 'history' ? (
              <div className="hot-card">
                <table className="hot-table"><thead><tr><th>Date</th><th>Event</th><th>Change</th><th>Reason</th><th>By</th></tr></thead><tbody>{data.history.map((h) => <tr key={h.id}><td>{String(h.created_at).slice(0, 16)}</td><td><strong>{h.event_type}</strong></td><td>{h.old_value} → {h.new_value}</td><td>{h.reason}</td><td>{h.actor}</td></tr>)}</tbody></table>
              </div>
            ) : (
              <div className="hot-card">
                <h3 style={{ marginTop: 0 }}>Live Opaque-Token Verification</h3>
                <div style={{ fontSize: '0.8rem', marginBottom: '0.6rem' }}>Token: <code>{activeCard.verification_token}</code></div>
                <button type="button" className="btn-gold btn-sm" onClick={() => cardAction('verify')}>Run Backend Verify</button>
                {verifyRes && (
                  <div style={{ marginTop: '0.8rem', padding: '0.75rem', borderRadius: 9, background: verifyRes.valid ? '#EAF6EC' : '#FDECEC', fontSize: '0.82rem' }}>
                    <strong>{verifyRes.valid ? '✓ VALID ACTIVE CARD' : `✕ ${verifyRes.status}`}</strong> — {verifyRes.message}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {tab === 'benefits' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Benefit</th><th>Category</th><th>Scope</th><th>Value</th></tr></thead><tbody>{data.benefits.map((b) => <tr key={b.id}><td><strong>{b.code}</strong></td><td>{b.name}</td><td>{b.category}</td><td>{b.tier_scope}</td><td><strong>{b.value_label}</strong></td></tr>)}</tbody></table></div>
      )}

      {tab === 'payments' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Receipt #</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead><tbody>{data.payments.map((p) => <tr key={p.id}><td><strong>{p.receipt_no}</strong></td><td>{p.payment_type}</td><td>{p.method}</td><td>{formatLKR(p.amount)}</td><td>{String(p.paid_at).slice(0, 10)}</td></tr>)}</tbody></table></div>
      )}

      {tab === 'renewals' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Renewal #</th><th>Old End</th><th>New End</th><th>Fee</th><th>By</th></tr></thead><tbody>{data.renewals.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No renewals recorded yet.</td></tr> : data.renewals.map((r) => <tr key={r.id}><td><strong>{r.renewal_no}</strong></td><td>{r.old_end_date}</td><td>{r.new_end_date}</td><td>{formatLKR(r.fee_lkr)}</td><td>{r.processed_by}</td></tr>)}</tbody></table></div>
      )}

      {tab === 'upgrades' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Date</th><th>Type</th><th>From → To</th><th>Reason</th><th>By</th></tr></thead><tbody>{data.upgrades.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No upgrades/downgrades recorded yet.</td></tr> : data.upgrades.map((u) => <tr key={u.id}><td>{String(u.created_at).slice(0, 10)}</td><td><strong>{u.event_type}</strong></td><td>{u.old_value} → {u.new_value}</td><td>{u.reason}</td><td>{u.actor}</td></tr>)}</tbody></table></div>
      )}

      {tab === 'loyalty' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Date</th><th>Type</th><th>Points</th><th>Balance</th><th>Reason</th></tr></thead><tbody>{data.loyaltyLedger.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No loyalty transactions yet.</td></tr> : data.loyaltyLedger.map((l) => <tr key={l.id}><td>{String(l.created_at).slice(0, 10)}</td><td>{l.tx_type}</td><td style={{ fontWeight: 700, color: l.points > 0 ? '#1F7A2B' : '#B42318' }}>{l.points > 0 ? `+${l.points}` : l.points}</td><td>{l.balance_after}</td><td>{l.reason}</td></tr>)}</tbody></table></div>
      )}

      {tab === 'orders' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Order #</th><th>Garment</th><th>Due Date</th><th>Total</th><th>Status</th></tr></thead><tbody>{data.orders.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No linked orders.</td></tr> : data.orders.map((o) => <tr key={o.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/orders/${o.id}`)}><td><strong>{o.order_no}</strong></td><td>{o.garment_type}</td><td>{o.due_date}</td><td>{formatLKR(o.total_amount)}</td><td><StatusBadge status={o.status} /></td></tr>)}</tbody></table></div>
      )}

      {tab === 'appointments' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Type</th><th>Date</th><th>Time</th><th>Staff</th><th>Status</th></tr></thead><tbody>{data.appointments.length === 0 ? <tr><td colSpan={5} style={{ textAlign: 'center', color: '#6B6A65', padding: '1rem' }}>No linked appointments.</td></tr> : data.appointments.map((a) => <tr key={a.id}><td><strong>{a.appointment_type}</strong></td><td>{a.appointment_date}</td><td>{a.appointment_time}</td><td>{a.assigned_staff}</td><td><StatusBadge status={a.status} /></td></tr>)}</tbody></table></div>
      )}

      {tab === 'activity' && (
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Date</th><th>Event</th><th>Change</th><th>Reason</th><th>Actor</th></tr></thead><tbody>{data.history.map((h) => <tr key={h.id}><td>{String(h.created_at).slice(0, 16)}</td><td><strong>{h.event_type}</strong></td><td>{h.old_value} → {h.new_value}</td><td>{h.reason}</td><td>{h.actor}</td></tr>)}</tbody></table></div>
      )}
    </div>
  );
}

// ---------------- AUTOMATION, RECOMMENDATIONS & FRAUD DETECTION ----------------
export function MembershipAutomationScreen() {
  const [recs, setRecs] = useState([]);
  const [flags, setFlags] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => {
    api.get('/api/membership/enterprise/recommendations').then((d) => setRecs(d.recommendations || [])).catch(() => {});
    api.get('/api/membership/enterprise/fraud-checks').then((d) => setFlags(d.flags || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  async function runExpiry() {
    const r = await api.post('/api/membership/enterprise/run-expiry-check');
    setMsg(`Automated expiry check complete: ${r.expiredUpdated} marked Expired, ${r.expiringSoonCount} expiring within 30 days.`);
    load();
  }

  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Automation, Recommendations & Fraud Detection" subtitle="Run expiry engine, inspect spend-based tier recommendations & detect suspicious usage" actions={<button type="button" className="btn-gold" onClick={runExpiry}><Play size={14} /> Run Expiry Check Now</button>} />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-grid-2">
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}><TrendingUp size={15} /> Plan / Tier Recommendations (Real Order Spend)</h3>
          <table className="hot-table"><thead><tr><th>Member</th><th>Current</th><th>Lifetime Spend</th><th>Recommendation</th></tr></thead><tbody>{recs.map((r) => <tr key={r.memberId}><td><strong>{r.customerName}</strong><div style={{ fontSize: '0.7rem', color: '#6B6A65' }}>{r.memberNo}</div></td><td>{r.currentTier}</td><td>{formatLKR(r.lifetimeSpend)}</td><td style={{ color: r.upgradeEligible ? '#9B7520' : '#1F7A2B', fontWeight: 700 }}>{r.action}</td></tr>)}</tbody></table>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}><ShieldAlert size={15} /> Fraud & Policy Anomaly Checks</h3>
          <table className="hot-table"><thead><tr><th>Severity</th><th>Type</th><th>Target</th><th>Detail</th></tr></thead><tbody>{flags.length === 0 ? <tr><td colSpan={4} style={{ textAlign: 'center', color: '#1F7A2B', padding: '1rem' }}><CheckCircle2 size={14} /> No anomalies detected.</td></tr> : flags.map((f, i) => <tr key={i}><td><StatusBadge status={f.severity === 'Critical' ? 'Cancelled' : 'Pending'} /></td><td><strong>{f.type}</strong></td><td>{f.target}</td><td>{f.detail}</td></tr>)}</tbody></table>
        </div>
      </div>
    </div>
  );
}

// ---------------- FAMILY & CORPORATE GROUP ACCOUNTS ----------------
export function MembershipGroupsScreen() {
  const [groups, setGroups] = useState([]);
  const [form, setForm] = useState({ groupType: 'Family', groupName: '', maxMembers: 5, companyRegNo: '' });
  const load = () => api.get('/api/membership/enterprise/groups').then((d) => setGroups(d.groups || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/membership/enterprise/groups', form); setForm({ ...form, groupName: '', companyRegNo: '' }); load(); }
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Family & Corporate Membership Accounts" subtitle="Manage linked household & organisation tailoring accounts" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Code</th><th>Type</th><th>Group Name</th><th>Capacity</th><th>Status</th></tr></thead><tbody>{groups.map((g) => <tr key={g.id}><td><strong>{g.group_code}</strong></td><td>{g.group_type === 'Corporate' ? <Building2 size={13} /> : <Users size={13} />} {g.group_type}</td><td><strong>{g.group_name}</strong>{g.company_reg_no && <div style={{ fontSize: '0.7rem', color: '#6B6A65' }}>Reg: {g.company_reg_no}</div>}</td><td>{g.linked_count} / {g.max_members}</td><td><StatusBadge status={g.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Create Group Account</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Type</label><select value={form.groupType} onChange={(e) => setForm({ ...form, groupType: e.target.value })}><option>Family</option><option>Corporate</option></select></div>
            <div className="hot-field"><label>Max Members</label><input type="number" min={2} value={form.maxMembers} onChange={(e) => setForm({ ...form, maxMembers: Number(e.target.value) })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Family / Company Name *</label><input required value={form.groupName} onChange={(e) => setForm({ ...form, groupName: e.target.value })} /></div>
            {form.groupType === 'Corporate' && <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Business Reg #</label><input value={form.companyRegNo} onChange={(e) => setForm({ ...form, companyRegNo: e.target.value })} /></div>}
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><Plus size={14} /> Create Group</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- REFERRALS, NOTIFICATIONS & SETTINGS ----------------
export function MembershipReferralsScreen() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ referrerName: '', referredName: '', referredPhone: '', rewardPoints: 100 });
  const load = () => api.get('/api/membership/enterprise/referrals').then((d) => setRows(d.referrals || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/membership/enterprise/referrals', form); setForm({ referrerName: '', referredName: '', referredPhone: '', rewardPoints: 100 }); load(); }
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Member Referral Programme" subtitle="Track member-to-member referrals and eligible bonus points" />
      <div className="hot-grid-2">
        <div className="hot-card"><table className="hot-table"><thead><tr><th>Ref #</th><th>Referrer</th><th>Referred</th><th>Reward</th><th>Status</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><strong>{r.ref_code}</strong></td><td>{r.referrer_name}</td><td>{r.referred_name} ({r.referred_phone})</td><td>{r.reward_points} pts</td><td><StatusBadge status={r.status} /></td></tr>)}</tbody></table></div>
        <form className="hot-card" onSubmit={save} style={{ alignSelf: 'start' }}>
          <h3 style={{ marginTop: 0 }}>Log Referral</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Referrer Name *</label><input required value={form.referrerName} onChange={(e) => setForm({ ...form, referrerName: e.target.value })} /></div>
            <div className="hot-field"><label>Referred Friend *</label><input required value={form.referredName} onChange={(e) => setForm({ ...form, referredName: e.target.value })} /></div>
            <div className="hot-field"><label>Phone</label><input value={form.referredPhone} onChange={(e) => setForm({ ...form, referredPhone: e.target.value })} /></div>
            <div className="hot-field"><label>Reward Pts</label><input type="number" value={form.rewardPoints} onChange={(e) => setForm({ ...form, rewardPoints: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Record Referral</button>
        </form>
      </div>
    </div>
  );
}

export function MembershipNotificationsScreen() {
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Notifications" subtitle="Renewal, birthday, anniversary & expiry alerts" />
      <div className="hot-card" style={{ borderLeft: '4px solid #C49A3A', background: '#FDF8EC', maxWidth: 680 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Bell color="#9B7520" /><strong>In-App Notifications Active</strong></div>
        <div style={{ fontSize: '0.82rem', color: '#4E4B43', marginTop: '0.45rem' }}>
          External Email / SMS / WhatsApp dispatch gateways are currently <strong>Not Configured</strong>. Use <strong>Expiry Management</strong> and <strong>Automation → Run Expiry Check</strong> to review upcoming renewals in-app.
        </div>
      </div>
    </div>
  );
}

export function MembershipSettingsScreen() {
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api.get('/api/membership/enterprise/settings').then((d) => setForm(d.settings)).catch(() => {}); }, []);
  if (!form) return <div className="hot-card">Loading settings...</div>;
  async function save(e) { e.preventDefault(); await api.put('/api/membership/enterprise/settings', form); setMsg('Membership policy settings saved.'); }
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Settings & Policies" subtitle="Configure grace period, renewal reminders, cross-branch access & group accounts" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 640 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Grace Period (days)</label><input type="number" value={form.grace_period_days} onChange={(e) => setForm({ ...form, grace_period_days: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Renewal Reminder Window (days)</label><input type="number" value={form.reminder_days_before} onChange={(e) => setForm({ ...form, reminder_days_before: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Referral Bonus Points</label><input type="number" value={form.referral_bonus_points} onChange={(e) => setForm({ ...form, referral_bonus_points: Number(e.target.value) })} /></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, justifyContent: 'center', fontSize: '0.8rem' }}>
            <label><input type="checkbox" checked={Boolean(form.cross_branch_enabled)} onChange={(e) => setForm({ ...form, cross_branch_enabled: e.target.checked })} /> Cross-Branch Validation</label>
            <label><input type="checkbox" checked={Boolean(form.auto_expire_enabled)} onChange={(e) => setForm({ ...form, auto_expire_enabled: e.target.checked })} /> Auto-Expire Overdue</label>
          </div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '0.9rem' }}>Save Settings</button>
      </form>
    </div>
  );
}
