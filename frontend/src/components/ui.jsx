import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Printer, Search } from 'lucide-react';
import { useRouter } from '../router';
import { exportCSV } from '../api/client';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="hot-page-header no-print">
      <div>
        <h1 className="hot-page-title">{title}</h1>
        {subtitle && <p className="hot-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="hot-actions-row">{actions}</div>}
    </div>
  );
}

export function SubNavTabs({ items }) {
  const { path, navigate } = useRouter();
  return (
    <div className="hot-subnav no-print">
      {items.map((item) => (
        <button
          key={item.path}
          type="button"
          className={`hot-subnav-btn ${path === item.path ? 'active' : ''}`}
          onClick={() => navigate(item.path)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  let cls = 'badge badge-gray';
  if (['completed', 'delivered', 'paid', 'active', 'ready for delivery'].includes(s)) cls = 'badge badge-green';
  else if (['in production', 'in progress', 'partial', 'stitching', 'scheduled', 'confirmed', 'high'].includes(s)) cls = 'badge badge-gold';
  else if (['quality checking', 'quality inspection', 'out for delivery', 'pending'].includes(s)) cls = 'badge badge-blue';
  else if (['cancelled', 'unpaid', 'refunded', 'urgent', 'low stock'].includes(s)) cls = 'badge badge-red';
  return <span className={cls}>{status}</span>;
}

export function StatCard({ label, value, hint, icon: Icon }) {
  return (
    <div className="hot-card" style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
      {Icon && (
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 10,
            background: '#FAF5E8',
            color: '#9B7520',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={20} />
        </div>
      )}
      <div>
        <div style={{ fontSize: '0.78rem', color: '#6B6A65', fontWeight: 600 }}>{label}</div>
        <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#171717', lineHeight: 1.25 }}>{value}</div>
        {hint && <div style={{ fontSize: '0.73rem', color: '#1F7A2B', marginTop: 2 }}>{hint}</div>}
      </div>
    </div>
  );
}

export function DataTable({
  columns,
  rows,
  searchPlaceholder = 'Search records...',
  filterSlot,
  exportName,
  pageSize = 8,
  emptyText = 'No matching records found.',
}) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = !q
      ? rows
      : rows.filter((r) =>
          columns.some((c) => {
            const val = c.accessor ? r[c.accessor] : '';
            return String(val ?? '').toLowerCase().includes(q);
          })
        );

    if (sortKey) {
      list = [...list].sort((a, b) => {
        const av = a[sortKey] ?? '';
        const bv = b[sortKey] ?? '';
        if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
        return sortAsc
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      });
    }
    return list;
  }, [rows, query, sortKey, sortAsc, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function toggleSort(key) {
    if (!key) return;
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  return (
    <div className="hot-card">
      <div className="hot-table-toolbar no-print">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
          <div style={{ position: 'relative', width: 250 }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6B6A65' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              style={{
                width: '100%',
                height: 36,
                padding: '0 0.75rem 0 2rem',
                border: '1px solid #E8E5DE',
                borderRadius: 8,
                fontSize: '0.83rem',
              }}
            />
          </div>
          {filterSlot}
        </div>

        <div className="hot-actions-row">
          {exportName && (
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => exportCSV(exportName, filtered)}
            >
              <Download size={14} /> Export Excel/CSV
            </button>
          )}
          <button type="button" className="btn-outline btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </button>
        </div>
      </div>

      <div className="hot-table-wrap">
        <table className="hot-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.header} onClick={() => toggleSort(col.accessor)}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {col.header}
                    {col.accessor && <ArrowUpDown size={12} style={{ opacity: 0.45 }} />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ textAlign: 'center', padding: '2rem', color: '#6B6A65' }}>
                  {emptyText}
                </td>
              </tr>
            ) : (
              pageRows.map((row, idx) => (
                <tr key={row.id || idx}>
                  {columns.map((col) => (
                    <td key={col.header}>
                      {col.render ? col.render(row) : row[col.accessor] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="hot-pagination no-print">
        <span>
          Showing {pageRows.length} of {filtered.length} records
        </span>
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <button
            type="button"
            className="btn-outline btn-sm"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Prev
          </button>
          <span>
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            className="btn-outline btn-sm"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
