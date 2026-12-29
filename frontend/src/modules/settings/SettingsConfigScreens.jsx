import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { PageHeader } from '../../components/ui';
import SettingsNav from './SettingsNav';

function useConfigForm() {
  const [settings, setSettings] = useState({});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { api.get('/api/settings-mgmt/config').then((d) => setSettings(d.settings || {})).catch((e) => setErr(e.message)); }, []);
  async function save(e) {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      const res = await api.put('/api/settings-mgmt/config', { settings });
      setSettings(res.settings);
      setMsg('Configuration saved and audit-logged.');
    } catch (ex) { setErr(ex.message); }
  }
  const set = (k, v) => setSettings((s) => ({ ...s, [k]: v }));
  return { settings, set, save, msg, err };
}

export function CompanyProfileScreen() {
  const { settings, set, save, msg, err } = useConfigForm();
  return (
    <div>
      <SettingsNav />
      <PageHeader title="Company Profile" subtitle="Central branding & contact details used across invoices, receipts, reports & print views" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <form className="hot-card" onSubmit={save}>
        <div style={{ marginBottom: '1rem', padding: '1rem', background: '#FAF8F2', borderRadius: 10 }}>
          <BrandLogo variant="full" size={44} />
        </div>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="hot-field"><label>Company Name</label><input value={settings.company_name || ''} onChange={(e) => set('company_name', e.target.value)} /></div>
          <div className="hot-field"><label>Trading Name</label><input value={settings.trading_name || ''} onChange={(e) => set('trading_name', e.target.value)} /></div>
          <div className="hot-field"><label>Established Year</label><input value={settings.established || ''} onChange={(e) => set('established', e.target.value)} /></div>
          <div className="hot-field"><label>BR Number</label><input value={settings.br_number || ''} onChange={(e) => set('br_number', e.target.value)} /></div>
          <div className="hot-field"><label>Primary Phone</label><input value={settings.company_phone || ''} onChange={(e) => set('company_phone', e.target.value)} /></div>
          <div className="hot-field"><label>Email Address</label><input value={settings.company_email || ''} onChange={(e) => set('company_email', e.target.value)} /></div>
          <div className="hot-field"><label>Website</label><input value={settings.company_website || ''} onChange={(e) => set('company_website', e.target.value)} /></div>
          <div className="hot-field" style={{ gridColumn: '2 / 4' }}><label>Official Business Address</label><input value={settings.company_address || ''} onChange={(e) => set('company_address', e.target.value)} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>Save Company Profile</button>
      </form>
    </div>
  );
}

export function InvoicePaymentSettingsScreen() {
  const { settings, set, save, msg, err } = useConfigForm();
  return (
    <div>
      <SettingsNav />
      <PageHeader title="Invoice & Payment Settings" subtitle="Changes apply to future documents — issued invoices and confirmed receipts are never overwritten" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <form className="hot-card" onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          <div className="hot-field"><label>Invoice Prefix</label><input value={settings.invoice_prefix || ''} onChange={(e) => set('invoice_prefix', e.target.value)} /></div>
          <div className="hot-field"><label>Receipt Prefix</label><input value={settings.receipt_prefix || ''} onChange={(e) => set('receipt_prefix', e.target.value)} /></div>
          <div className="hot-field"><label>Default Currency</label><input value={settings.default_currency || 'LKR'} onChange={(e) => set('default_currency', e.target.value)} /></div>
          <div className="hot-field"><label>Discount Approval Limit (%)</label><input type="number" value={settings.discount_approval_threshold || '10'} onChange={(e) => set('discount_approval_threshold', e.target.value)} /></div>
          <div className="hot-field" style={{ gridColumn: '2 / 4' }}><label>Invoice Footer Message</label><input value={settings.invoice_footer || ''} onChange={(e) => set('invoice_footer', e.target.value)} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>Save Financial Settings</button>
      </form>
    </div>
  );
}

export function GeneralSettingsScreen() {
  const { settings, set, save, msg, err } = useConfigForm();
  return (
    <div>
      <SettingsNav />
      <PageHeader title="General Settings" subtitle="Application-wide date, timezone, measurement & currency preferences" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 680 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Timezone</label><input value={settings.timezone || 'Asia/Colombo'} onChange={(e) => set('timezone', e.target.value)} /></div>
          <div className="hot-field"><label>Date Format</label><select value={settings.date_format || 'YYYY-MM-DD'} onChange={(e) => set('date_format', e.target.value)}><option>YYYY-MM-DD</option><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option></select></div>
          <div className="hot-field"><label>Default Measurement Unit</label><select value={settings.measurement_unit || 'inches'} onChange={(e) => set('measurement_unit', e.target.value)}><option>inches</option><option>cm</option></select></div>
          <div className="hot-field"><label>Default Currency</label><input value={settings.default_currency || 'LKR'} onChange={(e) => set('default_currency', e.target.value)} /></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>Save General Settings</button>
      </form>
    </div>
  );
}

export function NotificationsSettingsScreen() {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/settings-mgmt/notifications').then((d) => setRows(d.notifications || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  async function toggle(row, field) {
    const payload = {
      inApp: field === 'in_app_enabled' ? !row.in_app_enabled : Boolean(row.in_app_enabled),
      email: field === 'email_enabled' ? !row.email_enabled : Boolean(row.email_enabled),
      sms: field === 'sms_enabled' ? !row.sms_enabled : Boolean(row.sms_enabled),
      whatsapp: field === 'whatsapp_enabled' ? !row.whatsapp_enabled : Boolean(row.whatsapp_enabled),
    };
    await api.put(`/api/settings-mgmt/notifications/${row.id}`, payload);
    setMsg(`Updated trigger "${row.event_label}".`);
    load();
  }

  return (
    <div>
      <SettingsNav />
      <PageHeader title="Notification Settings" subtitle="Email/SMS/WhatsApp external delivery requires configured provider credentials" />
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <div className="hot-card" style={{ overflowX: 'auto' }}>
        <table className="hot-table">
          <thead><tr><th>Event</th><th>In-App</th><th>Email (External)</th><th>SMS (External)</th><th>WhatsApp (External)</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.event_label}</strong></td>
                {['in_app_enabled', 'email_enabled', 'sms_enabled', 'whatsapp_enabled'].map((f) => (
                  <td key={f}><input type="checkbox" checked={Boolean(r[f])} onChange={() => toggle(r, f)} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SystemConfigScreen() {
  const { settings, set, save, msg, err } = useConfigForm();
  return (
    <div>
      <SettingsNav />
      <PageHeader title="System Configuration" subtitle="Application environment, session timeout & maintenance controls (secrets are never exposed)" />
      {err && <div className="hot-alert-error" style={{ marginBottom: '0.8rem' }}>{err}</div>}
      {msg && <div className="hot-alert-success" style={{ marginBottom: '0.8rem' }}>{msg}</div>}
      <form className="hot-card" style={{ maxWidth: 640 }} onSubmit={save}>
        <div className="hot-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="hot-field"><label>Application Version</label><input readOnly value={settings.app_version || '2.0.0'} /></div>
          <div className="hot-field"><label>Session Timeout (Minutes)</label><input type="number" value={settings.session_timeout_mins || '480'} onChange={(e) => set('session_timeout_mins', e.target.value)} /></div>
          <div className="hot-field"><label>Backup Frequency</label><select value={settings.backup_frequency || 'Daily'} onChange={(e) => set('backup_frequency', e.target.value)}><option>Daily</option><option>Weekly</option><option>Monthly</option></select></div>
          <div className="hot-field"><label>Retention Period (Days)</label><input type="number" value={settings.backup_retention_days || '30'} onChange={(e) => set('backup_retention_days', e.target.value)} /></div>
          <div className="hot-field"><label>Maintenance Mode</label><select value={settings.maintenance_mode || 'false'} onChange={(e) => set('maintenance_mode', e.target.value)}><option value="false">Disabled (Live)</option><option value="true">Enabled</option></select></div>
        </div>
        <button type="submit" className="btn-gold" style={{ marginTop: '1rem' }}>Save System Configuration</button>
      </form>
    </div>
  );
}
