import React, { useState } from 'react';
import { Building2, CheckCircle2, MailWarning, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthScreen } from './components/AuthScreen';
import { DashboardHeader } from './components/DashboardHeader';
import { LeftFilterSidebar, RightFilterSidebar } from './components/FilterSidebar';
import { BottomSheetTabs } from './components/BottomSheetTabs';
import { OverviewDashboard } from './components/dashboards/OverviewDashboard';
import { ProductionDashboard } from './components/dashboards/ProductionDashboard';
import { QualityDashboard } from './components/dashboards/QualityDashboard';
import { CostRevenueDashboard } from './components/dashboards/CostRevenueDashboard';
import { EfficiencyDashboard } from './components/dashboards/EfficiencyDashboard';
import { PlantMapPage } from './components/pages/PlantMapPage';
import { DataManagementPage } from './components/pages/DataManagementPage';
import { TeamManagementPage } from './components/pages/TeamManagementPage';
import { CompanySettingsPage } from './components/pages/CompanySettingsPage';
import { SuperAdminPage } from './components/pages/SuperAdminPage';
import { countActiveFilters } from './utils/analytics';

const ANALYTICS_PAGES = new Set(['overview', 'production', 'quality', 'cost_revenue', 'efficiency']);

function CompanyOnboardingCard() {
  const { createCompanyForCurrentUser, logout, sessionUser } = useApp();
  const [name, setName] = useState('');
  const [includeSample, setIncludeSample] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await createCompanyForCurrentUser(name, includeSample);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#cfe9f5] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-[#25b3e3] rounded-xl p-6 shadow-lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#e5f4fb] flex items-center justify-center">
            <Building2 className="w-5 h-5 text-[#045b82]" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0e2a3b]">Set up your company</h1>
            <p className="text-xs text-slate-500">Signed in as {sessionUser?.email}</p>
          </div>
        </div>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="onboard-company" className="block text-xs font-semibold text-slate-700 mb-1">
              Company / Organization Name
            </label>
            <input
              id="onboard-company"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Precision Manufacturing Corp."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#045b82]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSample}
              onChange={(e) => setIncludeSample(e.target.checked)}
            />
            <span>Preload sample 2024–2025 factory records (replaceable anytime)</span>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-[#045b82] hover:bg-[#0678a3] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Creating workspace...' : 'Create Company Workspace'}
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Sign Out
          </button>
        </form>
      </div>
    </div>
  );
}

function DashboardShell() {
  const {
    authReady,
    loadingData,
    sessionUser,
    needsCompanySetup,
    activePage,
    activeCompany,
    filters,
    toast,
    clearToast,
    resendVerificationEmail,
    refreshVerificationStatus,
    mapsQuotaExceeded,
  } = useApp();

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const showSlicers = ANALYTICS_PAGES.has(activePage);
  const activeFilterCount = countActiveFilters(filters);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#cfe9f5] flex items-center justify-center">
        <div className="bg-white border border-[#25b3e3] rounded-lg px-6 py-4 text-sm font-semibold text-[#045b82] shadow-sm">
          Loading FactoryPulse...
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return <AuthScreen />;
  }

  if (needsCompanySetup) {
    return <CompanyOnboardingCard />;
  }

  const renderPage = () => {
    if (activeCompany?.status === 'suspended' && activePage !== 'super_admin') {
      return (
        <div className="bg-white border border-rose-300 rounded-lg p-8 text-center">
          <h2 className="text-lg font-bold text-rose-700 mb-2">Workspace Suspended</h2>
          <p className="text-sm text-slate-600">
            This company account is currently suspended. Contact your platform administrator to reactivate access.
          </p>
        </div>
      );
    }

    switch (activePage) {
      case 'overview':
        return <OverviewDashboard />;
      case 'production':
        return <ProductionDashboard />;
      case 'quality':
        return <QualityDashboard />;
      case 'cost_revenue':
        return <CostRevenueDashboard />;
      case 'efficiency':
        return <EfficiencyDashboard />;
      case 'map':
        return <PlantMapPage />;
      case 'data':
        return <DataManagementPage />;
      case 'team':
        return <TeamManagementPage />;
      case 'settings':
        return <CompanySettingsPage />;
      case 'super_admin':
        return <SuperAdminPage />;
      default:
        return <OverviewDashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-[#dcebf2] flex flex-col">
      {/* Tier 1/2 Google Maps Platform quota banner (demo key safeguard) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm no-print">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Email Verification Notice for live unverified accounts */}
      {!sessionUser.isDemoMode && !sessionUser.emailVerified && (
        <div className="bg-amber-50 border-b border-amber-300 px-4 py-2 flex flex-wrap items-center justify-center gap-3 text-xs text-amber-900 no-print">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <MailWarning className="w-4 h-4 text-amber-700" />
            Please verify your email address ({sessionUser.email}) to unlock all admin features.
          </span>
          <button
            type="button"
            onClick={resendVerificationEmail}
            className="underline font-bold cursor-pointer hover:text-amber-950"
          >
            Resend Email
          </button>
          <button
            type="button"
            onClick={refreshVerificationStatus}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-amber-300 font-semibold cursor-pointer hover:bg-amber-100"
          >
            <CheckCircle2 className="w-3 h-3" />
            I Verified
          </button>
        </div>
      )}

      {/* Main Outer Rounded Excel Dashboard Frame */}
      <div className="flex-1 p-1.5 sm:p-2.5 lg:p-3 flex flex-col max-w-[1600px] w-full mx-auto">
        <div className="flex-1 flex flex-col rounded-xl border border-[#72c4e2] bg-[#cdeaf6] shadow-md overflow-hidden">
          <DashboardHeader
            showFilterToggle={showSlicers}
            onToggleMobileFilters={() => setMobileFiltersOpen((v) => !v)}
            activeFilterCount={activeFilterCount}
          />

          {/* Main Dashboard Workspace */}
          <main className="flex-1 p-2 sm:p-2.5 flex flex-col min-w-0 relative">
            {loadingData && (
              <div className="absolute inset-0 bg-white/45 z-30 flex items-center justify-center pointer-events-none">
                <div className="bg-white border border-[#25b3e3] rounded px-4 py-2 text-xs font-semibold text-[#045b82] shadow">
                  Refreshing company metrics...
                </div>
              </div>
            )}

            {showSlicers ? (
              <div className="flex-1 flex flex-col lg:flex-row gap-2.5 min-w-0 items-stretch">
                {/* Left Sidebar Slicers (Desktop) */}
                <div className="hidden lg:flex lg:w-[192px] xl:w-[205px] shrink-0 flex-col">
                  <LeftFilterSidebar className="flex-1" />
                </div>

                {/* Mobile/Tablet Collapsible Filter Drawer */}
                {mobileFiltersOpen && (
                  <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-1">
                    <LeftFilterSidebar />
                    <RightFilterSidebar />
                  </div>
                )}

                {/* Center Charts & KPI Area */}
                <div className="flex-1 min-w-0 flex flex-col">{renderPage()}</div>

                {/* Right Sidebar Slicers (Desktop) */}
                <div className="hidden lg:flex lg:w-[192px] xl:w-[205px] shrink-0 flex-col">
                  <RightFilterSidebar className="flex-1" />
                </div>
              </div>
            ) : (
              <div className="flex-1 min-w-0">{renderPage()}</div>
            )}
          </main>

          <BottomSheetTabs />
        </div>
      </div>

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-12 right-4 z-50 max-w-sm rounded-lg px-4 py-2.5 shadow-lg border text-xs font-semibold flex items-center gap-3 ${
            toast.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-800'
              : toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-sky-50 border-sky-300 text-[#045b82]'
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={clearToast} aria-label="Dismiss message" className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <DashboardShell />
    </AppProvider>
  );
}
