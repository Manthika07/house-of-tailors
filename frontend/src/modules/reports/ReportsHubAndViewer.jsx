import { useEffect, useState } from 'react';
import { Printer, Star } from 'lucide-react';
import { api, exportCSV, formatLKR } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader } from '../../components/ui';
import { useRouter } from '../../router';
import ReportsNav from './ReportsNav';

const ADDR = 'No. 195, High-Level Road, Nugegoda, Sri Lanka.';

export function ReportsHubScreen() {
  const { navigate } = useRouter();
  const [catalog, setCatalog] = useState([]);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');

  const load = () => api.get('/api/reports-mgmt/catalog').then((d) => setCatalog(d.catalog || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function toggleFav(id, e) {
    e.stopPropagation();
    await api.post(`/api/reports-mgmt/favourites/${id}`, {});
    load();
  }

  const categories = [...new Set(catalog.map((r) => r.category))];
  const filtered = catalog.filter((r) => (!cat || r.category === cat) && (!search.trim() || `${r.title} ${r.desc} ${r.category}`.toLowerCase().includes(search.toLowerCase())));

  return (
    <div>
      <ReportsNav />
      <PageHeader title="Reports Hub (All 20 Reports)" subtitle="Search, favourite, filter and run every business, financial, production & inventory report" />
      <div className="hot-card" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search 20 reports..." style={{ flex: '1 1 240px', padding: '0.45rem 0.7rem', borderRadius: 8, border: '1px solid #DDD8CE' }} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ padding: '0.45rem', borderRadius: 8, border: '1px solid #DDD8CE' }}>
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="hot-grid-3">
        {filtered.map((r) => (
          <div key={r.id} className="hot-card" style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0.4rem' }} onClick={() => navigate(r.route)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge badge-gold">#{r.num} • {r.category}</span>
              <button type="button" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={(e) => toggleFav(r.id, e)}>
                <Star size={16} fill={r.isFavourite ? '#C49A3A' : 'none'} color="#C49A3A" />
              </button>
            </div>
            <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#171717' }}>{r.title}</div>
            <div style={{ fontSize: '0.8rem', color: '#6B6A65', flex: 1 }}>{r.desc}</div>
            <button type="button" className="btn-outline btn-sm" style={{ alignSelf: 'flex-start', marginTop: '0.3rem' }}>Generate Report →</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReportViewerScreen({ reportId }) {
  const [data, setData] = useState(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    const qs = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();
    api.get(`/api/reports-mgmt/run/${reportId}${qs ? `?${qs}` : ''}`).then(setData).catch(() => {});
  };
  useEffect(() => { load(); }, [reportId]);

  if (!data) return <div className="hot-card">Generating report...</div>;
  const cols = data.rows?.length ? Object.keys(data.rows[0]) : [];
  const kpiEntries = Object.entries(data.kpis || {});

  async function doExport(format) {
    if (format === 'CSV') exportCSV(`hot-${reportId}.csv`, data.rows || []);
    else window.print();
    await api.post('/api/reports-mgmt/exports', {
      reportId,
      reportName: data.title,
      fileFormat: format,
      dateRange: from || to ? `${from || 'Start'} to ${to || 'Now'}` : 'All Time',
      rowCount: data.rows?.length || 0,
    });
    setMsg(`Logged ${format} export in Export History.`);
  }

  return (
    <div>
      <ReportsNav />
      <PageHeader
        title={data.title}
        subtitle={data.note}
        actions={
          <>
            <button type="button" className="btn-outline" onClick={() => doExport('CSV')}>Export CSV</button>
            <button type="button" className="btn-gold" onClick={() => doExport('PDF / Print')}><Printer size={14} /> Print / PDF</button>
          </>
        }
      />
      {msg && <div className="hot-alert-success no-print" style={{ marginBottom: '0.8rem' }}>{msg}</div>}

      <div className="hot-card no-print" style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'end' }}>
        <div className="hot-field"><label>From</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="hot-field"><label>To</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <button type="button" className="btn-dark btn-sm" onClick={load}>Apply Filter</button>
        <button type="button" className="btn-outline btn-sm" onClick={() => { setFrom(''); setTo(''); }}>Reset</button>
      </div>

      {/* Print header */}
      <div className="print-only" style={{ marginBottom: '1rem', borderBottom: '2px solid #171717', paddingBottom: '0.7rem' }}>
        <BrandLogo variant="full" size={38} />
        <div style={{ fontSize: '0.78rem' }}>{ADDR} • Generated {String(data.generatedAt).slice(0, 16)}</div>
      </div>

      <div className="hot-grid-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', marginBottom: '1rem' }}>
        {kpiEntries.map(([k, v]) => (
          <div key={k} className="hot-card">
            <div style={{ fontSize: '0.72rem', color: '#6B6A65', textTransform: 'capitalize' }}>{k.replace(/([A-Z])/g, ' $1')}</div>
            <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>
              {v === null ? 'N/A' : typeof v === 'number' && /pct|margin/i.test(k) ? `${v}%` : typeof v === 'number' && !/count|days|months|orders|items|tailors|records|entries|categories|customers/i.test(k) ? formatLKR(v) : String(v)}
            </div>
          </div>
        ))}
      </div>

      <div className="hot-card" style={{ overflowX: 'auto' }}>
        {data.rows.length === 0 ? <p style={{ textAlign: 'center', color: '#6B6A65' }}>No records match this reporting period.</p> : (
          <table className="hot-table">
            <thead><tr>{cols.map((c) => <th key={c}>{c.replace(/_/g, ' ').toUpperCase()}</th>)}</tr></thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i}>
                  {cols.map((c) => {
                    const val = r[c];
                    const isMoney = typeof val === 'number' && /amount|total|sales|revenue|paid|balance|cost|value|subtotal|discount|tax|cogs|profit|outstanding|original|allocated|available/i.test(c);
                    return <td key={c}>{isMoney ? formatLKR(val) : String(val ?? '—')}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
