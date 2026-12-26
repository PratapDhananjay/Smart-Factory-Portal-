import React from 'react';
import { FilterX, ListChecks, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { countActiveFilters } from '../utils/analytics';
import { MonthName } from '../types';

interface SlicerBoxProps {
  title: string;
  hasActive: boolean;
  onClear: () => void;
  children: React.ReactNode;
}

function SlicerBox({ title, hasActive, onClear, children }: SlicerBoxProps) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-slate-200">
        <span className="text-[12.5px] font-bold text-[#0e2a3b] truncate pr-1" title={title}>
          {title}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <span
            className="text-slate-400"
            title="Multi-select enabled"
            aria-hidden="true"
          >
            <ListChecks className="w-3.5 h-3.5" />
          </span>
          <button
            type="button"
            onClick={onClear}
            disabled={!hasActive}
            aria-label={`Clear ${title} filter`}
            title={`Clear ${title} filter`}
            className={`p-0.5 rounded transition-colors ${
              hasActive
                ? 'text-rose-600 hover:bg-rose-50 cursor-pointer'
                : 'text-slate-300 cursor-default'
            }`}
          >
            <FilterX className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

export function LeftFilterSidebar({ className = '' }: { className?: string }) {
  const { filters, filterOptions, toggleFilterValue, clearFilterKey, resetAllFilters } = useApp();
  const totalActive = countActiveFilters(filters);

  return (
    <aside
      aria-label="Primary filters"
      className={`bg-white border border-[#25b3e3] rounded-md p-2.5 shadow-sm flex flex-col gap-1 ${className}`}
    >
      <SlicerBox
        title="Manufacturing Plant"
        hasActive={filters.plants.length > 0}
        onClear={() => clearFilterKey('plants')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {filterOptions.plants.map((plant) => {
            const selected = filters.plants.includes(plant);
            const activeLook = filters.plants.length === 0 || selected;
            return (
              <button
                key={plant}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleFilterValue('plants', plant)}
                className={`px-2 py-1.5 rounded-[3px] text-[11.5px] font-semibold text-left truncate transition-all cursor-pointer ${
                  activeLook ? 'slicer-btn-selected' : 'slicer-btn-idle'
                }`}
              >
                {plant}
              </button>
            );
          })}
        </div>
      </SlicerBox>

      <SlicerBox
        title="Year"
        hasActive={filters.years.length > 0}
        onClear={() => clearFilterKey('years')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {filterOptions.years.map((year) => {
            const selected = filters.years.includes(year);
            const activeLook = filters.years.length === 0 || selected;
            return (
              <button
                key={year}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleFilterValue('years', year)}
                className={`px-2 py-1.5 rounded-[3px] text-[11.5px] font-semibold text-left tabular-nums transition-all cursor-pointer ${
                  activeLook ? 'slicer-btn-selected' : 'slicer-btn-idle'
                }`}
              >
                {year}
              </button>
            );
          })}
        </div>
      </SlicerBox>

      <SlicerBox
        title="Month"
        hasActive={filters.months.length > 0}
        onClear={() => clearFilterKey('months')}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {filterOptions.months.map((month: MonthName) => {
            const selected = filters.months.includes(month);
            const activeLook = filters.months.length === 0 || selected;
            return (
              <button
                key={month}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleFilterValue('months', month)}
                className={`px-2 py-1.5 rounded-[3px] text-[11.5px] font-semibold text-left transition-all cursor-pointer ${
                  activeLook ? 'slicer-btn-selected' : 'slicer-btn-idle'
                }`}
              >
                {month}
              </button>
            );
          })}
        </div>
      </SlicerBox>

      {totalActive > 0 && (
        <button
          type="button"
          onClick={resetAllFilters}
          className="mt-2 w-full py-1.5 px-2 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[11px] font-bold text-[#045b82] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Reset All Filters ({totalActive})
        </button>
      )}
    </aside>
  );
}

export function RightFilterSidebar({ className = '' }: { className?: string }) {
  const { filters, filterOptions, toggleFilterValue, clearFilterKey } = useApp();

  return (
    <aside
      aria-label="Secondary filters"
      className={`bg-white border border-[#25b3e3] rounded-md p-2.5 shadow-sm flex flex-col gap-1 ${className}`}
    >
      <SlicerBox
        title="Category"
        hasActive={filters.categories.length > 0}
        onClear={() => clearFilterKey('categories')}
      >
        <div className="flex flex-col gap-1.5 max-h-[168px] overflow-y-auto pr-0.5 slicer-scroll">
          {filterOptions.categories.map((cat) => {
            const selected = filters.categories.includes(cat);
            const activeLook = filters.categories.length === 0 || selected;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleFilterValue('categories', cat)}
                className={`w-full px-2.5 py-1.5 rounded-[3px] text-[11.5px] font-semibold text-left truncate shrink-0 transition-all cursor-pointer ${
                  activeLook ? 'slicer-btn-selected' : 'slicer-btn-idle'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </SlicerBox>

      <SlicerBox
        title="Product"
        hasActive={filters.products.length > 0}
        onClear={() => clearFilterKey('products')}
      >
        <div className="flex flex-col gap-1.5 max-h-[195px] overflow-y-auto pr-0.5 slicer-scroll">
          {filterOptions.products.map((prod) => {
            const selected = filters.products.includes(prod);
            const activeLook = filters.products.length === 0 || selected;
            return (
              <button
                key={prod}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleFilterValue('products', prod)}
                className={`w-full px-2.5 py-1.5 rounded-[3px] text-[11.5px] font-semibold text-left truncate shrink-0 transition-all cursor-pointer ${
                  activeLook ? 'slicer-btn-selected' : 'slicer-btn-idle'
                }`}
              >
                {prod}
              </button>
            );
          })}
        </div>
      </SlicerBox>

      <SlicerBox
        title="Supervisor"
        hasActive={filters.supervisors.length > 0}
        onClear={() => clearFilterKey('supervisors')}
      >
        <div className="flex flex-col gap-1.5 max-h-[168px] overflow-y-auto pr-0.5 slicer-scroll">
          {filterOptions.supervisors.map((sup) => {
            const selected = filters.supervisors.includes(sup);
            const activeLook = filters.supervisors.length === 0 || selected;
            return (
              <button
                key={sup}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleFilterValue('supervisors', sup)}
                className={`w-full px-2.5 py-1.5 rounded-[3px] text-[11.5px] font-semibold text-left truncate shrink-0 transition-all cursor-pointer ${
                  activeLook ? 'slicer-btn-selected' : 'slicer-btn-idle'
                }`}
              >
                {sup}
              </button>
            );
          })}
        </div>
      </SlicerBox>
    </aside>
  );
}
