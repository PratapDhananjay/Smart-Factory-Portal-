import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  currencySymbol,
  formatCompactCurrency,
  formatNumber,
  groupByCategory,
  groupByMonth,
  groupByPlant,
  groupByProduct,
} from '../../utils/analytics';
import { ChartPanel } from '../ChartPanel';
import { Pie3DChart } from '../Pie3DChart';

const DONUT_COLORS = ['#92c93c', '#0076b6', '#f4c218', '#009999', '#64748b'];
const CATEGORY_COLORS: Record<string, string> = {
  Automotive: '#ffc000',
  'Consumer Goods': '#ed7d31',
  Electronics: '#92d050',
  Machinery: '#00b0f0',
};
const DEFECT_PIE_COLORS = ['#00a39c', '#f5b800', '#0078b7', '#8ec42a', '#ed7d31'];
const DEFECT_SIDE_COLORS = ['#00756f', '#b58800', '#005684', '#648d1d', '#b0591e'];

export function OverviewDashboard() {
  const { filteredRecords, kpis, activeCompany } = useApp();
  const currency = activeCompany?.currency || 'USD';
  const sym = currencySymbol(currency);

  const byProduct = useMemo(() => groupByProduct(filteredRecords), [filteredRecords]);
  const byPlant = useMemo(() => groupByPlant(filteredRecords), [filteredRecords]);
  const byCategory = useMemo(() => groupByCategory(filteredRecords), [filteredRecords]);
  const categories = useMemo(
    () => Array.from(new Set(filteredRecords.map((r) => r.category))).sort(),
    [filteredRecords]
  );
  const byMonthPct = useMemo(
    () => groupByMonth(filteredRecords, categories),
    [categories, filteredRecords]
  );

  const kpiItems = [
    { label: 'Quantity Produced', value: formatNumber(kpis.quantityProduced) },
    { label: 'Defects', value: formatNumber(kpis.defects) },
    { label: `Production Cost (${sym})`, value: formatCompactCurrency(kpis.productionCost, currency) },
    { label: `Sales Revenue (${sym})`, value: formatCompactCurrency(kpis.salesRevenue, currency) },
    { label: 'Efficiency (%)', value: kpis.efficiency.toFixed(2) },
  ];

  const isEmpty = filteredRecords.length === 0;

  return (
    <div className="flex flex-col gap-2.5 h-full min-w-0">
      {/* Row 1: Five KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {kpiItems.map((item) => (
          <div
            key={item.label}
            className="bg-white border border-[#25b3e3] rounded-[4px] px-3 py-3 flex flex-col items-center justify-center text-center shadow-[0_1px_2px_rgba(2,70,104,0.06)]"
          >
            <div className="text-[22px] xl:text-[26px] font-extrabold text-[#0273b5] leading-tight tabular-nums tracking-tight">
              {item.value}
            </div>
            <div className="text-[12px] font-bold text-[#142029] mt-1 leading-tight">
              {item.label}
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: 3 Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Left: Revenue vs. Production Cost by Product */}
        <ChartPanel
          title="Revenue vs. Production Cost by Product"
          className="lg:col-span-4 min-h-[268px]"
          empty={isEmpty}
        >
          <div className="h-[224px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byProduct}
                layout="vertical"
                margin={{ top: 4, right: 44, left: 6, bottom: 0 }}
                barGap={2}
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="product"
                  width={90}
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#1e293b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatCompactCurrency(Number(value), currency),
                    String(name),
                  ]}
                  contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={26}
                  iconType="square"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 10.5, fontWeight: 600 }}
                />
                <Bar
                  dataKey="cost"
                  name={`Production Cost (${sym})`}
                  fill="#6fd2f7"
                  barSize={11}
                  radius={[0, 2, 2, 0]}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="cost"
                    position="right"
                    formatter={(v: unknown) => formatCompactCurrency(Number(v), currency)}
                    style={{ fontSize: 9.5, fontWeight: 700, fill: '#0f293a' }}
                  />
                </Bar>
                <Bar
                  dataKey="revenue"
                  name={`Sales Revenue (${sym})`}
                  fill="#0284c7"
                  barSize={11}
                  radius={[0, 2, 2, 0]}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="revenue"
                    position="right"
                    formatter={(v: unknown) => formatCompactCurrency(Number(v), currency)}
                    style={{ fontSize: 9.5, fontWeight: 700, fill: '#0f293a' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>

        {/* Middle: Quantity Produced by Plant (Donut) */}
        <ChartPanel
          title="Quantity Produced by Plant"
          className="lg:col-span-4 min-h-[268px]"
          empty={isEmpty}
        >
          <div className="h-[224px] w-full flex flex-col items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 8, right: 16, bottom: 8, left: 16 }}>
                <Pie
                  data={byPlant}
                  dataKey="quantity"
                  nameKey="plant"
                  cx="50%"
                  cy="50%"
                  innerRadius={36}
                  outerRadius={54}
                  paddingAngle={2}
                  stroke="#ffffff"
                  strokeWidth={2}
                  isAnimationActive={false}
                  label={({ cx, cy, midAngle, outerRadius, name, percent }) => {
                    const rad = Math.PI / 180;
                    const r = (outerRadius || 54) + 18;
                    const x = (cx || 0) + r * Math.cos(-(midAngle || 0) * rad);
                    const y = (cy || 0) + r * Math.sin(-(midAngle || 0) * rad);
                    const anchor = x > (cx || 0) ? 'start' : 'end';
                    return (
                      <text
                        x={x}
                        y={y}
                        fill="#1e293b"
                        textAnchor={anchor}
                        dominantBaseline="central"
                        fontSize={10.5}
                        fontWeight={700}
                      >
                        <tspan x={x} dy="-0.45em">{String(name)}</tspan>
                        <tspan x={x} dy="1.1em">{Math.round((percent || 0) * 100)}%</tspan>
                      </text>
                    );
                  }}
                  labelLine={{ stroke: '#94a3b8', strokeWidth: 1 }}
                >
                  {byPlant.map((entry, idx) => (
                    <Cell key={entry.plant} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [formatNumber(Number(value)), String(name)]}
                  contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartPanel>

        {/* Right: Defects by Product Category (3D Pie) */}
        <ChartPanel
          title="Defects by Product Category"
          className="lg:col-span-4 min-h-[268px]"
          empty={isEmpty}
        >
          <Pie3DChart
            height={224}
            slices={byCategory.map((c, idx) => ({
              label: c.category,
              value: c.defects,
              color: DEFECT_PIE_COLORS[idx % DEFECT_PIE_COLORS.length],
              sideColor: DEFECT_SIDE_COLORS[idx % DEFECT_SIDE_COLORS.length],
              displayLabel: `${c.category},\n${formatNumber(c.defects)}, ${c.defectsPct}%`,
            }))}
          />
        </ChartPanel>
      </div>

      {/* Row 3: Sales Revenue By Category and Month (100% Stacked Column) */}
      <ChartPanel
        title="Sales Revenue By Category and Month"
        className="min-h-[235px] flex-1"
        empty={isEmpty}
      >
        <div className="h-[192px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byMonthPct} margin={{ top: 8, right: 12, left: 0, bottom: 2 }} barCategoryGap="10%">
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fontWeight: 700, fill: '#1e293b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                allowDataOverflow
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 10.5, fontWeight: 600, fill: '#334155' }}
                axisLine={false}
                tickLine={false}
                width={46}
              />
              <Tooltip
                formatter={(value: unknown, name: unknown) => [
                  `${Number(value).toFixed(1)}%`,
                  String(name).replace('__pct', ''),
                ]}
                contentStyle={{ fontSize: 12, borderColor: '#25b3e3', borderRadius: 6 }}
              />
              <Legend
                verticalAlign="bottom"
                height={24}
                iconType="square"
                iconSize={8}
                formatter={(val) => String(val).replace('__pct', '')}
                wrapperStyle={{ fontSize: 11, fontWeight: 600 }}
              />
              {categories.map((cat) => (
                <Bar
                  key={cat}
                  dataKey={`${cat}__pct`}
                  name={cat}
                  stackId="rev"
                  fill={CATEGORY_COLORS[cat] || '#38bdf8'}
                  stroke="#ffffff"
                  strokeWidth={1.2}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>
    </div>
  );
}
