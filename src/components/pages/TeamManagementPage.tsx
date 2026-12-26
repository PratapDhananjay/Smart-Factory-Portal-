import React, { useState } from 'react';
import { MailPlus, Shield, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CompanyRole } from '../../types';

export function TeamManagementPage() {
  const {
    members,
    invites,
    plants,
    canManageTeam,
    sessionUser,
    inviteTeamMember,
    updateMember,
    removeMember,
    revokeInvite,
  } = useApp();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CompanyRole>('manager');
  const [canUploadData, setCanUploadData] = useState(false);
  const [canExportReports, setCanExportReports] = useState(true);
  const [selectedPlantIds, setSelectedPlantIds] = useState<string[]>([]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    await inviteTeamMember({
      email,
      role,
      authorizedPlantIds: role === 'manager' ? selectedPlantIds : [],
      canUploadData: role === 'company_admin' ? true : role === 'manager' ? canUploadData : false,
      canExportReports: role === 'company_admin' ? true : canExportReports,
    });
    setEmail('');
    setSelectedPlantIds([]);
  };

  const togglePlant = (id: string) => {
    setSelectedPlantIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[540px]">
      <div className={`${canManageTeam ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
        {/* Members Table */}
        <section className="bg-white border border-[#25b3e3] rounded-[4px] p-4">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-200">
            <Users className="w-4 h-4 text-[#045b82]" />
            <h2 className="text-sm font-bold text-[#0e2a3b]">Company Team Members ({members.length})</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#045b82] text-white">
                <tr>
                  <th className="px-3 py-2 text-left">Name</th>
                  <th className="px-3 py-2 text-left">Email</th>
                  <th className="px-3 py-2 text-left">Role</th>
                  <th className="px-3 py-2 text-left">Plant Access</th>
                  <th className="px-3 py-2 text-center">Upload</th>
                  <th className="px-3 py-2 text-center">Export</th>
                  {canManageTeam && <th className="px-3 py-2 text-center">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.uid} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold text-slate-800">{m.displayName}</td>
                    <td className="px-3 py-2 text-slate-600">{m.email}</td>
                    <td className="px-3 py-2">
                      {canManageTeam && m.uid !== sessionUser?.uid ? (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            updateMember(m.uid, { role: e.target.value as CompanyRole })
                          }
                          className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                        >
                          <option value="company_admin">Company Admin</option>
                          <option value="manager">Manager</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      ) : (
                        <span className="font-semibold text-[#045b82] capitalize">
                          {m.role.replace('_', ' ')}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {m.authorizedPlantIds.length === 0
                        ? 'All plants'
                        : plants
                            .filter((p) => m.authorizedPlantIds.includes(p.id))
                            .map((p) => p.name)
                            .join(', ') || 'Scoped'}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {canManageTeam && m.role === 'manager' ? (
                        <input
                          type="checkbox"
                          checked={m.canUploadData}
                          onChange={(e) => updateMember(m.uid, { canUploadData: e.target.checked })}
                          aria-label={`Allow ${m.displayName} to upload data`}
                        />
                      ) : (
                        <span>{m.canUploadData || m.role === 'company_admin' ? 'Yes' : 'No'}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {canManageTeam && m.role !== 'company_admin' ? (
                        <input
                          type="checkbox"
                          checked={m.canExportReports}
                          onChange={(e) => updateMember(m.uid, { canExportReports: e.target.checked })}
                          aria-label={`Allow ${m.displayName} to export reports`}
                        />
                      ) : (
                        <span>{m.canExportReports || m.role === 'company_admin' ? 'Yes' : 'No'}</span>
                      )}
                    </td>
                    {canManageTeam && (
                      <td className="px-3 py-2 text-center">
                        {m.uid !== sessionUser?.uid && (
                          <button
                            type="button"
                            onClick={() => removeMember(m.uid)}
                            aria-label={`Remove ${m.displayName}`}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Pending Invites */}
        <section className="bg-white border border-[#25b3e3] rounded-[4px] p-4">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-200">
            <Shield className="w-4 h-4 text-[#045b82]" />
            <h2 className="text-sm font-bold text-[#0e2a3b]">Pending Invitations</h2>
          </div>
          {invites.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">No invitations created yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-3 py-2 text-left">Email</th>
                    <th className="px-3 py-2 text-left">Role</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-left">Sent</th>
                    {canManageTeam && <th className="px-3 py-2 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {invites.map((inv) => (
                    <tr key={inv.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-medium">{inv.email}</td>
                      <td className="px-3 py-2 capitalize">{inv.role.replace('_', ' ')}</td>
                      <td className="px-3 py-2 capitalize font-semibold">{inv.status}</td>
                      <td className="px-3 py-2 text-slate-500">
                        {new Date(inv.createdAt).toLocaleDateString()}
                      </td>
                      {canManageTeam && (
                        <td className="px-3 py-2 text-right">
                          {inv.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => revokeInvite(inv.id)}
                              className="text-rose-600 hover:underline font-semibold cursor-pointer"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Invite Form (Admins only) */}
      {canManageTeam && (
        <aside className="lg:col-span-4 bg-white border border-[#25b3e3] rounded-[4px] p-4 h-fit">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-200">
            <MailPlus className="w-4 h-4 text-[#045b82]" />
            <h2 className="text-sm font-bold text-[#0e2a3b]">Invite Team Member</h2>
          </div>

          <form onSubmit={handleInvite} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@company.com"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#045b82]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as CompanyRole)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:border-[#045b82]"
              >
                <option value="company_admin">Company Admin (Full access)</option>
                <option value="manager">Manager (Scoped plant analytics)</option>
                <option value="viewer">Viewer (Read-only dashboards)</option>
              </select>
            </div>

            {role === 'manager' && plants.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-1">
                  Authorized Plants (leave empty for all)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {plants.map((p) => (
                    <label key={p.id} className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPlantIds.includes(p.id)}
                        onChange={() => togglePlant(p.id)}
                      />
                      {p.name}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {role !== 'company_admin' && (
              <div className="space-y-1.5 pt-1">
                {role === 'manager' && (
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canUploadData}
                      onChange={(e) => setCanUploadData(e.target.checked)}
                    />
                    Allow uploading production data
                  </label>
                )}
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canExportReports}
                    onChange={(e) => setCanExportReports(e.target.checked)}
                  />
                  Allow exporting PDF/Excel/CSV reports
                </label>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2 px-4 rounded bg-[#045b82] hover:bg-[#0678a3] text-white text-xs font-bold cursor-pointer"
            >
              Send Invitation
            </button>
          </form>
        </aside>
      )}
    </div>
  );
}
