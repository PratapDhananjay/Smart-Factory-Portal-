import React from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { AppPage } from '../types';
import { useApp } from '../context/AppContext';

export function BottomSheetTabs() {
  const { activePage, setActivePage, effectiveRole, canEditCompany } = useApp();

  const tabs: Array<{ id: AppPage; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'production', label: 'Production Analysis' },
    { id: 'quality', label: 'Quality Analysis' },
    { id: 'cost_revenue', label: 'Cost and Revenue Analysis' },
    { id: 'efficiency', label: 'Efficiency and Downtime' },
    { id: 'map', label: 'Plant Locations' },
    { id: 'data', label: 'Data' },
    { id: 'team', label: 'Team' },
  ];

  if (canEditCompany) {
    tabs.push({ id: 'settings', label: 'Settings' });
  }
  if (effectiveRole === 'super_admin') {
    tabs.push({ id: 'super_admin', label: 'Platform Admin' });
  }

  const currentIdx = tabs.findIndex((t) => t.id === activePage);
  const goPrev = () => {
    if (currentIdx > 0) setActivePage(tabs[currentIdx - 1].id);
  };
  const goNext = () => {
    if (currentIdx >= 0 && currentIdx < tabs.length - 1) setActivePage(tabs[currentIdx + 1].id);
  };

  return (
    <footer className="bg-[#f0f3f5] border-t border-slate-300 px-2 py-0.5 flex items-center gap-1 rounded-b-xl no-print overflow-hidden">
      <div className="flex items-center gap-0.5 shrink-0 pr-1 border-r border-slate-300">
        <button
          type="button"
          onClick={goPrev}
          disabled={currentIdx <= 0}
          aria-label="Previous sheet"
          className="p-1 rounded hover:bg-slate-200 disabled:opacity-35 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-slate-600" />
        </button>
        <button
          type="button"
          onClick={goNext}
          disabled={currentIdx < 0 || currentIdx >= tabs.length - 1}
          aria-label="Next sheet"
          className="p-1 rounded hover:bg-slate-200 disabled:opacity-35 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
        </button>
      </div>

      <div className="flex items-center overflow-x-auto flex-1 min-w-0">
        {tabs.map((tab) => {
          const isActive = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActivePage(tab.id)}
              className={`px-3 py-1.5 text-[12px] whitespace-nowrap shrink-0 border-r border-slate-300/70 transition-colors cursor-pointer relative ${
                isActive
                  ? 'bg-white font-bold text-[#0f5b3a] border-b-[3px] border-b-[#1e7145]'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setActivePage('data')}
          title="Import or add production data"
          aria-label="Import or add production data"
          className="px-2.5 py-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </footer>
  );
}
