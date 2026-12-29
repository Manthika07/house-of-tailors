import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Headphones, MessageSquare, Plus } from 'lucide-react';
import { api } from '../../api/client';
import { PageHeader, StatusBadge } from '../../components/ui';
import { useRouter } from '../../router';
import '../orders/orders.css';
import '../pos/pos.css';

const SUP_NAV = [
  { label: 'Dashboard', path: '/support/dashboard' },
  { label: 'All Tickets', path: '/support/tickets' },
  { label: 'Create Ticket', path: '/support/create' },
  { label: 'Enquiries', path: '/support/enquiries' },
  { label: 'Complaints', path: '/support/complaints' },
  { label: 'Service Requests', path: '/support/service-requests' },
  { label: 'Knowledge Base', path: '/support/knowledge-base' },
  { label: 'Live Chat', path: '/support/live-chat' },
  { label: '← Back to POS', path: '/pos/terminal' },
];

export function SupportNav() {
  const { path, navigate } = useRouter();
  return (
    <div className="om-nav-wrap no-print">
      <div className="om-nav-primary">
        {SUP_NAV.map((it) => (
          <button key={it.path} type="button" className={`om-nav-tab ${path === it.path ? 'active' : ''}`} onClick={() => navigate(it.path)}>
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SupportDashboardScreen() {
  const { navigate } = useRouter();
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/api/growth/support/dashboard').then(setData).catch(() => {}); }, []);
  if (!data) return <div className="hot-card">Loading Support Dashboard...</div>;
  const { kpis, recentTickets } = data;
  const cards = [
    { label: 'Total Tickets', value: kpis.total, icon: Headphones },
    { label: 'Open Tickets', value: kpis.open, icon: Clock },
    { label: 'New', value: kpis.newCount, icon: Plus },
    { label: 'In Progress', value: kpis.inProgress, icon: MessageSquare },
    { label: 'High Priority', value: kpis.highPriority, icon: Clock },
    { label: 'Resolved', value: kpis.resolved, icon: CheckCircle2 },
  ];
  return (
    <div>
      <SupportNav />
      <PageHeader title="Customer Support Centre" subtitle="Manage enquiries, complaints, alteration requests & customer feedback linked to orders & invoices" actions={<button type="button" className="btn-gold" onClick={() => navigate('/support/create')}><Plus size={14} /> New Ticket</button>} />
      <div className="om-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        {cards.map((c) => { const Icon = c.icon; return <div key={c.label} className="om-kpi-card"><div className="om-kpi-icon"><Icon size={17} /></div><div><div className="om-kpi-label">{c.label}</div><div className="om-kpi-value">{c.value}</div></div></div>; })}
      </div>
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Ticket #</th><th>Customer</th><th>Category</th><th>Subject</th><th>Priority</th><th>Assigned</th><th>Status</th></tr></thead>
          <tbody>
            {recentTickets.map((t) => (
              <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/support/tickets/${t.id}`)}>
                <td><span className="om-link">{t.ticket_no}</span></td><td>{t.customer_name || 'Walk-in'}</td><td>{t.category}</td><td><strong>{t.subject}</strong></td><td><StatusBadge status={t.priority} /></td><td>{t.assigned_staff}</td><td><StatusBadge status={t.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SupportTicketsListScreen({ categoryFilter = '', title = 'Support Tickets' }) {
  const { navigate } = useRouter();
  const [tickets, setTickets] = useState([]);
  useEffect(() => {
    api.get(`/api/growth/support/tickets${categoryFilter ? `?category=${encodeURIComponent(categoryFilter)}` : ''}`).then((d) => setTickets(d.tickets || [])).catch(() => {});
  }, [categoryFilter]);

  return (
    <div>
      <SupportNav />
      <PageHeader title={title} subtitle="Linked directly to Customer, Order & Invoice records" actions={<button type="button" className="btn-gold" onClick={() => navigate('/support/create')}><Plus size={14} /> Create Ticket</button>} />
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Ticket #</th><th>Customer</th><th>Category</th><th>Subject</th><th>Priority</th><th>Due Date</th><th>Status</th></tr></thead>
          <tbody>
            {tickets.length === 0 ? <tr><td colSpan={7} style={{ textAlign: 'center', color: '#6B6A65' }}>No tickets in this category.</td></tr> : tickets.map((t) => (
              <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/support/tickets/${t.id}`)}>
                <td><span className="om-link">{t.ticket_no}</span></td><td>{t.customer_name}</td><td>{t.category}</td><td><strong>{t.subject}</strong></td><td><StatusBadge status={t.priority} /></td><td>{t.due_date || '—'}</td><td><StatusBadge status={t.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SupportCreateTicketScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({ customerId: '', category: 'Order Enquiry', subject: '', description: '', priority: 'Medium', dueDate: '2027-01-05' });
  useEffect(() => { api.get('/api/customers').then((d) => { setCustomers(d.customers || []); if (d.customers?.[0]?.id) setForm((f) => ({ ...f, customerId: d.customers[0].id })); }); }, []);

  async function save(e) {
    e.preventDefault();
    const res = await api.post('/api/growth/support/tickets', form);
    navigate(`/support/tickets/${res.ticket.id}`);
  }

  return (
    <div>
      <SupportNav />
      <PageHeader title="Create Support Ticket" subtitle="Log an enquiry, complaint, alteration or delivery issue" />
      <form className="hot-card" style={{ maxWidth: 680 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Customer</label><select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}><option value="">Walk-in / General</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.full_name} ({c.phone})</option>)}</select></div>
          <div className="hot-field"><label>Category</label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>Order Enquiry</option><option>Order Delay</option><option>Measurement Issue</option><option>Garment Quality Complaint</option><option>Alteration Request</option><option>Delivery Issue</option><option>Payment Enquiry</option><option>Refund Request</option><option>General Enquiry</option></select></div>
          <div className="hot-field"><label>Priority</label><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></div>
          <div className="hot-field"><label>Expected Resolution</label><input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Subject *</label><input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
          <div className="hot-field" style={{ gridColumn: '1 / -1' }}><label>Description *</label><textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>Submit Ticket</button>
      </form>
    </div>
  );
}

export function SupportTicketDetailScreen({ ticketId }) {
  const [data, setData] = useState(null);
  const [reply, setReply] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const load = () => api.get(`/api/growth/support/tickets/${ticketId}`).then(setData).catch(() => {});
  useEffect(() => { load(); }, [ticketId]);

  async function sendReply(e) {
    e.preventDefault();
    await api.post(`/api/growth/support/tickets/${data.ticket.id}/messages`, { message: reply, isInternal });
    setReply('');
    load();
  }
  async function setStatus(status) {
    await api.put(`/api/growth/support/tickets/${data.ticket.id}`, { status });
    load();
  }

  if (!data) return <div className="hot-card">Loading ticket...</div>;
  const { ticket: t, messages } = data;
  return (
    <div>
      <SupportNav />
      <PageHeader title={`${t.ticket_no} — ${t.subject}`} subtitle={`${t.customer_name || 'Customer'} • ${t.category}`} actions={<>{t.status !== 'Resolved' && <button type="button" className="btn-gold" onClick={() => setStatus('Resolved')}>Mark Resolved</button>}{t.status !== 'Closed' && <button type="button" className="btn-outline" onClick={() => setStatus('Closed')}>Close</button>}</>} />
      <div className="hot-grid-2">
        <div className="hot-card" style={{ lineHeight: 1.85 }}>
          <div><strong>Status:</strong> <StatusBadge status={t.status} /> • <strong>Priority:</strong> <StatusBadge status={t.priority} /></div>
          <div><strong>Description:</strong> {t.description}</div>
          <div><strong>Assigned Staff:</strong> {t.assigned_staff}</div>
          <div><strong>Due Date:</strong> {t.due_date || '—'}</div>
        </div>
        <div className="hot-card">
          <h3 style={{ marginTop: 0 }}>Conversation & Internal Notes</h3>
          <div style={{ maxHeight: 260, overflowY: 'auto', marginBottom: '0.8rem' }}>
            {messages.length === 0 ? <p style={{ color: '#6B6A65' }}>No messages yet.</p> : messages.map((m) => (
              <div key={m.id} style={{ padding: '0.55rem', borderRadius: 8, marginBottom: '0.45rem', background: m.is_internal ? '#FFFAEB' : '#F4F3EE' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700 }}>{m.sender_name} {m.is_internal ? '(Internal Note)' : ''} • {String(m.created_at).slice(0, 16)}</div>
                <div style={{ fontSize: '0.84rem' }}>{m.message}</div>
              </div>
            ))}
          </div>
          <form onSubmit={sendReply}>
            <textarea required rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Type staff reply or internal note..." style={{ width: '100%', padding: '0.45rem', borderRadius: 8, border: '1px solid #DDD8CE' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.45rem' }}>
              <label style={{ fontSize: '0.78rem', display: 'flex', gap: 5 }}><input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} /> Internal note</label>
              <button type="submit" className="btn-gold btn-sm">Send Message</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export function SupportKnowledgeBaseScreen() {
  const [articles, setArticles] = useState([]);
  useEffect(() => { api.get('/api/growth/support/knowledge-base').then((d) => setArticles(d.articles || [])).catch(() => {}); }, []);
  return (
    <div>
      <SupportNav />
      <PageHeader title="Knowledge Base" subtitle="Internal SOPs & customer tailoring help guides" />
      <div className="hot-grid-2">
        {articles.map((a) => (
          <div key={a.id} className="hot-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#9B7520', fontSize: '0.74rem', fontWeight: 700 }}><BookOpen size={14} /> {a.code} • {a.category}</div>
            <h3 style={{ margin: '0.3rem 0' }}>{a.title}</h3>
            <p style={{ fontSize: '0.84rem', color: '#4B4942' }}>{a.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SupportLiveChatNoticeScreen() {
  return (
    <div>
      <SupportNav />
      <PageHeader title="Live Chat" subtitle="Real-time customer messaging integration status" />
      <div className="hot-card">
        <p style={{ fontSize: '0.9rem' }}>
          <strong>External real-time chat provider is not currently connected.</strong> Rather than displaying a simulated/static chat window, please manage customer conversations inside <strong>Support Tickets</strong> (persisted real staff replies & internal notes). Connect a WebSocket/WhatsApp Business provider to enable live customer-facing chat here.
        </p>
      </div>
    </div>
  );
}
