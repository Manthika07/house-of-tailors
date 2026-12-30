import { useEffect, useState } from 'react';
import { Check, Plus, Printer, RefreshCw, X } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { LuxuryMembershipCard, MembershipNav } from './MembershipScreens';

// ---------------- PLANS (/membership/plans) ----------------
export function MembershipPlansScreen() {
  const [plans, setPlans] = useState([]);
  const [tiers, setTiers] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', tierId: 'mtier_sil', feeLkr: 10000, validityMonths: 12, discountPct: 5, freeAlterations: 2, rewardMultiplier: 1.25 });
  const [err, setErr] = useState('');

  const load = () => {
    api.get('/api/membership/plans').then((d) => setPlans(d.plans || [])).catch(() => {});
    api.get('/api/membership/tiers').then((d) => setTiers(d.tiers || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  async function addPlan(e) {
    e.preventDefault(); setErr('');
    try { await api.post('/api/membership/plans', form); setForm({ ...form, code: '', name: '' }); load(); } catch (ex) { setErr(ex.message); }
  }

  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Plans" subtitle="Configure fees, validity periods, alteration allowances, rewards & approval rules" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      <div className="hot-grid-2">
        <div className="hot-card" style={{ overflowX: 'auto' }}>
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Plan Name</th><th>Tier</th><th>Fee</th><th>Validity</th><th>Disc</th><th>Alt/yr</th><th>Mult</th></tr></thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.code}</strong></td><td>{p.name}</td><td>{p.tier_name}</td><td>{formatLKR(p.fee_lkr)}</td>
                  <td>{p.validity_months}m</td><td>{p.discount_pct}%</td><td>{p.free_alterations}</td><td>{p.reward_multiplier}×</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="hot-card" onSubmit={addPlan}>
          <h3 style={{ marginTop: 0 }}>Create New Plan</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Plan Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PLN-EXEC" /></div>
            <div className="hot-field"><label>Plan Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Tier</label><select value={form.tierId} onChange={(e) => setForm({ ...form, tierId: e.target.value })}>{tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
            <div className="hot-field"><label>Fee (LKR)</label><input type="number" value={form.feeLkr} onChange={(e) => setForm({ ...form, feeLkr: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Discount %</label><input type="number" value={form.discountPct} onChange={(e) => setForm({ ...form, discountPct: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Free Alterations/yr</label><input type="number" value={form.freeAlterations} onChange={(e) => setForm({ ...form, freeAlterations: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><Plus size={14} /> Add Plan</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- TIERS (/membership/tiers) ----------------
export function MembershipTiersScreen() {
  const [tiers, setTiers] = useState([]);
  useEffect(() => { api.get('/api/membership/tiers').then((d) => setTiers(d.tiers || [])).catch(() => {}); }, []);
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Tiers" subtitle="Silver, Gold, Platinum & VIP tier structure with configurable benefits" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
        {tiers.map((t) => (
          <div key={t.id} className="hot-card" style={{ borderTop: '4px solid #C49A3A' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>{t.name}</h3>
              <StatusBadge status={t.status} />
            </div>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65', margin: '0.4rem 0 0.8rem' }}>{t.benefits_summary}</div>
            <div className="pos-summary-line"><span>Min Qualifying Spend</span><strong>{formatLKR(t.min_qualifying_spend)}</strong></div>
            <div className="pos-summary-line"><span>Discount Privilege</span><strong>{t.discount_pct}%</strong></div>
            <div className="pos-summary-line"><span>Points Multiplier</span><strong>{t.points_multiplier}×</strong></div>
            <div className="pos-summary-line"><span>Free Alterations / yr</span><strong>{t.free_alterations_per_year}</strong></div>
            <div className="pos-summary-line"><span>Priority Appointments</span><strong>{t.priority_appointments ? 'Yes' : 'No'}</strong></div>
            <div className="pos-summary-line"><span>Doorstep Delivery</span><strong>{t.doorstep_delivery_perk}</strong></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- BENEFITS (/membership/benefits) ----------------
export function MembershipBenefitsScreen() {
  const [benefits, setBenefits] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', category: 'Discount', tierScope: 'All Tiers', valueLabel: '', description: '' });
  const load = () => api.get('/api/membership/benefits').then((d) => setBenefits(d.benefits || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function save(e) { e.preventDefault(); await api.post('/api/membership/benefits', form); setForm({ code: '', name: '', category: 'Discount', tierScope: 'All Tiers', valueLabel: '', description: '' }); load(); }
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Benefits" subtitle="Configure exclusive privileges available across House of Tailors tiers" />
      <div className="hot-grid-2">
        <div className="hot-card">
          <table className="hot-table">
            <thead><tr><th>Code</th><th>Benefit</th><th>Category</th><th>Tier Scope</th><th>Value</th></tr></thead>
            <tbody>{benefits.map((b) => <tr key={b.id}><td><strong>{b.code}</strong></td><td>{b.name}<div style={{ fontSize: '0.72rem', color: '#6B6A65' }}>{b.description}</div></td><td>{b.category}</td><td>{b.tier_scope}</td><td><strong>{b.value_label}</strong></td></tr>)}</tbody>
          </table>
        </div>
        <form className="hot-card" onSubmit={save}>
          <h3 style={{ marginTop: 0 }}>Add Benefit</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field"><label>Code *</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></div>
            <div className="hot-field"><label>Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="hot-field"><label>Category</label><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
            <div className="hot-field"><label>Value Label</label><input value={form.valueLabel} onChange={(e) => setForm({ ...form, valueLabel: e.target.value })} /></div>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description</label><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}>Add Benefit</button>
        </form>
      </div>
    </div>
  );
}

// ---------------- CARDS (/membership/cards) ----------------
export function MembershipCardsScreen() {
  const [cards, setCards] = useState([]);
  useEffect(() => { api.get('/api/membership/cards').then((d) => setCards(d.cards || [])).catch(() => {}); }, []);
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Cards" subtitle="Digital and printable House of Tailors luxury membership cards" actions={<button type="button" className="btn-gold no-print" onClick={() => window.print()}><Printer size={14} /> Print All Cards</button>} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '1.2rem' }}>
        {cards.map((c) => (
          <LuxuryMembershipCard key={c.id} tierName={c.tier_name} memberNo={c.member_no} holderName={c.holder_name} validUntil={c.valid_until} theme={c.card_theme} status={c.status} />
        ))}
      </div>
    </div>
  );
}

// ---------------- APPLICATIONS & APPROVALS ----------------
export function MembershipApplicationsScreen({ title = 'Membership Applications' }) {
  const [apps, setApps] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/membership/applications').then((d) => setApps(d.applications || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  async function decide(id, status) {
    await api.put(`/api/membership/applications/${id}`, { status, reviewNote: `Marked ${status} by administrator` });
    setMsg(`Application ${status}.`); load();
  }
  return (
    <div>
      <MembershipNav />
      <PageHeader title={title} subtitle="Review and authorise incoming membership enrollment applications" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-card">
        <table className="hot-table">
          <thead><tr><th>App #</th><th>Applicant</th><th>Contact</th><th>Requested Plan</th><th>Fee</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {apps.map((a) => (
              <tr key={a.id}>
                <td><strong>{a.app_no}</strong></td><td>{a.applicant_name}</td><td>{a.phone}</td><td>{a.plan_name}</td><td>{formatLKR(a.fee_lkr)}</td>
                <td><StatusBadge status={a.status} /></td>
                <td style={{ display: 'flex', gap: 6 }}>
                  {a.status === 'Pending' && <>
                    <button type="button" className="btn-gold btn-sm" onClick={() => decide(a.id, 'Approved')}><Check size={13} /> Approve</button>
                    <button type="button" className="btn-outline btn-sm" onClick={() => decide(a.id, 'Rejected')}><X size={13} /> Reject</button>
                  </>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- RENEWALS (/membership/renewals) ----------------
export function MembershipRenewalsScreen() {
  const [members, setMembers] = useState([]);
  const [renewals, setRenewals] = useState([]);
  const [form, setForm] = useState({ memberId: '', months: 12, feeLkr: 15000, paymentMethod: 'Card' });
  const [msg, setMsg] = useState('');
  const load = () => {
    api.get('/api/membership/members').then((d) => { setMembers(d.members || []); if (d.members?.[0] && !form.memberId) setForm((f) => ({ ...f, memberId: d.members[0].id, feeLkr: d.members[0].fee_lkr || 5000 })); });
    api.get('/api/membership/renewals').then((d) => setRenewals(d.renewals || []));
  };
  useEffect(() => { load(); }, []);
  async function submit(e) { e.preventDefault(); const r = await api.post('/api/membership/renewals', form); setMsg(`Renewed (${r.renewalNo}) until ${r.newEndDate}.`); load(); }
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Renewals" subtitle="Process subscription renewals and extend membership validity" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <div className="hot-grid-2">
        <form className="hot-card" onSubmit={submit}>
          <h3 style={{ marginTop: 0 }}>Process Renewal</h3>
          <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Member</label><select value={form.memberId} onChange={(e) => { const m = members.find((x) => x.id === e.target.value); setForm({ ...form, memberId: e.target.value, feeLkr: m?.fee_lkr || 0 }); }}>{members.map((m) => <option key={m.id} value={m.id}>{m.member_no} — {m.full_name} (exp {m.end_date})</option>)}</select></div>
            <div className="hot-field"><label>Extend (Months)</label><input type="number" min={1} value={form.months} onChange={(e) => setForm({ ...form, months: Number(e.target.value) })} /></div>
            <div className="hot-field"><label>Renewal Fee (LKR)</label><input type="number" min={0} value={form.feeLkr} onChange={(e) => setForm({ ...form, feeLkr: Number(e.target.value) })} /></div>
          </div>
          <button type="submit" className="btn-gold" style={{ marginTop: '0.8rem' }}><RefreshCw size={14} /> Renew Membership</button>
        </form>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Renewal Log</h3>
          <table className="hot-table">
            <thead><tr><th>Renewal #</th><th>Member</th><th>New End Date</th><th>Fee</th></tr></thead>
            <tbody>{renewals.map((r) => <tr key={r.id}><td><strong>{r.renewal_no}</strong></td><td>{r.full_name}</td><td>{r.new_end_date}</td><td>{formatLKR(r.fee_lkr)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------- UPGRADES & DOWNGRADES ----------------
export function MembershipPlanChangeScreen({ mode = 'upgrade' }) {
  const isUp = mode === 'upgrade';
  const [members, setMembers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({ memberId: '', newPlanId: '', feeLkr: 0, paymentMethod: 'Card', reason: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    api.get('/api/membership/members').then((d) => setMembers(d.members || []));
    api.get('/api/membership/plans').then((d) => setPlans(d.plans || []));
  }, []);
  async function submit(e) {
    e.preventDefault(); setMsg(''); setErr('');
    try {
      await api.post(isUp ? '/api/membership/upgrades' : '/api/membership/downgrades', form);
      setMsg(`Membership ${isUp ? 'upgraded' : 'downgraded'} successfully.`);
      api.get('/api/membership/members').then((d) => setMembers(d.members || []));
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <MembershipNav />
      <PageHeader title={isUp ? 'Membership Upgrades' : 'Membership Downgrades'} subtitle={`Move members to a ${isUp ? 'higher' : 'lower'} tier with validated tier ordering and audit trail`} />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.7rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.7rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 640 }} onSubmit={submit}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Member *</label><select required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}><option value="">Select member...</option>{members.map((m) => <option key={m.id} value={m.id}>{m.member_no} — {m.full_name} (Current: {m.tier_name})</option>)}</select></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Target Plan *</label><select required value={form.newPlanId} onChange={(e) => setForm({ ...form, newPlanId: e.target.value })}><option value="">Select target plan...</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.tier_name} — {formatLKR(p.fee_lkr)})</option>)}</select></div>
          <div className="hot-field"><label>Adjustment Fee (LKR)</label><input type="number" min={0} value={form.feeLkr} onChange={(e) => setForm({ ...form, feeLkr: Number(e.target.value) })} /></div>
          <div className="hot-field"><label>Reason</label><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>{isUp ? 'Process Upgrade' : 'Process Downgrade'}</button>
      </form>
    </div>
  );
}

// ---------------- EXPIRY, PAYMENTS, ANALYTICS, HISTORY ----------------
export function MembershipExpiryScreen() {
  const [data, setData] = useState({ members: [], today: '' });
  useEffect(() => { api.get('/api/membership/expiry').then(setData).catch(() => {}); }, []);
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Expiry Management" subtitle="Members expiring within the next 60 days or already expired" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Member #</th><th>Customer</th><th>Plan</th><th>End Date</th><th>Renewal Fee</th><th>Status</th></tr></thead><tbody>{data.members.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', padding: '1rem', color: '#6B6A65' }}>No expiring memberships in the next 60 days.</td></tr> : data.members.map((m) => <tr key={m.id}><td><strong>{m.member_no}</strong></td><td>{m.full_name} ({m.phone})</td><td>{m.plan_name}</td><td><strong>{m.end_date}</strong></td><td>{formatLKR(m.fee_lkr)}</td><td><StatusBadge status={m.status} /></td></tr>)}</tbody></table></div>
    </div>
  );
}

export function MembershipPaymentsScreen() {
  const [payments, setPayments] = useState([]);
  useEffect(() => { api.get('/api/membership/payments').then((d) => setPayments(d.payments || [])).catch(() => {}); }, []);
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Payments" subtitle="Registration, renewal, upgrade and adjustment fee ledger" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Receipt #</th><th>Member #</th><th>Customer</th><th>Type</th><th>Method</th><th>Amount</th><th>Date</th></tr></thead><tbody>{payments.map((p) => <tr key={p.id}><td><strong>{p.receipt_no}</strong></td><td>{p.member_no}</td><td>{p.full_name}</td><td>{p.payment_type}</td><td>{p.method}</td><td><strong>{formatLKR(p.amount)}</strong></td><td>{String(p.paid_at).slice(0, 10)}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function MembershipAnalyticsScreen() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/membership/analytics').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading analytics...</div>;
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership Analytics" subtitle={`Total collected membership revenue: ${formatLKR(data.totalRevenue)}`} />
      <div className="hot-grid-2">
        <div className="hot-card"><h3 style={{ marginTop: 0 }}>Revenue & Members by Plan</h3><table className="hot-table"><thead><tr><th>Plan</th><th>Tier</th><th>Members</th><th>Revenue</th></tr></thead><tbody>{data.byPlan.map((r) => <tr key={r.plan_name}><td><strong>{r.plan_name}</strong></td><td>{r.tier_name}</td><td>{r.members}</td><td>{formatLKR(r.revenue)}</td></tr>)}</tbody></table></div>
        <div className="hot-card"><h3 style={{ marginTop: 0 }}>Status Breakdown</h3><table className="hot-table"><thead><tr><th>Status</th><th>Count</th></tr></thead><tbody>{data.byStatus.map((s) => <tr key={s.status}><td><StatusBadge status={s.status} /></td><td><strong>{s.count}</strong></td></tr>)}</tbody></table></div>
      </div>
    </div>
  );
}

export function MembershipHistoryScreen() {
  const [history, setHistory] = useState([]);
  useEffect(() => { api.get('/api/membership/history').then((d) => setHistory(d.history || [])).catch(() => {}); }, []);
  return (
    <div>
      <MembershipNav />
      <PageHeader title="Membership History & Audit Trail" subtitle="Every enrollment, upgrade, downgrade, renewal and status change" />
      <div className="hot-card"><table className="hot-table"><thead><tr><th>Date</th><th>Member #</th><th>Customer</th><th>Event</th><th>Change</th><th>Reason</th><th>By</th></tr></thead><tbody>{history.map((h) => <tr key={h.id}><td>{String(h.created_at).slice(0, 16)}</td><td><strong>{h.member_no}</strong></td><td>{h.full_name}</td><td>{h.event_type}</td><td>{h.old_value} → {h.new_value}</td><td>{h.reason}</td><td>{h.actor}</td></tr>)}</tbody></table></div>
    </div>
  );
}
