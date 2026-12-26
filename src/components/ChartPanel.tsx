import React from 'react';

interface ChartPanelProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  borderColorClass?: string;
  empty?: boolean;
  emptyMessage?: string;
}

export function ChartPanel({
  title,
  children,
  className = '',
  borderColorClass = 'border-[#25b3e3]',
  empty = false,
  emptyMessage = 'No records match the selected filters.',
}: ChartPanelProps) {
  return (
    <section
      className={`bg-white border ${borderColorClass} rounded-[4px] p-3 flex flex-col shadow-[0_1px_2px_rgba(2,70,104,0.06)] min-w-0 ${className}`}
    >
      <h2 className="text-[13.5px] font-bold text-[#142029] text-center mb-2 truncate px-1">
        {title}
      </h2>
      {empty ? (
        <div className="flex-1 min-h-[160px] flex items-center justify-center text-xs text-slate-400 text-center px-4">
          {emptyMessage}
        </div>
      ) : (
        <div className="flex-1 min-h-0 min-w-0 w-full">{children}</div>
      )}
    </section>
  );
}
