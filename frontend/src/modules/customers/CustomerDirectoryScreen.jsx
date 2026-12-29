import { useEffect, useState } from 'react';
import { LayoutGrid, List, Search, UserPlus } from 'lucide-react';
import { api, formatLKR } from '../../api/client';
import { useRouter } from '../../router';
import { PageHeader, StatusBadge } from '../../components/ui';
import CustomerNav from './CustomerNav';

export default function CustomerDirectoryScreen() {
  const { navigate } = useRouter();
  const [customers, setCustomers] = useState([]);
  const [view, setView] = useState('grid');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  useEffect(() => {
    api.get('/api/customers').then((d) => setCustomers(d.customers || [])).catch(() => {});
  }, []);

  const filtered = customers.filter((c) => {
    if (typeFilter !== 'ALL' && c.customer_type !== typeFilter) return false;
    if (search && !`${c.full_name} ${c.customer_code} ${c.phone} ${c.city}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const initials = (n) => String(n || 'C').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div>
      <PageHeader
        title="Customer Directory"
        subtitle="Visual directory for quick client lookup and profile access"
        actions={<button type="button" className="btn-gold" onClick={() => navigate('/customers/new')}><UserPlus size={15} /> Add Customer</button>}
      />
      <CustomerNav />

      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: 250 }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6B6A65' }} />
            <input placeholder="Search directory..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: '100%', height: 36, padding: '0 0.75rem 0 2rem', border: '1px solid #E8E5DE', borderRadius: 8 }} />
          </div>
          {['ALL', 'VIP', 'Returning', 'New'].map((t) => (
            <button key={t} type="button" className={`hot-subnav-btn ${typeFilter === t ? 'active' : ''}`} onClick={() => setTypeFilter(t)}>
              {t === 'ALL' ? 'All Categories' : t}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className={`btn-sm ${view === 'grid' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('grid')}><LayoutGrid size={14} /> Grid</button>
          <button type="button" className={`btn-sm ${view === 'list' ? 'btn-dark' : 'btn-outline'}`} onClick={() => setView('list')}><List size={14} /> List</button>
        </div>
      </div>

      {view === 'grid' ? (
        <div className="hot-grid-3">
          {filtered.map((c) => (
            <div key={c.id} className="hot-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'linear-gradient(135deg, #171717, #332A16)', color: '#C49A3A', fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {initials(c.full_name)}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>{c.full_name}</div>
                  <div style={{ fontSize: '0.76rem', color: '#9B7520', fontWeight: 600 }}>{c.customer_code}</div>
                </div>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#6B6A65' }}>
                <div>{c.phone}</div>
                <div>{c.city || c.address || 'Colombo'}</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F0EDE6', paddingTop: 10 }}>
                <div>
                  <StatusBadge status={c.customer_type} />
                  <span style={{ fontSize: '0.78rem', marginLeft: 8, color: '#6B6A65' }}>{c.total_orders} orders</span>
                </div>
                <button type="button" className="btn-gold btn-sm" onClick={() => navigate(`/customers/${c.id}`)}>Open Profile</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="hot-card">
          <table className="hot-table">
            <thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>City</th><th>Type</th><th>Orders</th><th>Total Spent</th><th>Action</th></tr></thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.customer_code}</strong></td>
                  <td>{c.full_name}</td>
                  <td>{c.phone}</td>
                  <td>{c.city}</td>
                  <td><StatusBadge status={c.customer_type} /></td>
                  <td>{c.total_orders}</td>
                  <td>{formatLKR(c.total_spent)}</td>
                  <td><button type="button" className="btn-outline btn-sm" onClick={() => navigate(`/customers/${c.id}`)}>Profile</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
