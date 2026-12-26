import React, { useState } from 'react';
import { ShieldCheck, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Company } from '../../types';

export function SuperAdminPage() {
  const {
    companies,
    activeCompany,
    switchCompany,
    updateCompanyStatus,
    platformSettings,
    updatePlatformSettings,
    effectiveRole,
  } = useApp();

  const [allowReg, setAllowReg] = useState(platformSettings.allowNewRegistrations);
  const [defaultPlan, setDefaultPlan] = useState(platformSettings.defaultPlan);
  const [supportEmail, setSupportEmail] = useState(platformSettings.supportEmail);
  const [notice, setNotice] = useState(platformSettings.maintenanceNotice || '');

  if (effectiveRole !== 'super_admin') {
    return (
      <div className="bg-white border border-[#25b3e3] rounded-[4px] p-8 text-center text-sm text-slate-600">
        Platform administration is restricted to Super Admin accounts.
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePlatformSettings({
      allowNewRegistrations: allowReg,
      defaultPlan,
      supportEmail: supportEmail.trim(),
      maintenanceNotice: notice.trim(),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[520px]">
      <section className="lg:col-span-8 bg-white border border-[#25b3e3] rounded-[4px] p-4">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-200">
          <ShieldCheck className="w-5 h-5 text-[#045b82]" />
          <h2 className="text-sm font-bold text-[#0e2a3b]">
            Platform Companies ({companies.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#045b82] text-white">
              <tr>
                <th className="px-3 py-2 text-left">Company</th>
                <th className="px-3 py-2 text-left">Company ID</th>
                <th className="px-3 py-2 text-left">Plan</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-bold text-slate-800">{c.name}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{c.id}</td>
                  <td className="px-3 py-2">
                    <select
                      value={c.plan}
                      onChange={(e) =>
                        updateCompanyStatus(c.id, c.status, e.target.value as Company['plan'])
                      }
                      className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                    >
                      <option value="starter">Starter</option>
                      <option value="growth">Growth</option>
                      <option value="enterprise">Enterprise</option>
                    </select>
                  </td>
                  <td className="px-3 py-2 font-semibold">
                    <span className={c.status === 'active' ? 'text-emerald-700' : 'text-rose-700'}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => switchCompany(c.id)}
                      className="px-2 py-1 rounded border border-sky-300 text-[#045b82] font-semibold hover:bg-sky-50 cursor-pointer"
                    >
                      {activeCompany?.id === c.id ? 'Active' : 'Inspect'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCompanyStatus(
                          c.id,
                          c.status === 'active' ? 'suspended' : 'active'
                        )
                      }
                      className={`px-2 py-1 rounded font-semibold cursor-pointer ${
                        c.status === 'active'
                          ? 'border border-rose-300 text-rose-700 hover:bg-rose-50'
                          : 'bg-emerald-700 text-white hover:bg-emerald-800'
                      }`}
                    >
                      {c.status === 'active' ? 'Suspend' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <aside className="lg:col-span-4 bg-white border border-[#25b3e3] rounded-[4px] p-4 h-fit">
        <h2 className="text-sm font-bold text-[#0e2a3b] mb-3 pb-2 border-b border-slate-200">
          Platform Settings
        </h2>
        <form onSubmit={handleSaveSettings} className="space-y-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={allowReg}
              onChange={(e) => setAllowReg(e.target.checked)}
            />
            Allow new company registrations
          </label>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Default Plan</label>
            <select
              value={defaultPlan}
              onChange={(e) => setDefaultPlan(e.target.value as Company['plan'])}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded bg-white"
            >
              <option value="starter">Starter</option>
              <option value="growth">Growth</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Support Email</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Maintenance Notice</label>
            <textarea
              rows={2}
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2 px-4 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Platform Settings
          </button>
        </form>
      </aside>
    </div>
  );
}
