import React, { useState, useRef, useEffect } from 'react';
import {
  Building2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  LogOut,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { AppPage, UserRole } from '../types';
import { useApp } from '../context/AppContext';
import { exportDashboardToPdf, exportRecordsToCsv, exportRecordsToExcel } from '../utils/exports';

const NAV_TABS: Array<{ id: AppPage; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'production', label: 'Production Analysis' },
  { id: 'quality', label: 'Quality Analysis' },
  { id: 'cost_revenue', label: 'Cost and Revenue' },
  { id: 'efficiency', label: 'Efficiency and Downtime' },
];

const PAGE_TITLES: Record<AppPage, string> = {
  overview: 'Manufacturing Factory Dashboard',
  production: 'Production Analysis',
  quality: 'Quality Analysis',
  cost_revenue: 'Cost and Revenue Analysis',
  efficiency: 'Efficiency and Downtime Analysis',
  map: 'Plant Locations',
  data: 'Data Management',
  team: 'Team & Roles',
  settings: 'Company Settings',
  super_admin: 'Platform Administration',
};

function DefaultBrandLogo() {
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#ffffff" />
      <path d="M13 13v22h4V25l9 10h5L21 24l9-11h-5l-8 10V13h-4z" fill="#004d73" />
      <rect x="27" y="25" width="3.5" height="9" rx="1" fill="#00a6d6" />
      <rect x="32" y="21" width="3.5" height="13" rx="1" fill="#8dc63f" />
      <rect x="37" y="17" width="3.5" height="17" rx="1" fill="#f4911e" />
    </svg>
  );
}

interface DashboardHeaderProps {
  onToggleMobileFilters?: () => void;
  showFilterToggle?: boolean;
  activeFilterCount?: number;
}

export function DashboardHeader({
  onToggleMobileFilters,
  showFilterToggle = false,
  activeFilterCount = 0,
}: DashboardHeaderProps) {
  const {
    activePage,
    setActivePage,
    activeCompany,
    companies,
    switchCompany,
    sessionUser,
    effectiveRole,
    switchDemoRole,
    logout,
    kpis,
    filteredRecords,
    filters,
    canExportReports,
    showToast,
  } = useApp();

  const [exportOpen, setExportOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) setExportOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const title =
    activePage === 'overview'
      ? activeCompany?.dashboardTitle || PAGE_TITLES.overview
      : PAGE_TITLES[activePage];

  const handleExportPdf = () => {
    if (!activeCompany) return;
    exportDashboardToPdf({
      company: activeCompany,
      page: activePage,
      kpis,
      records: filteredRecords,
      filters,
    });
    setExportOpen(false);
    showToast('success', 'PDF dashboard report downloaded.');
  };

  const handleExportExcel = () => {
    if (!activeCompany) return;
    exportRecordsToExcel(filteredRecords, activeCompany.name);
    setExportOpen(false);
    showToast('success', `Exported ${filteredRecords.length} rows to Excel.`);
  };

  const handleExportCsv = () => {
    if (!activeCompany) return;
    exportRecordsToCsv(filteredRecords, activeCompany.name);
    setExportOpen(false);
    showToast('success', `Exported ${filteredRecords.length} rows to CSV.`);
  };

  return (
    <header className="dashboard-header-gradient text-white rounded-t-xl relative select-none no-print">
      {/* Top Row: Logo | Centered Title | Subtle utility actions */}
      <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
        {/* Top-left company logo */}
        <button
          type="button"
          onClick={() => setActivePage('overview')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer group focus:outline-none"
          aria-label="Go to Overview"
        >
          <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-md ring-2 ring-cyan-200/40 overflow-hidden shrink-0">
            {activeCompany?.logoUrl ? (
              <img
                src={activeCompany.logoUrl}
                alt={activeCompany.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <DefaultBrandLogo />
            )}
          </div>
          <div className="hidden sm:block text-left">
            <div className="text-xs font-bold leading-tight text-white truncate max-w-[140px]">
              {activeCompany?.name || 'FactoryPulse'}
            </div>
            <div className="text-[10px] text-cyan-100/80 leading-tight">
              {sessionUser?.isDemoMode ? 'Sample Demo' : effectiveRole.replace('_', ' ')}
            </div>
          </div>
        </button>

        {/* Centered large bold white dashboard title */}
        <h1
          className="text-lg sm:text-2xl lg:text-[32px] font-extrabold tracking-tight text-white text-center leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] px-2 truncate"
          style={{ textWrap: 'balance' }}
        >
          {title}
        </h1>

        {/* Compact utility controls (right corner) */}
        <div className="flex items-center gap-2 shrink-0">
          {showFilterToggle && (
            <button
              type="button"
              onClick={onToggleMobileFilters}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors cursor-pointer"
              aria-label="Toggle Filters"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          )}

          {canExportReports && (
            <div className="relative" ref={exportRef}>
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Export Reports"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Export</span>
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>
              {exportOpen && (
                <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-lg border border-[#25b3e3] shadow-lg py-1 z-50 text-slate-800">
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-[#e7f4fa] flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-rose-600" />
                    Export Dashboard PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-[#e7f4fa] flex items-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    Export Filtered Excel
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-[#e7f4fa] flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-sky-600" />
                    Export Filtered CSV
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Account / Tenant Switcher */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Account Menu"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline max-w-[100px] truncate">
                {sessionUser?.displayName?.split(' ')[0] || 'Account'}
              </span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>
            {accountOpen && (
              <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-lg border border-[#25b3e3] shadow-xl py-2 z-50 text-slate-800">
                <div className="px-3 pb-2 border-b border-slate-100">
                  <div className="text-xs font-bold text-slate-900 truncate">{sessionUser?.displayName}</div>
                  <div className="text-[11px] text-slate-500 truncate">{sessionUser?.email}</div>
                  <div className="text-[11px] font-semibold text-[#045b82] mt-1">
                    Role: {effectiveRole.replace('_', ' ')}
                  </div>
                </div>

                {companies.length > 1 && (
                  <div className="px-3 py-2 border-b border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 mb-1.5">Switch Company</div>
                    <div className="space-y-1">
                      {companies.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            switchCompany(c.id);
                            setAccountOpen(false);
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded text-xs cursor-pointer flex items-center justify-between ${
                            c.id === activeCompany?.id
                              ? 'bg-[#d8eff8] text-[#045b82] font-bold'
                              : 'hover:bg-slate-100 text-slate-700'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          {c.status === 'suspended' && (
                            <span className="text-[10px] text-rose-600 ml-1">Suspended</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {sessionUser?.isDemoMode && (
                  <div className="px-3 py-2 border-b border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 mb-1.5 flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      Preview Role (Demo Mode)
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(['company_admin', 'manager', 'viewer', 'super_admin'] as UserRole[]).map((role) => (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                            switchDemoRole(role);
                            setAccountOpen(false);
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer text-left ${
                            effectiveRole === role
                              ? 'bg-[#045b82] text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {role.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    logout();
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  {sessionUser?.isDemoMode ? 'Exit Demo Workspace' : 'Sign Out'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Horizontal navigation tabs with active trapezoid tab sitting flush on bottom edge */}
      <nav
        aria-label="Dashboard sections"
        className="flex items-end justify-start sm:justify-around gap-1 px-2 sm:px-6 overflow-x-auto no-scrollbar pt-1"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActivePage(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative whitespace-nowrap shrink-0 px-4 sm:px-8 lg:px-10 text-xs sm:text-sm font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                isActive
                  ? 'trapezoid-tab-active py-2.5 -mb-px z-10 min-w-[140px] sm:min-w-[180px]'
                  : 'text-white/95 hover:text-cyan-200 underline underline-offset-4 decoration-white/60 py-2'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
