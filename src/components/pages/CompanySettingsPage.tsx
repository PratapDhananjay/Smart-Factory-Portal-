import React, { useEffect, useState } from 'react';
import { Building2, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CurrencyCode } from '../../types';

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD'];
const TIMEZONES = [
  'America/Detroit',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
  'UTC',
];

function isSafeUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function CompanySettingsPage() {
  const {
    activeCompany,
    canEditCompany,
    updateCompanyProfile,
    setActivePage,
    showToast,
  } = useApp();

  const [name, setName] = useState('');
  const [dashboardTitle, setDashboardTitle] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [address, setAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [timeZone, setTimeZone] = useState('America/Detroit');

  useEffect(() => {
    if (!activeCompany) return;
    setName(activeCompany.name || '');
    setDashboardTitle(activeCompany.dashboardTitle || 'Manufacturing Factory Dashboard');
    setLogoUrl(activeCompany.logoUrl || '');
    setAddress(activeCompany.address || '');
    setContactEmail(activeCompany.contactEmail || '');
    setContactPhone(activeCompany.contactPhone || '');
    setCurrency(activeCompany.currency || 'USD');
    setTimeZone(activeCompany.timeZone || 'UTC');
  }, [activeCompany]);

  if (!activeCompany) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSafeUrl(logoUrl)) {
      showToast('error', 'Logo URL must begin with https:// or http://');
      return;
    }
    await updateCompanyProfile({
      name: name.trim(),
      dashboardTitle: dashboardTitle.trim() || 'Manufacturing Factory Dashboard',
      logoUrl: logoUrl.trim(),
      address: address.trim(),
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
      currency,
      timeZone,
    });
  };

  return (
    <div className="max-w-4xl mx-auto bg-white border border-[#25b3e3] rounded-[4px] p-5">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <Building2 className="w-5 h-5 text-[#045b82]" />
          <div>
            <h2 className="text-base font-bold text-[#0e2a3b]">Company Profile &amp; Branding</h2>
            <p className="text-xs text-slate-500">Company ID: <span className="font-mono">{activeCompany.id}</span></p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActivePage('map')}
          className="px-3 py-1.5 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-[#045b82] cursor-pointer"
        >
          Manage Plant Locations
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
          <input
            required
            disabled={!canEditCompany}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Dashboard Title</label>
          <input
            disabled={!canEditCompany}
            value={dashboardTitle}
            onChange={(e) => setDashboardTitle(e.target.value)}
            placeholder="Manufacturing Factory Dashboard"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Company Logo URL (optional)</label>
          <input
            type="url"
            disabled={!canEditCompany}
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://example.com/logo.png"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Headquarters Address</label>
          <input
            disabled={!canEditCompany}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Email</label>
          <input
            type="email"
            disabled={!canEditCompany}
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
          <input
            disabled={!canEditCompany}
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Default Currency</label>
          <select
            disabled={!canEditCompany}
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Time Zone</label>
          <select
            disabled={!canEditCompany}
            value={timeZone}
            onChange={(e) => setTimeZone(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:border-[#045b82] disabled:bg-slate-50"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        {canEditCompany && (
          <div className="md:col-span-2 flex justify-end pt-3 border-t border-slate-200">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-sm font-bold cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save Settings
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
